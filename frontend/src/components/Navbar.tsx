import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Ticket, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-brand-500/15 text-brand-400'
        : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-surface-border bg-surface-muted/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-slate-950">
            <Ticket className="h-4 w-4" />
          </span>
          <span>EventTicket</span>
        </Link>

        {isAuthenticated ? (
          <nav className="flex items-center gap-1.5 sm:gap-3" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  Admin
                </span>
              </NavLink>
            )}
            <div className="hidden items-center gap-3 border-l border-surface-border pl-4 sm:flex">
              <span className="text-sm font-medium text-ink-muted">{user?.name}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="rounded-lg p-2 text-ink-muted hover:bg-surface-elevated sm:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-2" aria-label="Auth navigation">
            <NavLink to="/login" className={navLinkClass}>
              Sign in
            </NavLink>
            <Link
              to="/register"
              className="rounded-lg bg-brand-500 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              Register
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
