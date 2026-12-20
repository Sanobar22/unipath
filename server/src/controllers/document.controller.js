import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createDocument,
  deleteDocument,
  getDocumentById,
  listDocuments,
  seedDefaultGlobalDocuments,
  updateDocument,
} from '../services/document.service.js';

export const create = asyncHandler(async (req, res) => {
  const document = await createDocument(req.user._id, req.body);
  res.status(201).json({
    success: true,
    data: { document },
  });
});

export const list = asyncHandler(async (req, res) => {
  const documents = await listDocuments(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: { documents },
    meta: { count: documents.length },
  });
});

export const detail = asyncHandler(async (req, res) => {
  const document = await getDocumentById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: { document },
  });
});

export const update = asyncHandler(async (req, res) => {
  const document = await updateDocument(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: { document },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteDocument(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const seedDefaults = asyncHandler(async (req, res) => {
  const result = await seedDefaultGlobalDocuments(req.user._id);
  res.status(201).json({
    success: true,
    data: result,
  });
});
