import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createApplicationSchema,
  listApplicationsQuerySchema,
  updateApplicationSchema,
} from '../src/validators/application.validator.js';
import { registerSchema } from '../src/validators/auth.validator.js';
import {
  createDocumentSchema,
  updateDocumentSchema,
} from '../src/validators/document.validator.js';
import {
  createRecommendationRequestSchema,
  createRecommenderSchema,
  updateRecommendationRequestSchema,
  updateRecommenderSchema,
} from '../src/validators/recommendation.validator.js';
import {
  createScholarshipSchema,
  updateScholarshipSchema,
} from '../src/validators/scholarship.validator.js';
import { createSopSchema, updateSopSchema } from '../src/validators/sop.validator.js';

const temporaryDirectories = [];

after(() => {
  for (const directory of temporaryDirectories) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('Zod 4 compatibility', () => {
  it('preserves application coercion, query defaults, and optional date transformations', () => {
    const application = createApplicationSchema.parse({
      universityName: 'Technical University',
      programName: 'MSc Informatics',
      country: 'Germany',
      applicationDeadline: '2027-12-15',
      earlyDeadline: '',
      applicationFee: '125',
      tuitionPerYear: '9000',
    });

    assert.ok(application.applicationDeadline instanceof Date);
    assert.equal(application.earlyDeadline, undefined);
    assert.equal(application.applicationFee, 125);
    assert.equal(application.tuitionPerYear, 9000);
    assert.deepEqual(listApplicationsQuerySchema.parse({}), {
      archived: 'false',
      sort: 'deadline',
    });
    assert.equal(updateApplicationSchema.safeParse({}).success, false);
  });

  it('preserves auth normalization and bounded-array validation', () => {
    const registration = registerSchema.parse({
      name: 'Student Name',
      email: '  STUDENT@EXAMPLE.COM ',
      password: 'StrongPassword123',
      preferredCountries: ['Germany'],
    });

    assert.equal(registration.email, 'student@example.com');

    const oversized = registerSchema.safeParse({
      name: 'Student Name',
      email: 'student@example.com',
      password: 'StrongPassword123',
      preferredCountries: Array.from({ length: 16 }, () => ''),
    });
    assert.equal(oversized.success, false);
    assert.ok(
      oversized.error.issues.some(
        (issue) => issue.path.length === 1 && issue.path[0] === 'preferredCountries'
      )
    );
  });

  it('preserves document and recommendation empty-value handling without adding omitted keys', () => {
    const document = createDocumentSchema.parse({
      title: 'Academic Transcript',
      applicationId: '',
      fileUrl: '',
      dueDate: '',
    });
    assert.equal(document.applicationId, null);
    assert.equal(document.fileUrl, '');
    assert.equal(document.dueDate, null);
    assert.equal(updateDocumentSchema.safeParse({}).success, false);

    const documentPatch = updateDocumentSchema.parse({ notes: 'Updated notes' });
    assert.equal(Object.hasOwn(documentPatch, 'applicationId'), false);
    assert.equal(Object.hasOwn(documentPatch, 'fileUrl'), false);
    assert.equal(Object.hasOwn(documentPatch, 'dueDate'), false);

    const recommender = createRecommenderSchema.parse({ name: 'Professor Example', email: '' });
    assert.equal(recommender.email, undefined);
    const recommendationRequest = createRecommendationRequestSchema.parse({
      applicationId: '0123456789abcdef01234567',
      recommenderId: '0123456789abcdef01234568',
      dueDate: '',
    });
    assert.equal(recommendationRequest.dueDate, null);
    assert.equal(updateRecommenderSchema.safeParse({}).success, false);
    assert.equal(updateRecommendationRequestSchema.safeParse({}).success, false);

    const recommenderPatch = updateRecommenderSchema.parse({ organization: 'University' });
    assert.equal(Object.hasOwn(recommenderPatch, 'email'), false);
  });

  it('preserves scholarship amount coercion, empty-value transforms, and array bounds', () => {
    const scholarship = createScholarshipSchema.parse({
      name: 'Graduate Award',
      provider: 'Example Foundation',
      country: 'Canada',
      fundingAmount: '2500',
      deadline: '',
      officialUrl: '',
    });
    assert.equal(scholarship.fundingAmount, 2500);
    assert.equal(scholarship.deadline, null);
    assert.equal(scholarship.officialUrl, '');
    assert.equal(updateScholarshipSchema.safeParse({}).success, false);

    const boundedArrays = createScholarshipSchema.parse({
      name: 'Graduate Award',
      provider: 'Example Foundation',
      country: 'Canada',
      degreeLevels: Array.from({ length: 10 }, (_, index) => `Level ${index}`),
      eligibility: Array.from({ length: 30 }, (_, index) => `Requirement ${index}`),
      requiredDocuments: Array.from({ length: 30 }, (_, index) => `Document ${index}`),
    });
    assert.equal(boundedArrays.degreeLevels.length, 10);
    assert.equal(boundedArrays.eligibility.length, 30);
    assert.equal(boundedArrays.requiredDocuments.length, 30);

    const oversized = createScholarshipSchema.safeParse({
      name: 'Graduate Award',
      provider: 'Example Foundation',
      country: 'Canada',
      degreeLevels: Array.from({ length: 11 }, () => ''),
    });
    assert.equal(oversized.success, false);
    assert.ok(
      oversized.error.issues.some(
        (issue) => issue.path.length === 1 && issue.path[0] === 'degreeLevels'
      )
    );

    for (const field of ['eligibility', 'requiredDocuments']) {
      const invalidItem = createScholarshipSchema.safeParse({
        name: 'Graduate Award',
        provider: 'Example Foundation',
        country: 'Canada',
        [field]: [''],
      });
      assert.equal(invalidItem.success, false);
      assert.ok(invalidItem.error.issues.some((issue) => issue.path[0] === field));
    }

    const emptyValues = createScholarshipSchema.parse({
      name: 'Graduate Award',
      provider: 'Example Foundation',
      country: 'Canada',
      fundingAmount: null,
      deadline: null,
      officialUrl: null,
    });
    assert.equal(emptyValues.fundingAmount, undefined);
    assert.equal(emptyValues.deadline, null);
    assert.equal(emptyValues.officialUrl, '');

    const omittedValues = createScholarshipSchema.parse({
      name: 'Graduate Award',
      provider: 'Example Foundation',
      country: 'Canada',
    });
    assert.equal(Object.hasOwn(omittedValues, 'fundingAmount'), false);
    assert.equal(Object.hasOwn(omittedValues, 'deadline'), false);
    assert.equal(Object.hasOwn(omittedValues, 'officialUrl'), false);
  });

  it('preserves SOP coercion, empty-value transforms, and omitted optional keys', () => {
    const sop = createSopSchema.parse({
      title: 'Master Statement',
      applicationId: '',
      targetWordLimit: '800',
      externalDocUrl: '',
    });
    assert.equal(sop.applicationId, null);
    assert.equal(sop.targetWordLimit, 800);
    assert.equal(sop.externalDocUrl, '');
    assert.equal(updateSopSchema.safeParse({}).success, false);

    const sopPatch = updateSopSchema.parse({ title: 'Updated Statement' });
    assert.equal(Object.hasOwn(sopPatch, 'applicationId'), false);
    assert.equal(Object.hasOwn(sopPatch, 'externalDocUrl'), false);
  });

  it('formats environment validation errors without loading the project environment file', () => {
    const directory = mkdtempSync(join(tmpdir(), 'unipath-zod-env-'));
    temporaryDirectories.push(directory);

    const envModule = new URL('../src/config/env.js', import.meta.url).href;
    const defaults = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `const { default: env } = await import(${JSON.stringify(envModule)}); console.log(JSON.stringify({ NODE_ENV: env.NODE_ENV, PORT: env.PORT, CLIENT_URL: env.CLIENT_URL }));`,
      ],
      {
        cwd: directory,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          TEMP: directory,
          TMP: directory,
          NODE_ENV: 'test',
        },
        encoding: 'utf8',
      }
    );
    assert.equal(defaults.status, 0);
    assert.deepEqual(JSON.parse(defaults.stdout), {
      NODE_ENV: 'test',
      PORT: 5000,
      CLIENT_URL: 'http://localhost:5173',
    });

    const result = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', `await import(${JSON.stringify(envModule)})`],
      {
        cwd: directory,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          TEMP: directory,
          TMP: directory,
          NODE_ENV: 'development',
          PORT: 'not-a-port',
        },
        encoding: 'utf8',
      }
    );

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid environment configuration:/);
    assert.match(result.stderr, /PORT/);
    assert.doesNotMatch(result.stderr, /JWT_SECRET|MONGODB_URI/);
  });
});
