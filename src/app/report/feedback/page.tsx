'use client';

import { useCallback, useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import Pagination from '@/components/ui/Pagination';
import DateRangePicker from '@/components/DateRangePicker';
import { feedbackApi, cabangApi } from '@/lib/api';
import {
  Feedback,
  FeedbackReportSummary,
  PaginationInfo,
  feedbackStatusLabel,
} from '@/types/feedback';

// cabangId 0 = gabungan seluruh cabang
const ALL_CABANG = 0;

type Sort = 'terbaru' | 'terlama';

interface CabangOption {
  id: number;
  label: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatDate = (iso?: string | null) => {
  if (!iso) return '-';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(iso));
};

const statusBadgeClass = (status: string) => {
  switch (status) {
    case 'RESOLVED':
      return 'bg-blue-100 text-blue-700';
    case 'CLOSED':
      return 'bg-gray-100 text-gray-600';
    default:
      return 'bg-amber-100 text-amber-700';
  }
};

// Bintang read-only untuk menampilkan rating rata-rata.
function Stars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  const px = size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          className={`${px} ${i <= full ? 'text-amber-400' : 'text-gray-300'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.955a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.446a1 1 0 00-.364 1.118l1.287 3.955c.3.921-.755 1.688-1.54 1.118l-3.366-2.446a1 1 0 00-1.175 0l-3.366 2.446c-.784.57-1.838-.197-1.539-1.118l1.286-3.955a1 1 0 00-.363-1.118L2.98 9.382c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.951-.69l1.286-3.955z" />
        </svg>
      ))}
    </span>
  );
}

export default function ReportFeedbackPage() {
  const [cabangOptions, setCabangOptions] = useState<CabangOption[]>([]);
  const [cabangId, setCabangId] = useState<number>(ALL_CABANG);
  const [bintang, setBintang] = useState<number | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState<Sort>('terbaru');

  const [items, setItems] = useState<Feedback[]>([]);
  const [summary, setSummary] = useState<FeedbackReportSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  // Muat daftar cabang sekali
  useEffect(() => {
    (async () => {
      try {
        const res = await cabangApi.getAll({ limit: 100, status: '1' });
        const list = (res as any)?.data?.data ?? [];
        setCabangOptions(
          (Array.isArray(list) ? list : []).map((c: any) => ({ id: c.id, label: c.nama_cabang })),
        );
      } catch {
        // diam — error tampil saat fetch laporan
      }
    })();
  }, []);

  const filterParams = useCallback(
    () => ({
      cabangId,
      bintang,
      startDate: startDate || null,
      endDate: endDate || null,
    }),
    [cabangId, bintang, startDate, endDate],
  );

  const fetchReport = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const res = await feedbackApi.report({ ...filterParams(), page, perPage: pagination.perPage, sort });
        const resData = (res as any)?.data;
        const list: Feedback[] = resData?.data ?? [];
        setItems(list);
        setPagination({
          currentPage: resData?.currentPage ?? page,
          perPage: resData?.perPage ?? 10,
          totalPages: resData?.totalPages ?? 1,
          totalItems: resData?.totalItems ?? list.length,
          hasNext: resData?.hasNext ?? false,
          hasPrevious: resData?.hasPrevious ?? false,
        });
      } catch (err: any) {
        setError(err?.message || 'Gagal memuat laporan feedback');
        setItems([]);
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterParams, sort, pagination.perPage],
  );

  const fetchSummary = useCallback(async () => {
    try {
      const res = await feedbackApi.reportSummary({
        cabangId,
        startDate: startDate || null,
        endDate: endDate || null,
      });
      setSummary((res as any)?.data ?? null);
    } catch {
      setSummary(null);
    }
  }, [cabangId, startDate, endDate]);

  // Filter berubah → reset ke halaman 1 + refresh ringkasan
  useEffect(() => {
    fetchReport(1);
    fetchSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cabangId, bintang, startDate, endDate, sort]);

  const controlClass =
    'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200';

  const maxDist = summary
    ? Math.max(1, ...[1, 2, 3, 4, 5].map((b) => summary.distribusi?.[String(b)] ?? 0))
    : 1;

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Laporan Feedback</h1>
            <p className="text-gray-600">Ulasan pelanggan per cabang — filter bintang, tanggal, dan urutan</p>
          </div>

          {/* Filter bar */}
          <div className="card grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <select
              className="input-field"
              value={cabangId}
              onChange={(e) => setCabangId(Number(e.target.value))}
            >
              <option value={ALL_CABANG}>Semua Cabang (Gabungan)</option>
              {cabangOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              className="input-field"
              value={bintang ?? ''}
              onChange={(e) => setBintang(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Semua Bintang</option>
              {[5, 4, 3, 2, 1].map((b) => (
                <option key={b} value={b}>
                  {'★'.repeat(b)} {b} Bintang
                </option>
              ))}
            </select>

            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              onChange={(s, e) => {
                setStartDate(s);
                setEndDate(e);
              }}
              className="lg:col-span-1"
            />

            <select className={controlClass} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="terbaru">Terbaru</option>
              <option value="terlama">Terlama</option>
            </select>
          </div>

          {/* Ringkasan KPI */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="card">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Feedback</p>
              <p className="mt-1 text-3xl font-bold text-slate-800">{summary?.totalFeedback ?? 0}</p>
            </div>
            <div className="card">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Rata-rata Bintang</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-3xl font-bold text-slate-800">{(summary?.avgRating ?? 0).toFixed(1)}</span>
                <Stars value={summary?.avgRating ?? 0} size="md" />
              </div>
            </div>
            <div className="card">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">Distribusi Bintang</p>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((b) => {
                  const count = summary?.distribusi?.[String(b)] ?? 0;
                  const pct = Math.round((count / maxDist) * 100);
                  return (
                    <div key={b} className="flex items-center gap-2 text-xs">
                      <span className="w-6 shrink-0 text-slate-500">{b}★</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-6 shrink-0 text-right text-slate-600">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Tabel */}
          <div className="card">
            {loading ? (
              <div className="py-8 text-center">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat laporan feedback...</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr>
                        <th className="table-header">No</th>
                        <th className="table-header">Kode Transaksi</th>
                        <th className="table-header">Pelanggan</th>
                        <th className="table-header">Cabang</th>
                        <th className="table-header">Rating</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Tanggal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="table-cell py-8 text-center text-gray-500">
                            Tidak ada feedback untuk filter ini
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => (
                          <tr key={item.transaksiId} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + idx + 1}
                            </td>
                            <td className="table-cell font-medium">{item.kodeTransaksi}</td>
                            <td className="table-cell text-gray-600">{item.pelangganNama}</td>
                            <td className="table-cell text-gray-600">{item.namaCabang || '-'}</td>
                            <td className="table-cell">
                              <div className="flex items-center gap-2">
                                <Stars value={item.avgRating} />
                                <span className="text-xs text-gray-500">{item.avgRating.toFixed(1)}</span>
                              </div>
                            </td>
                            <td className="table-cell">
                              <span
                                className={`rounded-full px-2 py-1 text-xs font-medium ${statusBadgeClass(item.status)}`}
                              >
                                {feedbackStatusLabel(item.status)}
                              </span>
                            </td>
                            <td className="table-cell whitespace-nowrap text-gray-600">
                              {formatDate(item.createdAt)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={pagination.currentPage}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.totalItems}
                  hasNext={pagination.hasNext}
                  hasPrevious={pagination.hasPrevious}
                  onPageChange={(p) => fetchReport(p)}
                />
              </>
            )}
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
