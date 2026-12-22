import { NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldAlert,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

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
  ],
};

const ROLE_BADGE = {
  USER: 'bg-accent-soft text-accent border-accent/30',
  STAFF: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  SUPERVISOR: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  ADMIN: 'bg-rose-500/15 text-rose-500 border-rose-500/30',
};

export default function LayoutShell({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const menus = MENU_BY_ROLE[user?.role] || [];

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-app text-main flex font-sans">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-line bg-sidebar flex flex-col">
        <div className="p-6 border-b border-line">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-accent flex items-center justify-center font-bold text-white text-lg shadow-lg shadow-orange-600/20">
              A
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-main block">ArenaLock</span>
              <span className="text-[10px] text-muted tracking-wider uppercase">Sports Booking</span>
            </div>
          </div>
          <span
            className={`mt-3 inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${
              ROLE_BADGE[user?.role] || 'bg-card text-muted border-line'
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
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-accent-soft text-accent border border-accent/30 font-semibold'
                    : 'text-muted hover:bg-card hover:text-main'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-line bg-sidebar">
          <div className="mb-3 px-2">
            <p className="text-sm font-semibold truncate text-main">{user?.name}</p>
            <p className="text-xs text-muted truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm text-main hover:border-accent transition cursor-pointer font-medium"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-line bg-sidebar/80 px-8 py-5 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-main tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Ganti ke Warm / Earthy' : 'Ganti ke Dark Sporty'}
              className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium text-main hover:border-accent transition cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-accent" />
                  Dark
                </>
              )}
            </button>
            <div className="text-xs text-muted bg-card border border-line px-3 py-1.5 rounded-lg font-medium">
              {todayLabel}
            </div>
          </div>
        </header>

        <div className="flex-1 p-8 overflow-y-auto bg-app">{children}</div>
      </main>
    </div>
  );
}