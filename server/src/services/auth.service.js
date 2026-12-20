import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_SALT_ROUNDS = 12;

function signToken(user) {
  if (!env.JWT_SECRET) {
    throw new AppError(500, 'Authentication is not configured on the server (missing JWT_SECRET)');
  }

  return jwt.sign({ sub: user._id.toString() }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    targetDegree: user.targetDegree,
    targetIntake: user.targetIntake,
    preferredCountries: user.preferredCountries,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function registerUser(input) {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    ...(input.targetDegree ? { targetDegree: input.targetDegree } : {}),
    ...(input.targetIntake ? { targetIntake: input.targetIntake } : {}),
    ...(input.preferredCountries ? { preferredCountries: input.preferredCountries } : {}),
  });

  const token = signToken(user);
  return { user: sanitizeUser(user), token };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = signToken(user);
  return { user: sanitizeUser(user), token };
}

export function getProfile(user) {
  return sanitizeUser(user);
}

export async function updateProfile(userId, updates) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!user) {
    throw new AppError(404, 'User not found');
  }

  return sanitizeUser(user);
}
