import { Router } from 'express';
import { create, detail, list, remove, update } from '../controllers/recommender.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createRecommenderSchema,
  deleteRecommenderQuerySchema,
  listRecommendersQuerySchema,
  resourceIdParamSchema,
  updateRecommenderSchema,
} from '../validators/recommendation.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listRecommendersQuerySchema }), list);
router.post('/', validate({ body: createRecommenderSchema }), create);
router.get('/:id', validate({ params: resourceIdParamSchema }), detail);
router.patch(
  '/:id',
  validate({ params: resourceIdParamSchema, body: updateRecommenderSchema }),
  update
);
router.delete(
  '/:id',
  validate({ params: resourceIdParamSchema, query: deleteRecommenderQuerySchema }),
  remove
);

export default router;
