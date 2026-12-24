// Tareas pendientes de cada rol. Se calculan con los datos reales: al resolverse, desaparecen solas.
import { Response } from 'express';
import { RowDataPacket } from '../config/postgres';
import pool from '../config/database';
import { AuthRequest } from '../types';
import { seccionesPendientes } from '../utils/avisos';
import { familiaScope } from '../utils/estudianteAlcance';
import { logError } from '../utils/logger';
import { academicTodaySql, periodoVigenteSql } from '../utils/periodoVigencia';
import { profesorHorarioScope, profesorOfertaScope } from '../utils/profesorAlcance';
import { sendError, sendSuccess } from '../utils/response';

type Pendiente = { id: string; titulo: string; detalle: string; accion: string; link: string };

const filas = async (sql: string, params: unknown[] = []) =>
  (await pool.query<RowDataPacket[]>(sql, params))[0];
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const fecha = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/');
const MES = `ARRAY_POSITION(ARRAY['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'], me.mes::text)`;

function alertasEIncidencias(s: { alertas: number; incidencias: number }) {
  const lista: Pendiente[] = [];
  if (s.alertas)
    lista.push({
      id: 'alertas',
      titulo: cuantos(s.alertas, 'alerta sin atender', 'alertas sin atender'),
      detalle: 'Alumnos que necesitan seguimiento',
      accion: 'Ver alertas',
      link: '/alertas'
    });
  if (s.incidencias)
    lista.push({
      id: 'incidencias',
      titulo: cuantos(s.incidencias, 'incidencia abierta', 'incidencias abiertas'),
      detalle: 'Falta cerrar el caso',
      accion: 'Ver incidencias',
      link: '/incidencias'
    });
  return lista;
}

async function delProfesor(userId: number) {
  const clase = profesorHorarioScope('h', userId);
  const curso = profesorOfertaScope('pgc', userId);
  const matriculados = `matriculas m WHERE m.estado = 'activa' AND m.curso_id = pgc.curso_id
    AND m.periodo_academico_id = pgc.periodo_academico_id AND COALESCE(m.grado_id, cu.grado_id) = pgc.grado_id`;
  // Clases de hoy que ya empezaron y no tienen lista; los feriados del calendario no cuentan.
  const clases = await filas(
    `SELECT pgc.id, cu.nombre curso, g.nombre grado, TO_CHAR(MIN(h.hora_inicio),'HH24:MI') hora
     FROM horarios h JOIN periodo_grado_cursos pgc ON pgc.id = h.periodo_grado_curso_id
     JOIN cursos cu ON cu.id = pgc.curso_id JOIN grados g ON g.id = pgc.grado_id
     JOIN periodos_academicos pa ON pa.id = pgc.periodo_academico_id
     WHERE ${periodoVigenteSql('pa')} AND ${clase.sql}
       AND h.dia_semana = (ARRAY['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado'])[EXTRACT(DOW FROM ${academicTodaySql})::int + 1]
       AND h.hora_inicio <= (NOW() AT TIME ZONE 'America/Lima')::time
       AND NOT EXISTS (SELECT 1 FROM eventos_calendario e WHERE e.tipo = 'feriado' AND e.fecha = ${academicTodaySql})
       AND NOT EXISTS (SELECT 1 FROM asistencias s WHERE s.periodo_grado_curso_id = pgc.id AND s.fecha = ${academicTodaySql})
       AND EXISTS (SELECT 1 FROM ${matriculados})
     GROUP BY pgc.id, cu.nombre, g.nombre ORDER BY hora, pgc.id`,
    clase.params
  );
  const evaluaciones = await filas(
    `SELECT * FROM (
       SELECT e.id, e.nombre, pgc.id oferta_id, cu.nombre curso, g.nombre grado, e.fecha_evaluacion,
         (SELECT COUNT(DISTINCT m.alumno_id) FROM ${matriculados} AND NOT EXISTS (
            SELECT 1 FROM calificaciones c WHERE c.evaluacion_id = e.id AND c.alumno_id = m.alumno_id)) faltan
       FROM evaluaciones e JOIN periodo_grado_cursos pgc ON pgc.id = e.periodo_grado_curso_id
       JOIN cursos cu ON cu.id = pgc.curso_id JOIN grados g ON g.id = pgc.grado_id
       JOIN periodos_academicos pa ON pa.id = pgc.periodo_academico_id
       WHERE ${periodoVigenteSql('pa')} AND ${curso.sql} AND e.estado = 'activa' AND e.fecha_evaluacion <= ${academicTodaySql}
     ) x WHERE faltan > 0 ORDER BY fecha_evaluacion, id`,
    curso.params
  );
  return [
    ...clases.map((c) => ({
      id: `asistencia-${c.id}`,
      titulo: `Pasar lista en ${c.curso}`,
      detalle: `${c.grado}, clase de hoy a las ${c.hora}`,
      accion: 'Pasar lista',
      link: `/asistencias/oferta/${c.id}`
    })),
    ...evaluaciones.map((e) => ({
      id: `notas-${e.id}`,
      titulo: `Poner notas de ${e.nombre}`,
      detalle: `${e.curso}, ${e.grado}: ${cuantos(Number(e.faltan), 'alumno sin nota', 'alumnos sin nota')}`,
      accion: 'Poner notas',
      link: `/calificaciones/oferta/${e.oferta_id}`
    })),
    ...alertasEIncidencias(await seccionesPendientes(pool, userId, 'profesor'))
  ];
}

