import { Router } from 'express';
import env from '../config/env.js';
import { getDbStatus } from '../config/db.js';

const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'unipath-api',
      environment: env.NODE_ENV,
      database: getDbStatus(),
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
