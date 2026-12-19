import { Pool, types } from 'pg';
import { env } from './env';

// Keep PostgreSQL DATE columns (OID 1082) as exact 'YYYY-MM-DD' strings
// so local server timezones never shift coverage or incident dates.
const PG_DATE_OID = 1082;
types.setTypeParser(PG_DATE_OID, (value: string) => value);

export const pool = new Pool({
  connectionString: env.databaseUrl || undefined,
});

pool.on('error', (error: Error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});
