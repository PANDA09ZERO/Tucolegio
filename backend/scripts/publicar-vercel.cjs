// Publica en Vercel: copia la configuración de backend/.env (sin mostrarla), crea claves propias y despliega.
// Uso: node backend/scripts/publicar-vercel.cjs <nombre-del-proyecto>
// La cuenta es la de ~/.vercel-panda, aparte de la que use el resto de la PC. Para entrar:
//   vercel login --global-config <carpeta del usuario>/.vercel-panda
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const raiz = path.resolve(__dirname, '../..');
const env = require('dotenv').parse(fs.readFileSync(path.join(raiz, 'backend/.env')));
const proyecto = process.argv[2];
if (!/^[a-z0-9][a-z0-9-]{1,50}$/.test(proyecto || '')) throw new Error('Indica el nombre del proyecto, por ejemplo: aulakipu');

const cuenta = path.join(os.homedir(), '.vercel-panda');
if (!fs.existsSync(path.join(cuenta, 'auth.json'))) throw new Error('Primero entra a Vercel con la cuenta de panda');

function vercel(orden, input) {
  // Los valores van por la entrada estándar: así no quedan en el historial ni en la lista de procesos.
  const r = spawnSync(`vercel ${orden} --global-config "${cuenta}"`, {
    cwd: raiz, shell: true, input, encoding: 'utf8', stdio: [input === undefined ? 'inherit' : 'pipe', input === undefined ? 'inherit' : 'pipe', input === undefined ? 'inherit' : 'pipe']
  });
  if (r.status !== 0) throw new Error(`Falló: vercel ${orden}\n${r.stderr || ''}`);
}
vercel('whoami');
vercel(`link --yes --project ${proyecto}`);
const valores = { DB_SSL_CA_FILE: 'database/supabase-ca.crt', DB_CONNECTION_LIMIT: '3', MAX_UPLOAD_BYTES: String(4 * 1024 * 1024) };
for (const k of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_SSL', 'JWT_EXPIRES_IN', 'INSTITUTIONAL_EMAIL_DOMAIN', 'DNI_API_TOKEN', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'])
  if (env[k]) valores[k] = env[k];
// Claves nuevas en cada publicación con este script: todos vuelven a iniciar sesión.
for (const k of ['JWT_SECRET', 'CRON_SECRET']) valores[k] = randomBytes(48).toString('hex');
for (const [k, v] of Object.entries(valores)) {
  vercel(`env add ${k} production --force`, v);
  console.log('Guardada', k);
}
vercel('deploy --prod --yes');
