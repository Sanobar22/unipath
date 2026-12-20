import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Eye,
  GraduationCap,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  X,
  Pencil,
} from 'lucide-react';
import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { applicationsApi } from '../api/applications.js';

const STATUSES = [
  'Shortlisted',
  'In Progress',
  'Submitted',
  'Interview',
  'Admitted',
  'Waitlisted',
  'Rejected',
  'Withdrawn',
];

const TIERS = ['Reach', 'Target', 'Safe'];
const DEGREES = ['Bachelors', 'Masters', 'PhD', 'MBA', 'Other'];

const initialForm = {
  universityName: '',
  programName: '',
  country: '',
  city: '',
  degreeLevel: 'Masters',
  intake: 'Fall 2027',
  tier: 'Target',
  status: 'Shortlisted',
  applicationDeadline: '',
  earlyDeadline: '',
  applicationFee: '',
  tuitionPerYear: '',
  currency: 'USD',
  qsRanking: '',
  scholarshipAvailable: false,
  portalUrl: '',
  notes: '',
};

function formatDate(value) {
  if (!value) return 'Not specified';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not specified';
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function toDateInput(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toISOString().slice(0, 10);
}

function statusStyle(status) {
  const styles = {
    Shortlisted: 'bg-sage-soft text-sage-dark',
    'In Progress': 'bg-blue-50 text-blue-700',
    Submitted: 'bg-indigo-50 text-indigo-700',
    Interview: 'bg-purple-50 text-purple-700',
    Admitted: 'bg-emerald-50 text-emerald-700',
    Waitlisted: 'bg-amber-50 text-amber-700',
    Rejected: 'bg-red-50 text-red-700',
    Withdrawn: 'bg-gray-100 text-gray-600',
  };

  return styles[status] || 'bg-ivory text-navy-muted';
}

function Field({ label, children, required = false }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-navy">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-ivory-border bg-white px-3.5 py-2.5 text-sm text-navy outline-none transition placeholder:text-navy-muted/60 focus:border-sage focus:ring-2 focus:ring-sage/20';

// ADD / EDIT APPLICATION FORM

function ApplicationForm({ onClose, onSaved, application = null }) {
  const [form, setForm] = useState(() => {
    if (!application) return { ...initialForm };

    return {
      ...initialForm,
      ...application,
      applicationDeadline: toDateInput(application.applicationDeadline),
      earlyDeadline: toDateInput(application.earlyDeadline),
      applicationFee: application.applicationFee ?? '',
      tuitionPerYear: application.tuitionPerYear ?? '',
      qsRanking: application.qsRanking ?? '',
      scholarshipAvailable: Boolean(application.scholarshipAvailable),
      city: application.city || '',
      portalUrl: application.portalUrl || '',
      notes: application.notes || '',
      currency: application.currency || 'USD',
    };
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isEditing = Boolean(application?._id);

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (
      form.earlyDeadline &&
      form.applicationDeadline &&
      form.earlyDeadline > form.applicationDeadline
    ) {
      setError('Early deadline cannot be after the application deadline.');
      return;
    }

    const payload = { ...form };

    [
      'earlyDeadline',
      'applicationFee',
      'tuitionPerYear',
      'qsRanking',
    ].forEach((key) => {
      if (payload[key] === '') {
        delete payload[key];
      }
    });

    ['applicationFee', 'tuitionPerYear', 'qsRanking'].forEach((key) => {
      if (payload[key] !== undefined) {
        payload[key] = Number(payload[key]);
      }
    });

    ['city', 'portalUrl', 'notes'].forEach((key) => {
      if (!payload[key]?.trim()) {
        delete payload[key];
      }
    });

    try {
      setSaving(true);

      if (isEditing) {
        await applicationsApi.update(application._id, payload);
      } else {
        await applicationsApi.create(payload);
      }

      await onSaved();
    } catch (err) {
      setError(
        err.message ||
          `Unable to ${isEditing ? 'update' : 'create'} this application.`
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/40 px-4 py-6 backdrop-blur-sm">
      <div className="my-auto w-full max-w-3xl rounded-2xl border border-ivory-border bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-ivory-border px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">
              University tracker
            </p>

            <h2 className="mt-1 font-serif text-2xl font-semibold">
              {isEditing ? 'Edit application' : 'Add an application'}
            </h2>

            <p className="mt-1 text-sm text-navy-muted">
              {isEditing
                ? 'Update your university and application details.'
                : 'Enter the details of the university you want to apply to.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 text-navy-muted transition hover:bg-ivory hover:text-navy disabled:opacity-50"
            aria-label="Close form"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <section>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-navy-muted">
              University details
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="University name" required>
                <input
                  className={inputClass}
                  name="universityName"
                  value={form.universityName}
                  onChange={updateField}
                  placeholder="e.g. University of Melbourne"
                  minLength={2}
                  maxLength={160}
                  required
                />
              </Field>

              <Field label="Program name" required>
                <input
                  className={inputClass}
                  name="programName"
                  value={form.programName}
                  onChange={updateField}
                  placeholder="e.g. MSc Artificial Intelligence"
                  minLength={2}
                  maxLength={160}
                  required
                />
              </Field>

              <Field label="Country" required>
                <input
                  className={inputClass}
                  name="country"
                  value={form.country}
                  onChange={updateField}
                  placeholder="e.g. Australia"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </Field>

              <Field label="City">
                <input
                  className={inputClass}
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  placeholder="e.g. Melbourne"
                  maxLength={80}
                />
              </Field>

              <Field label="Degree level">
                <select
                  className={inputClass}
                  name="degreeLevel"
                  value={form.degreeLevel}
                  onChange={updateField}
                >
                  {DEGREES.map((degree) => (
                    <option key={degree} value={degree}>
                      {degree}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Intake">
                <input
                  className={inputClass}
                  name="intake"
                  value={form.intake}
                  onChange={updateField}
                  placeholder="e.g. Fall 2027"
                  maxLength={40}
                />
              </Field>
            </div>
          </section>

          <section className="border-t border-ivory-border pt-5">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-navy-muted">
              Application planning
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Application tier">
                <select
                  className={inputClass}
                  name="tier"
                  value={form.tier}
                  onChange={updateField}
                >
                  {TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Current status">
                <select
                  className={inputClass}
                  name="status"
                  value={form.status}
                  onChange={updateField}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Application deadline" required>
                <input
                  className={inputClass}
                  type="date"
                  name="applicationDeadline"
                  value={form.applicationDeadline}
                  onChange={updateField}
                  required
                />
              </Field>

              <Field label="Early deadline">
                <input
                  className={inputClass}
                  type="date"
                  name="earlyDeadline"
                  value={form.earlyDeadline}
                  onChange={updateField}
                />
              </Field>

              <Field label="QS world ranking">
                <input
                  className={inputClass}
                  type="number"
                  name="qsRanking"
                  value={form.qsRanking}
                  onChange={updateField}
                  min="1"
                  placeholder="e.g. 45"
                />
              </Field>

              <Field label="Application portal URL">
                <input
                  className={inputClass}
                  type="url"
                  name="portalUrl"
                  value={form.portalUrl}
                  onChange={updateField}
                  placeholder="https://..."
                  maxLength={500}
                />
              </Field>
            </div>
          </section>

          <section className="border-t border-ivory-border pt-5">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-navy-muted">
              Costs and additional information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Application fee">
                <input
                  className={inputClass}
                  type="number"
                  name="applicationFee"
                  value={form.applicationFee}
                  onChange={updateField}
                  min="0"
                  step="0.01"
                  placeholder="0"
                />
              </Field>

              <Field label="Annual tuition">
                <input
                  className={inputClass}
                  type="number"
                  name="tuitionPerYear"
                  value={form.tuitionPerYear}
                  onChange={updateField}
                  min="0"
                  step="0.01"
                  placeholder="Annual tuition amount"
                />
              </Field>

              <Field label="Currency (3-letter code)">
                <input
                  className={inputClass}
                  name="currency"
                  value={form.currency}
                  onChange={updateField}
                  minLength={3}
                  maxLength={3}
                  placeholder="USD"
                />
              </Field>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-navy">
                  <input
                    type="checkbox"
                    name="scholarshipAvailable"
                    checked={form.scholarshipAvailable}
                    onChange={updateField}
                    className="h-4 w-4 rounded border-ivory-border accent-sage"
                  />
                  Scholarship available
                </label>
              </div>

              <div className="sm:col-span-2">
                <Field label="Notes">
                  <textarea
                    className={inputClass}
                    name="notes"
                    value={form.notes}
                    onChange={updateField}
                    rows={3}
                    maxLength={2000}
                    placeholder="Add requirements, reminders or other useful details..."
                  />
                </Field>
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 border-t border-ivory-border pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-ivory-border px-5 py-2.5 text-sm font-semibold text-navy transition hover:bg-ivory disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <LoaderCircle size={16} className="animate-spin" />}
              {saving
                ? 'Saving...'
                : isEditing
                  ? 'Save changes'
                  : 'Save application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// APPLICATION DETAILS MODAL

function ApplicationDetailsModal({ applicationId, onClose, onEdit }) {
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDetails() {
      try {
        setLoading(true);
        setError('');

        const response = await applicationsApi.getById(applicationId);

        if (active) {
          setApplication(response?.data?.application || null);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load application details.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDetails();

    return () => {
      active = false;
    };
  }, [applicationId]);

  const Detail = ({ label, value }) => (
    <div className="rounded-xl bg-ivory p-3">
      <p className="text-xs text-navy-muted">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-navy">
        {value || 'Not specified'}
      </p>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/40 px-4 py-6 backdrop-blur-sm">
      <div className="my-auto w-full max-w-3xl rounded-2xl border border-ivory-border bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-ivory-border p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sage-dark">
              Application profile
            </p>

            <h2 className="mt-1 font-serif text-2xl font-semibold">
              Application details
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-navy-muted hover:bg-ivory"
            aria-label="Close details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-navy-muted">
              <LoaderCircle className="animate-spin" size={22} />
              Loading application details...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          ) : application ? (
            <div className="space-y-6">
              <div>
                <h3 className="font-serif text-2xl font-semibold">
                  {application.universityName}
                </h3>

                <p className="mt-1 text-sm text-navy-muted">
                  {application.programName}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyle(application.status)}`}
                  >
                    {application.status}
                  </span>

                  <span className="rounded-full bg-sage-soft px-3 py-1.5 text-xs font-semibold text-sage-dark">
                    {application.tier || 'No tier'}
                  </span>
                </div>
              </div>

              <section>
                <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-navy-muted">
                  University information
                </h4>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Detail label="Country" value={application.country} />
                  <Detail label="City" value={application.city} />
                  <Detail label="Degree level" value={application.degreeLevel} />
                  <Detail label="Intake" value={application.intake} />

                  <Detail
                    label="QS world ranking"
                    value={
                      application.qsRanking
                        ? `#${application.qsRanking}`
                        : null
                    }
                  />

                  <Detail
                    label="Scholarship"
                    value={
                      application.scholarshipAvailable
                        ? 'Available'
                        : 'Not specified'
                    }
                  />
                </div>
              </section>

              <section>
                <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-navy-muted">
                  Deadlines and costs
                </h4>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Detail
                    label="Application deadline"
                    value={formatDate(application.applicationDeadline)}
                  />

                  <Detail
                    label="Early deadline"
                    value={formatDate(application.earlyDeadline)}
                  />

                  <Detail
                    label="Application fee"
                    value={
                      application.applicationFee != null
                        ? `${application.currency || ''} ${application.applicationFee}`
                        : null
                    }
                  />

                  <Detail
                    label="Annual tuition"
                    value={
                      application.tuitionPerYear != null
                        ? `${application.currency || ''} ${application.tuitionPerYear}`
                        : null
                    }
                  />
                </div>
              </section>

              {application.portalUrl && (
                <section>
                  <h4 className="mb-2 text-sm font-semibold uppercase tracking-wider text-navy-muted">
                    Application portal
                  </h4>

                  <a
                    href={application.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-sage-dark hover:underline"
                  >
                    Open university portal
                    <ArrowUpRight size={15} />
                  </a>
                </section>
              )}

              {application.notes && (
                <section>
                  <h4 className="mb-2 text-sm font-semibold uppercase tracking-wider text-navy-muted">
                    Notes
                  </h4>

                  <p className="whitespace-pre-wrap rounded-xl bg-ivory p-4 text-sm leading-6 text-navy">
                    {application.notes}
                  </p>
                </section>
              )}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-navy-muted">
              Application details were not found.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-ivory-border p-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-ivory-border px-5 py-2.5 text-sm font-semibold text-navy hover:bg-ivory"
          >
            Close
          </button>

          {application && (
            <button
              type="button"
              onClick={() => onEdit(application)}
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy/90"
            >
              <Pencil size={16} />
              Edit application
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// APPLICATION CARD

function ApplicationCard({ application, onView }) {
  return (
    <article className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-sage-dark">
            <GraduationCap size={22} />
          </div>

          <div className="min-w-0">
            <h3 className="truncate font-serif text-lg font-semibold">
              {application.universityName}
            </h3>

            <p className="mt-1 text-sm text-navy-muted">
              {application.programName}
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyle(application.status)}`}
        >
          {application.status}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-ivory-border pt-4">
        <div>
          <p className="text-xs text-navy-muted">Location</p>
          <p className="mt-1 text-sm font-medium">
            {[application.city, application.country]
              .filter(Boolean)
              .join(', ') || 'Not specified'}
          </p>
        </div>

        <div>
          <p className="text-xs text-navy-muted">Intake</p>
          <p className="mt-1 text-sm font-medium">
            {application.intake || 'Not specified'}
          </p>
        </div>

        <div>
          <p className="text-xs text-navy-muted">Application tier</p>
          <p className="mt-1 text-sm font-medium">
            {application.tier || 'Not specified'}
          </p>
        </div>

        <div>
          <p className="text-xs text-navy-muted">QS ranking</p>
          <p className="mt-1 text-sm font-medium">
            {application.qsRanking
              ? `#${application.qsRanking}`
              : 'Not specified'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-ivory p-3">
        <div className="flex items-center gap-2 text-navy-muted">
          <CalendarDays size={16} />
          <span className="text-xs">Application deadline</span>
        </div>

        <span className="text-sm font-semibold">
          {formatDate(application.applicationDeadline)}
        </span>
      </div>

      {application.scholarshipAvailable && (
        <p className="mt-3 text-xs font-medium text-sage-dark">
          Scholarship available
        </p>
      )}

      <div className="mt-4 border-t border-ivory-border pt-4">
        <button
          type="button"
          onClick={() => onView(application._id)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-sage-dark transition hover:text-navy"
        >
          <Eye size={16} />
          View Details
          <ArrowUpRight size={15} />
        </button>
      </div>
    </article>
  );
}

// MAIN APPLICATIONS PAGE

export default function ApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [tier, setTier] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [editingApplication, setEditingApplication] = useState(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await applicationsApi.getAll({
        search: search.trim(),
        status,
        tier,
        archived: 'false',
        sort: 'deadline',
      });

      setApplications(response?.data?.applications || []);
    } catch (err) {
      setError(err.message || 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, [search, status, tier]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleSaved = async () => {
    setShowForm(false);
    setEditingApplication(null);
    setSelectedApplicationId(null);
    await loadApplications();
  };

  const handleEdit = (application) => {
    setSelectedApplicationId(null);
    setEditingApplication(application);
  };

  return (
    <WorkspaceLayout>
      <div className="space-y-7">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">
              Your academic journey
            </p>

            <h1 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">
              Applications
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-navy-muted">
              Organize your university shortlist, track application progress
              and stay ahead of important deadlines.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingApplication(null);
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white shadow-editorial transition hover:bg-navy/90 sm:self-auto"
          >
            <Plus size={17} />
            Add application
          </button>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial">
            <p className="text-sm text-navy-muted">Active applications</p>
            <p className="mt-2 font-serif text-3xl font-semibold">
              {applications.length}
            </p>
          </div>

          <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial">
            <p className="text-sm text-navy-muted">Submitted</p>
            <p className="mt-2 font-serif text-3xl font-semibold">
              {applications.filter((item) => item.status === 'Submitted').length}
            </p>
          </div>

          <div className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial">
            <p className="text-sm text-navy-muted">Admitted</p>
            <p className="mt-2 font-serif text-3xl font-semibold">
              {applications.filter((item) => item.status === 'Admitted').length}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-ivory-border bg-white p-4 shadow-editorial">
          <div className="grid gap-3 md:grid-cols-[1fr_190px_160px_auto]">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-muted"
              />

              <input
                className={`${inputClass} pl-10`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search university, program or country..."
              />
            </div>

            <select
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              className={inputClass}
              value={tier}
              onChange={(event) => setTier(event.target.value)}
              aria-label="Filter by tier"
            >
              <option value="">All tiers</option>
              {TIERS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={loadApplications}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-ivory-border px-4 py-2.5 text-sm font-medium transition hover:bg-ivory disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
              Refresh
            </button>
          </div>
        </section>

        {error && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 text-red-700">
              <AlertCircle size={20} className="mt-0.5 shrink-0" />

              <div>
                <p className="font-semibold">
                  Applications could not be loaded
                </p>

                <p className="mt-1 text-sm">{error}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadApplications}
              className="self-start rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-2xl bg-ivory-soft"
              />
            ))}
          </div>
        ) : applications.length ? (
          <section className="grid gap-4 lg:grid-cols-2">
            {applications.map((application) => (
              <ApplicationCard
                key={application._id}
                application={application}
                onView={setSelectedApplicationId}
              />
            ))}
          </section>
        ) : !error ? (
          <section className="rounded-2xl border border-dashed border-ivory-border bg-white px-6 py-14 text-center shadow-editorial">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-soft text-sage-dark">
              <GraduationCap size={27} />
            </div>

            <h2 className="mt-5 font-serif text-2xl font-semibold">
              {search || status || tier
                ? 'No matching applications'
                : 'Your shortlist starts here'}
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-navy-muted">
              {search || status || tier
                ? 'Try changing your search or filters to find an application.'
                : 'Add your first university to start organizing deadlines, program details and application progress.'}
            </p>

            {!search && !status && !tier && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white transition hover:bg-navy/90"
              >
                <Plus size={17} />
                Add your first application
                <ArrowUpRight size={16} />
              </button>
            )}
          </section>
        ) : null}
      </div>

      {(showForm || editingApplication) && (
        <ApplicationForm
          application={editingApplication}
          onClose={() => {
            setShowForm(false);
            setEditingApplication(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {selectedApplicationId && (
        <ApplicationDetailsModal
          applicationId={selectedApplicationId}
          onClose={() => setSelectedApplicationId(null)}
          onEdit={handleEdit}
        />
      )}
    </WorkspaceLayout>
  );
}
