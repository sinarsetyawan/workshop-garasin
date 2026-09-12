'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { daftarKendaraanApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';
import ImportDaftarKendaraanModal from '@/components/ImportDaftarKendaraanModal';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DaftarKendaraan {
  id: number;
  merk: string;
  tipe: string;
  status: string;
  createdAt: string | null;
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
    ? new Date(s).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

// ─── Component ────────────────────────────────────────────────────────────────

export default function DaftarKendaraanPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('MASTER_CREATE');
  const canUpdate = hasPermission('MASTER_UPDATE');
  const canDelete = hasPermission('MASTER_DELETE');

  const [list, setList] = useState<DaftarKendaraan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | '0' | '1'>('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingItem, setEditingItem] = useState<DaftarKendaraan | null>(null);
  const [formData, setFormData] = useState({ merk: '', tipe: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Data ──────────────────────────────────────────────────────────────

  const loadData = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await daftarKendaraanApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
      });
      const resData = (res as any)?.data;
      const items: DaftarKendaraan[] = resData?.data ?? [];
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
      showError(err.message || 'Gagal memuat data kendaraan');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ merk: '', tipe: '' });
    setEditingItem(null);
    setShowModal(false);
  };

  const handleEdit = (item: DaftarKendaraan) => {
    setEditingItem(item);
    setFormData({ merk: item.merk, tipe: item.tipe });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.merk.trim()) {
      showError('Merk kendaraan wajib diisi');
      return;
    }
    if (!formData.tipe.trim()) {
      showError('Tipe kendaraan wajib diisi');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingItem) {
        await daftarKendaraanApi.update({
          id: editingItem.id,
          merk: formData.merk.trim(),
          tipe: formData.tipe.trim(),
        });
        showSuccess('Kendaraan berhasil diperbarui');
      } else {
        await daftarKendaraanApi.create({
          merk: formData.merk.trim(),
          tipe: formData.tipe.trim(),
        });
        showSuccess('Kendaraan berhasil ditambahkan');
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
      const res = await daftarKendaraanApi.delete(deleteConfirmId);
      showSuccess((res as any)?.message || 'Kendaraan berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadData(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus kendaraan');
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
              <h1 className="text-2xl font-bold text-gray-900">Daftar Kendaraan</h1>
              <p className="text-gray-600">Kelola data master kendaraan bengkel.</p>
            </div>
            <div className="flex items-center gap-2">
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="btn-secondary flex items-center"
                >
                  Import Excel
                </button>
              )}
              {canCreate && (
                <button
                  onClick={() => {
                    setEditingItem(null);
                    setFormData({ merk: '', tipe: '' });
                    setShowModal(true);
                  }}
                  className="btn-primary flex items-center"
                >
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Tambah Kendaraan
                </button>
              )}
            </div>
          </div>

          {/* Search & Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari merk atau tipe kendaraan..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as '' | '0' | '1')}
            >
              <option value="">Semua Status</option>
              <option value="1">Aktif</option>
              <option value="0">Non-aktif</option>
            </select>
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
                        <th className="table-header">Merk</th>
                        <th className="table-header">Tipe</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada kendaraan yang ditemukan' : 'Belum ada data kendaraan'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item, index) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-sm text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + index + 1}
                            </td>
                            <td className="table-cell font-medium text-gray-900">
                              {item.merk}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.tipe}
                            </td>
                            <td className="table-cell">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                                  item.status === '1'
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-500">
                              {formatDateTime(item.createdAt)}
                            </td>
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
                      {searchTerm ? 'Tidak ada kendaraan yang ditemukan' : 'Belum ada data kendaraan'}
                    </div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{item.merk}</div>
                            <div className="text-xs text-gray-500 mt-0.5">{item.tipe}</div>
                            <span
                              className={`inline-flex mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                item.status === '1'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                            </span>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-gray-50">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Dibuat:</span>
                            <span>{formatDateTime(item.createdAt)}</span>
                          </div>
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
                    Manajemen Daftar Kendaraan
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
                  {editingItem ? 'Edit Kendaraan' : 'Tambah Kendaraan'}
                </h2>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="kendaraan-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Merk <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: Toyota"
                      value={formData.merk}
                      onChange={e => setFormData(prev => ({ ...prev, merk: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Tipe <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: Avanza"
                      value={formData.tipe}
                      onChange={e => setFormData(prev => ({ ...prev, tipe: e.target.value }))}
                      required
                    />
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
                    form="kendaraan-form"
                    className="btn-primary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingItem
                        ? 'Perbarui Kendaraan'
                        : 'Tambah Kendaraan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Import Daftar Kendaraan dari Excel ── */}
        <ImportDaftarKendaraanModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImported={() => loadData(1)}
        />

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus kendaraan ini?
                Jika sudah digunakan dalam transaksi servis, data akan <span className="font-semibold">dinonaktifkan</span> (bukan dihapus permanen).
                Jika belum pernah dipakai, data akan dihapus permanen.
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
