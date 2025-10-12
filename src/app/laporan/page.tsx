'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { laporanApi } from '@/lib/api';
import {
  MagnifyingGlassIcon,
  PrinterIcon,
  CalendarIcon,
  DocumentTextIcon,
  UserCircleIcon,
  CurrencyDollarIcon,
} from '@/components/Icons';

interface Transaksi {
  id: number;
  tanggal_servis: string;
  pelanggan: {
    nama: string;
    no_telepon: string;
    jenis_kendaraan: string;
    plat_nomor: string;
  };
  layanan: Array<{
    nama_layanan: string;
    harga: number;
  }>;
  barang: Array<{
    nama_barang: string;
    harga_jual: number;
    jumlah: number;
    satuan: string;
    subtotal: number;
  }>;
  total_biaya: number;
  status: string;
}

export default function LaporanPage() {
  const [transaksi, setTransaksi] = useState<Transaksi[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState({
    start: '',
    end: '',
  });
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedTransaksi, setSelectedTransaksi] = useState<Transaksi | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadTransaksi();
  }, []);

  const loadTransaksi = async () => {
    try {
      setIsLoading(true);
      // Mock data for now
      const mockData: Transaksi[] = [
        {
          id: 1,
          tanggal_servis: '2025-01-15T10:30:00',
          pelanggan: {
            nama: 'Agus Prasetyo',
            no_telepon: '081234567890',
            jenis_kendaraan: 'Honda Beat',
            plat_nomor: 'B 1234 ABC',
          },
          layanan: [
            { nama_layanan: 'Servis Ringan', harga: 50000 },
            { nama_layanan: 'Ganti Ban', harga: 75000 },
          ],
          barang: [
            {
              nama_barang: 'Oli Mesin SAE 10W-40',
              harga_jual: 45000,
              jumlah: 1,
              satuan: 'Liter',
              subtotal: 45000,
            },
            {
              nama_barang: 'Busi NGK',
              harga_jual: 25000,
              jumlah: 2,
              satuan: 'Pcs',
              subtotal: 50000,
            },
          ],
          total_biaya: 220000,
          status: 'Selesai',
        },
        {
          id: 2,
          tanggal_servis: '2025-01-14T14:15:00',
          pelanggan: {
            nama: 'Siti Nurhaliza',
            no_telepon: '082345678901',
            jenis_kendaraan: 'Yamaha Mio',
            plat_nomor: 'D 5678 XYZ',
          },
          layanan: [
            { nama_layanan: 'Servis Berat', harga: 200000 },
          ],
          barang: [
            {
              nama_barang: 'Filter Udara',
              harga_jual: 40000,
              jumlah: 1,
              satuan: 'Pcs',
              subtotal: 40000,
            },
          ],
          total_biaya: 240000,
          status: 'Selesai',
        },
        {
          id: 3,
          tanggal_servis: '2025-01-13T09:00:00',
          pelanggan: {
            nama: 'Budi Santoso',
            no_telepon: '083456789012',
            jenis_kendaraan: 'Suzuki Satria',
            plat_nomor: 'L 9012 DEF',
          },
          layanan: [
            { nama_layanan: 'Servis Ringan', harga: 50000 },
          ],
          barang: [],
          total_biaya: 50000,
          status: 'Selesai',
        },
        {
          id: 4,
          tanggal_servis: '2025-01-12T16:45:00',
          pelanggan: {
            nama: 'Dewi Lestari',
            no_telepon: '084567890123',
            jenis_kendaraan: 'Honda Vario',
            plat_nomor: 'BK 3456 GHI',
          },
          layanan: [
            { nama_layanan: 'Ganti Ban', harga: 75000 },
          ],
          barang: [
            {
              nama_barang: 'Oli Mesin SAE 10W-40',
              harga_jual: 45000,
              jumlah: 1,
              satuan: 'Liter',
              subtotal: 45000,
            },
          ],
          total_biaya: 120000,
          status: 'Selesai',
        },
      ];
      setTransaksi(mockData);
    } catch (error) {
      console.error('Error loading transaksi:', error);
      setError('Gagal memuat data transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredTransaksi = transaksi.filter(item => {
    const matchesSearch = 
      item.pelanggan.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.pelanggan.plat_nomor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.layanan.some(l => l.nama_layanan.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesStatus = !statusFilter || item.status === statusFilter;
    
    const matchesDate = (!dateFilter.start || new Date(item.tanggal_servis) >= new Date(dateFilter.start)) &&
                       (!dateFilter.end || new Date(item.tanggal_servis) <= new Date(dateFilter.end));
    
    return matchesSearch && matchesStatus && matchesDate;
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleViewDetail = (transaksi: Transaksi) => {
    setSelectedTransaksi(transaksi);
    setShowDetailModal(true);
  };

  const handlePrintReceipt = (transaksi: Transaksi) => {
    // Simulate print receipt
    alert(`Mencetak bukti bayar untuk transaksi #${transaksi.id}`);
  };

  const handleExportReport = () => {
    // Simulate export report
    alert('Fitur export laporan akan segera tersedia');
  };

  const getTotalRevenue = () => {
    return filteredTransaksi.reduce((sum, t) => sum + t.total_biaya, 0);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Selesai':
        return 'text-green-600 bg-green-50';
      case 'Proses':
        return 'text-yellow-600 bg-yellow-50';
      case 'Batal':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Laporan Transaksi</h1>
              <p className="text-gray-600">Riwayat transaksi dan cetak ulang bukti bayar</p>
            </div>
            <button
              onClick={handleExportReport}
              className="btn-primary flex items-center"
            >
              <DocumentTextIcon className="h-5 w-5 mr-2" />
              Export Laporan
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

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="card">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mr-4">
                  <DocumentTextIcon className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Transaksi</p>
                  <p className="text-2xl font-bold text-gray-900">{filteredTransaksi.length}</p>
                </div>
              </div>
            </div>
            
            <div className="card">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mr-4">
                  <CurrencyDollarIcon className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Pendapatan</p>
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(getTotalRevenue())}</p>
                </div>
              </div>
            </div>
            
            <div className="card">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mr-4">
                  <UserCircleIcon className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Rata-rata per Transaksi</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {filteredTransaksi.length > 0 ? formatCurrency(getTotalRevenue() / filteredTransaksi.length) : formatCurrency(0)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="card">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari transaksi..."
                  className="input-field pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="date"
                  className="input-field pl-10"
                  value={dateFilter.start}
                  onChange={(e) => setDateFilter(prev => ({ ...prev, start: e.target.value }))}
                />
              </div>
              
              <div className="relative">
                <input
                  type="date"
                  className="input-field pl-10"
                  value={dateFilter.end}
                  onChange={(e) => setDateFilter(prev => ({ ...prev, end: e.target.value }))}
                />
              </div>
              
              <select
                className="input-field"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                <option value="Selesai">Selesai</option>
                <option value="Proses">Proses</option>
                <option value="Batal">Batal</option>
              </select>
            </div>
          </div>

          {/* Transaksi Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data transaksi...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="table-header">ID</th>
                      <th className="table-header">Tanggal</th>
                      <th className="table-header">Pelanggan</th>
                      <th className="table-header">Kendaraan</th>
                      <th className="table-header">Layanan</th>
                      <th className="table-header">Total</th>
                      <th className="table-header">Status</th>
                      <th className="table-header">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredTransaksi.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                          {searchTerm || dateFilter.start || dateFilter.end || statusFilter 
                            ? 'Tidak ada transaksi yang ditemukan' 
                            : 'Belum ada transaksi'
                          }
                        </td>
                      </tr>
                    ) : (
                      filteredTransaksi.map((item) => (
                        <tr key={item.id} className="hover:bg-gray-50">
                          <td className="table-cell font-mono">#{item.id}</td>
                          <td className="table-cell">{formatDate(item.tanggal_servis)}</td>
                          <td className="table-cell">
                            <div>
                              <div className="font-medium">{item.pelanggan.nama}</div>
                              <div className="text-sm text-gray-600">{item.pelanggan.no_telepon}</div>
                            </div>
                          </td>
                          <td className="table-cell">
                            <div>
                              <div className="font-medium">{item.pelanggan.jenis_kendaraan}</div>
                              <div className="text-sm text-gray-600 font-mono">{item.pelanggan.plat_nomor}</div>
                            </div>
                          </td>
                          <td className="table-cell">
                            <div className="max-w-xs">
                              {item.layanan.map((layanan, index) => (
                                <div key={index} className="text-sm">
                                  {layanan.nama_layanan}
                                </div>
                              ))}
                              {item.barang.length > 0 && (
                                <div className="text-xs text-gray-500 mt-1">
                                  +{item.barang.length} barang
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="table-cell font-semibold text-green-600">
                            {formatCurrency(item.total_biaya)}
                          </td>
                          <td className="table-cell">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="table-cell">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => handleViewDetail(item)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Lihat Detail"
                              >
                                <DocumentTextIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handlePrintReceipt(item)}
                                className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                title="Cetak Bukti"
                              >
                                <PrinterIcon className="h-4 w-4" />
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

        {/* Detail Modal */}
        {showDetailModal && selectedTransaksi && (
          <div className="modal-overlay" onClick={() => setShowDetailModal(false)}>
            <div className="modal-content max-w-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900">
                  Detail Transaksi #{selectedTransaksi.id}
                </h2>
                <button
                  onClick={() => handlePrintReceipt(selectedTransaksi)}
                  className="btn-primary flex items-center text-sm"
                >
                  <PrinterIcon className="h-4 w-4 mr-2" />
                  Cetak Bukti
                </button>
              </div>
              
              <div className="space-y-6">
                {/* Transaction Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">Informasi Transaksi</h3>
                    <div className="space-y-1 text-sm">
                      <div><span className="font-medium">Tanggal:</span> {formatDate(selectedTransaksi.tanggal_servis)}</div>
                      <div><span className="font-medium">Status:</span> 
                        <span className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedTransaksi.status)}`}>
                          {selectedTransaksi.status}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">Data Pelanggan</h3>
                    <div className="space-y-1 text-sm">
                      <div><span className="font-medium">Nama:</span> {selectedTransaksi.pelanggan.nama}</div>
                      <div><span className="font-medium">Telepon:</span> {selectedTransaksi.pelanggan.no_telepon}</div>
                      <div><span className="font-medium">Kendaraan:</span> {selectedTransaksi.pelanggan.jenis_kendaraan}</div>
                      <div><span className="font-medium">Plat:</span> {selectedTransaksi.pelanggan.plat_nomor}</div>
                    </div>
                  </div>
                </div>
                
                {/* Services */}
                {selectedTransaksi.layanan.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Layanan</h3>
                    <div className="space-y-2">
                      {selectedTransaksi.layanan.map((layanan, index) => (
                        <div key={index} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                          <span>{layanan.nama_layanan}</span>
                          <span className="font-semibold">{formatCurrency(layanan.harga)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Items */}
                {selectedTransaksi.barang.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Barang</h3>
                    <div className="space-y-2">
                      {selectedTransaksi.barang.map((barang, index) => (
                        <div key={index} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                          <div>
                            <div className="font-medium">{barang.nama_barang}</div>
                            <div className="text-sm text-gray-600">
                              {formatCurrency(barang.harga_jual)} × {barang.jumlah} {barang.satuan}
                            </div>
                          </div>
                          <span className="font-semibold">{formatCurrency(barang.subtotal)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Total */}
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center text-lg font-bold">
                    <span>Total Biaya</span>
                    <span className="text-green-600">{formatCurrency(selectedTransaksi.total_biaya)}</span>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="btn-secondary"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}