'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export interface TrendPoint {
  label: string;
  pendapatan: number;
  kendaraan: number;
}

interface TrendChartsProps {
  data: TrendPoint[];
  loading?: boolean;
}

// ─── Formatters ──────────────────────────────────────────────────────────────

const rupiahFull = (v: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v);

// Compact Rupiah untuk sumbu Y, mis. "Rp 1,2 jt", "Rp 850 rb"
const rupiahCompact = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `Rp ${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `Rp ${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `Rp ${(v / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return `Rp ${v.toLocaleString('id-ID')}`;
};

const intNumber = (v: number) => new Intl.NumberFormat('id-ID').format(v);

// ─── Tooltip ─────────────────────────────────────────────────────────────────

interface TooltipEntry {
  dataKey?: string | number;
  name?: string;
  color?: string;
  value?: number | string;
}

function ChartTooltip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  format: (v: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-semibold text-slate-700">{label}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="text-slate-600">
          <span className="font-medium" style={{ color: p.color }}>
            {p.name}:
          </span>{' '}
          {format(Number(p.value) || 0)}
        </p>
      ))}
    </div>
  );
}

// ─── Card wrapper ────────────────────────────────────────────────────────────

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="h-72 w-full">{children}</div>
    </div>
  );
}

function ChartSkeleton() {
  return <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />;
}

function ChartEmpty() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
      Tidak ada data untuk periode ini
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────────

export default function TrendCharts({ data, loading }: TrendChartsProps) {
  const hasData = data.length > 0 && data.some((d) => d.pendapatan !== 0 || d.kendaraan !== 0);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <ChartCard title="Tren Pendapatan" subtitle="Total pendapatan per periode">
        {loading ? (
          <ChartSkeleton />
        ) : !hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis
                tickFormatter={rupiahCompact}
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={70}
              />
              <Tooltip content={<ChartTooltip format={rupiahFull} />} />
              <Line
                type="monotone"
                dataKey="pendapatan"
                name="Pendapatan"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#6366f1' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="Kendaraan Servis" subtitle="Jumlah transaksi servis per periode">
        {loading ? (
          <ChartSkeleton />
        ) : !hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis
                allowDecimals={false}
                tickFormatter={intNumber}
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={40}
              />
              <Tooltip content={<ChartTooltip format={intNumber} />} cursor={{ fill: '#f1f5f9' }} />
              <Bar dataKey="kendaraan" name="Kendaraan Servis" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}
