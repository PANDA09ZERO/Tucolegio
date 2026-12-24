const { spawnSync } = require('node:child_process');
const { databaseSettings } = require('../dist/config/environment');
// Las pruebas crean y borran bases: nunca contra Supabase u otro servidor remoto.
if (!['localhost', '127.0.0.1', '::1'].includes(databaseSettings().host)) {
  console.error('Las pruebas necesitan un PostgreSQL local. Define DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_SSL=false.');
  process.exit(1);
}
for (const file of [
  'postgres.integration.test.cjs',
  'credentials.test.cjs',
  'libreta-rules.test.cjs',
  'periodo-vigencia.test.cjs',
  'profesores.test.cjs',
  'profesores.integration.test.cjs',
  'estudiantes.test.cjs',
  'estudiantes.integration.test.cjs',
  'payments.test.cjs',
  'payments.integration.test.cjs',
  'recibos.integration.test.cjs',
  'operations.test.cjs',
  'asignaciones.integration.test.cjs',
  'familia.test.cjs',
  'tareas-avisos.integration.test.cjs',
  'incidencias.test.cjs',
  'alertas-reglas.test.cjs',
  'integral.test.cjs',
  'integral.integration.test.cjs',
  'ai-removal.test.cjs',
  'production.test.cjs',
  'production.integration.test.cjs',
  'private-prompt.test.cjs',
  'superadmin.integration.test.cjs',
  'vercel.integration.test.cjs'
]) {
  const result = spawnSync(process.execPath, ['tests/' + file], {
    stdio: 'inherit',
    env: process.env,
    windowsHide: true
  });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
