'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { layananApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Layanan {
  id: number;
  namaLayanan: string;
  durasi: number; // durasi proses layanan dalam menit
  hargaLayanan: number;
  statusLayanan: string; // "0" = non-aktif, "1" = aktif
  createdAt: string;
  updatedAt: string | null;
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

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);

// Format durasi (menit) → "45 menit" / "1 jam 30 menit" / "2 jam"
const formatDurasi = (minutes?: number | null) => {
  const m = minutes ?? 0;
  if (m <= 0) return '-';
  const jam = Math.floor(m / 60);
  const menit = m % 60;
  if (jam === 0) return `${menit} menit`;
  if (menit === 0) return `${jam} jam`;
  return `${jam} jam ${menit} menit`;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function LayananPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('LAYANAN_CREATE');
  const canUpdate = hasPermission('LAYANAN_UPDATE');
  const canDelete = hasPermission('LAYANAN_DELETE');

  const [layananList, setLayananList] = useState<Layanan[]>([]);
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
  const [editingLayanan, setEditingLayanan] = useState<Layanan | null>(null);
  const [formData, setFormData] = useState({
    namaLayanan: '',
    durasi: '',
    hargaLayanan: '',
    statusLayanan: '1',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadLayanan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await layananApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
      });
      const resData = (res as any)?.data;
      const items: Layanan[] = resData?.data ?? [];
      setLayananList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading layanan:', err);
      showError(err.message || 'Gagal memuat data layanan');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  useEffect(() => {
    loadLayanan(1);
  }, [loadLayanan]);

  // Debounce search — tunggu 500ms setelah berhenti mengetik baru hit API
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(inputSearch);
    }, 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ namaLayanan: '', durasi: '', hargaLayanan: '', statusLayanan: '1' });
    setEditingLayanan(null);
    setShowModal(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEdit = (item: Layanan) => {
    setEditingLayanan(item);
    setFormData({
      namaLayanan: item.namaLayanan,
      durasi: item.durasi?.toString() ?? '',
      hargaLayanan: item.hargaLayanan.toString(),
      statusLayanan: item.statusLayanan,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.namaLayanan.trim()) {
      showError('Nama layanan wajib diisi');
      return;
    }
    const harga = parseFloat(formData.hargaLayanan);
    if (isNaN(harga) || harga < 0) {
      showError('Harga tidak valid');
      return;
    }
    const durasi = parseInt(formData.durasi, 10);
    if (isNaN(durasi) || durasi < 0) {
      showError('Durasi tidak valid');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingLayanan) {
        await layananApi.update({
          id: editingLayanan.id,
          namaLayanan: formData.namaLayanan.trim(),
          durasi,
          hargaLayanan: harga,
          statusLayanan: formData.statusLayanan,
        });
        showSuccess('Layanan berhasil diperbarui');
      } else {
        await layananApi.create({
          namaLayanan: formData.namaLayanan.trim(),
          durasi,
          hargaLayanan: harga,
          statusLayanan: formData.statusLayanan,
        });
        showSuccess('Layanan berhasil ditambahkan');
      }
      resetForm();
      await loadLayanan(editingLayanan ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await layananApi.delete(deleteConfirmId);
      showSuccess('Layanan berhasil dihapus');
      setDeleteConfirmId(null);
      // Jika halaman terakhir hanya satu item, mundur 1 hal
      const newPage =
        layananList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadLayanan(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus layanan');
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
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Layanan</h1>
              <p className="text-gray-600">Kelola layanan servis bengkel Anda</p>
            </div>
            {canCreate && (
              <button
                onClick={() => setShowModal(true)}
                className="btn-primary flex items-center"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Layanan
              </button>
            )}
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari layanan..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <div>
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
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data layanan...</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr>
                        <th className="table-header">No</th>
                        <th className="table-header">Nama Layanan</th>
                        <th className="table-header">Durasi</th>
                        <th className="table-header">Harga</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {layananList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada layanan yang ditemukan' : 'Belum ada layanan'}
                          </td>
                        </tr>
                      ) : (
                        layananList.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + idx + 1}
                            </td>
                            <td className="table-cell font-medium">{item.namaLayanan}</td>
                            <td className="table-cell text-gray-600">{formatDurasi(item.durasi)}</td>
                            <td className="table-cell font-semibold text-green-600">
                              {formatCurrency(item.hargaLayanan)}
                            </td>
                            <td className="table-cell">
                              <span
                                className={`px-2 py-1 rounded-full text-xs font-medium ${item.statusLayanan === '1'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                                  }`}
                              >
                                {item.statusLayanan === '1' ? 'Aktif' : 'Non-aktif'}
                              </span>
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

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Halaman {pagination.currentPage} dari {pagination.totalPages}
                      {' '}({pagination.totalItems} item)
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadLayanan(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadLayanan(pagination.currentPage + 1)}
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
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>

              {/* Sticky Header */}
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingLayanan ? 'Edit Layanan' : 'Tambah Layanan'}
                  </h2>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

              </div>

              <div className="px-1">
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Nama Layanan */}
                  <div>
                    <label htmlFor="namaLayanan" className="block text-sm font-medium text-gray-700 mb-1">
                      Nama Layanan <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="namaLayanan"
                      name="namaLayanan"
                      required
                      className="input-field"
                      placeholder="Contoh: Servis Ringan"
                      value={formData.namaLayanan}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Durasi */}
                  <div>
                    <label htmlFor="durasi" className="block text-sm font-medium text-gray-700 mb-1">
                      Durasi Pengerjaan (menit) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      id="durasi"
                      name="durasi"
                      required
                      min="0"
                      className="input-field"
                      placeholder="60"
                      value={formData.durasi}
                      onChange={handleChange}
                    />
                    <p className="text-xs text-gray-400 mt-1">Estimasi lama proses layanan, dipakai menghitung estimasi pengerjaan transaksi.</p>
                  </div>

                  {/* Harga */}
                  <div>
                    <label htmlFor="hargaLayanan" className="block text-sm font-medium text-gray-700 mb-1">
                      Harga (Rp) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      id="hargaLayanan"
                      name="hargaLayanan"
                      required
                      min="0"
                      className="input-field"
                      placeholder="50000"
                      value={formData.hargaLayanan}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="statusLayanan" className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      id="statusLayanan"
                      name="statusLayanan"
                      className="input-field"
                      value={formData.statusLayanan}
                      onChange={handleChange}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Non-aktif</option>
                    </select>
                  </div>

                  <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                    <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                      <button type="button" onClick={resetForm} className="btn-secondary w-full sm:w-auto" disabled={isSubmitting}>
                        Batal
                      </button>
                      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={isSubmitting}>
                        {isSubmitting ? 'Menyimpan...' : editingLayanan ? 'Perbarui' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                </form>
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
                Apakah Anda yakin ingin menghapus layanan ini? Tindakan ini tidak dapat dibatalkan.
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