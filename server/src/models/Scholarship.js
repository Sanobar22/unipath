
import mongoose from 'mongoose';
import { httpUrlValidator } from '../utils/validators.js';

export const SCHOLARSHIP_TYPES = [
  'Merit-Based',
  'Need-Based',
  'Research',
  'Government',
  'University',
  'Country-Specific',
  'Other',
];

export const SCHOLARSHIP_STATUSES = [
  'Saved',
  'Planning',
  'Applying',
  'Submitted',
  'Awarded',
  'Rejected',
  'Not Eligible',
];

const scholarshipSchema = new mongoose.Schema(
  {
    // Scholarship catalogue information
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    country: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 3000,
    },
    scholarshipType: {
      type: String,
      enum: SCHOLARSHIP_TYPES,
      default: 'Other',
    },
    degreeLevels: {
      type: [String],
      default: ['Masters'],
    },
    fundingAmount: {
      type: Number,
      min: 0,
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
      match: /^[A-Z]{3}$/,
      default: 'USD',
    },
    fundingCoverage: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    deadline: {
      type: Date,
    },
    officialUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      validate: httpUrlValidator,
    },
    eligibility: {
      type: [String],
      default: [],
    },
    requiredDocuments: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },

    // Student-specific tracking information
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: SCHOLARSHIP_STATUSES,
      default: 'Saved',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    appliedAt: {
      type: Date,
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

scholarshipSchema.index({ userId: 1, status: 1 });
scholarshipSchema.index({ userId: 1, deadline: 1 });
scholarshipSchema.index({ userId: 1, name: 1 });

const Scholarship = mongoose.model('Scholarship', scholarshipSchema);

export default Scholarship;
