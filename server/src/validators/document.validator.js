import mongoose from 'mongoose';
import { z } from 'zod/v4';
import { DOCUMENT_CATEGORIES, DOCUMENT_STATUSES } from '../models/DocumentItem.js';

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

const optionalDate = z
  .union([z.literal(''), z.null(), z.coerce.date()])
  .transform((val) => (val === '' ? null : val))
  .optional();

export const documentIdParamSchema = z.object({
  id: objectIdString,
});

export const createDocumentSchema = z.object({
  applicationId: nullableApplicationId,
  title: z.string().trim().min(2, 'Document title is required').max(140),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  status: z.enum(DOCUMENT_STATUSES).optional(),
  isRequired: z.boolean().optional(),
  fileUrl: optionalHttpUrl,
  dueDate: optionalDate,
  notes: z.string().trim().max(1000).optional(),
});

export const updateDocumentSchema = z
  .object({
    applicationId: nullableApplicationId,
    title: z.string().trim().min(2).max(140).optional(),
    category: z.enum(DOCUMENT_CATEGORIES).optional(),
    status: z.enum(DOCUMENT_STATUSES).optional(),
    isRequired: z.boolean().optional(),
    fileUrl: optionalHttpUrl,
    dueDate: optionalDate,
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listDocumentsQuerySchema = z.object({
  scope: z.enum(['all', 'global', 'application']).default('all'),
  applicationId: objectIdString.optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  status: z.enum(DOCUMENT_STATUSES).optional(),
  isRequired: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional(),
});
