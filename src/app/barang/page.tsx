'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { barangApi, masterDataApi, kategoriBarangApi, supplierApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  CubeIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Satuan {
  id: number;
  kodeSatuan: string;
  namaSatuan: string;
}

interface Kategori {
  id: number;
  nama: string;
}

interface Supplier {
  id: number;
  namaSupplier: string;
}

interface Barang {
  id: number;
  namaBarang: string;
  kodeBarang: string;
  kategoriId: number | null;
  kategoriNama: string | null;
  satuanId: number;
  satuanNama: string;
  stok: number;
  stokMinimum: number;
  hargaBeli: number;
  hargaJual: number;
  supplierId: number | null;
  supplierNama: string | null;
  deskripsi: string;
  lokasiRak?: string;
  status: string; // "1" / "aktif"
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

export default function BarangPage() {
  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [satuanList, setSatuanList] = useState<Satuan[]>([]);
  const [kategoriList, setKategoriList] = useState<Kategori[]>([]);
  const [supplierList, setSupplierList] = useState<Supplier[]>([]);

  const [isLoading, setIsLoading] = useState(true);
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
  const [editingBarang, setEditingBarang] = useState<Barang | null>(null);
  const [formData, setFormData] = useState({
    namaBarang: '',
    kategoriId: '',
    satuanId: '',
    stok: '',
    stokMinimum: '',
    hargaBeli: '',
    hargaJual: '',
    supplierId: '',
    deskripsi: '',
    lokasiRak: '',
    status: 'aktif',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadBarang = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
      const res = await barangApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
      });
      const resData = (res as any)?.data;
      const items: Barang[] = resData?.data ?? [];
      setBarangList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading barang:', err);
      setError(err.message || 'Gagal memuat data barang');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  // Load Master Data once
  useEffect(() => {
    const loadMasterData = async () => {
      try {
        const [resSatuan, resKategori, resSupplier] = await Promise.all([
          masterDataApi.getSatuan().catch(() => null),
          kategoriBarangApi.getAll({ perPage: 100 }).catch(() => null),
          supplierApi.getAll({ perPage: 100 }).catch(() => null),
        ]);

        if (resSatuan && (resSatuan as any).status) {
          setSatuanList((resSatuan as any).data || []);
        }
        if (resKategori && (resKategori as any).status) {
          setKategoriList((resKategori as any).data?.data || []);
        }
        if (resSupplier && (resSupplier as any).status) {
          setSupplierList((resSupplier as any).data?.data || []);
        }
      } catch (err) {
        console.error('Data master load failed', err);
      }
    };
    loadMasterData();
  }, []);

  useEffect(() => {
    loadBarang(1);
  }, [loadBarang]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(inputSearch);
    }, 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // Auto-hide success
  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(t);
  }, [success]);

  // ─── Helper ─────────────────────────────────────────────────────────────────

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const getStokStatus = (stok: number, stokMinimum: number) => {
    if (stok === 0) return { text: 'Habis', color: 'bg-red-100 text-red-700' };
    if (stok <= stokMinimum) return { text: 'Menipis', color: 'bg-yellow-100 text-yellow-700' };
    return { text: 'Aman', color: 'bg-green-100 text-green-700' };
  };

  const decodeKategori = (id: number | null, nama: string | null) => {
    if (nama) return nama;
    if (id) {
      const match = kategoriList.find(k => k.id === id);
      return match ? match.nama : 'Kategori Tidak Diketahui';
    }
    return '-';
  };

  const decodeSupplier = (id: number | null, nama: string | null) => {
    if (nama) return nama;
    if (id) {
      const match = supplierList.find(s => s.id === id);
      return match ? match.namaSupplier : 'Supplier Tidak Diketahui';
    }
    return '-';
  };

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({
      namaBarang: '',
      kategoriId: '',
      satuanId: satuanList[0]?.id?.toString() || '',
      stok: '',
      stokMinimum: '',
      hargaBeli: '',
      hargaJual: '',
      supplierId: '',
      deskripsi: '',
      lokasiRak: '',
      status: 'aktif',
    });
    setEditingBarang(null);
    setShowModal(false);
    setError('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleEdit = (item: Barang) => {
    setEditingBarang(item);
    setFormData({
      namaBarang: item.namaBarang || '',
      kategoriId: item.kategoriId?.toString() || '',
      satuanId: item.satuanId?.toString() || '',
      stok: (item.stok ?? 0).toString(),
      stokMinimum: (item.stokMinimum ?? 0).toString(),
      hargaBeli: (item.hargaBeli ?? 0).toString(),
      hargaJual: (item.hargaJual ?? 0).toString(),
      supplierId: item.supplierId?.toString() || '',
      deskripsi: item.deskripsi || '',
      lokasiRak: item.lokasiRak || '',
      status: item.status === '0' ? 'nonaktif' : 'aktif',
    });
    setShowModal(true);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.namaBarang.trim()) {
      setError('Nama barang wajib diisi');
      return;
    }

    if (!formData.satuanId) {
      setError('Satuan wajib dipilih');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const payload: any = {
        namaBarang: formData.namaBarang.trim(),
        satuanId: parseInt(formData.satuanId),
        stok: parseInt(formData.stok) || 0,
        stokMinimum: parseInt(formData.stokMinimum) || 0,
        hargaBeli: parseInt(formData.hargaBeli) || 0,
        hargaJual: parseInt(formData.hargaJual) || 0,
        deskripsi: formData.deskripsi.trim(),
        lokasiRak: formData.lokasiRak.trim(),
        status: formData.status,
      };

      if (formData.kategoriId) payload.kategoriId = parseInt(formData.kategoriId);
      if (formData.supplierId) payload.supplierId = parseInt(formData.supplierId);

      if (editingBarang) {
        await barangApi.update({ id: editingBarang.id, ...payload });
        setSuccess('Barang berhasil diperbarui');
      } else {
        await barangApi.create(payload);
        setSuccess('Barang berhasil ditambahkan');
      }
      resetForm();
      await loadBarang(editingBarang ? pagination.currentPage : 1);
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
      await barangApi.delete(deleteConfirmId);
      setSuccess('Barang berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage = barangList.length === 1 && pagination.currentPage > 1
        ? pagination.currentPage - 1
        : pagination.currentPage;
      await loadBarang(newPage);
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus barang');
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
              <h1 className="text-2xl font-bold text-gray-900">Master Data Barang</h1>
              <p className="text-gray-600">Kelola stok barang dan spare part</p>
            </div>
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="btn-primary flex items-center"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Barang
            </button>
          </div>

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari barang atau kode barang..."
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
                <p className="text-gray-600">Memuat data barang...</p>
              </div>
            ) : (
              <>
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Barang</th>
                        <th className="table-header">Kategori</th>
                        <th className="table-header">Harga / Stok</th>
                        <th className="table-header">Supplier</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {barangList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada barang yang ditemukan' : 'Belum ada data barang'}
                          </td>
                        </tr>
                      ) : (
                        barangList.map((item) => {
                          const stockStatus = getStokStatus(item.stok, item.stokMinimum);
                          return (
                            <tr key={item.id} className="hover:bg-gray-50">
                              <td className="table-cell">
                                <div className="flex items-center">
                                  <CubeIcon className="h-8 w-8 text-gray-400 mr-3" />
                                  <div>
                                    <div className="text-sm font-medium text-gray-900">
                                      {item.namaBarang}
                                    </div>
                                    <div className="text-xs text-gray-500 font-mono">
                                      {item.kodeBarang}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="table-cell">
                                <span className="inline-flex px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-lg">
                                  {decodeKategori(item.kategoriId, item.kategoriNama)}
                                </span>
                              </td>
                              <td className="table-cell">
                                <div className="text-sm font-semibold text-green-600">
                                  J: {formatCurrency(item.hargaJual)}
                                </div>
                                <div className="text-xs text-gray-500">
                                  B: {formatCurrency(item.hargaBeli)}
                                </div>
                                <div className="mt-1">
                                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${stockStatus.color}`}>
                                    Stok: {item.stok} {item.satuanNama}
                                  </span>
                                </div>
                              </td>
                              <td className="table-cell">
                                <div className="text-sm truncate max-w-[150px]">
                                  {decodeSupplier(item.supplierId, item.supplierNama)}
                                </div>
                                {item.lokasiRak && (
                                  <div className="text-xs text-gray-500">
                                    Rak: {item.lokasiRak}
                                  </div>
                                )}
                              </td>
                              <td className="table-cell">
                                <span
                                  className={`px-2 py-1 rounded-full text-xs font-medium ${item.status === '1' || item.status === 'aktif'
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-gray-100 text-gray-600'
                                    }`}
                                >
                                  {item.status === '1' || item.status === 'aktif' ? 'Aktif' : 'Non-aktif'}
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
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile View */}
                <div className="lg:hidden space-y-4">
                  {barangList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada barang yang ditemukan' : 'Belum ada data barang'}
                    </div>
                  ) : (
                    barangList.map((item) => {
                      const stockStatus = getStokStatus(item.stok, item.stokMinimum);
                      return (
                        <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center">
                              <CubeIcon className="h-10 w-10 text-gray-400 mr-3" />
                              <div>
                                <h4 className="text-sm font-medium text-gray-900">
                                  {item.namaBarang}
                                </h4>
                                <p className="text-xs font-mono text-gray-500">
                                  {item.kodeBarang}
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

                          <div className="grid grid-cols-2 gap-2 text-sm mt-3 pt-3 border-t border-gray-50">
                            <div>
                              <p className="text-gray-500 text-xs">Jual (Rp)</p>
                              <p className="font-semibold text-green-600">{formatCurrency(item.hargaJual)}</p>
                            </div>
                            <div>
                              <p className="text-gray-500 text-xs">Beli (Rp)</p>
                              <p className="font-medium text-gray-700">{formatCurrency(item.hargaBeli)}</p>
                            </div>
                            <div className="col-span-2">
                              <p className="text-gray-500 text-xs">Kategori & Supplier</p>
                              <p className="text-gray-700">
                                {decodeKategori(item.kategoriId, item.kategoriNama)} / {decodeSupplier(item.supplierId, item.supplierNama)}
                              </p>
                            </div>
                          </div>

                          <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-50">
                            <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${stockStatus.color}`}>
                              Stok: {item.stok} {item.satuanNama}
                            </span>
                            <span
                              className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${item.status === '1' || item.status === 'aktif'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-600'
                                }`}
                            >
                              {item.status === '1' || item.status === 'aktif' ? 'Aktif' : 'Non-aktif'}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Halaman {pagination.currentPage} dari {pagination.totalPages}
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadBarang(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadBarang(pagination.currentPage + 1)}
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

              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4 z-10">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingBarang ? 'Edit Barang' : 'Tambah Barang'}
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

                {error && (
                  <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
                    <div className="flex">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                      </div>
                      <div className="ml-3 flex-1">
                        <p className="text-sm text-red-700">{error}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="px-1">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nama Barang <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="namaBarang"
                      required
                      className="input-field"
                      placeholder="Contoh: Oli Mesin SAE 10W-40"
                      value={formData.namaBarang}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Kategori <span className="text-red-500">*</span>
                        {/* <span className="text-gray-500 font-normal">(Opsional)</span> */}
                      </label>
                      <select
                        name="kategoriId"
                        className="input-field"
                        required
                        value={formData.kategoriId}
                        onChange={handleChange}
                      >
                        <option value="">Pilih Kategori</option>
                        {kategoriList.map((kat) => (
                          <option key={kat.id} value={kat.id}>{kat.nama}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Satuan <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="satuanId"
                        required
                        className="input-field"
                        value={formData.satuanId}
                        onChange={handleChange}
                      >
                        <option value="">Pilih Satuan</option>
                        {satuanList.map((s) => (
                          <option key={s.id} value={s.id}>{s.namaSatuan} ({s.kodeSatuan})</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Harga Beli (Rp) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="hargaBeli"
                        required
                        min="0"
                        className="input-field"
                        placeholder="35000"
                        value={formData.hargaBeli}
                        onChange={handleChange}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Harga Jual (Rp) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="hargaJual"
                        required
                        min="0"
                        className="input-field"
                        placeholder="45000"
                        value={formData.hargaJual}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Stok <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="stok"
                        required
                        min="0"
                        className="input-field"
                        placeholder="10"
                        value={formData.stok}
                        onChange={handleChange}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Stok Minimum <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        name="stokMinimum"
                        required
                        min="0"
                        className="input-field"
                        placeholder="5"
                        value={formData.stokMinimum}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Supplier <span className="text-gray-500 font-normal">(Opsional)</span>
                      </label>
                      <select
                        name="supplierId"
                        className="input-field"
                        value={formData.supplierId}
                        onChange={handleChange}
                      >
                        <option value="">Pilih Supplier</option>
                        {supplierList.map((sup) => (
                          <option key={sup.id} value={sup.id}>{sup.namaSupplier}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Lokasi Rak
                      </label>
                      <input
                        type="text"
                        name="lokasiRak"
                        className="input-field"
                        placeholder="Contoh: A1-B2"
                        value={formData.lokasiRak}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Deskripsi
                    </label>
                    <textarea
                      name="deskripsi"
                      rows={2}
                      className="input-field resize-none"
                      placeholder="Penjelasan detail mengenai barang ini..."
                      value={formData.deskripsi}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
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
                        {isSubmitting ? 'Menyimpan...' : editingBarang ? 'Perbarui' : 'Simpan'}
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
                Apakah Anda yakin ingin menghapus barang ini? Tindakan ini tidak dapat dibatalkan.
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