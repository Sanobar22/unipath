
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { sopApi } from '../api/sop.js';
import { applicationsApi } from '../api/applications.js';

const STATUSES = [
  'Brainstorming',
  'First Draft',
  'Under Review',
  'Finalized',
  'Submitted',
];

const STATUS_STYLES = {
  Brainstorming: 'bg-gray-100 text-gray-600',
  'First Draft': 'bg-sky-50 text-sky-700',
  'Under Review': 'bg-amber-50 text-amber-700',
  Finalized: 'bg-emerald-50 text-emerald-700',
  Submitted: 'bg-sage-soft text-sage-dark',
};

const EMPTY_FORM = {
  title: '',
  applicationId: '',
  version: 'v1.0',
  status: 'Brainstorming',
  content: '',
  targetWordLimit: 1000,
  feedbackNotes: '',
  externalDocUrl: '',
};

function countWords(value = '') {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function getApplicationName(application) {
  if (!application) return 'Master SOP';
  return [
    application.universityName,
    application.programName,
  ].filter(Boolean).join(' — ') || 'Linked application';
}

export default function SopManagerPage() {
  const [drafts, setDrafts] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showEditor, setShowEditor] = useState(false);
  const [editingDraft, setEditingDraft] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const [sopResponse, applicationResponse] = await Promise.all([
        sopApi.getAll(),
        applicationsApi.getAll({ archived: 'false' }),
      ]);

      setDrafts(sopResponse?.data?.sopDrafts || []);
      setApplications(applicationResponse?.data?.applications || []);
    } catch (err) {
      setError(err.message || 'Unable to load SOP drafts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredDrafts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return drafts.filter((draft) => {
      const matchesSearch =
        !term ||
        draft.title?.toLowerCase().includes(term) ||
        draft.content?.toLowerCase().includes(term) ||
        draft.feedbackNotes?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === 'All' || draft.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [drafts, search, statusFilter]);

  const stats = useMemo(() => ({
    total: drafts.length,
    inProgress: drafts.filter((draft) =>
      ['Brainstorming', 'First Draft', 'Under Review'].includes(draft.status)
    ).length,
    finalized: drafts.filter((draft) => draft.status === 'Finalized').length,
    submitted: drafts.filter((draft) => draft.status === 'Submitted').length,
  }), [drafts]);

  const liveWordCount = countWords(form.content);
  const target = Number(form.targetWordLimit) || 1000;
  const progress = Math.min(100, Math.round((liveWordCount / target) * 100));

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openCreateEditor = () => {
    setEditingDraft(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowEditor(true);
  };

  const openEditEditor = (draft) => {
    setEditingDraft(draft);
    setForm({
      title: draft.title || '',
      applicationId:
        typeof draft.applicationId === 'object'
          ? draft.applicationId?._id || ''
          : draft.applicationId || '',
      version: draft.version || 'v1.0',
      status: draft.status || 'Brainstorming',
      content: draft.content || '',
      targetWordLimit: draft.targetWordLimit || 1000,
      feedbackNotes: draft.feedbackNotes || '',
      externalDocUrl: draft.externalDocUrl || '',
    });
    setError('');
    setShowEditor(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError('');

      const payload = {
        title: form.title.trim(),
        applicationId: form.applicationId || null,
        version: form.version.trim() || 'v1.0',
        status: form.status,
        content: form.content,
        targetWordLimit: Number(form.targetWordLimit),
        feedbackNotes: form.feedbackNotes.trim(),
        externalDocUrl: form.externalDocUrl.trim(),
      };

      if (editingDraft) {
        await sopApi.update(editingDraft._id, payload);
      } else {
        await sopApi.create(payload);
      }

      setShowEditor(false);
      setEditingDraft(null);
      setForm(EMPTY_FORM);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to save SOP draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (draft) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${draft.title}"?`
    );

    if (!confirmed) return;

    try {
      setError('');
      await sopApi.remove(draft._id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to delete SOP draft.');
    }
  };

  return (
    <WorkspaceLayout>
      <div className="space-y-8">
        <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-sage-dark">
              Your application essays
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              SOP Manager
            </h1>
            <p className="mt-2 max-w-xl text-sm text-navy-muted">
              Write, organise and refine your Statements of Purpose for every
              university application.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateEditor}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-medium text-white transition hover:bg-navy/90"
          >
            <Plus size={17} />
            New SOP draft
          </button>
        </section>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Total drafts', value: stats.total, icon: FileText },
            { label: 'In progress', value: stats.inProgress, icon: Clock3 },
            { label: 'Finalized', value: stats.finalized, icon: CheckCircle2 },
            { label: 'Submitted', value: stats.submitted, icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-navy-muted">{item.label}</p>
                  <Icon size={19} className="text-sage-dark" />
                </div>
                <p className="mt-3 text-3xl font-semibold">{item.value}</p>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-ivory-border bg-white p-6 shadow-editorial">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold">Your SOP workspace</h2>
              <p className="mt-1 text-sm text-navy-muted">
                Keep a master essay and create tailored versions for individual universities.
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm text-sage-dark">
              <Target size={18} />
              <span>{stats.total} saved {stats.total === 1 ? 'draft' : 'drafts'}</span>
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-2xl font-semibold">Your drafts</h2>
              <p className="mt-1 text-sm text-navy-muted">
                Open a draft to continue writing or updating it.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-muted"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search SOP drafts..."
                  className="w-full rounded-xl border border-ivory-border bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-sage sm:w-60"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-ivory-border bg-white px-3 py-2.5 text-sm outline-none focus:border-sage"
              >
                <option value="All">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center rounded-2xl border border-ivory-border bg-white py-16">
              <LoaderCircle className="animate-spin text-sage-dark" size={28} />
            </div>
          ) : filteredDrafts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ivory-border bg-white px-6 py-16 text-center">
              <FileText size={36} className="mx-auto text-sage-dark" />
              <h3 className="mt-4 text-xl font-semibold">
                {drafts.length === 0 ? 'Start your first SOP' : 'No drafts found'}
              </h3>
              <p className="mt-2 text-sm text-navy-muted">
                {drafts.length === 0
                  ? 'Create a master Statement of Purpose or link a draft to a university application.'
                  : 'Try another search term or status filter.'}
              </p>
              <button
                type="button"
                onClick={openCreateEditor}
                className="mt-5 rounded-xl bg-navy px-5 py-3 text-sm font-medium text-white"
              >
                Create an SOP draft
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredDrafts.map((draft) => {
                const words = draft.wordCount ?? countWords(draft.content);
                const limit = draft.targetWordLimit || 1000;
                const draftProgress = Math.min(100, Math.round((words / limit) * 100));
                const linkedApplication =
                  typeof draft.applicationId === 'object'
                    ? draft.applicationId
                    : null;

                return (
                  <article
                    key={draft._id}
                    className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial transition hover:-translate-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-soft text-sage-dark">
                        <FileText size={21} />
                      </div>
                      <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${STATUS_STYLES[draft.status] || 'bg-gray-100 text-gray-600'}`}>
                        {draft.status}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-semibold">{draft.title}</h3>
                    <p className="mt-1 text-xs text-navy-muted">
                      {getApplicationName(linkedApplication)}
                    </p>

                    <div className="mt-4 flex items-center justify-between text-xs text-navy-muted">
                      <span>{words.toLocaleString()} words</span>
                      <span>Target: {limit.toLocaleString()}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-ivory">
                      <div
                        className="h-full rounded-full bg-sage transition-all"
                        style={{ width: `${draftProgress}%` }}
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-ivory-border pt-4">
                      <span className="text-xs text-navy-muted">
                        Version {draft.version || 'v1.0'}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditEditor(draft)}
                          className="inline-flex items-center gap-2 rounded-lg border border-ivory-border px-3 py-2 text-xs font-medium transition hover:bg-ivory"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(draft)}
                          className="inline-flex items-center gap-2 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {showEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/40 p-3 backdrop-blur-sm sm:p-5">
          <div className="my-auto w-full max-w-5xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-sage-dark">
                  SOP writing workspace
                </p>
                <h2 className="mt-1 text-2xl font-semibold">
                  {editingDraft ? 'Edit SOP draft' : 'Create SOP draft'}
                </h2>
                <p className="mt-1 text-sm text-navy-muted">
                  Your changes are saved when you click Save draft.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="rounded-lg p-2 text-navy-muted hover:bg-ivory"
                aria-label="Close editor"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    SOP title *
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    value={form.title}
                    onChange={(event) => updateField('title', event.target.value)}
                    placeholder="e.g. Master's in Artificial Intelligence"
                    className="w-full rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Link to university application
                  </label>
                  <select
                    value={form.applicationId}
                    onChange={(event) => updateField('applicationId', event.target.value)}
                    className="w-full rounded-xl border border-ivory-border bg-white px-3 py-3 text-sm outline-none focus:border-sage"
                  >
                    <option value="">Master SOP (not linked)</option>
                    {applications.map((application) => (
                      <option key={application._id} value={application._id}>
                        {getApplicationName(application)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">Status</label>
                  <select
                    value={form.status}
                    onChange={(event) => updateField('status', event.target.value)}
                    className="w-full rounded-xl border border-ivory-border bg-white px-3 py-3 text-sm outline-none focus:border-sage"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">Version</label>
                  <input
                    value={form.version}
                    maxLength={30}
                    onChange={(event) => updateField('version', event.target.value)}
                    placeholder="v1.0"
                    className="w-full rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium">Statement of Purpose</label>
                  <div className="flex items-center gap-3 text-xs text-navy-muted">
                    <span>{liveWordCount.toLocaleString()} words</span>
                    <span>/</span>
                    <label className="flex items-center gap-2">
                      Target
                      <input
                        type="number"
                        min="50"
                        max="10000"
                        required
                        value={form.targetWordLimit}
                        onChange={(event) => updateField('targetWordLimit', event.target.value)}
                        className="w-24 rounded-lg border border-ivory-border px-2 py-1.5 text-sm outline-none focus:border-sage"
                      />
                    </label>
                  </div>
                </div>

                <textarea
                  rows={15}
                  maxLength={100000}
                  value={form.content}
                  onChange={(event) => updateField('content', event.target.value)}
                  placeholder="Begin writing your Statement of Purpose here...

Consider covering:
• Your academic background and interests
• Relevant projects, research and experience
• Why you chose this programme
• Why this university is the right fit
• Your future goals and intended impact"
                  className="w-full resize-y rounded-xl border border-ivory-border px-4 py-4 text-sm leading-7 outline-none focus:border-sage"
                />

                <div className="mt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-ivory">
                    <div
                      className="h-full rounded-full bg-sage transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-navy-muted">
                    <span>{progress}% of target reached</span>
                    <span>
                      {Math.max(0, target - liveWordCount).toLocaleString()} words to target
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Feedback and revision notes
                  </label>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={form.feedbackNotes}
                    onChange={(event) => updateField('feedbackNotes', event.target.value)}
                    placeholder="Add feedback from your mentor or notes for your next revision..."
                    className="w-full resize-y rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                  />
                  <p className="mt-1 text-right text-xs text-navy-muted">
                    {form.feedbackNotes.length}/2000
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    External document link
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    value={form.externalDocUrl}
                    onChange={(event) => updateField('externalDocUrl', event.target.value)}
                    placeholder="https://docs.google.com/..."
                    className="w-full rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                  />
                  <p className="mt-2 text-xs text-navy-muted">
                    Optional. Link a Google Doc or another online document.
                  </p>
                  {editingDraft?.externalDocUrl && (
                    <a
                      href={editingDraft.externalDocUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-sage-dark underline"
                    >
                      Open existing document <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-ivory-border pt-5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="rounded-xl border border-ivory-border px-5 py-3 text-sm font-medium hover:bg-ivory"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-6 py-3 text-sm font-medium text-white hover:bg-navy/90 disabled:opacity-50"
                >
                  {saving && <LoaderCircle size={16} className="animate-spin" />}
                  {editingDraft ? 'Save changes' : 'Save draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
