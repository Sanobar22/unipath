
import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  RefreshCw,
  Send,
  Target,
} from 'lucide-react';
import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { dashboardApi } from '../api/dashboard.js';

function formatDate(value) {
  if (!value) return 'Date not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Date not available';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDeadlineLabel(daysRemaining) {
  const days = Number(daysRemaining);

  if (!Number.isFinite(days)) return 'Date not available';
  if (days < 0) return `${Math.abs(days)} days overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';

  return `${days} days remaining`;
}

function StatCard({ label, value, description, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-navy-muted">{label}</p>
          <p className="mt-3 font-serif text-3xl font-semibold text-navy">
            {value ?? 0}
          </p>
        </div>

        <div className="rounded-xl bg-sage-soft p-3 text-sage-dark">
          <Icon size={20} />
        </div>
      </div>

      <p className="mt-4 text-xs text-navy-muted">{description}</p>
    </div>
  );
}

function ProgressCard({ title, value, description }) {
  const percentage = Math.min(100, Math.max(0, Number(value) || 0));

  return (
    <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <span className="text-sm font-semibold text-sage-dark">
          {percentage.toFixed(0)}%
        </span>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-ivory-soft">
        <div
          className="h-full rounded-full bg-sage transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-3 text-xs text-navy-muted">{description}</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse rounded-2xl bg-ivory-soft" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="h-36 animate-pulse rounded-2xl bg-ivory-soft"
          />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-2xl bg-ivory-soft" />
        <div className="h-64 animate-pulse rounded-2xl bg-ivory-soft" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await dashboardApi.getSummary();
      setSummary(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const overview = summary?.overview || {};
  const deadlines = summary?.deadlines || {};
  const scholarshipStats = summary?.scholarships || {};
  const scholarshipDeadlines = summary?.scholarshipDeadlines || {};
  const documentProgress = summary?.documents?.required || {};
  const sopProgress = summary?.sops || {};
  const recommendationProgress = summary?.recommendations || {};

  // Combine every deadline bucket, remove duplicate applications,
  // sort by deadline and show the five nearest deadlines.
  const upcomingDeadlines = [
    ...(Array.isArray(deadlines.overdue) ? deadlines.overdue : []),
    ...(Array.isArray(deadlines.next7Days) ? deadlines.next7Days : []),
    ...(Array.isArray(deadlines.next15Days) ? deadlines.next15Days : []),
    ...(Array.isArray(deadlines.next30Days) ? deadlines.next30Days : []),
  ]
    .filter(
      (item, index, array) =>
        array.findIndex(
          (other) => other.applicationId === item.applicationId
        ) === index
    )
    .sort(
      (a, b) =>
        new Date(a.applicationDeadline).getTime() -
        new Date(b.applicationDeadline).getTime()
    )
    .slice(0, 5);

  const priorityAlerts = Array.isArray(summary?.priorityAlerts)
    ? summary.priorityAlerts
    : [];

  const recentActivity = Array.isArray(summary?.recentActivity)
    ? summary.recentActivity.slice(0, 5)
    : [];

  const scholarshipStatusDistribution = Array.isArray(
    scholarshipStats.statusDistribution
  )
    ? scholarshipStats.statusDistribution
    : [];

  const upcomingScholarshipDeadlines = [
    ...(Array.isArray(scholarshipDeadlines.overdue)
      ? scholarshipDeadlines.overdue
      : []),
    ...(Array.isArray(scholarshipDeadlines.next7Days)
      ? scholarshipDeadlines.next7Days
      : []),
    ...(Array.isArray(scholarshipDeadlines.next15Days)
      ? scholarshipDeadlines.next15Days
      : []),
    ...(Array.isArray(scholarshipDeadlines.next30Days)
      ? scholarshipDeadlines.next30Days
      : []),
  ]
    .sort(
      (a, b) =>
        new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
    )
    .slice(0, 5);

  const scholarshipActivity = Array.isArray(summary?.recentActivity)
    ? summary.recentActivity
        .filter((activity) => activity.type === 'scholarship')
        .slice(0, 5)
    : [];

  const nextActions = Array.isArray(summary?.nextActions)
    ? summary.nextActions.slice(0, 4)
    : [];

  return (
    <WorkspaceLayout>
      <div className="space-y-8">
        {/* Dashboard heading */}
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
              Your academic journey
            </p>

            <h1 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">
              Your Dashboard
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-navy-muted">
              Keep track of scholarships, university applications, important
              deadlines and application readiness in one place.
            </p>
          </div>

          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-ivory-border bg-white px-4 py-2.5 text-sm font-medium shadow-editorial transition hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </section>

        {/* Error state */}
        {error && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 shrink-0 text-red-600"
                size={20}
              />

              <div>
                <p className="font-semibold text-red-800">
                  Dashboard could not be loaded
                </p>
                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadDashboard}
              className="self-start rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
            >
              Try again
            </button>
          </div>
        )}

        {/* Loading state */}
        {loading && !summary ? (
          <LoadingState />
        ) : summary ? (
          <>
            {/* Empty workspace */}
            {summary.isEmpty && !(Number(scholarshipStats.total) > 0) && (
              <section className="rounded-2xl border border-sage/20 bg-sage-soft p-6 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="rounded-xl bg-white p-3 text-sage-dark">
                    <GraduationCap size={25} />
                  </div>

                  <div>
                    <h2 className="font-serif text-2xl font-semibold">
                      Your journey starts here.
                    </h2>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-navy-muted">
                      Your workspace is ready. Start by adding your first
                      university application. You can then organize its
                      deadlines, documents, SOP and recommendations.
                    </p>

                    <p className="mt-3 text-xs font-medium text-sage-dark">
                      Your dashboard will update automatically as you add data.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Overview statistics */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Active applications"
                value={overview.totalActive}
                description="Universities you're currently tracking"
                icon={GraduationCap}
              />

              <StatCard
                label="Submitted"
                value={overview.submitted}
                description="Applications submitted"
                icon={Send}
              />

              <StatCard
                label="Shortlisted"
                value={overview.shortlisted}
                description="Universities on your shortlist"
                icon={Target}
              />

              <StatCard
                label="Admitted"
                value={overview.admitted}
                description="Successful admission outcomes"
                icon={CheckCircle2}
              />
            </section>

            {/* Application progress and readiness */}
            <section className="grid gap-5 xl:grid-cols-2">
              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Application progress
                    </h2>

                    <p className="mt-1 text-xs text-navy-muted">
                      Your current application status breakdown
                    </p>
                  </div>

                  <GraduationCap className="text-sage-dark" size={22} />
                </div>

                <div className="mt-6 space-y-4">
                  {[
                    ['In progress', overview.inProgress],
                    ['Submitted', overview.submitted],
                    ['Interview', overview.interview],
                    ['Admitted', overview.admitted],
                    ['Waitlisted', overview.waitlisted],
                  ].map(([label, value]) => {
                    const total = Number(overview.totalActive) || 0;

                    const percentage = total
                      ? Math.min(100, (Number(value || 0) / total) * 100)
                      : 0;

                    return (
                      <div key={label}>
                        <div className="mb-2 flex justify-between text-sm">
                          <span className="text-navy-muted">{label}</span>
                          <span className="font-semibold">
                            {value || 0}
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-ivory-soft">
                          <div
                            className="h-full rounded-full bg-sage"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Application readiness
                    </h2>

                    <p className="mt-1 text-xs text-navy-muted">
                      Average readiness across active applications
                    </p>
                  </div>

                  <Target className="text-gold-dark" size={22} />
                </div>

                <div className="mt-8 flex items-center gap-5">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-[7px] border-sage-soft">
                    <span className="font-serif text-3xl font-semibold">
                      {Math.round(
                        Number(summary.readiness?.averageScore) || 0
                      )}
                    </span>
                  </div>

                  <div>
                    <p className="font-semibold">Readiness score</p>

                    <p className="mt-2 text-sm leading-6 text-navy-muted">
                      Based on required documents, finalized SOPs and
                      completed recommendations.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Application essentials */}
            <section>
              <div className="mb-4">
                <h2 className="font-serif text-2xl font-semibold">
                  Application essentials
                </h2>

                <p className="mt-1 text-sm text-navy-muted">
                  Track the preparation of your important application materials.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <ProgressCard
                  title="Required documents"
                  value={documentProgress.completionRate}
                  description={`${documentProgress.completed || 0} of ${
                    documentProgress.total || 0
                  } completed`}
                />

                <ProgressCard
                  title="SOP preparation"
                  value={sopProgress.completionRate}
                  description={`${sopProgress.finalized || 0} finalized SOPs`}
                />

                <ProgressCard
                  title="Recommendations"
                  value={recommendationProgress.completionRate}
                  description={`${
                    recommendationProgress.completed || 0
                  } completed requests`}
                />
              </div>
            </section>

            {/* Scholarship overview */}
            <section className="space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold">
                  Scholarship overview
                </h2>
                <p className="mt-1 text-sm text-navy-muted">
                  Track funding opportunities alongside your university applications.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <StatCard
                  label="Total scholarships"
                  value={scholarshipStats.total}
                  description="Opportunities in your tracker"
                  icon={Award}
                />
                <StatCard
                  label="Active scholarships"
                  value={scholarshipStats.active}
                  description="Currently active opportunities"
                  icon={CheckCircle2}
                />
                <StatCard
                  label="Applying"
                  value={scholarshipStats.applying}
                  description="Planning or applying"
                  icon={Clock3}
                />
                <StatCard
                  label="Submitted"
                  value={scholarshipStats.submitted}
                  description="Scholarship applications submitted"
                  icon={Send}
                />
                <StatCard
                  label="Awarded"
                  value={scholarshipStats.awarded}
                  description="Scholarships awarded"
                  icon={Award}
                />
              </div>

              <div className="grid gap-5 xl:grid-cols-2">
                <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-xl font-semibold">
                        Scholarship status breakdown
                      </h3>
                      <p className="mt-1 text-xs text-navy-muted">
                        Current status of tracked opportunities
                      </p>
                    </div>
                    <Award className="shrink-0 text-sage-dark" size={22} />
                  </div>

                  {scholarshipStatusDistribution.length ? (
                    <div className="mt-5 space-y-3">
                      {scholarshipStatusDistribution.map((item) => {
                        const total = Number(scholarshipStats.total) || 0;
                        const count = Number(item.count) || 0;
                        const percentage = total
                          ? Math.min(100, (count / total) * 100)
                          : 0;

                        return (
                          <div key={item.status}>
                            <div className="mb-1.5 flex justify-between gap-3 text-sm">
                              <span className="text-navy-muted">
                                {item.status}
                              </span>
                              <span className="font-semibold">{count}</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-ivory-soft">
                              <div
                                className="h-full rounded-full bg-sage transition-all"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-5 rounded-xl bg-ivory p-4 text-sm text-navy-muted">
                      Scholarship status details will appear here when available.
                    </p>
                  )}
                </div>

                <div className="space-y-4">
                  <ProgressCard
                    title="Submitted or awarded"
                    value={scholarshipStats.completionRate}
                    description={`${(Number(scholarshipStats.submitted) || 0) + (Number(scholarshipStats.awarded) || 0)} of ${Number(scholarshipStats.total) || 0} scholarships completed or awarded`}
                  />

                  <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="text-sage-dark" size={21} />
                      <div>
                        <h3 className="font-serif text-xl font-semibold">
                          Eligibility criteria
                        </h3>
                        <p className="mt-1 text-xs text-navy-muted">
                          Stored criteria across your scholarships
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-ivory p-4">
                        <p className="text-2xl font-semibold">
                          {scholarshipStats.eligibility?.eligibilityAvailable ?? 0}
                        </p>
                        <p className="mt-1 text-xs text-navy-muted">
                          Scholarships with criteria
                        </p>
                      </div>
                      <div className="rounded-xl bg-ivory p-4">
                        <p className="text-2xl font-semibold">
                          {scholarshipStats.eligibility?.eligibilityItems ?? 0}
                        </p>
                        <p className="mt-1 text-xs text-navy-muted">
                          Criteria recorded
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-navy-muted">
                      Saved criteria only; this is not a personalized eligibility assessment.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Scholarship deadlines */}
            <section>
              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center gap-3">
                  <CalendarDays className="text-gold-dark" size={21} />
                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Scholarship deadlines
                    </h2>
                    <p className="text-xs text-navy-muted">
                      Overdue and upcoming deadlines within 30 days
                    </p>
                  </div>
                </div>

                {upcomingScholarshipDeadlines.length ? (
                  <div className="mt-5 divide-y divide-ivory-border">
                    {upcomingScholarshipDeadlines.map((item) => (
                      <div
                        key={item.scholarshipId}
                        className="flex items-center justify-between gap-3 py-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {item.name}
                          </p>
                          <p className="mt-1 truncate text-xs text-navy-muted">
                            {item.provider} · {item.country}
                          </p>
                          <p className="mt-1 text-xs text-navy-muted">
                            {formatDate(item.deadline)} · {item.status}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                            item.daysRemaining < 0
                              ? 'bg-red-50 text-red-700'
                              : item.daysRemaining <= 7
                                ? 'bg-gold-soft text-gold-dark'
                                : 'bg-sage-soft text-sage-dark'
                          }`}
                        >
                          {getDeadlineLabel(item.daysRemaining)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-6 rounded-xl bg-ivory p-4 text-sm text-navy-muted">
                    No overdue or upcoming scholarship deadlines in the next 30 days.
                  </p>
                )}
              </div>
            </section>

            {/* Deadlines and next actions */}
            <section className="grid gap-5 xl:grid-cols-2">
              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center gap-3">
                  <CalendarDays className="text-gold-dark" size={21} />

                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Upcoming deadlines
                    </h2>

                    <p className="text-xs text-navy-muted">
                      Deadlines within the next 30 days and overdue
                    </p>
                  </div>
                </div>

                {upcomingDeadlines.length ? (
                  <div className="mt-5 divide-y divide-ivory-border">
                    {upcomingDeadlines.map((item) => (
                      <div
                        key={item.applicationId}
                        className="flex items-center justify-between gap-3 py-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {item.universityName}
                          </p>

                          <p className="mt-1 text-xs text-navy-muted">
                            {item.programName || 'Program not specified'}
                          </p>

                          <p className="mt-1 text-xs text-navy-muted">
                            {formatDate(item.applicationDeadline)}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                            item.daysRemaining < 0
                              ? 'bg-red-50 text-red-700'
                              : item.daysRemaining <= 7
                                ? 'bg-gold-soft text-gold-dark'
                                : 'bg-sage-soft text-sage-dark'
                          }`}
                        >
                          {getDeadlineLabel(item.daysRemaining)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-6 rounded-xl bg-ivory p-4 text-sm text-navy-muted">
                    No overdue or upcoming deadlines in the next 30 days.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center gap-3">
                  <Clock3 className="text-sage-dark" size={21} />

                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Next actions
                    </h2>

                    <p className="text-xs text-navy-muted">
                      Suggested priorities from your workspace
                    </p>
                  </div>
                </div>

                {nextActions.length ? (
                  <div className="mt-5 space-y-3">
                    {nextActions.map((action, index) => (
                      <div
                        key={`${action.actionType || 'action'}-${index}`}
                        className="rounded-xl bg-ivory p-4"
                      >
                        <p className="text-sm font-semibold">
                          {action.title}
                        </p>

                        <p className="mt-1 text-xs leading-5 text-navy-muted">
                          {action.description}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-6 rounded-xl bg-ivory p-4 text-sm text-navy-muted">
                    No suggested actions at the moment.
                  </p>
                )}
              </div>
            </section>

            {/* Priority alerts */}
            {priorityAlerts.length > 0 && (
              <section className="rounded-2xl border border-gold/30 bg-gold-soft p-5">
                <div className="flex items-center gap-3">
                  <AlertCircle className="text-gold-dark" size={21} />

                  <h2 className="font-serif text-xl font-semibold">
                    Priority alerts
                  </h2>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {priorityAlerts.map((alert, index) => (
                    <div
                      key={`${alert.code || 'alert'}-${index}`}
                      className="rounded-xl bg-white/80 p-4"
                    >
                      <p className="text-sm font-semibold">
                        {alert.title}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-navy-muted">
                        {alert.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Recent activity */}
            <section className="grid gap-5 xl:grid-cols-2">
              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Recent activity
                    </h2>
                    <p className="mt-1 text-xs text-navy-muted">
                      Latest updates from your application workspace
                    </p>
                  </div>
                  <FileText className="text-sage-dark" size={21} />
                </div>

                {recentActivity.length ? (
                  <div className="mt-5 divide-y divide-ivory-border">
                    {recentActivity.map((activity, index) => (
                      <div
                        key={`${activity.resourceId || 'activity'}-${index}`}
                        className="flex items-start justify-between gap-4 py-4"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            {activity.title}
                          </p>
                          <p className="mt-1 text-xs text-navy-muted">
                            {activity.subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-navy-muted">
                          {formatDate(activity.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 rounded-xl bg-ivory p-4 text-sm text-navy-muted">
                    Your activity will appear here as you use UniPath.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-xl font-semibold">
                      Scholarship activity
                    </h2>
                    <p className="mt-1 text-xs text-navy-muted">
                      Recent updates to your scholarship tracker
                    </p>
                  </div>
                  <Award className="text-sage-dark" size={21} />
                </div>

                {scholarshipActivity.length ? (
                  <div className="mt-5 divide-y divide-ivory-border">
                    {scholarshipActivity.map((activity, index) => (
                      <div
                        key={`${activity.resourceId || 'scholarship'}-${index}`}
                        className="flex items-start justify-between gap-4 py-4"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            {activity.title}
                          </p>
                          <p className="mt-1 text-xs text-navy-muted">
                            {activity.subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-navy-muted">
                          {formatDate(activity.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 rounded-xl bg-ivory p-4 text-sm text-navy-muted">
                    Scholarship updates will appear here as you track opportunities.
                  </p>
                )}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </WorkspaceLayout>
  );
}
