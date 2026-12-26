import { setupDatabase } from '../src/db/setup.js';

const useTestDatabase = process.argv.includes('--test');
const variableName = useTestDatabase ? 'TEST_DATABASE_URL' : 'DATABASE_URL';
const databaseUrl = process.env[variableName];

if (!databaseUrl) {
  console.error(`${variableName} is missing. Add it to server/.env.`);
  process.exit(1);
}

try {
  const name = await setupDatabase(databaseUrl);
  console.log(`Database "${name}" is ready.`);
} catch (error) {
  console.error(`Database setup failed: ${error.message}`);
  console.error('Check that PostgreSQL is running and that server/.env has the correct URL.');
  process.exitCode = 1;
}
