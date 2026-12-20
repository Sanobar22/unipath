
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';

// Routes
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import applicationRoutes from './routes/application.routes.js';
import documentRoutes from './routes/document.routes.js';
import scholarshipRoutes from './routes/scholarship.routes.js';
import sopRoutes from './routes/sop.routes.js';
import recommenderRoutes from './routes/recommender.routes.js';
import recommendationRoutes from './routes/recommendation.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import demoRoutes from './routes/demo.routes.js';

// Middleware
import { apiLimiter } from './middleware/rateLimiter.js';
import {
  notFound,
  errorHandler,
} from './middleware/errorHandler.js';

const app = express();

// Trust proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Body parser
app.use(express.json({ limit: '100kb' }));

// API rate limiter
app.use('/api', apiLimiter);

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/scholarships', scholarshipRoutes);
app.use('/api/sops', sopRoutes);
app.use('/api/recommenders', recommenderRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/demo', demoRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

export default app;
