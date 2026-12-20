import mongoose from 'mongoose';
import { z } from 'zod/v4';
import { DEGREE_LEVELS } from '../models/User.js';
import { APPLICATION_STATUSES, APPLICATION_TIERS } from '../models/Application.js';

const objectIdString = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid application ID format',
  });

const optionalHttpUrl = z
  .union([
    z.literal(''),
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
  .optional();

const optionalDate = z
  .union([z.literal(''), z.null(), z.coerce.date()])
  .transform((val) => (val === '' || val === null ? undefined : val))
  .optional();

const baseApplicationFields = {
  universityName: z.string().trim().min(2, 'University name is required').max(160),
  programName: z.string().trim().min(2, 'Program name is required').max(160),
  country: z.string().trim().min(2, 'Country is required').max(80),
  city: z.string().trim().max(80).optional(),
  degreeLevel: z.enum(DEGREE_LEVELS).optional(),
  intake: z.string().trim().min(2).max(40).optional(),
  tier: z.enum(APPLICATION_TIERS).optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  statusNote: z.string().trim().max(300).optional(),
  earlyDeadline: optionalDate,
  applicationDeadline: z.coerce.date({
    error: (issue) =>
      issue.input === undefined
        ? 'Application deadline is required'
        : 'Invalid application deadline date',
  }),
  decisionDate: optionalDate,
  applicationFee: z.coerce.number().finite().min(0, 'Application fee cannot be negative').optional(),
  tuitionPerYear: z.coerce.number().finite().min(0, 'Tuition cannot be negative').optional(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code (e.g., USD, EUR, GBP)')
    .optional(),
  qsRanking: z.coerce.number().int().min(1, 'Ranking must be at least 1').optional(),
  programDurationMonths: z.coerce.number().int().min(1, 'Duration must be at least 1 month').optional(),
  scholarshipAvailable: z.boolean().optional(),
  portalUrl: optionalHttpUrl,
  notes: z.string().trim().max(2000).optional(),
};

function validateDeadlineOrder(data, ctx) {
  if (data.earlyDeadline && data.applicationDeadline && data.earlyDeadline > data.applicationDeadline) {
    ctx.addIssue({
      code: 'custom',
      path: ['earlyDeadline'],
      message: 'Early deadline cannot be after the main application deadline',
    });
  }
}

export const createApplicationSchema = z
  .object(baseApplicationFields)
  .superRefine(validateDeadlineOrder);

export const updateApplicationSchema = z
  .object({
    ...baseApplicationFields,
    universityName: baseApplicationFields.universityName.optional(),
    programName: baseApplicationFields.programName.optional(),
    country: baseApplicationFields.country.optional(),
    applicationDeadline: z.coerce
      .date({ error: 'Invalid application deadline date' })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  })
  .superRefine(validateDeadlineOrder);

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  note: z.string().trim().max(300).optional(),
});

export const applicationIdParamSchema = z.object({
  id: objectIdString,
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  tier: z.enum(APPLICATION_TIERS).optional(),
  country: z.string().trim().min(1).max(80).optional(),
  intake: z.string().trim().min(1).max(40).optional(),
  archived: z.enum(['true', 'false', 'all']).default('false'),
  search: z.string().trim().max(100).optional(),
  sort: z
    .enum(['deadline', '-deadline', 'createdAt', '-createdAt', 'qsRanking', 'universityName'])
    .default('deadline'),
});

export const compareApplicationsQuerySchema = z.object({
  ids: z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'ids query parameter is required' : undefined,
    })
    .trim()
    .transform((raw) =>
      raw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    )
    .refine((ids) => ids.length >= 2 && ids.length <= 4, {
      message: 'Provide between 2 and 4 application IDs to compare',
    })
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'Comparison IDs must be distinct',
    })
    .refine((ids) => ids.every((id) => mongoose.Types.ObjectId.isValid(id)), {
      message: 'One or more comparison IDs are invalid',
    }),
});
