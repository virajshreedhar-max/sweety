import { getDatabaseName, setupDatabase } from '../src/db/setup.js';

export default async function setup() {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  const databaseUrl = process.env.DATABASE_URL;

  if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL is missing. Add it to server/.env.');
  }

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing. Add it to server/.env.');
  }

  if (getDatabaseName(testDatabaseUrl) === getDatabaseName(databaseUrl)) {
    throw new Error('TEST_DATABASE_URL must use a different database than DATABASE_URL.');
  }

  await setupDatabase(testDatabaseUrl);
}
