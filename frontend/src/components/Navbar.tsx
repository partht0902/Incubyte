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
    `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-ink-muted hover:bg-slate-100 hover:text-ink'
    }`;

  return (
    <header className="border-b border-surface-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-ink">
          <Ticket className="h-5 w-5 text-brand-600" />
          <span>EventTicket</span>
        </Link>

        {isAuthenticated ? (
          <nav className="flex items-center gap-2 sm:gap-4" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-4 w-4" />
                  Admin
                </span>
              </NavLink>
            )}
            <div className="hidden items-center gap-2 border-l border-surface-border pl-4 sm:flex">
              <span className="text-sm text-ink-muted">{user?.name}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-surface-border px-3 py-1.5 text-sm font-medium text-ink hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="rounded-md p-2 text-ink-muted hover:bg-slate-100 sm:hidden"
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
              className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              Register
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
