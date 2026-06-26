'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import TrendCharts, { TrendPoint } from '@/components/TrendCharts';
import CompareCharts, { CompareSeries } from '@/components/CompareCharts';
import { cabangApi, reportApi } from '@/lib/api';

// cabangId 0 = gabungan seluruh cabang
const ALL_CABANG = 0;

type Mode = 'bulanan' | 'tahunan';
type View = 'ringkasan' | 'compare';

interface CabangOption {
  id: number;
  nama_cabang: string;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

interface TrendPointDto {
  periode: string; // "YYYY-MM" (bulanan) atau "YYYY" (tahunan)
  pendapatan: number | string;
  kendaraan: number | string;
}

const num = (v: number | string | null | undefined): number => {
  if (v === null || v === undefined || v === '') return 0;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

// "2026-03" → "Mar", "2026" → "2026"
const periodeToLabel = (periode: string): string => {
  const m = /^\d{4}-(\d{2})$/.exec(periode);
  return m ? MONTH_LABELS[Number(m[1]) - 1] ?? periode : periode;
};

const toPoint = (p: TrendPointDto): TrendPoint => ({
  label: periodeToLabel(p.periode),
  pendapatan: num(p.pendapatan),
  kendaraan: num(p.kendaraan),
});

export default function ReportGrafikPage() {
  const currentYear = new Date().getFullYear();
  const [view, setView] = useState<View>('ringkasan');
  const [mode, setMode] = useState<Mode>('bulanan');
  const [year, setYear] = useState<number>(currentYear);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [cabangId, setCabangId] = useState<number | null>(null);
  const [series, setSeries] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Compare view
  const [selectedCabangIds, setSelectedCabangIds] = useState<number[]>([]);
  const [compareSeries, setCompareSeries] = useState<CompareSeries[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);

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
        // default compare: hingga 3 cabang pertama
        if (list.length > 0) setSelectedCabangIds(list.slice(0, 3).map((c) => c.id));
      } catch {
        // diam — error tampil saat fetch grafik
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchSeries = useCallback(async () => {
    if (view !== 'ringkasan' || cabangId === null) return;
    setLoading(true);
    setError(null);
    try {
      const res = await reportApi.getTrend(mode, year, cabangId);
      const points = ((res as any)?.data ?? []) as TrendPointDto[];
      setSeries(points.map(toPoint));
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat data grafik');
      setSeries([]);
    } finally {
      setLoading(false);
    }
  }, [view, mode, year, cabangId]);

  useEffect(() => {
    fetchSeries();
  }, [fetchSeries]);

  const fetchCompare = useCallback(async () => {
    if (view !== 'compare') return;
    if (selectedCabangIds.length === 0) {
      setCompareSeries([]);
      return;
    }
    setCompareLoading(true);
    setError(null);
    try {
      const res = await reportApi.compare(mode, year, selectedCabangIds);
      setCompareSeries(((res as any)?.data ?? []) as CompareSeries[]);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat perbandingan cabang');
      setCompareSeries([]);
    } finally {
      setCompareLoading(false);
    }
  }, [view, mode, year, selectedCabangIds]);

  useEffect(() => {
    fetchCompare();
  }, [fetchCompare]);

  const toggleCabang = (id: number) =>
    setSelectedCabangIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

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
              {/* View toggle: ringkasan / compare */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {([
                  ['ringkasan', 'Ringkasan'],
                  ['compare', 'Bandingkan Cabang'],
                ] as [View, string][]).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                      view === v ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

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

              {/* Cabang filter (ringkasan only) */}
              {view === 'ringkasan' && (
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
              )}
            </div>
          </div>

          {/* Multi-select cabang untuk perbandingan */}
          {view === 'compare' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                Tandai cabang untuk dibandingkan
              </p>
              <div className="flex flex-wrap gap-2">
                {cabangList.length === 0 && <span className="text-sm text-slate-400">Memuat cabang…</span>}
                {cabangList.map((c) => {
                  const active = selectedCabangIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCabang(c.id)}
                      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <span className={`mr-1.5 ${active ? 'text-indigo-600' : 'text-slate-300'}`}>
                        {active ? '✓' : '+'}
                      </span>
                      {c.nama_cabang}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {view === 'ringkasan' ? (
            <TrendCharts data={series} loading={loading} />
          ) : (
            <CompareCharts series={compareSeries} loading={compareLoading} />
          )}
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
