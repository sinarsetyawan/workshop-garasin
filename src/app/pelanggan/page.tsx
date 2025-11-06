'use client';

import { useState, useEffect } from 'react';


import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { pelangganApi, masterDataApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  DocumentTextIcon,
} from '@/components/Icons';

interface Pelanggan {
  id: string;
  nama_pelanggan: string;
  no_telepon: string;
  alamat: string;
  email: string;
  jenis_kendaraan: string;
  no_polisi: string;
  created_at: string;
  updated_at: string;
}

interface MasterData {
  id: number;
  key: string;
  value: string;
  description: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface PaginationInfo {
  current_page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_more: boolean;
}

interface SearchInfo {
  search_term: string;
  search_type: string;
  is_search: boolean;
}

interface RiwayatTransaksi {
  id: string;
  kode_transaksi: string;
  tanggal_servis: string;
  jenis_kendaraan: string;
  no_polisi: string;
  total_bayar: number;
  status: string;
  status_transaksi?: string;
  catatan_keluhan?: string;
  estimasi_selesai?: string;
}

export default function PelangganPage() {
  const [pelanggan, setPelanggan] = useState<Pelanggan[]>([]);
  const [jenisKendaraan, setJenisKendaraan] = useState<MasterData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchType, setSearchType] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [searchInfo, setSearchInfo] = useState<SearchInfo | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingPelanggan, setEditingPelanggan] = useState<Pelanggan | null>(null);
  // const [showAlert, setShowAlert] = useState(false);
  const [formData, setFormData] = useState({
    nama_pelanggan: '',
    no_telepon: '',
    alamat: '',
    email: '',
    jenis_kendaraan: '',
    no_polisi: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showRiwayatModal, setShowRiwayatModal] = useState(false);
  const [selectedPelangganRiwayat, setSelectedPelangganRiwayat] = useState<Pelanggan | null>(null);
  const [riwayatTransaksi, setRiwayatTransaksi] = useState<RiwayatTransaksi[]>([]);
  const [isLoadingRiwayat, setIsLoadingRiwayat] = useState(false);



  useEffect(() => {
    loadPelanggan();
    loadJenisKendaraan();
  }, []);

   const handleShowAlert = () => {
    
    setTimeout(() => {
      setSuccess('');
      setError('');
    }, 3000); // 3 detik hilang otomatis
  };

  // Handle search dengan debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchTerm !== (searchInfo?.search_term || '')) {
        handleSearch();
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchTerm, searchType]);

  const handleSearch = () => {
    setCurrentPage(1);
    loadPelanggan(1, searchTerm, searchType, true);
  };

  const handleLoadMore = () => {
    if (pagination && pagination.has_more && !isLoading) {
      const nextPage = currentPage + 1;
      loadPelanggan(nextPage, searchTerm, searchType, false);
    }
  };

  const handleSearchTypeChange = (newSearchType: string) => {
    setSearchType(newSearchType);
    setCurrentPage(1);
    loadPelanggan(1, searchTerm, newSearchType, true);
  };



  const loadPelanggan = async (page = 1, search = '', searchTypeParam = 'all', resetData = true) => {
    try {
      setIsLoading(true);
      
      // Build query parameters
      const params: any = {
        page: page.toString(),
        limit: '20', // Default 20 untuk optimasi performa
      };
      
      if (search.trim()) {
        params.search = search.trim();
        params.search_type = searchTypeParam;
      }
      
      const response = await pelangganApi.getAll(params);
      
      if (response.status) {
        if (resetData || page === 1) {
          setPelanggan(response.data.data);
        } else {
          // Append data untuk load more
          setPelanggan(prev => [...prev, ...response.data]);
        }
        setPagination(response.pagination);
        setSearchInfo(response.search_info);
        setCurrentPage(page);
      } else {
        // Handle authentication errors
        if (response.message && response.message.includes('Token tidak valid')) {
          setError('Sesi Anda telah berakhir. Silakan login kembali.');
          // Clear token and redirect to login after 2 seconds
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          setTimeout(() => {
            window.location.href = '/login';
          }, 2000);
        } else {
          setError(response.message || 'Gagal memuat data pelanggan');
        }
      }
    } catch (error) {
      console.error('Error loading pelanggan:', error);
      setError('Gagal memuat data pelanggan');
    } finally {
      setIsLoading(false);
    }
  };

  const loadJenisKendaraan = async () => {
    try {
      const response = await masterDataApi.getByKey('jenis_kendaraan');
      if (response.status) {
        // Filter hanya jenis kendaraan yang aktif
        const activeJenisKendaraan = response.data.filter((item: MasterData) => item.is_active === 1);
        setJenisKendaraan(activeJenisKendaraan);
      } else {
        console.error('Gagal memuat jenis kendaraan:', response.message);
      }
    } catch (error) {
      console.error('Error loading jenis kendaraan:', error);
    }
  };

  // Filtering sudah dilakukan di backend, tidak perlu filter di frontend lagi

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      if (editingPelanggan) {
        console.log('editingPelanggan', editingPelanggan)
        // Update existing pelanggan
        const updateData = { id: editingPelanggan.id, ...formData };
        const response = await pelangganApi.update(updateData);
        if (response.status) {
          setSuccess('Data pelanggan berhasil diperbarui');
          loadPelanggan(); // Reload data
          
          resetForm();
        } else {
          // Handle specific validation errors
          if (response.errors && response.errors.no_polisi) {
            setError(`Plat nomor "${formData.no_polisi}" sudah terdaftar di bengkel ini. Silakan gunakan plat nomor yang berbeda.`);
          } else {
            setError(response.message || 'Gagal memperbarui data pelanggan');
          }
          return; // Don't close modal on error
        }
      } else {
        // Create new pelanggan
        const response = await pelangganApi.create(formData);
        if (response.status) {
          setSuccess('Pelanggan berhasil ditambahkan');
          loadPelanggan(); // Reload data
          resetForm();
        } else {
          // Handle specific validation errors
          if (response.errors && response.errors.no_polisi) {
            setError(`Plat nomor "${formData.no_polisi}" sudah terdaftar di bengkel ini. Silakan gunakan plat nomor yang berbeda.`);
          } else {
            setError(response.message || 'Gagal menambahkan pelanggan');
          }
          return; // Don't close modal on error
        }
      }
    } catch (error: any) {
      setError(error.message || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (pelanggan: Pelanggan) => {
    setEditingPelanggan(pelanggan);
    setFormData({
      nama_pelanggan: pelanggan.nama_pelanggan || '',
      no_telepon: pelanggan.no_telepon || '',
      alamat: pelanggan.alamat || '',
      email: pelanggan.email || '',
      jenis_kendaraan: pelanggan.jenis_kendaraan || '',
      no_polisi: pelanggan.no_polisi || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Apakah Anda yakin ingin menghapus pelanggan ini?')) {
      try {
        const response = await pelangganApi.delete(id);
        if (response.status) {
          setSuccess('Pelanggan berhasil dihapus');
          loadPelanggan(); // Reload data
        } else {
          setError(response.message || 'Gagal menghapus pelanggan');
        }
      } catch (error: any) {
        setError(error.message || 'Gagal menghapus pelanggan');
      }
    }
  };

  const resetForm = () => {
    setFormData({
      nama_pelanggan: '',
      no_telepon: '',
      alamat: '',
      email: '',
      jenis_kendaraan: '',
      no_polisi: '',
    });
    setEditingPelanggan(null);
    setShowModal(false);
    handleShowAlert();
    // setError('');
    // setSuccess('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

  };

  const handleShowRiwayat = async (pelanggan: Pelanggan) => {
    setSelectedPelangganRiwayat(pelanggan);
    setShowRiwayatModal(true);
    setIsLoadingRiwayat(true);
    
    try {
      // Menggunakan endpoint khusus untuk riwayat service berdasarkan nomor telepon
      const response = await fetch(`http://localhost:8080/api/transaksi/riwayat-service?no_telepon=${pelanggan.no_telepon}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.status) {
        setRiwayatTransaksi(data.data || []);
      } else {
        setError('Gagal memuat riwayat transaksi');
        setRiwayatTransaksi([]);
      }
    } catch (error) {
      console.error('Error loading riwayat:', error);
      setError('Gagal memuat riwayat transaksi');
      setRiwayatTransaksi([]);
    } finally {
      setIsLoadingRiwayat(false);
    }
  };

  const closeRiwayatModal = () => {
    setShowRiwayatModal(false);
    setSelectedPelangganRiwayat(null);
    setRiwayatTransaksi([]);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const getStatusBadge = (status: string) => {
    const statusClasses = {
      'proses': 'bg-yellow-100 text-yellow-800',
      'selesai': 'bg-green-100 text-green-800',
      'batal': 'bg-red-100 text-red-800',
      'draft': 'bg-gray-100 text-gray-800',
      'in_progress': 'bg-blue-100 text-blue-800',
      'waiting_approval': 'bg-orange-100 text-orange-800',
      'done': 'bg-green-100 text-green-800',
      'paid': 'bg-emerald-100 text-emerald-800'
    };
    
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
        statusClasses[status as keyof typeof statusClasses] || 'bg-gray-100 text-gray-800'
      }`}>
        {status}
      </span>
    );
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Pelanggan</h1>
              <p className="text-gray-600">Kelola data pelanggan bengkel Anda</p>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary flex items-center"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Pelanggan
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
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari pelanggan..."
                  className="input-field pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="sm:w-48">
                <select
                  className="input-field"
                  value={searchType}
                  onChange={(e) => handleSearchTypeChange(e.target.value)}
                >
                  <option value="all">Semua Field</option>
                  <option value="nama">Nama Pelanggan</option>
                  <option value="telepon">No. Telepon</option>
                  <option value="plat_nomor">Plat Nomor</option>
                  <option value="email">Email</option>
                  <option value="jenis_kendaraan">Jenis Kendaraan</option>
                </select>
              </div>
            </div>
            
            {/* Search Info */}
            {searchInfo?.is_search && (
              <div className="mt-3 text-sm text-gray-600">
                Menampilkan hasil pencarian untuk "{searchInfo.search_term}" 
                {searchInfo.search_type !== 'all' && (
                  <span> di kolom {searchInfo.search_type.replace('_', ' ')}</span>
                )}
                {pagination && (
                  <span> - {pagination.total} data ditemukan</span>
                )}
              </div>
            )}
          </div>

          {/* Pelanggan Cards */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {isLoading && currentPage === 1 ? (
                <div className="col-span-full text-center py-8">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-600">Memuat data pelanggan...</p>
                </div>
              ) : pelanggan.length === 0 ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  {searchInfo?.is_search ? 'Tidak ada pelanggan yang ditemukan' : 'Belum ada pelanggan'}
                </div>
              ) : (
                pelanggan.map((item) => (
                  <div key={item.id} className="card hover:shadow-lg transition-shadow">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                          <UserCircleIcon className="h-6 w-6 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{item.nama_pelanggan}</h3>
                          <p className="text-sm text-gray-600">{item.no_telepon}</p>
                        </div>
                      </div>
                      <div className="flex space-x-1">
                        <button
                          onClick={() => handleShowRiwayat(item)}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Riwayat Service"
                        >
                          <DocumentTextIcon className="h-4 w-4" />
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
                    </div>
                    
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="font-medium text-gray-700">Kendaraan:</span>
                        <p className="text-gray-600">{item.jenis_kendaraan}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">Plat Nomor:</span>
                        <p className="text-gray-600 font-mono">{item.no_polisi}</p>
                      </div>
                      {item.email && (
                        <div>
                          <span className="font-medium text-gray-700">Email:</span>
                          <p className="text-gray-600">{item.email}</p>
                        </div>
                      )}
                      <div>
                        <span className="font-medium text-gray-700">Alamat:</span>
                        <p className="text-gray-600 text-xs">{item.alamat}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Load More Button */}
            {pagination && pagination.has_more && (
              <div className="text-center">
                <button
                  onClick={handleLoadMore}
                  disabled={isLoading}
                  className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <div className="loading-spinner w-4 h-4 mr-2"></div>
                      Memuat...
                    </>
                  ) : (
                    `Muat Lebih Banyak (${pagination.total - pelanggan.length} tersisa)`
                  )}
                </button>
              </div>
            )}

            {/* Pagination Info */}
            {pagination && (
              <div className="text-center text-sm text-gray-600">
                Menampilkan {pelanggan.length} dari {pagination.total} pelanggan
                {pagination.total_pages > 1 && (
                  <span> - Halaman {pagination.current_page} dari {pagination.total_pages}</span>
                )}
              </div>
            )}
          </div>
        </div>





        {/* Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingPelanggan ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
                </h2>
                
                {/* Error Alert dalam Modal */}
                {error && (
                  <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md">
                    <div className="flex">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-red-800">Error</h3>
                        <div className="mt-2 text-sm text-red-700">
                          <p>{error}</p>
                        </div>
                      </div>
                      <div className="ml-auto pl-3">
                        <div className="-mx-1.5 -my-1.5">
                          <button
                            onClick={() => setError('')}
                            className="inline-flex bg-red-50 rounded-md p-1.5 text-red-500 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-red-50 focus:ring-red-600"
                          >
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="px-1">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="nama_pelanggan" className="block text-sm font-medium text-gray-700 mb-1">
                      nama_pelanggan Lengkap *
                    </label>
                    <input
                      type="text"
                      id="nama_pelanggan"
                      name="nama_pelanggan"
                      required
                      className="input-field"
                      placeholder="Agus Prasetyo"
                      value={formData.nama_pelanggan || ''}
                      onChange={handleChange}
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="no_telepon" className="block text-sm font-medium text-gray-700 mb-1">
                      No. Telepon *
                    </label>
                    <input
                      type="tel"
                      id="no_telepon"
                      name="no_telepon"
                      required
                      className="input-field"
                      placeholder="081234567890"
                      value={formData.no_telepon || ''}
                      onChange={handleChange}
                    />
                  </div>
                </div>
                
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    className="input-field"
                    placeholder="agus@email.com"
                    value={formData.email || ''}
                    onChange={handleChange}
                  />
                </div>
                
                <div>
                  <label htmlFor="alamat" className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat *
                  </label>
                  <textarea
                    id="alamat"
                    name="alamat"
                    rows={3}
                    required
                    className="input-field resize-none"
                    placeholder="Jl. Merdeka No. 123, Jakarta"
                    value={formData.alamat || ''}
                    onChange={handleChange}
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="jenis_kendaraan" className="block text-sm font-medium text-gray-700 mb-1">
                      Jenis Kendaraan *
                    </label>
                    <select
                      id="jenis_kendaraan"
                      name="jenis_kendaraan"
                      required
                      className="input-field"
                      value={formData.jenis_kendaraan || ''}
                      onChange={handleChange}
                    >
                      <option value="">Pilih Jenis Kendaraan</option>
                      {jenisKendaraan.map((jenis) => (
                        <option key={jenis.id} value={jenis.value}>
                          {jenis.value}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label htmlFor="no_polisi" className="block text-sm font-medium text-gray-700 mb-1">
                      Plat Nomor *
                    </label>
                    <input
                      type="text"
                      id="no_polisi"
                      name="no_polisi"
                      required
                      className="input-field font-mono"
                      placeholder="B 1234 ABC"
                      value={formData.no_polisi || ''}
                      onChange={handleChange}
                      style={{ textTransform: 'uppercase' }}
                    />
                  </div>
                </div>
                
                  <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                    <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                      <button
                        type="button"
                        onClick={resetForm}
                        className="btn-secondary w-full sm:w-auto"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="btn-primary w-full sm:w-auto"
                      >
                        {editingPelanggan ? 'Perbarui' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Modal Riwayat Service */}
        {showRiwayatModal && selectedPelangganRiwayat && (
          <div className="modal-overlay" onClick={closeRiwayatModal}>
            <div className="modal-content max-w-4xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Riwayat Service - {selectedPelangganRiwayat.nama_pelanggan}
                    </h2>
                    <p className="text-sm text-gray-600">
                      {selectedPelangganRiwayat.no_telepon} • {selectedPelangganRiwayat.no_polisi}
                    </p>
                  </div>
                  <button
                    onClick={closeRiwayatModal}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <div className="px-1">
                {isLoadingRiwayat ? (
                  <div className="text-center py-8">
                    <div className="loading-spinner mx-auto mb-4"></div>
                    <p className="text-gray-600">Memuat riwayat transaksi...</p>
                  </div>
                ) : riwayatTransaksi.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <DocumentTextIcon className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>Belum ada riwayat service untuk pelanggan ini</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {riwayatTransaksi.map((transaksi) => (
                      <div key={transaksi.id} className="card border border-gray-200">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h3 className="font-semibold text-gray-900">{transaksi.kode_transaksi}</h3>
                            <p className="text-sm text-gray-600">
                              {new Date(transaksi.tanggal_servis).toLocaleDateString('id-ID', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </p>
                          </div>
                          <div className="flex space-x-2">
                            {getStatusBadge(transaksi.status)}
                            {transaksi.status_transaksi && getStatusBadge(transaksi.status_transaksi)}
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="font-medium text-gray-700">Kendaraan:</span>
                            <p className="text-gray-600">{transaksi.jenis_kendaraan} - {transaksi.no_polisi}</p>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Total Bayar:</span>
                            <p className="text-gray-600 font-semibold">{formatCurrency(transaksi.total_bayar)}</p>
                          </div>
                          {transaksi.catatan_keluhan && (
                            <div className="md:col-span-2">
                              <span className="font-medium text-gray-700">Keluhan:</span>
                              <p className="text-gray-600">{transaksi.catatan_keluhan}</p>
                            </div>
                          )}
                          {transaksi.estimasi_selesai && (
                            <div className="md:col-span-2">
                              <span className="font-medium text-gray-700">Estimasi Selesai:</span>
                              <p className="text-gray-600">
                                {new Date(transaksi.estimasi_selesai).toLocaleDateString('id-ID', {
                                  weekday: 'long',
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                <div className="flex justify-end">
                  <button
                    onClick={closeRiwayatModal}
                    className="btn-secondary"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}