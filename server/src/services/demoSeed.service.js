import mongoose from 'mongoose';
import Application from '../models/Application.js';
import DocumentItem from '../models/DocumentItem.js';
import SopDraft from '../models/SopDraft.js';
import Recommender from '../models/Recommender.js';
import RecommendationRequest from '../models/RecommendationRequest.js';

function isTransactionUnsupportedError(err) {
  if (!err) return false;
  const msg = err.message || '';
  return (
    err.code === 20 ||
    err.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
    msg.includes('Sessions are not supported')
  );
}

function utcDaysFromNow(offsetDays) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
}

async function getDemoCounts(userId) {
  const filter = { userId, isDemo: true };
  const [applications, documents, sopDrafts, recommenders, recommendationRequests] =
    await Promise.all([
      Application.countDocuments(filter),
      DocumentItem.countDocuments(filter),
      SopDraft.countDocuments(filter),
      Recommender.countDocuments(filter),
      RecommendationRequest.countDocuments(filter),
    ]);

  return {
    applications,
    documents,
    sopDrafts,
    recommenders,
    recommendationRequests,
    total: applications + documents + sopDrafts + recommenders + recommendationRequests,
  };
}

async function executeSeed(userId, session = null) {
  const opts = session ? { session } : {};
  const now = new Date();

  const createdApps = await Application.insertMany(
    [
      {
        userId,
        universityName: 'Aurelia Institute of Technology',
        programName: 'MSc Distributed Systems',
        country: 'Switzerland',
        city: 'Aurelia',
        degreeLevel: 'Masters',
        intake: 'Fall 2027',
        tier: 'Reach',
        status: 'In Progress',
        statusHistory: [
          { status: 'Shortlisted', changedAt: utcDaysFromNow(-14), note: 'Sample shortlist entry' },
          { status: 'In Progress', changedAt: utcDaysFromNow(-5), note: 'Sample application started' },
        ],
        earlyDeadline: utcDaysFromNow(2),
        applicationDeadline: utcDaysFromNow(5),
        applicationFee: 150,
        tuitionPerYear: 1650,
        currency: 'CHF',
        qsRanking: 9,
        programDurationMonths: 24,
        scholarshipAvailable: true,
        portalUrl: 'https://admissions.aurelia-tech.example.edu',
        notes: 'Sample record: high-priority European technical program.',
        isDemo: true,
      },
      {
        userId,
        universityName: 'Nordic Polytechnic Munich',
        programName: 'MSc Informatics & AI',
        country: 'Germany',
        city: 'Munich',
        degreeLevel: 'Masters',
        intake: 'Fall 2027',
        tier: 'Target',
        status: 'Shortlisted',
        statusHistory: [
          { status: 'Shortlisted', changedAt: utcDaysFromNow(-10), note: 'Sample shortlist entry' },
        ],
        applicationDeadline: utcDaysFromNow(13),
        applicationFee: 75,
        tuitionPerYear: 0,
        currency: 'EUR',
        qsRanking: 26,
        programDurationMonths: 24,
        scholarshipAvailable: true,
        portalUrl: 'https://portal.nordic-poly.example.de',
        notes: 'Sample record: zero-tuition public engineering track.',
        isDemo: true,
      },
      {
        userId,
        universityName: 'Cascadia Pacific University',
        programName: 'MS Computer Science',
        country: 'Canada',
        city: 'Vancouver',
        degreeLevel: 'Masters',
        intake: 'Fall 2027',
        tier: 'Target',
        status: 'Submitted',
        statusHistory: [
          { status: 'Shortlisted', changedAt: utcDaysFromNow(-21), note: 'Sample shortlist entry' },
          { status: 'In Progress', changedAt: utcDaysFromNow(-12), note: 'Sample draft prepared' },
          { status: 'Submitted', changedAt: utcDaysFromNow(-2), note: 'Sample application submitted' },
        ],
        applicationDeadline: utcDaysFromNow(24),
        applicationFee: 120,
        tuitionPerYear: 34000,
        currency: 'CAD',
        qsRanking: 31,
        programDurationMonths: 20,
        scholarshipAvailable: false,
        portalUrl: 'https://grad.cascadia-pacific.example.ca',
        notes: 'Sample record: co-op option available in second year.',
        isDemo: true,
      },
      {
        userId,
        universityName: 'Westbrook College London',
        programName: 'MSc Machine Learning',
        country: 'United Kingdom',
        city: 'London',
        degreeLevel: 'Masters',
        intake: 'Fall 2027',
        tier: 'Safe',
        status: 'Admitted',
        statusHistory: [
          { status: 'Shortlisted', changedAt: utcDaysFromNow(-40), note: 'Sample shortlist entry' },
          { status: 'Submitted', changedAt: utcDaysFromNow(-25), note: 'Sample application submitted' },
          { status: 'Admitted', changedAt: utcDaysFromNow(-3), note: 'Sample conditional offer' },
        ],
        applicationDeadline: utcDaysFromNow(-18),
        decisionDate: utcDaysFromNow(-3),
        applicationFee: 85,
        tuitionPerYear: 28500,
        currency: 'GBP',
        qsRanking: 42,
        programDurationMonths: 12,
        scholarshipAvailable: true,
        portalUrl: 'https://apply.westbrook-london.example.ac.uk',
        notes: 'Sample record: 1-year taught postgraduate program.',
        isDemo: true,
      },
    ],
    opts
  );

  const [aurelia, nordic, cascadia, westbrook] = createdApps;

  const createdDocs = await DocumentItem.insertMany(
    [
      {
        userId,
        applicationId: null,
        title: 'Passport Copy (Sample)',
        category: 'Identity',
        status: 'Ready',
        isRequired: true,
        notes: 'Sample global identity document.',
        isDemo: true,
      },
      {
        userId,
        applicationId: null,
        title: 'Consolidated Academic Transcripts (Sample)',
        category: 'Academic',
        status: 'Ready',
        isRequired: true,
        notes: 'Sample global academic record.',
        isDemo: true,
      },
      {
        userId,
        applicationId: null,
        title: 'IELTS Academic Score Report (Sample)',
        category: 'Test Score',
        status: 'In Progress',
        isRequired: true,
        dueDate: utcDaysFromNow(4),
        notes: 'Sample global language test score.',
        isDemo: true,
      },
      {
        userId,
        applicationId: aurelia._id,
        title: 'Aurelia Research Statement Form (Sample)',
        category: 'Academic',
        status: 'Ready',
        isRequired: true,
        dueDate: utcDaysFromNow(4),
        isDemo: true,
      },
      {
        userId,
        applicationId: nordic._id,
        title: 'Nordic Course Equivalency Sheet (Sample)',
        category: 'Academic',
        status: 'Not Started',
        isRequired: true,
        dueDate: utcDaysFromNow(10),
        isDemo: true,
      },
      {
        userId,
        applicationId: nordic._id,
        title: 'Optional Open-Source Portfolio (Sample)',
        category: 'Portfolio',
        status: 'Not Started',
        isRequired: false,
        isDemo: true,
      },
      {
        userId,
        applicationId: cascadia._id,
        title: 'Cascadia Financial Declaration (Sample)',
        category: 'Financial',
        status: 'Submitted',
        isRequired: true,
        isDemo: true,
      },
    ],
    opts
  );

  const createdSops = await SopDraft.insertMany(
    [
      {
        userId,
        applicationId: null,
        title: 'Master Graduate SOP Template (Sample)',
        version: 'v1.2',
        status: 'Under Review',
        content:
          'Sample master SOP outlining distributed systems coursework, internship projects, and long-term engineering goals.',
        wordCount: 13,
        targetWordLimit: 1000,
        feedbackNotes: 'Sample feedback: tighten paragraph two around systems benchmarks.',
        isDemo: true,
      },
      {
        userId,
        applicationId: aurelia._id,
        title: 'Aurelia Institute SOP (Sample)',
        version: 'v2.0',
        status: 'Finalized',
        content:
          'Sample tailored statement connecting fault-tolerant consensus projects to Aurelia distributed systems labs.',
        wordCount: 12,
        targetWordLimit: 800,
        isDemo: true,
      },
      {
        userId,
        applicationId: nordic._id,
        title: 'Nordic Polytechnic SOP (Sample)',
        version: 'v1.0',
        status: 'First Draft',
        content: 'Sample first draft focusing on applied machine learning systems at Nordic Polytechnic.',
        wordCount: 12,
        targetWordLimit: 1000,
        isDemo: true,
      },
      {
        userId,
        applicationId: cascadia._id,
        title: 'Cascadia Pacific SOP (Sample)',
        version: 'v3.0',
        status: 'Submitted',
        content: 'Sample finalized and submitted statement for Cascadia Pacific MS Computer Science.',
        wordCount: 11,
        targetWordLimit: 900,
        isDemo: true,
      },
      {
        userId,
        applicationId: westbrook._id,
        title: 'Westbrook College SOP (Sample)',
        version: 'v2.1',
        status: 'Submitted',
        content: 'Sample submitted statement for Westbrook College London MSc Machine Learning.',
        wordCount: 10,
        targetWordLimit: 750,
        isDemo: true,
      },
    ],
    opts
  );

  const createdRecommenders = await Recommender.insertMany(
    [
      {
        userId,
        name: 'Prof. Elena Vance (Sample)',
        title: 'Associate Professor of Computer Science',
        organization: 'Horizon Institute of Engineering',
        email: 'elena.vance@sample-university.invalid',
        relationship: 'Undergraduate Thesis Advisor',
        isDemo: true,
      },
      {
        userId,
        name: 'Marcus Lin (Sample)',
        title: 'Principal Systems Architect',
        organization: 'Nimbus Cloud Labs',
        email: 'marcus.lin@sample-company.invalid',
        relationship: 'Internship Manager',
        isDemo: true,
      },
    ],
    opts
  );

  const [profVance, marcusLin] = createdRecommenders;

  const createdLors = await RecommendationRequest.insertMany(
    [
      {
        userId,
        applicationId: aurelia._id,
        recommenderId: profVance._id,
        status: 'Submitted',
        dueDate: utcDaysFromNow(4),
        requestedAt: utcDaysFromNow(-12),
        submittedAt: utcDaysFromNow(-2),
        reminderCount: 1,
        notes: 'Sample LOR: uploaded to Aurelia portal.',
        isDemo: true,
      },
      {
        userId,
        applicationId: nordic._id,
        recommenderId: profVance._id,
        status: 'Requested',
        dueDate: utcDaysFromNow(12),
        requestedAt: utcDaysFromNow(-6),
        reminderCount: 0,
        notes: 'Sample LOR: awaiting portal link confirmation.',
        isDemo: true,
      },
      {
        userId,
        applicationId: cascadia._id,
        recommenderId: marcusLin._id,
        status: 'Submitted',
        dueDate: utcDaysFromNow(20),
        requestedAt: utcDaysFromNow(-18),
        submittedAt: now,
        reminderCount: 0,
        isDemo: true,
      },
      {
        userId,
        applicationId: westbrook._id,
        recommenderId: marcusLin._id,
        status: 'Submitted',
        dueDate: utcDaysFromNow(-20),
        requestedAt: utcDaysFromNow(-35),
        submittedAt: utcDaysFromNow(-22),
        reminderCount: 0,
        isDemo: true,
      },
    ],
    opts
  );

  return {
    applications: createdApps.length,
    documents: createdDocs.length,
    sopDrafts: createdSops.length,
    recommenders: createdRecommenders.length,
    recommendationRequests: createdLors.length,
  };
}

