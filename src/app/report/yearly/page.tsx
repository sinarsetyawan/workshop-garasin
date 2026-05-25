'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import ReportView, { ReportData } from '@/components/ReportView';
import { cabangApi, reportApi } from '@/lib/api';

interface CabangOption {
  id: number;
  nama_cabang: string;
}

const currentYear = () => new Date().getFullYear();

export default function ReportYearlyPage() {
  const [year, setYear] = useState<number>(currentYear);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [cabangId, setCabangId] = useState<number | null>(null);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await cabangApi.getAll({ limit: 100 });
        const items = (res as any)?.data?.data ?? [];
        const list: CabangOption[] = Array.isArray(items) ? items : [];
        setCabangList(list);
        if (list.length > 0 && cabangId === null) setCabangId(list[0].id);
      } catch {
        /* ignore */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchReport = useCallback(async () => {
    if (!cabangId || !year) return;
    setLoading(true);
    setError(null);
    try {
      const res = await reportApi.getYearly(year, cabangId);
      setData(((res as any)?.data ?? null) as ReportData | null);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat laporan tahunan');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [year, cabangId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const yearOptions = useMemo(() => {
    const now = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, i) => now - i);
  }, []);

  const periodControl = useMemo(
    () => (
      <select
        value={year}
        onChange={(e) => setYear(Number(e.target.value))}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      >
        {yearOptions.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    ),
    [year, yearOptions]
  );

  const cabangControl = useMemo(
    () => (
      <select
        value={cabangId ?? ''}
        onChange={(e) => setCabangId(e.target.value ? Number(e.target.value) : null)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      >
        {cabangList.length === 0 && <option value="">— Memuat cabang —</option>}
        {cabangList.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nama_cabang}
          </option>
        ))}
      </select>
    ),
    [cabangList, cabangId]
  );

  return (
    <ProtectedRoute>
      <Layout>
        <ReportView
          title="Laporan Tahunan"
          subtitle={String(year)}
          periodControl={periodControl}
          cabangControl={cabangControl}
          data={data}
          loading={loading}
          error={error}
        />
      </Layout>
    </ProtectedRoute>
  );
}
