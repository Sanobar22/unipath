import mongoose from 'mongoose';
import { httpUrlValidator } from '../utils/validators.js';

export const DOCUMENT_CATEGORIES = [
  'Academic',
  'Identity',
  'Test Score',
  'Financial',
  'Portfolio',
  'Other',
];
export const DOCUMENT_STATUSES = ['Not Started', 'In Progress', 'Ready', 'Submitted'];

const documentItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      default: 'Other',
    },
    status: {
      type: String,
      enum: DOCUMENT_STATUSES,
      default: 'Not Started',
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
    fileUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      validate: httpUrlValidator,
    },
    dueDate: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

documentItemSchema.index({ userId: 1, applicationId: 1, status: 1 });
documentItemSchema.index({ userId: 1, isDemo: 1 });

const DocumentItem = mongoose.model('DocumentItem', documentItemSchema, 'documents');

export default DocumentItem;
