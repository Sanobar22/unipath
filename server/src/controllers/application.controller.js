import { asyncHandler } from '../utils/asyncHandler.js';
import {
  compareApplications,
  createApplication,
  deleteApplicationSafely,
  getApplicationDetail,
  listApplications,
  setApplicationArchived,
  transitionApplicationStatus,
  updateApplication,
} from '../services/application.service.js';

export const create = asyncHandler(async (req, res) => {
  const application = await createApplication(req.user._id, req.body);
  res.status(201).json({
    success: true,
    data: { application },
  });
});

export const list = asyncHandler(async (req, res) => {
  const applications = await listApplications(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: { applications },
    meta: { count: applications.length },
  });
});

export const detail = asyncHandler(async (req, res) => {
  const result = await getApplicationDetail(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const update = asyncHandler(async (req, res) => {
  const application = await updateApplication(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: { application },
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const result = await transitionApplicationStatus(req.user._id, req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const archive = asyncHandler(async (req, res) => {
  const application = await setApplicationArchived(req.user._id, req.params.id, true);
  res.status(200).json({
    success: true,
    data: { application },
  });
});

export const restore = asyncHandler(async (req, res) => {
  const application = await setApplicationArchived(req.user._id, req.params.id, false);
  res.status(200).json({
    success: true,
    data: { application },
  });
});

export const compare = asyncHandler(async (req, res) => {
  const result = await compareApplications(req.user._id, req.query.ids);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteApplicationSafely(req.user._id, req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});
