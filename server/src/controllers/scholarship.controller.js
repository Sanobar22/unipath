
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createScholarship,
  deleteScholarship,
  getScholarshipById,
  listScholarships,
  updateScholarship,
} from '../services/scholarship.service.js';

export const create = asyncHandler(async (req, res) => {
  const scholarship = await createScholarship(req.user._id, req.body);

  res.status(201).json({
    success: true,
    data: { scholarship },
  });
});

export const list = asyncHandler(async (req, res) => {
  const scholarships = await listScholarships(req.user._id, req.query);

  res.status(200).json({
    success: true,
    data: { scholarships },
    meta: { count: scholarships.length },
  });
});

export const detail = asyncHandler(async (req, res) => {
  const scholarship = await getScholarshipById(
    req.user._id,
    req.params.id
  );

  res.status(200).json({
    success: true,
    data: { scholarship },
  });
});

export const update = asyncHandler(async (req, res) => {
  const scholarship = await updateScholarship(
    req.user._id,
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    data: { scholarship },
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteScholarship(
    req.user._id,
    req.params.id
  );

  res.status(200).json({
    success: true,
    data: result,
  });
});
