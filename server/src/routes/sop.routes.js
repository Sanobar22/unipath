import { Router } from 'express';
import { create, detail, list, remove, update } from '../controllers/sop.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createSopSchema,
  listSopsQuerySchema,
  sopIdParamSchema,
  updateSopSchema,
} from '../validators/sop.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listSopsQuerySchema }), list);
router.post('/', validate({ body: createSopSchema }), create);
router.get('/:id', validate({ params: sopIdParamSchema }), detail);
router.patch('/:id', validate({ params: sopIdParamSchema, body: updateSopSchema }), update);
router.delete('/:id', validate({ params: sopIdParamSchema }), remove);

export default router;
