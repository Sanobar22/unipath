import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-with-more-than-32-characters-12345';

const { default: app } = await import('../src/app.js');
const { default: Scholarship } = await import('../src/models/Scholarship.js');

let mongod;
let server;
let baseUrl;
let token;

async function request(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

describe('Scholarship validation API', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Scholarship.syncIndexes();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    const registration = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Scholarship Tester',
        email: 'scholarship.validation@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(registration.status, 201);
    token = registration.body.data.token;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('returns the established validation error response shape', async () => {
    const res = await request('/scholarships', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'A',
        provider: '',
        country: 'Canada',
      }),
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, 'Validation failed');
    assert.ok(Array.isArray(res.body.errors));
    assert.ok(res.body.errors.some((error) => error.field === 'name'));
    assert.ok(res.body.errors.every((error) => typeof error.message === 'string'));
  });

  it('rejects oversized scholarship arrays through the validation API', async () => {
    const res = await request('/scholarships', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Graduate Award',
        provider: 'Example Foundation',
        country: 'Canada',
        degreeLevels: Array.from({ length: 11 }, () => ''),
        eligibility: Array.from({ length: 31 }, () => ''),
      }),
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(res.body.errors.some((error) => error.field === 'degreeLevels'));
    assert.ok(res.body.errors.some((error) => error.field === 'eligibility'));
  });

  it('preserves coercion, defaults, and explicit empty-value handling', async () => {
    const res = await request('/scholarships', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Graduate Award',
        provider: 'Example Foundation',
        country: 'Canada',
        fundingAmount: '2500',
        deadline: '',
        officialUrl: '',
      }),
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.scholarship.fundingAmount, 2500);
    assert.equal(res.body.data.scholarship.deadline, null);
    assert.equal(res.body.data.scholarship.officialUrl, '');
    assert.equal(res.body.data.scholarship.status, 'Saved');
    assert.equal(res.body.data.scholarship.scholarshipType, 'Other');
    assert.equal(res.body.data.scholarship.isActive, true);
  });
});
