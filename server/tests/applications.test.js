import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-with-more-than-32-characters-12345';

const { default: app } = await import('../src/app.js');
const { default: Application } = await import('../src/models/Application.js');
const { default: DocumentItem } = await import('../src/models/DocumentItem.js');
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

describe('Stage 3A: Applications CRUD, Transitions, Comparison & Safe Deletion', () => {
  let tokenA;
  let userAId;
  let tokenB;
  let app1Id;
  let app2Id;
  let app3Id;
  let appBId;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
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

    const userA = await registerUser('Aarav Mehta', 'aarav.apps@example.com');
    tokenA = userA.token;
    userAId = userA.user.id;

    const userB = await registerUser('Priya Nair', 'priya.apps@example.com');
    tokenB = userB.token;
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

  it('blocks unauthenticated access to all application endpoints', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const checks = await Promise.all([
      request('/applications'),
      request('/applications', { method: 'POST', body: '{}' }),
      request(`/applications/compare?ids=${fakeId},${fakeId}`),
      request(`/applications/${fakeId}`),
      request(`/applications/${fakeId}`, { method: 'PATCH', body: '{}' }),
      request(`/applications/${fakeId}/status`, { method: 'PATCH', body: '{}' }),
      request(`/applications/${fakeId}/archive`, { method: 'PATCH' }),
      request(`/applications/${fakeId}/restore`, { method: 'PATCH' }),
      request(`/applications/${fakeId}`, { method: 'DELETE' }),
    ]);

    for (const res of checks) {
      assert.equal(res.status, 401);
    }
  });

  it('rejects invalid application payloads and invalid deadline ordering', async () => {
    const badCurrency = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'MIT',
        programName: 'MEng EECS',
        country: 'USA',
        currency: 'US1',
        applicationDeadline: '2027-12-15',
      }),
    });
    assert.equal(badCurrency.status, 400);

    const badDeadlineOrder = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'MIT',
        programName: 'MEng EECS',
        country: 'USA',
        earlyDeadline: '2027-12-20',
        applicationDeadline: '2027-12-15',
      }),
    });
    assert.equal(badDeadlineOrder.status, 400);

    const badUrl = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'MIT',
        programName: 'MEng EECS',
        country: 'USA',
        portalUrl: 'javascript:alert(1)',
        applicationDeadline: '2027-12-15',
      }),
    });
    assert.equal(badUrl.status, 400);
  });

  it('creates, lists, filters, sorts, updates, transitions status, archives, and restores applications', async () => {
    const c1 = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'Technical University of Munich',
        programName: 'MSc Informatics',
        country: 'Germany',
        city: 'Munich',
        tier: 'Target',
        currency: 'EUR',
        applicationFee: 75,
        tuitionPerYear: 0,
        qsRanking: 28,
        scholarshipAvailable: true,
        earlyDeadline: '2027-11-01',
        applicationDeadline: '2027-12-15',
        portalUrl: 'https://campus.tum.de',
        statusNote: 'Added from shortlist research',
      }),
    });
    assert.equal(c1.status, 201);
    app1Id = c1.body.data.application._id;
    assert.equal(c1.body.data.application.statusHistory.length, 1);
    assert.equal(c1.body.data.application.statusHistory[0].note, 'Added from shortlist research');

    const c2 = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'ETH Zurich',
        programName: 'MSc Computer Science',
        country: 'Switzerland',
        tier: 'Reach',
        currency: 'CHF',
        applicationFee: 150,
        tuitionPerYear: 1460,
        qsRanking: 7,
        applicationDeadline: '2027-12-01',
      }),
    });
    assert.equal(c2.status, 201);
    app2Id = c2.body.data.application._id;

    const c3 = await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        universityName: 'University of Toronto',
        programName: 'MScAC',
        country: 'Canada',
        tier: 'Target',
        currency: 'CAD',
        applicationFee: 125,
        tuitionPerYear: 36000,
        qsRanking: 25,
        applicationDeadline: '2028-01-10',
      }),
    });
    assert.equal(c3.status, 201);
    app3Id = c3.body.data.application._id;

    const cB = await request('/applications', {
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
    assert.equal(cB.status, 201);
    appBId = cB.body.data.application._id;

    // List & filter
    const listAll = await request('/applications?sort=deadline', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(listAll.status, 200);
    assert.equal(listAll.body.meta.count, 3);
    assert.equal(listAll.body.data.applications[0]._id, app2Id);

    const searchTUM = await request('/applications?search=Munich&tier=Target', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(searchTUM.status, 200);
    assert.equal(searchTUM.body.meta.count, 1);
    assert.equal(searchTUM.body.data.applications[0]._id, app1Id);

    // Partial update rejecting invalid earlyDeadline against existing applicationDeadline
    const invalidPartial = await request(`/applications/${app1Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ earlyDeadline: '2028-02-01' }),
    });
    assert.equal(invalidPartial.status, 400);

    // Valid update
    const updated = await request(`/applications/${app1Id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ notes: 'Requires VPD from uni-assist' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.application.notes, 'Requires VPD from uni-assist');
    assert.equal(updated.body.data.application.statusHistory.length, 1);

    // Genuine status transition appends with note
    const trans1 = await request(`/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'In Progress', note: 'Started uni-assist form' }),
    });
    assert.equal(trans1.status, 200);
    assert.equal(trans1.body.data.changed, true);
    assert.equal(trans1.body.data.application.statusHistory.length, 2);
    assert.equal(trans1.body.data.application.statusHistory[1].note, 'Started uni-assist form');

    // No-op status transition does NOT duplicate history
    const transSame = await request(`/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'In Progress', note: 'Should not append' }),
    });
    assert.equal(transSame.status, 200);
    assert.equal(transSame.body.data.changed, false);
    assert.equal(transSame.body.data.application.statusHistory.length, 2);

    // Archive & restore
    const archived = await request(`/applications/${app3Id}/archive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(archived.status, 200);
    assert.equal(archived.body.data.application.isArchived, true);

    const activeOnly = await request('/applications', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(activeOnly.body.meta.count, 2);

    const archivedOnly = await request('/applications?archived=true', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(archivedOnly.body.meta.count, 1);
    assert.equal(archivedOnly.body.data.applications[0]._id, app3Id);

    const restored = await request(`/applications/${app3Id}/restore`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(restored.status, 200);
    assert.equal(restored.body.data.application.isArchived, false);
  });

  it('enforces cross-user ownership isolation on detail, update, status, archive, compare, and delete', async () => {
    const crossChecks = await Promise.all([
      request(`/applications/${appBId}`, { headers: { Authorization: `Bearer ${tokenA}` } }),
      request(`/applications/${appBId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ notes: 'hack' }),
      }),
      request(`/applications/${appBId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ status: 'Submitted' }),
      }),
      request(`/applications/${appBId}/archive`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenA}` },
      }),
      request(`/applications/${appBId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` },
      }),
      request(`/applications/compare?ids=${app1Id},${appBId}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      }),
    ]);

    for (const res of crossChecks) {
      assert.equal(res.status, 404);
    }
  });

  it('validates comparison limits and preserves distinct currencies without cross-currency aggregation', async () => {
    const tooFew = await request(`/applications/compare?ids=${app1Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(tooFew.status, 400);

    const duplicateIds = await request(`/applications/compare?ids=${app1Id},${app1Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(duplicateIds.status, 400);

    const extraId = new mongoose.Types.ObjectId().toString();
    const extraId2 = new mongoose.Types.ObjectId().toString();
    const tooMany = await request(
      `/applications/compare?ids=${app1Id},${app2Id},${app3Id},${extraId},${extraId2}`,
      { headers: { Authorization: `Bearer ${tokenA}` } }
    );
    assert.equal(tooMany.status, 400);

    // Seed required vs optional docs, SOP, and LOR for app1 to verify readiness calculation
    await DocumentItem.create([
      { userId: userAId, applicationId: null, title: 'Passport', isRequired: true, status: 'Ready' },
      { userId: userAId, applicationId: app1Id, title: 'VPD', isRequired: true, status: 'Submitted' },
      { userId: userAId, applicationId: app1Id, title: 'Extra Certificate', isRequired: false, status: 'Not Started' },
    ]);
    await SopDraft.create({
      userId: userAId,
      applicationId: app1Id,
      title: 'TUM SOP',
      status: 'Finalized',
      content: 'Statement of purpose for TUM Informatics.',
    });
    const prof = await Recommender.create({
      userId: userAId,
      name: 'Prof. Iyer',
      organization: 'IIT Madras',
    });
    await RecommendationRequest.create({
      userId: userAId,
      applicationId: app1Id,
      recommenderId: prof._id,
      status: 'Submitted',
    });

    const compared = await request(`/applications/compare?ids=${app1Id},${app2Id},${app3Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(compared.status, 200);
    assert.equal(compared.body.data.items.length, 3);
    assert.equal(compared.body.data.hasMixedCurrencies, true);
    assert.deepEqual(compared.body.data.currenciesPresent, ['EUR', 'CHF', 'CAD']);

    const [tum, eth, uoft] = compared.body.data.items;
    assert.deepEqual(tum.tuitionPerYear, { amount: 0, currency: 'EUR' });
    assert.deepEqual(eth.tuitionPerYear, { amount: 1460, currency: 'CHF' });
    assert.deepEqual(uoft.tuitionPerYear, { amount: 36000, currency: 'CAD' });
    // Required docs (2/2) + Finalized SOP + Submitted LOR => 100%, optional doc does not penalize
    assert.equal(tum.readiness.score, 100);
    assert.deepEqual(tum.readiness.optionalDocuments, { total: 1, ready: 0 });

    const detailRes = await request(`/applications/${app1Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.application._id, app1Id);
    assert.equal(detailRes.body.data.readiness.score, 100);
    assert.equal(detailRes.body.data.documents.universitySpecific.length, 2);
    assert.equal(detailRes.body.data.documents.global.length, 1);
    assert.equal(detailRes.body.data.sopDrafts.length, 1);
    assert.equal(detailRes.body.data.recommendationRequests.length, 1);
    assert.equal(detailRes.body.data.recommendationRequests[0].recommenderId.name, 'Prof. Iyer');
  });

  it('safely deletes application-specific records while preserving global docs, master SOPs, and recommenders', async () => {
    await SopDraft.create({
      userId: userAId,
      applicationId: null,
      title: 'Master SOP Template',
      content: 'Reusable graduate school motivation.',
    });

    const delRes = await request(`/applications/${app1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.data.deletedCount, 1);
    assert.equal(delRes.body.data.transactionMode, 'fallback_sequential');
    assert.deepEqual(delRes.body.data.deletedLinked, {
      documents: 2,
      sopDrafts: 1,
      recommendationRequests: 1,
    });

    const appCheck = await Application.findById(app1Id);
    assert.equal(appCheck, null);

    // Global doc, master SOP, and recommender contact must survive
    const remainingGlobalDocs = await DocumentItem.find({ userId: userAId, applicationId: null });
    assert.equal(remainingGlobalDocs.length, 1);
    assert.equal(remainingGlobalDocs[0].title, 'Passport');

    const remainingMasterSops = await SopDraft.find({ userId: userAId, applicationId: null });
    assert.equal(remainingMasterSops.length, 1);

    const remainingRecommenders = await Recommender.find({ userId: userAId });
    assert.equal(remainingRecommenders.length, 1);
    assert.equal(remainingRecommenders[0].name, 'Prof. Iyer');
  });
});

describe('Stage 3A: Transactional Deletion on Replica Set Topology', () => {
  let replSet;
  let replServer;
  let replBaseUrl;

  before(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await new Promise((resolve) => {
      replServer = app.listen(0, '127.0.0.1', () => {
        const { port } = replServer.address();
        replBaseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    if (replServer) {
      await new Promise((resolve) => replServer.close(resolve));
    }
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  it('uses a MongoDB transaction when replica set is available and preserves global records', async () => {
    const reg = await fetch(`${replBaseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Replica User',
        email: 'replica@example.com',
        password: 'StrongPassword123',
      }),
    }).then((r) => r.json());

    const token = reg.data.token;
    const userId = reg.data.user.id;

    const created = await fetch(`${replBaseUrl}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        universityName: 'TU Delft',
        programName: 'MSc Computer Science',
        country: 'Netherlands',
        currency: 'EUR',
        applicationDeadline: '2028-01-15',
      }),
    }).then((r) => r.json());

    const appId = created.data.application._id;
    await DocumentItem.create([
      { userId, applicationId: null, title: 'Global CV', isRequired: true },
      { userId, applicationId: appId, title: 'Delft Motivation Form', isRequired: true },
    ]);

    const delRes = await fetch(`${replBaseUrl}/applications/${appId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());

    assert.equal(delRes.success, true);
    assert.equal(delRes.data.transactionMode, 'transactional');
    assert.equal(delRes.data.deletedLinked.documents, 1);

    const globalDocs = await DocumentItem.find({ userId, applicationId: null });
    assert.equal(globalDocs.length, 1);
  });
});
