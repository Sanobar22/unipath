
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  GraduationCap,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';

import WorkspaceLayout from '../components/layout/WorkspaceLayout.jsx';
import { scholarshipsApi } from '../api/scholarships.js';

const SCHOLARSHIP_TYPES = [
  'Merit-Based',
  'Need-Based',
  'Research',
  'Government',
  'University',
  'Country-Specific',
  'Other',
];

const STATUSES = [
  'Saved',
  'Planning',
  'Applying',
  'Submitted',
  'Awarded',
  'Rejected',
  'Not Eligible',
];

const DEGREE_LEVELS = [
  'Bachelors',
  'Masters',
  'PhD',
  'Postgraduate',
];

const EMPTY_FORM = {
  name: '',
  provider: '',
  country: '',
  description: '',
  scholarshipType: 'Merit-Based',
  degreeLevels: ['Masters'],
  fundingAmount: '',
  currency: 'INR',
  fundingCoverage: '',
  deadline: '',
  officialUrl: '',
  eligibilityText: '',
  requiredDocumentsText: '',
  isActive: true,
  status: 'Saved',
  notes: '',
};

const STATUS_STYLES = {
  Saved: 'bg-gray-100 text-gray-700',
  Planning: 'bg-sky-50 text-sky-700',
  Applying: 'bg-amber-50 text-amber-700',
  Submitted: 'bg-indigo-50 text-indigo-700',
  Awarded: 'bg-emerald-50 text-emerald-700',
  Rejected: 'bg-red-50 text-red-700',
  'Not Eligible': 'bg-gray-100 text-gray-500',
};

const inputClass =
  'w-full rounded-xl border border-ivory-border bg-white px-4 py-3 text-sm outline-none focus:border-sage';

