// Lógica de tareas de curso: recibe la petición ya autorizada, consulta la base y responde con sendSuccess o sendError.
import { Response } from 'express';
import { RowDataPacket, ResultSetHeader } from '../config/postgres';
import pool from '../config/database';
import { AuthRequest } from '../types';
import { validDate } from '../utils/academicValidation';
import { avisarFamilia } from '../utils/avisos';
import { familiaScope } from '../utils/estudianteAlcance';
import { logError } from '../utils/logger';
import { getOfertaAccessible } from '../utils/ofertaAcademica';
import { academicToday, academicTodaySql } from '../utils/periodoVigencia';
import { sendError, sendSuccess } from '../utils/response';

const ofertaDe = (req: AuthRequest) =>
  getOfertaAccessible(Number(req.params.ofertaId), req.user!.userId, req.user!.rol);
const HISTORICO = 'El periodo histórico es de solo consulta para profesores';

export async function getTareasOferta(req: AuthRequest, res: Response) {
  try {
    const oferta = await ofertaDe(req);
    if (!oferta) return sendError(res, 'Oferta académica no encontrada', 404);
    const [tareas] = await pool.query<RowDataPacket[]>(
      `SELECT id, texto, TO_CHAR(fecha_entrega,'YYYY-MM-DD') fecha_entrega FROM tareas_curso
       WHERE periodo_grado_curso_id = ? AND tareas_curso.fecha_entrega >= ${academicTodaySql}
       ORDER BY tareas_curso.fecha_entrega, id`,
      [oferta.periodo_grado_curso_id]
    );
    return sendSuccess(res, tareas);
  } catch (error) {
    logError('Error al obtener tareas:', error);
    return sendError(res, 'No se pudieron cargar las tareas');
  }
}

export async function createTarea(req: AuthRequest, res: Response) {
  const texto = typeof req.body?.texto === 'string' ? req.body.texto.trim() : '';
  const { fecha_entrega: fecha, avisar } = req.body || {};
  if (!texto || texto.length > 500) return sendError(res, 'Escribe la tarea (máximo 500 caracteres)', 400);
  if (!validDate(fecha)) return sendError(res, 'Elige una fecha válida', 400);
  if (avisar !== undefined && typeof avisar !== 'boolean')
    return sendError(res, 'Indica si se avisa a las familias', 400);
  try {
    const oferta = await ofertaDe(req);
    if (!oferta) return sendError(res, 'Oferta académica no encontrada', 404);
    if (req.user!.rol === 'profesor' && !oferta.periodo_activo) return sendError(res, HISTORICO, 409);
    if (fecha < academicToday() || fecha < oferta.fecha_inicio || fecha > oferta.fecha_fin)
      return sendError(res, 'La fecha debe ser de hoy en adelante y estar dentro del periodo', 400);
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO tareas_curso (periodo_grado_curso_id, fecha_entrega, texto, creado_por_usuario_id) VALUES (?, ?, ?, ?)',
      [oferta.periodo_grado_curso_id, fecha, texto, req.user!.userId]
    );
    if (avisar) {
      const [alumnos] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT m.alumno_id, cu.nombre curso FROM matriculas m JOIN cursos cu ON cu.id = m.curso_id
         WHERE m.estado = 'activa' AND m.curso_id = ? AND m.periodo_academico_id = ?
           AND COALESCE(m.grado_id, cu.grado_id) = ?`,
        [oferta.curso_id, oferta.periodo_academico_id, oferta.grado_id]
      );
      const dia = fecha.split('-').reverse().join('/');
      await Promise.all(
        alumnos.map((a) =>
          avisarFamilia(
            pool,
            Number(a.alumno_id),
            {
              titulo: `Tarea de ${a.curso}: {alumno}`,
              mensaje: `Para el ${dia}: ${texto}`,
              tipo: 'info',
              linkAlumno: '/dashboard',
              linkApoderado: '/familia/alumnos'
            },
            { alumno: true, apoderados: true }
          )
        )
      );
    }
    return sendSuccess(res, { id: result.insertId }, 'Tarea publicada', 201);
  } catch (error) {
    logError('Error al publicar la tarea:', error);
    return sendError(res, 'No se pudo publicar la tarea');
  }
}

export async function deleteTarea(req: AuthRequest, res: Response) {
  try {
    const oferta = await ofertaDe(req);
    if (!oferta) return sendError(res, 'Oferta académica no encontrada', 404);
    if (req.user!.rol === 'profesor' && !oferta.periodo_activo) return sendError(res, HISTORICO, 409);
    const [result] = await pool.query<ResultSetHeader>(
      'DELETE FROM tareas_curso WHERE id = ? AND periodo_grado_curso_id = ?',
      [req.params.id, oferta.periodo_grado_curso_id]
    );
    if (!result.affectedRows) return sendError(res, 'Tarea no encontrada', 404);
    return sendSuccess(res, null, 'Tarea eliminada');
  } catch (error) {
    logError('Error al eliminar la tarea:', error);
    return sendError(res, 'No se pudo eliminar la tarea');
  }
}

// El alumno ve las suyas; el apoderado, las de sus estudiantes vinculados.
export async function getMisTareas(req: AuthRequest, res: Response) {
  const familia = familiaScope('a', req.user!.userId, req.user!.rol);
  try {
    const [tareas] = await pool.query<RowDataPacket[]>(
      `SELECT DISTINCT t.id, a.id alumno_id, u.nombre alumno, cu.nombre curso, t.texto,
         TO_CHAR(t.fecha_entrega,'YYYY-MM-DD') fecha_entrega
       FROM tareas_curso t JOIN periodo_grado_cursos pgc ON pgc.id = t.periodo_grado_curso_id
       JOIN cursos cu ON cu.id = pgc.curso_id
       JOIN matriculas m ON m.curso_id = pgc.curso_id AND m.periodo_academico_id = pgc.periodo_academico_id
         AND COALESCE(m.grado_id, cu.grado_id) = pgc.grado_id AND m.estado = 'activa'
       JOIN alumnos a ON a.id = m.alumno_id JOIN usuarios u ON u.id = a.usuario_id
       WHERE t.fecha_entrega >= ${academicTodaySql} AND ${familia.sql}
       ORDER BY fecha_entrega, curso, t.id, alumno_id`,
      familia.params
    );
    return sendSuccess(res, tareas);
  } catch (error) {
    logError('Error al obtener tareas de la familia:', error);
    return sendError(res, 'No se pudieron cargar las tareas');
  }
}
