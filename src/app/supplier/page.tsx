'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { supplierApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import ImportSupplierModal from '@/components/ImportSupplierModal';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Supplier {
  id: number;
  // Kode unik per perusahaan: 2 digit nomor cabang + 3 digit sequence (mis. "01001").
  kodeSupplier?: string | null;
  namaSupplier: string;
  noHp: string;
  email: string;
  alamat: string;
  namaKontak: string;
  status: string; // "0" = non-aktif, "1" = aktif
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

// ─── Component ────────────────────────────────────────────────────────────────

export default function SupplierPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('SUPPLIER_CREATE');
  const canUpdate = hasPermission('SUPPLIER_UPDATE');
  const canDelete = hasPermission('SUPPLIER_DELETE');

  const [supplierList, setSupplierList] = useState<Supplier[]>([]);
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
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [formData, setFormData] = useState({
    namaSupplier: '',
    noHp: '',
    email: '',
    alamat: '',
    namaKontak: '',
    status: '1',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadSupplier = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await supplierApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: Supplier[] = resData?.data ?? [];
      setSupplierList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading supplier:', err);
      showError(err.message || 'Gagal memuat data supplier');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, startDate, endDate, pagination.perPage]);

  useEffect(() => {
    loadSupplier(1);
  }, [loadSupplier]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ namaSupplier: '', noHp: '', email: '', alamat: '', namaKontak: '', status: '1' });
    setEditingSupplier(null);
    setShowModal(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEdit = (item: Supplier) => {
    setEditingSupplier(item);
    setFormData({
      namaSupplier: item.namaSupplier || '',
      noHp: item.noHp || '',
      email: item.email || '',
      alamat: item.alamat || '',
      namaKontak: item.namaKontak || '',
      status: item.status || '1',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.namaSupplier.trim()) {
      showError('Nama supplier wajib diisi');
      return;
    }
    if (!formData.alamat.trim()) {
      showError('Alamat wajib diisi');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingSupplier) {
        await supplierApi.update({
          id: editingSupplier.id,
          namaSupplier: formData.namaSupplier.trim(),
          noHp: formData.noHp.trim() || undefined,
          email: formData.email.trim() || undefined,
          alamat: formData.alamat.trim(),
          namaKontak: formData.namaKontak.trim() || undefined,
          status: formData.status,
        });
        showSuccess('Supplier berhasil diperbarui');
      } else {
        await supplierApi.create({
          namaSupplier: formData.namaSupplier.trim(),
          noHp: formData.noHp.trim() || undefined,
          email: formData.email.trim() || undefined,
          alamat: formData.alamat.trim(),
          namaKontak: formData.namaKontak.trim() || undefined,
        });
        showSuccess('Supplier berhasil ditambahkan');
      }
      resetForm();
      await loadSupplier(editingSupplier ? pagination.currentPage : 1);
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
      await supplierApi.delete(deleteConfirmId);
      showSuccess('Supplier berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        supplierList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadSupplier(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus supplier');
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
              <h1 className="text-2xl font-bold text-gray-900">Master Data Supplier</h1>
              <p className="text-gray-600">Kelola data supplier bengkel Anda</p>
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
                  onClick={() => setShowModal(true)}
                  className="btn-primary flex items-center"
                >
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Tambah Supplier
                </button>
              )}
            </div>
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama, kode, atau kontak (min. 3 karakter)..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
              <select
                className="input-field md:w-1/3"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as '' | '0' | '1')}
              >
                <option value="">Semua Status</option>
                <option value="1">Aktif</option>
                <option value="0">Non-aktif</option>
              </select>
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => {
                  setStartDate(start);
                  setEndDate(end);
                }}
                className="flex-1"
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
                {/* Desktop view */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">No</th>
                        <th className="table-header">Kode</th>
                        <th className="table-header">Nama Supplier</th>
                        <th className="table-header">Kontak</th>
                        <th className="table-header">Nama Kontak</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {supplierList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada data supplier yang ditemukan' : 'Belum ada data supplier'}
                          </td>
                        </tr>
                      ) : (
                        supplierList.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + idx + 1}
                            </td>
                            <td className="table-cell">
                              <span className="text-xs font-mono text-gray-500">{item.kodeSupplier || '-'}</span>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-medium text-gray-900">{item.namaSupplier}</div>
                              {item.alamat && (
                                <div className="text-xs text-gray-500 truncate max-w-xs mt-0.5">{item.alamat}</div>
                              )}
                            </td>
                            <td className="table-cell">
                              {item.noHp && <div className="text-sm">{item.noHp}</div>}
                              {item.email && <div className="text-sm text-gray-500">{item.email}</div>}
                            </td>
                            <td className="table-cell text-sm">{item.namaKontak || '-'}</td>
                            <td className="table-cell">
                              <span
                                className={`px-2 py-1 rounded-full text-xs font-medium ${
                                  item.status === '1'
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                {item.status === '1' ? 'Aktif' : 'Non-aktif'}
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

                {/* Mobile view */}
                <div className="lg:hidden space-y-4">
                  {supplierList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada data supplier yang ditemukan' : 'Belum ada data supplier'}
                    </div>
                  ) : (
                    supplierList.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            {item.kodeSupplier && (
                              <p className="text-xs font-mono text-gray-500">{item.kodeSupplier}</p>
                            )}
                            <h4 className="text-sm font-medium text-gray-900">{item.namaSupplier}</h4>
                            {item.namaKontak && (
                              <p className="text-xs text-gray-500">Kontak: {item.namaKontak}</p>
                            )}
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
                          {item.alamat && (
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Alamat:</span>
                              <span className="text-xs text-gray-900 text-right ml-2 max-w-[60%]">{item.alamat}</span>
                            </div>
                          )}
                          <div className="pt-2">
                            <span
                              className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${
                                item.status === '1'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                            </span>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                          {canUpdate && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="text-red-600 hover:bg-red-50 rounded-lg p-2 transition-colors"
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
                        onClick={() => loadSupplier(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadSupplier(pagination.currentPage + 1)}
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
                    {editingSupplier ? 'Edit Supplier' : 'Tambah Supplier'}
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

                  {/* Nama Supplier */}
                  <div>
                    <label htmlFor="namaSupplier" className="block text-sm font-medium text-gray-700 mb-1">
                      Nama Supplier <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="namaSupplier"
                      name="namaSupplier"
                      required
                      className="input-field"
                      placeholder="Contoh: PT. Berkah Sentosa"
                      value={formData.namaSupplier}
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
                        placeholder="supplier@email.com"
                        value={formData.email}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  {/* Nama Kontak */}
                  <div>
                    <label htmlFor="namaKontak" className="block text-sm font-medium text-gray-700 mb-1">
                      Nama Kontak Person
                    </label>
                    <input
                      type="text"
                      id="namaKontak"
                      name="namaKontak"
                      className="input-field"
                      placeholder="Contoh: Budi Santoso"
                      value={formData.namaKontak}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Alamat */}
                  <div>
                    <label htmlFor="alamat" className="block text-sm font-medium text-gray-700 mb-1">
                      Alamat <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      id="alamat"
                      name="alamat"
                      rows={3}
                      required
                      className="input-field resize-none"
                      placeholder="Contoh: Jl. Merdeka No. 10, Jakarta"
                      value={formData.alamat}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Status — hanya tampil saat edit */}
                  {editingSupplier && (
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
                  )}

                  <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                    <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                      <button type="button" onClick={resetForm} className="btn-secondary w-full sm:w-auto" disabled={isSubmitting}>
                        Batal
                      </button>
                      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={isSubmitting}>
                        {isSubmitting ? 'Menyimpan...' : editingSupplier ? 'Perbarui' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Import Supplier dari Excel ── */}
        <ImportSupplierModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImported={() => loadSupplier(1)}
        />

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus supplier ini? Tindakan ini tidak dapat dibatalkan.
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
