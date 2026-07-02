'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { feedbackApi, cabangApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  Feedback,
  PaginationInfo,
  FEEDBACK_KATEGORI_OPTIONS,
  FEEDBACK_STATUS_OPTIONS,
  feedbackKategoriLabel,
  feedbackStatusLabel,
} from '@/types/feedback';
import {
  TrashIcon,
  MagnifyingGlassIcon,
} from '@/components/Icons';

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

// Bintang read-only untuk menampilkan rating rata-rata / per aspek.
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

interface CabangOption {
  id: number;
  label: string;
}

export default function FeedbackPage() {
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('FEEDBACK_UPDATE');
  const canDelete = hasPermission('FEEDBACK_DELETE');

  const [feedbackList, setFeedbackList] = useState<Feedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [cabangFilter, setCabangFilter] = useState('');
  const [cabangOptions, setCabangOptions] = useState<CabangOption[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [detail, setDetail] = useState<Feedback | null>(null);
  const [balasanInput, setBalasanInput] = useState('');
  const [isSavingReply, setIsSavingReply] = useState(false);
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadFeedback = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await feedbackApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
        kategori: kategoriFilter,
        cabangId: cabangFilter ? parseInt(cabangFilter, 10) : null,
      });
      const resData = (res as any)?.data;
      const items: Feedback[] = resData?.data ?? [];
      setFeedbackList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading feedback:', err);
      showError(err.message || 'Gagal memuat data feedback');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, kategoriFilter, cabangFilter, pagination.perPage]);

  useEffect(() => {
    loadFeedback(1);
  }, [loadFeedback]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  useEffect(() => {
    (async () => {
      try {
        const res = await cabangApi.getAll({ limit: 100, status: '1' });
        const items = (res as any)?.data?.data ?? [];
        setCabangOptions(items.map((c: any) => ({ id: c.id, label: c.nama_cabang })));
      } catch (err) {
        console.error('Error loading cabang:', err);
      }
    })();
  }, []);

  // ─── Detail / Reply / Status ────────────────────────────────────────────────

  const openDetail = async (transaksiId: number) => {
    try {
      const res = await feedbackApi.getByTransaksi(transaksiId);
      const fb: Feedback = (res as any)?.data;
      setDetail(fb);
      setBalasanInput(fb.balasan ?? '');
    } catch (err: any) {
      showError(err.message || 'Gagal memuat detail feedback');
    }
  };

  const applyDetail = (fb: Feedback) => {
    setDetail(fb);
    setBalasanInput(fb.balasan ?? '');
    setFeedbackList((list) =>
      list.map((it) => (it.transaksiId === fb.transaksiId ? fb : it)),
    );
  };

  const handleReply = async () => {
    if (!detail) return;
    if (!balasanInput.trim()) {
      showError('Balasan tidak boleh kosong');
      return;
    }
    setIsSavingReply(true);
    try {
      const res = await feedbackApi.reply(detail.transaksiId, balasanInput.trim());
      applyDetail((res as any)?.data);
      showSuccess('Balasan berhasil dikirim');
    } catch (err: any) {
      showError(err.message || 'Gagal mengirim balasan');
    } finally {
      setIsSavingReply(false);
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!detail) return;
    setIsSavingStatus(true);
    try {
      const res = await feedbackApi.updateStatus(detail.transaksiId, status);
      applyDetail((res as any)?.data);
      showSuccess('Status feedback diperbarui');
    } catch (err: any) {
      showError(err.message || 'Gagal mengubah status');
    } finally {
      setIsSavingStatus(false);
    }
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await feedbackApi.delete(deleteConfirmId);
      showSuccess('Feedback berhasil dihapus');
      setDeleteConfirmId(null);
      if (detail?.transaksiId === deleteConfirmId) setDetail(null);
      const newPage =
        feedbackList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadFeedback(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus feedback');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Feedback Pelanggan</h1>
            <p className="text-gray-600">Ulasan pelanggan setelah transaksi servis selesai</p>
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-1">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari kode transaksi / pelanggan..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={(e) => setInputSearch(e.target.value)}
              />
            </div>
            <select className="input-field" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Semua Status</option>
              {FEEDBACK_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <select className="input-field" value={kategoriFilter} onChange={(e) => setKategoriFilter(e.target.value)}>
              <option value="">Semua Kategori</option>
              {FEEDBACK_KATEGORI_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <select className="input-field" value={cabangFilter} onChange={(e) => setCabangFilter(e.target.value)}>
              <option value="">Semua Cabang</option>
              {cabangOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data feedback...</p>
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
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {feedbackList.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada feedback yang ditemukan' : 'Belum ada feedback'}
                          </td>
                        </tr>
                      ) : (
                        feedbackList.map((item, idx) => (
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
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.status)}`}>
                                {feedbackStatusLabel(item.status)}
                              </span>
                            </td>
                            <td className="table-cell text-gray-600 whitespace-nowrap">{formatDate(item.createdAt)}</td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => openDetail(item.transaksiId)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Lihat detail"
                                >
                                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                  </svg>
                                </button>
                                {canDelete && (
                                  <button
                                    onClick={() => setDeleteConfirmId(item.transaksiId)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Hapus"
                                  >
                                    <TrashIcon className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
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
                        onClick={() => loadFeedback(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadFeedback(pagination.currentPage + 1)}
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

        {/* ── Modal Detail ── */}
        {detail !== null && (
          <div className="modal-overlay" onClick={() => setDetail(null)}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Detail Feedback</h2>
                    <p className="text-sm text-gray-500">
                      {detail.kodeTransaksi} • {detail.pelangganNama}
                      {detail.namaCabang ? ` • ${detail.namaCabang}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {/* Rating per aspek */}
                <div className="space-y-2">
                  {detail.ratings.map((r) => (
                    <div key={r.kategori} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">{feedbackKategoriLabel(r.kategori)}</span>
                      <Stars value={r.rating} size="md" />
                    </div>
                  ))}
                </div>

                {/* Komentar */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Komentar Pelanggan</label>
                  <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 min-h-[48px]">
                    {detail.komentar || <span className="text-gray-400">Tanpa komentar</span>}
                  </div>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  {canUpdate ? (
                    <select
                      className="input-field"
                      value={detail.status}
                      disabled={isSavingStatus}
                      onChange={(e) => handleStatusChange(e.target.value)}
                    >
                      {FEEDBACK_STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  ) : (
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(detail.status)}`}>
                      {feedbackStatusLabel(detail.status)}
                    </span>
                  )}
                </div>

                {/* Balasan */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Balasan Admin</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    placeholder="Tulis tanggapan untuk pelanggan..."
                    value={balasanInput}
                    disabled={!canUpdate || isSavingReply}
                    onChange={(e) => setBalasanInput(e.target.value)}
                  />
                  {canUpdate && (
                    <div className="flex justify-end mt-2">
                      <button
                        onClick={handleReply}
                        className="btn-primary"
                        disabled={isSavingReply}
                      >
                        {isSavingReply ? 'Menyimpan...' : 'Simpan Balasan'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus feedback untuk transaksi ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex justify-end space-x-3">
                <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>
                  Batal
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Menghapus...' : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
