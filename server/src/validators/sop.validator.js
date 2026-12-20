import mongoose from 'mongoose';
import { z } from 'zod/v4';
import { SOP_STATUSES } from '../models/SopDraft.js';

const objectIdString = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid ID format',
  });

const nullableApplicationId = z
  .union([z.null(), z.literal(''), objectIdString])
  .transform((val) => (val === '' ? null : val))
  .optional();

const optionalHttpUrl = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .trim()
      .max(500)
      .refine((val) => {
        try {
          const u = new URL(val);
          return u.protocol === 'http:' || u.protocol === 'https:';
        } catch {
          return false;
        }
      }, 'URL must start with http:// or https://'),
  ])
  .transform((val) => (val === null ? '' : val))
  .optional();

export const sopIdParamSchema = z.object({
  id: objectIdString,
});

export const createSopSchema = z.object({
  applicationId: nullableApplicationId,
  title: z.string().trim().min(2, 'SOP title is required').max(160),
  version: z.string().trim().min(1).max(30).optional(),
  status: z.enum(SOP_STATUSES).optional(),
  content: z.string().max(100000).optional(),
  targetWordLimit: z.coerce
    .number()
    .int()
    .min(50, 'Target word limit must be at least 50')
    .max(10000, 'Target word limit cannot exceed 10,000')
    .optional(),
  feedbackNotes: z.string().trim().max(2000).optional(),
  externalDocUrl: optionalHttpUrl,
});

export const updateSopSchema = z
  .object({
    applicationId: nullableApplicationId,
    title: z.string().trim().min(2).max(160).optional(),
    version: z.string().trim().min(1).max(30).optional(),
    status: z.enum(SOP_STATUSES).optional(),
    content: z.string().max(100000).optional(),
    targetWordLimit: z.coerce
      .number()
      .int()
      .min(50, 'Target word limit must be at least 50')
      .max(10000, 'Target word limit cannot exceed 10,000')
      .optional(),
    feedbackNotes: z.string().trim().max(2000).optional(),
    externalDocUrl: optionalHttpUrl,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listSopsQuerySchema = z.object({
  scope: z.enum(['all', 'master', 'application']).default('all'),
  applicationId: objectIdString.optional(),
  status: z.enum(SOP_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
});
