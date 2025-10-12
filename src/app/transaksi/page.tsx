'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { transaksiApi, pelangganApi, layananApi, barangApi, masterDataApi, mekanikApi } from '@/lib/api';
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

interface Layanan {
  id: number;
  nama_layanan: string;
  harga: number;
  estimasi_waktu: string;
}

interface Barang {
  id: number;
  nama_barang: string;
  harga_jual: number;
  stok: number;
  satuan: string;
}

interface TransaksiLayanan {
  id: number;
  nama_layanan: string;
  harga: number;
}

interface TransaksiBarang {
  id: number;
  nama_barang: string;
  harga_jual: number;
  jumlah: number;
  satuan: string;
  subtotal: number;
}

interface Mekanik {
  id: number;
  nama_mekanik: string;
  no_telepon?: string;
  email?: string;
  spesialisasi?: string;
  status_aktif: string;
}

export default function TransaksiPage() {
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [layananList, setLayananList] = useState<Layanan[]>([]);
  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [mekanikList, setMekanikList] = useState<Mekanik[]>([]);
  
  const [selectedPelanggan, setSelectedPelanggan] = useState<Pelanggan | null>(null);
  const [selectedLayanan, setSelectedLayanan] = useState<TransaksiLayanan[]>([]);
  const [selectedBarang, setSelectedBarang] = useState<TransaksiBarang[]>([]);
  const [selectedMekanik, setSelectedMekanik] = useState<Mekanik | null>(null);
  
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [showLayananModal, setShowLayananModal] = useState(false);
  const [showBarangModal, setShowBarangModal] = useState(false);
  
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [layananSearch, setLayananSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  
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
  const [catatanKeluhan, setCatatanKeluhan] = useState('');
  const [statusTransaksi, setStatusTransaksi] = useState('draft');
  const [estimasiSelesai, setEstimasiSelesai] = useState('');
  const [kilometerSaatIni, setKilometerSaatIni] = useState('');
  const [riwayatService, setRiwayatService] = useState([]);
  const [showRiwayat, setShowRiwayat] = useState(false);

  useEffect(() => {
    loadData();
    loadTarifConfig();
  }, []);

  // Debounce search untuk pelanggan
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setPelangganPage(1); // Reset ke halaman pertama saat search berubah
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
      
      // Load layanan data
      const layananResponse = await layananApi.getAll();
      if (layananResponse.status) {
        const layananData = layananResponse.data.map(layanan => ({
          ...layanan,
          harga: parseFloat(layanan.harga) || 0
        }));
        setLayananList(layananData);
      }
      
      // Load barang data
      const barangResponse = await barangApi.getAll();
      if (barangResponse.status) {
        const barangData = barangResponse.data.map(barang => ({
          ...barang,
          harga_jual: parseFloat(barang.harga_jual) || 0
        }));
        setBarangList(barangData);
      }
      
      // Load mekanik data (hanya yang aktif)
      const mekanikResponse = await mekanikApi.getAktif();
      if (mekanikResponse.status) {
        setMekanikList(mekanikResponse.data || []);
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

  const loadRiwayatService = async (pelanggan: Pelanggan) => {
    try {
      const response = await transaksiApi.getRiwayatService({
        no_telepon: pelanggan.no_telepon,
        limit: 5
      });
      if (response.status) {
        setRiwayatService(response.data || []);
      }
    } catch (error) {
      console.error('Error loading riwayat service:', error);
    }
  };

  // Pelanggan sudah difilter dari API, tidak perlu filter lokal lagi
  const filteredPelanggan = pelangganList;

  const filteredLayanan = layananList.filter(l =>
    (l.nama_layanan ?? '').toLowerCase().includes(layananSearch.toLowerCase())
  );

  const filteredBarang = barangList.filter(b =>
    (b.nama_barang ?? '').toLowerCase().includes(barangSearch.toLowerCase()) && (b.stok ?? 0) > 0
  );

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
    // Load riwayat service untuk pelanggan yang dipilih
    loadRiwayatService(pelanggan);
  };

  const handleAddLayanan = (layanan: Layanan) => {
    const exists = selectedLayanan.find(l => l.id === layanan.id);
    if (!exists) {
      setSelectedLayanan(prev => [...prev, {
        id: layanan.id,
        nama_layanan: layanan.nama_layanan,
        harga: parseFloat(layanan.harga.toString()) || 0,
      }]);
    }
    setShowLayananModal(false);
    setLayananSearch('');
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
        harga_jual: parseFloat(barang.harga_jual.toString()) || 0,
        jumlah,
        satuan: barang.satuan,
        subtotal: jumlah * (parseFloat(barang.harga_jual.toString()) || 0),
      }]);
    }
    setShowBarangModal(false);
    setBarangSearch('');
  };

  const handleRemoveLayanan = (id: number) => {
    setSelectedLayanan(prev => prev.filter(l => l.id !== id));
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

  const calculateSubtotal = () => {
    const layananTotal = selectedLayanan.reduce((sum, l) => sum + parseFloat(l.harga.toString()), 0);
    const barangTotal = selectedBarang.reduce((sum, b) => sum + parseFloat(b.subtotal.toString()), 0);
    return layananTotal + barangTotal - parseFloat(diskon.toString());
  };

  const calculateTarifLayanan = () => {
    return parseFloat(tarifLayanan.toString());
  };

  const calculatePajak = () => {
    const subtotalAfterTarif = calculateSubtotal() + calculateTarifLayanan();
    return Math.round((subtotalAfterTarif * parseFloat(pajak.toString())) / 100);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTarifLayanan() + calculatePajak();
  };

  const handleSubmitTransaksi = async () => {
    if (!selectedPelanggan) {
      setError('Pilih pelanggan terlebih dahulu');
      return;
    }
    
    if (selectedLayanan.length === 0 && selectedBarang.length === 0) {
      setError('Pilih minimal satu layanan atau barang');
      return;
    }
    
    if (!selectedMekanik) {
      setError('Pilih mekanik penanggung jawab terlebih dahulu');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      const transaksiData = {
        id_pelanggan: selectedPelanggan.id,
        id_mekanik: selectedMekanik.id,
        layanan: selectedLayanan.map(l => ({ id_layanan: l.id })),
        barang: selectedBarang.map(b => ({ id_barang: b.id, jumlah: b.jumlah })),
        diskon: diskon,
        tarif_layanan: tarifLayanan,
        nilai_tarif_layanan: calculateTarifLayanan(),
        pajak: pajak,
        nilai_pajak: calculatePajak(),
        tanggal_servis: new Date().toISOString().split('T')[0],
        metode_bayar: 'tunai',
        keterangan: '',
        catatan_keluhan: catatanKeluhan,
        status_transaksi: statusTransaksi,
        estimasi_selesai: estimasiSelesai ? new Date(estimasiSelesai).toISOString().slice(0, 19).replace('T', ' ') : null,
        kilometer_saat_ini: kilometerSaatIni ? parseInt(kilometerSaatIni) : null
      };
      
      const response = await transaksiApi.create(transaksiData);
      if (response.status) {
        setSuccess('Transaksi berhasil dibuat');
        
        // Reset form
        setSelectedPelanggan(null);
        setSelectedLayanan([]);
        setSelectedBarang([]);
        setSelectedMekanik(null);
        setDiskon(0);
        setCatatanKeluhan('');
        setStatusTransaksi('draft');
        setEstimasiSelesai('');
        setKilometerSaatIni('');
        setRiwayatService([]);
        setShowRiwayat(false);
        await loadData();
      } else {
        setError(response.message || 'Gagal membuat transaksi');
      }
      
    } catch (error: any) {
      setError(error.message || 'Gagal menyimpan transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrintReceipt = () => {
    // Simulate print receipt
    alert('Fitur cetak bukti bayar akan segera tersedia');
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Transaksi Servis</h1>
            <p className="text-gray-600">Buat transaksi servis baru</p>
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

              {/* Mekanik Selection */}
              <div className="card">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Mekanik Penanggung Jawab</h3>
                </div>
                
                {selectedMekanik ? (
                  <div className="bg-green-50 p-4 rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold text-green-900">{selectedMekanik.nama_mekanik}</h4>
                        {selectedMekanik.no_telepon && (
                          <p className="text-green-700 text-sm">{selectedMekanik.no_telepon}</p>
                        )}
                        {selectedMekanik.spesialisasi && (
                          <p className="text-green-700 text-sm">Spesialisasi: {selectedMekanik.spesialisasi}</p>
                        )}
                      </div>
                      <button
                        onClick={() => setSelectedMekanik(null)}
                        className="text-green-600 hover:text-green-800"
                      >
                        <TrashIcon className="h-4 w-4" /> 
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-center py-4 text-gray-500">
                      Pilih mekanik penanggung jawab
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                      {mekanikList.map((mekanik) => (
                        <button
                          key={mekanik.id}
                          onClick={() => setSelectedMekanik(mekanik)}
                          className="p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-green-300 transition-colors"
                        >
                          <div className="font-medium text-gray-900">{mekanik.nama_mekanik}</div>
                          {mekanik.spesialisasi && (
                            <div className="text-sm text-gray-600">{mekanik.spesialisasi}</div>
                          )}
                        </button>
                      ))}
                    </div>
                    {mekanikList.length === 0 && (
                      <div className="text-center py-4 text-gray-500">
                        Tidak ada mekanik aktif tersedia
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Layanan Selection */}
              <div className="card">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Layanan</h3>
                  <button
                    onClick={() => setShowLayananModal(true)}
                    className="btn-primary flex items-center text-sm"
                  >
                    <PlusIcon className="h-4 w-4 mr-2" />
                    Tambah Layanan
                  </button>
                </div>
                
                {selectedLayanan.length > 0 ? (
                  <div className="space-y-2">
                    {selectedLayanan.map((layanan) => (
                      <div key={layanan.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div>
                          <h4 className="font-medium">{layanan.nama_layanan}</h4>
                          <p className="text-sm text-gray-600">{formatCurrency(layanan.harga)}</p>
                        </div>
                        <button
                          onClick={() => handleRemoveLayanan(layanan.id)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Belum ada layanan dipilih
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
                  <div className="space-y-2">
                    {selectedBarang.map((barang) => (
                      <div key={barang.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <h4 className="font-medium">{barang.nama_barang}</h4>
                          <p className="text-sm text-gray-600">
                            {formatCurrency(barang.harga_jual)} × {barang.jumlah} {barang.satuan}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            min="1"
                            value={barang.jumlah}
                            onChange={(e) => handleUpdateBarangJumlah(barang.id, parseInt(e.target.value) || 0)}
                            className="w-16 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                          <span className="font-semibold text-green-600">
                            {formatCurrency(barang.subtotal)}
                          </span>
                          <button
                            onClick={() => handleRemoveBarang(barang.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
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
            </div>

            {/* Right Column - Summary */}
            <div className="space-y-6">
              {/* Total Summary */}
              <div className="card">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Ringkasan</h3>
                
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Layanan ({selectedLayanan.length})</span>
                    <span className="font-medium">
                      {formatCurrency(selectedLayanan.reduce((sum, l) => sum + l.harga, 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Barang ({selectedBarang.length})</span>
                    <span className="font-medium">
                      {formatCurrency(selectedBarang.reduce((sum, b) => sum + b.subtotal, 0))}
                    </span>
                  </div>
                  
                  {/* Diskon Input */}
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Diskon</span>
                    <input
                      type="number"
                      min="0"
                      value={diskon}
                      onChange={(e) => setDiskon(parseInt(e.target.value) || 0)}
                      className="w-24 px-2 py-1 border border-gray-300 rounded text-sm text-right"
                      placeholder="0"
                    />
                  </div>
                  
                  <hr />
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-medium">{formatCurrency(calculateSubtotal())}</span>
                  </div>
                  
                  {/* Tarif Layanan */}
                  {tarifLayanan > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tarif Layanan</span>
                      <span className="font-medium">{formatCurrency(calculateTarifLayanan())}</span>
                    </div>
                  )}
                  
                  {/* Pajak */}
                  {pajak > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Pajak ({pajak}%)</span>
                      <span className="font-medium">{formatCurrency(calculatePajak())}</span>
                    </div>
                  )}
                  
                  <hr />
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total Bayar</span>
                    <span className="text-green-600">{formatCurrency(calculateTotal())}</span>
                  </div>
                </div>
              </div>

              {/* Form Input Tambahan */}
              <div className="card">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Informasi Tambahan</h3>
                
                <div className="space-y-4">
                  {/* Catatan Keluhan */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Catatan Keluhan Pelanggan
                    </label>
                    <textarea
                      value={catatanKeluhan}
                      onChange={(e) => setCatatanKeluhan(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows={3}
                      placeholder="Contoh: Motor bunyinya kasar, tarikan berat, rem blong..."
                    />
                  </div>

                  {/* Status Transaksi */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status Transaksi
                    </label>
                    <select
                      value={statusTransaksi}
                      onChange={(e) => setStatusTransaksi(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="draft">Draft (Belum dikerjakan)</option>
                      <option value="in_progress">In Progress (Sedang dikerjakan)</option>
                      <option value="waiting_approval">Waiting Approval (Butuh konfirmasi)</option>
                      <option value="done">Done (Selesai, menunggu pembayaran)</option>
                      <option value="paid">Paid (Sudah lunas)</option>
                    </select>
                  </div>

                  {/* Estimasi Selesai */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Estimasi Selesai
                    </label>
                    <input
                      type="datetime-local"
                      value={estimasiSelesai}
                      onChange={(e) => setEstimasiSelesai(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {/* Kilometer Saat Ini */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Kilometer Saat Ini
                    </label>
                    <input
                      type="number"
                      value={kilometerSaatIni}
                      onChange={(e) => setKilometerSaatIni(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Contoh: 12000"
                    />
                  </div>
                </div>
              </div>

              {/* Riwayat Service */}
              {selectedPelanggan && riwayatService.length > 0 && (
                <div className="card">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Riwayat Service</h3>
                    <button
                      onClick={() => setShowRiwayat(!showRiwayat)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      {showRiwayat ? 'Sembunyikan' : 'Tampilkan'}
                    </button>
                  </div>
                  
                  {showRiwayat && (
                    <div className="space-y-3">
                      {riwayatService.slice(0, 3).map((riwayat, index) => (
                        <div key={index} className="p-3 bg-gray-50 rounded-lg">
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-sm font-medium text-gray-900">
                              {new Date(riwayat.tanggal_servis).toLocaleDateString('id-ID')}
                            </span>
                            <span className="text-sm text-gray-600">
                              {riwayat.kilometer_saat_ini ? `${riwayat.kilometer_saat_ini.toLocaleString()} km` : '-'}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700">
                            {riwayat.catatan_keluhan || 'Tidak ada catatan keluhan'}
                          </p>
                          <p className="text-sm text-green-600 font-medium">
                            Total: {formatCurrency(riwayat.total_bayar)}
                          </p>
                        </div>
                      ))}
                      {riwayatService.length > 3 && (
                        <p className="text-sm text-gray-500 text-center">
                          Dan {riwayatService.length - 3} riwayat lainnya...
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-3">
                <button
                  onClick={handleSubmitTransaksi}
                  disabled={isLoading || !selectedPelanggan || (selectedLayanan.length === 0 && selectedBarang.length === 0)}
                  className="w-full btn-primary flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <div className="loading-spinner mr-2"></div>
                  ) : (
                    <CurrencyDollarIcon className="h-5 w-5 mr-2" />
                  )}
                  {isLoading ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
                
                <button
                  onClick={handlePrintReceipt}
                  disabled={calculateTotal() === 0}
                  className="w-full btn-secondary flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <PrinterIcon className="h-5 w-5 mr-2" />
                  Cetak Bukti Bayar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Pelanggan Modal */}
        {showPelangganModal && (
          <div className="modal-overlay" onClick={() => setShowPelangganModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Pilih Pelanggan</h2>
              
              <div className="mb-4">
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Cari pelanggan..."
                    className="input-field pl-10"
                    value={pelangganSearch}
                    onChange={(e) => setPelangganSearch(e.target.value)}
                  />
                </div>
              </div>
              
              {pelangganLoading ? (
                <div className="flex justify-center py-8">
                  <div className="loading-spinner"></div>
                </div>
              ) : (
                <>
                  <div className="max-h-96 overflow-y-auto space-y-2">
                    {filteredPelanggan.map((pelanggan) => (
                      <div
                        key={pelanggan.id}
                        onClick={() => handleSelectPelanggan(pelanggan)}
                        className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
                      >
                        <h4 className="font-medium">{pelanggan.nama_pelanggan}</h4>
                        <p className="text-sm text-gray-600">{pelanggan.no_telepon}</p>
                        <p className="text-sm text-gray-600">{pelanggan.jenis_kendaraan} - {pelanggan.no_polisi}</p>
                      </div>
                    ))}
                    {filteredPelanggan.length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        Tidak ada pelanggan ditemukan
                      </div>
                    )}
                  </div>
                  
                  {/* Pagination Controls */}
                  {pelangganTotal > 20 && (
                    <div className="flex justify-between items-center mt-4 pt-4 border-t">
                      <div className="text-sm text-gray-600">
                        Menampilkan {((pelangganPage - 1) * 20) + 1} - {Math.min(pelangganPage * 20, pelangganTotal)} dari {pelangganTotal} pelanggan
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setPelangganPage(prev => Math.max(1, prev - 1))}
                          disabled={pelangganPage === 1}
                          className="px-3 py-1 text-sm border border-gray-300 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        >
                          Sebelumnya
                        </button>
                        <span className="px-3 py-1 text-sm">
                          {pelangganPage} / {Math.ceil(pelangganTotal / 20)}
                        </span>
                        <button
                          onClick={() => setPelangganPage(prev => prev + 1)}
                          disabled={pelangganPage >= Math.ceil(pelangganTotal / 20)}
                          className="px-3 py-1 text-sm border border-gray-300 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        >
                          Selanjutnya
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Layanan Modal */}
        {showLayananModal && (
          <div className="modal-overlay" onClick={() => setShowLayananModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Pilih Layanan</h2>
              
              <div className="mb-4">
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Cari layanan..."
                    className="input-field pl-10"
                    value={layananSearch}
                    onChange={(e) => setLayananSearch(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="max-h-96 overflow-y-auto space-y-2">
                {filteredLayanan.map((layanan) => (
                  <div
                    key={layanan.id}
                    onClick={() => handleAddLayanan(layanan)}
                    className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium">{layanan.nama_layanan}</h4>
                        <p className="text-sm text-gray-600">{layanan.estimasi_waktu}</p>
                      </div>
                      <span className="font-semibold text-green-600">{formatCurrency(layanan.harga)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Barang Modal */}
        {showBarangModal && (
          <div className="modal-overlay" onClick={() => setShowBarangModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Pilih Barang</h2>
              
              <div className="mb-4">
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Cari barang..."
                    className="input-field pl-10"
                    value={barangSearch}
                    onChange={(e) => setBarangSearch(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="max-h-96 overflow-y-auto space-y-2">
                {filteredBarang.map((barang) => (
                  <div key={barang.id} className="p-3 border border-gray-200 rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-medium">{barang.nama_barang}</h4>
                        <p className="text-sm text-gray-600">Stok: {barang.stok} {barang.satuan}</p>
                      </div>
                      <span className="font-semibold text-green-600">{formatCurrency(barang.harga_jual)}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        min="1"
                        max={barang.stok}
                        defaultValue="1"
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                        id={`jumlah-${barang.id}`}
                      />
                      <button
                        onClick={() => {
                          const input = document.getElementById(`jumlah-${barang.id}`) as HTMLInputElement;
                          const jumlah = parseInt(input.value) || 1;
                          handleAddBarang(barang, jumlah);
                        }}
                        className="btn-primary text-sm"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}