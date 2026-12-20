
import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  GraduationCap,
  LoaderCircle,
  RefreshCw,
  Scale,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { applicationsApi } from '../api/applications.js';

function formatDate(value) {
  if (!value) return 'Not specified';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not specified';

  return new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatAmount(value, currency) {
  if (value === null || value === undefined) return 'Not specified';

  const amount = typeof value === 'object' ? value.amount : value;
  const code = typeof value === 'object' ? value.currency || currency : currency;

  if (amount === null || amount === undefined) return 'Not specified';

  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code || 'USD',
      maximumFractionDigits: 0,
    }).format(Number(amount));
  } catch {
    return `${code || ''} ${Number(amount).toLocaleString('en')}`.trim();
  }
}

function humanize(value) {
  return String(value)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatReadiness(readiness) {
  if (!readiness || typeof readiness !== 'object') {
    return 'Not available';
  }

  return Object.entries(readiness)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([key, value]) => {
      let formatted = value;

      if (typeof value === 'object') {
        formatted = Object.entries(value)
          .map(([nestedKey, nestedValue]) => `${humanize(nestedKey)}: ${nestedValue}`)
          .join(', ');
      } else if (typeof value === 'boolean') {
        formatted = value ? 'Yes' : 'No';
      }

      return `${humanize(key)}: ${formatted}`;
    })
    .join(' · ') || 'Not available';
}

function DetailValue({ value, muted = false }) {
  return (
    <span className={muted ? 'text-sm text-navy-muted' : 'text-sm font-semibold text-navy'}>
      {value ?? 'Not specified'}
    </span>
  );
}

const comparisonRows = [
  {
    section: 'University details',
    rows: [
      { label: 'University', value: (item) => item.universityName },
      { label: 'Program', value: (item) => item.programName },
      {
        label: 'Location',
        value: (item) => [item.city, item.country].filter(Boolean).join(', ') || 'Not specified',
      },
      { label: 'Degree level', value: (item) => item.degreeLevel },
      { label: 'Intake', value: (item) => item.intake },
      {
        label: 'Program duration',
        value: (item) => item.programDurationMonths
          ? `${item.programDurationMonths} months`
          : 'Not specified',
      },
    ],
  },
  {
    section: 'Costs and scholarships',
    rows: [
      {
        label: 'Application fee',
        value: (item) => formatAmount(item.applicationFee, item.currency),
      },
      {
        label: 'Annual tuition',
        value: (item) => formatAmount(item.tuitionPerYear, item.currency),
      },
      {
        label: 'Scholarship available',
        value: (item) => item.scholarshipAvailable ? 'Yes' : 'No',
      },
    ],
  },
  {
    section: 'Application timeline',
    rows: [
      { label: 'Early deadline', value: (item) => formatDate(item.earlyDeadline) },
      { label: 'Application deadline', value: (item) => formatDate(item.applicationDeadline) },
      { label: 'Expected decision', value: (item) => formatDate(item.decisionDate) },
      { label: 'Application status', value: (item) => item.status },
      { label: 'Application category', value: (item) => item.tier },
    ],
  },
  {
    section: 'Ranking and readiness',
    rows: [
      {
        label: 'QS ranking',
        value: (item) => item.qsRanking ? `#${item.qsRanking}` : 'Not specified',
      },
      {
        label: 'Application readiness',
        value: (item) => formatReadiness(item.readiness),
      },
    ],
  },
];

