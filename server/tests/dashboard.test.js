import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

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

function utcDaysFromToday(offsetDays) {
  const now = new Date();
  const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
  return dt.toISOString();
}

describe('Stage 3D: Dashboard Analytics API', () => {
  let tokenA;
  let tokenB;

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

    const userA = await registerUser('Aarav Mehta', 'aarav.dash@example.com');
    tokenA = userA.token;
    const userB = await registerUser('Priya Nair', 'priya.dash@example.com');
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

  it('requires authentication for GET /api/dashboard/summary', async () => {
    const res = await request('/dashboard/summary');
    assert.equal(res.status, 401);
  });

  it('returns clean zeroed empty-state analytics for a new user with no applications', async () => {
    const res = await request('/dashboard/summary', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 200);
    const d = res.body.data;

    assert.equal(d.isEmpty, true);
    assert.equal(d.overview.totalActive, 0);
    assert.equal(d.statusDistribution.length, 8);
    assert.ok(d.statusDistribution.every((item) => item.count === 0));
    assert.equal(d.archived.totalArchived, 0);
    assert.equal(d.readiness.averageScore, 0);
    assert.deepEqual(d.readiness.applications, []);
    assert.deepEqual(d.recentActivity, []);
    assert.deepEqual(d.priorityAlerts, []);
    assert.equal(d.nextActions.length, 1);
    assert.equal(d.nextActions[0].actionType, 'create_application');
  });

  it('computes accurate pipeline, deadlines, readiness consistency, alerts, and user isolation', async () => {
    // Seed User B data to ensure strict isolation
    await request('/applications', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({
        universityName: 'Oxford University',
        programName: 'MSc CS',
        country: 'UK',
        currency: 'GBP',
        applicationFee: 75,
        applicationDeadline: utcDaysFromToday(-5),
      }),
    });

    // User A: create applications across statuses, deadlines, currencies, plus 1 archived
    const createApp = async (payload) => {
      const r = await request('/applications', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify(payload),
      });
      assert.equal(r.status, 201);
      return r.body.data.application._id;
    };

    const appOverdueId = await createApp({
      universityName: 'Stanford University',
      programName: 'MS CS',
      country: 'USA',
      tier: 'Reach',
      status: 'In Progress',
      currency: 'USD',
      applicationFee: 125,
      applicationDeadline: utcDaysFromToday(-2),
    });

    const appNext7Id = await createApp({
      universityName: 'ETH Zurich',
      programName: 'MSc CS',
      country: 'Switzerland',
      tier: 'Reach',
      status: 'In Progress',
      currency: 'CHF',
      applicationFee: 150,
      applicationDeadline: utcDaysFromToday(4),
    });

    const appNext15Id = await createApp({
      universityName: 'TU Munich',
      programName: 'MSc Informatics',
      country: 'Germany',
      tier: 'Target',
      status: 'Shortlisted',
      currency: 'EUR',
      applicationFee: 75,
      applicationDeadline: utcDaysFromToday(12),
    });

    const appNext30Id = await createApp({
      universityName: 'University of Toronto',
      programName: 'MScAC',
      country: 'Canada',
      tier: 'Target',
      status: 'Shortlisted',
      currency: 'CAD',
      applicationFee: 125,
      applicationDeadline: utcDaysFromToday(24),
    });

    // Past deadline but ALREADY Submitted -> must NOT appear in overdue deadlines!
    const appSubmittedId = await createApp({
      universityName: 'CMU',
      programName: 'MS LTI',
      country: 'USA',
      tier: 'Reach',
      status: 'Submitted',
      currency: 'USD',
      applicationFee: 100,
      applicationDeadline: utcDaysFromToday(-10),
    });

    const appAdmittedId = await createApp({
      universityName: 'RWTH Aachen',
      programName: 'MSc Data Science',
      country: 'Germany',
      tier: 'Safe',
      status: 'Admitted',
      currency: 'EUR',
      applicationFee: 0,
      applicationDeadline: utcDaysFromToday(-20),
    });

    // Archived application -> excluded from active pipeline, separated under archived
    const appArchivedId = await createApp({
      universityName: 'Archived Univ',
      programName: 'MS AI',
      country: 'USA',
      currency: 'USD',
      applicationFee: 90,
      applicationDeadline: utcDaysFromToday(3),
    });
    await request(`/applications/${appArchivedId}/archive`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
    });

    // Documents: 1 global required (Ready), 1 global optional (Not Started), 1 TUM required (Not Started), 1 Archived app doc
    await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: null,
        title: 'Passport',
        category: 'Identity',
        isRequired: true,
        status: 'Ready',
      }),
    });
    await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: null,
        title: 'Optional GRE Score',
        category: 'Test Score',
        isRequired: false,
        status: 'Not Started',
      }),
    });
    await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appNext15Id,
        title: 'TUM VPD Certificate',
        category: 'Academic',
        isRequired: true,
        status: 'Not Started',
      }),
    });
    await request('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appArchivedId,
        title: 'Archived App Form',
        isRequired: true,
        status: 'Not Started',
      }),
    });

    // SOPs: 1 Master (Brainstorming), 1 ETH (Finalized), 1 Stanford (Under Review), 1 CMU (Submitted)
    await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: null, title: 'Master SOP', status: 'Brainstorming' }),
    });
    await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appNext7Id, title: 'ETH SOP', status: 'Finalized' }),
    });
    await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appOverdueId, title: 'Stanford SOP', status: 'Under Review' }),
    });
    await request('/sops', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appSubmittedId, title: 'CMU SOP', status: 'Submitted' }),
    });

    // Recommenders & LORs: ETH (Submitted), Stanford (Not Requested + overdue dueDate), CMU (Waived)
    const recRes = await request('/recommenders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ name: 'Dr. Kavita Rao', organization: 'IIT Bombay' }),
    });
    const recId = recRes.body.data.recommender._id;

    await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appNext7Id, recommenderId: recId, status: 'Submitted' }),
    });
    await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        applicationId: appOverdueId,
        recommenderId: recId,
        status: 'Not Requested',
        dueDate: utcDaysFromToday(-1),
      }),
    });
    await request('/recommendations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ applicationId: appSubmittedId, recommenderId: recId, status: 'Waived' }),
    });

    const dashRes = await request('/dashboard/summary', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(dashRes.status, 200);
    const d = dashRes.body.data;

    assert.equal(d.isEmpty, false);

    // Overview & archived separation
    assert.equal(d.overview.totalActive, 6);
    assert.equal(d.overview.shortlisted, 2);
    assert.equal(d.overview.inProgress, 2);
    assert.equal(d.overview.submitted, 1);
    assert.equal(d.overview.admitted, 1);
    assert.equal(d.overview.waitlisted, 0);
    assert.equal(d.overview.rejected, 0);
    assert.equal(d.overview.withdrawn, 0);
    assert.equal(d.archived.totalArchived, 1);
    assert.equal(d.archived.byStatus.Shortlisted, 1);

    // Fees grouped strictly by currency (USD: 125+100=225, excluding archived 90 USD)
    const usdFees = d.applicationFeesByCurrency.find((f) => f.currency === 'USD');
    assert.equal(usdFees.total, 225);

    // Deadlines (non-overlapping buckets, Submitted/Admitted excluded)
    assert.equal(d.deadlines.overdue.length, 1);
    assert.equal(d.deadlines.overdue[0].applicationId, appOverdueId);
    assert.equal(d.deadlines.next7Days.length, 1);
    assert.equal(d.deadlines.next7Days[0].applicationId, appNext7Id);
    assert.equal(d.deadlines.next15Days.length, 1);
    assert.equal(d.deadlines.next15Days[0].applicationId, appNext15Id);
    assert.equal(d.deadlines.next30Days.length, 1);
    assert.equal(d.deadlines.next30Days[0].applicationId, appNext30Id);

    // Required vs Optional documents (excludes archived app doc)
    assert.equal(d.documents.required.total, 2);
    assert.equal(d.documents.required.ready, 1);
    assert.equal(d.documents.required.completionRate, 50);
    assert.equal(d.documents.optional.total, 1);
    assert.equal(d.documents.optional.completionRate, 0);

    // SOP & LOR stats
    assert.equal(d.sops.total, 4);
    assert.equal(d.sops.brainstorming, 1);
    assert.equal(d.sops.underReview, 1);
    assert.equal(d.sops.finalized, 1);
    assert.equal(d.sops.submitted, 1);
    assert.equal(d.sops.completionRate, 50);

    assert.equal(d.recommendations.total, 3);
    assert.equal(d.recommendations.notRequested, 1);
    assert.equal(d.recommendations.submitted, 1);
    assert.equal(d.recommendations.waived, 1);
    assert.equal(d.recommendations.completionRate, 67);

    // Readiness consistency with GET /api/applications/:id
    for (const appItem of [
      { id: appOverdueId },
      { id: appNext7Id },
      { id: appNext15Id },
      { id: appNext30Id },
      { id: appSubmittedId },
      { id: appAdmittedId },
    ]) {
      const detail = await request(`/applications/${appItem.id}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      const dashMatch = d.readiness.applications.find((a) => a.applicationId === appItem.id);
      assert.ok(dashMatch);
      assert.deepEqual(dashMatch.readiness, detail.body.data.readiness);
    }

    // ETH Zurich is 100% ready and In Progress -> submit_application next action present!
    assert.ok(d.nextActions.some((a) => a.actionType === 'submit_application'));
    assert.ok(d.priorityAlerts.some((a) => a.code === 'OVERDUE_APPLICATIONS'));
    assert.ok(d.priorityAlerts.some((a) => a.code === 'OVERDUE_LORS'));
    // Note: ETH is 100% ready so URGENT_INCOMPLETE should NOT trigger for ETH
    assert.equal(d.priorityAlerts.some((a) => a.code === 'URGENT_INCOMPLETE'), false);

    // Recent activity contains genuine events and never includes Oxford University (User B)
    assert.ok(d.recentActivity.length > 0);
    assert.equal(
      d.recentActivity.some((e) => e.title.includes('Oxford')),
      false
    );
  });
});
