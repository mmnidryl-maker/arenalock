import { NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  ShieldAlert,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MENU_BY_ROLE = {
  USER: [
    { label: 'Booking & Lapangan', to: '/user', icon: CalendarDays },
  ],
  STAFF: [
    { label: 'Jadwal & Check-in', to: '/staff', icon: ClipboardCheck },
  ],
  SUPERVISOR: [
    { label: 'Overview & Operasi', to: '/supervisor', icon: Wrench },
  ],
  ADMIN: [
    { label: 'Panel Admin', to: '/admin', icon: ShieldAlert },
    { label: 'Overview Operasi', to: '/supervisor', icon: LayoutDashboard },
    { label: 'Jadwal & Check-in', to: '/staff', icon: Users },
    { label: 'Tampilan User', to: '/user', icon: MessageSquareWarning },
  ],
};

const ROLE_BADGE = {
  USER: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  STAFF: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  SUPERVISOR: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  ADMIN: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export default function LayoutShell({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const menus = MENU_BY_ROLE[user?.role] || [];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-800 bg-slate-900/70 flex flex-col">
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-slate-950">
              A
            </div>
            <span className="text-lg font-bold tracking-tight">ArenaLock</span>
          </div>
          <span
            className={`mt-3 inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              ROLE_BADGE[user?.role] || 'bg-slate-800 text-slate-300'
            }`}
          >
            {user?.role}
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {menus.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3 px-2">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-slate-800 bg-slate-900/40 px-8 py-5">
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
        </header>
        <div className="flex-1 p-8 overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}