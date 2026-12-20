import Application, { APPLICATION_STATUSES } from '../models/Application.js';
import DocumentItem from '../models/DocumentItem.js';
import SopDraft from '../models/SopDraft.js';
import Recommender from '../models/Recommender.js';
import RecommendationRequest from '../models/RecommendationRequest.js';
import Scholarship, { SCHOLARSHIP_STATUSES } from '../models/Scholarship.js';
import { computeApplicationReadiness } from '../utils/readiness.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const PRE_SUBMISSION_STATUSES = new Set(['Shortlisted', 'In Progress']);
const COMPLETED_DOC_STATUSES = new Set(['Ready', 'Submitted']);
const COMPLETED_LOR_STATUSES = new Set(['Submitted', 'Waived']);
const PENDING_SCHOLARSHIP_STATUSES = new Set(['Saved', 'Planning', 'Applying']);

function toUtcDayStart(date) {
  const d = new Date(date);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function getDaysRemainingUtc(deadlineDate, todayUtcStart) {
  const deadlineUtcStart = toUtcDayStart(deadlineDate);
  return Math.floor((deadlineUtcStart - todayUtcStart) / MS_PER_DAY);
}

function summarizeDocuments(docs) {
  const counts = {
    total: docs.length,
    notStarted: 0,
    inProgress: 0,
    ready: 0,
    submitted: 0,
    completed: 0,
    completionRate: 0,
  };

  for (const doc of docs) {
    if (doc.status === 'Not Started') counts.notStarted += 1;
    else if (doc.status === 'In Progress') counts.inProgress += 1;
    else if (doc.status === 'Ready') counts.ready += 1;
    else if (doc.status === 'Submitted') counts.submitted += 1;
  }

  counts.completed = counts.ready + counts.submitted;
  counts.completionRate = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
  return counts;
}

function buildEmptyOverview() {
  return {
    totalActive: 0,
    shortlisted: 0,
    inProgress: 0,
    submitted: 0,
    interview: 0,
    admitted: 0,
    waitlisted: 0,
    rejected: 0,
    withdrawn: 0,
  };
}

const OVERVIEW_KEY_BY_STATUS = {
  Shortlisted: 'shortlisted',
  'In Progress': 'inProgress',
  Submitted: 'submitted',
  Interview: 'interview',
  Admitted: 'admitted',
  Waitlisted: 'waitlisted',
  Rejected: 'rejected',
  Withdrawn: 'withdrawn',
};

export async function getDashboardSummary(userId, now = new Date()) {
  const todayUtcStart = toUtcDayStart(now);

  const [
    applications,
    documents,
    sopDrafts,
    totalRecommenders,
    demoRecommenderCount,
    recommendationRequests,
    scholarships,
  ] = await Promise.all([
    Application.find({ userId })
      .select(
        'universityName programName country tier status statusHistory applicationDeadline applicationFee currency isArchived isDemo updatedAt createdAt'
      )
      .lean(),
    DocumentItem.find({ userId })
      .select('applicationId title category status isRequired dueDate isDemo createdAt updatedAt')
      .lean(),
    SopDraft.find({ userId })
      .select('applicationId title version status wordCount targetWordLimit isDemo createdAt updatedAt')
      .lean(),
    Recommender.countDocuments({ userId }),
    Recommender.countDocuments({ userId, isDemo: true }),
    RecommendationRequest.find({ userId })
      .populate('recommenderId', 'name')
      .select(
        'applicationId recommenderId status dueDate requestedAt submittedAt reminderCount isDemo createdAt updatedAt'
      )
      .lean(),
    Scholarship.find({ userId })
      .select(
        'name provider country scholarshipType degreeLevels deadline eligibility isActive status isDemo createdAt updatedAt'
      )
      .lean(),
  ]);

  const scholarshipStatusCounts = new Map(SCHOLARSHIP_STATUSES.map((status) => [status, 0]));
  const scholarshipStats = {
    total: scholarships.length,
    active: 0,
    statusDistribution: [],
    applying: 0,
    submitted: 0,
    awarded: 0,
    completionRate: 0,
    eligibility: {
      eligibilityAvailable: 0,
      eligibilityItems: 0,
    },
  };

  for (const scholarship of scholarships) {
    scholarshipStatusCounts.set(
      scholarship.status,
      (scholarshipStatusCounts.get(scholarship.status) || 0) + 1
    );

    if (scholarship.isActive !== false) scholarshipStats.active += 1;
    if (scholarship.status === 'Planning' || scholarship.status === 'Applying') {
      scholarshipStats.applying += 1;
    } else if (scholarship.status === 'Submitted') {
      scholarshipStats.submitted += 1;
    } else if (scholarship.status === 'Awarded') {
      scholarshipStats.awarded += 1;
    }

    const eligibility = Array.isArray(scholarship.eligibility) ? scholarship.eligibility : [];
    if (eligibility.length > 0) scholarshipStats.eligibility.eligibilityAvailable += 1;
    scholarshipStats.eligibility.eligibilityItems += eligibility.length;
  }

  scholarshipStats.statusDistribution = SCHOLARSHIP_STATUSES.map((status) => ({
    status,
    count: scholarshipStatusCounts.get(status) || 0,
  }));
  scholarshipStats.completionRate =
    scholarshipStats.total > 0
      ? Math.round(
          ((scholarshipStats.submitted + scholarshipStats.awarded) / scholarshipStats.total) *
            100
        )
      : 0;

  const scholarshipDeadlines = {
    referenceDateUtc: new Date(todayUtcStart).toISOString(),
    overdue: [],
    next7Days: [],
    next15Days: [],
    next30Days: [],
  };

  for (const scholarship of scholarships) {
    if (
      scholarship.isActive === false ||
      !scholarship.deadline ||
      !PENDING_SCHOLARSHIP_STATUSES.has(scholarship.status)
    ) {
      continue;
    }

    const daysRemaining = getDaysRemainingUtc(scholarship.deadline, todayUtcStart);
    const entry = {
      scholarshipId: scholarship._id.toString(),
      name: scholarship.name,
      provider: scholarship.provider,
      country: scholarship.country,
      scholarshipType: scholarship.scholarshipType,
      status: scholarship.status,
      deadline: scholarship.deadline,
      daysRemaining,
      degreeLevels: scholarship.degreeLevels || [],
      eligibility: scholarship.eligibility || [],
    };

    if (daysRemaining < 0) scholarshipDeadlines.overdue.push(entry);
    else if (daysRemaining <= 7) scholarshipDeadlines.next7Days.push(entry);
    else if (daysRemaining <= 15) scholarshipDeadlines.next15Days.push(entry);
    else if (daysRemaining <= 30) scholarshipDeadlines.next30Days.push(entry);
  }

  for (const bucket of Object.values(scholarshipDeadlines)) {
    if (Array.isArray(bucket)) {
      bucket.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
    }
  }

  const activeApps = [];
  const archivedApps = [];
  let demoApplicationCount = 0;

  for (const app of applications) {
    if (app.isDemo) demoApplicationCount += 1;
    if (app.isArchived) archivedApps.push(app);
    else activeApps.push(app);
  }

  const activeAppMap = new Map(activeApps.map((app) => [app._id.toString(), app]));
  const archivedAppIds = new Set(archivedApps.map((app) => app._id.toString()));

  // 1. Overview & Status Distribution (active applications only)
  const overview = buildEmptyOverview();
  const statusCounts = new Map(APPLICATION_STATUSES.map((s) => [s, 0]));
  const feeTotalsByCurrency = new Map();

  for (const app of activeApps) {
    overview.totalActive += 1;
    const overviewKey = OVERVIEW_KEY_BY_STATUS[app.status];
    if (overviewKey) overview[overviewKey] += 1;
    statusCounts.set(app.status, (statusCounts.get(app.status) || 0) + 1);

    const curr = app.currency || 'USD';
    feeTotalsByCurrency.set(curr, (feeTotalsByCurrency.get(curr) || 0) + (app.applicationFee || 0));
  }

  const statusDistribution = APPLICATION_STATUSES.map((status) => ({
    status,
    count: statusCounts.get(status) || 0,
  }));

  const archivedByStatus = {};
  for (const app of archivedApps) {
    archivedByStatus[app.status] = (archivedByStatus[app.status] || 0) + 1;
  }

  const applicationFeesByCurrency = [...feeTotalsByCurrency.entries()].map(([currency, total]) => ({
    currency,
    total,
  }));

  // 2. Partition active workspace Documents, SOPs, and LORs (excluding archived app records)
  const globalDocs = [];
  const docsByActiveApp = new Map();
  const activeWorkspaceDocs = [];

  for (const doc of documents) {
    if (doc.applicationId === null || doc.applicationId === undefined) {
      globalDocs.push(doc);
      activeWorkspaceDocs.push(doc);
    } else {
      const appIdStr = doc.applicationId.toString();
      if (!archivedAppIds.has(appIdStr) && activeAppMap.has(appIdStr)) {
        activeWorkspaceDocs.push(doc);
        if (!docsByActiveApp.has(appIdStr)) docsByActiveApp.set(appIdStr, []);
        docsByActiveApp.get(appIdStr).push(doc);
      }
    }
  }

  const globalRequiredDocs = globalDocs.filter((d) => d.isRequired !== false);
  const globalOptionalDocs = globalDocs.filter((d) => d.isRequired === false);

  const requiredWorkspaceDocs = activeWorkspaceDocs.filter((d) => d.isRequired !== false);
  const optionalWorkspaceDocs = activeWorkspaceDocs.filter((d) => d.isRequired === false);

  const documentStats = {
    required: summarizeDocuments(requiredWorkspaceDocs),
    optional: summarizeDocuments(optionalWorkspaceDocs),
    globalCount: globalDocs.length,
    applicationSpecificCount: activeWorkspaceDocs.length - globalDocs.length,
  };

  // 3. SOP Progress (master templates + active application SOPs)
  const sopsByActiveApp = new Map();
  const activeWorkspaceSops = [];
  let masterSopCount = 0;

  for (const sop of sopDrafts) {
    if (sop.applicationId === null || sop.applicationId === undefined) {
      masterSopCount += 1;
      activeWorkspaceSops.push(sop);
    } else {
      const appIdStr = sop.applicationId.toString();
      if (!archivedAppIds.has(appIdStr) && activeAppMap.has(appIdStr)) {
        activeWorkspaceSops.push(sop);
        if (!sopsByActiveApp.has(appIdStr)) sopsByActiveApp.set(appIdStr, []);
        sopsByActiveApp.get(appIdStr).push(sop);
      }
    }
  }

  const sopStats = {
    total: activeWorkspaceSops.length,
    masterCount: masterSopCount,
    applicationSpecificCount: activeWorkspaceSops.length - masterSopCount,
    brainstorming: 0,
    firstDraft: 0,
    underReview: 0,
    finalized: 0,
    submitted: 0,
    completionRate: 0,
  };

  for (const sop of activeWorkspaceSops) {
    if (sop.status === 'Brainstorming') sopStats.brainstorming += 1;
    else if (sop.status === 'First Draft') sopStats.firstDraft += 1;
    else if (sop.status === 'Under Review') sopStats.underReview += 1;
    else if (sop.status === 'Finalized') sopStats.finalized += 1;
    else if (sop.status === 'Submitted') sopStats.submitted += 1;
  }
  const completedSops = sopStats.finalized + sopStats.submitted;
  sopStats.completionRate =
    sopStats.total > 0 ? Math.round((completedSops / sopStats.total) * 100) : 0;

  // 4. Recommendation Progress (active applications only)
  const lorsByActiveApp = new Map();
  const activeWorkspaceLors = [];

  for (const lor of recommendationRequests) {
    const appIdStr = lor.applicationId.toString();
    if (!archivedAppIds.has(appIdStr) && activeAppMap.has(appIdStr)) {
      activeWorkspaceLors.push(lor);
      if (!lorsByActiveApp.has(appIdStr)) lorsByActiveApp.set(appIdStr, []);
      lorsByActiveApp.get(appIdStr).push(lor);
    }
  }

  const recommendationStats = {
    total: activeWorkspaceLors.length,
    totalRecommenders,
    notRequested: 0,
    requested: 0,
    reminded: 0,
    submitted: 0,
    waived: 0,
    completed: 0,
    completionRate: 0,
  };

  for (const lor of activeWorkspaceLors) {
    if (lor.status === 'Not Requested') recommendationStats.notRequested += 1;
    else if (lor.status === 'Requested') recommendationStats.requested += 1;
    else if (lor.status === 'Reminded') recommendationStats.reminded += 1;
    else if (lor.status === 'Submitted') recommendationStats.submitted += 1;
    else if (lor.status === 'Waived') recommendationStats.waived += 1;
  }
  recommendationStats.completed = recommendationStats.submitted + recommendationStats.waived;
  recommendationStats.completionRate =
    recommendationStats.total > 0
      ? Math.round((recommendationStats.completed / recommendationStats.total) * 100)
      : 0;

  // 5. Application-wise readiness using shared computeApplicationReadiness()
  const applicationReadiness = activeApps
    .map((app) => {
      const appIdStr = app._id.toString();
      const specificDocs = docsByActiveApp.get(appIdStr) || [];
      const requiredDocs = [
        ...globalRequiredDocs,
        ...specificDocs.filter((d) => d.isRequired !== false),
      ];
      const optionalDocs = [
        ...globalOptionalDocs,
        ...specificDocs.filter((d) => d.isRequired === false),
      ];

      const readiness = computeApplicationReadiness({
        requiredDocs,
        optionalDocs,
        sopDrafts: sopsByActiveApp.get(appIdStr) || [],
        recommendationRequests: lorsByActiveApp.get(appIdStr) || [],
      });

      return {
        applicationId: appIdStr,
        universityName: app.universityName,
        programName: app.programName,
        tier: app.tier,
        status: app.status,
        applicationDeadline: app.applicationDeadline,
        readiness,
      };
    })
    .sort((a, b) => new Date(a.applicationDeadline) - new Date(b.applicationDeadline));

  const averageReadinessScore =
    applicationReadiness.length > 0
      ? Math.round(
          applicationReadiness.reduce((sum, item) => sum + item.readiness.score, 0) /
            applicationReadiness.length
        )
      : 0;

  // 6. Deadlines grouping (UTC day-normalized, pre-submission active applications)
  const deadlines = {
    referenceDateUtc: new Date(todayUtcStart).toISOString(),
    overdue: [],
    next7Days: [],
    next15Days: [],
    next30Days: [],
  };

  for (const item of applicationReadiness) {
    if (!PRE_SUBMISSION_STATUSES.has(item.status)) continue;

    const daysRemaining = getDaysRemainingUtc(item.applicationDeadline, todayUtcStart);
    const entry = {
      applicationId: item.applicationId,
      universityName: item.universityName,
      programName: item.programName,
      tier: item.tier,
      status: item.status,
      applicationDeadline: item.applicationDeadline,
      daysRemaining,
      readinessScore: item.readiness.score,
    };

    if (daysRemaining < 0) deadlines.overdue.push(entry);
    else if (daysRemaining <= 7) deadlines.next7Days.push(entry);
    else if (daysRemaining <= 15) deadlines.next15Days.push(entry);
    else if (daysRemaining <= 30) deadlines.next30Days.push(entry);
  }

  // 7. Recent Activity from genuine persisted events only
  const events = [];

  for (const app of applications) {
    for (const hist of app.statusHistory || []) {
      events.push({
        type: 'application_status',
        title: `${app.universityName} · ${hist.status}`,
        subtitle: hist.note || app.programName,
        status: hist.status,
        timestamp: hist.changedAt || app.updatedAt,
        resourceId: app._id.toString(),
      });
    }
  }

  for (const doc of documents) {
    const app = doc.applicationId ? activeAppMap.get(doc.applicationId.toString()) : null;
    events.push({
      type: 'document',
      title: `Document: ${doc.title}`,
      subtitle: app ? `${app.universityName} · ${doc.status}` : `Global Document · ${doc.status}`,
      status: doc.status,
      timestamp: doc.updatedAt || doc.createdAt,
      resourceId: doc._id.toString(),
    });
  }

  for (const sop of sopDrafts) {
    const app = sop.applicationId ? activeAppMap.get(sop.applicationId.toString()) : null;
    events.push({
      type: 'sop',
      title: `SOP: ${sop.title}`,
      subtitle: app ? `${app.universityName} · ${sop.status}` : `Master Template · ${sop.status}`,
      status: sop.status,
      timestamp: sop.updatedAt || sop.createdAt,
      resourceId: sop._id.toString(),
    });
  }

  for (const lor of recommendationRequests) {
    const app = activeAppMap.get(lor.applicationId.toString());
    const recName = lor.recommenderId?.name || 'Recommender';
    const eventTime = lor.submittedAt || lor.requestedAt || lor.updatedAt || lor.createdAt;
    events.push({
      type: 'recommendation',
      title: `LOR (${recName})`,
      subtitle: app ? `${app.universityName} · ${lor.status}` : lor.status,
      status: lor.status,
      timestamp: eventTime,
      resourceId: lor._id.toString(),
    });
  }

  for (const scholarship of scholarships) {
    events.push({
      type: 'scholarship',
      title: `Scholarship: ${scholarship.name}`,
      subtitle: `${scholarship.provider} · ${scholarship.status}`,
      status: scholarship.status,
      timestamp: scholarship.updatedAt || scholarship.createdAt,
      resourceId: scholarship._id.toString(),
    });
  }

  const recentActivity = events
    .filter((e) => e.timestamp)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 10);

  // 8. Priority Alerts & Actionable Next Steps
  const priorityAlerts = [];
  const nextActions = [];

  if (deadlines.overdue.length > 0) {
    priorityAlerts.push({
      severity: 'critical',
      code: 'OVERDUE_APPLICATIONS',
      title: `${deadlines.overdue.length} overdue application deadline${deadlines.overdue.length > 1 ? 's' : ''}`,
      description: deadlines.overdue.map((d) => d.universityName).join(', '),
      count: deadlines.overdue.length,
    });
    nextActions.push({
      priority: 'high',
      actionType: 'review_overdue',
      title: `Review overdue deadline for ${deadlines.overdue[0].universityName}`,
      description: 'Update submission status or adjust target intake if postponed.',
      applicationId: deadlines.overdue[0].applicationId,
    });
  }

  const urgentIncomplete = deadlines.next7Days.filter((d) => d.readinessScore < 100);
  if (urgentIncomplete.length > 0) {
    priorityAlerts.push({
      severity: 'high',
      code: 'URGENT_INCOMPLETE',
      title: `${urgentIncomplete.length} application${urgentIncomplete.length > 1 ? 's' : ''} due within 7 days`,
      description: urgentIncomplete
        .map((d) => `${d.universityName} (${d.readinessScore}% ready)`)
        .join(', '),
      count: urgentIncomplete.length,
    });
    nextActions.push({
      priority: 'high',
      actionType: 'complete_urgent_application',
      title: `Finalize requirements for ${urgentIncomplete[0].universityName}`,
      description: `Due in ${urgentIncomplete[0].daysRemaining} day${urgentIncomplete[0].daysRemaining === 1 ? '' : 's'} (${urgentIncomplete[0].readinessScore}% ready).`,
      applicationId: urgentIncomplete[0].applicationId,
    });
  }

  const overdueLors = activeWorkspaceLors.filter(
    (lor) =>
      !COMPLETED_LOR_STATUSES.has(lor.status) &&
      lor.dueDate &&
      getDaysRemainingUtc(lor.dueDate, todayUtcStart) < 0
  );
  if (overdueLors.length > 0) {
    priorityAlerts.push({
      severity: 'high',
      code: 'OVERDUE_LORS',
      title: `${overdueLors.length} overdue recommendation letter${overdueLors.length > 1 ? 's' : ''}`,
      description: 'Follow up with recommenders and log reminders in the tracker.',
      count: overdueLors.length,
    });
  }

  const incompleteRequiredDocs = requiredWorkspaceDocs.filter(
    (d) => !COMPLETED_DOC_STATUSES.has(d.status)
  );
  if (incompleteRequiredDocs.length > 0) {
    nextActions.push({
      priority: 'medium',
      actionType: 'complete_documents',
      title: `Prepare ${incompleteRequiredDocs.length} pending required document${incompleteRequiredDocs.length > 1 ? 's' : ''}`,
      description: incompleteRequiredDocs
        .slice(0, 3)
        .map((d) => d.title)
        .join(', '),
    });
  }

  if (recommendationStats.notRequested > 0) {
    nextActions.push({
      priority: 'medium',
      actionType: 'request_recommendations',
      title: `Send ${recommendationStats.notRequested} pending recommendation request${recommendationStats.notRequested > 1 ? 's' : ''}`,
      description: 'Reach out to recommenders early and mark requests as Requested.',
    });
  }

  const readyToSubmit = applicationReadiness.filter(
    (item) => PRE_SUBMISSION_STATUSES.has(item.status) && item.readiness.score === 100
  );
  if (readyToSubmit.length > 0) {
    nextActions.push({
      priority: 'normal',
      actionType: 'submit_application',
      title: `Submit ${readyToSubmit[0].universityName}`,
      description: 'All required documents, SOP, and LORs are complete (100% ready).',
      applicationId: readyToSubmit[0].applicationId,
    });
  }

  if (overview.totalActive === 0) {
    nextActions.push({
      priority: 'info',
      actionType: 'create_application',
      title: 'Add your first target university',
      description:
        'Start shortlisting universities or load sample applications from the dashboard to explore.',
    });
  }

  const hasDemoData =
    demoApplicationCount > 0 ||
    demoRecommenderCount > 0 ||
    documents.some((d) => d.isDemo) ||
    sopDrafts.some((s) => s.isDemo) ||
    recommendationRequests.some((r) => r.isDemo) ||
    scholarships.some((s) => s.isDemo);
  const demoScholarshipCount = scholarships.filter((scholarship) => scholarship.isDemo).length;

  return {
    isEmpty: overview.totalActive === 0 && archivedApps.length === 0,
    overview,
    statusDistribution,
    archived: {
      totalArchived: archivedApps.length,
      byStatus: archivedByStatus,
    },
    applicationFeesByCurrency,
    deadlines,
    scholarships: scholarshipStats,
    scholarshipDeadlines,
    documents: documentStats,
    sops: sopStats,
    recommendations: recommendationStats,
    readiness: {
      averageScore: averageReadinessScore,
      applications: applicationReadiness,
    },
    recentActivity,
    priorityAlerts,
    nextActions,
    demo: {
      hasDemoData,
      demoApplicationCount,
      demoScholarshipCount,
    },
  };
}
