'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { cabangApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Cabang {
  id: number;
  kode_cabang: string | null;
  nama_cabang: string;
  alamat: string | null;
  telepon: string | null;
  perusahaan_id: number | null;
  nama_perusahaan: string | null;
  status: string | null;
  created_at: string | null;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: '1', label: 'Aktif' },
  { value: '0', label: 'Non-aktif' },
];

const statusLabel = (s: string | null) => {
  if (s === '1') return 'Aktif';
  if (s === '0') return 'Non-aktif';
  return '-';
};

const statusBadgeClass = (s: string | null) =>
  s === '1'
    ? 'bg-green-100 text-green-700'
    : s === '0'
    ? 'bg-gray-100 text-gray-600'
    : 'bg-gray-100 text-gray-500';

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

export default function CabangPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('CABANG_CREATE');
  const canUpdate = hasPermission('CABANG_UPDATE');
  const canDelete = hasPermission('CABANG_DELETE');

  const [list, setList] = useState<Cabang[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingCabang, setEditingCabang] = useState<Cabang | null>(null);
  const [formData, setFormData] = useState({ nama_cabang: '', alamat: '', telepon: '', status: '1' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Data ──────────────────────────────────────────────────────────────

  const loadCabang = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await cabangApi.getAll({
        page,
        limit: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
      });
      const resData = (res as any)?.data;
      const items: Cabang[] = resData?.data ?? [];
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
      showError(err.message || 'Gagal memuat data cabang');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  useEffect(() => {
    loadCabang(1);
  }, [loadCabang]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ nama_cabang: '', alamat: '', telepon: '', status: '1' });
    setEditingCabang(null);
    setShowModal(false);
  };

  const handleEdit = (item: Cabang) => {
    setEditingCabang(item);
    setFormData({
      nama_cabang: item.nama_cabang,
      alamat: item.alamat || '',
      telepon: item.telepon || '',
      status: item.status === '0' ? '0' : '1',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama_cabang.trim()) {
      showError('Nama cabang wajib diisi');
      return;
    }

    setIsSubmitting(true);

    const payload = {
      nama_cabang: formData.nama_cabang.trim(),
      alamat: formData.alamat.trim() || undefined,
      telepon: formData.telepon.trim() || undefined,
      ...(editingCabang ? { status: formData.status } : {}),
    };

    try {
      if (editingCabang) {
        await cabangApi.update(editingCabang.id, payload);
        showSuccess('Cabang berhasil diperbarui');
      } else {
        await cabangApi.create(payload);
        showSuccess('Cabang berhasil ditambahkan');
      }
      resetForm();
      await loadCabang(editingCabang ? pagination.currentPage : 1);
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
      await cabangApi.delete(deleteConfirmId);
      showSuccess('Cabang berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadCabang(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus cabang');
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
              <h1 className="text-2xl font-bold text-gray-900">Cabang</h1>
              <p className="text-gray-600">Kelola data cabang bengkel.</p>
            </div>
            {canCreate && (
              <button
                onClick={() => {
                  setEditingCabang(null);
                  setFormData({ nama_cabang: '', alamat: '', telepon: '', status: '1' });
                  setShowModal(true);
                }}
                className="btn-primary flex items-center"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Cabang
              </button>
            )}
          </div>

          {/* Search & Filter */}
          <div className="card">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="relative md:col-span-2">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari nama atau kode cabang..."
                  className="input-field pl-10"
                  value={inputSearch}
                  onChange={e => setInputSearch(e.target.value)}
                />
              </div>
              <select
                className="input-field"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
              >
                {STATUS_OPTIONS.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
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
                        <th className="table-header">Kode</th>
                        <th className="table-header">Nama Cabang</th>
                        <th className="table-header">Alamat</th>
                        <th className="table-header">Telepon</th>
                        <th className="table-header">Perusahaan</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada cabang yang ditemukan' : 'Belum ada data cabang'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell font-mono text-xs text-gray-500">
                              {item.kode_cabang || '-'}
                            </td>
                            <td className="table-cell font-medium text-gray-900">
                              {item.nama_cabang}
                            </td>
                            <td className="table-cell text-sm text-gray-600 max-w-xs truncate">
                              {item.alamat || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.telepon || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.nama_perusahaan || '-'}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.status)}`}>
                                {statusLabel(item.status)}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-500">
                              {formatDateTime(item.created_at)}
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
                      {searchTerm ? 'Tidak ada cabang yang ditemukan' : 'Belum ada data cabang'}
                    </div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{item.nama_cabang}</div>
                            {item.kode_cabang && (
                              <div className="text-xs font-mono text-gray-400">{item.kode_cabang}</div>
                            )}
                          </div>
                        </div>
                        <div className="space-y-1 pt-2 border-t border-gray-50">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Alamat:</span>
                            <span className="text-gray-700 text-right max-w-[60%]">{item.alamat || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Telepon:</span>
                            <span className="text-gray-700">{item.telepon || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Perusahaan:</span>
                            <span className="text-gray-700">{item.nama_perusahaan || '-'}</span>
                          </div>
                          <div className="flex justify-between items-center text-xs text-gray-500">
                            <span>Status:</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.status)}`}>
                              {statusLabel(item.status)}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Dibuat:</span>
                            <span>{formatDateTime(item.created_at)}</span>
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
                        onClick={() => loadCabang(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadCabang(pagination.currentPage + 1)}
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
                    Manajemen Cabang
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
                  {editingCabang ? 'Edit Cabang' : 'Tambah Cabang'}
                </h2>
                {editingCabang?.kode_cabang && (
                  <p className="text-sm text-blue-100/90 mt-1 font-mono">
                    {editingCabang.kode_cabang}
                  </p>
                )}
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="cabang-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Nama Cabang <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: Cabang Jakarta Selatan"
                      value={formData.nama_cabang}
                      onChange={e => setFormData(prev => ({ ...prev, nama_cabang: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Alamat
                    </label>
                    <textarea
                      className="input-field resize-none"
                      rows={3}
                      placeholder="Alamat lengkap cabang"
                      value={formData.alamat}
                      onChange={e => setFormData(prev => ({ ...prev, alamat: e.target.value }))}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Telepon
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: 021-12345678"
                      value={formData.telepon}
                      onChange={e => setFormData(prev => ({ ...prev, telepon: e.target.value }))}
                    />
                  </div>

                  {editingCabang && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Status
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={formData.status === '1'}
                          onClick={() =>
                            setFormData(prev => ({ ...prev, status: prev.status === '1' ? '0' : '1' }))
                          }
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            formData.status === '1' ? 'bg-green-600' : 'bg-gray-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              formData.status === '1' ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <span className={`text-sm font-medium ${formData.status === '1' ? 'text-green-700' : 'text-gray-500'}`}>
                          {formData.status === '1' ? 'Aktif' : 'Non-aktif'}
                        </span>
                      </div>
                    </div>
                  )}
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
                    form="cabang-form"
                    className="btn-primary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingCabang
                        ? 'Perbarui Cabang'
                        : 'Tambah Cabang'}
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
                Apakah Anda yakin ingin menghapus cabang ini? Tindakan ini tidak dapat dibatalkan.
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
