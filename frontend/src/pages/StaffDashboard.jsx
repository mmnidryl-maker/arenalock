import { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RefreshCw,
  Search,
  AlertCircle,
  UserCheck,
} from 'lucide-react';
import LayoutShell from '../components/LayoutShell';
import { apiRequest } from '../api/client';

export default function StaffDashboard() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Check-in State
  const [checkInCode, setCheckInCode] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    fetchBookings();
  }, []);

  async function fetchBookings() {
    setLoading(true);
    try {
      const res = await apiRequest('/bookings');
      setBookings(res.data || res);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Gagal memuat jadwal operasional.',
      });
    } finally {
      setLoading(false);
    }
  }

  function showMessage(type, message) {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  }

  async function handleCheckIn(booking) {
    setActionLoading(booking.id);
    try {
      await apiRequest(`/bookings/${booking.id}/check-in`, {
        method: 'PATCH',
      });
      showMessage('success', `Check-in berhasil untuk ${booking.booking_code}!`);
      fetchBookings();
    } catch (err) {
      showMessage('error', err.message || 'Gagal melakukan check-in.');
    } finally {
      setActionLoading(null);
    }
  }

  async function handleComplete(booking) {
    setActionLoading(booking.id);
    try {
      await apiRequest(`/bookings/${booking.id}/complete`, {
        method: 'PATCH',
      });
      showMessage('success', `Booking ${booking.booking_code} ditandai selesai.`);
      fetchBookings();
    } catch (err) {
      showMessage('error', err.message || 'Gagal menyelesaikan booking.');
    } finally {
      setActionLoading(null);
    }
  }

  async function handleQuickCheckIn(e) {
    e.preventDefault();
    const code = checkInCode.trim().toUpperCase();
    if (!code) return;

    const target = bookings.find(
      (b) => b.booking_code?.toUpperCase() === code
    );

    if (!target) {
      showMessage('error', `Kode booking "${code}" tidak ditemukan.`);
      return;
    }

    if (target.status !== 'CONFIRMED') {
      showMessage(
        'error',
        `Booking ${code} berstatus ${target.status}, tidak bisa check-in.`
      );
      return;
    }

    await handleCheckIn(target);
    setCheckInCode('');
  }

  // Filter berdasarkan tanggal, status, dan keyword
  const dailyBookings = bookings.filter((b) =>
    selectedDate ? b.booking_date === selectedDate : true
  );

  const filteredBookings = dailyBookings.filter((b) => {
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      b.booking_code?.toLowerCase().includes(q) ||
      b.field?.name?.toLowerCase().includes(q) ||
      b.user?.name?.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const confirmedCount = dailyBookings.filter((b) => b.status === 'CONFIRMED').length;
  const checkedInCount = dailyBookings.filter((b) => b.status === 'CHECKED_IN').length;
  const completedCount = dailyBookings.filter((b) => b.status === 'COMPLETED').length;

  return (
    <LayoutShell
      title="Jadwal & Check-in"
      subtitle="Kelola operasional harian dan verifikasi kedatangan pelanggan"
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

      {/* 1. Ringkasan Statistik Harian */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Jadwal</span>
            <CalendarCheck className="h-5 w-5 text-accent" />
          </div>
          <p className="text-2xl font-bold text-main">{dailyBookings.length} Slot</p>
          <p className="text-xs text-muted mt-1">{selectedDate || 'Semua tanggal'}</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Siap Check-in</span>
            <Clock className="h-5 w-5 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-500">{confirmedCount} Booking</p>
          <p className="text-xs text-muted mt-1">Status CONFIRMED</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Sedang Bermain</span>
            <UserCheck className="h-5 w-5 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold text-indigo-500">{checkedInCount} Aktif</p>
          <p className="text-xs text-muted mt-1">Status CHECKED_IN</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Selesai</span>
            <ClipboardCheck className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-emerald-500">{completedCount} Slot</p>
          <p className="text-xs text-muted mt-1">Status COMPLETED</p>
        </div>
      </div>

      {/* 2. Panel Quick Check-in */}
      <div className="rounded-xl border border-line bg-card p-6 mb-8">
        <h2 className="text-base font-bold text-main mb-1">Check-in Cepat via Kode</h2>
        <p className="text-xs text-muted mb-4">
          Masukkan kode booking pelanggan untuk verifikasi kedatangan secara instan.
        </p>
        <form onSubmit={handleQuickCheckIn} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={checkInCode}
              onChange={(e) => setCheckInCode(e.target.value)}
              placeholder="Contoh: AL-9X8K2L"
              className="w-full rounded-lg border border-line bg-input pl-10 pr-4 py-2.5 text-sm text-main placeholder:text-muted uppercase focus:border-accent focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!checkInCode.trim() || actionLoading !== null}
            className="bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold text-sm px-6 py-2.5 rounded-lg transition cursor-pointer shrink-0"
          >
            Proses Check-in
          </button>
        </form>
      </div>

      {/* 3. Filter & Tabel Jadwal */}
      <div className="rounded-xl border border-line bg-card overflow-hidden">
        <div className="p-5 border-b border-line bg-sidebar/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-main">Daftar Jadwal Lapangan</h2>
            <p className="text-xs text-muted">Menampilkan {filteredBookings.length} booking</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-main focus:border-accent focus:outline-none"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="text-xs text-muted hover:text-accent cursor-pointer"
              >
                Semua tanggal
              </button>
            )}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-main focus:border-accent focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">PENDING</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="CHECKED_IN">CHECKED_IN</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode / lapangan..."
              className="rounded-lg border border-line bg-input px-3 py-1.5 text-xs text-main placeholder:text-muted focus:border-accent focus:outline-none w-44"
            />
            <button
              type="button"
              onClick={fetchBookings}
              title="Muat ulang data"
              className="rounded-lg border border-line bg-card p-1.5 text-muted hover:text-accent hover:border-accent transition cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-sidebar text-xs font-semibold text-muted uppercase">
                <th className="p-4">Kode / Pelanggan</th>
                <th className="p-4">Lapangan</th>
                <th className="p-4">Jadwal</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Aksi Operasional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {loading ? (
                <tr>
                  <td colSpan="5" className="p-10 text-center text-muted">
                    <RefreshCw className="h-5 w-5 animate-spin inline mr-2" />
                    Memuat jadwal...
                  </td>
                </tr>
              ) : filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-10 text-center text-muted">
                    Tidak ada jadwal pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-accent-soft/30 transition">
                    <td className="p-4">
                      <div className="font-bold text-main">{b.booking_code}</div>
                      <div className="text-xs text-muted">{b.user?.name || 'Pelanggan'}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-medium text-main">{b.field?.name || '-'}</div>
                      <div className="text-xs text-muted uppercase">{b.field?.type || ''}</div>
                    </td>
                    <td className="p-4">
                      <div className="text-main">{b.booking_date}</div>
                      <div className="text-xs text-muted">
                        {b.start_time} - {b.end_time}
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${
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
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {b.status === 'CONFIRMED' && (
                        <button
                          onClick={() => handleCheckIn(b)}
                          disabled={actionLoading === b.id}
                          className="bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition cursor-pointer"
                        >
                          {actionLoading === b.id ? 'Memproses...' : 'Check-in'}
                        </button>
                      )}
                      {b.status === 'CHECKED_IN' && (
                        <button
                          onClick={() => handleComplete(b)}
                          disabled={actionLoading === b.id}
                          className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition cursor-pointer"
                        >
                          {actionLoading === b.id ? 'Memproses...' : 'Selesai'}
                        </button>
                      )}
                      {!['CONFIRMED', 'CHECKED_IN'].includes(b.status) && (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </LayoutShell>
  );
}