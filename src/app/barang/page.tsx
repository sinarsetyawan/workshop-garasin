'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { barangApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  CubeIcon,
} from '@/components/Icons';

interface Barang {
  id: number;
  nama_barang: string;
  kode_barang: string;
  satuan: string;
  harga_beli: number;
  harga_jual: number;
  stok: number;
  stok_minimum: number;
  created_at: string;
  updated_at: string;
}

interface StokMasuk {
  id_barang: number;
  jumlah: number;
  tanggal: string;
  keterangan?: string;
}

export default function BarangPage() {
  const [barang, setBarang] = useState<Barang[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showStokModal, setShowStokModal] = useState(false);
  const [editingBarang, setEditingBarang] = useState<Barang | null>(null);
  const [selectedBarang, setSelectedBarang] = useState<Barang | null>(null);
  const [formData, setFormData] = useState({
    nama_barang: '',
    satuan: '',
    harga_beli: '',
    harga_jual: '',
    stok: '',
    stok_minimum: '',
  });
  const [stokData, setStokData] = useState({
    jumlah: '',
    harga_beli: '',
    supplier: '',
    tanggal_masuk: new Date().toISOString().split('T')[0], // Default ke hari ini
    keterangan: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadBarang();
  }, []);

  const loadBarang = async () => {
    try {
      setIsLoading(true);
      const response = await barangApi.getAll();
      if (response.status) {
        setBarang(response.data);
      } else {
        setError(response.message || 'Gagal memuat data barang');
      }
    } catch (error) {
      console.error('Error loading barang:', error);
      setError('Gagal memuat data barang');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredBarang = barang.filter(item =>
    item.nama_barang.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.kode_barang.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.satuan.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const getStokStatus = (stok: number, stokMinimum: number) => {
    if (stok === 0) {
      return { text: 'Habis', color: 'text-red-600 bg-red-50' };
    } else if (stok <= stokMinimum) {
      return { text: 'Menipis', color: 'text-yellow-600 bg-yellow-50' };
    } else {
      return { text: 'Aman', color: 'text-green-600 bg-green-50' };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const data = {
        ...formData,
        harga_beli: parseInt(formData.harga_beli),
        harga_jual: parseInt(formData.harga_jual),
        stok: parseInt(formData.stok),
        stok_minimum: parseInt(formData.stok_minimum),
      };

      if (editingBarang) {
        // Update existing barang
        const updateData = { id: editingBarang.id, ...data };
        const response = await barangApi.update(updateData);
        if (response.status) {
          setSuccess('Barang berhasil diperbarui');
          loadBarang(); // Reload data
        } else {
          setError(response.message || 'Gagal memperbarui barang');
        }
      } else {
        // Create new barang
        const response = await barangApi.create(data);
        if (response.status) {
          setSuccess('Barang berhasil ditambahkan');
          loadBarang(); // Reload data
        } else {
          setError(response.message || 'Gagal menambahkan barang');
        }
      }

      resetForm();
    } catch (error: any) {
      setError(error.message || 'Terjadi kesalahan');
    }
  };

  const handleStokSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBarang) return;

    setError('');
    setSuccess('');

    try {
      const jumlah = parseInt(stokData.jumlah);
      
      // Call backend to add stock
      const response = await barangApi.addStock(selectedBarang.id, {
        jumlah,
        harga_beli: parseInt(stokData.harga_beli),
        supplier: stokData.supplier,
        tanggal_masuk: stokData.tanggal_masuk,
        keterangan: stokData.keterangan
      });
      if (response.status) {
        setSuccess(`Stok ${selectedBarang.nama_barang} berhasil ditambah ${jumlah} ${selectedBarang.satuan}`);
        await loadBarang();
        resetStokForm();
      } else {
        setError(response.message || 'Gagal menambah stok');
      }
    } catch (error: any) {
      setError(error.message || 'Gagal menambah stok');
    }
  };

  const handleEdit = (barang: Barang) => {
    setEditingBarang(barang);
    setFormData({
      nama_barang: barang.nama_barang,
      satuan: barang.satuan,
      harga_beli: barang.harga_beli.toString(),
      harga_jual: barang.harga_jual.toString(),
      stok: barang.stok.toString(),
      stok_minimum: barang.stok_minimum.toString(),
    });
    setShowModal(true);
  };

  const handleAddStok = (barang: Barang) => {
    setSelectedBarang(barang);
    setShowStokModal(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Apakah Anda yakin ingin menghapus barang ini?')) {
      try {
        const response = await barangApi.delete(id);
        if (response.status) {
          setSuccess('Barang berhasil dihapus');
          loadBarang(); // Reload data
        } else {
          setError(response.message || 'Gagal menghapus barang');
        }
      } catch (error: any) {
        setError(error.message || 'Gagal menghapus barang');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      nama_barang: '',
      satuan: '',
      harga_beli: '',
      harga_jual: '',
      stok: '',
      stok_minimum: '',
    });
    setEditingBarang(null);
    setShowModal(false);
  };

  const resetStokForm = () => {
    setStokData({
      jumlah: '',
      harga_beli: '',
      supplier: '',
      tanggal_masuk: new Date().toISOString().split('T')[0],
      keterangan: '',
    });
    setSelectedBarang(null);
    setShowStokModal(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleStokChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setStokData(prev => ({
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
              <h1 className="text-2xl font-bold text-gray-900">Barang</h1>
              <p className="text-gray-600">Kelola stok barang dan spare part</p>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary flex items-center"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Barang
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

          {/* Search */}
          <div className="card">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari barang..."
                className="input-field pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* Barang Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data barang...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="table-header">Nama Barang</th>
                      <th className="table-header">Kode Barang</th>
                      <th className="table-header">Satuan</th>
                      <th className="table-header">Harga Beli</th>
                      <th className="table-header">Harga Jual</th>
                      <th className="table-header">Stok</th>
                      <th className="table-header">Status</th>
                      <th className="table-header">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredBarang.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                          {searchTerm ? 'Tidak ada barang yang ditemukan' : 'Belum ada barang'}
                        </td>
                      </tr>
                    ) : (
                      filteredBarang.map((item) => {
                        const status = getStokStatus(item.stok, item.stok_minimum);
                        return (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell font-medium">{item.nama_barang}</td>
                            <td className="table-cell">
                              <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">
                                {item.kode_barang}
                              </span>
                            </td>
                            <td className="table-cell">{item.satuan}</td>
                            <td className="table-cell">{formatCurrency(item.harga_beli)}</td>
                            <td className="table-cell font-semibold text-green-600">
                              {formatCurrency(item.harga_jual)}
                            </td>
                            <td className="table-cell">
                              <span className="font-semibold">{item.stok}</span>
                              <span className="text-gray-500 text-sm ml-1">{item.satuan}</span>
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                                {status.text}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => handleAddStok(item)}
                                  className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                  title="Tambah Stok"
                                >
                                  <CubeIcon className="h-4 w-4" />
                                </button>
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
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Tambah/Edit Barang */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                {editingBarang ? 'Edit Barang' : 'Tambah Barang'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="nama_barang" className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Barang *
                  </label>
                  <input
                    type="text"
                    id="nama_barang"
                    name="nama_barang"
                    required
                    className="input-field"
                    placeholder="Contoh: Oli Mesin SAE 10W-40"
                    value={formData.nama_barang}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="satuan" className="block text-sm font-medium text-gray-700 mb-1">
                    Satuan *
                  </label>
                  <select
                    id="satuan"
                    name="satuan"
                    required
                    className="input-field"
                    value={formData.satuan}
                    onChange={handleChange}
                  >
                    <option value="">Pilih Satuan</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Set">Set</option>
                    <option value="Liter">Liter</option>
                    <option value="Kg">Kg</option>
                    <option value="Meter">Meter</option>
                    <option value="Roll">Roll</option>
                    <option value="Botol">Botol</option>
                  </select>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="harga_beli" className="block text-sm font-medium text-gray-700 mb-1">
                      Harga Beli (Rp) *
                    </label>
                    <input
                      type="number"
                      id="harga_beli"
                      name="harga_beli"
                      required
                      min="0"
                      className="input-field"
                      placeholder="35000"
                      value={formData.harga_beli}
                      onChange={handleChange}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="harga_jual" className="block text-sm font-medium text-gray-700 mb-1">
                      Harga Jual (Rp) *
                    </label>
                    <input
                      type="number"
                      id="harga_jual"
                      name="harga_jual"
                      required
                      min="0"
                      className="input-field"
                      placeholder="45000"
                      value={formData.harga_jual}
                      onChange={handleChange}
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  {/* <div>
                    <label htmlFor="stok" className="block text-sm font-medium text-gray-700 mb-1">
                      Stok Awal *
                    </label>
                    <input
                      type="number"
                      id="stok"
                      name="stok"
                      required
                      min="0"
                      className="input-field"
                      placeholder="10"
                      value={formData.stok}
                      onChange={handleChange}
                    />
                  </div> */}
                  
                  <div>
                    <label htmlFor="stok_minimum" className="block text-sm font-medium text-gray-700 mb-1">
                      Stok Minimum *
                    </label>
                    <input
                      type="number"
                      id="stok_minimum"
                      name="stok_minimum"
                      required
                      min="0"
                      className="input-field"
                      placeholder="5"
                      value={formData.stok_minimum}
                      onChange={handleChange}
                    />
                  </div>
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
                    {editingBarang ? 'Perbarui' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Tambah Stok */}
        {showStokModal && selectedBarang && (
          <div className="modal-overlay" onClick={resetStokForm}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                Tambah Stok - {selectedBarang.nama_barang}
              </h2>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  Stok saat ini: <span className="font-semibold">{selectedBarang.stok} {selectedBarang.satuan}</span>
                </p>
              </div>
              
              <form onSubmit={handleStokSubmit} className="space-y-4">
                <div>
                  <label htmlFor="jumlah" className="block text-sm font-medium text-gray-700 mb-1">
                    Jumlah Tambah Stok *
                  </label>
                  <input
                    type="number"
                    id="jumlah"
                    name="jumlah"
                    required
                    min="1"
                    className="input-field"
                    placeholder="10"
                    value={stokData.jumlah}
                    onChange={handleStokChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="harga_beli" className="block text-sm font-medium text-gray-700 mb-1">
                    Harga Beli per Unit (Rp) *
                  </label>
                  <input
                    type="number"
                    id="harga_beli"
                    name="harga_beli"
                    required
                    min="0"
                    className="input-field"
                    placeholder="25000"
                    value={stokData.harga_beli}
                    onChange={handleStokChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="supplier" className="block text-sm font-medium text-gray-700 mb-1">
                    Supplier *
                  </label>
                  <input
                    type="text"
                    id="supplier"
                    name="supplier"
                    required
                    className="input-field"
                    placeholder="Nama supplier atau toko"
                    value={stokData.supplier}
                    onChange={handleStokChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="tanggal_masuk" className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Masuk *
                  </label>
                  <input
                    type="date"
                    id="tanggal_masuk"
                    name="tanggal_masuk"
                    required
                    className="input-field"
                    value={stokData.tanggal_masuk}
                    onChange={handleStokChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="keterangan" className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    id="keterangan"
                    name="keterangan"
                    className="input-field"
                    placeholder="Pembelian dari supplier..."
                    value={stokData.keterangan}
                    onChange={handleStokChange}
                  />
                </div>
                
                {/* Total Harga Preview */}
                {stokData.jumlah && stokData.harga_beli && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">
                      <span className="font-medium">Total Harga: </span>
                      {new Intl.NumberFormat('id-ID', {
                        style: 'currency',
                        currency: 'IDR',
                        minimumFractionDigits: 0,
                      }).format(parseInt(stokData.jumlah) * parseInt(stokData.harga_beli))}
                    </p>
                  </div>
                )}
                
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={resetStokForm}
                    className="btn-secondary"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                  >
                    Tambah Stok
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