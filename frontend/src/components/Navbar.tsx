import { Calendar, Compass, LogOut, ShieldCheck, Ticket, UserCheck } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const railLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      isActive
        ? 'bg-gradient-to-r from-brand-500/20 to-accent-500/10 text-white ring-1 ring-brand-400/40'
        : 'text-slate-400 hover:bg-white/5 hover:text-white'
    }`;

  const topLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
      isActive ? 'bg-brand-500 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <>
      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary sidebar"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:justify-between lg:bg-[#11131a] lg:px-5 lg:py-6 lg:text-white"
      >
        <div className="space-y-8">
          <Link to="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg shadow-brand-500/30">
              <Ticket className="h-5 w-5" />
            </span>
            <span>EventTicket</span>
          </Link>

          {isAuthenticated ? (
            <nav className="space-y-1.5" aria-label="Main navigation">
              <NavLink to="/" end className={railLinkClass}>
                <Calendar className="h-4 w-4 text-accent-400" />
                Upcoming Shows
              </NavLink>
              <NavLink to="/discover" className={railLinkClass}>
                <Compass className="h-4 w-4 text-brand-400" />
                Discover More
              </NavLink>
              <NavLink to="/bookings" className={railLinkClass}>
                <UserCheck className="h-4 w-4 text-emerald-400" />
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={railLinkClass}>
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  Admin Panel
                </NavLink>
              )}
            </nav>
          ) : (
            <nav className="space-y-2" aria-label="Auth navigation">
              <NavLink to="/login" className={railLinkClass}>
                Sign in
              </NavLink>
              <NavLink to="/register" className={railLinkClass}>
                Create account
              </NavLink>
            </nav>
          )}
        </div>

        <div className="space-y-4">
          {isAuthenticated && (
            <Link
              to="/discover"
              className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-brand-500 via-orange-500 to-accent-500 px-4 py-3 text-sm font-extrabold uppercase tracking-wider text-white shadow-lg shadow-brand-500/25 transition hover:brightness-110"
            >
              Book Now
            </Link>
          )}

          {isAuthenticated && (
            <div className="border-t border-white/10 pt-4">
              <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 bg-[#11131a]/95 text-white backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-base font-extrabold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-accent-500 text-white">
              <Ticket className="h-4 w-4" />
            </span>
            <span>EventTicket</span>
          </Link>

          {isAuthenticated ? (
            <nav className="flex items-center gap-1" aria-label="Mobile navigation">
              <NavLink to="/" end className={topLinkClass}>
                Upcoming
              </NavLink>
              <NavLink to="/discover" className={topLinkClass}>
                Discover
              </NavLink>
              <NavLink to="/bookings" className={topLinkClass}>
                Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={topLinkClass}>
                  Admin
                </NavLink>
              )}
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </nav>
          ) : (
            <nav className="flex items-center gap-2">
              <NavLink to="/login" className={topLinkClass}>
                Sign in
              </NavLink>
              <Link
                to="/register"
                className="rounded-lg bg-gradient-to-r from-brand-500 to-accent-500 px-3 py-1.5 text-xs font-bold text-white"
              >
                Register
              </Link>
            </nav>
          )}
        </div>
      </header>
    </>
  );
}
