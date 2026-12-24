import { PoolConnection, RowDataPacket, ResultSetHeader } from '../config/postgres';

export type TipoPago = 'mensualidad' | 'matricula' | 'sueldo';
export const FORMAS_PAGO = ['Efectivo', 'Yape', 'Transferencia'];
export const MOTIVOS_ANULACION = ['Monto equivocado', 'Alumno equivocado', 'Pago repetido', 'Otro'];

export class ErrorPago extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}

/** Número visible: 2026-00127 para la familia, P-2026-00031 para el profesor. */
export const numeroRecibo = (alias: string) =>
  `(${alias}.serie || '-' || LPAD(${alias}.correlativo::text, GREATEST(5, LENGTH(${alias}.correlativo::text)), '0'))`;
/** Condición del recibo vigente de un pago. El alias de recibos es siempre rb. */
export const conReciboVigente = (tipo: TipoPago, pagoId: string) =>
  `rb.tipo = '${tipo}' AND rb.pago_id = ${pagoId} AND rb.anulado_en IS NULL`;
export const apoderadoDe = (alumnoId: string) =>
  `(SELECT u_ap.nombre || ' ' || u_ap.apellido || COALESCE(', ' || LOWER(NULLIF(aa.parentesco, '')), '')
    FROM apoderado_alumno aa JOIN apoderados ap ON ap.id = aa.apoderado_id JOIN usuarios u_ap ON u_ap.id = ap.usuario_id
    WHERE aa.alumno_id = ${alumnoId} ORDER BY aa.id LIMIT 1)`;

function texto(value: unknown, label: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.trim().length > max)
    throw new ErrorPago(`${label}: usa como máximo ${max} caracteres`);
  return value.trim() || null;
}
export function datosRecibo(body: any) {
  const forma = body.forma_pago || null;
  if (forma && !FORMAS_PAGO.includes(forma)) throw new ErrorPago('Forma de pago inválida');
  return {
    forma: forma as string | null,
    operacion: texto(body.operacion, 'Número de operación', 40),
    pagador: texto(body.pagador, 'Quién paga', 200)
  };
}

export async function nombreUsuario(db: Pick<PoolConnection, 'query'>, id?: number): Promise<string> {
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT nombre || ' ' || apellido nombre FROM usuarios WHERE id = ?",
    [id ?? 0]
  );
  return rows[0]?.nombre || 'Administración';
}

/** Emite el recibo dentro de la transacción del pago: o se guardan los dos o ninguno. */
export async function emitirRecibo(
  db: PoolConnection,
  pago: {
    tipo: TipoPago;
    pagoId: number;
    persona: number;
    periodo: number | null;
    mes: string | null;
    año: number | null;
    monto: number;
    fechaPago: string;
    forma: string | null;
    operacion: string | null;
    pagador: string | null;
    usuarioId?: number;
  }
) {
  const sueldo = pago.tipo === 'sueldo';
  const [personas] = await db.query<RowDataPacket[]>(
    sueldo
      ? `SELECT u.nombre || ' ' || u.apellido nombre, u.dni detalle FROM profesores p JOIN usuarios u ON u.id = p.usuario_id WHERE p.id = ?`
      : `SELECT u.nombre || ' ' || u.apellido nombre, ${apoderadoDe('a.id')} apoderado,
          CONCAT_WS(', ', (SELECT g.nombre || ' de ' || LOWER(g.nivel::text) FROM matriculas ma JOIN grados g ON g.id = ma.grado_id
            WHERE ma.alumno_id = a.id AND ma.periodo_academico_id = ? ORDER BY ma.id LIMIT 1),
            'código ' || a.codigo_alumno) detalle,
          (SELECT nombre FROM periodos_academicos WHERE id = ?) periodo
        FROM alumnos a JOIN usuarios u ON u.id = a.usuario_id WHERE a.id = ?`,
    sueldo ? [pago.persona] : [pago.periodo, pago.periodo, pago.persona]
  );
  const persona = personas[0];
  const delMes = `${String(pago.mes).toLowerCase()} de ${pago.año}`;
  const concepto = sueldo
    ? `Pago del mes de ${delMes}`
    : pago.tipo === 'mensualidad'
      ? `Mensualidad de ${delMes}`
      : `Matrícula, ${persona.periodo}`;
  const año = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date()).slice(0, 4);
  const serie = sueldo ? `P-${año}` : año;
  // Un solo recibo a la vez por serie: sin números repetidos ni saltados.
  await db.query('SELECT pg_advisory_xact_lock(hashtext(?))', [`recibos ${serie}`]);
  const [ultimo] = await db.query<RowDataPacket[]>(
    'SELECT COALESCE(MAX(correlativo), 0) + 1 siguiente FROM recibos WHERE serie = ?',
    [serie]
  );
  const correlativo = Number(ultimo[0].siguiente);
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO recibos (serie, correlativo, tipo, pago_id, alumno_id, profesor_id, persona, persona_detalle, pagador,
      concepto, monto, fecha_pago, forma_pago, operacion, registrado_por, registrado_por_nombre)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      serie,
      correlativo,
      pago.tipo,
      pago.pagoId,
      sueldo ? null : pago.persona,
      sueldo ? pago.persona : null,
      persona.nombre,
      persona.detalle || null,
      sueldo ? null : (pago.pagador ?? persona.apoderado ?? persona.nombre),
      concepto,
      pago.monto,
      pago.fechaPago,
      pago.forma,
      pago.operacion,
      pago.usuarioId ?? null,
      await nombreUsuario(db, pago.usuarioId)
    ]
  );
  return { id: result.insertId, numero: `${serie}-${String(correlativo).padStart(5, '0')}`, concepto };
}
