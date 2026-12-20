import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const DEGREE_OPTIONS = ['Masters', 'PhD', 'Bachelors', 'MBA', 'Other'];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    targetDegree: 'Masters',
    targetIntake: 'Fall 2027',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-ivory px-6 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="font-serif text-3xl font-semibold tracking-tight text-navy">
            UniPath
          </span>
          <p className="mt-2 text-xs uppercase tracking-[0.18em] text-gold-dark">
            Study Abroad Application Tracker
          </p>
        </div>

        <div className="rounded-2xl border border-ivory-border bg-ivory-card p-8 shadow-editorial">
          <h1 className="text-2xl font-medium text-navy">Create your applicant profile</h1>
          <p className="mt-1.5 text-sm text-navy-muted">
            Organize target programs, deadlines, SOPs, and recommendations in one place.
          </p>

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-sm text-red-900">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="name" className="block text-xs font-medium uppercase tracking-wider text-navy-muted">
                Full Name
              </label>
              <input
                id="name"
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Aarav Mehta"
                className="mt-1.5 w-full rounded-lg border border-ivory-border bg-ivory px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-navy"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wider text-navy-muted">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="aarav@example.com"
                className="mt-1.5 w-full rounded-lg border border-ivory-border bg-ivory px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-navy"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium uppercase tracking-wider text-navy-muted">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-lg border border-ivory-border bg-ivory px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-navy"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="targetDegree" className="block text-xs font-medium uppercase tracking-wider text-navy-muted">
                  Target Degree
                </label>
                <select
                  id="targetDegree"
                  value={form.targetDegree}
                  onChange={(e) => updateField('targetDegree', e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-ivory-border bg-ivory px-3 py-2.5 text-sm text-navy outline-none transition focus:border-navy"
                >
                  {DEGREE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="targetIntake" className="block text-xs font-medium uppercase tracking-wider text-navy-muted">
                  Target Intake
                </label>
                <input
                  id="targetIntake"
                  type="text"
                  value={form.targetIntake}
                  onChange={(e) => updateField('targetIntake', e.target.value)}
                  placeholder="Fall 2027"
                  className="mt-1.5 w-full rounded-lg border border-ivory-border bg-ivory px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-navy"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-ivory transition hover:bg-navy-light disabled:opacity-60"
            >
              {submitting ? 'Creating Account…' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 border-t border-ivory-border pt-5 text-center text-sm text-navy-muted">
            Already registered?{' '}
            <Link to="/login" className="font-medium text-navy underline decoration-gold underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