export default function ComparisonPage() {
  const [applications, setApplications] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState('');

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await applicationsApi.getAll({
        archived: 'false',
        sort: 'universityName',
      });

      const records = response?.data?.applications || [];
      setApplications(records);

      const availableIds = new Set(records.map((item) => item._id));
      setSelectedIds((current) =>
        current.filter((id) => availableIds.has(id))
      );

      setComparison(null);
    } catch (err) {
      setError(err.message || 'Unable to load your applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const toggleSelection = (id) => {
    setError('');
    setComparison(null);

    setSelectedIds((current) => {
      if (current.includes(id)) {
        return current.filter((itemId) => itemId !== id);
      }

      if (current.length >= 4) {
        setError('You can compare a maximum of 4 universities at a time.');
        return current;
      }

      return [...current, id];
    });
  };

  const handleCompare = async () => {
    if (selectedIds.length < 2 || selectedIds.length > 4) return;

    setComparing(true);
    setError('');

    try {
      const response = await applicationsApi.compare(selectedIds);
      setComparison(response?.data || null);

      if (!response?.data?.items?.length) {
        setError('The comparison returned no university records.');
      }
    } catch (err) {
      setError(err.message || 'Unable to compare these universities.');
      setComparison(null);
    } finally {
      setComparing(false);
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setComparison(null);
    setError('');
  };

  const comparisonItems = comparison?.items || [];

  return (
    <WorkspaceLayout>
      <div className="space-y-8">

        {/* Page heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-sage-dark">
              <Scale size={17} />
              University planning
            </div>

            <h1 className="font-serif text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
              Compare Universities
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-navy-muted">
              Compare your saved university applications side by side.
              Review costs, deadlines, rankings and application progress before making decisions.
            </p>
          </div>

          <button
            type="button"
            onClick={loadApplications}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-ivory-border bg-white px-4 py-2.5 text-sm font-semibold text-navy transition hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Selection panel */}
        <section className="rounded-2xl border border-ivory-border bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold text-navy">
                Select universities
              </h2>
              <p className="mt-1 text-sm text-navy-muted">
                Choose between 2 and 4 saved applications to compare.
              </p>
            </div>

            <span className="w-fit rounded-full bg-sage-soft px-3 py-1.5 text-xs font-semibold text-sage-dark">
              {selectedIds.length} / 4 selected
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-navy-muted">
              <LoaderCircle size={20} className="animate-spin" />
              Loading your applications...
            </div>
          ) : applications.length === 0 ? (
            <div className="py-14 text-center">
              <GraduationCap size={34} className="mx-auto text-navy-muted/50" />
              <h3 className="mt-4 font-semibold text-navy">No saved applications yet</h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-navy-muted">
                Add universities in your Applications section first. They will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {applications.map((application) => {
                const selected = selectedIds.includes(application._id);
                const disabled = !selected && selectedIds.length >= 4;

                return (
                  <button
                    key={application._id}
                    type="button"
                    onClick={() => toggleSelection(application._id)}
                    disabled={disabled}
                    aria-pressed={selected}
                    className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-sage bg-sage-soft/60 ring-1 ring-sage'
                        : 'border-ivory-border bg-white hover:border-sage/60 hover:bg-ivory/60'
                    } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        selected
                          ? 'border-sage bg-sage text-white'
                          : 'border-navy-muted/30 bg-white'
                      }`}
                    >
                      {selected && <Check size={13} />}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-navy">
                        {application.universityName}
                      </span>
                      <span className="mt-1 block truncate text-xs text-navy-muted">
                        {application.programName}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-2">
                        <span className="rounded-full bg-ivory px-2 py-1 text-[11px] text-navy-muted">
                          {application.country}
                        </span>
                        <span className="rounded-full bg-ivory px-2 py-1 text-[11px] text-navy-muted">
                          {application.status}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex flex-col justify-between gap-3 border-t border-ivory-border pt-5 sm:flex-row sm:items-center">
            <p className="text-xs text-navy-muted">
              {selectedIds.length < 2
                ? 'Select at least 2 universities to begin.'
                : `${selectedIds.length} universities are ready to compare.`}
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={clearSelection}
                disabled={selectedIds.length === 0 || comparing}
                className="rounded-xl border border-ivory-border px-4 py-2.5 text-sm font-semibold text-navy-muted transition hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear selection
              </button>

              <button
                type="button"
                onClick={handleCompare}
                disabled={selectedIds.length < 2 || comparing || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {comparing ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <ArrowLeftRight size={17} />
                )}
                {comparing ? 'Comparing...' : 'Compare selected'}
              </button>
            </div>
          </div>
        </section>

        {/* Comparison results */}
        {comparisonItems.length > 0 && (
          <section className="space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-sage-dark">
                  <CheckCircle2 size={17} />
                  Comparison results
                </div>
                <h2 className="font-serif text-2xl font-semibold text-navy">
                  Your university comparison
                </h2>
                <p className="mt-1 text-sm text-navy-muted">
                  The universities are displayed in the order you selected them.
                </p>
              </div>

              <span className="text-xs text-navy-muted">
                {comparisonItems.length} universities compared
              </span>
            </div>

            {comparison.hasMixedCurrencies && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">Different currencies detected</p>
                  <p className="mt-1 leading-5">
                    Tuition and application fees are shown in each university's recorded currency.
                    Convert them to a common currency before comparing total costs.
                    Currencies found: {(comparison.currenciesPresent || []).join(', ')}.
                  </p>
                </div>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-ivory-border bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-ivory-border bg-ivory/70">
                      <th className="sticky left-0 z-10 w-48 min-w-48 bg-ivory px-4 py-4 text-xs font-bold uppercase tracking-wider text-navy-muted">
                        Comparison
                      </th>

                      {comparisonItems.map((item) => (
                        <th
                          key={item.id}
                          className="min-w-56 border-l border-ivory-border px-4 py-4 align-top"
                        >
                          <div className="flex items-center gap-2 text-sage-dark">
                            <GraduationCap size={17} />
                            <span className="text-xs font-semibold uppercase tracking-wider">
                              University
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-bold leading-5 text-navy">
                            {item.universityName}
                          </p>
                          <p className="mt-1 text-xs font-normal text-navy-muted">
                            {item.programName}
                          </p>
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {comparisonRows.map((group) => (
                      <Fragment key={group.section}>
                        <tr className="bg-sage-soft/50">
                          <td
                            colSpan={comparisonItems.length + 1}
                            className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-sage-dark"
                          >
                            {group.section}
                          </td>
                        </tr>

                        {group.rows.map((row) => (
                          <tr
                            key={`${group.section}-${row.label}`}
                            className="border-b border-ivory-border last:border-b-0"
                          >
                            <th className="sticky left-0 z-10 bg-white px-4 py-4 text-xs font-semibold text-navy-muted">
                              {row.label}
                            </th>

                            {comparisonItems.map((item) => (
                              <td
                                key={`${item.id}-${row.label}`}
                                className="border-l border-ivory-border px-4 py-4 align-top"
                              >
                                <DetailValue value={row.value(item)} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-ivory-border bg-white p-4">
                <div className="flex items-center gap-2 text-navy-muted">
                  <Wallet size={17} />
                  <span className="text-xs font-medium">Cost information</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-navy">
                  {comparison.hasMixedCurrencies ? 'Multiple currencies' : 'Same currency'}
                </p>
                <p className="mt-1 text-xs text-navy-muted">
                  {comparison.currenciesPresent?.join(', ') || 'Not specified'}
                </p>
              </div>

              <div className="rounded-xl border border-ivory-border bg-white p-4">
                <div className="flex items-center gap-2 text-navy-muted">
                  <Award size={17} />
                  <span className="text-xs font-medium">Ranking data</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-navy">
                  {comparisonItems.filter((item) => item.qsRanking).length} of {comparisonItems.length} available
                </p>
                <p className="mt-1 text-xs text-navy-muted">QS ranking recorded</p>
              </div>

              <div className="rounded-xl border border-ivory-border bg-white p-4">
                <div className="flex items-center gap-2 text-navy-muted">
                  <CalendarDays size={17} />
                  <span className="text-xs font-medium">Deadline data</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-navy">
                  {comparisonItems.filter((item) => item.applicationDeadline).length} of {comparisonItems.length} available
                </p>
                <p className="mt-1 text-xs text-navy-muted">Application deadlines recorded</p>
              </div>

              <div className="rounded-xl border border-ivory-border bg-white p-4">
                <div className="flex items-center gap-2 text-navy-muted">
                  <ShieldCheck size={17} />
                  <span className="text-xs font-medium">Scholarships</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-navy">
                  {comparisonItems.filter((item) => item.scholarshipAvailable).length} universities
                </p>
                <p className="mt-1 text-xs text-navy-muted">Scholarship availability marked yes</p>
              </div>
            </div>

            <p className="flex items-start gap-2 text-xs leading-5 text-navy-muted">
              <Clock3 size={15} className="mt-0.5 shrink-0" />
              Comparison data comes from your saved application records. Keep those records updated
              to make your comparison more accurate.
            </p>
          </section>
        )}
      </div>
    </WorkspaceLayout>
  );
}
