'use client';

import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { layananApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import Modal from '@/components/ui/Modal';
import Pagination from '@/components/ui/Pagination';
import FormField from '@/components/ui/FormField';
import LayananCabangModal from '@/components/layanan/LayananCabangModal';
import type { PaginationInfo } from '@/types/api';
import type { Layanan } from '@/types/layanan';
import {
  PlusIcon,
  PencilIcon,
  MagnifyingGlassIcon,
  WrenchScrewdriverIcon,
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

export default function MasterLayananPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('LAYANAN_CREATE');
  const canUpdate = hasPermission('LAYANAN_UPDATE');

  const [layananList, setLayananList] = useState<Layanan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | '1' | '0'>('');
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
  const [cabangModalItem, setCabangModalItem] = useState<Layanan | null>(null);

  const loadLayanan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await layananApi.getAllMaster({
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
      showError(err.message || 'Gagal memuat master layanan');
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
    setFormData({ namaLayanan: '', durasi: '', hargaLayanan: '', statusLayanan: '1' });
    setEditingLayanan(null);
    setShowModal(false);
  };

  const handleExportExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const all: Layanan[] = [];
      let page = 1;
      let hasNext = true;
      while (hasNext) {
        const res = await layananApi.getAllMaster({
          page, perPage: 500, search: searchTerm, status: statusFilter,
        });
        const resData = res.data;
        const items: Layanan[] = resData?.data ?? [];
        all.push(...items);
        hasNext = resData?.hasNext ?? false;
        page += 1;
      }

      const rows = all.map(item => ({
        'Kode Layanan': item.kodeLayanan,
        'Nama Layanan': item.namaLayananMaster ?? item.namaLayanan,
        'Durasi Master (menit)': item.durasiMaster ?? item.durasi,
        'Harga Master': item.hargaLayananMaster ?? item.hargaLayanan,
        'Status Master': item.statusLayanan === '1' ? 'Aktif' : 'Non-aktif',
        'Status Cabang': item.statusCabang === 'AKTIF' ? 'Aktif' : item.statusCabang === 'NON_AKTIF' ? 'Non-aktif' : 'Belum ada',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Master Layanan');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      saveAs(blob, 'master-layanan.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal mengekspor data');
    } finally {
      setIsExporting(false);
    }
  }, [searchTerm, statusFilter]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEdit = (item: Layanan) => {
    setEditingLayanan(item);
    setFormData({
      namaLayanan: item.namaLayananMaster ?? item.namaLayanan,
      durasi: (item.durasiMaster ?? item.durasi)?.toString() ?? '',
      hargaLayanan: (item.hargaLayananMaster ?? item.hargaLayanan)?.toString() ?? '',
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
      };
      if (editingLayanan) {
        await layananApi.updateMaster({ id: editingLayanan.id, ...payload });
        showSuccess('Master layanan berhasil diperbarui');
      } else {
        await layananApi.create(payload);
        showSuccess('Master layanan berhasil ditambahkan');
      }
      resetForm();
      await loadLayanan(editingLayanan ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Master Layanan</h1>
              <p className="text-gray-600">Kelola katalog layanan master (kode SV) lintas cabang</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting || isLoading}
                className="btn-secondary flex items-center"
              >
                {isExporting ? 'Mengekspor...' : 'Export Excel'}
              </button>
              {canCreate && (
                <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Tambah Master
                </button>
              )}
            </div>
          </div>

          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama atau kode SV..."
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
              <option value="">Semua Status Master</option>
              <option value="1">Aktif</option>
              <option value="0">Non-aktif</option>
            </select>
          </div>

          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat master layanan...</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Layanan</th>
                        <th className="table-header">Durasi Master</th>
                        <th className="table-header">Harga Master</th>
                        <th className="table-header">Status Master</th>
                        <th className="table-header">Cabang Ini</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {layananList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada layanan ditemukan' : 'Belum ada master layanan'}
                          </td>
                        </tr>
                      ) : (
                        layananList.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <div className="flex items-center">
                                <WrenchScrewdriverIcon className="h-8 w-8 text-gray-400 mr-3" />
                                <div>
                                  <div className="text-sm font-medium text-gray-900">
                                    {item.namaLayananMaster ?? item.namaLayanan}
                                  </div>
                                  <div className="text-xs text-gray-500 font-mono">{item.kodeLayanan}</div>
                                </div>
                              </div>
                            </td>
                            <td className="table-cell text-gray-600">
                              {formatDurasi(item.durasiMaster ?? item.durasi)}
                            </td>
                            <td className="table-cell font-semibold text-green-600">
                              {formatCurrency(item.hargaLayananMaster ?? item.hargaLayanan)}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${item.statusLayanan === '1' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                {item.statusLayanan === '1' ? 'Aktif' : 'Non-aktif'}
                              </span>
                            </td>
                            <td className="table-cell">
                              {item.statusCabang === 'AKTIF' ? (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">Aktif</span>
                              ) : item.statusCabang === 'NON_AKTIF' ? (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">Non-aktif</span>
                              ) : (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-500">Belum ada</span>
                              )}
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                {canUpdate && (
                                  <button
                                    onClick={() => setCabangModalItem(item)}
                                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                                    title="Layanan per Cabang"
                                  >
                                    <WrenchScrewdriverIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canUpdate && (
                                  <button onClick={() => handleEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit Master">
                                    <PencilIcon className="h-4 w-4" />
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
          title={editingLayanan ? 'Edit Master Layanan' : 'Tambah Master Layanan'}
          contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <div className="px-1">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                Perubahan di sini berlaku untuk <span className="font-semibold">master (semua cabang)</span>.
                Override harga/durasi/nama per cabang diatur lewat <span className="font-semibold">Layanan per Cabang</span>.
              </div>
              <FormField label="Nama Layanan" htmlFor="namaLayanan" required>
                <input type="text" id="namaLayanan" name="namaLayanan" required className="input-field"
                  value={formData.namaLayanan} onChange={handleChange} placeholder="Contoh: Servis Ringan" />
              </FormField>
              <FormField label="Durasi Master (menit)" htmlFor="durasi" required>
                <input type="number" id="durasi" name="durasi" required min="0" className="input-field"
                  value={formData.durasi} onChange={handleChange} />
              </FormField>
              <FormField label="Harga Master (Rp)" htmlFor="hargaLayanan" required>
                <input type="number" id="hargaLayanan" name="hargaLayanan" required min="0" className="input-field"
                  value={formData.hargaLayanan} onChange={handleChange} />
              </FormField>
              <FormField label="Status Master" htmlFor="statusLayanan">
                <select id="statusLayanan" name="statusLayanan" className="input-field"
                  value={formData.statusLayanan} onChange={handleChange}>
                  <option value="1">Aktif</option>
                  <option value="0">Non-aktif</option>
                </select>
              </FormField>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" onClick={resetForm} className="btn-secondary" disabled={isSubmitting}>Batal</button>
                <button type="submit" className="btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : editingLayanan ? 'Perbarui' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </Modal>

        <LayananCabangModal
          open={cabangModalItem !== null}
          onClose={() => setCabangModalItem(null)}
          layanan={cabangModalItem}
        />
      </Layout>
    </ProtectedRoute>
  );
}
