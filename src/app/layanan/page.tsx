'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { layananApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from '@/components/Icons';

interface Layanan {
  id: number;
  id_merchant: number;
  nama_layanan: string;
  deskripsi?: string;
  harga: number;
  estimasi_waktu?: string;
  status: 'aktif' | 'nonaktif';
  created_at: string;
  updated_at: string;
}

export default function LayananPage() {
  const [layanan, setLayanan] = useState<Layanan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'aktif' | 'nonaktif' | ''>('aktif');
  const [showModal, setShowModal] = useState(false);
  const [editingLayanan, setEditingLayanan] = useState<Layanan | null>(null);
  const [formData, setFormData] = useState({
    nama_layanan: '',
    deskripsi: '',
    harga: '',
    estimasi_waktu: '',
    status: 'aktif' as 'aktif' | 'nonaktif',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadLayanan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, searchTerm]);

  const loadLayanan = async () => {
    try {
      setIsLoading(true);
      setError('');
      const res = await layananApi.getAll({ status: statusFilter || undefined, search: searchTerm || undefined });
      const data = (res.data || []) as Layanan[];
      setLayanan(data);
    } catch (error: any) {
      console.error('Error loading layanan:', error);
      setError(error.message || 'Gagal memuat data layanan');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredLayanan = layanan; // sudah filter dari server berdasar status & search

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const payload = {
        nama_layanan: formData.nama_layanan,
        deskripsi: formData.deskripsi || undefined,
        harga: parseInt(formData.harga, 10),
        estimasi_waktu: formData.estimasi_waktu || undefined,
        status: formData.status,
      };

      if (editingLayanan) {
        // Update existing layanan
        await layananApi.update(editingLayanan.id, payload);
        setSuccess('Layanan berhasil diperbarui');
      } else {
        // Create new layanan
        await layananApi.create(payload);
        setSuccess('Layanan berhasil ditambahkan');
      }

      resetForm();
      await loadLayanan();
    } catch (error: any) {
      setError(error.message || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (layanan: Layanan) => {
    setEditingLayanan(layanan);
    setFormData({
      nama_layanan: layanan.nama_layanan,
      deskripsi: layanan.deskripsi || '',
      harga: layanan.harga.toString(),
      estimasi_waktu: layanan.estimasi_waktu || '',
      status: layanan.status,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Apakah Anda yakin ingin menghapus layanan ini?')) {
      try {
        await layananApi.delete(id);
        setSuccess('Layanan berhasil dihapus');
        await loadLayanan();
      } catch (error: any) {
        setError(error.message || 'Gagal menghapus layanan');
      }
    }
  };

  const handleToggleStatus = async (item: Layanan) => {
    try {
      // optional: gunakan endpoint khusus toggle jika tersedia
      await layananApi.toggleStatus(item.id);
      setSuccess('Status layanan berhasil diubah');
      await loadLayanan();
    } catch (error: any) {
      setError(error.message || 'Gagal mengubah status layanan');
    }
  };

  const resetForm = () => {
    setFormData({
      nama_layanan: '',
      deskripsi: '',
      harga: '',
      estimasi_waktu: '',
      status: 'aktif',
    });
    setEditingLayanan(null);
    setShowModal(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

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
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary flex items-center"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Layanan
            </button>
          </div>

          {/* Alerts */}
          {error && (
            <div className="alert-error">
              {error}
            </div>
          )}
          {success && (
            <div className="alert-success">
              {success}
            </div>
          )}

          {/* Filter dan Search */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari layanan..."
                className="input-field pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div>
              <select
                className="input-field"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
              >
                <option value="">Semua Status</option>
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          {/* Layanan Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data layanan...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="table-header">Nama Layanan</th>
                      <th className="table-header">Deskripsi</th>
                      <th className="table-header">Harga</th>
                      <th className="table-header">Estimasi Waktu</th>
                      <th className="table-header">Status</th>
                      <th className="table-header">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredLayanan.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                          {searchTerm ? 'Tidak ada layanan yang ditemukan' : 'Belum ada layanan'}
                        </td>
                      </tr>
                    ) : (
                      filteredLayanan.map((item) => (
                        <tr key={item.id} className="hover:bg-gray-50">
                          <td className="table-cell font-medium">{item.nama_layanan}</td>
                          <td className="table-cell">
                            <div className="max-w-xs truncate" title={item.deskripsi}>
                              {item.deskripsi}
                            </div>
                          </td>
                          <td className="table-cell font-semibold text-green-600">
                            {formatCurrency(item.harga)}
                          </td>
                          <td className="table-cell">{item.estimasi_waktu}</td>
                          <td className="table-cell">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${item.status === 'aktif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                              {item.status}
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
                                onClick={() => handleDelete(item.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Hapus"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleToggleStatus(item)}
                                className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                                title="Ubah Status"
                              >
                                {item.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                {editingLayanan ? 'Edit Layanan' : 'Tambah Layanan'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="nama_layanan" className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Layanan *
                  </label>
                  <input
                    type="text"
                    id="nama_layanan"
                    name="nama_layanan"
                    required
                    className="input-field"
                    placeholder="Contoh: Servis Ringan"
                    value={formData.nama_layanan}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="deskripsi" className="block text-sm font-medium text-gray-700 mb-1">
                    Deskripsi
                  </label>
                  <textarea
                    id="deskripsi"
                    name="deskripsi"
                    rows={3}
                    className="input-field resize-none"
                    placeholder="Deskripsi layanan..."
                    value={formData.deskripsi}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="harga" className="block text-sm font-medium text-gray-700 mb-1">
                    Harga (Rp) *
                  </label>
                  <input
                    type="number"
                    id="harga"
                    name="harga"
                    required
                    min="0"
                    className="input-field"
                    placeholder="50000"
                    value={formData.harga}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="estimasi_waktu" className="block text-sm font-medium text-gray-700 mb-1">
                    Estimasi Waktu
                  </label>
                  <input
                    type="text"
                    id="estimasi_waktu"
                    name="estimasi_waktu"
                    className="input-field"
                    placeholder="Contoh: 30 menit"
                    value={formData.estimasi_waktu}
                    onChange={handleChange}
                  />
                </div>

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
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
                
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="btn-secondary"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                  >
                    {editingLayanan ? 'Perbarui' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}