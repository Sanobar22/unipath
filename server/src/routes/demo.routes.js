import { Router } from 'express';
import { clear, seed } from '../controllers/demo.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.post('/seed', seed);
router.delete('/', clear);

export default router;
