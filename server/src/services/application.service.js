import mongoose from 'mongoose';
import Application from '../models/Application.js';
import DocumentItem from '../models/DocumentItem.js';
import SopDraft from '../models/SopDraft.js';
import RecommendationRequest from '../models/RecommendationRequest.js';
import { AppError } from '../utils/AppError.js';
import { findOwnedResource } from '../utils/ownership.js';
import { computeApplicationReadiness } from '../utils/readiness.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isTransactionUnsupportedError(err) {
  let current = err;
  while (current) {
    const msg = current.message || '';
    if (
      current.code === 20 ||
      current.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
      msg.includes('Sessions are not supported')
    ) {
      return true;
    }
    current = current.originalError;
  }
  return false;
}

async function buildReadinessMap(userId, applicationIds) {
  if (applicationIds.length === 0) return new Map();

  const [globalDocs, appDocs, appSops, appLors] = await Promise.all([
    DocumentItem.find({ userId, applicationId: null }).select('status isRequired').lean(),
    DocumentItem.find({ userId, applicationId: mongoose.trusted({ $in: applicationIds }) })
      .select('applicationId status isRequired')
      .lean(),
    SopDraft.find({ userId, applicationId: mongoose.trusted({ $in: applicationIds }) })
      .select('applicationId status')
      .lean(),
    RecommendationRequest.find({ userId, applicationId: mongoose.trusted({ $in: applicationIds }) })
      .select('applicationId status')
      .lean(),
  ]);

  const globalRequired = globalDocs.filter((d) => d.isRequired !== false);
  const globalOptional = globalDocs.filter((d) => d.isRequired === false);

  const docsByApp = new Map();
  for (const d of appDocs) {
    const key = d.applicationId.toString();
    if (!docsByApp.has(key)) docsByApp.set(key, []);
    docsByApp.get(key).push(d);
  }

  const sopsByApp = new Map();
  for (const s of appSops) {
    const key = s.applicationId.toString();
    if (!sopsByApp.has(key)) sopsByApp.set(key, []);
    sopsByApp.get(key).push(s);
  }

  const lorsByApp = new Map();
  for (const r of appLors) {
    const key = r.applicationId.toString();
    if (!lorsByApp.has(key)) lorsByApp.set(key, []);
    lorsByApp.get(key).push(r);
  }

  const result = new Map();
  for (const appId of applicationIds) {
    const key = appId.toString();
    const specificDocs = docsByApp.get(key) || [];
    const requiredDocs = [...globalRequired, ...specificDocs.filter((d) => d.isRequired !== false)];
    const optionalDocs = [...globalOptional, ...specificDocs.filter((d) => d.isRequired === false)];

    result.set(
      key,
      computeApplicationReadiness({
        requiredDocs,
        optionalDocs,
        sopDrafts: sopsByApp.get(key) || [],
        recommendationRequests: lorsByApp.get(key) || [],
      })
    );
  }

  return result;
}

export async function createApplication(userId, input) {
  const { statusNote, ...fields } = input;
  const initialStatus = fields.status || 'Shortlisted';

  const application = await Application.create({
    ...fields,
    userId,
    isDemo: false,
    status: initialStatus,
    statusHistory: [
      {
        status: initialStatus,
        changedAt: new Date(),
        note: statusNote || 'Initial entry',
      },
    ],
  });

  return application;
}

const SORT_MAP = {
  deadline: { applicationDeadline: 1, createdAt: -1 },
  '-deadline': { applicationDeadline: -1, createdAt: -1 },
  createdAt: { createdAt: 1 },
  '-createdAt': { createdAt: -1 },
  qsRanking: { qsRanking: 1, applicationDeadline: 1 },
  universityName: { universityName: 1 },
};

export async function listApplications(userId, query) {
  const filter = { userId };

  if (query.archived === 'false') {
    filter.isArchived = false;
  } else if (query.archived === 'true') {
    filter.isArchived = true;
  }

  if (query.status) filter.status = query.status;
  if (query.tier) filter.tier = query.tier;
  if (query.intake) filter.intake = query.intake;
  if (query.country) {
    filter.country = new RegExp(`^${escapeRegex(query.country)}$`, 'i');
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ universityName: pattern }, { programName: pattern }, { country: pattern }];
  }

  const sortOrder = SORT_MAP[query.sort] || SORT_MAP.deadline;
  const applications = await Application.find(filter).sort(sortOrder);
  const readinessMap = await buildReadinessMap(
    userId,
    applications.map((a) => a._id)
  );

  return applications.map((app) => ({
    ...app.toJSON(),
    readiness: readinessMap.get(app._id.toString()),
  }));
}

export async function getApplicationDetail(userId, applicationId) {
  const application = await findOwnedResource(Application, applicationId, userId, 'Application');

  const [universityDocs, globalDocs, sopDrafts, recommendationRequests] = await Promise.all([
    DocumentItem.find({ userId, applicationId: application._id }).sort({ createdAt: -1 }),
    DocumentItem.find({ userId, applicationId: null }).sort({ createdAt: -1 }),
    SopDraft.find({ userId, applicationId: application._id }).sort({ updatedAt: -1 }),
    RecommendationRequest.find({ userId, applicationId: application._id })
      .populate('recommenderId', 'name title organization email relationship')
      .sort({ createdAt: -1 }),
  ]);

  const allDocs = [...globalDocs, ...universityDocs];
  const readiness = computeApplicationReadiness({
    requiredDocs: allDocs.filter((d) => d.isRequired !== false),
    optionalDocs: allDocs.filter((d) => d.isRequired === false),
    sopDrafts,
    recommendationRequests,
  });

  return {
    application,
    readiness,
    documents: {
      universitySpecific: universityDocs,
      global: globalDocs,
    },
    sopDrafts,
    recommendationRequests,
  };
}

