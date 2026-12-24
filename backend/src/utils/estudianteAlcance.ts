import { RowDataPacket } from '../config/postgres';
import pool from '../config/database';
import { conReciboVigente, numeroRecibo } from './recibos';

export class ErrorEstudiante extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}
export function idEstudiante(value: unknown, nombre: string) {
  if (
    (typeof value !== 'string' && typeof value !== 'number') ||
    !/^[1-9][0-9]*$/.test(String(value)) ||
    !Number.isSafeInteger(Number(value))
  )
    throw new ErrorEstudiante(`${nombre} inválido`);
  return Number(value);
}
export async function alumnoDeCuenta(userId: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT a.id, a.codigo_alumno, a.estado,
    u.nombre, u.apellido, u.email, u.dni, u.telefono, u.direccion,
    TO_CHAR(u.fecha_nacimiento,'YYYY-MM-DD') fecha_nacimiento, u.genero, u.foto_url
    FROM alumnos a JOIN usuarios u ON u.id = a.usuario_id JOIN roles r ON r.id = u.rol_id
    WHERE a.usuario_id = ? AND u.activo = 1 AND r.nombre = 'alumno'`,
    [userId]
  );
  if (!rows.length)
    throw new ErrorEstudiante(
      'La cuenta no tiene un perfil de alumno disponible. Contacta con administración.',
      404
    );
  return rows[0];
}
export async function periodosDelAlumno(alumnoId: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT pa.id,pa.nombre,pa.activo,
    TO_CHAR(pa.fecha_inicio,'YYYY-MM-DD') fecha_inicio, TO_CHAR(pa.fecha_fin,'YYYY-MM-DD') fecha_fin
    FROM periodos_academicos pa WHERE pa.id IN (
      SELECT periodo_academico_id FROM matriculas WHERE alumno_id = ?
      UNION SELECT periodo_academico_id FROM pagos_matricula WHERE alumno_id = ?
      UNION SELECT periodo_academico_id FROM mensualidades WHERE alumno_id = ?
      UNION SELECT periodo_academico_id FROM calificaciones WHERE alumno_id = ?
      UNION SELECT pgc.periodo_academico_id FROM asistencias attendance
        JOIN periodo_grado_cursos pgc ON pgc.id = attendance.periodo_grado_curso_id WHERE attendance.alumno_id = ?)
    ORDER BY pa.activo DESC,fecha_inicio DESC,pa.id DESC`,
    [alumnoId, alumnoId, alumnoId, alumnoId, alumnoId]
  );
  return rows;
}
export async function periodoDelAlumno(alumnoId: number, valor: unknown) {
  const periods = await periodosDelAlumno(alumnoId);
  if (valor === undefined) return periods[0] || null;
  const id = idEstudiante(valor, 'Periodo');
  const selected = periods.find((p) => Number(p.id) === id);
  if (!selected) throw new ErrorEstudiante('Periodo no encontrado en tus matrículas', 404);
  return selected;
}
export async function horariosDelAlumno(alumnoId: number, periodoId?: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT h.id,h.curso_id,h.dia_semana,h.hora_inicio,h.hora_fin,h.aula,
    h.periodo_academico_id, h.periodo_grado_curso_id, pa.nombre periodo,cu.nombre curso,
    cu.codigo, g.nombre grado, CONCAT(u.nombre,' ',u.apellido) profesor
    FROM horarios h JOIN cursos cu ON cu.id = h.curso_id JOIN profesores p ON p.id = h.profesor_id
    JOIN usuarios u ON u.id = p.usuario_id JOIN periodos_academicos pa ON pa.id = h.periodo_academico_id
    LEFT JOIN periodo_grado_cursos pgc ON pgc.id = h.periodo_grado_curso_id
    LEFT JOIN grados g ON g.id = COALESCE(pgc.grado_id,cu.grado_id)
    WHERE pgc.id IS NOT NULL AND pgc.curso_id=h.curso_id AND pgc.periodo_academico_id=h.periodo_academico_id AND ${periodoId ? 'pa.id = ? AND' : ''} EXISTS (SELECT 1 FROM matriculas m
      WHERE m.alumno_id = ? AND m.estado = 'activa' AND m.curso_id = h.curso_id
        AND m.periodo_academico_id = h.periodo_academico_id
        AND COALESCE(m.grado_id,cu.grado_id) = COALESCE(pgc.grado_id,cu.grado_id))
    ORDER BY ARRAY_POSITION(ARRAY['Lunes','Martes','Miercoles','Jueves','Viernes','Sabado'], h.dia_semana::text),h.hora_inicio,h.id`,
    [...(periodoId ? [periodoId] : []), alumnoId]
  );
  return rows;
}
export async function pagosDelAlumno(alumnoId: number, periodoId: number) {
  const [matricula] = await pool.query<RowDataPacket[]>(
    `SELECT m.id,m.monto,m.estado,TO_CHAR(m.fecha_pago,'YYYY-MM-DD') fecha_pago,
    rb.id recibo_id,${numeroRecibo('rb')} recibo_numero
    FROM pagos_matricula m LEFT JOIN recibos rb ON ${conReciboVigente('matricula', 'm.id')} WHERE m.alumno_id = ? AND periodo_academico_id = ?`,
    [alumnoId, periodoId]
  );
  const [mensualidades] = await pool.query<RowDataPacket[]>(
    `SELECT m.id,m.monto,m.mes,m.año,m.estado,rb.id recibo_id,${numeroRecibo('rb')} recibo_numero,
    TO_CHAR(m.fecha_pago,'YYYY-MM-DD') fecha_pago,m.observaciones FROM mensualidades m
    LEFT JOIN recibos rb ON ${conReciboVigente('mensualidad', 'm.id')}
    WHERE m.alumno_id = ? AND periodo_academico_id = ? ORDER BY m.año,ARRAY_POSITION(ARRAY['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], m.mes::text),m.id`,
    [alumnoId, periodoId]
  );
  return { pago_matricula: matricula[0] || null, mensualidades };
}
// Alumnos que puede ver una familia: el propio alumno, o los vinculados al apoderado.
export function familiaScope(alias: string, userId: number, rol: string) {
  return {
    sql:
      rol === 'apoderado'
        ? `EXISTS (SELECT 1 FROM apoderado_alumno aa JOIN apoderados ap ON ap.id = aa.apoderado_id
             WHERE aa.alumno_id = ${alias}.id AND ap.usuario_id = ?)`
        : `${alias}.usuario_id = ?`,
    params: [userId]
  };
}
