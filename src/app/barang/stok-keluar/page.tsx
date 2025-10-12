"use client";

import { useState, useEffect } from 'react';
import { stokApi, barangApi, transaksiApi } from '@/lib/api';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import Layout from '@/components/Layout';

interface StokKeluar {
  id: number;
  id_barang: number;
  nama_barang: string;
  kode_barang: string;
  satuan: string;
  jumlah: number;
  harga_satuan: number;
  total_harga: number;
  id_transaksi: number;
  kode_transaksi: string;
  tanggal_keluar: string;
  keterangan?: string;
}

interface Barang {
  id: number;
  nama_barang: string;
  kode_barang: string;
}

interface Transaksi {
  id: number;
  kode_transaksi: string;
}

interface Pagination {
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

const StokKeluarPage = () => {
  const [stokKeluar, setStokKeluar] = useState<StokKeluar[]>([]);
  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [transaksiList, setTransaksiList] = useState<Transaksi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    limit: 10,
    offset: 0,
    has_more: false
  });
  
  // Filter states
  const [filters, setFilters] = useState({
    id_barang: '',
    tanggal_dari: '',
    tanggal_sampai: '',
    id_transaksi: ''
  });

  const fetchStokKeluar = async (offset = 0) => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        limit: pagination.limit.toString(),
        offset: offset.toString(),
        sort: 'tanggal_keluar',
        order: 'desc',
        ...(filters.id_barang && { id_barang: filters.id_barang }),
        ...(filters.tanggal_dari && { tanggal_dari: filters.tanggal_dari }),
        ...(filters.tanggal_sampai && { tanggal_sampai: filters.tanggal_sampai }),
        ...(filters.id_transaksi && { id_transaksi: filters.id_transaksi })
      };
      
      const response = await stokApi.getStokKeluar(params);
      if (response.status) {
        setStokKeluar(response.data || []);
        setPagination(response.pagination || {
          total: 0,
          limit: 10,
          offset: 0,
          has_more: false
        });
      } else {
        setError(response.message || 'Gagal memuat data stok keluar');
        setStokKeluar([]);
      }
    } catch (error: any) {
      console.error('Error fetching stok keluar:', error);
      if (error.message?.includes('401') || error.message?.includes('Unauthorized')) {
        setError('Sesi Anda telah berakhir. Silakan login kembali.');
        // Redirect to login if needed
        window.location.href = '/auth/login';
      } else if (error.message?.includes('Network')) {
        setError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
      } else {
        setError('Terjadi kesalahan saat memuat data stok keluar.');
      }
      setStokKeluar([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchBarang = async () => {
    try {
      const response = await barangApi.getAll();
      if (response.status) {
        setBarangList(response.data);
      }
    } catch (error) {
      console.error('Error fetching barang:', error);
    }
  };

  const fetchTransaksi = async () => {
    try {
      const response = await transaksiApi.getAll({ limit: '100' });
      if (response.status) {
        setTransaksiList(response.data);
      }
    } catch (error) {
      console.error('Error fetching transaksi:', error);
    }
  };

  useEffect(() => {
    fetchStokKeluar();
    fetchBarang();
    fetchTransaksi();
  }, []);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, offset: 0 }));
    fetchStokKeluar(0);
  };

  const handleClearFilters = () => {
    setFilters({
      id_barang: '',
      tanggal_dari: '',
      tanggal_sampai: '',
      id_transaksi: ''
    });
    setPagination(prev => ({ ...prev, offset: 0 }));
    fetchStokKeluar(0);
  };

  // Tambahkan tombol muat ulang
  const handleRefresh = () => {
    fetchStokKeluar(pagination.offset);
  };

  const handlePrevPage = () => {
    const newOffset = Math.max(0, pagination.offset - pagination.limit);
    setPagination(prev => ({ ...prev, offset: newOffset }));
    fetchStokKeluar(newOffset);
  };

  const handleNextPage = () => {
    const newOffset = pagination.offset + pagination.limit;
    setPagination(prev => ({ ...prev, offset: newOffset }));
    fetchStokKeluar(newOffset);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR'
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <Layout>
      <Breadcrumb pageName="Stok Keluar" />
      
      {/* Error Message */}
      {error && (
        <div className="mb-4 rounded-sm border border-red-300 bg-red-50 px-4 py-3 text-red-700 dark:border-red-600 dark:bg-red-900/20 dark:text-red-400" aria-live="assertive" role="alert">
          <div className="flex items-center">
            <svg className="mr-2 h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="ml-auto text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              ×
            </button>
          </div>
        </div>
      )}
      
      <div className="rounded-sm border border-stroke bg-white px-5 pb-2.5 pt-6 shadow-default dark:border-strokedark dark:bg-boxdark sm:px-7.5 xl:pb-1">
        {/* Filter Section */}
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-2.5 block text-sm font-medium text-gray-700">
              Barang
            </label>
            <select
              value={filters.id_barang}
              onChange={(e) => handleFilterChange('id_barang', e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Semua Barang</option>
              {barangList.map((barang) => (
                <option key={barang.id} value={barang.id}>
                  [{barang.kode_barang}] {barang.nama_barang}
                </option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="mb-2.5 block text-sm font-medium text-gray-700">
              Tanggal Dari
            </label>
            <input
              type="date"
              value={filters.tanggal_dari}
              onChange={(e) => handleFilterChange('tanggal_dari', e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="mb-2.5 block text-sm font-medium text-gray-700">
              Tanggal Sampai
            </label>
            <input
              type="date"
              value={filters.tanggal_sampai}
              onChange={(e) => handleFilterChange('tanggal_sampai', e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="mb-2.5 block text-sm font-medium text-gray-700">
              Transaksi
            </label>
            <select
              value={filters.id_transaksi}
              onChange={(e) => handleFilterChange('id_transaksi', e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Semua Transaksi</option>
              {transaksiList.map((transaksi) => (
                <option key={transaksi.id} value={transaksi.id}>
                  {transaksi.kode_transaksi}
                </option>
              ))}
            </select>
          </div>
        </div>
        
        {/* Filter Buttons */}
        <div className="mb-6 flex gap-3">
          <button
            onClick={handleSearch}
            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            Cari
          </button>
          <button
            onClick={handleClearFilters}
            className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Reset
          </button>
        </div>

        {/* Table Header */}
        <div className="mb-6 flex items-center justify-between">
          <h4 className="text-xl font-semibold text-gray-900">
            Data Stok Keluar
          </h4>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-600">
              Total: {pagination.total} data
            </div>
            <button
              onClick={handleRefresh}
              className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Muat ulang
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="table-header">No</th>
                <th className="table-header">Tanggal</th>
                <th className="table-header">Kode Barang</th>
                <th className="table-header">Barang</th>
                <th className="table-header">Jumlah</th>
                <th className="table-header">Harga Satuan</th>
                <th className="table-header">Total Harga</th>
                <th className="table-header">Kode Transaksi</th>
                <th className="table-header">Keterangan</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={9} className="table-cell text-center py-8">
                    <div className="space-y-3">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="h-4 w-full animate-pulse rounded bg-gray-200"></div>
                      ))}
                    </div>
                  </td>
                </tr>
              ) : stokKeluar.length === 0 ? (
                <tr>
                  <td colSpan={9} className="table-cell text-center py-8 text-gray-500">
                    <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-3">
                      <svg className="h-10 w-10 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      <p className="text-base font-medium">Tidak ada data stok keluar</p>
                      <p className="text-sm text-gray-500">Coba ubah filter atau muat ulang data.</p>
                      <button onClick={handleRefresh} className="mt-2 btn-secondary">Muat ulang</button>
                    </div>
                  </td>
                </tr>
              ) : (
                stokKeluar.map((item, index) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="table-cell">{pagination.offset + index + 1}</td>
                    <td className="table-cell">{formatDate(item.tanggal_keluar)}</td>
                    <td className="table-cell">
                      <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">
                        {item.kode_barang}
                      </span>
                    </td>
                    <td className="table-cell font-medium">{item.nama_barang}</td>
                    <td className="table-cell">{item.jumlah} {item.satuan}</td>
                    <td className="table-cell">{formatCurrency(item.harga_jual)}</td>
                    <td className="table-cell font-semibold text-green-600">{formatCurrency(item.total_harga)}</td>
                    <td className="table-cell">{item.kode_transaksi}</td>
                    <td className="table-cell">{item.keterangan || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && stokKeluar.length > 0 && (
          <div className="flex items-center justify-between border-t border-stroke px-6 py-4 dark:border-strokedark">
            <div className="flex items-center">
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Menampilkan {pagination.offset + 1} - {Math.min(pagination.offset + pagination.limit, pagination.total)} dari {pagination.total} data
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={handlePrevPage}
                disabled={pagination.offset === 0}
                className="rounded border border-stroke px-3 py-1 text-sm font-medium text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-strokedark dark:text-white dark:hover:bg-meta-4"
              >
                Sebelumnya
              </button>
              <button
                onClick={handleNextPage}
                disabled={!pagination.has_more}
                className="rounded border border-stroke px-3 py-1 text-sm font-medium text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-strokedark dark:text-white dark:hover:bg-meta-4"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default StokKeluarPage;