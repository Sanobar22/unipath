import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, LogOut, RefreshCw, Server, UserCheck } from 'lucide-react';
import { authApi } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';

function StatusBadge({ ok, label }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
        ok
          ? 'border-sage/30 bg-sage-soft text-sage-dark'
          : 'border-gold/40 bg-gold-soft text-gold-dark'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

export default function WorkspaceStatusPage() {
  const { user, logout } = useAuth();
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.health();
      setHealth(res.data);
    } catch (err) {
      setError(err.message || 'Unable to reach UniPath API');
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const dbConnected = health?.database?.status === 'connected';

  return (
    <div className="min-h-screen bg-ivory text-navy">
      <header className="border-b border-ivory-border bg-ivory-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-baseline gap-3">
            <span className="font-serif text-2xl font-semibold tracking-tight text-navy">
              UniPath
            </span>
            <span className="hidden text-xs uppercase tracking-[0.18em] text-navy-muted sm:inline">
              Stage 2 · Authenticated Shell
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-navy">{user?.name}</p>
              <p className="text-xs text-navy-muted">
                {user?.targetDegree} · {user?.targetIntake}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ivory-border bg-ivory px-3 py-1.5 text-xs font-medium text-navy transition hover:bg-ivory-soft"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-12">
        <section className="rounded-2xl border border-ivory-border bg-ivory-card p-6 shadow-editorial sm:p-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sage-soft text-sage-dark">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-medium text-navy">Welcome, {user?.name}</h1>
              <p className="text-sm text-navy-muted">
                Authenticated via JWT · Target: {user?.targetDegree} ({user?.targetIntake})
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-ivory-border bg-ivory-card p-6 shadow-editorial sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ivory-border pb-5">
            <div>
              <h2 className="text-xl font-medium text-navy">System Health Check</h2>
              <p className="mt-1 text-sm text-navy-muted">
                Live API availability and MongoDB connection status
              </p>
            </div>
            <button
              type="button"
              onClick={checkHealth}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-navy/15 bg-navy px-4 py-2 text-sm font-medium text-ivory transition hover:bg-navy-light disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Checking…' : 'Re-check Health'}
            </button>
          </div>

          {error && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900">
              {error}
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-ivory-border bg-ivory p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-navy">
                  <Server className="h-4 w-4 text-navy-muted" />
                  Express REST API
                </span>
                <StatusBadge
                  ok={Boolean(!error && health?.status === 'ok')}
                  label={loading ? 'Checking' : !error && health?.status === 'ok' ? 'Available' : 'Offline'}
                />
              </div>
              <p className="mt-3 text-xs text-navy-muted">
                Service: {health?.service || '—'} ({health?.environment || '—'})
              </p>
            </div>

            <div className="rounded-xl border border-ivory-border bg-ivory p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-navy">
                  <Database className="h-4 w-4 text-navy-muted" />
                  MongoDB Atlas
                </span>
                <StatusBadge
                  ok={Boolean(!error && dbConnected)}
                  label={
                    loading
                      ? 'Checking'
                      : error
                        ? 'Unknown (API Offline)'
                        : health?.database?.status === 'not_configured'
                          ? 'Not Configured'
                          : health?.database?.status || 'Disconnected'
                  }
                />
              </div>
              <p className="mt-3 text-xs text-navy-muted">
                {dbConnected
                  ? 'Connected and serving the six-collection schema.'
                  : 'Waiting for MONGODB_URI configuration.'}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
