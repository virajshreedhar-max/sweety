import express from 'express';
import { errorHandler, notFound } from './middleware/error-handler.js';
import authRoutes from './routes/auth.routes.js';

const app = express();

app.use(express.json());
app.use('/api/auth', authRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
