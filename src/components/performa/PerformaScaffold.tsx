'use client';

import { useState, useEffect, useCallback, ReactNode } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import DateRangePicker from '@/components/DateRangePicker';
import { cabangApi } from '@/lib/api';
import { showError } from '@/lib/toast';

interface CabangOpt {
  id: number;
  nama: string;
}

type FetchResult<T> = { status: boolean; data?: T[] };

interface PerformaScaffoldProps<T> {
  title: string;
  subtitle: string;
  fetcher: (start: string, end: string, cabangId: number) => Promise<FetchResult<T>>;
  children: (rows: T[], isLoading: boolean) => ReactNode;
}

// Default rentang: awal bulan berjalan → hari ini.
function defaultRange(): { start: string; end: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  return { start: `${y}-${m}-01`, end: `${y}-${m}-${pad(now.getDate())}` };
}

export default function PerformaScaffold<T>({ title, subtitle, fetcher, children }: PerformaScaffoldProps<T>) {
  const init = defaultRange();
  const [start, setStart] = useState(init.start);
  const [end, setEnd] = useState(init.end);
  const [cabangId, setCabangId] = useState(0); // 0 = semua cabang
  const [cabangList, setCabangList] = useState<CabangOpt[]>([]);
  const [rows, setRows] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Muat daftar cabang sekali.
  useEffect(() => {
    const loadCabang = async () => {
      try {
        const res: any = await cabangApi.getAll({ limit: 100, status: '1' });
        const items = res?.data?.data ?? res?.data ?? [];
        setCabangList(
          (items as any[]).map(c => ({
            id: c.id,
            nama: c.nama_cabang ?? c.namaCabang ?? c.nama ?? `Cabang ${c.id}`,
          })),
        );
      } catch (err) {
        console.error('Gagal memuat cabang', err);
      }
    };
    loadCabang();
  }, []);

  const load = useCallback(async () => {
    if (!start || !end) return;
    try {
      setIsLoading(true);
      const res = await fetcher(start, end, cabangId);
      if (res.status) {
        setRows((res.data as T[]) ?? []);
      } else {
        setRows([]);
      }
    } catch (err: any) {
      console.error('Gagal memuat performa', err);
      showError(err.message || 'Gagal memuat data performa');
      setRows([]);
    } finally {
      setIsLoading(false);
    }
  }, [start, end, cabangId, fetcher]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
            <p className="text-gray-600">{subtitle}</p>
          </div>

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-2">
              <DateRangePicker
                startDate={start}
                endDate={end}
                onChange={(s, e) => {
                  // Jangan kosongkan rentang (perlu untuk query); abaikan clear penuh.
                  if (s) setStart(s);
                  if (e) setEnd(e);
                }}
              />
            </div>
            <div>
              <select
                className="input-field"
                value={cabangId}
                onChange={e => setCabangId(Number(e.target.value))}
              >
                <option value={0}>Semua Cabang</option>
                {cabangList.map(c => (
                  <option key={c.id} value={c.id}>{c.nama}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Konten */}
          {children(rows, isLoading)}
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
