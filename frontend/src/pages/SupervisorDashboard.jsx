import LayoutShell from '../components/LayoutShell';

export default function SupervisorDashboard() {
  return (
    <LayoutShell title="Dashboard Supervisor" subtitle="Overview operasional, approval maintenance, blokir slot, dan komplain">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-slate-300">
        Konten overview & approval siap diisi di langkah berikutnya.
      </div>
    </LayoutShell>
  );
}