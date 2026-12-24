// Recibos de pago: consultarlos según el rol y anularlos. Se crean al registrar el pago (utils/pagos.ts).
import { Response } from 'express';
import pool from '../config/database';
import { ResultSetHeader, RowDataPacket } from '../config/postgres';
import { AuthRequest } from '../types';
import { logError } from '../utils/logger';
import { configuraciones, entero, responderError } from '../utils/pagos';
import { getPagination } from '../utils/pagination';
import {
  conReciboVigente,
  ErrorPago,
  MOTIVOS_ANULACION,
  nombreUsuario,
  numeroRecibo,
  TipoPago
} from '../utils/recibos';
import { familiaScope } from '../utils/estudianteAlcance';
import { sendError, sendPaginated, sendSuccess } from '../utils/response';

const campos = `r.id, r.tipo, ${numeroRecibo('r')} numero, r.persona, r.persona_detalle, r.pagador, r.concepto, r.monto,
  TO_CHAR(r.fecha_pago, 'YYYY-MM-DD') fecha_pago, r.forma_pago, r.operacion, r.registrado_por_nombre,
  TO_CHAR(r.anulado_en AT TIME ZONE 'America/Lima', 'YYYY-MM-DD') anulado_en, r.anulado_por_nombre, r.anulado_motivo`;

/** Cada persona abre solo los suyos; lo ajeno responde igual que lo inexistente. */
function alcance(req: AuthRequest) {
  const { userId, rol } = req.user!;
  if (rol === 'administrador' || rol === 'superadministrador') return { sql: 'TRUE', params: [] };
  if (rol === 'profesor')
    return {
      sql: `r.tipo = 'sueldo' AND EXISTS (SELECT 1 FROM profesores p WHERE p.id = r.profesor_id AND p.usuario_id = ?)`,
      params: [userId]
    };
  const familia = familiaScope('a', userId, rol);
  return {
    sql: `r.tipo <> 'sueldo' AND EXISTS (SELECT 1 FROM alumnos a WHERE a.id = r.alumno_id AND ${familia.sql})`,
    params: familia.params
  };
}

export async function getRecibo(req: AuthRequest, res: Response) {
  try {
    const { sql, params } = alcance(req);
    const [rows] = await pool.query<RowDataPacket[]>(`SELECT ${campos} FROM recibos r WHERE r.id = ? AND ${sql}`, [
      entero(req.params.id, 'Recibo'),
      ...params
    ]);
    if (!rows.length) return sendError(res, 'Recibo no encontrado', 404);
    return sendSuccess(res, rows[0]);
  } catch (error) {
    return responderError(res, error, 'consultar');
  }
}

export async function getRecibosAnulados(req: AuthRequest, res: Response) {
  try {
    const tipo = String(req.query.tipo);
    if (!Object.prototype.hasOwnProperty.call(configuraciones, tipo)) throw new ErrorPago('Tipo de pago inválido');
    const { page, limit, offset } = getPagination(req.query as any);
    const buscar = `%${req.query.search || ''}%`;
    const from = `FROM recibos r WHERE r.anulado_en IS NOT NULL AND r.tipo = ?
      AND (coincide(r.persona, ?) OR coincide(COALESCE(r.persona_detalle, ''), ?) OR ${numeroRecibo('r')} LIKE ?)`;
    const params = [tipo, buscar, buscar, buscar];
    const [count] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) total ${from}`, params);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${campos} ${from} ORDER BY r.anulado_en DESC, r.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    return sendPaginated(res, rows, count[0].total, page, limit);
  } catch (error) {
    return responderError(res, error, 'consultar');
  }
}

/** Lo que el colegio le pagó al profesor que consulta. */
export async function getMisPagos(req: AuthRequest, res: Response) {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT m.id, m.mes, m.año, m.monto_total monto, TO_CHAR(m.fecha_pago, 'YYYY-MM-DD') fecha_pago,
        rb.id recibo_id, ${numeroRecibo('rb')} recibo_numero
       FROM sueldos m JOIN profesores p ON p.id = m.profesor_id
       LEFT JOIN recibos rb ON ${conReciboVigente('sueldo', 'm.id')}
       WHERE p.usuario_id = ? AND m.estado = 'pagado'
       ORDER BY m.año DESC, ARRAY_POSITION(ARRAY['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], m.mes::text) DESC, m.id DESC`,
      [req.user!.userId]
    );
    return sendSuccess(res, rows);
  } catch (error) {
    return responderError(res, error, 'consultar');
  }
}

export async function anularRecibo(req: AuthRequest, res: Response) {
  let connection;
  try {
    const id = entero(req.params.id, 'Recibo');
    if (!MOTIVOS_ANULACION.includes(req.body.motivo)) throw new ErrorPago('Elige el motivo para poder anular');
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT r.tipo, r.pago_id, ${numeroRecibo('r')} numero FROM recibos r WHERE r.id = ?`,
      [id]
    );
    if (!rows.length) throw new ErrorPago('Recibo no encontrado', 404);
    // El pago primero, en el mismo orden que al registrarlo, para no bloquearse entre sí.
    const { tabla } = configuraciones[rows[0].tipo as TipoPago];
    await connection.query(`UPDATE ${tabla} SET estado = 'pendiente', fecha_pago = NULL WHERE id = ?`, [
      rows[0].pago_id
    ]);
    const [anulado] = await connection.query<ResultSetHeader>(
      `UPDATE recibos SET anulado_en = CURRENT_TIMESTAMP, anulado_por = ?, anulado_por_nombre = ?, anulado_motivo = ?
       WHERE id = ? AND anulado_en IS NULL`,
      [req.user!.userId, await nombreUsuario(connection, req.user!.userId), req.body.motivo, id]
    );
    // Ya estaba anulado: se revierte, porque el pago puede tener otro recibo vigente.
    if (!anulado.affectedRows) throw new ErrorPago('Este recibo ya estaba anulado', 409);
    await connection.commit();
    return sendSuccess(res, { id }, `Recibo ${rows[0].numero} anulado`);
  } catch (error) {
    await connection?.rollback().catch((e) => logError('No se pudo revertir la anulación:', e));
    return responderError(res, error, 'anular');
  } finally {
    connection?.release();
  }
}
