'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { returApi } from '@/lib/api';
import { 
  ReturWithDetails, 
  StatusRetur, 
  JenisRetur,
  KondisiBarang,
  getStatusReturLabel,
  getJenisReturLabel,
  getKondisiBarangLabel,
  getStatusReturColor
} from '@/types/retur';
import Link from 'next/link';

interface ReturDetailResponse {
  status: boolean;
  message: string;
  data: ReturWithDetails;
}

export default function ReturDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [retur, setRetur] = useState<ReturWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReturDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await returApi.getById(Number(params.id)) as ReturDetailResponse;
      
      if (response.status) {
        setRetur(response.data);
      } else {
        setError(response.message || 'Gagal memuat detail retur');
      }
    } catch (err) {
      console.error('Error fetching retur detail:', err);
      setError('Terjadi kesalahan saat memuat detail retur');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.id) {
      fetchReturDetail();
    }
  }, [params.id]);

  const handleApprove = async () => {
    if (!retur || !confirm('Apakah Anda yakin ingin menyetujui retur ini?')) return;
    
    try {
      const response = await returApi.approve(retur.id);
      if (response.status) {
        alert('Retur berhasil disetujui');
        fetchReturDetail();
      } else {
        alert(response.message || 'Gagal menyetujui retur');
      }
    } catch (err) {
      console.error('Error approving retur:', err);
      alert('Terjadi kesalahan saat menyetujui retur');
    }
  };

  const handleComplete = async () => {
    if (!retur || !confirm('Apakah Anda yakin ingin menyelesaikan retur ini? Stok barang akan dikembalikan.')) return;
    
    try {
      const response = await returApi.complete(retur.id);
      if (response.status) {
        alert('Retur berhasil diselesaikan dan stok dikembalikan');
        fetchReturDetail();
      } else {
        alert(response.message || 'Gagal menyelesaikan retur');
      }
    } catch (err) {
      console.error('Error completing retur:', err);
      alert('Terjadi kesalahan saat menyelesaikan retur');
    }
  };

  const handleReject = async () => {
    if (!retur) return;
    
    const alasanReject = prompt('Masukkan alasan penolakan retur:');
    if (!alasanReject || alasanReject.trim() === '') {
      alert('Alasan penolakan harus diisi');
      return;
    }
    
    if (!confirm('Apakah Anda yakin ingin menolak retur ini?')) return;
    
    try {
      const response = await returApi.reject(id, { alasan_reject: alasanReject.trim() });
      if (response.status) {
        alert('Retur berhasil ditolak');
        fetchReturDetail();
      } else {
        alert(response.message || 'Gagal menolak retur');
      }
    } catch (err) {
      console.error('Error rejecting retur:', err);
      alert('Terjadi kesalahan saat menolak retur');
    }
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
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
          <div className="mt-4 space-x-2">
            <button 
              onClick={fetchReturDetail}
              className="text-red-600 hover:text-red-800 underline"
            >
              Coba Lagi
            </button>
            <Link 
              href="/retur"
              className="text-blue-600 hover:text-blue-800 underline"
            >
              Kembali ke Daftar Retur
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!retur) {
    return (
      <div className="p-6">
        <div className="text-center">
          <p className="text-gray-500">Data retur tidak ditemukan</p>
          <Link 
            href="/retur"
            className="mt-2 text-blue-600 hover:text-blue-800 underline"
          >
            Kembali ke Daftar Retur
          </Link>
        </div>
      </div>
    );
  }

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
          <h1 className="text-2xl font-bold text-gray-900">
            Detail Retur {retur.kode_retur}
          </h1>
        </div>
        
        <div className="flex space-x-2">
          {retur.status_retur === StatusRetur.PENDING && (
            <>
              <button
                onClick={handleApprove}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
              >
                Setujui Retur
              </button>
              <button
                onClick={handleReject}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors"
              >
                Tolak Retur
              </button>
            </>
          )}
          
          {retur.status_retur === StatusRetur.APPROVED && (
            <button
              onClick={handleComplete}
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              Selesaikan Retur
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Informasi Retur */}
        <div className="lg:col-span-2 space-y-6">
          {/* Info Umum */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Informasi Retur</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Kode Retur</label>
                <p className="mt-1 text-sm text-gray-900">{retur.kode_retur}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Kode Transaksi</label>
                <p className="mt-1 text-sm text-gray-900">{retur.id_transaksi}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Jenis Retur</label>
                <p className="mt-1 text-sm text-gray-900">
                  {getJenisReturLabel(retur.jenis_retur as JenisRetur)}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Status</label>
                <span className={`mt-1 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  getStatusReturColor(retur.status_retur as StatusRetur)
                }`}>
                  {getStatusReturLabel(retur.status_retur as StatusRetur)}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Tanggal Retur</label>
                <p className="mt-1 text-sm text-gray-900">{formatDate(retur.tanggal_retur)}</p>
              </div>
              {retur.tanggal_approved && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Tanggal Disetujui</label>
                  <p className="mt-1 text-sm text-gray-900">{formatDate(retur.tanggal_approved)}</p>
                </div>
              )}
              {retur.tanggal_completed && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Tanggal Selesai</label>
                  <p className="mt-1 text-sm text-gray-900">{formatDate(retur.tanggal_completed)}</p>
                </div>
              )}
            </div>
            
            {retur.alasan_retur && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700">Alasan Retur</label>
                <p className="mt-1 text-sm text-gray-900 bg-gray-50 p-3 rounded-md">
                  {retur.alasan_retur}
                </p>
              </div>
            )}
            
            {retur.catatan_retur && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700">Catatan</label>
                <p className="mt-1 text-sm text-gray-900 bg-gray-50 p-3 rounded-md">
                  {retur.catatan_retur}
                </p>
              </div>
            )}
            
            {retur.alasan_reject && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700">Alasan Penolakan</label>
                <p className="mt-1 text-sm text-red-900 bg-red-50 p-3 rounded-md border border-red-200">
                  {retur.alasan_reject}
                </p>
              </div>
            )}
          </div>

          {/* Detail Barang Retur */}
          {retur.barang_retur && retur.barang_retur.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4">Detail Barang Retur</h2>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Barang
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Jumlah
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Harga Satuan
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Subtotal
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Kondisi
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Keterangan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {retur.barang_retur.map((item, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {item.nama_barang}
                          </div>
                          <div className="text-sm text-gray-500">
                            Kode: {item.kode_barang}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {item.jumlah_retur}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(item.harga_satuan)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(item.subtotal_retur)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            getKondisiBarangColor(item.kondisi_barang as KondisiBarang)
                          }`}>
                            {getKondisiBarangLabel(item.kondisi_barang as KondisiBarang)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {item.keterangan || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Ringkasan */}
        <div className="space-y-6">
          {/* Total Retur */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Ringkasan Retur</h2>
            <div className="space-y-3">
              {(retur.jenis_retur === JenisRetur.BARANG || retur.jenis_retur === JenisRetur.BARANG_UANG) && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Retur Barang:</span>
                  <span className="text-sm font-medium text-gray-900">
                    {formatCurrency(retur.total_retur_barang)}
                  </span>
                </div>
              )}
              
              {(retur.jenis_retur === JenisRetur.UANG || retur.jenis_retur === JenisRetur.BARANG_UANG) && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Retur Uang:</span>
                  <span className="text-sm font-medium text-gray-900">
                    {formatCurrency(retur.total_retur_uang)}
                  </span>
                </div>
              )}
              
              <div className="border-t pt-3">
                <div className="flex justify-between">
                  <span className="text-base font-medium text-gray-900">Total Retur:</span>
                  <span className="text-base font-bold text-gray-900">
                    {formatCurrency(retur.total_retur_barang + retur.total_retur_uang)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Timeline Status */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Timeline Status</h2>
            <div className="space-y-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                </div>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-900">Retur Dibuat</p>
                  <p className="text-sm text-gray-500">{formatDate(retur.tanggal_retur)}</p>
                </div>
              </div>
              
              {retur.tanggal_approved && (
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-900">Retur Disetujui</p>
                    <p className="text-sm text-gray-500">{formatDate(retur.tanggal_approved)}</p>
                  </div>
                </div>
              )}
              
              {retur.tanggal_completed && (
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-900">Retur Selesai</p>
                    <p className="text-sm text-gray-500">{formatDate(retur.tanggal_completed)}</p>
                  </div>
                </div>
              )}
              
              {retur.status_retur === StatusRetur.REJECTED && (
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-900">Retur Ditolak</p>
                    <p className="text-sm text-gray-500">Alasan: {retur.alasan_reject}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}