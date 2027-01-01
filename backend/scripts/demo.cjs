'use strict';
// Demo para mostrar el sistema a otros colegios: nombre neutro y datos inventados. Uso: npm run demo (en backend).
// Cada arranque borra y vuelve a crear SOLO la base aulakipu_demo de un PostgreSQL propio en Docker.
// La conexión va fija aquí a propósito: nunca usa la de backend/.env, que es la del colegio real.
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CONTENEDOR = 'aulakipu-demo-pg';
const CLAVE = 'demo2027';
const DOMINIO = 'demo.edu';
const COLEGIO = { VITE_COLEGIO_NOMBRE: 'Tu Colegio', VITE_COLEGIO_LUGAR: 'Pucallpa, Ucayali', VITE_COLEGIO_LOGO: '/assets/logo-demo.png' };
const temporal = path.resolve(__dirname, '../var/demo');
// Se definen antes de cargar dist/: dotenv no reemplaza lo que ya existe, ni siquiera vacío.
Object.assign(process.env, {
  NODE_ENV: 'development',
  PORT: '3210',
  CORS_ORIGINS: 'http://localhost:5210',
  JWT_SECRET: require('node:crypto').randomBytes(48).toString('hex'),
  INSTITUTIONAL_EMAIL_DOMAIN: DOMINIO,
  DB_HOST: '127.0.0.1',
  DB_PORT: '55432',
  DB_USER: 'postgres',
  DB_PASSWORD: 'demo',
  DB_NAME: 'aulakipu_demo',
  DB_SSL: 'false',
  DB_SSL_CA_FILE: '',
  UPLOAD_DIRECTORY: path.join(temporal, 'uploads'),
  OPERATIONS_DIRECTORY: path.join(temporal, 'operaciones'),
  DNI_API_TOKEN: '',
  VAPID_PUBLIC_KEY: '',
  VAPID_PRIVATE_KEY: '',
  VAPID_SUBJECT: '',
  ENABLE_DEMO_SEED: 'false'
});
const postgres = require('../dist/config/postgres');
const { databaseSettings } = require('../dist/config/environment');
const { encryptPassword } = require('../dist/utils/encrypt');
const { academicToday } = require('../dist/utils/periodoVigencia');
const { mesesPago } = require('../dist/utils/pagos');
const { emitirRecibo } = require('../dist/utils/recibos');
const { evaluarAlertas } = require('../dist/utils/alertasReglas');
const { install } = require('./database.cjs');

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const dia = (fecha, suma) => {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + suma);
  return d.toISOString().slice(0, 10);
};
const diaSemana = (fecha) => new Date(`${fecha}T00:00:00Z`).getUTCDay();

