'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import TrendCharts, { TrendPoint } from '@/components/TrendCharts';
import { ReportData } from '@/components/ReportView';
import { cabangApi, reportApi } from '@/lib/api';

// cabangId 0 = gabungan seluruh cabang
const ALL_CABANG = 0;

type Mode = 'bulanan' | 'tahunan';

interface CabangOption {
  id: number;
  nama_cabang: string;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const num = (v: number | string | null | undefined): number => {
  if (v === null || v === undefined || v === '') return 0;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

const toPoint = (label: string, d: ReportData | null): TrendPoint => ({
  label,
  pendapatan: num(d?.pendapatanTotal),
  kendaraan: num(d?.jumlahTransaksiServis),
});

export default function ReportGrafikPage() {
  const currentYear = new Date().getFullYear();
  const [mode, setMode] = useState<Mode>('bulanan');
  const [year, setYear] = useState<number>(currentYear);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [cabangId, setCabangId] = useState<number | null>(null);
  const [series, setSeries] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearOptions = useMemo(
    () => Array.from({ length: 6 }, (_, i) => currentYear - i),
    [currentYear]
  );

  // Load cabang list once
  useEffect(() => {
    (async () => {
      try {
        const res = await cabangApi.getAll({ limit: 100 });
        const items = (res as any)?.data?.data ?? [];
        const list: CabangOption[] = Array.isArray(items) ? items : [];
        setCabangList(list);
        if (list.length > 0 && cabangId === null) setCabangId(list[0].id);
      } catch {
        // diam — error tampil saat fetch grafik
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchSeries = useCallback(async () => {
    if (cabangId === null) return;
    setLoading(true);
    setError(null);
    try {
      if (mode === 'bulanan') {
        const months = MONTH_LABELS.map((_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
        const results = await Promise.all(
          months.map((m) =>
            reportApi
              .getMonthly(m, cabangId)
              .then((res) => ((res as any)?.data ?? null) as ReportData | null)
              .catch(() => null)
          )
        );
        setSeries(results.map((d, i) => toPoint(MONTH_LABELS[i], d)));
      } else {
        const years = [...yearOptions].sort((a, b) => a - b);
        const results = await Promise.all(
          years.map((y) =>
            reportApi
              .getYearly(y, cabangId)
              .then((res) => ((res as any)?.data ?? null) as ReportData | null)
              .catch(() => null)
          )
        );
        setSeries(results.map((d, i) => toPoint(String(years[i]), d)));
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat data grafik');
      setSeries([]);
    } finally {
      setLoading(false);
    }
  }, [mode, year, cabangId, yearOptions]);

  useEffect(() => {
    fetchSeries();
  }, [fetchSeries]);

  const subtitle =
    mode === 'bulanan'
      ? `Per bulan • Tahun ${year}`
      : `Per tahun • ${yearOptions[yearOptions.length - 1]}–${yearOptions[0]}`;

  const controlClass =
    'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200';

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-800">Grafik Laporan</h1>
              <p className="text-sm text-slate-500">{subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Mode toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(['bulanan', 'tahunan'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition ${
                      mode === m
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Year selector (bulanan only) */}
              {mode === 'bulanan' && (
                <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={controlClass}>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              )}

              {/* Cabang filter */}
              <select
                value={cabangId ?? ''}
                onChange={(e) => setCabangId(e.target.value ? Number(e.target.value) : null)}
                className={controlClass}
              >
                {cabangList.length === 0 && <option value="">— Memuat cabang —</option>}
                {cabangList.length > 0 && <option value={ALL_CABANG}>Semua Cabang (Gabungan)</option>}
                {cabangList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama_cabang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <TrendCharts data={series} loading={loading} />
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
