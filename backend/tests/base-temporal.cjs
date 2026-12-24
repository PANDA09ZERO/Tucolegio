// Base temporal de pruebas con el esquema real.
const { install } = require('../scripts/database.cjs');
// Los datos de prueba fijan sus propios ids: las secuencias empiezan más arriba para no chocar.
async function instalar(db, { referencias = true } = {}) {
  await install(db);
  const [tablas] = await db.query(
    "SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND is_identity='YES'"
  );
  for (const t of tablas) await db.query(`ALTER TABLE ${t.table_name} ALTER COLUMN id RESTART WITH 1000`);
  if (referencias) return;
  // Fixtures parciales: sin claves foráneas y con sus propios roles.
  const [fks] = await db.query(
    "SELECT conrelid::regclass::text tabla, conname FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace"
  );
  for (const fk of fks) await db.query(`ALTER TABLE ${fk.tabla} DROP CONSTRAINT "${fk.conname}"`);
  await db.query('DELETE FROM roles');
}
module.exports = { instalar };
