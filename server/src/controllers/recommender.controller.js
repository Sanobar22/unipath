import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createRecommender,
  deleteRecommender,
  getRecommenderById,
  listRecommenders,
  updateRecommender,
} from '../services/recommendation.service.js';

export const create = asyncHandler(async (req, res) => {
  const recommender = await createRecommender(req.user._id, req.body);
  res.status(201).json({
    success: true,
    data: { recommender },
  });
});

export const list = asyncHandler(async (req, res) => {
  const recommenders = await listRecommenders(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: { recommenders },
    meta: { count: recommenders.length },
  });
});

export const detail = asyncHandler(async (req, res) => {
  const result = await getRecommenderById(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const update = asyncHandler(async (req, res) => {
  const recommender = await updateRecommender(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: { recommender },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteRecommender(req.user._id, req.params.id, {
    cascade: req.query.cascade === 'true',
  });
  res.status(200).json({
    success: true,
    data: result,
  });
});
