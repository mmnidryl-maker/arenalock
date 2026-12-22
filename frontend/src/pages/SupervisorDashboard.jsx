import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  MessageSquareWarning,
  RefreshCw,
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

export default function SupervisorDashboard() {
  const [fields, setFields] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  const [complaintFilter, setComplaintFilter] = useState('ALL');
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [actionLoading, setActionLoading] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [resFields, resBookings, resComplaints] = await Promise.all([
        apiRequest('/fields'),
        apiRequest('/bookings'),
        apiRequest('/complaints'),
      ]);
      setFields(toArray(resFields));
      setBookings(toArray(resBookings));
      setComplaints(toArray(resComplaints));
    } catch (err) {
      showMessage('error', err.message || 'Gagal memuat data operasional.');
    } finally {
      setLoading(false);
    }
  }

  function showMessage(type, message) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  }

  async function handleUpdateComplaint(complaint, nextStatus) {
    setActionLoading(complaint.id);
    const note = resolutionNotes[complaint.id] ?? complaint.resolution_note ?? '';

    try {
      await apiRequest(`/complaints/${complaint.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          resolution_note: note,
        }),
      });
      showMessage('success', `Komplain "${complaint.subject}" diperbarui ke ${nextStatus}.`);
      fetchData();
    } catch (err) {
      showMessage('error', err.message || 'Gagal memperbarui status komplain.');
    } finally {
      setActionLoading(null);
    }
  }

  const totalRevenue = bookings.reduce(
    (sum, b) =>
      ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(b.status)
        ? sum + Number(b.total_price || 0)
        : sum,
    0
  );

  const openComplaints = complaints.filter((c) =>
    ['OPEN', 'IN_PROGRESS', 'ESCALATED'].includes(c.status)
  );

  const filteredComplaints = complaints.filter(
    (c) => complaintFilter === 'ALL' || c.status === complaintFilter
  );

  return (
    <LayoutShell
      title="Overview & Operasi"
      subtitle="Pantau performa arena, selesaikan komplain, dan awasi jadwal operasional"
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
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Ringkasan KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Booking</span>
            <CalendarDays className="h-5 w-5 text-accent" />
          </div>
          <p className="text-2xl font-bold text-main">{bookings.length} Transaksi</p>
          <p className="text-xs text-muted mt-1">Semua periode tercatat</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Pendapatan</span>
            <CreditCard className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-main">Rp {formatRupiah(totalRevenue)}</p>
          <p className="text-xs text-muted mt-1">Booking terkonfirmasi & selesai</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Komplain Perlu Aksi</span>
            <MessageSquareWarning className="h-5 w-5 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-500">{openComplaints.length} Laporan</p>
          <p className="text-xs text-muted mt-1">Open, in progress, & escalated</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Lapangan Terdaftar</span>
            <Wrench className="h-5 w-5 text-accent" />
          </div>
          <p className="text-2xl font-bold text-main">{fields.length} Arena</p>
          <p className="text-xs text-muted mt-1">Siap dimonitor</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* 2. Kolom Kiri (2/3): Tindak Lanjut Komplain */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-line bg-card overflow-hidden">
            <div className="p-5 border-b border-line bg-sidebar/50 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-main">Manajemen Komplain</h2>
                <p className="text-xs text-muted">
                  Tinjau laporan pelanggan dan berikan catatan resolusi
                </p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={complaintFilter}
                  onChange={(e) => setComplaintFilter(e.target.value)}
                  className="rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-main focus:border-accent focus:outline-none"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="ESCALATED">ESCALATED</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
                <button
                  type="button"
                  onClick={fetchData}
                  title="Muat ulang"
                  className="rounded-lg border border-line bg-card p-1.5 text-muted hover:text-accent hover:border-accent transition cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {loading ? (
                <div className="py-10 text-center text-muted text-sm">
                  <RefreshCw className="h-5 w-5 animate-spin inline mr-2" />
                  Memuat data komplain...
                </div>
              ) : filteredComplaints.length === 0 ? (
                <div className="py-10 text-center text-muted text-sm">
                  Tidak ada komplain pada filter ini.
                </div>
              ) : (
                filteredComplaints.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-line bg-input p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-main text-sm">{c.subject}</h3>
                        <p className="text-xs text-muted mt-0.5">
                          Pelapor: {c.user?.name || 'Pelanggan'}
                        </p>
                      </div>
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${
                          c.status === 'OPEN'
                            ? 'bg-amber-500/20 text-amber-500'
                            : c.status === 'IN_PROGRESS'
                            ? 'bg-blue-500/20 text-blue-500'
                            : c.status === 'ESCALATED'
                            ? 'bg-rose-500/20 text-rose-500'
                            : 'bg-emerald-500/20 text-emerald-500'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <p className="text-xs text-muted leading-relaxed">{c.description}</p>

                    <div className="pt-2 border-t border-line space-y-2.5">
                      <input
                        type="text"
                        value={resolutionNotes[c.id] ?? c.resolution_note ?? ''}
                        onChange={(e) =>
                          setResolutionNotes((prev) => ({
                            ...prev,
                            [c.id]: e.target.value,
                          }))
                        }
                        placeholder="Tulis catatan tindak lanjut / resolusi..."
                        className="w-full rounded-lg border border-line bg-card px-3 py-2 text-xs text-main placeholder:text-muted focus:border-accent focus:outline-none"
                      />
                      <div className="flex flex-wrap justify-end gap-2">
                        {c.status !== 'IN_PROGRESS' && c.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            disabled={actionLoading === c.id}
                            onClick={() => handleUpdateComplaint(c, 'IN_PROGRESS')}
                            className="rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 font-semibold text-xs px-3 py-1.5 transition cursor-pointer disabled:opacity-50"
                          >
                            Proses
                          </button>
                        )}
                        {c.status !== 'ESCALATED' && c.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            disabled={actionLoading === c.id}
                            onClick={() => handleUpdateComplaint(c, 'ESCALATED')}
                            className="rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-semibold text-xs px-3 py-1.5 transition cursor-pointer disabled:opacity-50"
                          >
                            Eskalasi
                          </button>
                        )}
                        {c.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            disabled={actionLoading === c.id}
                            onClick={() => handleUpdateComplaint(c, 'RESOLVED')}
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-3 py-1.5 transition cursor-pointer disabled:opacity-50"
                          >
                            {actionLoading === c.id ? 'Menyimpan...' : 'Selesaikan'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* 3. Kolom Kanan (1/3): Status Lapangan & Booking Terbaru */}
        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-card p-5">
            <h2 className="text-base font-bold text-main mb-4 flex items-center gap-2">
              <Wrench className="h-4 w-4 text-accent" />
              Daftar Arena
            </h2>
            <div className="space-y-3">
              {fields.length === 0 ? (
                <p className="text-xs text-muted text-center py-4">Belum ada data lapangan.</p>
              ) : (
                fields.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-line bg-input p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-main truncate">{f.name}</p>
                      <p className="text-xs text-muted uppercase">{f.type}</p>
                    </div>
                    <span className="text-xs font-bold text-accent shrink-0">
                      Rp {formatRupiah(f.price_per_hour)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-5">
            <h2 className="text-base font-bold text-main mb-4 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-accent" />
              Booking Terbaru
            </h2>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {bookings.length === 0 ? (
                <p className="text-xs text-muted text-center py-4">Belum ada booking.</p>
              ) : (
                bookings.slice(0, 6).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-line bg-input p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-main truncate">{b.booking_code}</p>
                      <p className="text-[11px] text-muted truncate">
                        {b.field?.name || '-'} • {b.booking_date}
                      </p>
                    </div>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                        b.status === 'PENDING'
                          ? 'bg-amber-500/20 text-amber-500'
                          : b.status === 'CONFIRMED'
                          ? 'bg-emerald-500/20 text-emerald-500'
                          : b.status === 'CHECKED_IN'
                          ? 'bg-indigo-500/20 text-indigo-500'
                          : b.status === 'COMPLETED'
                          ? 'bg-blue-500/20 text-blue-500'
                          : 'bg-rose-500/20 text-rose-500'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </LayoutShell>
  );
}