import { asyncHandler } from '../utils/asyncHandler.js';
import {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
} from '../services/auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body);
  res.status(201).json({
    success: true,
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: { user: getProfile(req.user) },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await updateProfile(req.user._id, req.body);
  res.status(200).json({
    success: true,
    data: { user },
  });
});
