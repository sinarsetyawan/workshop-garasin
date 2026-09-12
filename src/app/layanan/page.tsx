'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { layananApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import Modal from '@/components/ui/Modal';
import Pagination from '@/components/ui/Pagination';
import FormField from '@/components/ui/FormField';
import ImportLayananModal from '@/components/layanan/ImportLayananModal';
import type { PaginationInfo } from '@/types/api';
import type { Layanan } from '@/types/layanan';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  WrenchScrewdriverIcon,
  CheckCircleIcon,
} from '@/components/Icons';

const formatDurasi = (minutes?: number | null) => {
  const m = minutes ?? 0;
  if (m <= 0) return '-';
  const jam = Math.floor(m / 60);
  const menit = m % 60;
  if (jam === 0) return `${menit} menit`;
  if (menit === 0) return `${jam} jam`;
  return `${jam} jam ${menit} menit`;
};

export default function LayananPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('LAYANAN_CREATE');
  const canUpdate = hasPermission('LAYANAN_UPDATE');
  const canDelete = hasPermission('LAYANAN_DELETE');

  const [layananList, setLayananList] = useState<Layanan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'AKTIF' | 'NON_AKTIF'>('');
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
  const [editingLayanan, setEditingLayanan] = useState<Layanan | null>(null);
  const [formData, setFormData] = useState({
    namaLayanan: '',
    durasi: '',
    hargaLayanan: '',
    statusLayanan: '1',
    namaOverride: '',
    hargaLayananOverride: '',
    durasiOverride: '',
    isPublish: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadLayanan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await layananApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
      });
      const resData = res.data;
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
      showError(err.message || 'Gagal memuat data layanan');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, statusFilter, pagination.perPage]);

  useEffect(() => {
    loadLayanan(1);
  }, [loadLayanan]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  const resetForm = () => {
    setFormData({
      namaLayanan: '',
      durasi: '',
      hargaLayanan: '',
      statusLayanan: '1',
      namaOverride: '',
      hargaLayananOverride: '',
      durasiOverride: '',
      isPublish: false,
    });
    setEditingLayanan(null);
    setShowModal(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleEdit = (item: Layanan) => {
    setEditingLayanan(item);
    setFormData({
      namaLayanan: item.namaLayananMaster ?? item.namaLayanan,
      durasi: (item.durasiMaster ?? item.durasi)?.toString() ?? '',
      hargaLayanan: (item.hargaLayananMaster ?? item.hargaLayanan)?.toString() ?? '',
      statusLayanan: item.statusLayanan,
      namaOverride: item.namaOverride ?? '',
      hargaLayananOverride: item.hargaLayananOverride != null ? item.hargaLayananOverride.toString() : '',
      durasiOverride: item.durasiOverride != null ? item.durasiOverride.toString() : '',
      isPublish: item.isPublish ?? false,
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
    const durasi = parseInt(formData.durasi, 10);
    if (isNaN(harga) || harga < 0 || isNaN(durasi) || durasi < 0) {
      showError('Harga atau durasi tidak valid');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        namaLayanan: formData.namaLayanan.trim(),
        durasi,
        hargaLayanan: harga,
        statusLayanan: formData.statusLayanan,
        namaOverride: formData.namaOverride.trim() || null,
        hargaLayananOverride: formData.hargaLayananOverride ? parseFloat(formData.hargaLayananOverride) : null,
        durasiOverride: formData.durasiOverride ? parseInt(formData.durasiOverride, 10) : null,
        isPublish: formData.isPublish,
      };
      if (editingLayanan) {
        await layananApi.update({ id: editingLayanan.id, ...payload });
        showSuccess('Layanan berhasil diperbarui');
      } else {
        await layananApi.create(payload);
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

  const handleActivate = async (id: number) => {
    try {
      await layananApi.activate(id);
      showSuccess('Layanan diaktifkan di cabang ini');
      await loadLayanan(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal mengaktifkan layanan');
    }
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await layananApi.delete(deleteConfirmId);
      showSuccess('Layanan dinonaktifkan di cabang ini');
      setDeleteConfirmId(null);
      const newPage = layananList.length === 1 && pagination.currentPage > 1
        ? pagination.currentPage - 1
        : pagination.currentPage;
      await loadLayanan(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menonaktifkan layanan');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Data Layanan</h1>
              <p className="text-gray-600">Kelola layanan operasional di cabang ini</p>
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
                <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Tambah Layanan
                </button>
              )}
            </div>
          </div>

          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari layanan atau kode SV..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as '' | 'AKTIF' | 'NON_AKTIF')}
            >
              <option value="">Semua Status Cabang</option>
              <option value="AKTIF">Aktif</option>
              <option value="NON_AKTIF">Non-aktif</option>
            </select>
          </div>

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
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Layanan</th>
                        <th className="table-header">Durasi</th>
                        <th className="table-header">Harga</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {layananList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada layanan ditemukan' : 'Belum ada layanan di cabang ini'}
                          </td>
                        </tr>
                      ) : (
                        layananList.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <div className="flex items-center">
                                <WrenchScrewdriverIcon className="h-8 w-8 text-gray-400 mr-3" />
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{item.namaLayanan}</div>
                                  <div className="text-xs text-gray-500 font-mono">{item.kodeLayanan}</div>
                                  {item.namaOverride && (
                                    <div className="text-xs text-amber-600">Master: {item.namaLayananMaster}</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="table-cell text-gray-600">
                              {formatDurasi(item.durasi)}
                              {item.durasiOverride != null && (
                                <div className="text-xs text-amber-600">Master: {formatDurasi(item.durasiMaster)}</div>
                              )}
                            </td>
                            <td className="table-cell font-semibold text-green-600">
                              {formatCurrency(item.hargaLayanan)}
                              {item.hargaLayananOverride != null && (
                                <div className="text-xs text-amber-600">
                                  Master: {formatCurrency(item.hargaLayananMaster ?? 0)}
                                </div>
                              )}
                            </td>
                            <td className="table-cell">
                              <div className="flex flex-col gap-1 items-start">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${item.statusCabang === 'AKTIF' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                  Cabang: {item.statusCabang === 'AKTIF' ? 'Aktif' : 'Non-aktif'}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${item.statusLayanan === '1' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                  Master: {item.statusLayanan === '1' ? 'Aktif' : 'Non-aktif'}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${item.isPublish ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                                  Booking: {item.isPublish ? 'Published' : 'Draft'}
                                </span>
                              </div>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                {canUpdate && (
                                  <button onClick={() => handleEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                                    <PencilIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canUpdate && item.statusCabang === 'NON_AKTIF' && (
                                  <button onClick={() => handleActivate(item.id)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg" title="Aktifkan">
                                    <CheckCircleIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canDelete && item.statusCabang === 'AKTIF' && (
                                  <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg" title="Nonaktifkan">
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
                <Pagination
                  currentPage={pagination.currentPage}
                  totalPages={pagination.totalPages}
                  hasNext={pagination.hasNext}
                  hasPrevious={pagination.hasPrevious}
                  onPageChange={loadLayanan}
                />
              </>
            )}
          </div>
        </div>

        <Modal
          open={showModal}
          onClose={resetForm}
          title={editingLayanan ? 'Edit Layanan' : 'Tambah Layanan'}
          contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <div className="px-1">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Field master berlaku untuk semua cabang. Override di bawah hanya untuk <span className="font-semibold">cabang ini</span>.
              </div>
              <FormField label="Nama Layanan (Master)" htmlFor="namaLayanan" required>
                <input type="text" id="namaLayanan" name="namaLayanan" required className="input-field"
                  value={formData.namaLayanan} onChange={handleChange} />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Durasi Master (menit)" htmlFor="durasi" required>
                  <input type="number" id="durasi" name="durasi" required min="0" className="input-field"
                    value={formData.durasi} onChange={handleChange} />
                </FormField>
                <FormField label="Harga Master (Rp)" htmlFor="hargaLayanan" required>
                  <input type="number" id="hargaLayanan" name="hargaLayanan" required min="0" className="input-field"
                    value={formData.hargaLayanan} onChange={handleChange} />
                </FormField>
              </div>
              <FormField label="Status Master" htmlFor="statusLayanan">
                <select id="statusLayanan" name="statusLayanan" className="input-field"
                  value={formData.statusLayanan} onChange={handleChange}>
                  <option value="1">Aktif</option>
                  <option value="0">Non-aktif</option>
                </select>
              </FormField>

              <div className="border-t pt-4 space-y-4">
                <p className="text-sm font-medium text-gray-700">Override Cabang (opsional)</p>
                <FormField label="Nama Override" htmlFor="namaOverride">
                  <input type="text" id="namaOverride" name="namaOverride" className="input-field"
                    placeholder="Kosong = pakai nama master" value={formData.namaOverride} onChange={handleChange} />
                </FormField>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Override Harga (Rp)" htmlFor="hargaLayananOverride">
                    <input type="number" id="hargaLayananOverride" name="hargaLayananOverride" min="0"
                      className="input-field" placeholder="Kosong = harga master"
                      value={formData.hargaLayananOverride} onChange={handleChange} />
                  </FormField>
                  <FormField label="Override Durasi (menit)" htmlFor="durasiOverride">
                    <input type="number" id="durasiOverride" name="durasiOverride" min="0"
                      className="input-field" placeholder="Kosong = durasi master"
                      value={formData.durasiOverride} onChange={handleChange} />
                  </FormField>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" name="isPublish" checked={formData.isPublish} onChange={handleChange}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                  <span className="text-sm text-gray-700">Tampilkan di Booking (customer app)</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" onClick={resetForm} className="btn-secondary" disabled={isSubmitting}>Batal</button>
                <button type="submit" className="btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : editingLayanan ? 'Perbarui' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </Modal>

        {/* ── Modal Import Layanan dari Excel ── */}
        <ImportLayananModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImported={() => loadLayanan(1)}
        />

        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Nonaktifkan</h2>
              <p className="text-gray-600 mb-6">
                Layanan akan dinonaktifkan di cabang ini. Master layanan tetap ada dan bisa diaktifkan kembali.
              </p>
              <div className="flex justify-end space-x-3">
                <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>Batal</button>
                <button onClick={handleDeleteConfirm} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50" disabled={isDeleting}>
                  {isDeleting ? 'Menonaktifkan...' : 'Nonaktifkan'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
