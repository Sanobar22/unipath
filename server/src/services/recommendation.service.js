import Application from '../models/Application.js';
import Recommender from '../models/Recommender.js';
import RecommendationRequest from '../models/RecommendationRequest.js';
import { AppError } from '../utils/AppError.js';
import { findOwnedResource } from '../utils/ownership.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createRecommender(userId, input) {
  return Recommender.create({
    ...input,
    userId,
    isDemo: false,
  });
}

export async function listRecommenders(userId, query) {
  const filter = { userId };
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { organization: pattern }, { email: pattern }];
  }

  const [recommenders, counts] = await Promise.all([
    Recommender.find(filter).sort({ name: 1, createdAt: -1 }),
    RecommendationRequest.aggregate([
      { $match: { userId } },
      { $group: { _id: '$recommenderId', requestCount: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [c._id.toString(), c.requestCount]));

  return recommenders.map((rec) => ({
    ...rec.toJSON(),
    requestCount: countMap.get(rec._id.toString()) || 0,
  }));
}

export async function getRecommenderById(userId, recommenderId) {
  const recommender = await findOwnedResource(Recommender, recommenderId, userId, 'Recommender');
  const requests = await RecommendationRequest.find({
    userId,
    recommenderId: recommender._id,
  })
    .populate('applicationId', 'universityName programName applicationDeadline status')
    .sort({ createdAt: -1 });

  return { recommender, requests };
}

export async function updateRecommender(userId, recommenderId, updates) {
  const recommender = await findOwnedResource(Recommender, recommenderId, userId, 'Recommender');
  Object.assign(recommender, updates);
  await recommender.save();
  return recommender;
}

export async function deleteRecommender(userId, recommenderId, { cascade = false } = {}) {
  const recommender = await findOwnedResource(Recommender, recommenderId, userId, 'Recommender');
  const linkedCount = await RecommendationRequest.countDocuments({
    userId,
    recommenderId: recommender._id,
  });

  if (linkedCount > 0 && !cascade) {
    throw new AppError(
      409,
      'Recommender is assigned to active applications. Remove linked requests first or pass cascade=true.'
    );
  }

  let deletedRequests = 0;
  if (linkedCount > 0 && cascade) {
    const res = await RecommendationRequest.deleteMany({
      userId,
      recommenderId: recommender._id,
    });
    deletedRequests = res.deletedCount || 0;
  }

  await Recommender.deleteOne({ _id: recommender._id, userId });
  return {
    deletedRecommenderId: recommender._id.toString(),
    deletedLinkedRequests: deletedRequests,
  };
}

export async function createRecommendationRequest(userId, input) {
  await Promise.all([
    findOwnedResource(Application, input.applicationId, userId, 'Application'),
    findOwnedResource(Recommender, input.recommenderId, userId, 'Recommender'),
  ]);

  const status = input.status || 'Not Requested';
  const now = new Date();
  const timestamps = {};

  if (status === 'Requested') {
    timestamps.requestedAt = now;
  } else if (status === 'Reminded') {
    timestamps.requestedAt = now;
    timestamps.reminderCount = 1;
  } else if (status === 'Submitted') {
    timestamps.requestedAt = now;
    timestamps.submittedAt = now;
  }

  try {
    const created = await RecommendationRequest.create({
      userId,
      applicationId: input.applicationId,
      recommenderId: input.recommenderId,
      status,
      dueDate: input.dueDate ?? undefined,
      notes: input.notes,
      ...timestamps,
      isDemo: false,
    });

    return created.populate([
      { path: 'applicationId', select: 'universityName programName applicationDeadline' },
      { path: 'recommenderId', select: 'name title organization email relationship' },
    ]);
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'This recommender is already assigned to the selected application');
    }
    throw err;
  }
}

export async function listRecommendationRequests(userId, query) {
  const filter = { userId };

  if (query.applicationId) {
    await findOwnedResource(Application, query.applicationId, userId, 'Application');
    filter.applicationId = query.applicationId;
  }
  if (query.recommenderId) {
    await findOwnedResource(Recommender, query.recommenderId, userId, 'Recommender');
    filter.recommenderId = query.recommenderId;
  }
  if (query.status) {
    filter.status = query.status;
  }

  return RecommendationRequest.find(filter)
    .populate('applicationId', 'universityName programName applicationDeadline status')
    .populate('recommenderId', 'name title organization email relationship')
    .sort({ dueDate: 1, createdAt: -1 });
}

export async function getRecommendationRequestById(userId, id) {
  const reqDoc = await findOwnedResource(
    RecommendationRequest,
    id,
    userId,
    'Recommendation request'
  );
  return reqDoc.populate([
    { path: 'applicationId', select: 'universityName programName applicationDeadline status' },
    { path: 'recommenderId', select: 'name title organization email relationship' },
  ]);
}

export async function updateRecommendationRequest(userId, id, updates) {
  const doc = await findOwnedResource(
    RecommendationRequest,
    id,
    userId,
    'Recommendation request'
  );

  const { logReminder, status: requestedStatus, ...otherFields } = updates;
  const previousStatus = doc.status;
  const now = new Date();

  let nextStatus = requestedStatus ?? previousStatus;

  if (logReminder) {
    if (nextStatus === 'Submitted' || nextStatus === 'Waived') {
      throw new AppError(400, `Cannot log a reminder when status is ${nextStatus}`);
    }
    nextStatus = 'Reminded';
    doc.requestedAt = doc.requestedAt || now;
    doc.submittedAt = null;
    doc.reminderCount = (doc.reminderCount || 0) + 1;
  } else if (requestedStatus && requestedStatus !== previousStatus) {
    if (requestedStatus === 'Not Requested') {
      doc.requestedAt = null;
      doc.submittedAt = null;
    } else if (requestedStatus === 'Requested') {
      doc.requestedAt = doc.requestedAt || now;
      doc.submittedAt = null;
    } else if (requestedStatus === 'Reminded') {
      doc.requestedAt = doc.requestedAt || now;
      doc.submittedAt = null;
      doc.reminderCount = (doc.reminderCount || 0) + 1;
    } else if (requestedStatus === 'Submitted') {
      doc.requestedAt = doc.requestedAt || now;
      doc.submittedAt = doc.submittedAt || now;
    } else if (requestedStatus === 'Waived') {
      doc.submittedAt = null;
    }
  }

  doc.status = nextStatus;
  Object.assign(doc, otherFields);
  await doc.save();

  const populated = await doc.populate([
    { path: 'applicationId', select: 'universityName programName applicationDeadline status' },
    { path: 'recommenderId', select: 'name title organization email relationship' },
  ]);

  return {
    recommendationRequest: populated,
    ...(logReminder || (requestedStatus === 'Reminded' && previousStatus !== 'Reminded')
      ? { reminderNote: 'Manual reminder logged in tracker (no email was sent automatically).' }
      : {}),
  };
}

export async function logManualReminder(userId, id) {
  return updateRecommendationRequest(userId, id, { logReminder: true });
}

export async function deleteRecommendationRequest(userId, id) {
  const doc = await findOwnedResource(
    RecommendationRequest,
    id,
    userId,
    'Recommendation request'
  );
  await RecommendationRequest.deleteOne({ _id: doc._id, userId });
  return { deletedRecommendationRequestId: doc._id.toString() };
}
