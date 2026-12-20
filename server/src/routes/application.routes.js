import { Router } from 'express';
import {
  archive,
  compare,
  create,
  detail,
  list,
  remove,
  restore,
  update,
  updateStatus,
} from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  applicationIdParamSchema,
  compareApplicationsQuerySchema,
  createApplicationSchema,
  listApplicationsQuerySchema,
  updateApplicationSchema,
  updateApplicationStatusSchema,
} from '../validators/application.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listApplicationsQuerySchema }), list);
router.post('/', validate({ body: createApplicationSchema }), create);
router.get('/compare', validate({ query: compareApplicationsQuerySchema }), compare);

router.get('/:id', validate({ params: applicationIdParamSchema }), detail);
router.patch(
  '/:id',
  validate({ params: applicationIdParamSchema, body: updateApplicationSchema }),
  update
);
router.patch(
  '/:id/status',
  validate({ params: applicationIdParamSchema, body: updateApplicationStatusSchema }),
  updateStatus
);
router.patch('/:id/archive', validate({ params: applicationIdParamSchema }), archive);
router.patch('/:id/restore', validate({ params: applicationIdParamSchema }), restore);
router.delete('/:id', validate({ params: applicationIdParamSchema }), remove);

export default router;
