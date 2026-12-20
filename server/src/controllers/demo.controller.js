import { asyncHandler } from '../utils/asyncHandler.js';
import { clearDemoData, seedDemoData } from '../services/demoSeed.service.js';

export const seed = asyncHandler(async (req, res) => {
  const result = await seedDemoData(req.user._id);
  const statusCode = result.seeded ? 201 : 200;
  res.status(statusCode).json({
    success: true,
    data: result,
  });
});

export const clear = asyncHandler(async (req, res) => {
  const result = await clearDemoData(req.user._id);
  res.status(200).json({
    success: true,
    data: result,
  });
});
