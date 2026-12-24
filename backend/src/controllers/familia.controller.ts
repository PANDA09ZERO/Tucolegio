// Lógica de la vista del apoderado: recibe la petición ya autorizada, consulta la base y responde con sendSuccess o sendError.
import { Response } from 'express';
import { RowDataPacket } from '../config/postgres';
import pool from '../config/database';
import { AuthRequest } from '../types';
import { positiveId } from '../utils/academicValidation';
import { obtenerMatriculasAlumno } from '../utils/matriculasAlumno';
import { asistenciaSourceSql, rendimientoSourceSql } from '../utils/reporteAcademico';
import { horariosDelAlumno, pagosDelAlumno } from '../utils/estudianteAlcance';
import { getIssuedLibreta } from './libretas.controller';
import { sendError, sendSuccess } from '../utils/response';
import { logError } from '../utils/logger';

async function vinculados(userId: number, alumnoId?: number) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT a.id,a.codigo_alumno,a.estado,u.nombre,u.apellido,aa.parentesco
    FROM apoderados ap JOIN apoderado_alumno aa ON aa.apoderado_id=ap.id
    JOIN alumnos a ON a.id=aa.alumno_id JOIN usuarios u ON u.id=a.usuario_id
    WHERE ap.usuario_id=? ${alumnoId ? 'AND a.id=?' : ''} ORDER BY u.apellido,u.nombre,a.id`,
    [userId, ...(alumnoId ? [alumnoId] : [])]
  );
  return rows;
}

async function resumen(alumno: RowDataPacket, selected?: number, detalle = false) {
  // Solo periodos académicos: los pagos no conceden visibilidad al apoderado.
  const [periodos] = await pool.query<RowDataPacket[]>(
    `SELECT p.id,p.nombre,p.activo,
    TO_CHAR(p.fecha_inicio,'YYYY-MM-DD') fecha_inicio,TO_CHAR(p.fecha_fin,'YYYY-MM-DD') fecha_fin
    FROM periodos_academicos p WHERE p.id IN (
      SELECT periodo_academico_id FROM matriculas WHERE alumno_id=?
      UNION SELECT periodo_id FROM (${rendimientoSourceSql}) grade WHERE alumno_id=?
      UNION SELECT periodo_id FROM (${asistenciaSourceSql}) attendance WHERE alumno_id=? AND periodo_id IS NOT NULL)
    ORDER BY p.activo DESC,p.fecha_inicio DESC,p.id DESC`,
    [alumno.id, alumno.id, alumno.id]
  );
  const periodo =
    selected === undefined ? periodos[0] || null : periodos.find((p) => Number(p.id) === selected);
  if (selected !== undefined && !periodo) return null;
  const matriculas = periodo
    ? await obtenerMatriculasAlumno(alumno.id, undefined, Number(periodo.id), false)
    : [];
  const [notas] = periodo
    ? await pool.query<RowDataPacket[]>(
        `SELECT r.id,cu.nombre curso,r.nota,r.escala_maxima,
    TO_CHAR(r.fecha_evaluacion,'YYYY-MM-DD') fecha,r.tipo_evaluacion
    FROM (${rendimientoSourceSql}) r JOIN cursos cu ON cu.id=r.curso_id
    WHERE r.alumno_id=? AND r.periodo_id=? ORDER BY r.fecha_evaluacion DESC NULLS LAST,r.id DESC`,
        [alumno.id, periodo.id]
      )
    : [[]];
  const [asistencia] = periodo
    ? await pool.query<RowDataPacket[]>(
        `SELECT attendance.id,cu.nombre curso,
    TO_CHAR(attendance.fecha,'YYYY-MM-DD') fecha,attendance.estado,attendance.minutos_tardanza
    FROM (${asistenciaSourceSql}) attendance LEFT JOIN cursos cu ON cu.id=attendance.curso_id
    WHERE attendance.alumno_id=? AND attendance.periodo_id=? ORDER BY attendance.fecha DESC,attendance.id DESC`,
        [alumno.id, periodo.id]
      )
    : [[]];
  const [ambiguas] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) total FROM (${asistenciaSourceSql}) attendance
    WHERE attendance.alumno_id=? AND attendance.periodo_id IS NULL`,
    [alumno.id]
  );
  const ausencias = asistencia.filter((a) => a.estado === 'ausente');
  const matriculasContexto = periodo?.activo
    ? matriculas.filter((m) => m.inscripciones.some((c: any) => c.estado === 'activa'))
    : matriculas;
  const cursos = matriculasContexto
    .flatMap((m) => m.inscripciones)
    .filter((c) => c.curso_id && (!periodo?.activo || c.estado === 'activa'));
  const result = {
    alumno,
    periodo,
    periodos,
    grado: [...new Set(matriculasContexto.map((m) => m.grado).filter(Boolean))].join(', '),
    resumen: {
      cursos: new Set(cursos.map((c) => c.curso_id)).size,
      calificaciones: notas.length,
      registros_asistencia: asistencia.length,
      dias_asistencia: new Set(asistencia.map((a) => a.fecha)).size,
      ausencias: ausencias.length,
      asistencias_sin_periodo: Number(ambiguas[0].total)
    },
    pendientes: { inasistencias: ausencias }
  };
  if (!detalle) return result;
  // Solo la última versión de cada libreta: las anteriores quedaron reemplazadas.
  const [libretas] = periodo
    ? await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT ON (l.grado_id) l.id,l.version,g.nombre grado,l.contenido->>'emitida_en' emitida_en
    FROM libreta_emisiones l JOIN grados g ON g.id=l.grado_id
    WHERE l.alumno_id=? AND l.periodo_academico_id=? ORDER BY l.grado_id,l.version DESC`,
        [alumno.id, periodo.id]
      )
    : [[]];
  return {
    ...result,
    ...(periodo
      ? await pagosDelAlumno(alumno.id, Number(periodo.id))
      : { pago_matricula: null, mensualidades: [] }),
    libretas,
    matriculas,
    calificaciones: notas,
    asistencias: asistencia,
    horarios: periodo ? await horariosDelAlumno(alumno.id, Number(periodo.id)) : []
  };
}

export async function getInicioFamilia(req: AuthRequest, res: Response) {
  try {
    const alumnos = await vinculados(req.user!.userId);
    const data = [];
    for (const alumno of alumnos) data.push(await resumen(alumno));
    return sendSuccess(res, data);
  } catch (error) {
    logError('Error al consultar inicio familiar', error);
    return sendError(res, 'No se pudo cargar el inicio familiar. Intente nuevamente');
  }
}
export async function getDetalleFamilia(req: AuthRequest, res: Response) {
  if (
    !positiveId(req.params.alumnoId) ||
    (req.query.periodo_id !== undefined && !positiveId(req.query.periodo_id))
  )
    return sendError(res, 'Estudiante o periodo inválido', 400);
  try {
    const alumnos = await vinculados(req.user!.userId, Number(req.params.alumnoId));
    if (!alumnos.length) return sendError(res, 'Estudiante no encontrado entre sus vínculos', 404);
    const data = await resumen(
      alumnos[0],
      req.query.periodo_id === undefined ? undefined : Number(req.query.periodo_id),
      true
    );
    if (!data) return sendError(res, 'Periodo no disponible para este estudiante', 404);
    return sendSuccess(res, data);
  } catch (error) {
    logError('Error al consultar detalle familiar', error);
    return sendError(res, 'No se pudo cargar el detalle del estudiante. Intente nuevamente');
  }
}
export async function getLibretaFamilia(req: AuthRequest, res: Response) {
  if (!positiveId(req.params.alumnoId) || !positiveId(req.params.emisionId))
    return sendError(res, 'Libreta inválida', 400);
  try {
    if (!(await vinculados(req.user!.userId, Number(req.params.alumnoId))).length)
      return sendError(res, 'Estudiante no encontrado entre sus vínculos', 404);
  } catch (error) {
    logError('Error al consultar la libreta de la familia', error);
    return sendError(res, 'No se pudo cargar la libreta. Intente nuevamente');
  }
  req.params.id = req.params.alumnoId;
  return getIssuedLibreta(req, res);
}
