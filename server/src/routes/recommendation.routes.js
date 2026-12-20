import { Router } from 'express';
import {
  create,
  detail,
  list,
  remind,
  remove,
  update,
} from '../controllers/recommendation.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createRecommendationRequestSchema,
  listRecommendationRequestsQuerySchema,
  resourceIdParamSchema,
  updateRecommendationRequestSchema,
} from '../validators/recommendation.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listRecommendationRequestsQuerySchema }), list);
router.post('/', validate({ body: createRecommendationRequestSchema }), create);
router.get('/:id', validate({ params: resourceIdParamSchema }), detail);
router.patch(
  '/:id',
  validate({ params: resourceIdParamSchema, body: updateRecommendationRequestSchema }),
  update
);
router.post('/:id/remind', validate({ params: resourceIdParamSchema }), remind);
router.delete('/:id', validate({ params: resourceIdParamSchema }), remove);

export default router;
