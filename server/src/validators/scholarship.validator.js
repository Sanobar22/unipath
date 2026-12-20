
import mongoose from 'mongoose';
import { z } from 'zod/v4';
import {
  SCHOLARSHIP_TYPES,
  SCHOLARSHIP_STATUSES,
} from '../models/Scholarship.js';

const objectIdString = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid ID format',
  });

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
          const url = new URL(val);
          return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
          return false;
        }
      }, 'URL must start with http:// or https://'),
  ])
  .transform((val) => (val === null ? '' : val))
  .optional();

const optionalDate = z
  .union([z.literal(''), z.null(), z.coerce.date()])
  .transform((val) => (val === '' || val === null ? null : val))
  .optional();

const optionalAmount = z
  .union([
    z.literal(''),
    z.null(),
    z.coerce.number().min(0, 'Funding amount cannot be negative'),
  ])
  .transform((val) => (val === '' || val === null ? undefined : val))
  .optional();

const stringArray = z
  .array(z.string().trim().min(1).max(200))
  .max(30)
  .optional();

export const scholarshipIdParamSchema = z.object({
  id: objectIdString,
});

export const createScholarshipSchema = z.object({
  name: z.string().trim().min(2, 'Scholarship name is required').max(180),
  provider: z.string().trim().min(2, 'Provider name is required').max(180),
  country: z.string().trim().min(2, 'Country is required').max(100),

  description: z.string().trim().max(3000).optional(),
  scholarshipType: z.enum(SCHOLARSHIP_TYPES).optional(),
  degreeLevels: z.array(z.string().trim().min(1).max(50)).max(10).optional(),

  fundingAmount: optionalAmount,
  currency: z
    .string()
    .trim()
    .length(3)
    .regex(/^[A-Za-z]{3}$/, 'Currency must be a valid 3-letter code')
    .optional(),

  fundingCoverage: z.string().trim().max(100).optional(),
  deadline: optionalDate,
  officialUrl: optionalHttpUrl,

  eligibility: stringArray,
  requiredDocuments: stringArray,

  status: z.enum(SCHOLARSHIP_STATUSES).optional(),
  notes: z.string().trim().max(2000).optional(),
  appliedAt: optionalDate,
});

export const updateScholarshipSchema = z
  .object({
    name: z.string().trim().min(2).max(180).optional(),
    provider: z.string().trim().min(2).max(180).optional(),
    country: z.string().trim().min(2).max(100).optional(),

    description: z.string().trim().max(3000).optional(),
    scholarshipType: z.enum(SCHOLARSHIP_TYPES).optional(),
    degreeLevels: z.array(z.string().trim().min(1).max(50)).max(10).optional(),

    fundingAmount: optionalAmount,
    currency: z
      .string()
      .trim()
      .length(3)
      .regex(/^[A-Za-z]{3}$/, 'Currency must be a valid 3-letter code')
      .optional(),

    fundingCoverage: z.string().trim().max(100).optional(),
    deadline: optionalDate,
    officialUrl: optionalHttpUrl,

    eligibility: stringArray,
    requiredDocuments: stringArray,

    status: z.enum(SCHOLARSHIP_STATUSES).optional(),
    notes: z.string().trim().max(2000).optional(),
    appliedAt: optionalDate,
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listScholarshipsQuerySchema = z.object({
  status: z.enum(SCHOLARSHIP_STATUSES).optional(),
  scholarshipType: z.enum(SCHOLARSHIP_TYPES).optional(),
  country: z.string().trim().max(100).optional(),
  search: z.string().trim().max(100).optional(),
  isActive: z.enum(['true', 'false']).optional(),
});
