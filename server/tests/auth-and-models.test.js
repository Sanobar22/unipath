import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Configure test JWT secret before loading env-dependent modules
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-with-more-than-32-characters-12345';

const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { default: Application } = await import('../src/models/Application.js');
const { default: DocumentItem } = await import('../src/models/DocumentItem.js');
const { default: SopDraft } = await import('../src/models/SopDraft.js');
const { default: Recommender } = await import('../src/models/Recommender.js');
const { default: RecommendationRequest } = await import('../src/models/RecommendationRequest.js');
const { findOwnedResource } = await import('../src/utils/ownership.js');

let mongod;
let server;
let baseUrl;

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

describe('Stage 2: Mongoose Models & JWT Authentication', () => {
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      User.syncIndexes(),
      Application.syncIndexes(),
      DocumentItem.syncIndexes(),
      SopDraft.syncIndexes(),
      Recommender.syncIndexes(),
      RecommendationRequest.syncIndexes(),
    ]);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongod) {
      await mongod.stop();
    }
  });

  it('registers a new user, hashes password, and excludes passwordHash from responses', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Aarav Mehta',
        email: 'aarav@example.com',
        password: 'StrongPassword123',
        targetDegree: 'Masters',
        targetIntake: 'Fall 2027',
      }),
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, 'aarav@example.com');
    assert.equal(res.body.data.user.passwordHash, undefined);

    const dbUser = await User.findOne({ email: 'aarav@example.com' }).select('+passwordHash');
    assert.ok(dbUser.passwordHash);
    assert.notEqual(dbUser.passwordHash, 'StrongPassword123');
    assert.ok(dbUser.passwordHash.startsWith('$2'));
  });

  it('rejects duplicate email registration with 409', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Aarav Clone',
        email: 'AARAV@example.com',
        password: 'AnotherPassword123',
      }),
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('rejects invalid registration input with 400 validation errors', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      }),
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.errors));
    assert.ok(res.body.errors.length >= 2);
    assert.ok(
      res.body.errors.every(
        (error) => typeof error.field === 'string' && typeof error.message === 'string'
      )
    );
    assert.ok(res.body.errors.some((error) => error.field === 'email'));
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    const valid = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'StrongPassword123',
      }),
    });

    assert.equal(valid.status, 200);
    assert.ok(valid.body.data.token);
    assert.equal(valid.body.data.user.passwordHash, undefined);

    const wrongPassword = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'WrongPassword999',
      }),
    });
    assert.equal(wrongPassword.status, 401);
    assert.equal(wrongPassword.body.message, 'Invalid email or password');

    const unknownEmail = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'nobody@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(unknownEmail.status, 401);
    assert.equal(unknownEmail.body.message, 'Invalid email or password');
  });

  it('protects /api/auth/me against missing or invalid tokens and allows valid JWT', async () => {
    const noToken = await request('/auth/me');
    assert.equal(noToken.status, 401);

    const badToken = await request('/auth/me', {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(badToken.status, 401);

    const loginRes = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'aarav@example.com',
        password: 'StrongPassword123',
      }),
    });

    const meRes = await request('/auth/me', {
      headers: { Authorization: `Bearer ${loginRes.body.data.token}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'aarav@example.com');
    assert.equal(meRes.body.data.user.passwordHash, undefined);

    const updateRes = await request('/auth/me', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${loginRes.body.data.token}` },
      body: JSON.stringify({
        targetIntake: 'Spring 2028',
        preferredCountries: ['Germany', 'UK'],
        passwordHash: 'hacked',
      }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.user.targetIntake, 'Spring 2028');
    assert.deepEqual(updateRes.body.data.user.preferredCountries, ['Germany', 'UK']);
    assert.equal(updateRes.body.data.user.passwordHash, undefined);

    const unauthorizedPatch = await request('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ targetIntake: 'Fall 2029' }),
    });
    assert.equal(unauthorizedPatch.status, 401);

    const malformedHeaders = ['Token abc', 'Bearer ', 'Basic dXNlcjpwYXNz'];
    for (const authHeader of malformedHeaders) {
      const badHeaderRes = await request('/auth/me', {
        headers: { Authorization: authHeader },
      });
      assert.equal(badHeaderRes.status, 401);
    }

    const expiredToken = jwt.sign(
      { sub: loginRes.body.data.user.id },
      process.env.JWT_SECRET,
      { expiresIn: '-1s' }
    );
    const expiredRes = await request('/auth/me', {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredRes.body.message, 'Authentication token has expired');

    const tempReg = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Temp User',
        email: 'temp@example.com',
        password: 'TempPassword123',
      }),
    });
    assert.equal(tempReg.status, 201);
    await User.findByIdAndDelete(tempReg.body.data.user.id);
    const deletedUserRes = await request('/auth/me', {
      headers: { Authorization: `Bearer ${tempReg.body.data.token}` },
    });
    assert.equal(deletedUserRes.status, 401);
    assert.equal(deletedUserRes.body.message, 'User account no longer exists');
  });

  it('verifies model-level validations, unique indexes, statusHistory hooks, and ownership isolation', async () => {
    const userA = await User.findOne({ email: 'aarav@example.com' });
    assert.equal(userA.passwordHash, undefined);
    assert.equal(JSON.parse(JSON.stringify(userA)).passwordHash, undefined);

    const userIndexes = await User.collection.indexInformation({ full: true });
    const emailUniqueIdx = userIndexes.find((idx) => idx.key?.email === 1 && idx.unique === true);
    assert.ok(emailUniqueIdx, 'Expected unique index on users.email');

    const lorIndexes = await RecommendationRequest.collection.indexInformation({ full: true });
    const lorUniqueIdx = lorIndexes.find(
      (idx) =>
        idx.key?.userId === 1 &&
        idx.key?.applicationId === 1 &&
        idx.key?.recommenderId === 1 &&
        idx.unique === true
    );
    assert.ok(lorUniqueIdx, 'Expected unique compound index on recommendation_requests');

    const regB = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: 'PriyaPassword123',
      }),
    });
    const userBId = regB.body.data.user.id;

    // Invalid currency, negative fee/tuition, bad URL, and invalid enum checks
    await assert.rejects(() =>
      Application.create({
        userId: userA._id,
        universityName: 'Test Univ',
        programName: 'MS CS',
        country: 'USA',
        currency: '12A',
        applicationDeadline: new Date('2027-12-01'),
      })
    );
    await assert.rejects(() =>
      Application.create({
        userId: userA._id,
        universityName: 'Test Univ',
        programName: 'MS CS',
        country: 'USA',
        applicationFee: -10,
        applicationDeadline: new Date('2027-12-01'),
      })
    );
    await assert.rejects(() =>
      Application.create({
        userId: userA._id,
        universityName: 'Test Univ',
        programName: 'MS CS',
        country: 'USA',
        tuitionPerYear: -5000,
        applicationDeadline: new Date('2027-12-01'),
      })
    );
    await assert.rejects(() =>
      Application.create({
        userId: userA._id,
        universityName: 'Test Univ',
        programName: 'MS CS',
        country: 'USA',
        portalUrl: 'javascript:alert(1)',
        applicationDeadline: new Date('2027-12-01'),
      })
    );
    await assert.rejects(() =>
      Application.create({
        userId: userA._id,
        universityName: 'Test Univ',
        programName: 'MS CS',
        country: 'USA',
        status: 'InvalidStatus',
        applicationDeadline: new Date('2027-12-01'),
      })
    );

    const appDoc = await Application.create({
      userId: userA._id,
      universityName: 'ETH Zurich',
      programName: 'MSc Computer Science',
      country: 'Switzerland',
      currency: 'chf',
      applicationFee: 150,
      tuitionPerYear: 1460,
      portalUrl: 'https://ethz.ch/admissions',
      applicationDeadline: new Date('2027-12-15'),
    });
    assert.equal(appDoc.currency, 'CHF');
    assert.equal(appDoc.statusHistory.length, 1);
    assert.equal(appDoc.statusHistory[0].status, 'Shortlisted');

    // Document save status transition appends to statusHistory
    appDoc.status = 'In Progress';
    await appDoc.save();
    assert.equal(appDoc.statusHistory.length, 2);
    assert.equal(appDoc.statusHistory[1].status, 'In Progress');

    // Query-based update (findOneAndUpdate) also appends to statusHistory
    const updatedViaQuery = await Application.findOneAndUpdate(
      { _id: appDoc._id, userId: userA._id },
      { $set: { status: 'Submitted' } },
      { returnDocument: 'after', runValidators: true }
    );
    assert.equal(updatedViaQuery.statusHistory.length, 3);
    assert.equal(updatedViaQuery.statusHistory[2].status, 'Submitted');

    await assert.rejects(() =>
      DocumentItem.create({
        userId: userA._id,
        title: 'Bad URL Doc',
        fileUrl: 'ftp://insecure.example/file.pdf',
      })
    );

    const globalDoc = await DocumentItem.create({
      userId: userA._id,
      applicationId: null,
      title: 'Passport',
      category: 'Identity',
      isRequired: true,
      fileUrl: 'https://drive.google.com/file/d/example',
    });
    assert.equal(globalDoc.applicationId, null);

    await assert.rejects(() =>
      SopDraft.create({
        userId: userA._id,
        title: 'Bad SOP URL',
        externalDocUrl: 'not-a-url',
      })
    );

    const sop = await SopDraft.create({
      userId: userA._id,
      applicationId: appDoc._id,
      title: 'ETH Zurich SOP',
      content: 'Distributed systems and cloud infrastructure motivate my graduate research.',
    });
    assert.equal(sop.wordCount, 9);

    const recommender = await Recommender.create({
      userId: userA._id,
      name: 'Dr. Kavita Rao',
      email: 'k.rao@institute.edu',
      organization: 'IIT Bombay',
    });

    await assert.rejects(() =>
      RecommendationRequest.create({
        userId: userA._id,
        applicationId: appDoc._id,
        recommenderId: recommender._id,
        reminderCount: 1.5,
      })
    );
    await assert.rejects(() =>
      RecommendationRequest.create({
        userId: userA._id,
        applicationId: appDoc._id,
        recommenderId: recommender._id,
        status: 'UnknownStatus',
      })
    );

    await RecommendationRequest.create({
      userId: userA._id,
      applicationId: appDoc._id,
      recommenderId: recommender._id,
    });

    await assert.rejects(
      () =>
        RecommendationRequest.create({
          userId: userA._id,
          applicationId: appDoc._id,
          recommenderId: recommender._id,
        }),
      (err) => err.code === 11000
    );

    const owned = await findOwnedResource(Application, appDoc._id.toString(), userA._id, 'Application');
    assert.equal(owned.universityName, 'ETH Zurich');

    await assert.rejects(
      () => findOwnedResource(Application, appDoc._id.toString(), userBId, 'Application'),
      (err) => err.statusCode === 404
    );

    await assert.rejects(
      () => findOwnedResource(Application, 'bad-id', userA._id, 'Application'),
      (err) => err.statusCode === 400
    );
  });
});
