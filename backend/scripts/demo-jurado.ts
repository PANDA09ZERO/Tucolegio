// Alumno en riesgo y su apoderado, para la demostración ante el jurado. Solo base local.
// Uso: npx tsx scripts/demo-jurado.ts
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import pool from '../src/config/database';
import { databaseSettings } from '../src/config/environment';
import { evaluarAlertas } from '../src/utils/alertasReglas';
import { avisarFamilia } from '../src/utils/avisos';
import { encryptPassword } from '../src/utils/encrypt';
import { academicToday, periodoVigenteSql } from '../src/utils/periodoVigencia';

const ALUMNO = { email: 'mateo.demo@escuela.edu', password: 'mateo2026', nombre: 'Mateo', apellido: 'Ramírez Torres' };
const APODERADO = { email: 'elena.demo@escuela.edu', password: 'elena2026', nombre: 'Elena', apellido: 'Torres Díaz' };
const GRADO = '1er Grado';
const NOTAS: [curso: string, evaluacion: string, tipo: string, diasAtras: number, nota: number][] = [
  ['Matemáticas', 'Práctica calificada 1', 'practica', 20, 8],
  ['Matemáticas', 'Examen mensual', 'examen', 6, 9],
  ['COMUNICACIÓN IV', 'Comprensión lectora', 'practica', 12, 10],
  ['Inglés', 'Vocabulario', 'practica', 9, 16]
];
const INCIDENCIAS = [
  { dias: 17, hora: '09:40', tipo: 'conducta', texto: 'Conducta', gravedad: 'leve', estado: 'cerrada', lugar: 'Aula',
    descripcion: 'Interrumpió la clase varias veces y no siguió las indicaciones de la docente.',
    medida: 'Conversación con el alumno al terminar la clase.', resolucion: 'El alumno reconoció su conducta y se comprometió a mejorar.' },
  { dias: 8, hora: '10:30', tipo: 'agresion', texto: 'Agresión', gravedad: 'grave', estado: 'en_seguimiento', lugar: 'Patio',
    descripcion: 'Empujó a un compañero durante el recreo tras una discusión. No hubo lesiones.',
    medida: 'Se separó a los alumnos y se derivó el caso a tutoría.', resolucion: null },
  { dias: 4, hora: '12:15', tipo: 'citacion_apoderado', texto: 'Citación al apoderado', gravedad: 'moderada', estado: 'abierta', lugar: 'Dirección',
    descripcion: 'Se cita a la familia para conversar sobre las faltas, las notas y la conducta del alumno.',
    medida: 'Reunión pendiente con tutoría.', resolucion: null }
];

