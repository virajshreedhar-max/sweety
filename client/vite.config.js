import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Keep this port in sync with PORT in server/.env.
      '/api': 'http://localhost:3000',
    },
  },
});
