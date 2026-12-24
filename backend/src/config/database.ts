import { createPool } from './postgres';
import { databaseSettings } from './environment';
// Pool de conexiones a PostgreSQL: se reutilizan conexiones abiertas en lugar de abrir una por consulta.
const pool = createPool(databaseSettings());
export default pool;
