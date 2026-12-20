import mongoose from 'mongoose';

export const LOR_STATUSES = [
  'Not Requested',
  'Requested',
  'Reminded',
  'Submitted',
  'Waived',
];

const recommendationRequestSchema = new mongoose.Schema(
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
      required: true,
    },
    recommenderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Recommender',
      required: true,
    },
    status: {
      type: String,
      enum: LOR_STATUSES,
      default: 'Not Requested',
    },
    dueDate: {
      type: Date,
    },
    requestedAt: {
      type: Date,
    },
    submittedAt: {
      type: Date,
    },
    reminderCount: {
      type: Number,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Reminder count must be a whole number',
      },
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

recommendationRequestSchema.index(
  { userId: 1, applicationId: 1, recommenderId: 1 },
  { unique: true }
);
recommendationRequestSchema.index({ userId: 1, status: 1, dueDate: 1 });
recommendationRequestSchema.index({ userId: 1, isDemo: 1 });

const RecommendationRequest = mongoose.model(
  'RecommendationRequest',
  recommendationRequestSchema,
  'recommendation_requests'
);

export default RecommendationRequest;
