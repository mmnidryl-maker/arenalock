import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, CreditCard, HelpCircle, RefreshCw } from 'lucide-react';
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

export default function UserDashboard() {
  const [fields, setFields] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form Booking State
  const [selectedField, setSelectedField] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('21:00');
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  // Form Komplain State
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintSuccess, setComplaintSuccess] = useState('');
  const [complaintError, setComplaintError] = useState('');
  const [complaintLoading, setComplaintLoading] = useState(false);

  // Pembayaran State
  const [payingId, setPayingId] = useState(null);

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
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateBooking(e) {
    e.preventDefault();
    setBookingError('');
    setBookingSuccess('');
    setBookingLoading(true);

    try {
      const res = await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          field_id: selectedField.id,
          booking_date: bookingDate,
          start_time: startTime,
          end_time: endTime,
        }),
      });

      setBookingSuccess(`Booking ${res.data.booking_code} dibuat! Selesaikan pembayaran.`);
      setSelectedField(null);
      fetchData();
    } catch (err) {
      setBookingError(err.message || 'Gagal membuat booking.');
    } finally {
      setBookingLoading(false);
    }
  }

  async function handlePay(booking) {
    setPayingId(booking.id);
    try {
      const idempotencyKey = `pay-${booking.id}-${Date.now()}`;
      await apiRequest('/payments', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          booking_id: booking.id,
          payment_method: 'BANK_TRANSFER',
          amount: booking.total_price,
        }),
      });
      alert('Pembayaran berhasil!');
      fetchData();
    } catch (err) {
      alert(err.message || 'Gagal memproses pembayaran.');
    } finally {
      setPayingId(null);
    }
  }

  async function handleCancel(bookingId) {
    if (!confirm('Apakah Anda yakin ingin membatalkan booking ini?')) return;
    try {
      await apiRequest(`/bookings/${bookingId}/cancel`, { method: 'PATCH' });
      alert('Booking berhasil dibatalkan.');
      fetchData();
    } catch (err) {
      alert(err.message || 'Gagal membatalkan booking.');
    }
  }

  async function handleComplaint(e) {
    e.preventDefault();
    setComplaintError('');
    setComplaintSuccess('');
    setComplaintLoading(true);

    try {
      await apiRequest('/complaints', {
        method: 'POST',
        body: JSON.stringify({
          subject: complaintSubject,
          description: complaintDesc,
        }),
      });
      setComplaintSuccess('Komplain berhasil diajukan.');
      setComplaintSubject('');
      setComplaintDesc('');
      fetchData();
    } catch (err) {
      setComplaintError(err.message || 'Gagal mengirim komplain.');
    } finally {
      setComplaintLoading(false);
    }
  }

  if (loading) {
    return (
      <LayoutShell title="Dashboard Pelanggan" subtitle="Memuat data...">
        <div className="flex items-center justify-center h-64 text-muted">
          <RefreshCw className="h-6 w-6 animate-spin mr-2" />
          Memuat data operasional...
        </div>
      </LayoutShell>
    );
  }

  const pendingBookings = bookings.filter((b) => b.status === 'PENDING');
  const activeBookings = bookings.filter((b) => ['CONFIRMED', 'CHECKED_IN'].includes(b.status));

  return (
    <LayoutShell title="Dashboard Pelanggan" subtitle="Cari lapangan, kelola booking, dan ajukan komplain">
      {/* 1. Ringkasan Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="rounded-xl border border-line bg-card p-5 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Pemesanan Aktif</span>
            <Calendar className="h-5 w-5 text-accent" />
          </div>
          <p className="text-2xl font-bold text-main">{activeBookings.length} Booking</p>
          <div className="mt-2 h-1 w-full bg-input rounded-full overflow-hidden">
            <div className="h-full bg-accent" style={{ width: '60%' }}></div>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-card p-5 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Menunggu Pembayaran</span>
            <Clock className="h-5 w-5 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-500">{pendingBookings.length} Pending</p>
          <p className="text-xs text-muted mt-1">Selesaikan dalam 15 menit</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Total Pengeluaran</span>
            <CreditCard className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-main">
            Rp{' '}
            {formatRupiah(
              bookings.reduce(
                (sum, b) =>
                  ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'].includes(b.status)
                    ? sum + Number(b.total_price || 0)
                    : sum,
                0
              )
            )}
          </p>
          <p className="text-xs text-muted mt-1">Dari booking sukses</p>
        </div>

        <div className="rounded-xl border border-line bg-card p-5 relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted">Komplain Diajukan</span>
            <HelpCircle className="h-5 w-5 text-accent" />
          </div>
          <p className="text-2xl font-bold text-main">{complaints.length} Laporan</p>
          <p className="text-xs text-muted mt-1">Status terpantau</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Kolom Kiri & Tengah: Lapangan & Pemesanan */}
        <div className="lg:col-span-2 space-y-8">
          {/* Form Booking Panel */}
          {selectedField && (
            <div className="rounded-xl border border-accent/40 bg-card p-6 shadow-xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-main">
                  Booking: <span className="text-accent">{selectedField.name}</span>
                </h3>
                <button
                  onClick={() => setSelectedField(null)}
                  className="text-muted hover:text-main text-sm cursor-pointer"
                >
                  Batal
                </button>
              </div>

              {bookingError && (
                <p className="mb-4 text-sm text-rose-500 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/30">
                  {bookingError}
                </p>
              )}

              <form onSubmit={handleCreateBooking} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-muted mb-1 font-semibold">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full bg-input border border-line rounded-lg px-3 py-2 text-sm text-main focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1 font-semibold">Mulai (HH:MM)</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-input border border-line rounded-lg px-3 py-2 text-sm text-main focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1 font-semibold">Selesai (HH:MM)</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full bg-input border border-line rounded-lg px-3 py-2 text-sm text-main focus:border-accent focus:outline-none"
                  />
                </div>
                <div className="md:col-span-3 flex justify-end gap-3 mt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedField(null)}
                    className="px-4 py-2 text-sm text-muted hover:text-main cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={bookingLoading}
                    className="bg-accent hover:bg-accent-hover text-white font-semibold text-sm px-5 py-2 rounded-lg transition cursor-pointer"
                  >
                    {bookingLoading ? 'Memeriksa Slot...' : 'Konfirmasi Booking'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {bookingSuccess && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-500 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" />
              {bookingSuccess}
            </div>
          )}

          {/* Katalog Lapangan */}
          <div>
            <h2 className="text-lg font-bold text-main mb-4">Pilih Lapangan Olahraga</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {fields.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-line bg-card overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-5">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-bold text-main text-base">{f.name}</h3>
                      <span className="text-xs font-semibold bg-accent-soft text-accent border border-accent/25 px-2.5 py-0.5 rounded-full uppercase">
                        {f.type}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">
                      Status: <span className="text-emerald-500 font-semibold">Aktif</span>
                    </p>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-xl font-bold text-main">
                        Rp {formatRupiah(f.price_per_hour)}
                      </span>
                      <span className="text-xs text-muted">/ jam</span>
                    </div>
                  </div>
                  <div className="p-4 border-t border-line bg-sidebar/50">
                    <button
                      onClick={() => {
                        setSelectedField(f);
                        setBookingDate(new Date().toISOString().split('T')[0]);
                      }}
                      className="w-full bg-accent hover:bg-accent-hover text-white font-semibold text-sm py-2 rounded-lg transition text-center cursor-pointer"
                    >
                      Pesan Sekarang
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Riwayat Pemesanan */}
          <div>
            <h2 className="text-lg font-bold text-main mb-4">Riwayat & Status Booking</h2>
            <div className="rounded-xl border border-line bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-sidebar text-xs font-semibold text-muted uppercase">
                      <th className="p-4">Kode / Lapangan</th>
                      <th className="p-4">Jadwal</th>
                      <th className="p-4">Harga</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {bookings.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="p-8 text-center text-muted">
                          Belum ada pemesanan.
                        </td>
                      </tr>
                    ) : (
                      bookings.map((b) => (
                        <tr key={b.id} className="hover:bg-accent-soft/40 transition">
                          <td className="p-4">
                            <div className="font-bold text-main">{b.booking_code}</div>
                            <div className="text-xs text-muted">{b.field?.name}</div>
                          </td>
                          <td className="p-4">
                            <div className="text-main">{b.booking_date}</div>
                            <div className="text-xs text-muted">
                              {b.start_time} - {b.end_time}
                            </div>
                          </td>
                          <td className="p-4 font-semibold text-main">
                            Rp {formatRupiah(b.total_price)}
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
                            {b.status === 'PENDING' && (
                              <>
                                <button
                                  onClick={() => handlePay(b)}
                                  disabled={payingId === b.id}
                                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3 py-1.5 rounded disabled:opacity-50 transition cursor-pointer"
                                >
                                  {payingId === b.id ? 'Memproses...' : 'Bayar'}
                                </button>
                                <button
                                  onClick={() => handleCancel(b.id)}
                                  className="border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 font-medium text-xs px-2.5 py-1.5 rounded transition cursor-pointer"
                                >
                                  Batal
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Pengajuan Komplain & Status */}
        <div className="space-y-8">
          <div className="rounded-xl border border-line bg-card p-6">
            <h2 className="text-lg font-bold text-main mb-2">Ajukan Komplain</h2>
            <p className="text-xs text-muted mb-4">Laporkan kendala fasilitas, jadwal, atau pembayaran.</p>

            {complaintSuccess && (
              <p className="mb-4 text-xs text-emerald-500 bg-emerald-500/10 p-2 rounded-lg">
                {complaintSuccess}
              </p>
            )}
            {complaintError && (
              <p className="mb-4 text-xs text-rose-500 bg-rose-500/10 p-2 rounded-lg">
                {complaintError}
              </p>
            )}

            <form onSubmit={handleComplaint} className="space-y-4">
              <div>
                <label className="block text-xs text-main mb-1 font-semibold">Subjek Komplain</label>
                <input
                  type="text"
                  required
                  value={complaintSubject}
                  onChange={(e) => setComplaintSubject(e.target.value)}
                  placeholder="Misal: Lampu Lapangan A Mati"
                  className="w-full bg-input border border-line rounded-lg px-3 py-2.5 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-main mb-1 font-semibold">Deskripsi / Detail</label>
                <textarea
                  required
                  rows="4"
                  value={complaintDesc}
                  onChange={(e) => setComplaintDesc(e.target.value)}
                  placeholder="Jelaskan detail kendala secara rinci..."
                  className="w-full bg-input border border-line rounded-lg px-3 py-2.5 text-sm text-main placeholder:text-muted focus:border-accent focus:outline-none"
                ></textarea>
              </div>
              <button
                type="submit"
                disabled={complaintLoading}
                className="w-full bg-accent hover:bg-accent-hover text-white font-bold text-sm py-2 rounded-lg transition cursor-pointer"
              >
                {complaintLoading ? 'Mengirim...' : 'Kirim Laporan'}
              </button>
            </form>
          </div>

          {/* Riwayat Komplain */}
          <div className="rounded-xl border border-line bg-card p-6">
            <h2 className="text-base font-bold text-main mb-4">Status Komplain Anda</h2>
            <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
              {complaints.length === 0 ? (
                <p className="text-xs text-muted text-center py-4">Belum ada komplain yang diajukan.</p>
              ) : (
                complaints.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-lg bg-input border border-line">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-sm text-main block truncate max-w-[150px]">
                        {c.subject}
                      </span>
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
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
                    <p className="text-xs text-muted line-clamp-2 mt-1">{c.description}</p>
                    {c.resolution_note && (
                      <div className="mt-2 pt-2 border-t border-line text-[11px] text-emerald-500">
                        <span className="font-semibold text-main">Resolusi: </span>
                        {c.resolution_note}
                      </div>
                    )}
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