import { Router } from 'express';
import {
  create,
  detail,
  list,
  remove,
  seedDefaults,
  update,
} from '../controllers/document.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createDocumentSchema,
  documentIdParamSchema,
  listDocumentsQuerySchema,
  updateDocumentSchema,
} from '../validators/document.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listDocumentsQuerySchema }), list);
router.post('/', validate({ body: createDocumentSchema }), create);
router.post('/defaults', seedDefaults);

router.get('/:id', validate({ params: documentIdParamSchema }), detail);
router.patch(
  '/:id',
  validate({ params: documentIdParamSchema, body: updateDocumentSchema }),
  update
);
router.delete('/:id', validate({ params: documentIdParamSchema }), remove);

export default router;
