import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const schemaPath = fileURLToPath(new URL('../../db/schema.sql', import.meta.url));

export function getDatabaseName(databaseUrl) {
  let url;

  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('Database URL is not valid.');
  }

  const name = decodeURIComponent(url.pathname.replace(/^\//, ''));

  if (!name) {
    throw new Error('Database URL must include a database name.');
  }

  return name;
}

function getMaintenanceUrl(databaseUrl, databaseName) {
  const url = new URL(databaseUrl);
  url.pathname = `/${databaseName === 'postgres' ? 'template1' : 'postgres'}`;
  return url.toString();
}

function quoteIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

export async function ensureDatabase(databaseUrl) {
  const name = getDatabaseName(databaseUrl);
  const client = new pg.Client({ connectionString: getMaintenanceUrl(databaseUrl, name) });
  await client.connect();

  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);

    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE ${quoteIdentifier(name)}`);
    }
  } finally {
    await client.end();
  }

  return name;
}

export async function applySchema(databaseUrl) {
  const sql = await readFile(schemaPath, 'utf8');
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export async function setupDatabase(databaseUrl) {
  const name = await ensureDatabase(databaseUrl);
  await applySchema(databaseUrl);
  return name;
}
