import express from 'express';
import { errorHandler, notFound } from './middleware/error-handler.js';
import authRoutes from './routes/auth.routes.js';
import readingsRoutes from './routes/readings.routes.js';
import reportsRoutes from './routes/reports.routes.js';

const app = express();

app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/readings', readingsRoutes);
app.use('/api/reports', reportsRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
