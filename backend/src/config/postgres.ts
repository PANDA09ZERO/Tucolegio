import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';

// Adaptador de PostgreSQL: el resto del código consulta con `?` y recibe `[filas]` o `[resultado]`.
export interface RowDataPacket {
  [column: string]: any;
}
export interface ResultSetHeader {
  affectedRows: number;
  insertId: number;
}
export interface DatabaseSettings extends pg.PoolConfig {
  dateStrings?: boolean;
}
interface Queryable {
  query<T = any>(sql: string, params?: readonly unknown[]): Promise<[T, undefined]>;
}
export interface PoolConnection extends Queryable {
  beginTransaction(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  release(): void;
  destroy(): void;
}
export interface Pool extends Queryable {
  getConnection(): Promise<PoolConnection>;
  end(): Promise<void>;
}
export interface Connection extends Omit<PoolConnection, 'release' | 'destroy'> {
  end(): Promise<void>;
}

// Códigos SQLSTATE que la aplicación traduce a mensajes.
export const PG_DUPLICADO = '23505';
export const PG_REFERENCIA = '23503';
export const PG_SIN_TABLA = '42P01';
export const PG_BLOQUEOS = ['40P01', '55P03'];

const { BOOL, INT8, DATE } = pg.types.builtins;
const parsers = (dateStrings?: boolean): pg.CustomTypesConfig => ({
  getTypeParser: (oid: number, format?: any): any => {
    if (oid === BOOL) return (value: string) => (value === 't' ? 1 : 0);
    if (oid === INT8) return Number;
    if (oid === DATE)
      return dateStrings ? (value: string) => value : (value: string) => new Date(value + 'T00:00:00Z');
    return pg.types.getTypeParser(oid, format);
  }
});
// Las fechas de JavaScript se guardan por su día UTC, igual que se leen.
pg.defaults.parseInputDatesAsUTC = true;

// `?` pasa a `$n`; un arreglo se expande para IN (?) y un arreglo de filas para VALUES ?.
export function compile(sql: string, params: readonly unknown[] = []) {
  const values: unknown[] = [];
  let next = 0;
  const bind = (value: unknown): string => {
    if (Array.isArray(value))
      return value.map((item) => (Array.isArray(item) ? `(${bind(item)})` : bind(item))).join(', ');
    values.push(typeof value === 'boolean' ? Number(value) : value === undefined ? null : value);
    return '$' + values.length;
  };
  const text = sql.replace(/'(?:[^']|'')*'|"[^"]*"|--[^\n]*|\?/g, (token) => {
    if (token !== '?') return token;
    if (next >= params.length) throw new Error('Faltan parámetros en la consulta');
    return bind(params[next++]);
  });
  if (next !== params.length) throw new Error('Sobran parámetros en la consulta');
  return { text, values };
}

async function run(client: pg.Pool | pg.ClientBase, sql: string, params?: readonly unknown[]): Promise<any> {
  const insert = /^\s*INSERT\b/i.test(sql);
  const { text, values } = compile(insert ? sql + ' RETURNING *' : sql, params);
  // Sin valores se usa el protocolo simple, que admite varias sentencias (instalación del esquema).
  const result = values.length ? await client.query(text, values) : await client.query(text);
  if (['INSERT', 'UPDATE', 'DELETE'].includes(result.command))
    return [{ affectedRows: result.rowCount ?? 0, insertId: Number(result.rows[0]?.id ?? 0) }, undefined];
  return [result.rows, undefined];
}
const transactions = (client: pg.ClientBase) => ({
  query: (sql: string, params?: readonly unknown[]) => run(client, sql, params),
  beginTransaction: async () => void (await client.query('BEGIN')),
  commit: async () => {
    // PostgreSQL convierte en silencio el COMMIT de una transacción fallida en ROLLBACK.
    if ((await client.query('COMMIT')).command !== 'COMMIT') throw new Error('La transacción no se confirmó');
  },
  rollback: async () => void (await client.query('ROLLBACK'))
});

// Supabase trabaja en UTC: sin esto, DATE(...) y las fechas sin hora caerían en el día anterior o siguiente.
const horaDeLima = async (client: pg.ClientBase) => void (await client.query("SET TIME ZONE 'America/Lima'"));

export function createPool({ dateStrings, ...settings }: DatabaseSettings): Pool {
  const pool = new pg.Pool({ ...settings, types: parsers(dateStrings), onConnect: horaDeLima });
  // Sin este manejador, una conexión inactiva cortada por el servidor detendría el proceso.
  pool.on('error', (error) => console.error('Conexión inactiva perdida:', (error as any).code || 'desconocido'));
  // Cierra las conexiones sin uso antes de que Vercel congele la función.
  if (process.env.VERCEL) attachDatabasePool(pool);
  return {
    query: (sql: string, params?: readonly unknown[]) => run(pool, sql, params),
    getConnection: async () => {
      const client = await pool.connect();
      return { ...transactions(client), release: () => client.release(), destroy: () => client.release(true) };
    },
    end: () => pool.end()
  };
}
export async function createConnection({ dateStrings, ...settings }: DatabaseSettings): Promise<Connection> {
  const client = new pg.Client({ ...settings, types: parsers(dateStrings) });
  await client.connect();
  await horaDeLima(client);
  return { ...transactions(client), end: () => client.end() };
}
