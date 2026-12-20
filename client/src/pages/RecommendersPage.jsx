import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookUser,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  LoaderCircle,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserRound,
  Users,
  X,
  Pencil,
} from 'lucide-react';
import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { recommendersApi } from '../api/recommenders.js';
import { applicationsApi } from '../api/applications.js';

const STATUSES = [
  'Not Requested',
  'Requested',
  'Reminded',
  'Submitted',
  'Waived',
];

const inputClass =
  'w-full rounded-xl border border-ivory-border bg-white px-3.5 py-2.5 text-sm text-navy outline-none transition placeholder:text-navy-muted/60 focus:border-sage focus:ring-2 focus:ring-sage/20';

const emptyContact = {
  name: '',
  title: '',
  organization: '',
  email: '',
  relationship: '',
};

const emptyRequest = {
  applicationId: '',
  recommenderId: '',
  status: 'Not Requested',
  dueDate: '',
  notes: '',
};

function getApplicationName(request) {
  const application = request.applicationId || request.application;
  if (!application) return 'Application';
  return `${application.universityName || 'University'} — ${application.programName || 'Program'}`;
}

function getRecommenderName(request) {
  const recommender = request.recommenderId || request.recommender;
  return recommender?.name || 'Recommender';
}

function formatDate(value) {
  if (!value) return 'Not set';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getStatusStyle(status) {
  const styles = {
    Submitted: 'bg-emerald-50 text-emerald-700',
    Requested: 'bg-blue-50 text-blue-700',
    Reminded: 'bg-amber-50 text-amber-700',
    Waived: 'bg-slate-100 text-slate-600',
    'Not Requested': 'bg-ivory text-navy-muted',
  };

  return styles[status] || 'bg-ivory text-navy-muted';
}

function Field({ label, children, required = false }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-navy">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-ivory-border bg-white shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-ivory-border bg-white px-6 py-4">
          <h2 className="font-serif text-xl font-semibold text-navy">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-navy-muted transition hover:bg-ivory hover:text-navy"
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(status)}`}
    >
      {status}
    </span>
  );
}

export default function RecommendersPage() {
  const [recommenders, setRecommenders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [applications, setApplications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [requestStatus, setRequestStatus] = useState('');

  const [modal, setModal] = useState('');
  const [editingContact, setEditingContact] = useState(null);
  const [editingRequest, setEditingRequest] = useState(null);

  const [contactForm, setContactForm] = useState(emptyContact);
  const [requestForm, setRequestForm] = useState(emptyRequest);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [contactResponse, requestResponse, applicationResponse] =
        await Promise.all([
          recommendersApi.getAll({ search: search.trim() }),
          recommendersApi.getRequests(
            requestStatus ? { status: requestStatus } : {},
          ),
          applicationsApi.getAll({
            archived: 'false',
            sort: 'deadline',
          }),
        ]);

      setRecommenders(contactResponse?.data?.recommenders || []);
      setRequests(requestResponse?.data?.recommendationRequests || []);
      setApplications(applicationResponse?.data?.applications || []);
    } catch (err) {
      setError(err.message || 'Unable to load recommender information.');
    } finally {
      setLoading(false);
    }
  }, [search, requestStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(
    () => ({
      contacts: recommenders.length,
      total: requests.length,
      submitted: requests.filter((item) => item.status === 'Submitted').length,
      pending: requests.filter(
        (item) =>
          item.status === 'Requested' || item.status === 'Reminded',
      ).length,
    }),
    [recommenders, requests],
  );

  const openCreateContact = () => {
    setEditingContact(null);
    setContactForm(emptyContact);
    setModal('contact');
    setError('');
    setNotice('');
  };

  const openEditContact = (contact) => {
    setEditingContact(contact);
    setContactForm({
      name: contact.name || '',
      title: contact.title || '',
      organization: contact.organization || '',
      email: contact.email || '',
      relationship: contact.relationship || '',
    });
    setModal('contact');
    setError('');
    setNotice('');
  };

  const openCreateRequest = () => {
    setEditingRequest(null);
    setRequestForm({
      ...emptyRequest,
      recommenderId: recommenders[0]?._id || '',
      applicationId: applications[0]?._id || '',
    });
    setModal('request');
    setError('');
    setNotice('');
  };

  const openEditRequest = (request) => {
    setEditingRequest(request);
    setRequestForm({
      applicationId:
        request.applicationId?._id || request.applicationId || '',
      recommenderId:
        request.recommenderId?._id || request.recommenderId || '',
      status: request.status || 'Not Requested',
      dueDate: request.dueDate
        ? new Date(request.dueDate).toISOString().slice(0, 10)
        : '',
      notes: request.notes || '',
    });
    setModal('request');
    setError('');
    setNotice('');
  };

  const closeModal = () => {
    if (saving) return;
    setModal('');
    setEditingContact(null);
    setEditingRequest(null);
  };

  const saveContact = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload = {
        name: contactForm.name.trim(),
        title: contactForm.title.trim(),
        organization: contactForm.organization.trim(),
        email: contactForm.email.trim(),
        relationship: contactForm.relationship.trim(),
      };

      if (editingContact) {
        await recommendersApi.update(editingContact._id, payload);
        setNotice('Recommender details updated successfully.');
      } else {
        await recommendersApi.create(payload);
        setNotice('Recommender added successfully.');
      }

      setModal('');
      setEditingContact(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to save recommender.');
    } finally {
      setSaving(false);
    }
  };

  const deleteContact = async (contact) => {
    const confirmed = window.confirm(
      `Delete ${contact.name}? If this recommender has linked requests, you will be asked to confirm deleting those too.`,
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await recommendersApi.remove(contact._id, false);
      setNotice('Recommender deleted.');
      await loadData();
    } catch (err) {
      if (err.status === 409) {
        const cascadeConfirmed = window.confirm(
          'This recommender has linked recommendation requests. Delete the contact AND all linked requests?',
        );

        if (!cascadeConfirmed) return;

        try {
          await recommendersApi.remove(contact._id, true);
          setNotice('Recommender and linked requests deleted.');
          await loadData();
        } catch (cascadeError) {
          setError(cascadeError.message || 'Unable to delete recommender.');
        }
      } else {
        setError(err.message || 'Unable to delete recommender.');
      }
    }
  };

  const saveRequest = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload = {
        applicationId: requestForm.applicationId,
        recommenderId: requestForm.recommenderId,
        status: requestForm.status,
        dueDate: requestForm.dueDate || null,
        notes: requestForm.notes.trim(),
      };

      if (editingRequest) {
        await recommendersApi.updateRequest(editingRequest._id, {
          status: payload.status,
          dueDate: payload.dueDate,
          notes: payload.notes,
        });
        setNotice('Recommendation request updated.');
      } else {
        await recommendersApi.createRequest(payload);
        setNotice('Recommendation request created.');
      }

      setModal('');
      setEditingRequest(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to save recommendation request.');
    } finally {
      setSaving(false);
    }
  };

  const updateRequestStatus = async (request, status) => {
    setError('');
    setNotice('');

    try {
      await recommendersApi.updateRequest(request._id, { status });
      setNotice('Recommendation status updated.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to update status.');
    }
  };

  const logReminder = async (request) => {
    setError('');
    setNotice('');

    try {
      await recommendersApi.logReminder(request._id);
      setNotice('Reminder logged successfully.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to log reminder.');
    }
  };

  const deleteRequest = async (request) => {
    const confirmed = window.confirm(
      'Delete this recommendation request?',
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await recommendersApi.removeRequest(request._id);
      setNotice('Recommendation request deleted.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to delete request.');
    }
  };

  return (
    <WorkspaceLayout>
      <div className="mx-auto max-w-7xl space-y-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-sage-700">
              <Users size={16} />
              Application workspace
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
              Recommenders
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-navy-muted">
              Manage your recommenders and keep track of recommendation
              letters for your university applications.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-ivory-border bg-white px-4 py-2.5 text-sm font-medium text-navy transition hover:bg-ivory disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={openCreateContact}
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-navy/90"
            >
              <Plus size={17} />
              Add recommender
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && !error && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <Check size={17} />
            {notice}
            <button
              type="button"
              onClick={() => setNotice('')}
              className="ml-auto"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: 'Recommenders',
              value: stats.contacts,
              icon: Users,
              detail: 'Saved contacts',
            },
            {
              label: 'Total requests',
              value: stats.total,
              icon: FileText,
              detail: 'Letters tracked',
            },
            {
              label: 'Submitted',
              value: stats.submitted,
              icon: Check,
              detail: 'Completed letters',
            },
            {
              label: 'Awaiting response',
              value: stats.pending,
              icon: Clock3,
              detail: 'Requested or reminded',
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-ivory-border bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-navy-muted sm:text-sm">
                    {item.label}
                  </span>
                  <span className="rounded-xl bg-sage/10 p-2 text-sage-700">
                    <Icon size={17} />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold tabular-nums text-navy">
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-navy-muted">{item.detail}</p>
              </div>
            );
          })}
        </div>

        <section className="overflow-hidden rounded-2xl border border-ivory-border bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-ivory-border p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <BookUser size={19} className="text-sage-700" />
                <h2 className="font-serif text-xl font-semibold text-navy">
                  Your recommenders
                </h2>
              </div>
              <p className="mt-1 text-sm text-navy-muted">
                Keep your professors and professional references organised.
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-muted"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search recommenders..."
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 p-12 text-sm text-navy-muted">
              <LoaderCircle size={20} className="animate-spin" />
              Loading recommenders...
            </div>
          ) : recommenders.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage/10 text-sage-700">
                <UserRound size={25} />
              </div>
              <h3 className="mt-4 font-serif text-lg font-semibold text-navy">
                No recommenders yet
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-navy-muted">
                Add a professor, mentor, or manager who can support your
                university applications with a recommendation letter.
              </p>
              <button
                type="button"
                onClick={openCreateContact}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy/90"
              >
                <Plus size={16} />
                Add your first recommender
              </button>
            </div>
          ) : (
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {recommenders.map((contact) => (
                <article
                  key={contact._id}
                  className="rounded-xl border border-ivory-border p-4 transition hover:border-sage/50 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage/10 font-serif text-lg font-semibold text-sage-700">
                        {(contact.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-navy">
                          {contact.name}
                        </h3>
                        <p className="truncate text-xs text-navy-muted">
                          {contact.title || 'Recommender'}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => openEditContact(contact)}
                        className="rounded-lg p-2 text-navy-muted hover:bg-ivory hover:text-navy"
                        aria-label={`Edit ${contact.name}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteContact(contact)}
                        className="rounded-lg p-2 text-navy-muted hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${contact.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-navy-muted">
                    {contact.organization && (
                      <p className="truncate">{contact.organization}</p>
                    )}
                    {contact.email && (
                      <p className="flex items-center gap-2 truncate">
                        <Mail size={14} className="shrink-0" />
                        {contact.email}
                      </p>
                    )}
                    {contact.relationship && (
                      <p className="truncate text-xs">
                        Relationship: {contact.relationship}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 border-t border-ivory-border pt-3 text-xs text-navy-muted">
                    {contact.requestCount || 0} linked request
                    {(contact.requestCount || 0) === 1 ? '' : 's'}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-ivory-border bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-ivory-border p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <FileText size={19} className="text-sage-700" />
                <h2 className="font-serif text-xl font-semibold text-navy">
                  Recommendation letter tracker
                </h2>
              </div>
              <p className="mt-1 text-sm text-navy-muted">
                Track each letter against its university application.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={requestStatus}
                onChange={(event) => setRequestStatus(event.target.value)}
                className={`${inputClass} min-w-40 sm:w-auto`}
              >
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={openCreateRequest}
                disabled={!recommenders.length || !applications.length}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sage-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={16} />
                New request
              </button>
            </div>
          </div>

          {!recommenders.length || !applications.length ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-navy">
                {!recommenders.length
                  ? 'Add a recommender before creating a request.'
                  : 'Add an application before creating a request.'}
              </p>
              <p className="mt-1 text-sm text-navy-muted">
                You need both an application and a recommender to track a
                recommendation letter.
              </p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center gap-3 p-12 text-sm text-navy-muted">
              <LoaderCircle size={20} className="animate-spin" />
              Loading requests...
            </div>
          ) : requests.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage/10 text-sage-700">
                <Send size={24} />
              </div>
              <h3 className="mt-4 font-serif text-lg font-semibold text-navy">
                No recommendation requests
              </h3>
              <p className="mt-2 text-sm text-navy-muted">
                Create a request to start tracking a recommendation letter.
              </p>
              <button
                type="button"
                onClick={openCreateRequest}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy/90"
              >
                <Plus size={16} />
                Create request
              </button>
            </div>
          ) : (
            <div className="divide-y divide-ivory-border">
              {requests.map((request) => (
                <article
                  key={request._id}
                  className="flex flex-col gap-4 p-5 transition hover:bg-ivory/30 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-navy">
                        {getRecommenderName(request)}
                      </h3>
                      <StatusBadge status={request.status} />
                    </div>

                    <p className="mt-1 text-sm text-navy-muted">
                      {getApplicationName(request)}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-navy-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={14} />
                        Due: {formatDate(request.dueDate)}
                      </span>
                      <span>
                        Reminders: {request.reminderCount || 0}
                      </span>
                    </div>

                    {request.notes && (
                      <p className="mt-2 line-clamp-2 text-xs text-navy-muted">
                        {request.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <select
                      aria-label="Update recommendation status"
                      value={request.status}
                      onChange={(event) =>
                        updateRequestStatus(request, event.target.value)
                      }
                      className="rounded-lg border border-ivory-border bg-white px-3 py-2 text-xs font-medium text-navy outline-none focus:border-sage"
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => logReminder(request)}
                      disabled={
                        request.status === 'Submitted' ||
                        request.status === 'Waived'
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ivory-border px-3 py-2 text-xs font-semibold text-navy transition hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-40"
                      title="Log a reminder; this does not send an email"
                    >
                      <Send size={13} />
                      Remind
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditRequest(request)}
                      className="rounded-lg border border-ivory-border p-2 text-navy-muted hover:bg-ivory hover:text-navy"
                      aria-label="Edit request"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteRequest(request)}
                      className="rounded-lg border border-ivory-border p-2 text-navy-muted hover:bg-red-50 hover:text-red-600"
                      aria-label="Delete request"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {modal === 'contact' && (
        <Modal
          title={editingContact ? 'Edit recommender' : 'Add recommender'}
          onClose={closeModal}
        >
          <form onSubmit={saveContact} className="space-y-4">
            <Field label="Full name" required>
              <input
                required
                minLength={2}
                maxLength={120}
                value={contactForm.name}
                onChange={(event) =>
                  setContactForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="e.g. Dr. A. Sharma"
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Job title / designation">
                <input
                  maxLength={120}
                  value={contactForm.title}
                  onChange={(event) =>
                    setContactForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="e.g. Assistant Professor"
                  className={inputClass}
                />
              </Field>

              <Field label="Organization">
                <input
                  maxLength={160}
                  value={contactForm.organization}
                  onChange={(event) =>
                    setContactForm((current) => ({
                      ...current,
                      organization: event.target.value,
                    }))
                  }
                  placeholder="University or company"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Email address">
              <input
                type="email"
                value={contactForm.email}
                onChange={(event) =>
                  setContactForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                placeholder="name@example.com"
                className={inputClass}
              />
            </Field>

            <Field label="Your relationship">
              <input
                maxLength={120}
                value={contactForm.relationship}
                onChange={(event) =>
                  setContactForm((current) => ({
                    ...current,
                    relationship: event.target.value,
                  }))
                }
                placeholder="e.g. Project guide, professor, manager"
                className={inputClass}
              />
            </Field>

            <div className="flex justify-end gap-2 border-t border-ivory-border pt-4">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-ivory-border px-4 py-2.5 text-sm font-medium text-navy hover:bg-ivory"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy/90 disabled:opacity-50"
              >
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {editingContact ? 'Save changes' : 'Add recommender'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'request' && (
        <Modal
          title={
            editingRequest
              ? 'Edit recommendation request'
              : 'New recommendation request'
          }
          onClose={closeModal}
        >
          <form onSubmit={saveRequest} className="space-y-4">
            <Field label="University application" required>
              <select
                required
                value={requestForm.applicationId}
                onChange={(event) =>
                  setRequestForm((current) => ({
                    ...current,
                    applicationId: event.target.value,
                  }))
                }
                disabled={Boolean(editingRequest)}
                className={inputClass}
              >
                <option value="">Select an application</option>
                {applications.map((application) => (
                  <option key={application._id} value={application._id}>
                    {application.universityName} — {application.programName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Recommender" required>
              <select
                required
                value={requestForm.recommenderId}
                onChange={(event) =>
                  setRequestForm((current) => ({
                    ...current,
                    recommenderId: event.target.value,
                  }))
                }
                disabled={Boolean(editingRequest)}
                className={inputClass}
              >
                <option value="">Select a recommender</option>
                {recommenders.map((contact) => (
                  <option key={contact._id} value={contact._id}>
                    {contact.name}
                    {contact.organization ? ` — ${contact.organization}` : ''}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status">
                <select
                  value={requestForm.status}
                  onChange={(event) =>
                    setRequestForm((current) => ({
                      ...current,
                      status: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Due date">
                <input
                  type="date"
                  value={requestForm.dueDate}
                  onChange={(event) =>
                    setRequestForm((current) => ({
                      ...current,
                      dueDate: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Notes">
              <textarea
                rows={3}
                maxLength={1000}
                value={requestForm.notes}
                onChange={(event) =>
                  setRequestForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Add context, instructions, or follow-up details..."
                className={inputClass}
              />
            </Field>

            <div className="flex justify-end gap-2 border-t border-ivory-border pt-4">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-ivory-border px-4 py-2.5 text-sm font-medium text-navy hover:bg-ivory"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  !requestForm.applicationId ||
                  !requestForm.recommenderId
                }
                className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy/90 disabled:opacity-50"
              >
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {editingRequest ? 'Save changes' : 'Create request'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </WorkspaceLayout>
  );
}