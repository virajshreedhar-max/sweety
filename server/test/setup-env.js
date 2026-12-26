if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL is missing. Add it to server/.env.');
}

// The app reads DATABASE_URL, so point it at the test database during tests.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
