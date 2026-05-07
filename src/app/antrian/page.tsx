'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { antrianApi, pelangganApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Antrian {
  id: number;
  nomorAntrian: string;
  statusAntrian: string; // "1" = aktif, "0" = tidak aktif
  tanggalAntrian: string;
  pelangganId: number;
  namaPelanggan: string;
  noHpPelanggan: string;
  createdAt: string;
  updatedAt: string | null;
}

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  no_hp: string;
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

function formatTanggal(iso: string) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AntrianPage() {
  const [antrianList, setAntrianList] = useState<Antrian[]>([]);
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | '0' | '1'>('');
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

  const [showModal, setShowModal] = useState(false);
  const [editingAntrian, setEditingAntrian] = useState<Antrian | null>(null);
  const [formData, setFormData] = useState({
    pelangganId: '',
    statusAntrian: '1',
  });
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── Load Pelanggan ─────────────────────────────────────────────────────────

  const loadPelanggan = useCallback(async (search = '') => {
    try {
      const res = await pelangganApi.getAll({ limit: '100', search: search || undefined });
      const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
      setPelangganList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore — form still works if empty
    }
  }, []);

  useEffect(() => {
    loadPelanggan();
  }, [loadPelanggan]);

  // Debounce pelanggan search in form
  useEffect(() => {
    const t = setTimeout(() => loadPelanggan(pelangganSearch), 400);
    return () => clearTimeout(t);
  }, [pelangganSearch, loadPelanggan]);

  // ─── Load Antrian ───────────────────────────────────────────────────────────

  const loadAntrian = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
      const res = await antrianApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: Antrian[] = resData?.data ?? [];
      setAntrianList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data antrian');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, startDate, endDate, pagination.perPage]);

  useEffect(() => {
    loadAntrian(1);
  }, [loadAntrian]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // Auto-hide success
  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(t);
  }, [success]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ pelangganId: '', statusAntrian: '1' });
    setPelangganSearch('');
    setEditingAntrian(null);
    setShowModal(false);
    setError('');
  };

  const handleEdit = (item: Antrian) => {
    setEditingAntrian(item);
    setFormData({
      pelangganId: item.pelangganId?.toString() ?? '',
      statusAntrian: item.statusAntrian || '1',
    });
    setShowModal(true);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.pelangganId) {
      setError('Pelanggan wajib dipilih');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      if (editingAntrian) {
        await antrianApi.update({
          id: editingAntrian.id,
          pelangganId: Number(formData.pelangganId),
          statusAntrian: formData.statusAntrian,
        });
        setSuccess('Antrian berhasil diperbarui');
      } else {
        await antrianApi.create({
          pelangganId: Number(formData.pelangganId),
          statusAntrian: formData.statusAntrian,
        });
        setSuccess('Antrian berhasil ditambahkan');
      }
      resetForm();
      await loadAntrian(editingAntrian ? pagination.currentPage : 1);
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    setError('');
    try {
      await antrianApi.delete(deleteConfirmId);
      setSuccess('Antrian berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        antrianList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadAntrian(newPage);
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus antrian');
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
              <h1 className="text-2xl font-bold text-gray-900">Daftar Antrian</h1>
              <p className="text-gray-600">Kelola antrian pelanggan bengkel hari ini</p>
            </div>
            <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Antrian
            </button>
          </div>

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama pelanggan / nomor antrian..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <div>
              <select
                className="input-field"
                value={statusFilter}
                onChange={e => { setStatusFilter(e.target.value as '' | '0' | '1'); }}
              >
                <option value="">Semua Status</option>
                <option value="1">Aktif</option>
                <option value="0">Tidak Aktif</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="date"
                className="input-field flex-1"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                title="Dari tanggal"
              />
              <input
                type="date"
                className="input-field flex-1"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                title="Sampai tanggal"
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
                        <th className="table-header">No. Antrian</th>
                        <th className="table-header">Pelanggan</th>
                        <th className="table-header">No. HP</th>
                        <th className="table-header">Tanggal</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {antrianList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada antrian yang ditemukan' : 'Belum ada data antrian'}
                          </td>
                        </tr>
                      ) : (
                        antrianList.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <span className="text-2xl font-bold text-gray-800 tabular-nums">
                                {item.nomorAntrian}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-medium text-gray-900">{item.namaPelanggan || '-'}</div>
                            </td>
                            <td className="table-cell text-sm text-gray-600">{item.noHpPelanggan || '-'}</td>
                            <td className="table-cell text-sm text-gray-600">{formatTanggal(item.tanggalAntrian)}</td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                item.statusAntrian === '1'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                              }`}>
                                {item.statusAntrian === '1' ? 'Aktif' : 'Tidak Aktif'}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => handleEdit(item)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => setDeleteConfirmId(item.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Hapus"
                                >
                                  <TrashIcon className="h-4 w-4" />
                                </button>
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
                  {antrianList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada antrian yang ditemukan' : 'Belum ada data antrian'}
                    </div>
                  ) : (
                    antrianList.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <span className="text-3xl font-bold text-gray-800 tabular-nums leading-none">
                              {item.nomorAntrian}
                            </span>
                            <div>
                              <div className="text-sm font-medium text-gray-900">{item.namaPelanggan || '-'}</div>
                              <div className="text-xs text-gray-500">{item.noHpPelanggan || ''}</div>
                            </div>
                          </div>
                          <div className="flex space-x-1">
                            <button onClick={() => handleEdit(item)} className="text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors">
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button onClick={() => setDeleteConfirmId(item.id)} className="text-red-600 hover:bg-red-50 rounded-lg p-2 transition-colors">
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-gray-50">
                          <span className="text-xs text-gray-500">{formatTanggal(item.tanggalAntrian)}</span>
                          <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${
                            item.statusAntrian === '1' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {item.statusAntrian === '1' ? 'Aktif' : 'Tidak Aktif'}
                          </span>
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
                        onClick={() => loadAntrian(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadAntrian(pagination.currentPage + 1)}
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
            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>

              {/* Header */}
              <div className="flex justify-between items-center pb-4 border-b border-gray-200 mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingAntrian ? 'Edit Antrian' : 'Tambah Antrian'}
                </h2>
                <button type="button" onClick={resetForm} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2">
                  <svg className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <p className="text-sm text-red-700 flex-1">{error}</p>
                  <button onClick={() => setError('')} className="text-red-400 hover:text-red-600">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Pilih Pelanggan */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Pelanggan <span className="text-red-500">*</span>
                  </label>
                  {/* Search pelanggan */}
                  <input
                    type="text"
                    placeholder="Ketik untuk cari pelanggan..."
                    className="input-field mb-2"
                    value={pelangganSearch}
                    onChange={e => setPelangganSearch(e.target.value)}
                  />
                  <select
                    className="input-field"
                    value={formData.pelangganId}
                    onChange={e => setFormData(prev => ({ ...prev, pelangganId: e.target.value }))}
                    required
                    size={pelangganList.length > 0 ? Math.min(pelangganList.length + 1, 6) : 3}
                  >
                    <option value="">-- Pilih Pelanggan --</option>
                    {pelangganList.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nama_pelanggan} {p.no_hp ? `(${p.no_hp})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status — hanya tampil saat edit */}
                {editingAntrian && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select
                      className="input-field"
                      value={formData.statusAntrian}
                      onChange={e => setFormData(prev => ({ ...prev, statusAntrian: e.target.value }))}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Tidak Aktif</option>
                    </select>
                  </div>
                )}

                {/* Info nomor antrian */}
                {!editingAntrian && (
                  <p className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                    Nomor antrian akan di-generate otomatis secara urut untuk hari ini.
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={resetForm} className="btn-secondary" disabled={isSubmitting}>
                    Batal
                  </button>
                  <button type="submit" className="btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? 'Menyimpan...' : editingAntrian ? 'Perbarui' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus antrian ini? Tindakan ini tidak dapat dibatalkan.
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