async function conectar() {
  try {
    docker('info');
  } catch {
    throw new Error('Abre Docker Desktop, espera a que termine de iniciar y vuelve a ejecutar la demo');
  }
  if (docker('ps', '-a', '--filter', `name=^${CONTENEDOR}$`, '--format', '{{.Names}}')) docker('start', CONTENEDOR);
  else docker('run', '-d', '--name', CONTENEDOR, '-p', '127.0.0.1:55432:5432', '-e', 'POSTGRES_PASSWORD=demo', 'postgres:17');
  for (let intento = 0; ; intento++) {
    try {
      return await postgres.createConnection({ ...databaseSettings(), database: 'postgres' });
    } catch (error) {
      if (intento === 40) throw error;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

async function llenar(db) {
  const hoy = academicToday();
  const inicio = dia(hoy, -100);
  const insertar = async (tabla, columnas, filas) => {
    // Los ids se devuelven en el orden de las filas.
    const ids = [];
    for (let i = 0; i < filas.length; i += 1000) {
      const lote = filas.slice(i, i + 1000);
      await db.query(`INSERT INTO ${tabla} (${columnas}) VALUES ?`, [lote]);
      const [r] = await db.query(`SELECT id FROM ${tabla} ORDER BY id DESC LIMIT ${lote.length}`);
      ids.push(...r.map((x) => Number(x.id)).reverse());
    }
    return ids;
  };
  const [roles] = await db.query('SELECT id, nombre FROM roles');
  const rol = Object.fromEntries(roles.map((r) => [r.nombre, r.id]));
  const hash = encryptPassword(CLAVE);
  let correlativo = 0;
  const correo = (texto) => texto.normalize('NFD').replace(/[^a-zA-Z.]/g, '').toLowerCase();
  // DNI 000000NN: evidentemente inventados, no pueden ser de una persona real.
  const usuario = (nombre, apellido, rolNombre, genero, email) => {
    const n = ++correlativo;
    return [email || `${correo(nombre)}.${correo(apellido.split(' ')[0])}${n}@${DOMINIO}`, hash, nombre, apellido, String(n).padStart(8, '0'), genero, rol[rolNombre]];
  };
  const CU = 'email, password_hash, nombre, apellido, dni, genero, rol_id';

  const [admin] = await insertar('usuarios', CU, [usuario('Elena', 'Vargas Ruiz', 'administrador', 'F', `admin@${DOMINIO}`)]);
  const [periodo] = await insertar('periodos_academicos', 'nombre, fecha_inicio, fecha_fin, activo', [['Año escolar de demostración', inicio, dia(hoy, 100), 1]]);
  const grados = await insertar('grados', 'nombre, nivel, orden', [['5to Grado', 'Primaria', 5], ['6to Grado', 'Primaria', 6], ['1er Grado', 'Secundaria', 1]]);
  const materias = ['Matemática', 'Comunicación', 'Ciencia y Tecnología', 'Personal Social', 'Inglés', 'Arte y Cultura'];
  const cursos = await insertar('cursos', 'nombre, codigo', materias.map((m, i) => [m, `CUR-${i + 1}`]));

  const docentes = [['Marta', 'Salas Pinedo', 'F'], ['Jorge', 'Ríos Tello', 'M'], ['Lucía', 'Campos Vela', 'F'], ['Raúl', 'Paredes Soto', 'M'], ['Silvia', 'Torres Luna', 'F'], ['Hugo', 'Medina Rojas', 'M']];
  const usuariosDocentes = await insertar('usuarios', CU, docentes.map(([n, a, g], i) => usuario(n, a, 'profesor', g, i ? undefined : `profesor@${DOMINIO}`)));
  const profesores = await insertar('profesores', 'usuario_id, especialidad, fecha_ingreso', usuariosDocentes.map((u, i) => [u, materias[i], dia(hoy, -900)]));

  await insertar('periodo_grados', 'periodo_academico_id, grado_id', grados.map((g) => [periodo, g]));
  const ofertas = grados.flatMap((grado, g) => cursos.map((curso, c) => ({ grado, g, curso, c, profesor: profesores[c] })));
  (await insertar('periodo_grado_cursos', 'periodo_academico_id, grado_id, curso_id', ofertas.map((o) => [periodo, o.grado, o.curso]))).forEach((id, i) => (ofertas[i].id = id));
  await insertar('periodo_grado_curso_profesores', 'periodo_grado_curso_id, profesor_id', ofertas.map((o) => [o.id, o.profesor]));

  // Cuatro horas diarias; el desfase de 2 materias por grado evita que un docente se cruce.
  const horas = [['08:00', '08:45'], ['08:45', '09:30'], ['10:00', '10:45'], ['10:45', '11:30']];
  const dias = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes'];
  const clases = dias.flatMap((nombre, d) => horas.flatMap((h, i) => grados.map((_, g) => ({ nombre, d, h, oferta: ofertas[g * 6 + ((d * 4 + i + g * 2) % 6)] }))));
  await insertar('horarios', 'curso_id, profesor_id, periodo_academico_id, periodo_grado_curso_id, dia_semana, hora_inicio, hora_fin, aula',
    clases.map((c) => [c.oferta.curso, c.oferta.profesor, periodo, c.oferta.id, c.nombre, c.h[0], c.h[1], `Aula ${101 + c.oferta.g}`]));

  const nombres = [['Mateo', 'M'], ['Valentina', 'F'], ['Thiago', 'M'], ['Camila', 'F'], ['Liam', 'M'], ['Luciana', 'F'], ['Gael', 'M'], ['Antonella', 'F'], ['Iker', 'M'], ['Ariana', 'F'], ['Joaquín', 'M'], ['Zoe', 'F']];
  const apellidos = ['Flores', 'Ramírez', 'Pizango', 'Shupingahua', 'Díaz', 'Tuesta', 'Saavedra', 'Panduro', 'Gonzales', 'Ruiz', 'Vásquez', 'Del Águila', 'Reátegui', 'Huamán', 'Lozano', 'Mori', 'Ochoa', 'Navarro'];
  const alumnos = grados.flatMap((grado, g) => nombres.map(([n, genero], i) => ({ grado, g, i, k: g * 12 + i, nombre: n, genero, apellido: `${apellidos[(g * 12 + i) % 18]} ${apellidos[(g * 7 + i * 5 + 3) % 18]}` })));
  // Hermana del primer alumno: la familia de la demo ve a sus dos hijos.
  Object.assign(alumnos[12], { nombre: 'Daniela', genero: 'F', apellido: alumnos[0].apellido });
  const ua = await insertar('usuarios', CU, alumnos.map((a) => usuario(a.nombre, a.apellido, 'alumno', a.genero, a.k ? undefined : `alumno@${DOMINIO}`)));
  (await insertar('alumnos', 'usuario_id, codigo_alumno, grado_id, periodo_academico_id', alumnos.map((a, i) => [ua[i], `DEMO-${String(i + 1).padStart(3, '0')}`, a.grado, periodo]))).forEach((id, i) => (alumnos[i].id = id));

  // Una familia por alumno; la primera tiene dos hijos en grados distintos.
  const familias = alumnos.filter((a) => a.k !== 12);
  const madres = ['Rosa', 'Carmen', 'Julia', 'Patricia', 'Norma', 'Gloria'];
  const uf = await insertar('usuarios', CU, familias.map((a, i) => usuario(madres[i % 6], a.apellido, 'apoderado', 'F', i ? undefined : `familia@${DOMINIO}`)));
  const apoderados = await insertar('apoderados', 'usuario_id', uf.map((u) => [u]));
  await insertar('apoderado_alumno', 'apoderado_id, alumno_id, parentesco', [...familias.map((a, i) => [apoderados[i], a.id, 'Madre']), [apoderados[0], alumnos[12].id, 'Madre']]);

  const suyas = (a) => ofertas.slice(a.g * 6, a.g * 6 + 6);
  await insertar('matriculas', 'alumno_id, curso_id, grado_id, periodo_academico_id, fecha_matricula', alumnos.flatMap((a) => suyas(a).map((o) => [a.id, o.curso, a.grado, periodo, inicio])));

  // Tres evaluaciones por curso. Los alumnos 4 y 9 de cada grado van bajos en dos materias.
  const pruebas = [['Práctica calificada 1', 'practica', -75], ['Examen parcial', 'examen', -45], ['Práctica calificada 2', 'practica', -12]];
  const evaluaciones = ofertas.flatMap((o) => pruebas.map(([nombre, tipo, d], n) => ({ o, n, fila: [o.id, nombre, tipo, dia(hoy, d), admin] })));
  const idsEval = await insertar('evaluaciones', 'periodo_grado_curso_id, nombre, tipo, fecha_evaluacion, creado_por_usuario_id', evaluaciones.map((e) => e.fila));
  const enRiesgo = (a) => a.i === 4 || a.i === 9;
  await insertar('calificaciones', 'alumno_id, curso_id, periodo_academico_id, periodo_grado_curso_id, evaluacion_id, nota, tipo_evaluacion, registrado_por, fecha_evaluacion',
    evaluaciones.flatMap(({ o, n, fila }, e) => alumnos.filter((a) => a.g === o.g).map((a) => {
      const nota = enRiesgo(a) && o.c < 2 ? 8 + ((a.k + n) % 3) : 12 + ((a.k * 5 + o.c * 3 + n * 2) % 8);
      return [a.id, o.curso, periodo, o.id, idsEval[e], nota, fila[2], o.profesor, fila[3]];
    })));

  // Asistencia de los últimos 30 días con clases, hasta ayer: la de hoy se toma durante la demostración.
  const feriados = ['12-08', '12-09', '12-25', '01-01', '05-01', '06-29', '07-28', '07-29', '08-30', '10-08', '11-01'];
  const asistencias = [];
  for (let d = 30; d >= 1; d--) {
    const fecha = dia(hoy, -d);
    const semana = diaSemana(fecha);
    if (semana < 1 || semana > 5 || feriados.includes(fecha.slice(5))) continue;
    for (const a of alumnos) {
      const azar = (a.k * 7 + d * 11) % 40;
      const estado = a.i === 4 && d % 4 === 0 ? 'ausente' : a.i === 7 && d % 5 === 0 ? 'tardanza' : azar === 0 ? 'ausente' : azar === 1 ? 'tardanza' : azar === 2 ? 'justificado' : 'presente';
      for (const c of clases) if (c.d === semana - 1 && c.oferta.g === a.g)
        asistencias.push([a.id, c.oferta.curso, c.oferta.id, fecha, estado, estado === 'tardanza' ? 15 : 0, c.oferta.profesor]);
    }
  }
  await insertar('asistencias', 'alumno_id, curso_id, periodo_grado_curso_id, fecha, estado, minutos_tardanza, registrado_por', asistencias);

  // Matrícula y mensualidades desde el inicio; el mes actual y algunas familias quedan por pagar.
  const pagar = async (tipo, pagoId, persona, mes, año, monto, fechaPago, n) =>
    emitirRecibo(db, { tipo, pagoId, persona, periodo: tipo === 'sueldo' ? null : periodo, mes, año, monto, fechaPago, forma: ['Efectivo', 'Yape', 'Transferencia'][n % 3], operacion: n % 3 ? String(100000 + n * 37) : null, pagador: null, usuarioId: admin });
  const meses = [];
  for (let f = `${inicio.slice(0, 7)}-01`; f <= hoy; f = `${dia(f, 32).slice(0, 7)}-01`) meses.push(f);
  await db.beginTransaction();
  for (const a of alumnos) {
    const [id] = await insertar('pagos_matricula', 'alumno_id, periodo_academico_id, monto, estado, fecha_pago', [[a.id, periodo, 150, 'pagado', inicio]]);
    await pagar('matricula', id, a.id, null, null, 150, inicio, a.k);
    for (const f of meses) {
      const actual = f.slice(0, 7) === hoy.slice(0, 7);
      const debe = actual || (a.k % 6 === 4 && f === meses.at(-2));
      const fechaPago = f < inicio ? inicio : dia(f, 4);
      const [mes, año] = [mesesPago[Number(f.slice(5, 7)) - 1], Number(f.slice(0, 4))];
      const [pago] = await insertar('mensualidades', 'alumno_id, periodo_academico_id, monto, mes, año, estado, fecha_pago', [[a.id, periodo, 180, mes, año, actual ? 'pendiente' : debe ? 'vencido' : 'pagado', debe ? null : fechaPago]]);
      if (!debe) await pagar('mensualidad', pago, a.id, mes, año, 180, fechaPago, a.k);
    }
  }
  for (const [n, p] of profesores.entries()) for (const f of meses.slice(0, -1)) {
    const [mes, año, fechaPago] = [mesesPago[Number(f.slice(5, 7)) - 1], Number(f.slice(0, 4)), dia(f, 27)];
    const [id] = await insertar('sueldos', 'profesor_id, salario_base, monto_total, mes, año, estado, fecha_pago, registrado_por', [[p, 1400, 1400, mes, año, 'pagado', fechaPago, admin]]);
    await pagar('sueldo', id, p, mes, año, 1400, fechaPago, n);
  }
  await db.commit();

  let manana = dia(hoy, 1);
  while ([0, 6].includes(diaSemana(manana))) manana = dia(manana, 1);
  await insertar('tareas_curso', 'periodo_grado_curso_id, fecha_entrega, texto, creado_por_usuario_id', ofertas.filter((o) => o.c < 2).map((o) => [o.id, manana, o.c ? 'Leer el cuento de la página 32 y escribir un resumen' : 'Resolver los ejercicios 1 al 8 de fracciones', usuariosDocentes[o.c]]));
  await insertar('incidencias', 'alumno_id, periodo_academico_id, reportado_por, fecha, tipo, gravedad, lugar, descripcion, medida_tomada, apoderado_notificado, estado', [
    [alumnos[4].id, periodo, usuariosDocentes[0], dia(hoy, -6), 'conducta', 'moderada', 'Aula 101', 'Interrumpió la clase varias veces.', 'Conversación con tutoría', 1, 'en_seguimiento'],
    [alumnos[21].id, periodo, usuariosDocentes[2], dia(hoy, -3), 'citacion_apoderado', 'leve', 'Patio', 'No trajo sus materiales por tercera vez.', null, 0, 'abierta']
  ]);
  await insertar('eventos_calendario', 'titulo, fecha, hora_inicio, hora_fin, tipo, periodo_academico_id, creado_por_usuario_id', [
    ['Reunión de padres de familia', dia(manana, 7), '18:00', '19:30', 'reunion', periodo, admin],
    ['Feria de ciencias', dia(manana, 14), '09:00', '12:00', 'institucional', periodo, admin]
  ]);
  await insertar('notificaciones', 'titulo, mensaje, usuario_id', uf.map((u) => ['Reunión de padres de familia', 'Los esperamos la próxima semana a las 6 de la tarde en el patio del colegio.', u]));
}

async function main() {
  const servidor = await conectar();
  await servidor.query('DROP DATABASE IF EXISTS aulakipu_demo WITH (FORCE)');
  await servidor.query('CREATE DATABASE aulakipu_demo');
  await servidor.end();
  fs.rmSync(temporal, { recursive: true, force: true });
  for (const k of ['UPLOAD_DIRECTORY', 'OPERATIONS_DIRECTORY']) fs.mkdirSync(process.env[k], { recursive: true });

  const pool = postgres.createPool(databaseSettings());
  const db = await pool.getConnection();
  await install(db);
  await llenar(db);
  db.release();
  const alertas = await evaluarAlertas(pool);
  // Si los datos dejan de cumplir las reglas del sistema, la demo falla aquí y no delante del director.
  if (alertas.evaluados !== 36 || !alertas.creadas) throw new Error('Los datos de la demo no generaron alertas');
  await pool.end();

  const raiz = path.resolve(__dirname, '../..');
  const hijos = [
    spawn(process.execPath, ['dist/server.js'], { cwd: path.join(raiz, 'backend'), stdio: 'inherit' }),
    spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', '5210'], {
      cwd: path.join(raiz, 'frontend'), stdio: 'inherit', env: { ...process.env, ...COLEGIO, VITE_API_PROXY_TARGET: 'http://localhost:3210' }
    })
  ];
  const cerrar = () => hijos.forEach((h) => h.kill());
  process.once('SIGINT', cerrar);
  process.once('SIGTERM', cerrar);
  hijos.forEach((h) => h.once('exit', cerrar));
  console.log(`\nDemo lista: http://localhost:5210\nUsuarios: admin@, profesor@, alumno@ y familia@${DOMINIO} (clave: constante CLAVE de backend/scripts/demo.cjs)\nCtrl+C para cerrar.\n`);
}
main().catch((error) => {
  console.error('No se pudo preparar la demo:', error.message);
  process.exit(1);
});
