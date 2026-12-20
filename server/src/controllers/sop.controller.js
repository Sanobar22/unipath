import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createSopDraft,
  deleteSopDraft,
  getSopDraftById,
  listSopDrafts,
  updateSopDraft,
} from '../services/sop.service.js';

export const create = asyncHandler(async (req, res) => {
  const sopDraft = await createSopDraft(req.user._id, req.body);
  res.status(201).json({
    success: true,
    data: { sopDraft },
  });
});

export const list = asyncHandler(async (req, res) => {
  const sopDrafts = await listSopDrafts(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: { sopDrafts },
    meta: { count: sopDrafts.length },
  });
});

export const detail = asyncHandler(async (req, res) => {
  const sopDraft = await getSopDraftById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: { sopDraft },
  });
});

export const update = asyncHandler(async (req, res) => {
  const sopDraft = await updateSopDraft(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: { sopDraft },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteSopDraft(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});
