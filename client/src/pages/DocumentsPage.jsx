
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileText,
  FolderOpen,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  Pencil,
} from 'lucide-react';
import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { documentsApi } from '../api/documents.js';

const CATEGORIES = [
  'Academic',
  'Identity',
  'Test Score',
  'Financial',
  'Portfolio',
  'Other',
];

const STATUSES = ['Not Started', 'In Progress', 'Ready', 'Submitted'];

const EMPTY_FORM = {
  title: '',
  category: 'Academic',
  status: 'Not Started',
  isRequired: true,
  fileUrl: '',
  dueDate: '',
  notes: '',
};

const STATUS_STYLES = {
  'Not Started': 'bg-gray-100 text-gray-600',
  'In Progress': 'bg-amber-50 text-amber-700',
  Ready: 'bg-sky-50 text-sky-700',
  Submitted: 'bg-emerald-50 text-emerald-700',
};

function formatDate(value) {
  if (!value) return 'No deadline';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadDocuments = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await documentsApi.getAll();
      setDocuments(response?.data?.documents || []);
    } catch (err) {
      setError(err.message || 'Unable to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((document) => {
      const matchesSearch =
        document.title?.toLowerCase().includes(search.toLowerCase()) ||
        document.notes?.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === 'All' || document.category === categoryFilter;

      const matchesStatus =
        statusFilter === 'All' || document.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [documents, search, categoryFilter, statusFilter]);

  const stats = useMemo(() => ({
    total: documents.length,
    ready: documents.filter((doc) =>
      ['Ready', 'Submitted'].includes(doc.status)
    ).length,
    pending: documents.filter((doc) =>
      ['Not Started', 'In Progress'].includes(doc.status)
    ).length,
    submitted: documents.filter((doc) => doc.status === 'Submitted').length,
  }), [documents]);

  const progress = stats.total
    ? Math.round((stats.ready / stats.total) * 100)
    : 0;

  const openCreateModal = () => {
    setEditingDocument(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (document) => {
    setEditingDocument(document);
    setForm({
      title: document.title || '',
      category: document.category || 'Other',
      status: document.status || 'Not Started',
      isRequired: document.isRequired ?? true,
      fileUrl: document.fileUrl || '',
      dueDate: document.dueDate
        ? new Date(document.dueDate).toISOString().slice(0, 10)
        : '',
      notes: document.notes || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError('');

      const payload = {
        ...form,
        dueDate: form.dueDate || null,
        fileUrl: form.fileUrl.trim() || undefined,
        notes: form.notes.trim(),
      };

      if (editingDocument) {
        await documentsApi.update(editingDocument._id, payload);
      } else {
        await documentsApi.create(payload);
      }

      setShowModal(false);
      setForm(EMPTY_FORM);
      setEditingDocument(null);
      await loadDocuments();
    } catch (err) {
      setError(err.message || 'Unable to save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (document) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${document.title}"?`
    );

    if (!confirmed) return;

    try {
      setError('');
      await documentsApi.remove(document._id);
      await loadDocuments();
    } catch (err) {
      setError(err.message || 'Unable to delete document.');
    }
  };

  const handleSeedDefaults = async () => {
    try {
      setError('');
      setSaving(true);
      await documentsApi.seedDefaults();
      await loadDocuments();
    } catch (err) {
      setError(err.message || 'Unable to add default documents.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceLayout>
      <div className="space-y-8">
        <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-sage-dark">
              Your preparation
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              Document Manager
            </h1>
            <p className="mt-2 max-w-xl text-sm text-navy-muted">
              Organise your academic records, test scores and application
              documents in one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSeedDefaults}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl border border-ivory-border bg-white px-4 py-3 text-sm font-medium transition hover:bg-ivory disabled:opacity-50"
            >
              <RefreshCw size={16} />
              Add checklist
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-medium text-white transition hover:bg-navy/90"
            >
              <Plus size={17} />
              Add document
            </button>
          </div>
        </section>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Total documents', value: stats.total, icon: FolderOpen },
            { label: 'Ready to use', value: stats.ready, icon: CheckCircle2 },
            { label: 'Pending', value: stats.pending, icon: Clock3 },
            { label: 'Submitted', value: stats.submitted, icon: FileText },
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
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Preparation progress</h2>
              <p className="mt-1 text-sm text-navy-muted">
                Documents marked Ready or Submitted
              </p>
            </div>
            <p className="text-2xl font-semibold text-sage-dark">
              {progress}%
            </p>
          </div>

          <div className="mt-5 h-3 overflow-hidden rounded-full bg-ivory">
            <div
              className="h-full rounded-full bg-sage transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-navy-muted">
            {stats.ready} of {stats.total} documents completed
          </p>
        </section>

        <section className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-2xl font-semibold">Your documents</h2>
              <p className="mt-1 text-sm text-navy-muted">
                Manage and track every document.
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
                  placeholder="Search documents..."
                  className="w-full rounded-xl border border-ivory-border bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-sage sm:w-56"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="rounded-xl border border-ivory-border bg-white px-3 py-2.5 text-sm outline-none focus:border-sage"
              >
                <option value="All">All categories</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-ivory-border bg-white px-3 py-2.5 text-sm outline-none focus:border-sage"
              >
                <option value="All">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center rounded-2xl border border-ivory-border bg-white py-16">
              <LoaderCircle className="animate-spin text-sage-dark" size={28} />
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ivory-border bg-white px-6 py-16 text-center">
              <FolderOpen size={36} className="mx-auto text-sage-dark" />
              <h3 className="mt-4 text-xl font-semibold">
                No documents found
              </h3>
              <p className="mt-2 text-sm text-navy-muted">
                Add a document or use the default checklist to get started.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-5 rounded-xl bg-navy px-5 py-3 text-sm font-medium text-white"
              >
                Add your first document
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredDocuments.map((document) => (
                <article
                  key={document._id}
                  className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial transition hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-soft text-sage-dark">
                      <FileText size={21} />
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        STATUS_STYLES[document.status] ||
                        'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {document.status}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-semibold">
                    {document.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-navy-muted">
                    <span>{document.category}</span>
                    <span>•</span>
                    <span>{document.isRequired ? 'Required' : 'Optional'}</span>
                  </div>

                  {document.notes && (
                    <p className="mt-3 line-clamp-2 text-sm text-navy-muted">
                      {document.notes}
                    </p>
                  )}

                  <div className="mt-4 border-t border-ivory-border pt-4">
                    <p className="text-xs text-navy-muted">
                      Due date: {formatDate(document.dueDate)}
                    </p>

                    {document.fileUrl && (
                      <a
                        href={document.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-sm font-medium text-sage-dark underline"
                      >
                        View attached file
                      </a>
                    )}

                    <div className="mt-4 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(document)}
                        className="inline-flex items-center gap-2 rounded-lg border border-ivory-border px-3 py-2 text-xs font-medium transition hover:bg-ivory"
                      >
                        <Pencil size={14} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(document)}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/40 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">
                  {editingDocument ? 'Edit document' : 'Add document'}
                </h2>
                <p className="mt-1 text-sm text-navy-muted">
                  Enter your document details below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-2 text-navy-muted hover:bg-ivory"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Document title *
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={140}
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="e.g. Academic Transcripts"
                  className="w-full rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(event) =>
                      setForm({ ...form, category: event.target.value })
                    }
                    className="w-full rounded-xl border border-ivory-border bg-white px-3 py-3 text-sm outline-none focus:border-sage"
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({ ...form, status: event.target.value })
                    }
                    className="w-full rounded-xl border border-ivory-border bg-white px-3 py-3 text-sm outline-none focus:border-sage"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  File URL
                </label>
                <input
                  type="url"
                  value={form.fileUrl}
                  onChange={(event) =>
                    setForm({ ...form, fileUrl: event.target.value })
                  }
                  placeholder="https://example.com/document.pdf"
                  className="w-full rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                />
                <p className="mt-1 text-xs text-navy-muted">
                  Paste a link to an already uploaded file. Direct file uploads
                  are not enabled yet.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Due date
                </label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(event) =>
                    setForm({ ...form, dueDate: event.target.value })
                  }
                  className="w-full rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.notes}
                  onChange={(event) =>
                    setForm({ ...form, notes: event.target.value })
                  }
                  placeholder="Add any important details..."
                  className="w-full resize-none rounded-xl border border-ivory-border px-4 py-3 text-sm outline-none focus:border-sage"
                />
              </div>

              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.isRequired}
                  onChange={(event) =>
                    setForm({ ...form, isRequired: event.target.checked })
                  }
                  className="h-4 w-4 accent-sage-dark"
                />
                This is a required document
              </label>

              <div className="flex justify-end gap-3 border-t border-ivory-border pt-5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-ivory-border px-5 py-3 text-sm font-medium hover:bg-ivory"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-medium text-white hover:bg-navy/90 disabled:opacity-50"
                >
                  {saving && <LoaderCircle size={16} className="animate-spin" />}
                  {editingDocument ? 'Save changes' : 'Create document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
