import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login({ email, password });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in');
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
          <h1 className="text-2xl font-medium text-navy">Sign in to your workspace</h1>
          <p className="mt-1.5 text-sm text-navy-muted">
            Continue managing your university shortlist, deadlines, and SOP drafts.
          </p>

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-sm text-red-900">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wider text-navy-muted">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-lg border border-ivory-border bg-ivory px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-navy"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-ivory transition hover:bg-navy-light disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 border-t border-ivory-border pt-5 text-center text-sm text-navy-muted">
            New to UniPath?{' '}
            <Link to="/register" className="font-medium text-navy underline decoration-gold underline-offset-4">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
