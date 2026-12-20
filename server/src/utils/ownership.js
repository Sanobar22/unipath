import mongoose from 'mongoose';
import { AppError } from './AppError.js';

export function assertValidObjectId(id, label = 'Resource') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, `Invalid ${label} ID`);
  }
}

export async function findOwnedResource(Model, id, userId, label = 'Resource') {
  assertValidObjectId(id, label);
  const doc = await Model.findOne({ _id: id, userId });
  if (!doc) {
    throw new AppError(404, `${label} not found`);
  }
  return doc;
}
