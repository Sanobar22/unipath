import mongoose from 'mongoose';
import Application from '../models/Application.js';
import DocumentItem from '../models/DocumentItem.js';
import { findOwnedResource } from '../utils/ownership.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const DEFAULT_GLOBAL_DOCUMENTS = [
  {
    title: 'Passport',
    category: 'Identity',
    status: 'Not Started',
    isRequired: true,
    notes: 'Ensure validity extends at least 6 months beyond program start.',
  },
  {
    title: 'Official Academic Transcripts',
    category: 'Academic',
    status: 'Not Started',
    isRequired: true,
    notes: 'Consolidated semester-wise transcripts from all attended institutions.',
  },
  {
    title: 'Resume / Curriculum Vitae',
    category: 'Academic',
    status: 'Not Started',
    isRequired: true,
    notes: 'Tailored academic/professional CV (1–2 pages).',
  },
  {
    title: 'English Proficiency Score (IELTS / TOEFL)',
    category: 'Test Score',
    status: 'Not Started',
    isRequired: true,
    notes: 'Required unless eligible for an official medium-of-instruction waiver.',
  },
  {
    title: 'Standardized Test Score (GRE / GMAT)',
    category: 'Test Score',
    status: 'Not Started',
    isRequired: false,
    notes: 'Optional for programs that waive or do not require standardized test scores.',
  },
];

async function assertOwnedApplicationIfProvided(userId, applicationId) {
  if (applicationId !== undefined && applicationId !== null) {
    await findOwnedResource(Application, applicationId, userId, 'Application');
  }
}

export async function createDocument(userId, input) {
  await assertOwnedApplicationIfProvided(userId, input.applicationId);

  const doc = await DocumentItem.create({
    ...input,
    applicationId: input.applicationId ?? null,
    userId,
    isDemo: false,
  });

  return doc.populate('applicationId', 'universityName programName');
}

export async function listDocuments(userId, query) {
  const filter = { userId };

  if (query.applicationId) {
    await findOwnedResource(Application, query.applicationId, userId, 'Application');
    filter.applicationId = query.applicationId;
  } else if (query.scope === 'global') {
    filter.applicationId = null;
  } else if (query.scope === 'application') {
    filter.applicationId = mongoose.trusted({ $ne: null });
  }

  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.isRequired !== undefined) {
    filter.isRequired = query.isRequired === 'true';
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: pattern }, { notes: pattern }];
  }

  const documents = await DocumentItem.find(filter)
    .populate('applicationId', 'universityName programName')
    .sort({ applicationId: 1, isRequired: -1, createdAt: -1 });

  return documents;
}

export async function getDocumentById(userId, documentId) {
  const doc = await findOwnedResource(DocumentItem, documentId, userId, 'Document');
  return doc.populate('applicationId', 'universityName programName');
}

export async function updateDocument(userId, documentId, updates) {
  const doc = await findOwnedResource(DocumentItem, documentId, userId, 'Document');

  if (updates.applicationId !== undefined) {
    await assertOwnedApplicationIfProvided(userId, updates.applicationId);
  }

  Object.assign(doc, updates);
  await doc.save();

  return doc.populate('applicationId', 'universityName programName');
}

export async function deleteDocument(userId, documentId) {
  const doc = await findOwnedResource(DocumentItem, documentId, userId, 'Document');
  await DocumentItem.deleteOne({ _id: doc._id, userId });
  return { deletedDocumentId: doc._id.toString() };
}

export async function seedDefaultGlobalDocuments(userId) {
  const existing = await DocumentItem.find({ userId, applicationId: null })
    .select('title')
    .lean();
  const existingTitles = new Set(existing.map((d) => d.title.toLowerCase()));

  const toCreate = DEFAULT_GLOBAL_DOCUMENTS.filter(
    (item) => !existingTitles.has(item.title.toLowerCase())
  ).map((item) => ({
    ...item,
    userId,
    applicationId: null,
    isDemo: false,
  }));

  const created = toCreate.length > 0 ? await DocumentItem.insertMany(toCreate) : [];

  return {
    createdCount: created.length,
    skippedCount: DEFAULT_GLOBAL_DOCUMENTS.length - created.length,
    documents: created,
  };
}