function formatDate(value) {
  if (!value) return 'No deadline';

  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatFunding(amount, currency = 'INR') {
  if (amount === undefined || amount === null || amount === '') {
    return 'Not specified';
  }

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

function parseLines(value) {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

function getDateInput(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toISOString().slice(0, 10);
}

export default function ScholarshipsPage() {
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');

  const [showModal, setShowModal] = useState(false);
  const [editingScholarship, setEditingScholarship] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadScholarships = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await scholarshipsApi.getAll();

      setScholarships(response?.data?.scholarships || []);
    } catch (err) {
      setError(err.message || 'Unable to load scholarships.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScholarships();
  }, [loadScholarships]);

  const countries = useMemo(() => {
    return [...new Set(
      scholarships
        .map((item) => item.country)
        .filter(Boolean)
    )].sort();
  }, [scholarships]);

  const filteredScholarships = useMemo(() => {
    return scholarships.filter((item) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        item.name?.toLowerCase().includes(searchValue) ||
        item.provider?.toLowerCase().includes(searchValue) ||
        item.country?.toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === 'All' || item.status === statusFilter;

      const matchesType =
        typeFilter === 'All' || item.scholarshipType === typeFilter;

      const matchesCountry =
        countryFilter === 'All' || item.country === countryFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesType &&
        matchesCountry
      );
    });
  }, [
    scholarships,
    search,
    statusFilter,
    typeFilter,
    countryFilter,
  ]);

  const stats = useMemo(() => ({
    total: scholarships.length,
    applying: scholarships.filter((item) =>
      ['Planning', 'Applying'].includes(item.status)
    ).length,
    submitted: scholarships.filter(
      (item) => item.status === 'Submitted'
    ).length,
    awarded: scholarships.filter(
      (item) => item.status === 'Awarded'
    ).length,
  }), [scholarships]);

  const progress = stats.total
    ? Math.round(
        ((stats.submitted + stats.awarded) / stats.total) * 100
      )
    : 0;

  const openCreateModal = () => {
    setEditingScholarship(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowModal(true);
  };

  const openEditModal = (scholarship) => {
    setEditingScholarship(scholarship);

    setForm({
      name: scholarship.name || '',
      provider: scholarship.provider || '',
      country: scholarship.country || '',
      description: scholarship.description || '',
      scholarshipType: scholarship.scholarshipType || 'Other',
      degreeLevels: scholarship.degreeLevels?.length
        ? scholarship.degreeLevels
        : ['Masters'],
      fundingAmount: scholarship.fundingAmount ?? '',
      currency: scholarship.currency || 'INR',
      fundingCoverage: scholarship.fundingCoverage || '',
      deadline: getDateInput(scholarship.deadline),
      officialUrl: scholarship.officialUrl || '',
      eligibilityText: (scholarship.eligibility || []).join('\n'),
      requiredDocumentsText: (
        scholarship.requiredDocuments || []
      ).join('\n'),
      isActive: scholarship.isActive ?? true,
      status: scholarship.status || 'Saved',
      notes: scholarship.notes || '',
    });

    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError('');

      const payload = {
        name: form.name.trim(),
        provider: form.provider.trim(),
        country: form.country.trim(),
        description: form.description.trim(),
        scholarshipType: form.scholarshipType,
        degreeLevels: form.degreeLevels,
        fundingAmount:
          form.fundingAmount === ''
            ? undefined
            : Number(form.fundingAmount),
        currency: form.currency.trim().toUpperCase(),
        fundingCoverage: form.fundingCoverage.trim(),
        deadline: form.deadline || null,
        officialUrl: form.officialUrl.trim() || undefined,
        eligibility: parseLines(form.eligibilityText),
        requiredDocuments: parseLines(
          form.requiredDocumentsText
        ),
        isActive: form.isActive,
        status: form.status,
        notes: form.notes.trim(),
      };

      if (editingScholarship) {
        await scholarshipsApi.update(
          editingScholarship._id,
          payload
        );
      } else {
        await scholarshipsApi.create(payload);
      }

      setShowModal(false);
      setEditingScholarship(null);
      setForm(EMPTY_FORM);

      await loadScholarships();
    } catch (err) {
      setError(err.message || 'Unable to save scholarship.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (scholarship) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${scholarship.name}"?`
    );

    if (!confirmed) return;

    try {
      setError('');

      await scholarshipsApi.remove(scholarship._id);
      await loadScholarships();
    } catch (err) {
      setError(err.message || 'Unable to delete scholarship.');
    }
  };

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const toggleDegree = (degree) => {
    setForm((previous) => ({
      ...previous,
      degreeLevels: previous.degreeLevels.includes(degree)
        ? previous.degreeLevels.filter(
            (item) => item !== degree
          )
        : [...previous.degreeLevels, degree],
    }));
  };

  return (
    <WorkspaceLayout>
      <div className="space-y-8">
        {/* Page heading */}
        <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-sage-dark">
              Funding your future
            </p>

            <h1 className="text-3xl font-semibold sm:text-4xl">
              Scholarship Manager
            </h1>

            <p className="mt-2 max-w-xl text-sm text-navy-muted">
              Organise scholarship opportunities, track application
              deadlines and manage your funding journey.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-medium text-white transition hover:bg-navy/90"
          >
            <Plus size={17} />
            Add scholarship
          </button>
        </section>

        {/* Error message */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Statistics */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: 'Total scholarships',
              value: stats.total,
              icon: Award,
            },
            {
              label: 'In progress',
              value: stats.applying,
              icon: Clock3,
            },
            {
              label: 'Applications submitted',
              value: stats.submitted,
              icon: GraduationCap,
            },
            {
              label: 'Scholarships awarded',
              value: stats.awarded,
              icon: CheckCircle2,
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-navy-muted">
                    {item.label}
                  </p>

                  <Icon size={19} className="text-sage-dark" />
                </div>

                <p className="mt-3 text-3xl font-semibold">
                  {item.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Application progress */}
        <section className="rounded-2xl border border-ivory-border bg-white p-6 shadow-editorial">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">
                Application progress
              </h2>

              <p className="mt-1 text-sm text-navy-muted">
                Scholarships marked Submitted or Awarded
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
            {stats.submitted + stats.awarded} of {stats.total}{' '}
            scholarships completed or awarded
          </p>
        </section>

        {/* Scholarship list */}
        <section className="space-y-5">
          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-2xl font-semibold">
                Your scholarships
              </h2>

              <p className="mt-1 text-sm text-navy-muted">
                Manage your saved opportunities and applications.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-muted"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search scholarships..."
                  className={`${inputClass} pl-10`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className={inputClass}
              >
                <option value="All">All statuses</option>

                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(event) =>
                  setTypeFilter(event.target.value)
                }
                className={inputClass}
              >
                <option value="All">All scholarship types</option>

                {SCHOLARSHIP_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <select
                value={countryFilter}
                onChange={(event) =>
                  setCountryFilter(event.target.value)
                }
                className={inputClass}
              >
                <option value="All">All countries</option>

                {countries.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center rounded-2xl border border-ivory-border bg-white py-16">
              <LoaderCircle
                className="animate-spin text-sage-dark"
                size={28}
              />
            </div>
          ) : filteredScholarships.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ivory-border bg-white px-6 py-16 text-center">
              <Award
                size={38}
                className="mx-auto text-sage-dark"
              />

              <h3 className="mt-4 text-xl font-semibold">
                No scholarships found
              </h3>

              <p className="mt-2 text-sm text-navy-muted">
                Add your first scholarship to start tracking
                funding opportunities and deadlines.
              </p>

              <button
                type="button"
                onClick={openCreateModal}
                className="mt-5 rounded-xl bg-navy px-5 py-3 text-sm font-medium text-white"
              >
                Add your first scholarship
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredScholarships.map((item) => (
                <article
                  key={item._id}
                  className="rounded-2xl border border-ivory-border bg-white p-5 shadow-editorial transition hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage-soft text-sage-dark">
                      <Award size={21} />
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        STATUS_STYLES[item.status] ||
                        'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-semibold">
                    {item.name}
                  </h3>

                  <p className="mt-1 text-sm text-navy-muted">
                    {item.provider}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-navy-muted">
                    <span>{item.country}</span>
                    <span>•</span>
                    <span>{item.scholarshipType}</span>
                  </div>

                  <div className="mt-4 rounded-xl bg-ivory p-4">
                    <div className="flex items-center gap-2 text-xs text-navy-muted">
                      <Wallet size={15} />
                      Funding amount
                    </div>

                    <p className="mt-1 text-lg font-semibold text-navy">
                      {formatFunding(
                        item.fundingAmount,
                        item.currency
                      )}
                    </p>

                    {item.fundingCoverage && (
                      <p className="mt-1 text-xs text-navy-muted">
                        {item.fundingCoverage}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-navy-muted">
                    <div className="flex items-center gap-2">
                      <CalendarDays size={15} />
                      <span>
                        Deadline: {formatDate(item.deadline)}
                      </span>
                    </div>

                    {item.degreeLevels?.length > 0 && (
                      <div className="flex items-center gap-2">
                        <GraduationCap size={15} />
                        <span>
                          {item.degreeLevels.join(', ')}
                        </span>
                      </div>
                    )}
                  </div>

                  {item.notes && (
                    <p className="mt-3 line-clamp-2 text-sm text-navy-muted">
                      {item.notes}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ivory-border pt-4">
                    {item.officialUrl ? (
                      <a
                        href={item.officialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-sage-dark hover:underline"
                      >
                        Official website
                        <ExternalLink size={13} />
                      </a>
                    ) : (
                      <span className="text-xs text-navy-muted">
                        No official link
                      </span>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-ivory-border px-3 py-2 text-xs font-medium transition hover:bg-ivory"
                      >
                        <Pencil size={13} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 size={13} />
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

      {/* Create / Edit modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/40 p-4 backdrop-blur-sm">
          <div className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">
                  {editingScholarship
                    ? 'Edit scholarship'
                    : 'Add scholarship'}
                </h2>

                <p className="mt-1 text-sm text-navy-muted">
                  Enter the scholarship details below.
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

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Basic information */}
              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sage-dark">
                  Basic information
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Scholarship name *
                    </label>

                    <input
                      required
                      minLength={2}
                      maxLength={180}
                      value={form.name}
                      onChange={(event) =>
                        updateForm('name', event.target.value)
                      }
                      placeholder="e.g. Fulbright Master's Scholarship"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Provider *
                      </label>

                      <input
                        required
                        maxLength={180}
                        value={form.provider}
                        onChange={(event) =>
                          updateForm('provider', event.target.value)
                        }
                        placeholder="University or organisation"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Country *
                      </label>

                      <input
                        required
                        maxLength={100}
                        value={form.country}
                        onChange={(event) =>
                          updateForm('country', event.target.value)
                        }
                        placeholder="e.g. United States"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Scholarship type
                      </label>

                      <select
                        value={form.scholarshipType}
                        onChange={(event) =>
                          updateForm(
                            'scholarshipType',
                            event.target.value
                          )
                        }
                        className={inputClass}
                      >
                        {SCHOLARSHIP_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        Application status
                      </label>

                      <select
                        value={form.status}
                        onChange={(event) =>
                          updateForm('status', event.target.value)
                        }
                        className={inputClass}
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
                    <label className="mb-2 block text-sm font-medium">
                      Eligible degree levels
                    </label>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {DEGREE_LEVELS.map((degree) => (
                        <label
                          key={degree}
                          className="flex items-center gap-2 rounded-xl border border-ivory-border p-3 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={form.degreeLevels.includes(degree)}
                            onChange={() => toggleDegree(degree)}
                            className="h-4 w-4 accent-sage-dark"
                          />
                          {degree}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t border-ivory-border" />

              {/* Funding */}
              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sage-dark">
                  Funding and deadline
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Funding amount
                    </label>

                    <input
                      type="number"
                      min="0"
                      value={form.fundingAmount}
                      onChange={(event) =>
                        updateForm('fundingAmount', event.target.value)
                      }
                      placeholder="e.g. 500000"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Currency
                    </label>

                    <input
                      required
                      minLength={3}
                      maxLength={3}
                      value={form.currency}
                      onChange={(event) =>
                        updateForm(
                          'currency',
                          event.target.value.toUpperCase()
                        )
                      }
                      placeholder="INR"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Funding coverage
                    </label>

                    <input
                      maxLength={100}
                      value={form.fundingCoverage}
                      onChange={(event) =>
                        updateForm('fundingCoverage', event.target.value)
                      }
                      placeholder="e.g. Full tuition + living expenses"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Application deadline
                    </label>

                    <input
                      type="date"
                      value={form.deadline}
                      onChange={(event) =>
                        updateForm('deadline', event.target.value)
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-ivory-border" />

              {/* Additional details */}
              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sage-dark">
                  Additional details
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Description
                    </label>

                    <textarea
                      rows={3}
                      maxLength={3000}
                      value={form.description}
                      onChange={(event) =>
                        updateForm('description', event.target.value)
                      }
                      placeholder="Describe the scholarship..."
                      className={`${inputClass} resize-none`}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Official website URL
                    </label>

                    <input
                      type="url"
                      maxLength={500}
                      value={form.officialUrl}
                      onChange={(event) =>
                        updateForm('officialUrl', event.target.value)
                      }
                      placeholder="https://example.com/scholarship"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Eligibility criteria
                    </label>

                    <textarea
                      rows={3}
                      value={form.eligibilityText}
                      onChange={(event) =>
                        updateForm('eligibilityText', event.target.value)
                      }
                      placeholder={'Enter one criterion per line\nMinimum GPA requirement\nRelevant degree qualification'}
                      className={`${inputClass} resize-none`}
                    />

                    <p className="mt-1 text-xs text-navy-muted">
                      Enter each criterion on a separate line.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Required documents
                    </label>

                    <textarea
                      rows={3}
                      value={form.requiredDocumentsText}
                      onChange={(event) =>
                        updateForm(
                          'requiredDocumentsText',
                          event.target.value
                        )
                      }
                      placeholder={'Enter one document per line\nAcademic transcripts\nStatement of purpose\nRecommendation letters'}
                      className={`${inputClass} resize-none`}
                    />

                    <p className="mt-1 text-xs text-navy-muted">
                      Enter each document on a separate line.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Notes
                    </label>

                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={form.notes}
                      onChange={(event) =>
                        updateForm('notes', event.target.value)
                      }
                      placeholder="Add reminders or application notes..."
                      className={`${inputClass} resize-none`}
                    />
                  </div>

                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) =>
                        updateForm('isActive', event.target.checked)
                      }
                      className="h-4 w-4 accent-sage-dark"
                    />
                    This scholarship is currently active.
                  </label>
                </div>
              </div>

              {/* Form actions */}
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
                  disabled={saving || form.degreeLevels.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-medium text-white hover:bg-navy/90 disabled:opacity-50"
                >
                  {saving && (
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />
                  )}

                  {editingScholarship
                    ? 'Save changes'
                    : 'Create scholarship'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
