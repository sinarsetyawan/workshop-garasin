'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { pelangganApi, barangApi, masterDataApi, transaksiBarangApi } from '@/lib/api';
import {
  PlusIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  PrinterIcon,
  CurrencyDollarIcon,
} from '@/components/Icons';

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  no_telepon: string;
  jenis_kendaraan: string;
  no_polisi: string;
}

interface Barang {
  id: number;
  nama_barang: string;
  kode_barang: string;
  harga_jual: number;
  stok: number;
  satuan: string;
}

interface TransaksiBarang {
  id: number;
  nama_barang: string;
  kode_barang: string;
  harga_jual: number;
  jumlah: number;
  satuan: string;
  subtotal: number;
}

export default function TransaksiBarangPage() {
  const router = useRouter();
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [barangList, setBarangList] = useState<Barang[]>([]);
  
  const [selectedPelanggan, setSelectedPelanggan] = useState<Pelanggan | null>(null);
  const [selectedBarang, setSelectedBarang] = useState<TransaksiBarang[]>([]);
  
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [showBarangModal, setShowBarangModal] = useState(false);
  
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  const [kodeBarangSearch, setKodeBarangSearch] = useState('');
  
  // Pagination untuk pelanggan
  const [pelangganPage, setPelangganPage] = useState(1);
  const [pelangganTotal, setPelangganTotal] = useState(0);
  const [pelangganLoading, setPelangganLoading] = useState(false);
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Tarif configuration
  const [tarifLayanan, setTarifLayanan] = useState(0);
  const [pajak, setPajak] = useState(0);
  const [diskon, setDiskon] = useState(0);
  
  // New fields
  const [catatanTransaksi, setCatatanTransaksi] = useState('');
  const [statusTransaksi, setStatusTransaksi] = useState('confirmed');
  const [metodeBayar, setMetodeBayar] = useState('tunai');

  useEffect(() => {
    loadData();
    loadTarifConfig();
  }, []);

  // Debounce search untuk pelanggan
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setPelangganPage(1);
      loadPelangganData();
    }, 300);
    
    return () => clearTimeout(timeoutId);
  }, [pelangganSearch]);

  useEffect(() => {
    loadPelangganData();
  }, [pelangganPage]);

  const loadPelangganData = async () => {
    try {
      setPelangganLoading(true);
      const params = {
        page: pelangganPage.toString(),
        limit: '20',
        ...(pelangganSearch && { search: pelangganSearch })
      };
      
      const response = await pelangganApi.getAll(params);
      if (response.status && response.data) {
        setPelangganList(response.data);
        setPelangganTotal(response.pagination?.total || 0);
      }
    } catch (error) {
      console.error('Error loading pelanggan:', error);
    } finally {
      setPelangganLoading(false);
    }
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      
      // Load barang data
      const barangResponse = await barangApi.getAll();
      if (barangResponse.status) {
        const barangData = barangResponse.data.map(barang => ({
          ...barang,
          harga_jual: parseFloat(barang.harga_jual) || 0
        }));
        setBarangList(barangData);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setError('Gagal memuat data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadTarifConfig = async () => {
    try {
      const response = await masterDataApi.getTarifConfig();
      if (response.status) {
        setTarifLayanan(parseFloat(response.data.tarif_layanan) || 0);
        setPajak(parseFloat(response.data.pajak) || 0);
      }
    } catch (error) {
      console.error('Error loading tarif config:', error);
    }
  };

  // Filter barang berdasarkan nama atau kode
  const filteredBarang = barangList.filter(b => {
    const namaMatch = (b.nama_barang ?? '').toLowerCase().includes(barangSearch.toLowerCase());
    const kodeMatch = (b.kode_barang ?? '').toLowerCase().includes(kodeBarangSearch.toLowerCase());
    const hasStock = (b.stok ?? 0) > 0;
    
    return hasStock && (namaMatch || kodeMatch);
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const handleSelectPelanggan = (pelanggan: Pelanggan) => {
    setSelectedPelanggan(pelanggan);
    setShowPelangganModal(false);
    setPelangganSearch('');
    setPelangganPage(1);
  };

  const handleAddBarang = (barang: Barang, jumlah: number) => {
    if (jumlah > barang.stok) {
      setError(`Stok ${barang.nama_barang} tidak mencukupi`);
      return;
    }
    
    const exists = selectedBarang.find(b => b.id === barang.id);
    if (exists) {
      const newJumlah = exists.jumlah + jumlah;
      if (newJumlah > barang.stok) {
        setError(`Stok ${barang.nama_barang} tidak mencukupi`);
        return;
      }
      setSelectedBarang(prev => prev.map(b => 
        b.id === barang.id 
          ? { ...b, jumlah: newJumlah, subtotal: newJumlah * parseFloat(b.harga_jual.toString()) }
          : b
      ));
    } else {
      setSelectedBarang(prev => [...prev, {
        id: barang.id,
        nama_barang: barang.nama_barang,
        kode_barang: barang.kode_barang,
        harga_jual: parseFloat(barang.harga_jual.toString()) || 0,
        jumlah,
        satuan: barang.satuan,
        subtotal: jumlah * (parseFloat(barang.harga_jual.toString()) || 0),
      }]);
    }
    setShowBarangModal(false);
    setBarangSearch('');
    setKodeBarangSearch('');
  };

  const handleRemoveBarang = (id: number) => {
    setSelectedBarang(prev => prev.filter(b => b.id !== id));
  };

  const handleUpdateBarangJumlah = (id: number, jumlah: number) => {
    const barang = barangList.find(b => b.id === id);
    if (!barang || jumlah > barang.stok) {
      setError(`Stok tidak mencukupi`);
      return;
    }
    
    if (jumlah <= 0) {
      handleRemoveBarang(id);
      return;
    }
    
    setSelectedBarang(prev => prev.map(b => 
      b.id === id 
        ? { ...b, jumlah, subtotal: jumlah * parseFloat(b.harga_jual.toString()) }
        : b
    ));
  };

  // Fungsi perhitungan client-side dihapus - backend akan menghitung semua total

  const handleSubmitTransaksi = async () => {
    if (!selectedPelanggan) {
      setError('Pilih pelanggan terlebih dahulu');
      return;
    }
    
    if (selectedBarang.length === 0) {
      setError('Pilih minimal satu barang');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      const transaksiData = {
        id_pelanggan: selectedPelanggan.id,
        barang: selectedBarang.map(b => ({ 
          kode_barang: b.kode_barang, 
          jumlah: b.jumlah 
        })),
        diskon: diskon,
        tanggal_transaksi: new Date().toISOString().split('T')[0],
        metode_bayar: metodeBayar,
        catatan: catatanTransaksi,
        status_transaksi: statusTransaksi
        // Hapus perhitungan client-side, biarkan backend menghitung
      };
      
      const response = await transaksiBarangApi.create(transaksiData);
      
      if (!response.status) {
        throw new Error(response.message || 'Gagal menyimpan transaksi');
      }
      
      setSuccess('Transaksi barang berhasil dibuat');
      
      // Reset form
      setSelectedPelanggan(null);
      setSelectedBarang([]);
      setDiskon(0);
      setCatatanTransaksi('');
      setStatusTransaksi('confirmed');
      setMetodeBayar('tunai');
      await loadData();
      
      // Redirect ke halaman daftar transaksi setelah 2 detik
      setTimeout(() => {
        router.push('/daftar-transaksi-barang');
      }, 2000);
      
    } catch (error: any) {
      setError(error.message || 'Gagal menyimpan transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Transaksi Penjualan Barang</h1>
              <p className="text-gray-600">Buat transaksi penjualan barang baru</p>
            </div>
            <div className="mt-4 sm:mt-0">
              <Link
                href="/daftar-transaksi-barang"
                className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Kembali ke Daftar
              </Link>
            </div>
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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Selection */}
            <div className="lg:col-span-2 space-y-6">
              {/* Pelanggan Selection */}
              <div className="card">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Pelanggan</h3>
                  <button
                    onClick={() => setShowPelangganModal(true)}
                    className="btn-primary flex items-center text-sm"
                  >
                    <UserCircleIcon className="h-4 w-4 mr-2" />
                    Pilih Pelanggan
                  </button>
                </div>
                
                {selectedPelanggan ? (
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold text-blue-900">{selectedPelanggan.nama_pelanggan}</h4>
                        <p className="text-blue-700 text-sm">{selectedPelanggan.no_telepon}</p>
                        <p className="text-blue-700 text-sm">{selectedPelanggan.jenis_kendaraan} - {selectedPelanggan.no_polisi}</p>
                      </div>
                      <button
                        onClick={() => setSelectedPelanggan(null)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <TrashIcon className="h-4 w-4" /> 
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Belum ada pelanggan dipilih
                  </div>
                )}
              </div>

              {/* Barang Selection */}
              <div className="card">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Barang</h3>
                  <button
                    onClick={() => setShowBarangModal(true)}
                    className="btn-primary flex items-center text-sm"
                  >
                    <PlusIcon className="h-4 w-4 mr-2" />
                    Tambah Barang
                  </button>
                </div>
                
                {selectedBarang.length > 0 ? (
                  <div className="space-y-3">
                    {selectedBarang.map((barang) => (
                      <div key={barang.id} className="bg-gray-50 p-4 rounded-lg">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-gray-900">{barang.nama_barang}</h4>
                              <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded">
                                {barang.kode_barang}
                              </span>
                            </div>
                            <p className="text-gray-600 text-sm">{formatCurrency(barang.harga_jual)} / {barang.satuan}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <input
                              type="number"
                              min="1"
                              value={barang.jumlah}
                              onChange={(e) => handleUpdateBarangJumlah(barang.id, parseInt(e.target.value) || 0)}
                              className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
                            />
                            <span className="text-sm text-gray-600">{barang.satuan}</span>
                            <span className="font-semibold text-gray-900 min-w-[80px] text-right">
                              {formatCurrency(barang.subtotal)}
                            </span>
                            <button
                              onClick={() => handleRemoveBarang(barang.id)}
                              className="text-red-600 hover:text-red-800 ml-2"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Belum ada barang dipilih
                  </div>
                )}
              </div>

              {/* Additional Information */}
              <div className="card">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Informasi Tambahan</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Metode Bayar
                    </label>
                    <select
                      value={metodeBayar}
                      onChange={(e) => setMetodeBayar(e.target.value)}
                      className="input-field"
                    >
                      <option value="tunai">Tunai</option>
                      <option value="transfer">Transfer</option>
                      <option value="kartu_kredit">Kartu Kredit</option>
                      <option value="kartu_debit">Kartu Debit</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status Transaksi
                    </label>
                    <select
                      value={statusTransaksi}
                      onChange={(e) => setStatusTransaksi(e.target.value)}
                      className="input-field"
                    >
                      <option value="confirmed">Dikonfirmasi</option>
                      {/* <option value="paid">Dibayar</option> */}
                      {/* <option value="cancelled">Dibatalkan</option> */}
                    </select>
                  </div>
                </div>
                
                <div className="mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Catatan Transaksi
                  </label>
                  <textarea
                    value={catatanTransaksi}
                    onChange={(e) => setCatatanTransaksi(e.target.value)}
                    rows={3}
                    className="input-field"
                    placeholder="Catatan tambahan untuk transaksi ini..."
                  />
                </div>
              </div>
            </div>

            {/* Right Column - Summary */}
            <div className="space-y-6">
              {/* Summary Card */}
              <div className="card">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Ringkasan Transaksi</h3>
                
                <div className="space-y-3">
                  {/* Subtotal Barang */}
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal Barang:</span>
                    <span className="font-medium">
                      {formatCurrency(selectedBarang.reduce((sum, b) => sum + b.subtotal, 0))}
                    </span>
                  </div>
                  
                  {/* Diskon */}
                  <div className="flex justify-between">
                    <span className="text-gray-600">Diskon:</span>
                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        min="0"
                        value={diskon}
                        onChange={(e) => setDiskon(parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-right text-sm"
                      />
                      <span className="text-red-600 font-medium">-{formatCurrency(diskon)}</span>
                    </div>
                  </div>
                  
                  {/* Subtotal setelah diskon */}
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal setelah Diskon:</span>
                    <span className="font-medium">
                      {formatCurrency(Math.max(0, selectedBarang.reduce((sum, b) => sum + b.subtotal, 0) - diskon))}
                    </span>
                  </div>
                  
                  <hr className="border-gray-200" />
                  
                  {/* Rincian Biaya Tambahan */}
                  <div className="bg-blue-50 p-3 rounded-lg space-y-2">
                    <h4 className="text-sm font-semibold text-blue-900 mb-2">Rincian Biaya Tambahan:</h4>
                    
                    {/* Tarif Layanan */}
                    <div className="flex justify-between text-sm">
                      <span className="text-blue-700">Tarif Layanan:</span>
                      <span className="font-medium text-blue-900">
                        {formatCurrency(tarifLayanan)}
                      </span>
                    </div>
                    
                    {/* Pajak */}
                    <div className="flex justify-between text-sm">
                      <span className="text-blue-700">Pajak ({pajak}%):</span>
                      <span className="font-medium text-blue-900">
                        {formatCurrency(((Math.max(0, selectedBarang.reduce((sum, b) => sum + b.subtotal, 0) - diskon) + tarifLayanan) * pajak) / 100)}
                      </span>
                    </div>
                  </div>
                  
                  <hr className="border-gray-300" />
                  
                  {/* Total Akhir */}
                  <div className="flex justify-between items-center bg-green-50 p-3 rounded-lg">
                    <span className="text-lg font-bold text-green-800">Total Bayar:</span>
                    <span className="text-xl font-bold text-green-900">
                      {(() => {
                        const subtotalAfterDiscount = Math.max(0, selectedBarang.reduce((sum, b) => sum + b.subtotal, 0) - diskon);
                        const tarifLayananAmount = tarifLayanan;
    const subtotalWithService = subtotalAfterDiscount + tarifLayananAmount;
                        const pajakAmount = (subtotalWithService * pajak) / 100;
                        const totalFinal = subtotalWithService + pajakAmount;
                        return formatCurrency(totalFinal);
                      })()}
                    </span>
                  </div>
                  
                  {/* Informasi Sistem */}
                  <div className="text-center py-2 text-gray-500">
                    <p className="text-xs">* Perhitungan final akan divalidasi oleh sistem backend</p>
                  </div>
                </div>
                
                <div className="mt-6 space-y-3">
                  <button
                    onClick={handleSubmitTransaksi}
                    disabled={isLoading || !selectedPelanggan || selectedBarang.length === 0}
                    className="btn-primary w-full flex items-center justify-center"
                  >
                    <CurrencyDollarIcon className="h-4 w-4 mr-2" />
                    {isLoading ? 'Menyimpan...' : 'Simpan Transaksi'}
                  </button>
                  
                  <button
                    onClick={() => alert('Fitur cetak akan segera tersedia')}
                    className="btn-secondary w-full flex items-center justify-center"
                  >
                    <PrinterIcon className="h-4 w-4 mr-2" />
                    Cetak Bukti
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pelanggan Modal */}
        {showPelangganModal && (
          <div className="modal-overlay">
            <div className="modal-content max-w-4xl">
              <div className="modal-header">
                <h2 className="text-xl font-bold">Pilih Pelanggan</h2>
                <button
                  onClick={() => setShowPelangganModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>
              
              <div className="modal-body">
                <div className="mb-4">
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Cari pelanggan..."
                      value={pelangganSearch}
                      onChange={(e) => setPelangganSearch(e.target.value)}
                      className="input-field pl-10"
                    />
                  </div>
                </div>
                
                {pelangganLoading ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">Memuat data pelanggan...</p>
                  </div>
                ) : pelangganList.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">
                      {pelangganSearch 
                        ? 'Tidak ada pelanggan yang ditemukan' 
                        : 'Belum ada data pelanggan'
                      }
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                    {pelangganList.map((pelanggan) => (
                      <button
                        key={pelanggan.id}
                        onClick={() => handleSelectPelanggan(pelanggan)}
                        className="p-4 text-left border border-gray-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-colors"
                      >
                        <div className="font-semibold text-gray-900">{pelanggan.nama_pelanggan}</div>
                        <div className="text-sm text-gray-600">{pelanggan.no_telepon}</div>
                        <div className="text-sm text-gray-600">{pelanggan.jenis_kendaraan} - {pelanggan.no_polisi}</div>
                      </button>
                    ))}
                  </div>
                )}
                
                {/* Pagination */}
                {pelangganTotal > 20 && (
                  <div className="flex justify-between items-center mt-4 pt-4 border-t">
                    <button
                      onClick={() => setPelangganPage(prev => Math.max(1, prev - 1))}
                      disabled={pelangganPage === 1}
                      className="btn-secondary text-sm"
                    >
                      Sebelumnya
                    </button>
                    <span className="text-sm text-gray-600">
                      Halaman {pelangganPage} dari {Math.ceil(pelangganTotal / 20)}
                    </span>
                    <button
                      onClick={() => setPelangganPage(prev => prev + 1)}
                      disabled={pelangganPage >= Math.ceil(pelangganTotal / 20)}
                      className="btn-secondary text-sm"
                    >
                      Selanjutnya
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Barang Modal */}
        {showBarangModal && (
          <div className="modal-overlay">
            <div className="modal-content max-w-4xl">
              <div className="modal-header">
                <h2 className="text-xl font-bold">Pilih Barang</h2>
                <button
                  onClick={() => setShowBarangModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>
              
              <div className="modal-body">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Cari nama barang..."
                      value={barangSearch}
                      onChange={(e) => setBarangSearch(e.target.value)}
                      className="input-field pl-10"
                    />
                  </div>
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Cari kode barang (6 digit)..."
                      value={kodeBarangSearch}
                      onChange={(e) => setKodeBarangSearch(e.target.value)}
                      className="input-field pl-10"
                    />
                  </div>
                </div>
                
                {filteredBarang.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">
                      {barangSearch || kodeBarangSearch
                        ? 'Tidak ada barang yang ditemukan' 
                        : 'Belum ada data barang'
                      }
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                    {filteredBarang.map((barang) => (
                      <div key={barang.id} className="p-4 border border-gray-200 rounded-lg">
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-gray-900">{barang.nama_barang}</h4>
                              <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-1 rounded">
                                {barang.kode_barang}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600">{formatCurrency(barang.harga_jual)} / {barang.satuan}</p>
                            <p className="text-sm text-green-600">Stok: {barang.stok} {barang.satuan}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            min="1"
                            max={barang.stok}
                            defaultValue="1"
                            className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
                            id={`jumlah-${barang.id}`}
                          />
                          <span className="text-sm text-gray-600">{barang.satuan}</span>
                          <button
                            onClick={() => {
                              const input = document.getElementById(`jumlah-${barang.id}`) as HTMLInputElement;
                              const jumlah = parseInt(input.value) || 1;
                              handleAddBarang(barang, jumlah);
                            }}
                            className="btn-primary text-sm flex-1"
                          >
                            Tambah
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}