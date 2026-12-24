import mysql from 'mysql2/promise';
import { databaseSettings } from './environment';
// Pool de conexiones a MySQL: se reutilizan conexiones abiertas en lugar de abrir una por consulta.
const pool = mysql.createPool(databaseSettings());
export default pool;
