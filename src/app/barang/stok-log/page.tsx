'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { stokLogApi } from '@/lib/api';
import { MagnifyingGlassIcon } from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';

// ─── Types ───────────────────────────────────────────────────────────────────

interface StokLog {
  id: number;
  tipe: string; // IN | OUT
  referensiTipe: string | null;
  referensiId: number | null;
  jumlah: number;
  stokSebelum: number;
  stokSesudah: number;
  createdAt: string | null;
  createdBy: number | null;
  createdByNama: string | null;
  barangId: number | null;
  kodeBarang: string | null;
  namaBarang: string | null;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

const TIPE_OPTIONS = ['IN', 'OUT'];
const REFERENSI_TIPE_OPTIONS = ['PENAMBAHAN_PEMBELIAN', 'RETUR_PENJUALAN', 'REFUND', 'RETUR_PEMBELIAN', 'STOK_AWAL', 'PENGURANGAN_SERVIS', 'PENGURANGAN_PENJUALAN', 'ADJUSTMENT'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatDateTime = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    : '-';

const tipeBadgeClass = (tipe: string) => {
  switch (tipe?.toUpperCase()) {
    case 'IN':
      return 'bg-green-100 text-green-700';
    case 'OUT':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-gray-100 text-gray-600';
  }
};

const tipeLabel = (tipe: string) => {
  switch (tipe?.toUpperCase()) {
    case 'IN':
      return 'Masuk';
    case 'OUT':
      return 'Keluar';
    default:
      return tipe || '-';
  }
};

const referensiTipeLabel = (ref: string | null) => {
  if (!ref) return '-';
  switch (ref.toUpperCase()) {
    case 'PENAMBAHAN_PEMBELIAN': return 'Penambahan Pembelian';
    case 'RETUR_PENJUALAN': return 'Retur Penjualan';
    case 'REFUND': return 'Refund';
    case 'RETUR_PEMBELIAN': return 'Retur Pembelian';
    case 'STOK_AWAL': return 'Stok Awal';
    case 'PENGURANGAN_SERVIS': return 'Pengurangan Servis';
    case 'PENGURANGAN_PENJUALAN': return 'Pengurangan Penjualan';
    case 'ADJUSTMENT': return 'Penyesuaian';
    default: return ref;
  }
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function StokLogPage() {
  const [list, setList] = useState<StokLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [tipeFilter, setTipeFilter] = useState('');
  const [referensiTipeFilter, setReferensiTipeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [error, setError] = useState('');

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadStokLog = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
      const res = await stokLogApi.getAll({
        page,
        perPage: pagination.perPage,
        kodeBarang: searchTerm || undefined,
        tipe: tipeFilter || undefined,
        referensiTipe: referensiTipeFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: StokLog[] = resData?.data ?? [];
      setList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading stok log:', err);
      setError(err.message || 'Gagal memuat data stok log');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipeFilter, referensiTipeFilter, startDate, endDate, pagination.perPage, searchTerm]);

  useEffect(() => {
    loadStokLog(1);
  }, [loadStokLog]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Stok Log Barang</h1>
            <p className="text-gray-600">Riwayat perubahan stok barang masuk dan keluar.</p>
          </div>

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari kode barang..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field"
              value={tipeFilter}
              onChange={e => setTipeFilter(e.target.value)}
            >
              <option value="">Semua Tipe</option>
              {TIPE_OPTIONS.map(t => (
                <option key={t} value={t}>{tipeLabel(t)}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={referensiTipeFilter}
              onChange={e => setReferensiTipeFilter(e.target.value)}
            >
              <option value="">Semua Referensi</option>
              {REFERENSI_TIPE_OPTIONS.map(r => (
                <option key={r} value={r}>{referensiTipeLabel(r)}</option>
              ))}
            </select>
            <div className="md:col-span-4">
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                }}
              />
            </div>
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data...</p>
              </div>
            ) : (
              <>
                {/* Desktop */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Tanggal</th>
                        <th className="table-header">Barang</th>
                        <th className="table-header">Tipe</th>
                        <th className="table-header">Referensi</th>
                        <th className="table-header text-right">Jumlah</th>
                        <th className="table-header text-right">Stok Sebelum</th>
                        <th className="table-header text-right">Stok Sesudah</th>
                        <th className="table-header">Dibuat Oleh</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            Belum ada data stok log
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-sm text-gray-600">{formatDateTime(item.createdAt)}</td>
                            <td className="table-cell">
                              <div className="text-sm font-medium text-gray-900">{item.namaBarang || '-'}</div>
                              {item.kodeBarang && (
                                <div className="text-xs text-gray-400 font-mono">{item.kodeBarang}</div>
                              )}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${tipeBadgeClass(item.tipe)}`}>
                                {tipeLabel(item.tipe)}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              <div>{referensiTipeLabel(item.referensiTipe)}</div>
                              {item.referensiId && (
                                <div className="text-xs text-gray-400 font-mono">#{item.referensiId}</div>
                              )}
                            </td>
                            <td className="table-cell text-sm text-right tabular-nums font-medium">
                              <span className={item.tipe?.toUpperCase() === 'IN' ? 'text-green-600' : 'text-red-600'}>
                                {item.tipe?.toUpperCase() === 'IN' ? '+' : '-'}{item.jumlah}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-right tabular-nums text-gray-700">{item.stokSebelum ?? '-'}</td>
                            <td className="table-cell text-sm text-right tabular-nums text-gray-700">{item.stokSesudah ?? '-'}</td>
                            <td className="table-cell text-sm text-gray-700">{item.createdByNama || '-'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="lg:hidden space-y-4">
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      Belum ada data stok log
                    </div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="text-sm font-medium text-gray-900">{item.namaBarang || '-'}</div>
                            {item.kodeBarang && (
                              <div className="text-xs text-gray-400 font-mono">{item.kodeBarang}</div>
                            )}
                          </div>
                          <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${tipeBadgeClass(item.tipe)}`}>
                            {tipeLabel(item.tipe)}
                          </span>
                        </div>
                        <div className="space-y-1 pt-2 border-t border-gray-50">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Referensi:</span>
                            <span className="text-gray-700 font-medium">
                              {referensiTipeLabel(item.referensiTipe)}
                              {item.referensiId && <span className="text-gray-400 ml-1">#{item.referensiId}</span>}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Jumlah:</span>
                            <span className={`font-medium tabular-nums ${item.tipe?.toUpperCase() === 'IN' ? 'text-green-600' : 'text-red-600'}`}>
                              {item.tipe?.toUpperCase() === 'IN' ? '+' : '-'}{item.jumlah}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Stok Sebelum:</span>
                            <span className="tabular-nums">{item.stokSebelum ?? '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Stok Sesudah:</span>
                            <span className="tabular-nums">{item.stokSesudah ?? '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Tanggal:</span>
                            <span>{formatDateTime(item.createdAt)}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Dibuat Oleh:</span>
                            <span className="text-gray-700">{item.createdByNama || '-'}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Halaman {pagination.currentPage} dari {pagination.totalPages}
                      {' '}({pagination.totalItems} item)
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadStokLog(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadStokLog(pagination.currentPage + 1)}
                        disabled={!pagination.hasNext}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}