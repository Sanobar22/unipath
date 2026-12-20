import mongoose from 'mongoose';

export const DEGREE_LEVELS = ['Bachelors', 'Masters', 'PhD', 'MBA', 'Other'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    targetDegree: {
      type: String,
      enum: DEGREE_LEVELS,
      default: 'Masters',
    },
    targetIntake: {
      type: String,
      trim: true,
      maxlength: 40,
      default: 'Fall 2027',
    },
    preferredCountries: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const User = mongoose.model('User', userSchema);

export default User;
