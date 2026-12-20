import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-with-more-than-32-characters-12345';

const { default: app } = await import('../src/app.js');
const { default: Application } = await import('../src/models/Application.js');
const { default: DocumentItem } = await import('../src/models/DocumentItem.js');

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

describe('Stage 3B: Global and University-Specific Documents API', () => {
  let tokenA;
  let tokenB;
  let appA1Id;
  let appA2Id;
  let appBId;
  let globalDocId;
  let uniDocId;
  let optionalDocId;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([Application.syncIndexes(), DocumentItem.syncIndexes()]);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    const userA = await registerUser('Aarav Mehta', 'aarav.docs@example.com');
    tokenA = userA.token;
    const userB = await registerUser('Priya Nair', 'priya.docs@example.com');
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
        universityName: 'University of Oxford',
        programName: 'MSc ACS',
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

  it('rejects unauthenticated access to document endpoints', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const checks = await Promise.all([
      request('/documents'),
      request('/documents', { method: 'POST', body: '{}' }),
      request('/documents/defaults', { method: 'POST' }),
      request(`/documents/${fakeId}`),
      request(`/documents/${fakeId}`, { method: 'PATCH', body: '{}' }),
      request(`/documents/${fakeId}`, { method: 'DELETE' }),
    ]);

    for (const res of checks) {
      assert.equal(res.status, 401);
    }
  });

  it('validates document inputs, URLs, enums, and application ID formats', async () => {
    const badAppId = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: 'not-an-object-id',
        title: 'Transcript',
      }),
    });
    assert.equal(badAppId.status, 400);

    const badUrl = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Transcript',
        fileUrl: 'javascript:alert(1)',
      }),
    });
    assert.equal(badUrl.status, 400);

    const badStatus = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Transcript',
        status: 'Approved',
      }),
    });
    assert.equal(badStatus.status, 400);
  });

  it('creates global and university-specific documents and idempotently seeds defaults', async () => {
    const globalRes = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: null,
        title: 'Official Degree Certificate',
        category: 'Academic',
        status: 'In Progress',
        isRequired: true,
        fileUrl: 'https://drive.google.com/file/d/degree-cert',
      }),
    });
    assert.equal(globalRes.status, 201);
    globalDocId = globalRes.body.data.document._id;
    assert.equal(globalRes.body.data.document.applicationId, null);

    const uniRes = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        title: 'ETH Course Description Booklet',
        category: 'Academic',
        status: 'Not Started',
        isRequired: true,
        dueDate: '2027-12-01',
      }),
    });
    assert.equal(uniRes.status, 201);
    uniDocId = uniRes.body.data.document._id;
    assert.equal(uniRes.body.data.document.applicationId.universityName, 'ETH Zurich');

    const optRes = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA1Id,
        title: 'Optional Research Portfolio',
        category: 'Portfolio',
        status: 'Not Started',
        isRequired: false,
      }),
    });
    assert.equal(optRes.status, 201);
    optionalDocId = optRes.body.data.document._id;

    // Seed defaults twice to verify idempotency
    const seed1 = await request('/documents/defaults', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(seed1.status, 201);
    assert.equal(seed1.body.data.createdCount, 5);
    assert.equal(seed1.body.data.skippedCount, 0);

    const seed2 = await request('/documents/defaults', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(seed2.status, 201);
    assert.equal(seed2.body.data.createdCount, 0);
    assert.equal(seed2.body.data.skippedCount, 5);
  });

  it('prevents attaching or querying documents against another user application and blocks cross-user CRUD', async () => {
    const attachForeign = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appBId,
        title: 'Unauthorized Attachment',
      }),
    });
    assert.equal(attachForeign.status, 404);

    const reassignForeign = await request(`/documents/${globalDocId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appBId }),
    });
    assert.equal(reassignForeign.status, 404);

    const queryForeignApp = await request(`/documents?applicationId=${appBId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(queryForeignApp.status, 404);

    const crossRead = await request(`/documents/${uniDocId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossRead.status, 404);

    const crossUpdate = await request(`/documents/${uniDocId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ status: 'Submitted' }),
    });
    assert.equal(crossUpdate.status, 404);

    const crossDelete = await request(`/documents/${uniDocId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossDelete.status, 404);
  });

  it('filters documents by scope, category, status, applicationId, isRequired, and search', async () => {
    const globalOnly = await request('/documents?scope=global', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(globalOnly.status, 200);
    assert.equal(globalOnly.body.meta.count, 6); // 1 custom global + 5 defaults
    assert.ok(globalOnly.body.data.documents.every((d) => d.applicationId === null));

    const appOnly = await request('/documents?scope=application', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(appOnly.status, 200);
    assert.equal(appOnly.body.meta.count, 2);

    const ethDocs = await request(`/documents?applicationId=${appA1Id}&isRequired=true`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ethDocs.status, 200);
    assert.equal(ethDocs.body.meta.count, 1);
    assert.equal(ethDocs.body.data.documents[0]._id, uniDocId);

    const optionalOnly = await request('/documents?isRequired=false&category=Portfolio', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(optionalOnly.status, 200);
    assert.equal(optionalOnly.body.meta.count, 1);
    assert.equal(optionalOnly.body.data.documents[0]._id, optionalDocId);

    const searchRes = await request('/documents?search=Booklet', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.meta.count, 1);
  });

  it('updates document statuses and integrates required vs optional completion into application readiness', async () => {
    // Transition all required global docs + ETH required doc to Ready / Submitted
    const allGlobal = await request('/documents?scope=global&isRequired=true', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    for (const doc of allGlobal.body.data.documents) {
      const upd = await request(`/documents/${doc._id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ status: 'Ready' }),
      });
      assert.equal(upd.status, 200);
    }

    const uniReady = await request(`/documents/${uniDocId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'Submitted', fileUrl: '' }),
    });
    assert.equal(uniReady.status, 200);
    assert.equal(uniReady.body.data.document.status, 'Submitted');

    // Optional doc remains Not Started, yet requiredDocuments is 100% ready (6/6) -> 33% total readiness (1 of 3 pillars)
    const detail = await request(`/applications/${appA1Id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(detail.status, 200);
    assert.deepEqual(detail.body.data.readiness.requiredDocuments, { total: 6, ready: 6 });
    assert.deepEqual(detail.body.data.readiness.optionalDocuments, { total: 2, ready: 0 });
    assert.equal(detail.body.data.readiness.score, 33);
  });

  it('deletes individual documents safely and preserves global documents when an application is deleted', async () => {
    // Create a university-specific doc on appA2 and delete it individually
    const tempUni = await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appA2Id,
        title: 'TUM Temporary Form',
      }),
    });
    const tempId = tempUni.body.data.document._id;

    const delDoc = await request(`/documents/${tempId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delDoc.status, 200);

    // Delete ETH Zurich application (appA1Id): its 2 university-specific docs must be deleted,
    // while all 6 global documents remain intact
    const delApp = await request(`/applications/${appA1Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delApp.status, 200);
    assert.equal(delApp.body.data.deletedLinked.documents, 2);

    const remainingGlobal = await request('/documents?scope=global', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(remainingGlobal.status, 200);
    assert.equal(remainingGlobal.body.meta.count, 6);

    const remainingAppDocs = await request('/documents?scope=application', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(remainingAppDocs.status, 200);
    assert.equal(remainingAppDocs.body.meta.count, 0);
  });
});
