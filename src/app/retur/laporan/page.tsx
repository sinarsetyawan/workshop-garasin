'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { returApi } from '@/lib/api';
import { LaporanRetur, StatusRetur, JenisRetur, getStatusLabel, getStatusColor, getJenisLabel } from '@/types/retur';
import Link from 'next/link';

interface LaporanReturResponse {
  status: boolean;
  message: string;
  data: LaporanRetur;
}

interface FilterLaporan {
  tanggal_dari: string;
  tanggal_sampai: string;
  status: string;
  jenis_retur: string;
}

export default function LaporanReturPage() {
  const [laporan, setLaporan] = useState<LaporanRetur | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [filter, setFilter] = useState<FilterLaporan>({
    tanggal_dari: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    tanggal_sampai: new Date().toISOString().split('T')[0],
    status: '',
    jenis_retur: ''
  });

  const fetchLaporan = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        ...filter,
        status: filter.status || undefined,
        jenis_retur: filter.jenis_retur || undefined
      };
      
      const response = await returApi.getLaporan(params) as LaporanReturResponse;
      
      if (response.status) {
        setLaporan(response.data);
      } else {
        setError(response.message || 'Gagal memuat laporan retur');
      }
    } catch (err) {
      console.error('Error fetching laporan retur:', err);
      setError('Terjadi kesalahan saat memuat laporan retur');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLaporan();
  }, [filter]);

  const handleFilterChange = (key: keyof FilterLaporan, value: string) => {
    setFilter(prev => ({
      ...prev,
      [key]: value
    }));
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case StatusRetur.PENDING:
        return 'bg-yellow-100 text-yellow-800';
      case StatusRetur.APPROVED:
        return 'bg-blue-100 text-blue-800';
      case StatusRetur.COMPLETED:
        return 'bg-green-100 text-green-800';
      case StatusRetur.REJECTED:
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <Link 
            href="/retur"
            className="text-blue-600 hover:text-blue-800 mb-2 inline-block"
          >
            ← Kembali ke Daftar Retur
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Laporan Retur</h1>
        </div>
      </div>

      {/* Filter Section */}
      <div className="bg-white p-4 rounded-lg shadow mb-6">
        <h2 className="text-lg font-semibold mb-4">Filter Laporan</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tanggal Dari
            </label>
            <input
              type="date"
              value={filter.tanggal_dari}
              onChange={(e) => handleFilterChange('tanggal_dari', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tanggal Sampai
            </label>
            <input
              type="date"
              value={filter.tanggal_sampai}
              onChange={(e) => handleFilterChange('tanggal_sampai', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={filter.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Semua Status</option>
              <option value={StatusRetur.PENDING}>Menunggu Persetujuan</option>
              <option value={StatusRetur.APPROVED}>Disetujui</option>
              <option value={StatusRetur.COMPLETED}>Selesai</option>
              <option value={StatusRetur.REJECTED}>Ditolak</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Jenis Retur
            </label>
            <select
              value={filter.jenis_retur}
              onChange={(e) => handleFilterChange('jenis_retur', e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Semua Jenis</option>
              <option value={JenisRetur.BARANG}>Retur Barang</option>
              <option value={JenisRetur.UANG}>Refund Uang</option>
              <option value={JenisRetur.BARANG_UANG}>Retur Barang + Uang</option>
            </select>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
          <button 
            onClick={fetchLaporan}
            className="mt-2 text-red-600 hover:text-red-800 underline"
          >
            Coba Lagi
          </button>
        </div>
      ) : laporan ? (
        <div className="space-y-6">
          {/* Ringkasan Statistik */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Total Retur</p>
                  <p className="text-2xl font-bold text-gray-900">{laporan.total_retur}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                  </div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Total Nilai Retur</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(laporan.total_nilai_retur)}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                  </div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Retur Barang</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(laporan.total_retur_barang)}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-yellow-500 rounded-full flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Refund Uang</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(laporan.total_retur_uang)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Statistik per Status */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Statistik per Status</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {laporan.statistik_per_status.map((stat) => (
                <div key={stat.status} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      getStatusColor(stat.status)
                    }`}>
                      {getStatusReturLabel(stat.status as StatusRetur)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Jumlah:</span>
                      <span className="font-medium">{stat.jumlah}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Total Nilai:</span>
                      <span className="font-medium">{formatCurrency(stat.total_nilai)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Statistik per Jenis */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Statistik per Jenis Retur</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {laporan.statistik_per_jenis.map((stat) => (
                <div key={stat.jenis_retur} className="border rounded-lg p-4">
                  <div className="mb-2">
                    <h3 className="font-medium text-gray-900">
                      {getJenisReturLabel(stat.jenis_retur as JenisRetur)}
                    </h3>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Jumlah:</span>
                      <span className="font-medium">{stat.jumlah}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Total Nilai:</span>
                      <span className="font-medium">{formatCurrency(stat.total_nilai)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Retur Terbaru */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Retur Terbaru</h2>
            {laporan.retur_terbaru && laporan.retur_terbaru.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Kode Retur
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Transaksi
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Jenis
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Total Nilai
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Tanggal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {laporan.retur_terbaru.map((retur) => (
                      <tr key={retur.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Link
                            href={`/retur/${retur.id}`}
                            className="text-blue-600 hover:text-blue-900 font-medium"
                          >
                            {retur.kode_retur}
                          </Link>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          ID: {retur.id_transaksi}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {getJenisReturLabel(retur.jenis_retur as JenisRetur)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(retur.total_retur_barang + retur.total_retur_uang)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            getStatusColor(retur.status_retur)
                          }`}>
                            {getStatusReturLabel(retur.status_retur as StatusRetur)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(retur.tanggal_retur)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">Tidak ada data retur</p>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <p className="text-gray-500">Tidak ada data laporan</p>
        </div>
      )}
        </div>
      </Layout>
    </ProtectedRoute>
  );
}