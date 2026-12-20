import app from './app.js';
import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

let server;

async function start() {
  try {
    await connectDB();
  } catch (err) {
    if (env.NODE_ENV === 'production') {
      console.error('Failed to connect to MongoDB in production:', err.message);
      process.exit(1);
    }
    console.warn('MongoDB connection failed in development; health check remains active:', err.message);
  }

  server = app.listen(env.PORT, () => {
    console.log(`UniPath API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
