import LayoutShell from '../components/LayoutShell';

export default function AdminDashboard() {
  return (
    <LayoutShell title="Panel Admin" subtitle="Master lapangan, manajemen role pengguna, eskalasi komplain, dan audit logs">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-slate-300">
        Konten panel admin siap diisi di langkah berikutnya.
      </div>
    </LayoutShell>
  );
}