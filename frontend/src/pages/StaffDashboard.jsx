import LayoutShell from '../components/LayoutShell';

export default function StaffDashboard() {
  return (
    <LayoutShell title="Dashboard Staff" subtitle="Jadwal operasional harian, check-in kode booking, dan laporan maintenance">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-slate-300">
        Konten jadwal & check-in siap diisi di langkah berikutnya.
      </div>
    </LayoutShell>
  );
}