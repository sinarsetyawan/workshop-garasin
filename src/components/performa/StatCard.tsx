'use client';

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  gradient: string;
}

export default function StatCard({ label, value, sub, gradient }: StatCardProps) {
  return (
    <div className="rounded-xl p-4 text-white shadow-sm" style={{ background: gradient }}>
      <p className="text-xs font-medium opacity-90">{label}</p>
      <p className="text-2xl font-bold mt-1 leading-tight">{value}</p>
      {sub && <p className="text-xs opacity-80 mt-1">{sub}</p>}
    </div>
  );
}
