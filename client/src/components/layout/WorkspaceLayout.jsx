
import {
  Activity,
  Award,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Users,
  GitCompareArrows,
  FolderOpen,
} from 'lucide-react';

import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { label: 'Applications', icon: GraduationCap, path: '/applications' },
  { label: 'Documents', icon: FolderOpen, path: '/documents' },
  { label: 'SOP Manager', icon: FileText, path: '/sops' },
  { label: 'Recommenders', icon: Users, path: '/recommenders' },
  {
    label: 'Compare Universities',
    icon: GitCompareArrows,
    path: '/compare',
  },
  {
    label: 'Scholarships',
    icon: Award,
    path: '/scholarships',
  },
];

// Active modules
const AVAILABLE_PATHS = [
  '/',
  '/applications',
  '/documents',
  '/sops',
  '/recommenders',
  '/compare',
  '/scholarships',
];

export default function WorkspaceLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName =
    user?.name ||
    user?.fullName ||
    user?.email?.split('@')[0] ||
    'Student';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-ivory text-navy">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-ivory-border bg-white lg:flex">

        {/* Brand */}
        <div className="flex h-20 items-center gap-3 border-b border-ivory-border px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy text-white">
            <GraduationCap size={23} />
          </div>

          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight">
              UniPath
            </h1>

            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-navy-muted">
              Your journey abroad
            </p>
          </div>
        </div>

        {/* Workspace heading */}
        <div className="px-5 pb-3 pt-7">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-navy-muted">
            Workspace
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isAvailable = AVAILABLE_PATHS.includes(item.path);

            if (!isAvailable) {
              return (
                <div
                  key={item.path}
                  title="This module will be available in a later development stage"
                  className="flex cursor-not-allowed items-center justify-between rounded-xl px-3 py-3 text-sm text-navy-muted/60"
                >
                  <span className="flex items-center gap-3">
                    <Icon size={18} />
                    {item.label}
                  </span>

                  <span className="text-[9px] font-semibold uppercase tracking-wider">
                    Soon
                  </span>
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    isActive
                      ? 'bg-sage-soft text-sage-dark'
                      : 'text-navy-muted hover:bg-ivory hover:text-navy'
                  }`
                }
              >
                <Icon size={18} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="border-t border-ivory-border p-4">

          {/* System status */}
          <NavLink
            to="/status"
            className="mb-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-navy-muted hover:bg-ivory hover:text-navy"
          >
            <Activity size={17} />
            System status
          </NavLink>

          {/* User profile */}
          <div className="flex items-center gap-3 rounded-xl bg-ivory p-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sm font-semibold text-sage-dark">
              {initials || 'S'}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {displayName}
              </p>

              <p className="truncate text-xs text-navy-muted">
                {user?.email || 'Student account'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-2 text-navy-muted transition hover:bg-white hover:text-red-600"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="lg:pl-64">

        {/* Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ivory-border bg-white/90 px-5 backdrop-blur-md sm:px-8">

          <div>
            <p className="text-xs text-navy-muted">
              Student workspace
            </p>

            <p className="text-sm font-semibold">
              University Application Hub
            </p>
          </div>

          <div className="flex items-center gap-3">

            <div className="hidden items-center gap-2 rounded-full bg-sage-soft px-3 py-2 text-xs font-medium text-sage-dark sm:flex">
              <span className="h-2 w-2 rounded-full bg-sage" />
              Workspace active
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-soft text-sm font-semibold text-gold-dark">
              {initials || 'S'}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="mx-auto w-full max-w-[1600px] px-5 py-8 sm:px-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
