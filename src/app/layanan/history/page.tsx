'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import Modal from '@/components/ui/Modal';
import { layananApi, transaksiLayananApi, type TransaksiLayananHistory } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency, formatDurasi, formatDateTime } from '@/lib/format';
import { MagnifyingGlassIcon, PlusIcon } from '@/components/Icons';

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export default function LayananHistoryPage() {
  const [list, setList] = useState<TransaksiLayananHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [manualOnly, setManualOnly] = useState(false);
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [promoteTarget, setPromoteTarget] = useState<TransaksiLayananHistory | null>(null);
  const [isPromoting, setIsPromoting] = useState(false);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadHistory = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await transaksiLayananApi.getHistory({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        manual: manualOnly,
      });
      const resData = (res as any)?.data;
      const items: TransaksiLayananHistory[] = resData?.data ?? [];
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
      console.error('Error loading history:', err);
      showError(err.message || 'Gagal memuat riwayat layanan');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, manualOnly, pagination.perPage]);

  useEffect(() => {
    loadHistory(1);
  }, [loadHistory]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // ─── Promote ───────────────────────────────────────────────────────────────

  const handlePromote = async () => {
    if (!promoteTarget) return;
    setIsPromoting(true);
    try {
      await layananApi.promote(promoteTarget.id);
      showSuccess(`"${promoteTarget.namaLayanan}" berhasil dijadikan master layanan`);
      setPromoteTarget(null);
      await loadHistory(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menjadikan master layanan');
    } finally {
      setIsPromoting(false);
    }
  };

  const statusBadge = (status: string | null) => {
    const s = (status || '').toLowerCase();
    if (s === 'selesai') return 'bg-green-100 text-green-700';
    if (s === 'draft') return 'bg-gray-100 text-gray-600';
    return 'bg-yellow-100 text-yellow-700';
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Riwayat Layanan</h1>
            <p className="text-gray-600">Riwayat layanan pada transaksi servis. Layanan manual bisa dijadikan master.</p>
          </div>

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama layanan..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300"
                checked={manualOnly}
                onChange={e => setManualOnly(e.target.checked)}
              />
              <span className="text-sm text-gray-700">Hanya layanan manual</span>
            </label>
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat riwayat...</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Tanggal</th>
                        <th className="table-header">Transaksi</th>
                        <th className="table-header">Layanan</th>
                        <th className="table-header">Durasi</th>
                        <th className="table-header">Harga</th>
                        <th className="table-header">Mekanik</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm || manualOnly ? 'Tidak ada riwayat yang cocok' : 'Belum ada riwayat layanan'}
                          </td>
                        </tr>
                      ) : (
                        list.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-600 whitespace-nowrap">
                              {formatDateTime(item.tanggalServis)}
                            </td>
                            <td className="table-cell font-mono text-xs text-gray-500">
                              {item.kodeTransaksi ?? '-'}
                            </td>
                            <td className="table-cell">
                              <div className="font-medium text-gray-900">{item.namaLayanan}</div>
                              <span
                                className={`inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  item.manual ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                                }`}
                              >
                                {item.manual ? 'Manual' : 'Master'}
                              </span>
                            </td>
                            <td className="table-cell text-gray-600">{formatDurasi(item.durasi)}</td>
                            <td className="table-cell font-semibold text-green-600">
                              {formatCurrency(item.hargaLayanan)}
                            </td>
                            <td className="table-cell text-gray-700">{item.mekanikNama ?? '-'}</td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${statusBadge(item.statusServis)}`}>
                                {item.statusServis ?? '-'}
                              </span>
                            </td>
                            <td className="table-cell">
                              {item.manual ? (
                                <button
                                  onClick={() => setPromoteTarget(item)}
                                  className="inline-flex items-center px-2 py-1 text-xs rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                                  title="Jadikan master layanan"
                                >
                                  <PlusIcon className="h-4 w-4 mr-1" />
                                  Jadikan Master
                                </button>
                              ) : (
                                <span className="text-xs text-gray-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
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
                        onClick={() => loadHistory(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadHistory(pagination.currentPage + 1)}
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

        {/* ── Modal Konfirmasi Jadikan Master ── */}
        <Modal
          open={promoteTarget !== null}
          onClose={() => setPromoteTarget(null)}
          title="Jadikan Master Layanan"
          contentClassName="max-w-md"
        >
          {promoteTarget && (
            <div className="space-y-4">
              <p className="text-gray-600">
                Buat master layanan baru dari baris manual ini? Riwayat transaksi tidak akan berubah.
              </p>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Nama</span>
                  <span className="font-medium text-gray-900">{promoteTarget.namaLayanan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Harga</span>
                  <span className="font-medium text-green-600">{formatCurrency(promoteTarget.hargaLayanan)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Durasi</span>
                  <span className="text-gray-700">{formatDurasi(promoteTarget.durasi)}</span>
                </div>
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  onClick={() => setPromoteTarget(null)}
                  className="btn-secondary"
                  disabled={isPromoting}
                >
                  Batal
                </button>
                <button
                  onClick={handlePromote}
                  className="btn-primary"
                  disabled={isPromoting}
                >
                  {isPromoting ? 'Menyimpan...' : 'Jadikan Master'}
                </button>
              </div>
            </div>
          )}
        </Modal>
      </Layout>
    </ProtectedRoute>
  );
}