export async function updateApplication(userId, applicationId, updates) {
  const application = await findOwnedResource(Application, applicationId, userId, 'Application');
  const { statusNote, status: nextStatus, ...rest } = updates;

  const effectiveEarly =
    rest.earlyDeadline !== undefined ? rest.earlyDeadline : application.earlyDeadline;
  const effectiveMain =
    rest.applicationDeadline !== undefined
      ? rest.applicationDeadline
      : application.applicationDeadline;

  if (effectiveEarly && effectiveMain && effectiveEarly > effectiveMain) {
    throw new AppError(400, 'Early deadline cannot be after the main application deadline');
  }

  Object.assign(application, rest);

  if (nextStatus && nextStatus !== application.status) {
    application.status = nextStatus;
    application.statusHistory = application.statusHistory || [];
    application.statusHistory.push({
      status: nextStatus,
      changedAt: new Date(),
      ...(statusNote ? { note: statusNote } : {}),
    });
  }

  await application.save();
  return application;
}

export async function transitionApplicationStatus(userId, applicationId, { status, note }) {
  const application = await findOwnedResource(Application, applicationId, userId, 'Application');

  if (application.status === status) {
    return { application, changed: false };
  }

  application.status = status;
  application.statusHistory = application.statusHistory || [];
  application.statusHistory.push({
    status,
    changedAt: new Date(),
    ...(note ? { note } : {}),
  });

  await application.save();
  return { application, changed: true };
}

export async function setApplicationArchived(userId, applicationId, isArchived) {
  const application = await findOwnedResource(Application, applicationId, userId, 'Application');
  application.isArchived = isArchived;
  await application.save();
  return application;
}

export async function compareApplications(userId, ids) {
  const apps = await Application.find({
    _id: mongoose.trusted({ $in: ids }),
    userId,
  });

  if (apps.length !== ids.length) {
    throw new AppError(404, 'One or more applications were not found');
  }

  const byId = new Map(apps.map((app) => [app._id.toString(), app]));
  const orderedApps = ids.map((id) => byId.get(id));
  const readinessMap = await buildReadinessMap(
    userId,
    orderedApps.map((a) => a._id)
  );

  const items = orderedApps.map((app) => {
    const json = app.toJSON();
    return {
      id: json._id,
      universityName: json.universityName,
      programName: json.programName,
      country: json.country,
      city: json.city || null,
      degreeLevel: json.degreeLevel,
      intake: json.intake,
      tier: json.tier,
      status: json.status,
      earlyDeadline: json.earlyDeadline || null,
      applicationDeadline: json.applicationDeadline,
      decisionDate: json.decisionDate || null,
      currency: json.currency,
      applicationFee: {
        amount: json.applicationFee ?? 0,
        currency: json.currency,
      },
      tuitionPerYear:
        json.tuitionPerYear !== undefined && json.tuitionPerYear !== null
          ? { amount: json.tuitionPerYear, currency: json.currency }
          : null,
      qsRanking: json.qsRanking ?? null,
      programDurationMonths: json.programDurationMonths ?? null,
      scholarshipAvailable: json.scholarshipAvailable,
      readiness: readinessMap.get(app._id.toString()),
    };
  });

  const currenciesPresent = [...new Set(items.map((item) => item.currency))];

  return {
    items,
    currenciesPresent,
    hasMixedCurrencies: currenciesPresent.length > 1,
  };
}

async function executeScopedDeletes(userId, applicationId, session = null) {
  const opts = session ? { session } : {};
  const scope = { userId, applicationId };

  // Only delete university-specific child records; global docs (applicationId: null)
  // and Recommender contacts are intentionally preserved.
  const docsRes = await DocumentItem.deleteMany(scope, opts);
  const sopsRes = await SopDraft.deleteMany(scope, opts);
  const lorsRes = await RecommendationRequest.deleteMany(scope, opts);
  const appRes = await Application.deleteOne({ _id: applicationId, userId }, opts);

  return {
    deletedApplicationId: applicationId.toString(),
    deletedCount: appRes.deletedCount || 0,
    deletedLinked: {
      documents: docsRes.deletedCount || 0,
      sopDrafts: sopsRes.deletedCount || 0,
      recommendationRequests: lorsRes.deletedCount || 0,
    },
  };
}

export async function deleteApplicationSafely(userId, applicationId) {
  const application = await findOwnedResource(Application, applicationId, userId, 'Application');

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await executeScopedDeletes(userId, application._id, session);
    });
    return { ...result, transactionMode: 'transactional' };
  } catch (err) {
    if (!isTransactionUnsupportedError(err)) {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  // Explicit fallback for standalone MongoDB topologies without replica sets.
  const fallbackResult = await executeScopedDeletes(userId, application._id, null);
  return { ...fallbackResult, transactionMode: 'fallback_sequential' };
}
