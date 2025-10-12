'use client';

import React, { useState } from 'react';
import { ReturWithDetails, StatusRetur, JenisRetur, KondisiBarang, getStatusReturColor, getKondisiBarangColor } from '@/types/retur';

// Mock data untuk testing modal
const mockReturDetail: ReturWithDetails = {
  id: 1,
  kode_retur: 'RTR-001-2024',
  id_transaksi: 'TXN-001-2024',
  jenis_retur: JenisRetur.BARANG_UANG,
  status_retur: StatusRetur.PENDING,
  tanggal_retur: '2024-01-15T10:30:00Z',
  metode_pengembalian: 'tunai',
  alasan_retur: 'Barang rusak dan tidak sesuai dengan pesanan yang diminta',
  catatan: 'Kemasan rusak saat pengiriman, oli tumpah',
  total_retur_barang: 150000,
  total_retur_uang: 50000,
  barang_retur: [
    {
      id: 1,
      nama_barang: 'Oli Mesin Castrol GTX 10W-40',
      kode_barang: 'OLI-001',
      jumlah: 2,
      harga_satuan: 75000,
      subtotal: 150000,
      kondisi_barang: KondisiBarang.RUSAK,
      keterangan: 'Kemasan bocor, oli tumpah sebagian'
    },
    {
      id: 2,
      nama_barang: 'Filter Oli Honda',
      kode_barang: 'FLT-002',
      jumlah: 1,
      harga_satuan: 25000,
      subtotal: 25000,
      kondisi_barang: KondisiBarang.BAIK,
      keterangan: 'Kondisi baik, tidak ada kerusakan'
    }
  ]
};

const TestModal: React.FC = () => {
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedReturDetail, setSelectedReturDetail] = useState<ReturWithDetails | null>(null);

  const openModal = () => {
    setSelectedReturDetail(mockReturDetail);
    setShowDetailModal(true);
  };

  const closeDetailModal = () => {
    setShowDetailModal(false);
    setSelectedReturDetail(null);
  };

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Test Modal Detail Retur</h1>
      <p className="mb-4 text-gray-600">
        Klik tombol di bawah untuk menguji modal detail retur dengan data mock.
      </p>
      
      <button
        onClick={openModal}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        Buka Modal Detail Retur
      </button>

      {/* Modal Detail Retur */}
      {showDetailModal && selectedReturDetail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            {/* Header Modal */}
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-semibold">Detail Retur</h2>
              <button
                onClick={closeDetailModal}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>

            {/* Content Modal */}
            <div className="p-6 space-y-6">
              {/* Informasi Umum Retur */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="text-lg font-medium mb-4">Informasi Umum Retur</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Kode Retur</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.kode_retur}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Kode Transaksi</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.id_transaksi || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Jenis Retur</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.jenis_retur}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Status Retur</label>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusReturColor(selectedReturDetail.status_retur)}`}>
                      {selectedReturDetail.status_retur}
                    </span>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Tanggal Retur</label>
                    <p className="mt-1 text-sm text-gray-900">{formatDate(selectedReturDetail.tanggal_retur)}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Metode Pengembalian</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.metode_pengembalian}</p>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Alasan Retur</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.alasan_retur}</p>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Catatan</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.catatan || 'Tidak ada catatan'}</p>
                  </div>
                </div>
              </div>

              {/* Detail Barang Retur */}
              <div>
                <h3 className="text-lg font-medium mb-4">Detail Barang Retur</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Barang
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Kode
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
                      {selectedReturDetail.barang_retur.map((barang, index) => (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {barang.nama_barang}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {barang.kode_barang}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {barang.jumlah}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(barang.harga_satuan)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(barang.subtotal)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getKondisiBarangColor(barang.kondisi_barang)}`}>
                              {barang.kondisi_barang}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-900">
                            {barang.keterangan}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Ringkasan Retur */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="text-lg font-medium mb-4">Ringkasan Retur</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Total Retur Barang</label>
                    <p className="mt-1 text-lg font-semibold text-gray-900">
                      {formatCurrency(selectedReturDetail.total_retur_barang)}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Total Retur Uang</label>
                    <p className="mt-1 text-lg font-semibold text-gray-900">
                      {formatCurrency(selectedReturDetail.total_retur_uang)}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Total Keseluruhan</label>
                    <p className="mt-1 text-lg font-semibold text-blue-600">
                      {formatCurrency(selectedReturDetail.total_retur_barang + selectedReturDetail.total_retur_uang)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Modal dengan Action Buttons */}
            <div className="flex justify-between items-center p-6 border-t bg-gray-50">
              <div className="flex space-x-2">
                {selectedReturDetail.status_retur === StatusRetur.PENDING && (
                  <>
                    <button className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
                      Approve
                    </button>
                    <button className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">
                      Reject
                    </button>
                  </>
                )}
                {selectedReturDetail.status_retur === StatusRetur.APPROVED && (
                  <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
                    Complete
                  </button>
                )}
              </div>
              <button
                onClick={closeDetailModal}
                className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TestModal;