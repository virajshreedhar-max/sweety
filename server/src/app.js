import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import readingsRoutes from './routes/readings.routes.js';
import reportsRoutes from './routes/reports.routes.js';

const clientDistPath = fileURLToPath(new URL('../../client/dist', import.meta.url));
const clientIndexPath = path.join(clientDistPath, 'index.html');

const app = express();

app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/readings', readingsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/admin', adminRoutes);

// In production the API also serves the built React app from one origin.
if (config.isProduction) {
  app.use(express.static(clientDistPath));

  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || !existsSync(clientIndexPath)) {
      next();
      return;
    }

    res.sendFile(clientIndexPath);
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;
