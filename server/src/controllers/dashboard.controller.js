import { asyncHandler } from '../utils/asyncHandler.js';
import { getDashboardSummary } from '../services/dashboard.service.js';

export const summary = asyncHandler(async (req, res) => {
  const data = await getDashboardSummary(req.user._id);
  res.status(200).json({
    success: true,
    data,
  });
});
