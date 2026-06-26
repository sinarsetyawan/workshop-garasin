'use client';

import { useMemo } from 'react';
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
  Legend,
} from 'recharts';
import { formatCurrency, formatCurrencyCompact, formatNumber } from '@/lib/format';

export interface ComparePoint {
  periode: string; // "YYYY-MM" (bulanan) atau "YYYY" (tahunan)
  pendapatan: number;
  kendaraan: number;
}

export interface CompareSeries {
  cabangId: number;
  namaCabang: string;
  points: ComparePoint[];
}

interface CompareChartsProps {
  series: CompareSeries[];
  loading?: boolean;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Palet warna per cabang
const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];

// "2026-03" → "Mar", "2026" → "2026"
const periodLabel = (periode: string) => {
  const m = /^\d{4}-(\d{2})$/.exec(periode);
  if (m) return MONTH_LABELS[Number(m[1]) - 1] ?? periode;
  return periode;
};

type Row = { label: string } & Record<string, number | string>;

// Bangun baris recharts: { label, [namaCabang]: nilai, ... } untuk satu metrik
function buildRows(series: CompareSeries[], metric: 'pendapatan' | 'kendaraan'): Row[] {
  if (series.length === 0) return [];
  // union periode menjaga urutan dari seri pertama
  const periods = series[0].points.map((p) => p.periode);
  return periods.map((periode) => {
    const row: Row = { label: periodLabel(periode) };
    for (const s of series) {
      const pt = s.points.find((p) => p.periode === periode);
      row[s.namaCabang] = pt ? pt[metric] : 0;
    }
    return row;
  });
}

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

// ─── Card / states ───────────────────────────────────────────────────────────

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="h-80 w-full">{children}</div>
    </div>
  );
}

function ChartSkeleton() {
  return <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />;
}

function ChartEmpty() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
      Pilih minimal satu cabang untuk dibandingkan
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────────

export default function CompareCharts({ series, loading }: CompareChartsProps) {
  const pendapatanRows = useMemo(() => buildRows(series, 'pendapatan'), [series]);
  const kendaraanRows = useMemo(() => buildRows(series, 'kendaraan'), [series]);
  const hasData = series.length > 0;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <ChartCard title="Pendapatan per Cabang" subtitle="Perbandingan total pendapatan antar cabang">
        {loading ? (
          <ChartSkeleton />
        ) : !hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pendapatanRows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis tickFormatter={formatCurrencyCompact} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={70} />
              <Tooltip content={<ChartTooltip format={formatCurrency} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {series.map((s, i) => (
                <Line
                  key={s.cabangId}
                  type="monotone"
                  dataKey={s.namaCabang}
                  stroke={COLORS[i % COLORS.length]}
                  strokeWidth={2.5}
                  dot={{ r: 2.5 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="Kendaraan Servis per Cabang" subtitle="Perbandingan jumlah transaksi servis antar cabang">
        {loading ? (
          <ChartSkeleton />
        ) : !hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={kendaraanRows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} />
              <YAxis allowDecimals={false} tickFormatter={formatNumber} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={40} />
              <Tooltip content={<ChartTooltip format={formatNumber} />} cursor={{ fill: '#f1f5f9' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {series.map((s, i) => (
                <Bar key={s.cabangId} dataKey={s.namaCabang} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} maxBarSize={40} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}
