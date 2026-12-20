import mongoose from 'mongoose';
import { z } from 'zod';
import { LOR_STATUSES } from '../models/RecommendationRequest.js';

const objectIdString = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid ID format',
  });

const optionalEmail = z
  .union([z.literal(''), z.null(), z.string().trim().toLowerCase().email('Invalid email address')])
  .optional()
  .transform((val) => (val === '' || val === null ? undefined : val));

const optionalDate = z
  .union([z.literal(''), z.null(), z.coerce.date()])
  .optional()
  .transform((val) => (val === '' ? null : val));

export const resourceIdParamSchema = z.object({
  id: objectIdString,
});

export const createRecommenderSchema = z.object({
  name: z.string().trim().min(2, 'Recommender name is required').max(120),
  title: z.string().trim().max(120).optional(),
  organization: z.string().trim().max(160).optional(),
  email: optionalEmail,
  relationship: z.string().trim().max(120).optional(),
});

export const updateRecommenderSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    title: z.string().trim().max(120).optional(),
    organization: z.string().trim().max(160).optional(),
    email: optionalEmail,
    relationship: z.string().trim().max(120).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listRecommendersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

export const deleteRecommenderQuerySchema = z.object({
  cascade: z.enum(['true', 'false']).default('false'),
});

export const createRecommendationRequestSchema = z.object({
  applicationId: objectIdString,
  recommenderId: objectIdString,
  status: z.enum(LOR_STATUSES).optional(),
  dueDate: optionalDate,
  notes: z.string().trim().max(1000).optional(),
});

export const updateRecommendationRequestSchema = z
  .object({
    status: z.enum(LOR_STATUSES).optional(),
    dueDate: optionalDate,
    notes: z.string().trim().max(1000).optional(),
    logReminder: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listRecommendationRequestsQuerySchema = z.object({
  applicationId: objectIdString.optional(),
  recommenderId: objectIdString.optional(),
  status: z.enum(LOR_STATUSES).optional(),
});