async function deLaAdministracion(userId: number) {
  const secciones = await seccionesPendientes(pool, userId, 'administrador');
  const [otros] = await filas(
    `SELECT (SELECT COUNT(*) FROM notificaciones WHERE respuesta_pendiente = 1) respuestas,
       (SELECT COUNT(*) FROM mensualidades WHERE estado = 'vencido') vencidas`
  );
  const lista: Pendiente[] = [];
  if (secciones.tramites)
    lista.push({
      id: 'tramites',
      titulo: cuantos(secciones.tramites, 'trámite por atender', 'trámites por atender'),
      detalle: 'Solicitudes que nadie ha empezado',
      accion: 'Ver trámites',
      link: '/tramites'
    });
  if (Number(otros.respuestas))
    lista.push({
      id: 'respuestas',
      titulo: cuantos(Number(otros.respuestas), 'respuesta sin leer', 'respuestas sin leer'),
      detalle: 'Contestaron a una notificación',
      accion: 'Leer respuestas',
      link: '/admin/notificaciones'
    });
  lista.push(...alertasEIncidencias(secciones));
  if (Number(otros.vencidas))
    lista.push({
      id: 'pagos',
      titulo: cuantos(Number(otros.vencidas), 'mensualidad vencida', 'mensualidades vencidas'),
      detalle: 'Pagos que pasaron su fecha',
      accion: 'Ver pagos',
      link: '/admin/pagos'
    });
  return lista;
}

async function deLaFamilia(userId: number, rol: string) {
  const familia = familiaScope('a', userId, rol);
  const apoderado = rol === 'apoderado';
  const nombre = (r: RowDataPacket) => (apoderado ? ` de ${r.alumno}` : '');
  // Las mensualidades de meses futuros todavía no son una tarea.
  const pagos = await filas(
    `SELECT a.id, u.nombre alumno, p.periodo_id, SUM(p.cobros) cobros, SUM(p.total) total FROM (
       SELECT alumno_id, periodo_academico_id periodo_id, 1 cobros, monto total FROM pagos_matricula WHERE estado = 'pendiente'
       UNION ALL
       SELECT me.alumno_id, me.periodo_academico_id, 1, me.monto FROM mensualidades me WHERE me.estado = 'vencido'
         OR (me.estado = 'pendiente' AND me.año * 12 + ${MES}
           <= EXTRACT(YEAR FROM ${academicTodaySql}) * 12 + EXTRACT(MONTH FROM ${academicTodaySql}))
     ) p JOIN alumnos a ON a.id = p.alumno_id JOIN usuarios u ON u.id = a.usuario_id
     WHERE p.total > 0 AND ${familia.sql} AND EXISTS (
       SELECT 1 FROM matriculas m WHERE m.alumno_id = a.id AND m.periodo_academico_id = p.periodo_id) GROUP BY a.id, u.nombre, p.periodo_id ORDER BY u.nombre, a.id, p.periodo_id`,
    familia.params
  );
  const evaluaciones = await filas(
    `SELECT DISTINCT e.id, e.nombre, cu.nombre curso, a.id alumno_id, u.nombre alumno, pgc.periodo_academico_id periodo_id,
       TO_CHAR(e.fecha_evaluacion,'YYYY-MM-DD') dia, m.id matricula_id
     FROM evaluaciones e JOIN periodo_grado_cursos pgc ON pgc.id = e.periodo_grado_curso_id
     JOIN cursos cu ON cu.id = pgc.curso_id
     JOIN matriculas m ON m.curso_id = pgc.curso_id AND m.periodo_academico_id = pgc.periodo_academico_id
       AND COALESCE(m.grado_id, cu.grado_id) = pgc.grado_id AND m.estado = 'activa'
     JOIN alumnos a ON a.id = m.alumno_id JOIN usuarios u ON u.id = a.usuario_id
     WHERE e.estado = 'activa' AND e.fecha_evaluacion BETWEEN ${academicTodaySql} AND ${academicTodaySql} + 7 AND ${familia.sql}
     ORDER BY dia, curso, e.id`,
    familia.params
  );
  return [
    ...evaluaciones.map((e) => ({
      id: `evaluacion-${e.id}-${e.alumno_id}`,
      titulo: `Prepararse para ${e.nombre}${apoderado ? ` (${e.alumno})` : ''}`,
      detalle: `${e.curso}, evaluación del ${fecha(e.dia)}`,
      accion: 'Ver el curso',
      link: apoderado
        ? `/alumnos/${e.alumno_id}?vista=cursos&periodo_id=${e.periodo_id}`
        : `/estudiante/cursos/${e.matricula_id}`
    })),
    ...pagos.map((p) => ({
      id: `pagos-${p.id}-${p.periodo_id}`,
      titulo: `${cuantos(Number(p.cobros), 'pago pendiente', 'pagos pendientes')}${nombre(p)}`,
      detalle: `Total: S/ ${Number(p.total).toFixed(2)}`,
      accion: 'Ver pagos',
      link: apoderado ? `/alumnos/${p.id}?vista=pagos&periodo_id=${p.periodo_id}` : '/estudiante/pagos'
    }))
  ];
}

export async function getPendientes(req: AuthRequest, res: Response) {
  const { userId, rol } = req.user!;
  try {
    const lista =
      rol === 'profesor'
        ? await delProfesor(userId)
        : rol === 'administrador'
          ? await deLaAdministracion(userId)
          : rol === 'alumno' || rol === 'apoderado'
            ? await deLaFamilia(userId, rol)
            : [];
    return sendSuccess(res, lista);
  } catch (error) {
    logError('Error al calcular las tareas pendientes:', error);
    return sendError(res, 'No se pudieron cargar tus pendientes');
  }
}
