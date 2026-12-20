import mongoose from 'mongoose';
import { DEGREE_LEVELS } from './User.js';
import { httpUrlValidator } from '../utils/validators.js';

export const APPLICATION_TIERS = ['Reach', 'Target', 'Safe'];
export const APPLICATION_STATUSES = [
  'Shortlisted',
  'In Progress',
  'Submitted',
  'Interview',
  'Admitted',
  'Waitlisted',
  'Rejected',
  'Withdrawn',
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    universityName: {
      type: String,
      required: [true, 'University name is required'],
      trim: true,
      maxlength: 160,
    },
    programName: {
      type: String,
      required: [true, 'Program name is required'],
      trim: true,
      maxlength: 160,
    },
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true,
      maxlength: 80,
    },
    city: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    degreeLevel: {
      type: String,
      enum: DEGREE_LEVELS,
      default: 'Masters',
    },
    intake: {
      type: String,
      trim: true,
      maxlength: 40,
      default: 'Fall 2027',
    },
    tier: {
      type: String,
      enum: APPLICATION_TIERS,
      default: 'Target',
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'Shortlisted',
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: undefined,
    },
    earlyDeadline: {
      type: Date,
    },
    applicationDeadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
    },
    decisionDate: {
      type: Date,
    },
    applicationFee: {
      type: Number,
      min: [0, 'Application fee cannot be negative'],
      default: 0,
    },
    tuitionPerYear: {
      type: Number,
      min: [0, 'Tuition cannot be negative'],
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
      match: [/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code'],
      default: 'USD',
    },
    qsRanking: {
      type: Number,
      min: [1, 'Ranking must be at least 1'],
    },
    programDurationMonths: {
      type: Number,
      min: [1, 'Duration must be at least 1 month'],
    },
    scholarshipAvailable: {
      type: Boolean,
      default: false,
    },
    portalUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      validate: httpUrlValidator,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    isArchived: {
      type: Boolean,
      default: false,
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

applicationSchema.pre('save', function syncStatusHistory(next) {
  if (this.isNew) {
    if (!this.statusHistory || this.statusHistory.length === 0) {
      this.statusHistory = [{ status: this.status, changedAt: new Date(), note: 'Initial entry' }];
    }
  } else if (this.isModified('status') && !this.isModified('statusHistory')) {
    this.statusHistory = this.statusHistory || [];
    this.statusHistory.push({ status: this.status, changedAt: new Date() });
  }
  next();
});

applicationSchema.pre('findOneAndUpdate', async function syncStatusHistoryOnUpdate(next) {
  const update = this.getUpdate() || {};
  const nextStatus = update.$set?.status ?? update.status;
  const hasExplicitHistoryPush = Boolean(update.$push?.statusHistory);

  if (nextStatus && !hasExplicitHistoryPush) {
    const current = await this.model.findOne(this.getQuery()).select('status').lean();
    if (!current || current.status !== nextStatus) {
      update.$push = {
        ...update.$push,
        statusHistory: { status: nextStatus, changedAt: new Date() },
      };
      this.setUpdate(update);
    }
  }
  next();
});

applicationSchema.index({ userId: 1, applicationDeadline: 1 });
applicationSchema.index({ userId: 1, status: 1 });
applicationSchema.index({ userId: 1, isArchived: 1, isDemo: 1 });

const Application = mongoose.model('Application', applicationSchema);

export default Application;
