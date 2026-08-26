'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { loketApi, cabangApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
} from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Loket {
  id: number;
  nomor_loket: number;
  cabang_id: number;
  nama_cabang: string | null;
  kode_cabang: string | null;
  status: string | null;
  created_at: string | null;
}

interface CabangOption {
  id: number;
  namaCabang: string;
  kodeCabang?: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatDateTime = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
    : '-';

const statusBadge = (status: string | null) =>
  status === '1'
    ? 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800'
    : 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600';

// ─── Component ────────────────────────────────────────────────────────────────

export default function MasterLoketPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('MASTER_CREATE');
  const canUpdate = hasPermission('MASTER_UPDATE');
  const canDelete = hasPermission('MASTER_DELETE');

  const [list, setList] = useState<Loket[]>([]);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [filterCabang, setFilterCabang] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Loket | null>(null);
  const [formData, setFormData] = useState({
    nomorLoket: '',
    cabangId: '',
    status: '1',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Cabang (untuk filter & form) ───────────────────────────────────────

  const loadCabang = useCallback(async () => {
    try {
      const res = await cabangApi.getAll({ limit: 100, status: '1' });
      const items: any[] = (res as any)?.data?.data ?? [];
      setCabangList(
        items.map(c => ({
          id: c.id,
          namaCabang: c.nama_cabang ?? c.namaCabang ?? '',
          kodeCabang: c.kode_cabang ?? c.kodeCabang,
        })),
      );
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadCabang();
  }, [loadCabang]);

  // ─── Load Data ──────────────────────────────────────────────────────────────

  const loadData = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await loketApi.getAll({
        page,
        limit: pagination.perPage,
        cabangId: filterCabang ? Number(filterCabang) : undefined,
        status: filterStatus || undefined,
      });
      const resData = (res as any)?.data;
      const items: Loket[] = resData?.data ?? [];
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
      showError(err.message || 'Gagal memuat data loket');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCabang, filterStatus, pagination.perPage]);

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ nomorLoket: '', cabangId: '', status: '1' });
    setEditingItem(null);
    setShowModal(false);
  };

  const openCreate = () => {
    setEditingItem(null);
    setFormData({ nomorLoket: '', cabangId: filterCabang || '', status: '1' });
    setShowModal(true);
  };

  const handleEdit = (item: Loket) => {
    setEditingItem(item);
    setFormData({
      nomorLoket: String(item.nomor_loket),
      cabangId: String(item.cabang_id),
      status: item.status ?? '1',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomor = Number(formData.nomorLoket);
    if (!formData.nomorLoket.trim() || !Number.isInteger(nomor) || nomor <= 0) {
      showError('Nomor loket wajib berupa angka lebih dari 0');
      return;
    }
    if (!formData.cabangId) {
      showError('Cabang wajib dipilih');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        nomor_loket: nomor,
        cabang_id: Number(formData.cabangId),
        status: formData.status,
      };
      if (editingItem) {
        await loketApi.update(editingItem.id, payload);
        showSuccess('Loket berhasil diperbarui');
      } else {
        await loketApi.create(payload);
        showSuccess('Loket berhasil ditambahkan');
      }
      resetForm();
      await loadData(editingItem ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ──────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await loketApi.delete(deleteConfirmId);
      showSuccess('Loket berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadData(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus loket');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Master Loket</h1>
              <p className="text-gray-600">Kelola jumlah loket (counter) untuk setiap cabang.</p>
            </div>
            {canCreate && (
              <button onClick={openCreate} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Loket
              </button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="card">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Filter Cabang</label>
                <select
                  className="input-field"
                  value={filterCabang}
                  onChange={e => setFilterCabang(e.target.value)}
                >
                  <option value="">Semua Cabang</option>
                  {cabangList.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.namaCabang}{c.kodeCabang ? ` (${c.kodeCabang})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Status</label>
                <select
                  className="input-field"
                  value={filterStatus}
                  onChange={e => setFilterStatus(e.target.value)}
                >
                  <option value="">Semua Status</option>
                  <option value="1">Aktif</option>
                  <option value="0">Nonaktif</option>
                </select>
              </div>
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
                        <th className="table-header">No</th>
                        <th className="table-header">Cabang</th>
                        <th className="table-header">Nomor Loket</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {filterCabang || filterStatus
                              ? 'Tidak ada loket yang cocok dengan filter'
                              : 'Belum ada data loket'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item, index) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-sm text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + index + 1}
                            </td>
                            <td className="table-cell">
                              <div className="font-medium text-gray-900">{item.nama_cabang || '-'}</div>
                              {item.kode_cabang && (
                                <div className="text-[10px] text-gray-400 font-mono">{item.kode_cabang}</div>
                              )}
                            </td>
                            <td className="table-cell">
                              <span className="text-xl font-bold text-gray-800 tabular-nums">{item.nomor_loket}</span>
                            </td>
                            <td className="table-cell">
                              <span className={statusBadge(item.status)}>
                                {item.status === '1' ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-500">{formatDateTime(item.created_at)}</td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                {canUpdate && (
                                  <button
                                    onClick={() => handleEdit(item)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit"
                                  >
                                    <PencilIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => setDeleteConfirmId(item.id)}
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

                {/* Mobile */}
                <div className="lg:hidden space-y-4">
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {filterCabang || filterStatus
                        ? 'Tidak ada loket yang cocok dengan filter'
                        : 'Belum ada data loket'}
                    </div>
                  ) : (
                    list.map(item => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2 gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-2xl font-bold text-gray-800 tabular-nums leading-none">
                              {item.nomor_loket}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-gray-900 truncate">{item.nama_cabang || '-'}</div>
                              {item.kode_cabang && (
                                <div className="text-[11px] text-gray-400 font-mono">{item.kode_cabang}</div>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-gray-50 flex items-center justify-between">
                          <span className={statusBadge(item.status)}>
                            {item.status === '1' ? 'Aktif' : 'Nonaktif'}
                          </span>
                          <span className="text-xs text-gray-500">{formatDateTime(item.created_at)}</span>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                          {canUpdate && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          )}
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
                        onClick={() => loadData(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadData(pagination.currentPage + 1)}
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

        {/* ── Modal Tambah / Edit ── */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-gradient-to-br from-blue-600 to-indigo-600 text-white px-6 pt-5 pb-7">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">
                    Master Loket
                  </span>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <h2 className="text-2xl font-bold mt-4">
                  {editingItem ? 'Edit Loket' : 'Tambah Loket'}
                </h2>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="loket-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Cabang <span className="text-red-500">*</span>
                    </label>
                    <select
                      className="input-field"
                      value={formData.cabangId}
                      onChange={e => setFormData(prev => ({ ...prev, cabangId: e.target.value }))}
                      required
                    >
                      <option value="">Pilih Cabang...</option>
                      {cabangList.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.namaCabang}{c.kodeCabang ? ` (${c.kodeCabang})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Nomor Loket <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      className="input-field"
                      placeholder="Contoh: 1"
                      value={formData.nomorLoket}
                      onChange={e => setFormData(prev => ({ ...prev, nomorLoket: e.target.value }))}
                      required
                    />
                    <p className="text-[11px] text-gray-400 mt-1">
                      Nomor harus unik dalam satu cabang.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      className="input-field"
                      value={formData.status}
                      onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Nonaktif</option>
                    </select>
                  </div>
                </form>
              </div>

              {/* Footer */}
              <div className="border-t border-gray-200 bg-gray-50 px-6 py-4">
                <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="btn-secondary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    form="loket-form"
                    className="btn-primary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingItem
                        ? 'Perbarui Loket'
                        : 'Tambah Loket'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus loket ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="btn-secondary"
                  disabled={isDeleting}
                >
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
