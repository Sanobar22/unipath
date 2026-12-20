import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-with-more-than-32-characters-12345';

const { default: app } = await import('../src/app.js');
const { default: Application } = await import('../src/models/Application.js');
const { default: SopDraft } = await import('../src/models/SopDraft.js');
const { default: Recommender } = await import('../src/models/Recommender.js');
const { default: RecommendationRequest } = await import('../src/models/RecommendationRequest.js');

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

async function registerUser(name, email) {
  const res = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name,
      email,
      password: 'StrongPassword123',
    }),
  });
  assert.equal(res.status, 201);
  return res.body.data;
}

describe('Stage 3C: SOP, Recommenders & Recommendation Requests APIs', () => {
  let tokenA;
  let tokenB;
  let appA1Id;
  let appA2Id;
  let appBId;
  let masterSopId;
  let app1SopId;
  let recAId;
  let recBId;
  let lor1Id;
  let lor2Id;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      Application.syncIndexes(),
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

    const userA = await registerUser('Aarav Mehta', 'aarav.sop@example.com');
    tokenA = userA.token;
    const userB = await registerUser('Priya Nair', 'priya.sop@example.com');
    tokenB = userB.token;

    const a1 = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'ETH Zurich',
        programName: 'MSc CS',
        country: 'Switzerland',
        currency: 'CHF',
        applicationDeadline: '2027-12-15',
      }),
    });
    appA1Id = a1.body.data.application._id;

    const a2 = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'TU Munich',
        programName: 'MSc Informatics',
        country: 'Germany',
        currency: 'EUR',
        applicationDeadline: '2027-12-20',
      }),
    });
    appA2Id = a2.body.data.application._id;

    const b1 = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({
        universityName: 'Imperial College London',
        programName: 'MSc Computing',
        country: 'UK',
        currency: 'GBP',
        applicationDeadline: '2027-12-10',
      }),
    });
    appBId = b1.body.data.application._id;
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

  it('rejects unauthenticated access to SOP, Recommender, and Recommendation endpoints', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const checks = await Promise.all([
      request('/sops'),
      request('/sops', { method: 'POST', body: '{}' }),
      request(`/sops/${fakeId}`),
      request('/recommenders'),
      request('/recommenders', { method: 'POST', body: '{}' }),
      request(`/recommenders/${fakeId}`),
      request('/recommendations'),
      request('/recommendations', { method: 'POST', body: '{}' }),
      request(`/recommendations/${fakeId}/remind`, { method: 'POST' }),
    ]);

    for (const res of checks) {
      assert.equal(res.status, 401);
    }
  });

  it('manages master and university-specific SOP drafts with auto wordCount and no duplicate updates', async () => {
    const badWordLimit = await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Invalid SOP',
        targetWordLimit: 10,
      }),
    });
    assert.equal(badWordLimit.status, 400);

    const foreignAttach = await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appBId,
        title: 'Cross-user SOP',
      }),
    });
    assert.equal(foreignAttach.status, 404);

    // Master SOP template (applicationId: null)
    const masterRes = await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: null,
        title: 'Master CS SOP Template',
        version: 'v1.0',
        status: 'First Draft',
        content: 'My research interest lies in reliable distributed systems.',
        targetWordLimit: 1000,
      }),
    });
    assert.equal(masterRes.status, 201);
    masterSopId = masterRes.body.data.sopDraft._id;
    assert.equal(masterRes.body.data.sopDraft.applicationId, null);
    assert.equal(masterRes.body.data.sopDraft.wordCount, 8);

    // University-specific SOP draft
    const appSopRes = await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        title: 'ETH Zurich Tailored SOP',
        version: 'v1.0',
        status: 'Brainstorming',
        content: 'ETH systems group alignment.',
        targetWordLimit: 800,
        externalDocUrl: 'https://docs.google.com/document/d/eth-sop',
      }),
    });
    assert.equal(appSopRes.status, 201);
    app1SopId = appSopRes.body.data.sopDraft._id;
    assert.equal(appSopRes.body.data.sopDraft.wordCount, 4);

    // Updating existing draft updates in-place (recalculates wordCount without duplicating record)
    const updatedSop = await request(`/sops/${app1SopId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        version: 'v2.0',
        status: 'Finalized',
        content: 'ETH Zurich distributed computing labs align directly with my undergraduate thesis work.',
        feedbackNotes: 'Reviewed by advisor; concise and specific.',
      }),
    });
    assert.equal(updatedSop.status, 200);
    assert.equal(updatedSop.body.data.sopDraft._id, app1SopId);
    assert.equal(updatedSop.body.data.sopDraft.wordCount, 12);
    assert.equal(updatedSop.body.data.sopDraft.status, 'Finalized');

    const masterList = await request('/sops?scope=master', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(masterList.status, 200);
    assert.equal(masterList.body.meta.count, 1);

    const appList = await request('/sops?scope=application', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(appList.status, 200);
    assert.equal(appList.body.meta.count, 1);

    // Cross-user SOP isolation
    const crossSop = await request(`/sops/${app1SopId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossSop.status, 404);
  });

  it('creates reusable recommenders, enforces ownership, and assigns across multiple applications', async () => {
    const recARes = await request('/recommenders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        name: 'Dr. Kavita Rao',
        title: 'Associate Professor',
        organization: 'IIT Bombay',
        email: 'kavita.rao@iitb.ac.in',
        relationship: 'Thesis Advisor',
      }),
    });
    assert.equal(recARes.status, 201);
    recAId = recARes.body.data.recommender._id;

    const recBRes = await request('/recommenders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({
        name: 'Dr. Alan Smith',
        organization: 'Oxford',
      }),
    });
    assert.equal(recBRes.status, 201);
    recBId = recBRes.body.data.recommender._id;

    // Cross-user recommender access blocked
    const crossRec = await request(`/recommenders/${recAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossRec.status, 404);

    // Cannot assign foreign recommender or foreign application
    const foreignPair1 = await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appA1Id, recommenderId: recBId }),
    });
    assert.equal(foreignPair1.status, 404);

    const foreignPair2 = await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appBId, recommenderId: recAId }),
    });
    assert.equal(foreignPair2.status, 404);

    // Assign same recommender to two different applications
    const lor1 = await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        recommenderId: recAId,
        status: 'Not Requested',
        dueDate: '2027-12-01',
      }),
    });
    assert.equal(lor1.status, 201);
    lor1Id = lor1.body.data.recommendationRequest._id;

    const lor2 = await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA2Id,
        recommenderId: recAId,
        status: 'Requested',
        dueDate: '2027-12-05',
      }),
    });
    assert.equal(lor2.status, 201);
    lor2Id = lor2.body.data.recommendationRequest._id;
    assert.ok(lor2.body.data.recommendationRequest.requestedAt);

    // Duplicate assignment to same application rejected with 409
    const dupLor = await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        recommenderId: recAId,
      }),
    });
    assert.equal(dupLor.status, 409);

    // Recommender list reflects 2 active assignments
    const recList = await request('/recommenders', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(recList.status, 200);
    assert.equal(recList.body.data.recommenders[0].requestCount, 2);

    // Guarded delete returns 409 while active requests exist
    const blockedDel = await request(`/recommenders/${recAId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(blockedDel.status, 409);
  });

  it('tracks LOR status timestamps and manual reminders truthfully without claiming email dispatch', async () => {
    const reqStep = await request(`/recommendations/${lor1Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'Requested' }),
    });
    assert.equal(reqStep.status, 200);
    assert.ok(reqStep.body.data.recommendationRequest.requestedAt);
    assert.equal(reqStep.body.data.recommendationRequest.submittedAt, null);

    // Manual reminder increments count and explicitly states no email was sent
    const remindStep = await request(`/recommendations/${lor1Id}/remind`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(remindStep.status, 200);
    assert.equal(remindStep.body.data.recommendationRequest.status, 'Reminded');
    assert.equal(remindStep.body.data.recommendationRequest.reminderCount, 1);
    assert.match(remindStep.body.data.reminderNote, /no email was sent/i);

    // Updating notes while already Reminded does NOT double-increment reminderCount
    const noteUpdate = await request(`/recommendations/${lor1Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ notes: 'Spoke after lecture; confirmed upload this week.' }),
    });
    assert.equal(noteUpdate.status, 200);
    assert.equal(noteUpdate.body.data.recommendationRequest.reminderCount, 1);

    // Transition to Submitted sets submittedAt; reminding a Submitted request returns 400
    const submitStep = await request(`/recommendations/${lor1Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'Submitted' }),
    });
    assert.equal(submitStep.status, 200);
    assert.ok(submitStep.body.data.recommendationRequest.submittedAt);

    const invalidRemind = await request(`/recommendations/${lor1Id}/remind`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(invalidRemind.status, 400);
  });

  it('integrates SOP, LOR, and required vs optional docs into readiness without double-counting', async () => {
    // Add required + optional doc and a second Finalized SOP on appA1 to ensure no double-counting
    await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: null,
        title: 'Official Transcript',
        isRequired: true,
        status: 'Ready',
      }),
    });
    await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        title: 'Optional Award Certificate',
        isRequired: false,
        status: 'Not Started',
      }),
    });
    await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        title: 'ETH Alternate SOP',
        status: 'Finalized',
        content: 'Second finalized draft.',
      }),
    });

    const detail = await request(`/applications/${appA1Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.readiness.score, 100);
    assert.deepEqual(detail.body.data.readiness.requiredDocuments, { total: 1, ready: 1 });
    assert.deepEqual(detail.body.data.readiness.optionalDocuments, { total: 1, ready: 0 });
    assert.deepEqual(detail.body.data.readiness.sop, { total: 2, finalized: 2 });
    assert.deepEqual(detail.body.data.readiness.recommendations, { total: 1, completed: 1 });
  });

  it('preserves master SOP templates and recommender contacts when deleting an application', async () => {
    const delApp = await request(`/applications/${appA1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delApp.status, 200);
    assert.deepEqual(delApp.body.data.deletedLinked, {
      documents: 1,
      sopDrafts: 2,
      recommendationRequests: 1,
    });

    // Master SOP preserved
    const masterSops = await request('/sops?scope=master', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(masterSops.body.meta.count, 1);
    assert.equal(masterSops.body.data.sopDrafts[0]._id, masterSopId);

    // Recommender contact and TUM LOR request preserved
    const recDetail = await request(`/recommenders/${recAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(recDetail.status, 200);
    assert.equal(recDetail.body.data.requests.length, 1);
    assert.equal(recDetail.body.data.requests[0]._id, lor2Id);
  });
});
