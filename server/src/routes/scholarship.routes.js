
import { Router } from 'express';
import {
  create,
  detail,
  list,
  remove,
  update,
} from '../controllers/scholarship.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createScholarshipSchema,
  scholarshipIdParamSchema,
  listScholarshipsQuerySchema,
  updateScholarshipSchema,
} from '../validators/scholarship.validator.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  validate({ query: listScholarshipsQuerySchema }),
  list
);

router.post(
  '/',
  validate({ body: createScholarshipSchema }),
  create
);

router.get(
  '/:id',
  validate({ params: scholarshipIdParamSchema }),
  detail
);

router.patch(
  '/:id',
  validate({
    params: scholarshipIdParamSchema,
    body: updateScholarshipSchema,
  }),
  update
);

router.delete(
  '/:id',
  validate({ params: scholarshipIdParamSchema }),
  remove
);

export default router;
