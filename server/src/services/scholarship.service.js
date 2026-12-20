
import Scholarship from '../models/Scholarship.js';
import { findOwnedResource } from '../utils/ownership.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createScholarship(userId, input) {
  const scholarship = await Scholarship.create({
    ...input,
    userId,
    isDemo: false,
  });

  return scholarship;
}

export async function listScholarships(userId, query) {
  const filter = { userId };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.scholarshipType) {
    filter.scholarshipType = query.scholarshipType;
  }

  if (query.country) {
    filter.country = new RegExp(`^${escapeRegex(query.country)}$`, 'i');
  }

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true';
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');

    filter.$or = [
      { name: pattern },
      { provider: pattern },
      { country: pattern },
      { notes: pattern },
      { description: pattern },
    ];
  }

  const scholarships = await Scholarship.find(filter).sort({
    deadline: 1,
    createdAt: -1,
  });

  return scholarships;
}

export async function getScholarshipById(userId, scholarshipId) {
  return findOwnedResource(
    Scholarship,
    scholarshipId,
    userId,
    'Scholarship'
  );
}

export async function updateScholarship(userId, scholarshipId, updates) {
  const scholarship = await findOwnedResource(
    Scholarship,
    scholarshipId,
    userId,
    'Scholarship'
  );

  Object.assign(scholarship, updates);
  await scholarship.save();

  return scholarship;
}

export async function deleteScholarship(userId, scholarshipId) {
  const scholarship = await findOwnedResource(
    Scholarship,
    scholarshipId,
    userId,
    'Scholarship'
  );

  await Scholarship.deleteOne({
    _id: scholarship._id,
    userId,
  });

  return {
    deletedScholarshipId: scholarship._id.toString(),
  };
}
