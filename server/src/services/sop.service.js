import mongoose from 'mongoose';
import Application from '../models/Application.js';
import SopDraft from '../models/SopDraft.js';
import { findOwnedResource } from '../utils/ownership.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function assertOwnedApplicationIfProvided(userId, applicationId) {
  if (applicationId !== undefined && applicationId !== null) {
    await findOwnedResource(Application, applicationId, userId, 'Application');
  }
}

export async function createSopDraft(userId, input) {
  await assertOwnedApplicationIfProvided(userId, input.applicationId);

  const sop = await SopDraft.create({
    ...input,
    applicationId: input.applicationId ?? null,
    userId,
    isDemo: false,
  });

  return sop.populate('applicationId', 'universityName programName');
}

export async function listSopDrafts(userId, query) {
  const filter = { userId };

  if (query.applicationId) {
    await findOwnedResource(Application, query.applicationId, userId, 'Application');
    filter.applicationId = query.applicationId;
  } else if (query.scope === 'master') {
    filter.applicationId = null;
  } else if (query.scope === 'application') {
    filter.applicationId = mongoose.trusted({ $ne: null });
  }

  if (query.status) filter.status = query.status;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: pattern }, { feedbackNotes: pattern }];
  }

  return SopDraft.find(filter)
    .populate('applicationId', 'universityName programName')
    .sort({ applicationId: 1, updatedAt: -1 });
}

export async function getSopDraftById(userId, sopId) {
  const sop = await findOwnedResource(SopDraft, sopId, userId, 'SOP draft');
  return sop.populate('applicationId', 'universityName programName');
}

export async function updateSopDraft(userId, sopId, updates) {
  const sop = await findOwnedResource(SopDraft, sopId, userId, 'SOP draft');

  if (updates.applicationId !== undefined) {
    await assertOwnedApplicationIfProvided(userId, updates.applicationId);
  }

  Object.assign(sop, updates);
  await sop.save();

  return sop.populate('applicationId', 'universityName programName');
}

export async function deleteSopDraft(userId, sopId) {
  const sop = await findOwnedResource(SopDraft, sopId, userId, 'SOP draft');
  await SopDraft.deleteOne({ _id: sop._id, userId });
  return { deletedSopId: sop._id.toString() };
}
