import mongoose from 'mongoose';
import { httpUrlValidator } from '../utils/validators.js';

export const SOP_STATUSES = [
  'Brainstorming',
  'First Draft',
  'Under Review',
  'Finalized',
  'Submitted',
];

const sopDraftSchema = new mongoose.Schema(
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
      required: [true, 'SOP title is required'],
      trim: true,
      maxlength: 160,
    },
    version: {
      type: String,
      trim: true,
      maxlength: 30,
      default: 'v1.0',
    },
    status: {
      type: String,
      enum: SOP_STATUSES,
      default: 'Brainstorming',
    },
    content: {
      type: String,
      default: '',
    },
    wordCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    targetWordLimit: {
      type: Number,
      min: 50,
      max: 10000,
      default: 1000,
    },
    feedbackNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    externalDocUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      validate: httpUrlValidator,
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

sopDraftSchema.pre('save', function computeWordCount(next) {
  if (this.isModified('content')) {
    const trimmed = (this.content || '').trim();
    this.wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  }
  next();
});

sopDraftSchema.index({ userId: 1, applicationId: 1, status: 1 });
sopDraftSchema.index({ userId: 1, isDemo: 1 });

const SopDraft = mongoose.model('SopDraft', sopDraftSchema, 'sop_drafts');

export default SopDraft;
