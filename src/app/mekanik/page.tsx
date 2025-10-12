'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { mekanikApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
} from '@/components/Icons';

interface Mekanik {
  id: number;
  nama_mekanik: string;
  no_telepon?: string;
  email?: string;
  alamat?: string;
  spesialisasi?: string;
  status_aktif: string;
  created_at: string;
  updated_at: string;
}

export default function MekanikPage() {
  const [mekanikList, setMekanikList] = useState<Mekanik[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [editingMekanik, setEditingMekanik] = useState<Mekanik | null>(null);
  
  // Form data
  const [formData, setFormData] = useState({
    nama_mekanik: '',
    no_telepon: '',
    email: '',
    alamat: '',
    spesialisasi: '',
    status_aktif: 'aktif'
  });
  
  // Search and pagination
  const [search, setSearch] = useState('');
  const [searchType, setSearchType] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalData, setTotalData] = useState(0);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    loadMekanikData();
  }, [currentPage]);

  // Debounce search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (search.trim()) {
        setCurrentPage(1);
        loadMekanikData();
      } else if (isSearching) {
        setIsSearching(false);
        setCurrentPage(1);
        loadMekanikData();
      }
    }, 300);
    
    return () => clearTimeout(timeoutId);
  }, [search, searchType]);

  const loadMekanikData = async () => {
    try {
      setIsLoading(true);
      setError('');
      
      const params: any = {
        page: currentPage.toString(),
        limit: '20'
      };
      
      if (search.trim()) {
        params.search = search.trim();
        params.search_type = searchType;
        setIsSearching(true);
      }
      
      const response = await mekanikApi.getAll(params);
      
      if (response.status) {
        setMekanikList(response.data || []);
        if (response.pagination) {
          setTotalPages(response.pagination.total_pages || 1);
          setTotalData(response.pagination.total || 0);
        }
      } else {
        setError(response.message || 'Gagal memuat data mekanik');
      }
    } catch (error: any) {
      setError(error.message || 'Terjadi kesalahan saat memuat data');
    } finally {
      setIsLoading(false);
    }
  };

  const [formErrors, setFormErrors] = useState<{[key: string]: string}>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setSuccess('');
    setFormErrors({});
    
    // Client-side validation
    const errors: {[key: string]: string} = {};
    
    if (!formData.nama_mekanik.trim()) {
      errors.nama_mekanik = 'Nama mekanik wajib diisi';
    }
    
    if (formData.no_telepon && formData.no_telepon.length < 10) {
      errors.no_telepon = 'Nomor telepon minimal 10 karakter';
    }
    
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Format email tidak valid';
    }
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setIsLoading(false);
      return;
    }
    
    try {
      let response;
      
      if (editingMekanik) {
        response = await mekanikApi.update({
          id: editingMekanik.id,
          ...formData
        });
      } else {
        response = await mekanikApi.create(formData);
      }
      
      if (response.status) {
        setSuccess(editingMekanik ? 'Mekanik berhasil diupdate' : 'Mekanik berhasil ditambahkan');
        setShowModal(false);
        resetForm();
        await loadMekanikData();
      } else {
        // Handle API validation errors
        if (response.errors && typeof response.errors === 'object') {
          setFormErrors(response.errors);
        } else {
          setError(response.message || 'Gagal menyimpan data mekanik');
        }
      }
    } catch (error: any) {
      setError(error.message || 'Terjadi kesalahan saat menyimpan data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (mekanik: Mekanik) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus mekanik ${mekanik.nama_mekanik}?`)) {
      return;
    }
    
    setIsLoading(true);
    setError('');
    setSuccess('');
    
    try {
      const response = await mekanikApi.delete(mekanik.id);
      
      if (response.status) {
        setSuccess('Mekanik berhasil dihapus');
        await loadMekanikData();
      } else {
        setError(response.message || 'Gagal menghapus mekanik');
      }
    } catch (error: any) {
      setError(error.message || 'Terjadi kesalahan saat menghapus data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (mekanik: Mekanik) => {
    setEditingMekanik(mekanik);
    setFormData({
      nama_mekanik: mekanik.nama_mekanik,
      no_telepon: mekanik.no_telepon || '',
      email: mekanik.email || '',
      alamat: mekanik.alamat || '',
      spesialisasi: mekanik.spesialisasi || '',
      status_aktif: mekanik.status_aktif
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      nama_mekanik: '',
      no_telepon: '',
      email: '',
      alamat: '',
      spesialisasi: '',
      status_aktif: 'aktif'
    });
    setEditingMekanik(null);
    setFormErrors({});
  };

  const handleAddNew = () => {
    resetForm();
    setShowModal(true);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Master Data Mekanik</h1>
              <p className="text-sm sm:text-base text-gray-600">Kelola data mekanik bengkel</p>
            </div>
            <button
              onClick={handleAddNew}
              className="btn-primary flex items-center justify-center w-full sm:w-auto"
              disabled={isLoading}
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              <span className="hidden sm:inline">Tambah Mekanik</span>
              <span className="sm:hidden">Tambah</span>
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

          {/* Search and Filter */}
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-center space-y-4 sm:space-y-0 sm:space-x-4">
              <div className="flex-1">
                <div className="relative">
                  <MagnifyingGlassIcon className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Cari mekanik..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                  />
                </div>
              </div>
              <div className="w-full sm:w-48">
                <select
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                >
                  <option value="all">Semua Field</option>
                  <option value="nama">Nama</option>
                  <option value="telepon">No. Telepon</option>
                  <option value="spesialisasi">Spesialisasi</option>
                  <option value="email">Email</option>
                </select>
              </div>
            </div>
          </div>

          {/* Data Table */}
          <div className="card">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 gap-2">
              <h3 className="text-lg font-semibold text-gray-900">
                Daftar Mekanik
                {isSearching && search && (
                  <span className="text-sm font-normal text-gray-500 ml-2">
                    (hasil pencarian: "{search}")
                  </span>
                )}
              </h3>
              <div className="text-sm text-gray-500">
                Total: {totalData} data
              </div>
            </div>

            {isLoading ? (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <p className="mt-2 text-gray-600">Memuat data...</p>
              </div>
            ) : mekanikList.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                {isSearching ? 'Tidak ada data yang sesuai dengan pencarian' : 'Belum ada data mekanik'}
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          No
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Nama Mekanik
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Kontak
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Spesialisasi
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Dibuat
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {mekanikList.map((mekanik, index) => (
                        <tr key={mekanik.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {(currentPage - 1) * 20 + index + 1}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <UserCircleIcon className="h-8 w-8 text-gray-400 mr-3" />
                              <div>
                                <div className="text-sm font-medium text-gray-900">
                                  {mekanik.nama_mekanik}
                                </div>
                                {mekanik.alamat && (
                                  <div className="text-sm text-gray-500 truncate max-w-xs">
                                    {mekanik.alamat}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            <div>
                              {mekanik.no_telepon && (
                                <div>{mekanik.no_telepon}</div>
                              )}
                              {mekanik.email && (
                                <div className="text-gray-500 truncate max-w-xs">{mekanik.email}</div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {mekanik.spesialisasi || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              mekanik.status_aktif === 'aktif'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {mekanik.status_aktif === 'aktif' ? 'Aktif' : 'Non-aktif'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(mekanik.created_at)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleEdit(mekanik)}
                                className="text-blue-600 hover:text-blue-900 p-1"
                                disabled={isLoading}
                                title="Edit"
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(mekanik)}
                                className="text-red-600 hover:text-red-900 p-1"
                                disabled={isLoading}
                                title="Hapus"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="lg:hidden space-y-4">
                  {mekanikList.map((mekanik, index) => (
                    <div key={mekanik.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center">
                          <UserCircleIcon className="h-10 w-10 text-gray-400 mr-3" />
                          <div>
                            <h4 className="text-sm font-medium text-gray-900">
                              {mekanik.nama_mekanik}
                            </h4>
                            <p className="text-xs text-gray-500">
                              #{(currentPage - 1) * 20 + index + 1}
                            </p>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(mekanik)}
                            className="text-blue-600 hover:text-blue-900 p-2"
                            disabled={isLoading}
                            title="Edit"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(mekanik)}
                            className="text-red-600 hover:text-red-900 p-2"
                            disabled={isLoading}
                            title="Hapus"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        {mekanik.no_telepon && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Telepon:</span>
                            <span className="text-xs text-gray-900">{mekanik.no_telepon}</span>
                          </div>
                        )}
                        {mekanik.email && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Email:</span>
                            <span className="text-xs text-gray-900 truncate ml-2">{mekanik.email}</span>
                          </div>
                        )}
                        {mekanik.spesialisasi && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Spesialisasi:</span>
                            <span className="text-xs text-gray-900">{mekanik.spesialisasi}</span>
                          </div>
                        )}
                        {mekanik.alamat && (
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Alamat:</span>
                            <span className="text-xs text-gray-900 text-right ml-2">{mekanik.alamat}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center pt-2">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            mekanik.status_aktif === 'aktif'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {mekanik.status_aktif === 'aktif' ? 'Aktif' : 'Non-aktif'}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(mekanik.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mt-6 gap-4">
                    <div className="text-sm text-gray-700 text-center sm:text-left">
                      Halaman {currentPage} dari {totalPages}
                    </div>
                    <div className="flex justify-center space-x-2">
                      <button
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1 || isLoading}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 min-w-[80px]"
                      >
                        <span className="hidden sm:inline">Sebelumnya</span>
                        <span className="sm:hidden">Prev</span>
                      </button>
                      <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages || isLoading}
                        className="px-3 py-2 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 min-w-[80px]"
                      >
                        <span className="hidden sm:inline">Selanjutnya</span>
                        <span className="sm:hidden">Next</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Modal Form */}
        {showModal && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[95vh] overflow-y-auto mx-4 transform transition-all">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 rounded-t-xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-white flex items-center">
                    <UserCircleIcon className="h-6 w-6 mr-2" />
                    {editingMekanik ? 'Edit Mekanik' : 'Tambah Mekanik Baru'}
                  </h3>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-white hover:text-gray-200 transition-colors"
                    disabled={isLoading}
                  >
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6">
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Nama Mekanik */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Nama Mekanik *
                    </label>
                    <input
                      type="text"
                      value={formData.nama_mekanik}
                      onChange={(e) => setFormData(prev => ({ ...prev, nama_mekanik: e.target.value }))}
                      className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                        formErrors.nama_mekanik ? 'border-red-500 bg-red-50' : 'border-gray-300'
                      }`}
                      placeholder="Masukkan nama lengkap mekanik"
                    />
                    {formErrors.nama_mekanik && (
                      <p className="mt-1 text-sm text-red-600 flex items-center">
                        <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        {formErrors.nama_mekanik}
                      </p>
                    )}
                  </div>
                  
                  {/* No. Telepon */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      No. Telepon
                      <span className="text-xs text-gray-500 font-normal ml-1">(minimal 10 digit)</span>
                    </label>
                    <input
                      type="tel"
                      value={formData.no_telepon}
                      onChange={(e) => setFormData(prev => ({ ...prev, no_telepon: e.target.value }))}
                      className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                        formErrors.no_telepon ? 'border-red-500 bg-red-50' : 'border-gray-300'
                      }`}
                      placeholder="Contoh: 08123456789"
                    />
                    {formErrors.no_telepon && (
                      <p className="mt-1 text-sm text-red-600 flex items-center">
                        <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        {formErrors.no_telepon}
                      </p>
                    )}
                  </div>
                  
                  {/* Email */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Email
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all ${
                        formErrors.email ? 'border-red-500 bg-red-50' : 'border-gray-300'
                      }`}
                      placeholder="contoh@email.com"
                    />
                    {formErrors.email && (
                      <p className="mt-1 text-sm text-red-600 flex items-center">
                        <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        {formErrors.email}
                      </p>
                    )}
                  </div>
                  
                  {/* Alamat */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Alamat
                    </label>
                    <textarea
                      value={formData.alamat}
                      onChange={(e) => setFormData(prev => ({ ...prev, alamat: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                      rows={3}
                      placeholder="Masukkan alamat lengkap"
                    />
                  </div>
                  
                  {/* Spesialisasi */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Spesialisasi
                    </label>
                    <input
                      type="text"
                      value={formData.spesialisasi}
                      onChange={(e) => setFormData(prev => ({ ...prev, spesialisasi: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      placeholder="Contoh: Mesin, Body, Electrical, AC"
                    />
                  </div>
                  
                  {/* Status */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Status *
                    </label>
                    <select
                      value={formData.status_aktif}
                      onChange={(e) => setFormData(prev => ({ ...prev, status_aktif: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      required
                    >
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Non-aktif</option>
                    </select>
                  </div>
                  
                  {/* Form Actions */}
                  <div className="flex flex-col sm:flex-row sm:justify-end space-y-3 sm:space-y-0 sm:space-x-3 pt-6 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="w-full sm:w-auto px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:ring-2 focus:ring-gray-500 focus:border-transparent transition-all font-medium"
                      disabled={isLoading}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all font-medium shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Menyimpan...
                        </>
                      ) : (
                        <>
                          {editingMekanik ? (
                            <>
                              <PencilIcon className="h-4 w-4 mr-2" />
                              Update Mekanik
                            </>
                          ) : (
                            <>
                              <PlusIcon className="h-4 w-4 mr-2" />
                              Simpan Mekanik
                            </>
                          )}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}