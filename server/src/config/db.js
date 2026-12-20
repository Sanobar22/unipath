import mongoose from 'mongoose';
import env from './env.js';

mongoose.set('sanitizeFilter', true);

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getDbStatus() {
  const configured = Boolean(env.MONGODB_URI);
  return {
    configured,
    status: configured ? READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown' : 'not_configured',
  };
}

export async function connectDB() {
  if (!env.MONGODB_URI) {
    console.warn('MONGODB_URI is not set. Starting server without a database connection.');
    return false;
  }

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log(`MongoDB connected: ${mongoose.connection.host}`);
  return true;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
