import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  History,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import LayoutShell from '../components/LayoutShell';
import { apiRequest } from '../api/client';

function toArray(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.data)) return res.data.data;
  return [];
}

function formatRupiah(value) {
  return Number(value || 0).toLocaleString('id-ID');
}

const ROLE_BADGE = {
  USER: 'bg-accent-soft text-accent',
  STAFF: 'bg-emerald-500/20 text-emerald-500',
  SUPERVISOR: 'bg-amber-500/20 text-amber-500',
  ADMIN: 'bg-rose-500/20 text-rose-500',
};

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('fields');
  const [fields, setFields] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form Tambah Lapangan
  const [fieldName, setFieldName] = useState('');
  const [fieldType, setFieldType] = useState('futsal');
  const [pricePerHour, setPricePerHour] = useState('');
  const [submittingField, setSubmittingField] = useState(false);

  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    fetchAllData();
  }, []);

  function showMessage(type, message) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  }

  async function fetchAllData() {
    setLoading(true);
    try {
      const [resFields, resBookings, resComplaints, resUsers, resLogs] =
        await Promise.allSettled([
          apiRequest('/fields'),
          apiRequest('/bookings'),
          apiRequest('/complaints'),
          apiRequest('/users'),
          apiRequest('/audit-logs'),
        ]);

      if (resFields.status === 'fulfilled') setFields(toArray(resFields.value));
      if (resBookings.status === 'fulfilled') setBookings(toArray(resBookings.value));
      if (resComplaints.status === 'fulfilled') setComplaints(toArray(resComplaints.value));
      if (resUsers.status === 'fulfilled') setUsers(toArray(resUsers.value));
      if (resLogs.status === 'fulfilled') setAuditLogs(toArray(resLogs.value));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateField(e) {
    e.preventDefault();
    setSubmittingField(true);
    try {
      await apiRequest('/fields', {
        method: 'POST',
        body: JSON.stringify({
          name: fieldName.trim(),
          type: fieldType,
          price_per_hour: Number(pricePerHour),
          status: 'ACTIVE',
        }),
      });
      setFieldName('');
      setPricePerHour('');
      showMessage('success', 'Lapangan baru berhasil ditambahkan.');
      fetchAllData();
    } catch (err) {
      showMessage('error', err.message || 'Gagal menambahkan lapangan.');
    } finally {
      setSubmittingField(false);
    }
  }

  async function handleDeleteField(field) {
    if (!confirm(`Hapus lapangan "${field.name}"?`)) return;
    try {
      await apiRequest(`/fields/${field.id}`, { method: 'DELETE' });
      showMessage('success', `Lapangan "${field.name}" berhasil dihapus.`);
      fetchAllData();
    } catch (err) {
      showMessage('error', err.message || 'Gagal menghapus lapangan.');
    }
  }

  async function handleUpdateRole(userItem, nextRole) {
    try {
      await apiRequest(`/users/${userItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      showMessage('success', `Role ${userItem.name} diubah ke ${nextRole}.`);
      fetchAllData();
    } catch (err) {
      showMessage('error', err.message || 'Gagal mengubah role pengguna.');
    }
  }

  const totalRevenue = bookings.reduce(
    (sum, b) =>
      ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(b.status)
        ? sum + Number(b.total_price || 0)
        : sum,
    0
  );

  const openComplaintsCount = complaints.filter((c) =>
    ['OPEN', 'IN_PROGRESS', 'ESCALATED'].includes(c.status)
  ).length;

  return (
    <LayoutShell
      title="Panel Admin"
      subtitle="Ringkasan sistem, kelola lapangan, pengguna, dan audit aktivitas"
    >
      {/* Feedback Banner */}
      {feedback.message && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-sm flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-500'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Ringkasan KPI Sistem */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Pendapatan</span>
            <CreditCard className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-main">Rp {formatRupiah(totalRevenue)}</p>
          <p className="text-xs text-muted mt-1">Akumulasi transaksi sukses</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Booking</span>
            <CalendarDays className="h-5 w-5 text-accent" />
          </div>
          <p className="text-2xl font-bold text-main">{bookings.length} Transaksi</p>
          <p className="text-xs text-muted mt-1">{fields.length} arena terdaftar</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Pengguna</span>
            <Users className="h-5 w-5 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold text-main">{users.length} Akun</p>
          <p className="text-xs text-muted mt-1">Seluruh role ArenaLock</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Komplain Terbuka</span>
            <ShieldAlert className="h-5 w-5 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-500">{openComplaintsCount} Laporan</p>
          <p className="text-xs text-muted mt-1">{auditLogs.length} catatan audit</p>
        </div>
      </div>

      {/* 2. Navigasi Tab */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex rounded-xl border border-line bg-card p-1 gap-1">
          {[
            { id: 'fields', label: 'Lapangan', icon: Wrench },
            { id: 'users', label: 'Pengguna & Role', icon: Users },
            { id: 'audit', label: 'Audit Log', icon: History },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                activeTab === id
                  ? 'bg-accent text-white shadow'
                  : 'text-muted hover:text-main hover:bg-input'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={fetchAllData}
          className="flex items-center gap-2 rounded-lg border border-line bg-card px-3.5 py-2 text-xs font-medium text-main hover:border-accent transition cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* 3. Konten Tab: Manajemen Lapangan */}
      {activeTab === 'fields' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="rounded-xl border border-line bg-card p-6 h-fit">
            <h2 className="text-base font-bold text-main mb-1 flex items-center gap-2">
              <Plus className="h-4 w-4 text-accent" />
              Tambah Lapangan Baru
            </h2>
            <p className="text-xs text-muted mb-4">Daftarkan arena baru ke katalog booking.</p>

            <form onSubmit={handleCreateField} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-main mb-1">Nama Lapangan</label>
                <input
                  type="text"
                  required
                  value={fieldName}
                  onChange={(e) => setFieldName(e.target.value)}
                  placeholder="Misal: Lapangan Futsal B"
                  className="w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-main mb-1">Jenis Olahraga</label>
                <select
                  value={fieldType}
                  onChange={(e) => setFieldType(e.target.value)}
                  className="w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-main focus:border-accent focus:outline-none"
                >
                  <option value="futsal">Futsal</option>
                  <option value="badminton">Badminton</option>
                  <option value="basket">Basket</option>
                  <option value="tenis">Tenis</option>
                  <option value="mini_soccer">Mini Soccer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-main mb-1">Harga / Jam (Rp)</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={pricePerHour}
                  onChange={(e) => setPricePerHour(e.target.value)}
                  placeholder="150000"
                  className="w-full rounded-lg border border-line bg-input px-3 py-2 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingField}
                className="w-full bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-bold text-sm py-2.5 rounded-lg transition cursor-pointer"
              >
                {submittingField ? 'Menyimpan...' : 'Simpan Lapangan'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 rounded-xl border border-line bg-card overflow-hidden">
            <div className="p-5 border-b border-line bg-sidebar/50">
              <h2 className="text-lg font-bold text-main">Daftar Arena</h2>
              <p className="text-xs text-muted">{fields.length} lapangan aktif terdaftar</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-sidebar text-xs font-semibold text-muted uppercase">
                    <th className="p-4">Nama Arena</th>
                    <th className="p-4">Kategori</th>
                    <th className="p-4">Tarif / Jam</th>
                    <th className="p-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {fields.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="p-8 text-center text-muted">
                        Belum ada data lapangan.
                      </td>
                    </tr>
                  ) : (
                    fields.map((f) => (
                      <tr key={f.id} className="hover:bg-accent-soft/30 transition">
                        <td className="p-4 font-semibold text-main">{f.name}</td>
                        <td className="p-4">
                          <span className="text-xs font-semibold bg-accent-soft text-accent px-2.5 py-0.5 rounded-full uppercase">
                            {f.type}
                          </span>
                        </td>
                        <td className="p-4 font-semibold text-main">
                          Rp {formatRupiah(f.price_per_hour)}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteField(f)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Konten Tab: Pengguna & Role */}
      {activeTab === 'users' && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="p-5 border-b border-line bg-sidebar/50">
            <h2 className="text-lg font-bold text-main">Manajemen Pengguna & Role</h2>
            <p className="text-xs text-muted">Pantau dan sesuaikan hak akses akun terdaftar</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-sidebar text-xs font-semibold text-muted uppercase">
                  <th className="p-4">Nama / Email</th>
                  <th className="p-4">Role Saat Ini</th>
                  <th className="p-4 text-right">Ubah Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="p-8 text-center text-muted">
                      Data pengguna belum tersedia atau endpoint <code>/users</code> belum aktif.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-accent-soft/30 transition">
                      <td className="p-4">
                        <div className="font-semibold text-main">{u.name}</div>
                        <div className="text-xs text-muted">{u.email}</div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${
                            ROLE_BADGE[u.role] || 'bg-input text-muted'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <select
                          value={u.role}
                          onChange={(e) => handleUpdateRole(u, e.target.value)}
                          className="rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-main focus:border-accent focus:outline-none"
                        >
                          <option value="USER">USER</option>
                          <option value="STAFF">STAFF</option>
                          <option value="SUPERVISOR">SUPERVISOR</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Konten Tab: Audit Log */}
      {activeTab === 'audit' && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="p-5 border-b border-line bg-sidebar/50">
            <h2 className="text-lg font-bold text-main">Audit Log Aktivitas</h2>
            <p className="text-xs text-muted">Rekam jejak aksi penting pada sistem ArenaLock</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-sidebar text-xs font-semibold text-muted uppercase">
                  <th className="p-4">Aksi</th>
                  <th className="p-4">Aktor</th>
                  <th className="p-4">Target</th>
                  <th className="p-4">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="p-8 text-center text-muted">
                      Belum ada catatan audit atau endpoint <code>/audit-logs</code> belum aktif.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log, idx) => (
                    <tr key={log.id || idx} className="hover:bg-accent-soft/30 transition">
                      <td className="p-4 font-semibold text-main">{log.action || log.event || '-'}</td>
                      <td className="p-4 text-xs text-muted">
                        {log.user?.name || log.actor || log.user_id || 'System'}
                      </td>
                      <td className="p-4 text-xs text-muted">
                        {log.entity_type || log.target_type || '-'}{' '}
                        {log.entity_id || log.target_id ? `#${log.entity_id || log.target_id}` : ''}
                      </td>
                      <td className="p-4 text-xs text-muted">
                        {log.created_at
                          ? new Date(log.created_at).toLocaleString('id-ID')
                          : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </LayoutShell>
  );
}