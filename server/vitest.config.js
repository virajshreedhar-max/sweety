import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Vitest does not read server/.env by itself.
const envPath = fileURLToPath(new URL('./.env', import.meta.url));

if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

export default defineConfig({
  test: {
    // Run test files one at a time so they share the test database safely.
    fileParallelism: false,
    globalSetup: ['./test/global-setup.js'],
    setupFiles: ['./test/setup-env.js'],
  },
});
