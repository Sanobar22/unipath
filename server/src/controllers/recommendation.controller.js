import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createRecommendationRequest,
  deleteRecommendationRequest,
  getRecommendationRequestById,
  listRecommendationRequests,
  logManualReminder,
  updateRecommendationRequest,
} from '../services/recommendation.service.js';

export const create = asyncHandler(async (req, res) => {
  const recommendationRequest = await createRecommendationRequest(req.user._id, req.body);
  res.status(201).json({
    success: true,
    data: { recommendationRequest },
  });
});

export const list = asyncHandler(async (req, res) => {
  const recommendationRequests = await listRecommendationRequests(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: { recommendationRequests },
    meta: { count: recommendationRequests.length },
  });
});

export const detail = asyncHandler(async (req, res) => {
  const recommendationRequest = await getRecommendationRequestById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: { recommendationRequest },
  });
});

export const update = asyncHandler(async (req, res) => {
  const result = await updateRecommendationRequest(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const remind = asyncHandler(async (req, res) => {
  const result = await logManualReminder(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteRecommendationRequest(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});
