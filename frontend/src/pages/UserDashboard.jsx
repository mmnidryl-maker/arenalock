import LayoutShell from '../components/LayoutShell';

export default function UserDashboard() {
  return (
    <LayoutShell title="Dashboard Pelanggan" subtitle="Cari lapangan, kelola booking, dan ajukan komplain">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-slate-300">
        Konten booking & lapangan siap diisi di langkah berikutnya.
      </div>
    </LayoutShell>
  );
}