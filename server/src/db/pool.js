import pg from 'pg';
import { config } from '../config.js';

// PostgreSQL DATE values arrive as JavaScript Date objects by default.
// Type 1082 is DATE. Returning the raw string keeps "YYYY-MM-DD" unchanged.
pg.types.setTypeParser(1082, (value) => value);

export function createPool(connectionString) {
  return new pg.Pool({ connectionString });
}

export const pool = createPool(config.databaseUrl);
