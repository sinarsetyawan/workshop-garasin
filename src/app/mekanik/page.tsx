'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { mekanikApi, cabangApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Mekanik {
  id: number;
  kodeMekanik: string;
  nama: string;
  noHp: string;
  email: string;
  spesialisasi: string;
  pengalaman: string;
  alamat: string;
  status: string; // "0" = non-aktif, "1" = aktif
  cabangIds?: number[];
  createdAt: string;
  updatedAt: string | null;
}

interface Cabang {
  id: number;
  namaCabang: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MekanikPage() {
  const [mekanikList, setMekanikList] = useState<Mekanik[]>([]);
  const [cabangList, setCabangList] = useState<Cabang[]>([]);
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
  const [editingMekanik, setEditingMekanik] = useState<Mekanik | null>(null);
  const [formData, setFormData] = useState({
    nama: '',
    noHp: '',
    email: '',
    spesialisasi: '',
    pengalaman: '',
    alamat: '',
    status: '1',
    cabangIds: [] as number[],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadMekanik = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await mekanikApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
      });
      const resData = (res as any)?.data;
      const items: Mekanik[] = resData?.data ?? [];
      setMekanikList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading mekanik:', err);
      showError(err.message || 'Gagal memuat data mekanik');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  useEffect(() => {
    loadMekanik(1);
  }, [loadMekanik]);

  // Debounce search — tunggu 500ms setelah berhenti mengetik baru hit API
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(inputSearch);
    }, 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // Muat daftar cabang sekali (untuk penempatan/membership mekanik)
  useEffect(() => {
    const loadCabang = async () => {
      try {
        const res: any = await cabangApi.getAll({ limit: 100, status: '1' });
        const items = res?.data?.data ?? res?.data ?? [];
        setCabangList(
          (items as any[]).map(c => ({
            id: c.id,
            namaCabang: c.nama_cabang ?? c.namaCabang ?? c.nama ?? `Cabang ${c.id}`,
          })),
        );
      } catch (err) {
        console.error('Gagal memuat cabang', err);
      }
    };
    loadCabang();
  }, []);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ nama: '', noHp: '', email: '', spesialisasi: '', pengalaman: '', alamat: '', status: '1', cabangIds: [] });
    setEditingMekanik(null);
    setShowModal(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const toggleCabang = (id: number) => {
    setFormData(prev => ({
      ...prev,
      cabangIds: prev.cabangIds.includes(id)
        ? prev.cabangIds.filter(c => c !== id)
        : [...prev.cabangIds, id],
    }));
  };

  const handleEdit = (item: Mekanik) => {
    setEditingMekanik(item);
    setFormData({
      nama: item.nama || '',
      noHp: item.noHp || '',
      email: item.email || '',
      spesialisasi: item.spesialisasi || '',
      pengalaman: item.pengalaman || '',
      alamat: item.alamat || '',
      status: item.status || '1',
      cabangIds: item.cabangIds ?? [],
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama.trim()) {
      showError('Nama mekanik wajib diisi');
      return;
    }
    if (formData.cabangIds.length === 0) {
      showError('Pilih minimal satu cabang penempatan');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingMekanik) {
        await mekanikApi.update({
          id: editingMekanik.id,
          nama: formData.nama.trim(),
          noHp: formData.noHp.trim(),
          email: formData.email.trim(),
          spesialisasi: formData.spesialisasi.trim(),
          pengalaman: formData.pengalaman.trim(),
          alamat: formData.alamat.trim(),
          status: formData.status,
          cabangIds: formData.cabangIds,
        });
        showSuccess('Mekanik berhasil diperbarui');
      } else {
        await mekanikApi.create({
          nama: formData.nama.trim(),
          noHp: formData.noHp.trim(),
          email: formData.email.trim(),
          spesialisasi: formData.spesialisasi.trim(),
          pengalaman: formData.pengalaman.trim(),
          alamat: formData.alamat.trim(),
          status: formData.status,
          cabangIds: formData.cabangIds,
        });
        showSuccess('Mekanik berhasil ditambahkan');
      }
      resetForm();
      await loadMekanik(editingMekanik ? pagination.currentPage : 1);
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
      await mekanikApi.delete(deleteConfirmId);
      showSuccess('Mekanik berhasil dihapus');
      setDeleteConfirmId(null);
      // Jika halaman terakhir hanya satu item, mundur 1 hal
      const newPage =
        mekanikList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadMekanik(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus mekanik');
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
              <h1 className="text-2xl font-bold text-gray-900">Master Data Mekanik</h1>
              <p className="text-gray-600">Kelola data mekanik bengkel Anda</p>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary flex items-center"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Mekanik
            </button>
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari mekanik..."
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
                <p className="text-gray-600">Memuat data...</p>
              </div>
            ) : (
              <>
                {/* Desktop view */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">No</th>
                        <th className="table-header">Nama Mekanik</th>
                        <th className="table-header">Kontak</th>
                        <th className="table-header">Spesialisasi</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {mekanikList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada data mekanik yang ditemukan' : 'Belum ada data mekanik'}
                          </td>
                        </tr>
                      ) : (
                        mekanikList.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + idx + 1}
                            </td>
                            <td className="table-cell">
                              <div className="flex items-center">
                                <UserCircleIcon className="h-8 w-8 text-gray-400 mr-3" />
                                <div>
                                  <div className="text-sm font-medium text-gray-900">
                                    {item.nama}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    {item.kodeMekanik}
                                  </div>
                                  {item.alamat && (
                                    <div className="text-sm text-gray-500 truncate max-w-xs mt-0.5">
                                      {item.alamat}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="table-cell">
                              <div>{item.noHp}</div>
                              <div className="text-gray-500">{item.email}</div>
                            </td>
                            <td className="table-cell">{item.spesialisasi || '-'}</td>
                            <td className="table-cell">
                              <span
                                className={`px-2 py-1 rounded-full text-xs font-medium ${item.status === '1'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                                  }`}
                              >
                                {item.status === '1' ? 'Aktif' : 'Non-aktif'}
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

                {/* Mobile view */}
                <div className="lg:hidden space-y-4">
                  {mekanikList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada data mekanik yang ditemukan' : 'Belum ada data mekanik'}
                    </div>
                  ) : (
                    mekanikList.map((item, idx) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center">
                            <UserCircleIcon className="h-10 w-10 text-gray-400 mr-3" />
                            <div>
                              <h4 className="text-sm font-medium text-gray-900">
                                {item.nama}
                              </h4>
                              <p className="text-xs text-gray-500">
                                {item.kodeMekanik}
                              </p>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleEdit(item)}
                              className="text-blue-600 hover:bg-blue-50 focus:bg-blue-50 rounded-lg p-2 transition-colors"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="text-red-600 hover:bg-red-50 focus:bg-red-50 rounded-lg p-2 transition-colors"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 mt-2 pt-2 border-t border-gray-50">
                          {item.noHp && (
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Telepon:</span>
                              <span className="text-xs text-gray-900 font-medium">{item.noHp}</span>
                            </div>
                          )}
                          {item.email && (
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Email:</span>
                              <span className="text-xs text-gray-900 truncate ml-2">{item.email}</span>
                            </div>
                          )}
                          {item.spesialisasi && (
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Spesialisasi:</span>
                              <span className="text-xs text-gray-900">{item.spesialisasi}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center pt-2">
                            <span
                              className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${item.status === '1'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                              {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                            </span>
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
                        onClick={() => loadMekanik(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadMekanik(pagination.currentPage + 1)}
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
                    {editingMekanik ? 'Edit Mekanik' : 'Tambah Mekanik'}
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
                  {/* Nama Mekanik */}
                  <div>
                    <label htmlFor="nama" className="block text-sm font-medium text-gray-700 mb-1">
                      Nama Mekanik <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="nama"
                      name="nama"
                      required
                      className="input-field"
                      placeholder="Contoh: M. Ashraf"
                      value={formData.nama}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Telepon */}
                    <div>
                      <label htmlFor="noHp" className="block text-sm font-medium text-gray-700 mb-1">
                        No. Telepon
                      </label>
                      <input
                        type="tel"
                        id="noHp"
                        name="noHp"
                        className="input-field"
                        placeholder="0812xxxxxx"
                        value={formData.noHp}
                        onChange={handleChange}
                      />
                    </div>

                    {/* Email */}
                    <div>
                      <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        className="input-field"
                        placeholder="mekanik@email.com"
                        value={formData.email}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  {/* Spesialisasi */}
                  <div>
                    <label htmlFor="spesialisasi" className="block text-sm font-medium text-gray-700 mb-1">
                      Spesialisasi
                    </label>
                    <input
                      type="text"
                      id="spesialisasi"
                      name="spesialisasi"
                      className="input-field"
                      placeholder="Contoh: Kaki kaki, motor bebek"
                      value={formData.spesialisasi}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Pengalaman */}
                  <div>
                    <label htmlFor="pengalaman" className="block text-sm font-medium text-gray-700 mb-1">
                      Pengalaman
                    </label>
                    <textarea
                      id="pengalaman"
                      name="pengalaman"
                      rows={2}
                      className="input-field resize-none"
                      placeholder="Contoh: 5 tahun di Astra Honda"
                      value={formData.pengalaman}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Alamat */}
                  <div>
                    <label htmlFor="alamat" className="block text-sm font-medium text-gray-700 mb-1">
                      Alamat
                    </label>
                    <textarea
                      id="alamat"
                      name="alamat"
                      rows={2}
                      className="input-field resize-none"
                      placeholder="Contoh: Jl. Diponegoro No 10"
                      value={formData.alamat}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Cabang Penempatan (membership) */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Cabang Penempatan <span className="text-red-500">*</span>
                    </label>
                    <p className="text-xs text-gray-500 mb-2">
                      Mekanik hanya muncul pada transaksi di cabang yang dipilih.
                    </p>
                    {cabangList.length === 0 ? (
                      <p className="text-sm text-gray-400">Belum ada data cabang.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-lg border border-gray-200 p-3">
                        {cabangList.map(cab => (
                          <label key={cab.id} className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-gray-300"
                              checked={formData.cabangIds.includes(cab.id)}
                              onChange={() => toggleCabang(cab.id)}
                            />
                            <span className="text-sm text-gray-700">{cab.namaCabang}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      id="status"
                      name="status"
                      className="input-field"
                      value={formData.status}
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
                        {isSubmitting ? 'Menyimpan...' : editingMekanik ? 'Perbarui' : 'Simpan'}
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
                Apakah Anda yakin ingin menghapus mekanik ini? Tindakan ini tidak dapat dibatalkan.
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