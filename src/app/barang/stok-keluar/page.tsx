"use client";

import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { transaksiBarangApi } from '@/lib/api';
import Breadcrumb from '@/components/Breadcrumbs/Breadcrumb';
import Layout from '@/components/Layout';
import ProtectedRoute from '@/components/ProtectedRoute';
import { showError } from '@/lib/toast';
import { MagnifyingGlassIcon } from '@/components/Icons';

interface TransaksiBarang {
  id: number;
  idBarang: number;
  namaBarang: string;
  kodeBarang: string;
  satuan: string;
  jumlah: number;
  hargaSatuan?: number;
  hargaJual?: number;
  totalHarga: number;
  idTransaksi: number;
  kodeTransaksi: string;
  tanggalKeluar: string;
  keterangan?: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

const TransaksiBarangPage = () => {
  const [items, setItems] = useState<TransaksiBarang[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  // Filter states — model disamakan dengan halaman Master Data Barang
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [tanggalDari, setTanggalDari] = useState('');
  const [tanggalSampai, setTanggalSampai] = useState('');

  const fetchTransaksiBarang = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const res = await transaksiBarangApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        startDate: tanggalDari || undefined,
        endDate: tanggalSampai || undefined,
      });

      if ((res as any)?.status) {
        const resData = (res as any)?.data;
        const list: TransaksiBarang[] = resData?.data ?? [];
        setItems(list);
        setPagination({
          currentPage: resData?.currentPage ?? page,
          perPage: resData?.perPage ?? 10,
          totalPages: resData?.totalPages ?? 1,
          totalItems: resData?.totalItems ?? list.length,
          hasNext: resData?.hasNext ?? false,
          hasPrevious: resData?.hasPrevious ?? false,
        });
      } else {
        showError((res as any)?.message || 'Gagal memuat data transaksi barang');
        setItems([]);
      }
    } catch (error: any) {
      console.error('Error fetching transaksi barang:', error);
      if (error.message?.includes('401') || error.message?.includes('Unauthorized')) {
        showError('Sesi Anda telah berakhir. Silakan login kembali.');
        window.location.href = '/auth/login';
      } else if (error.message?.includes('Network')) {
        showError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
      } else {
        showError('Terjadi kesalahan saat memuat data transaksi barang.');
      }
      setItems([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, tanggalDari, tanggalSampai, pagination.perPage]);

  // Debounce search (pola sama dengan halaman barang)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(inputSearch);
    }, 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // Auto-search: reload ke halaman 1 setiap filter berubah
  useEffect(() => {
    fetchTransaksiBarang(1);
  }, [fetchTransaksiBarang]);

  // Tombol muat ulang
  const handleRefresh = () => {
    fetchTransaksiBarang(pagination.currentPage);
  };

  const handlePrevPage = () => {
    if (pagination.hasPrevious) fetchTransaksiBarang(pagination.currentPage - 1);
  };

  const handleNextPage = () => {
    if (pagination.hasNext) fetchTransaksiBarang(pagination.currentPage + 1);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR'
    }).format(amount ?? 0);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const handleExportExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const all: TransaksiBarang[] = [];
      let page = 1;
      let hasNext = true;
      while (hasNext) {
        const res = await transaksiBarangApi.getAll({
          page, perPage: 500,
          search: searchTerm || undefined,
          startDate: tanggalDari || undefined,
          endDate: tanggalSampai || undefined,
        });
        const resData = (res as any)?.data;
        const list: TransaksiBarang[] = resData?.data ?? [];
        all.push(...list);
        hasNext = resData?.hasNext ?? false;
        page += 1;
      }

      const rows = all.map(item => ({
        Tanggal: formatDate(item.tanggalKeluar),
        'Kode Barang': item.kodeBarang,
        'Nama Barang': item.namaBarang,
        Jumlah: item.jumlah,
        Satuan: item.satuan,
        'Harga Satuan': item.hargaJual ?? item.hargaSatuan ?? 0,
        'Total Harga': item.totalHarga,
        'Kode Transaksi': item.kodeTransaksi,
        Keterangan: item.keterangan || '-',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Transaksi Barang');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      saveAs(blob, 'transaksi-barang.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal mengekspor data');
    } finally {
      setIsExporting(false);
    }
  }, [searchTerm, tanggalDari, tanggalSampai]);

  return (
    <ProtectedRoute>
      <Layout>
        <Breadcrumb pageName="Transaksi Barang" />

        <div className="rounded-sm border border-stroke bg-white px-5 pb-2.5 pt-6 shadow-default dark:border-strokedark dark:bg-boxdark sm:px-7.5 xl:pb-1">
          {/* Filter Section */}
          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2.5 block text-sm font-medium text-gray-700">
                Cari Kode Barang
              </label>
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari kode barang..."
                  value={inputSearch}
                  onChange={(e) => setInputSearch(e.target.value)}
                  className="w-full rounded-md border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-2.5 block text-sm font-medium text-gray-700">
                Tanggal Dari
              </label>
              <input
                type="date"
                value={tanggalDari}
                onChange={(e) => setTanggalDari(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="mb-2.5 block text-sm font-medium text-gray-700">
                Tanggal Sampai
              </label>
              <input
                type="date"
                value={tanggalSampai}
                onChange={(e) => setTanggalSampai(e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Table Header */}
          <div className="mb-6 flex items-center justify-between">
            <h4 className="text-xl font-semibold text-gray-900">
              Data Transaksi Barang
            </h4>
            <div className="flex items-center gap-3">
              <div className="text-sm text-gray-600">
                Total: {pagination.totalItems} data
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
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting || loading}
                className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isExporting ? 'Mengekspor...' : 'Export Excel'}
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
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="table-cell text-center py-8 text-gray-500">
                      <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-3">
                        <svg className="h-10 w-10 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                        <p className="text-base font-medium">Tidak ada data transaksi barang</p>
                        <p className="text-sm text-gray-500">Coba ubah filter atau muat ulang data.</p>
                        <button onClick={handleRefresh} className="mt-2 btn-secondary">Muat ulang</button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  items.map((item, index) => (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="table-cell">{(pagination.currentPage - 1) * pagination.perPage + index + 1}</td>
                      <td className="table-cell">{formatDate(item.tanggalKeluar)}</td>
                      <td className="table-cell">
                        <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">
                          {item.kodeBarang}
                        </span>
                      </td>
                      <td className="table-cell font-medium">{item.namaBarang}</td>
                      <td className="table-cell">{item.jumlah} {item.satuan}</td>
                      <td className="table-cell">{formatCurrency(item.hargaJual ?? item.hargaSatuan ?? 0)}</td>
                      <td className="table-cell font-semibold text-green-600">{formatCurrency(item.totalHarga)}</td>
                      <td className="table-cell">{item.kodeTransaksi}</td>
                      <td className="table-cell">{item.keterangan || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && items.length > 0 && (
            <div className="flex items-center justify-between border-t border-stroke px-6 py-4 dark:border-strokedark">
              <div className="flex items-center">
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  Halaman {pagination.currentPage} dari {pagination.totalPages} ({pagination.totalItems} data)
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handlePrevPage}
                  disabled={!pagination.hasPrevious}
                  className="rounded border border-stroke px-3 py-1 text-sm font-medium text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-strokedark dark:text-white dark:hover:bg-meta-4"
                >
                  Sebelumnya
                </button>
                <button
                  onClick={handleNextPage}
                  disabled={!pagination.hasNext}
                  className="rounded border border-stroke px-3 py-1 text-sm font-medium text-black hover:bg-gray-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-strokedark dark:text-white dark:hover:bg-meta-4"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </div>
      </Layout>
    </ProtectedRoute>
  );
};

export default TransaksiBarangPage;
