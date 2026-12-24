const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createPool } = require('../dist/config/postgres');
const { databaseSettings } = require('../dist/config/environment');

test('adaptador PostgreSQL: parámetros, tipos, zona horaria y transacciones', async (t) => {
  const db = createPool(databaseSettings());
  const connection = await db.getConnection();
  try {
    await connection.query('CREATE TEMP TABLE prueba(id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nombre TEXT UNIQUE)');
    await t.test('? dentro de textos no es parámetro; listas y filas múltiples se expanden', async () => {
      const [result] = await connection.query('INSERT INTO prueba(nombre) VALUES ?', [[['¿qué?'], ['b']]]);
      assert.equal(result.insertId, 1);
      assert.equal(result.affectedRows, 2);
      const [rows] = await connection.query("SELECT id, '?' signo FROM prueba WHERE nombre IN (?)", [['¿qué?', 'b']]);
      assert.deepEqual(rows.map((r) => [r.id, r.signo]), [[1, '?'], [2, '?']]);
      await assert.rejects(connection.query('SELECT ?::int', [1, 2]));
    });
    await t.test('un valor con comillas viaja como dato, no como SQL', async () => {
      const [rows] = await connection.query('SELECT ?::text valor', ["'; DROP TABLE prueba; --"]);
      assert.equal(rows[0].valor, "'; DROP TABLE prueba; --");
    });
    await t.test('la sesión usa la hora de Lima', async () => {
      const [rows] = await db.query("SELECT DATE('2026-01-02 03:00:00+00'::timestamptz)::text dia");
      assert.equal(rows[0].dia, '2026-01-01');
    });
    await t.test('confirmar una transacción fallida avisa en vez de aparentar éxito', async () => {
      await connection.beginTransaction();
      await assert.rejects(connection.query("INSERT INTO prueba(nombre) VALUES('b')"), (e) => e.code === '23505');
      await assert.rejects(connection.commit(), /no se confirmó/);
    });
  } finally {
    connection.release();
    await db.end();
  }
});