const hoy = academicToday();
const hace = (dias: number) => {
  const d = new Date(hoy + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - dias);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

async function main() {
  if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '::1'].includes(String(databaseSettings().host)))
    throw new Error('Solo instalación local de desarrollo');
  const db = await pool.getConnection();
  const insertar = async (tabla: string, fila: Record<string, unknown>) =>
    (await db.query<ResultSetHeader>(`INSERT INTO ${tabla} SET ?`, [fila]))[0].insertId;
  const buscar = async (sql: string, params: unknown[], error: string) => {
    const [rows] = await db.query<RowDataPacket[]>(sql, params);
    if (!rows.length) throw new Error(error);
    return rows;
  };
  try {
    await db.beginTransaction();
    const [periodo] = await buscar(
      `SELECT id FROM periodos_academicos pa WHERE ${periodoVigenteSql('pa')} ORDER BY id DESC LIMIT 1`, [], 'No hay periodo vigente');
    const ofertas = await buscar(
      `SELECT o.id, o.grado_id, o.curso_id, c.nombre curso FROM periodo_grado_cursos o JOIN grados g ON g.id = o.grado_id
       JOIN cursos c ON c.id = o.curso_id WHERE o.periodo_academico_id = ? AND g.nombre = ? AND g.nivel = 'Primaria'`,
      [periodo.id, GRADO], 'El grado no tiene cursos en el periodo vigente');
    const [admin] = await buscar(
      "SELECT u.id FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'administrador' AND u.activo = 1 ORDER BY u.id LIMIT 1",
      [], 'No hay administrador activo');
    const oferta = (curso: string) => {
      const o = ofertas.find((x) => x.curso === curso);
      if (!o) throw new Error('Curso no ofertado: ' + curso);
      return o;
    };
    const cuenta = async ({ password, ...datos }: typeof ALUMNO, rol: string) => {
      const [r] = await buscar('SELECT id FROM roles WHERE nombre = ?', [rol], 'Rol no disponible: ' + rol);
      return insertar('usuarios', { ...datos, password_hash: encryptPassword(password), rol_id: r.id, activo: 1, debe_cambiar_password: 0 });
    };

    const alumnoId = await insertar('alumnos', {
      usuario_id: await cuenta(ALUMNO, 'alumno'), codigo_alumno: 'DEMO-JURADO', grado_id: ofertas[0].grado_id,
      periodo_academico_id: periodo.id, estado: 'matriculado'
    });
    const apoderadoId = await insertar('apoderados', { usuario_id: await cuenta(APODERADO, 'apoderado'), ocupacion: 'Comerciante' });
    await insertar('apoderado_alumno', { apoderado_id: apoderadoId, alumno_id: alumnoId, parentesco: 'Madre' });
    for (const o of ofertas)
      await insertar('matriculas', {
        alumno_id: alumnoId, curso_id: o.curso_id, periodo_academico_id: periodo.id, grado_id: o.grado_id,
        estado: 'activa', observaciones: 'DEMO-JURADO'
      });

    for (const [curso, nombre, tipo, dias, nota] of NOTAS) {
      const o = oferta(curso), fecha = hace(dias);
      const evaluacionId = await insertar('evaluaciones', {
        periodo_grado_curso_id: o.id, nombre, tipo, fecha_evaluacion: fecha, nota_maxima: 20, estado: 'activa', creado_por_usuario_id: admin.id
      });
      await insertar('calificaciones', {
        alumno_id: alumnoId, curso_id: o.curso_id, periodo_academico_id: periodo.id, periodo_grado_curso_id: o.id,
        evaluacion_id: evaluacionId, nota, tipo_evaluacion: tipo, fecha_evaluacion: fecha
      });
    }

    // 15 días de clase recientes: 4 faltas, 3 tardanzas y el resto presente.
    const dias = [...new Set(Array.from({ length: 21 }, (_, i) => hace(i + 1)))].slice(0, 15);
    const mate = oferta('Matemáticas');
    // No puede faltar el día en que rindió una evaluación o tuvo una incidencia.
    const ocupados = [...NOTAS.map((n) => hace(n[3])), ...INCIDENCIAS.map((i) => hace(i.dias))];
    const libres = dias.filter((d) => !ocupados.includes(d));
    for (const fecha of dias) {
      const i = libres.indexOf(fecha);
      const estado = [0, 2, 4, 6].includes(i) ? 'ausente' : [1, 3, 5].includes(i) ? 'tardanza' : 'presente';
      await insertar('asistencias', {
        alumno_id: alumnoId, curso_id: mate.curso_id, periodo_grado_curso_id: mate.id, fecha, estado,
        minutos_tardanza: estado === 'tardanza' ? 15 : 0
      });
    }

    for (const i of INCIDENCIAS) {
      const fecha = hace(i.dias), cerrada = i.estado === 'cerrada';
      await insertar('incidencias', {
        alumno_id: alumnoId, periodo_academico_id: periodo.id, reportado_por: admin.id, fecha, hora: i.hora, tipo: i.tipo,
        gravedad: i.gravedad, lugar: i.lugar, descripcion: i.descripcion, medida_tomada: i.medida, apoderado_notificado: 1,
        estado: i.estado, resolucion: i.resolucion, cerrada_por: cerrada ? admin.id : null, cerrada_en: cerrada ? new Date() : null
      });
      // Mismo aviso que envía la pantalla de incidencias.
      await avisarFamilia(db, alumnoId, {
        titulo: 'Incidencia de conducta: {alumno}',
        mensaje: `${i.texto} (${i.gravedad}) registrada el ${fecha}. ${i.descripcion}`,
        prioridad: i.gravedad === 'grave' ? 'alta' : 'normal',
        linkApoderado: `/alumnos/${alumnoId}?vista=incidencias`
      }, { apoderados: true });
    }
    await db.commit();
    console.log('Alumno', alumnoId, 'creado');
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
  // La alerta de riesgo la genera la revisión real del sistema.
  console.log(await evaluarAlertas(pool));
}
main()
  .catch((error) => {
    console.error(error.code === 'ER_DUP_ENTRY' ? 'Los usuarios de demostración ya existen' : error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
