import { z } from 'zod/v4';
import { DEGREE_LEVELS } from '../models/User.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  targetDegree: z.enum(DEGREE_LEVELS).optional(),
  targetIntake: z.string().trim().max(40).optional(),
  preferredCountries: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    targetDegree: z.enum(DEGREE_LEVELS).optional(),
    targetIntake: z.string().trim().min(2).max(40).optional(),
    preferredCountries: z.array(z.string().trim().min(1).max(60)).max(15).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided',
  });
