import mongoose from 'mongoose';

const recommenderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Recommender name is required'],
      trim: true,
      maxlength: 120,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    organization: {
      type: String,
      trim: true,
      maxlength: 160,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    relationship: {
      type: String,
      trim: true,
      maxlength: 120,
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

recommenderSchema.index({ userId: 1, name: 1 });
recommenderSchema.index({ userId: 1, isDemo: 1 });

const Recommender = mongoose.model('Recommender', recommenderSchema);

export default Recommender;
