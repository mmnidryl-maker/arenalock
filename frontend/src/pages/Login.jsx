import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const ROLE_HOME = {
  USER: '/user',
  STAFF: '/staff',
  SUPERVISOR: '/supervisor',
  ADMIN: '/admin',
};

const DEMO_ACCOUNTS = [
  { label: 'USER', email: 'user@arenalock.test' },
  { label: 'STAFF', email: 'staff@arenalock.test' },
  { label: 'SUPERVISOR', email: 'supervisor@arenalock.test' },
  { label: 'ADMIN', email: 'admin@arenalock.test' },
];

export default function Login() {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const user = await login(email, password);
        navigate(ROLE_HOME[user.role] || '/user', { replace: true });
      } else {
        const res = await register(name, email, password, passwordConfirm);
        const role = res.user?.role || 'USER';
        navigate(ROLE_HOME[role] || '/user', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Gagal memproses permintaan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-app text-main flex items-center justify-center p-4 relative">
      {/* Tombol Toggle Tema */}
      <button
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Ganti ke Warm / Earthy' : 'Ganti ke Dark Sporty'}
        className="absolute top-6 right-6 flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium text-main hover:border-accent transition cursor-pointer"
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

      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-8 shadow-xl">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center font-bold text-white text-xl shadow-lg shadow-orange-600/20">
            A
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight text-main tracking-tight">ArenaLock</h1>
            <p className="text-xs text-muted">Sports Arena Booking & Operations</p>
          </div>
        </div>

        {/* Switch Login / Register */}
        <div className="grid grid-cols-2 rounded-lg bg-input p-1 mb-6 border border-line">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-md py-2 text-sm font-semibold transition cursor-pointer ${
              mode === 'login' ? 'bg-accent text-white shadow' : 'text-muted hover:text-main'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-md py-2 text-sm font-semibold transition cursor-pointer ${
              mode === 'register' ? 'bg-accent text-white shadow' : 'text-muted hover:text-main'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-sm text-main mb-1 font-medium">Nama Lengkap</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama kamu"
                className="w-full rounded-lg border border-line bg-input px-3.5 py-2.5 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-sm text-main mb-1 font-medium">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@arenalock.test"
              className="w-full rounded-lg border border-line bg-input px-3.5 py-2.5 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm text-main mb-1 font-medium">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-line bg-input px-3.5 py-2.5 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-sm text-main mb-1 font-medium">Konfirmasi Password</label>
              <input
                type="password"
                required
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-line bg-input px-3.5 py-2.5 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-60 py-2.5 text-sm font-bold text-white transition cursor-pointer shadow-lg shadow-orange-600/20"
          >
            {submitting ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Daftar Akun'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-6 pt-5 border-t border-line">
            <p className="text-xs text-muted mb-2.5">Isi cepat akun uji (password: password123):</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.label}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('password123');
                  }}
                  className="rounded-lg border border-line bg-input px-2.5 py-1.5 text-xs font-semibold text-main hover:border-accent hover:text-accent transition cursor-pointer"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}