async function executeClear(userId, session = null) {
  const opts = session ? { session } : {};
  const scope = { userId, isDemo: true };

  // Delete child records first, strictly scoped to isDemo: true and userId
  const [lorsRes, sopsRes, docsRes, recRes, appsRes] = await Promise.all([
    RecommendationRequest.deleteMany(scope, opts),
    SopDraft.deleteMany(scope, opts),
    DocumentItem.deleteMany(scope, opts),
    Recommender.deleteMany(scope, opts),
    Application.deleteMany(scope, opts),
  ]);

  return {
    applications: appsRes.deletedCount || 0,
    documents: docsRes.deletedCount || 0,
    sopDrafts: sopsRes.deletedCount || 0,
    recommenders: recRes.deletedCount || 0,
    recommendationRequests: lorsRes.deletedCount || 0,
  };
}

export async function seedDemoData(userId) {
  const existing = await getDemoCounts(userId);
  if (existing.total > 0) {
    return {
      seeded: false,
      alreadyExists: true,
      message: 'Sample workspace data is already loaded for your account.',
      counts: {
        applications: existing.applications,
        documents: existing.documents,
        sopDrafts: existing.sopDrafts,
        recommenders: existing.recommenders,
        recommendationRequests: existing.recommendationRequests,
      },
    };
  }

  const session = await mongoose.startSession();
  try {
    let created;
    await session.withTransaction(async () => {
      created = await executeSeed(userId, session);
    });
    return {
      seeded: true,
      alreadyExists: false,
      transactionMode: 'transactional',
      created,
    };
  } catch (err) {
    if (!isTransactionUnsupportedError(err)) {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  // Fallback for standalone MongoDB topologies without replica sets.
  const created = await executeSeed(userId, null);
  return {
    seeded: true,
    alreadyExists: false,
    transactionMode: 'fallback_sequential',
    created,
  };
}

export async function clearDemoData(userId) {
  const existing = await getDemoCounts(userId);
  if (existing.total === 0) {
    return {
      cleared: false,
      alreadyEmpty: true,
      deleted: {
        applications: 0,
        documents: 0,
        sopDrafts: 0,
        recommenders: 0,
        recommendationRequests: 0,
      },
    };
  }

  const session = await mongoose.startSession();
  try {
    let deleted;
    await session.withTransaction(async () => {
      deleted = await executeClear(userId, session);
    });
    return {
      cleared: true,
      alreadyEmpty: false,
      transactionMode: 'transactional',
      deleted,
    };
  } catch (err) {
    if (!isTransactionUnsupportedError(err)) {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  // Fallback for standalone MongoDB topologies without replica sets.
  const deleted = await executeClear(userId, null);
  return {
    cleared: true,
    alreadyEmpty: false,
    transactionMode: 'fallback_sequential',
    deleted,
  };
}
