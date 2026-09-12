'use client';

import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { barangApi, masterDataApi, kategoriBarangApi, supplierApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import Modal from '@/components/ui/Modal';
import SupplierSearchSelect from '@/components/SupplierSearchSelect';
import KategoriSearchSelect from '@/components/KategoriSearchSelect';
import Pagination from '@/components/ui/Pagination';
import FormField from '@/components/ui/FormField';
import PrintLabelModal from '@/components/barang/PrintLabelModal';
import StokCabangModal from '@/components/barang/StokCabangModal';
import ImportBarangModal from '@/components/barang/ImportBarangModal';
import type { PaginationInfo } from '@/types/api';
import type { Barang, Satuan, Kategori, SupplierRef as Supplier } from '@/types/barang';
import {
  PlusIcon,
  PencilIcon,
  MagnifyingGlassIcon,
  CubeIcon,
  PrinterIcon,
} from '@/components/Icons';

// ─── Halaman Master Barang ──────────────────────────────────────────────────
// Menampilkan SEMUA master barang per-perusahaan (lintas cabang), tidak disaring
// oleh status stok cabang. Dari sini barang yang non-aktif di cabang tetap bisa
// dilihat, diedit (field master), dan diaktifkan kembali per cabang lewat modal
// "Stok per Cabang". Berbeda dari /barang yang merupakan view operasional cabang.

export default function MasterBarangPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('BARANG_CREATE');
  const canUpdate = hasPermission('BARANG_UPDATE');

  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [satuanList, setSatuanList] = useState<Satuan[]>([]);
  const [kategoriList, setKategoriList] = useState<Kategori[]>([]);
  const [supplierList, setSupplierList] = useState<Supplier[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'AKTIF' | 'NON_AKTIF'>('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingBarang, setEditingBarang] = useState<Barang | null>(null);
  const [formData, setFormData] = useState({
    namaBarang: '',
    kategoriId: '',
    satuanId: '',
    hargaBeli: '',
    hargaJual: '',
    supplierId: '',
    deskripsi: '',
    status: 'AKTIF',
    isReminder: false,
    intervalKm: '',
    intervalBulan: '',
    barcodes: [] as string[],
  });
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeWarning, setBarcodeWarning] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [printItems, setPrintItems] = useState<Barang[]>([]);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [stokCabangItem, setStokCabangItem] = useState<Barang | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadBarang = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await barangApi.getAllMaster({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
      });
      const resData = res.data;
      const items: Barang[] = resData?.data ?? [];
      setBarangList(items);
      setSelectedIds(new Set());
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading master barang:', err);
      showError(err.message || 'Gagal memuat master barang');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  // Load Master Data once
  useEffect(() => {
    const loadMasterData = async () => {
      try {
        const [resSatuan, resKategori, resSupplier] = await Promise.all([
          masterDataApi.getSatuan().catch(() => null),
          kategoriBarangApi.getAll({ perPage: 100 }).catch(() => null),
          supplierApi.getAll({ perPage: 100 }).catch(() => null),
        ]);

        if (resSatuan?.status) {
          setSatuanList(resSatuan.data || []);
        }
        if (resKategori?.status) {
          setKategoriList(resKategori.data?.data || []);
        }
        if (resSupplier?.status) {
          setSupplierList(resSupplier.data?.data || []);
        }
      } catch (err) {
        console.error('Data master load failed', err);
      }
    };
    loadMasterData();
  }, []);

  useEffect(() => {
    loadBarang(1);
  }, [loadBarang]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(inputSearch);
    }, 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // ─── Helper ─────────────────────────────────────────────────────────────────

  const decodeKategori = (id: number | null, nama: string | null) => {
    if (nama) return nama;
    if (id) {
      const match = kategoriList.find(k => k.id === id);
      return match ? match.nama : 'Kategori Tidak Diketahui';
    }
    return '-';
  };

  const decodeSupplier = (id: number | null, nama: string | null) => {
    if (nama) return nama;
    if (id) {
      const match = supplierList.find(s => s.id === id);
      return match ? match.namaSupplier : 'Supplier Tidak Diketahui';
    }
    return '-';
  };

  // ─── Export Excel ───────────────────────────────────────────────────────────

  const handleExportExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const all: Barang[] = [];
      let page = 1;
      let hasNext = true;
      while (hasNext) {
        const res = await barangApi.getAllMaster({
          page, perPage: 500, search: searchTerm, status: statusFilter,
        });
        const resData = res.data;
        const items: Barang[] = resData?.data ?? [];
        all.push(...items);
        hasNext = resData?.hasNext ?? false;
        page += 1;
      }

      const rows = all.map(item => ({
        'Kode Barang': item.kodeBarang,
        'Nama Barang': item.namaBarangMaster ?? item.namaBarang,
        Kategori: decodeKategori(item.kategoriId, item.kategoriNama),
        'Harga Beli Master': item.hargaBeliMaster ?? item.hargaBeli,
        'Harga Jual Master': item.hargaJualMaster ?? item.hargaJual,
        Supplier: decodeSupplier(item.supplierId, item.supplierNama),
        'Status Master': item.status === 'AKTIF' ? 'Aktif' : 'Non-aktif',
        'Status Cabang': item.statusCabang === 'AKTIF' ? 'Aktif' : item.statusCabang === 'NON_AKTIF' ? 'Non-aktif' : 'Belum ada di cabang',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Master Barang');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      saveAs(blob, 'master-barang.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal mengekspor data');
    } finally {
      setIsExporting(false);
    }
  }, [searchTerm, statusFilter]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({
      namaBarang: '',
      kategoriId: '',
      satuanId: satuanList[0]?.id?.toString() || '',
      hargaBeli: '',
      hargaJual: '',
      supplierId: '',
      deskripsi: '',
      status: 'AKTIF',
      isReminder: false,
      intervalKm: '',
      intervalBulan: '',
      barcodes: [],
    });
    setBarcodeInput('');
    setBarcodeWarning(null);
    setEditingBarang(null);
    setShowModal(false);
    setFormErrors({});
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setFormErrors(prev => (prev[name] ? { ...prev, [name]: '' } : prev));
  };

  // Deteksi apakah barcode sudah dipakai master lain di tenant (lintas cabang).
  const checkBarcode = async (code: string) => {
    if (!code || editingBarang) return;
    try {
      const res = await barangApi.lookupBarcode(code);
      const data = (res as any)?.data;
      if (data?.exists) {
        setBarcodeWarning(
          `Barcode "${code}" sudah dipakai kode ${data.kodeBarang} (${data.namaBarangMaster}).`,
        );
      }
    } catch {
      // abaikan; deteksi bersifat bantuan saja
    }
  };

  const addBarcode = () => {
    const code = barcodeInput.trim();
    if (!code) return;
    if (formData.barcodes.includes(code)) {
      setBarcodeInput('');
      return;
    }
    setFormData(prev => ({ ...prev, barcodes: [...prev.barcodes, code] }));
    setBarcodeInput('');
    checkBarcode(code);
  };

  const removeBarcode = (code: string) => {
    setFormData(prev => ({ ...prev, barcodes: prev.barcodes.filter(b => b !== code) }));
  };

  const handleBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addBarcode();
    }
  };

  const handleEdit = (item: Barang) => {
    setEditingBarang(item);
    setFormData({
      namaBarang: item.namaBarangMaster ?? item.namaBarang ?? '',
      kategoriId: item.kategoriId?.toString() || '',
      satuanId: item.satuanId?.toString() || '',
      hargaBeli: (item.hargaBeliMaster ?? item.hargaBeli ?? 0).toString(),
      hargaJual: (item.hargaJualMaster ?? item.hargaJual ?? 0).toString(),
      supplierId: item.supplierId?.toString() || '',
      deskripsi: item.deskripsi || '',
      status: item.status === 'NON_AKTIF' ? 'NON_AKTIF' : 'AKTIF',
      isReminder: item.isReminder ?? false,
      intervalKm: item.intervalKm != null ? item.intervalKm.toString() : '',
      intervalBulan: item.intervalBulan != null ? item.intervalBulan.toString() : '',
      barcodes: item.barcodes ?? [],
    });
    setBarcodeInput('');
    setBarcodeWarning(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!formData.namaBarang.trim()) errors.namaBarang = 'Nama barang wajib diisi';
    if (!formData.kategoriId) errors.kategoriId = 'Kategori wajib dipilih';
    if (!formData.satuanId) errors.satuanId = 'Satuan wajib dipilih';
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsSubmitting(true);

    // Sertakan barcode yang masih tertulis di input tapi belum ditambahkan sebagai chip
    const pendingBarcode = barcodeInput.trim();
    const barcodes = pendingBarcode && !formData.barcodes.includes(pendingBarcode)
      ? [...formData.barcodes, pendingBarcode]
      : formData.barcodes;

    try {
      if (editingBarang) {
        const payload: any = {
          id: editingBarang.id,
          namaBarang: formData.namaBarang.trim(),
          satuanId: parseInt(formData.satuanId),
          hargaBeli: parseInt(formData.hargaBeli) || 0,
          hargaJual: parseInt(formData.hargaJual) || 0,
          deskripsi: formData.deskripsi.trim(),
          status: formData.status,
          isReminder: formData.isReminder,
          intervalKm: formData.isReminder && formData.intervalKm ? parseInt(formData.intervalKm) : null,
          intervalBulan: formData.isReminder && formData.intervalBulan ? parseInt(formData.intervalBulan) : null,
          barcodes,
        };
        if (formData.kategoriId) payload.kategoriId = parseInt(formData.kategoriId);
        if (formData.supplierId) payload.supplierId = parseInt(formData.supplierId);
        await barangApi.updateMaster(payload);
        showSuccess('Master barang berhasil diperbarui');
      } else {
        // Barang baru: master dibuat + otomatis aktif di cabang aktif (stok awal 0).
        const payload: any = {
          namaBarang: formData.namaBarang.trim(),
          satuanId: parseInt(formData.satuanId),
          stok: 0,
          stokMinimum: 0,
          hargaBeli: parseInt(formData.hargaBeli) || 0,
          hargaJual: parseInt(formData.hargaJual) || 0,
          deskripsi: formData.deskripsi.trim(),
          status: formData.status,
          isReminder: formData.isReminder,
          intervalKm: formData.isReminder && formData.intervalKm ? parseInt(formData.intervalKm) : null,
          intervalBulan: formData.isReminder && formData.intervalBulan ? parseInt(formData.intervalBulan) : null,
          barcodes,
        };
        if (formData.kategoriId) payload.kategoriId = parseInt(formData.kategoriId);
        if (formData.supplierId) payload.supplierId = parseInt(formData.supplierId);
        await barangApi.create(payload);
        showSuccess('Master barang berhasil ditambahkan');
      }
      resetForm();
      await loadBarang(editingBarang ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Print Label ──────────────────────────────────────────────────────────────

  const openPrintModal = (items: Barang[]) => {
    setPrintItems(items);
    setShowPrintModal(true);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allOnPageSelected = barangList.length > 0 && barangList.every(b => selectedIds.has(b.id));

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        barangList.forEach(b => next.delete(b.id));
      } else {
        barangList.forEach(b => next.add(b.id));
      }
      return next;
    });
  };

  const handleBulkPrint = () => {
    const items = barangList.filter(b => selectedIds.has(b.id));
    if (items.length === 0) return;
    openPrintModal(items);
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Master Barang</h1>
              <p className="text-gray-600">
                Katalog master barang perusahaan (lintas cabang). Stok &amp; harga khusus cabang lewat tombol
                <span className="font-medium"> Stok per Cabang</span>.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedIds.size > 0 && (
                <button
                  onClick={handleBulkPrint}
                  className="btn-secondary flex items-center"
                >
                  <PrinterIcon className="h-5 w-5 mr-2" />
                  Cetak Label ({selectedIds.size})
                </button>
              )}
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting || isLoading}
                className="btn-secondary flex items-center"
              >
                {isExporting ? 'Mengekspor...' : 'Export Excel'}
              </button>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="btn-secondary flex items-center"
                >
                  Import Excel
                </button>
              )}
              {canCreate && (
                <button
                  onClick={() => {
                    resetForm();
                    setShowModal(true);
                  }}
                  className="btn-primary flex items-center"
                >
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Tambah Barang
                </button>
              )}
            </div>
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari barang, kode, atau barcode..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <div>
              <select
                className="input-field"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as '' | 'AKTIF' | 'NON_AKTIF')}
              >
                <option value="">Semua Status Master</option>
                <option value="AKTIF">Aktif</option>
                <option value="NON_AKTIF">Non-aktif</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat master barang...</p>
              </div>
            ) : (
              <>
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header w-10">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-gray-300"
                            checked={allOnPageSelected}
                            onChange={toggleSelectAll}
                            aria-label="Pilih semua barang di halaman ini"
                          />
                        </th>
                        <th className="table-header">Barang</th>
                        <th className="table-header">Kategori</th>
                        <th className="table-header">Harga Master (J/B)</th>
                        <th className="table-header">Supplier</th>
                        <th className="table-header">Status Master</th>
                        <th className="table-header">Cabang Ini</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {barangList.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada barang yang ditemukan' : 'Belum ada data barang'}
                          </td>
                        </tr>
                      ) : (
                        barangList.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-gray-300"
                                checked={selectedIds.has(item.id)}
                                onChange={() => toggleSelect(item.id)}
                                aria-label={`Pilih ${item.namaBarangMaster ?? item.namaBarang}`}
                              />
                            </td>
                            <td className="table-cell">
                              <div className="flex items-center">
                                <CubeIcon className="h-8 w-8 text-gray-400 mr-3" />
                                <div>
                                  <div className="text-sm font-medium text-gray-900">
                                    {item.namaBarangMaster ?? item.namaBarang}
                                  </div>
                                  <div className="text-xs text-gray-500 font-mono">
                                    {item.kodeBarang}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="table-cell">
                              <span className="inline-flex px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-lg">
                                {decodeKategori(item.kategoriId, item.kategoriNama)}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-semibold text-green-600">
                                J: {formatCurrency(item.hargaJualMaster ?? item.hargaJual)}
                              </div>
                              <div className="text-xs text-gray-500">
                                B: {formatCurrency(item.hargaBeliMaster ?? item.hargaBeli)}
                              </div>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm truncate max-w-[150px]">
                                {decodeSupplier(item.supplierId, item.supplierNama)}
                              </div>
                            </td>
                            <td className="table-cell">
                              <span
                                className={`px-2 py-1 rounded-full text-xs font-medium ${item.status === 'AKTIF'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                                  }`}
                              >
                                {item.status === 'AKTIF' ? 'Aktif' : 'Non-aktif'}
                              </span>
                            </td>
                            <td className="table-cell">
                              {item.statusCabang === 'AKTIF' ? (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                                  Aktif
                                </span>
                              ) : item.statusCabang === 'NON_AKTIF' ? (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                                  Non-aktif
                                </span>
                              ) : (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-500">
                                  Belum ada di cabang
                                </span>
                              )}
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => openPrintModal([item])}
                                  className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                  title="Cetak Label"
                                >
                                  <PrinterIcon className="h-4 w-4" />
                                </button>
                                {canUpdate && (
                                  <button
                                    onClick={() => setStokCabangItem(item)}
                                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                    title="Stok per Cabang"
                                  >
                                    <CubeIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canUpdate && (
                                  <button
                                    onClick={() => handleEdit(item)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit Master"
                                  >
                                    <PencilIcon className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile View */}
                <div className="lg:hidden space-y-4">
                  {barangList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada barang yang ditemukan' : 'Belum ada data barang'}
                    </div>
                  ) : (
                    barangList.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-3 gap-2">
                          <div className="flex items-center min-w-0 flex-1">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-gray-300 mr-3 shrink-0"
                              checked={selectedIds.has(item.id)}
                              onChange={() => toggleSelect(item.id)}
                              aria-label={`Pilih ${item.namaBarangMaster ?? item.namaBarang}`}
                            />
                            <CubeIcon className="h-10 w-10 text-gray-400 mr-3 shrink-0" />
                            <div className="min-w-0">
                              <h4 className="text-sm font-medium text-gray-900 truncate">
                                {item.namaBarangMaster ?? item.namaBarang}
                              </h4>
                              <p className="text-xs font-mono text-gray-500 truncate">
                                {item.kodeBarang}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-sm mt-3 pt-3 border-t border-gray-50">
                          <div>
                            <p className="text-gray-500 text-xs">Jual Master (Rp)</p>
                            <p className="font-semibold text-green-600">{formatCurrency(item.hargaJualMaster ?? item.hargaJual)}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 text-xs">Beli Master (Rp)</p>
                            <p className="font-medium text-gray-700">{formatCurrency(item.hargaBeliMaster ?? item.hargaBeli)}</p>
                          </div>
                          <div className="col-span-2">
                            <p className="text-gray-500 text-xs">Kategori & Supplier</p>
                            <p className="text-gray-700">
                              {decodeKategori(item.kategoriId, item.kategoriNama)} / {decodeSupplier(item.supplierId, item.supplierNama)}
                            </p>
                          </div>
                        </div>

                        <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-50">
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${item.statusCabang === 'AKTIF'
                              ? 'bg-emerald-100 text-emerald-700'
                              : item.statusCabang === 'NON_AKTIF'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-gray-100 text-gray-500'
                              }`}
                          >
                            {item.statusCabang === 'AKTIF'
                              ? 'Aktif di cabang ini'
                              : item.statusCabang === 'NON_AKTIF'
                                ? 'Non-aktif di cabang ini'
                                : 'Belum ada di cabang ini'}
                          </span>
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${item.status === 'AKTIF'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-600'
                              }`}
                          >
                            Master: {item.status === 'AKTIF' ? 'Aktif' : 'Non-aktif'}
                          </span>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                          <button
                            onClick={() => openPrintModal([item])}
                            className="text-gray-600 hover:bg-gray-100 focus:bg-gray-100 rounded-lg p-2 transition-colors"
                            title="Cetak Label"
                          >
                            <PrinterIcon className="h-4 w-4" />
                          </button>
                          {canUpdate && (
                            <button
                              onClick={() => setStokCabangItem(item)}
                              className="text-emerald-600 hover:bg-emerald-50 focus:bg-emerald-50 rounded-lg p-2 transition-colors"
                              title="Stok per Cabang"
                            >
                              <CubeIcon className="h-4 w-4" />
                            </button>
                          )}
                          {canUpdate && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="text-blue-600 hover:bg-blue-50 focus:bg-blue-50 rounded-lg p-2 transition-colors"
                              title="Edit Master"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <Pagination
                  currentPage={pagination.currentPage}
                  totalPages={pagination.totalPages}
                  hasNext={pagination.hasNext}
                  hasPrevious={pagination.hasPrevious}
                  onPageChange={loadBarang}
                />
              </>
            )}
          </div>
        </div>

        {/* ── Modal Tambah / Edit Master ── */}
        <Modal
          open={showModal}
          onClose={resetForm}
          title={editingBarang ? 'Edit Master Barang' : 'Tambah Barang'}
          contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <div className="px-1">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                Perubahan di sini berlaku untuk <span className="font-semibold">master (semua cabang)</span>.
                Stok &amp; harga khusus cabang diatur lewat <span className="font-semibold">Stok per Cabang</span>.
              </div>
              <FormField label="Nama Barang" htmlFor="namaBarang" required error={formErrors.namaBarang}>
                <input
                  type="text"
                  id="namaBarang"
                  name="namaBarang"
                  required
                  className="input-field"
                  placeholder="Contoh: Oli Mesin SAE 10W-40"
                  value={formData.namaBarang}
                  onChange={handleChange}
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Kategori" htmlFor="kategoriId" required error={formErrors.kategoriId}>
                  <KategoriSearchSelect
                    value={formData.kategoriId}
                    onChange={(id) => {
                      setFormData(prev => ({ ...prev, kategoriId: id }));
                      setFormErrors(prev => (prev.kategoriId ? { ...prev, kategoriId: '' } : prev));
                    }}
                    selectedLabel={editingBarang?.kategoriNama ?? undefined}
                  />
                </FormField>

                <FormField label="Satuan" htmlFor="satuanId" required error={formErrors.satuanId}>
                  <select
                    id="satuanId"
                    name="satuanId"
                    required
                    className="input-field"
                    value={formData.satuanId}
                    onChange={handleChange}
                  >
                    <option value="">Pilih Satuan</option>
                    {satuanList.map((s) => (
                      <option key={s.id} value={s.id}>{s.namaSatuan} ({s.kodeSatuan})</option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Harga Beli Master (Rp)" htmlFor="hargaBeli" required error={formErrors.hargaBeli}>
                  <input
                    type="number"
                    id="hargaBeli"
                    name="hargaBeli"
                    required
                    min="0"
                    className="input-field"
                    placeholder="35000"
                    value={formData.hargaBeli}
                    onChange={handleChange}
                  />
                </FormField>
                <FormField label="Harga Jual Master (Rp)" htmlFor="hargaJual" required error={formErrors.hargaJual}>
                  <input
                    type="number"
                    id="hargaJual"
                    name="hargaJual"
                    required
                    min="0"
                    className="input-field"
                    placeholder="45000"
                    value={formData.hargaJual}
                    onChange={handleChange}
                  />
                </FormField>
              </div>

              <FormField label="Supplier" hint="(Opsional)">
                <SupplierSearchSelect
                  value={formData.supplierId}
                  onChange={(id) => setFormData(prev => ({ ...prev, supplierId: id }))}
                  selectedLabel={editingBarang?.supplierNama ?? undefined}
                />
              </FormField>

              <FormField
                label="Barcode Pabrik"
                htmlFor="barcodeInput"
                hint="(Opsional, bisa lebih dari satu)"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    id="barcodeInput"
                    className="input-field"
                    placeholder="Scan atau ketik barcode, tekan Enter"
                    value={barcodeInput}
                    onChange={e => setBarcodeInput(e.target.value)}
                    onKeyDown={handleBarcodeKeyDown}
                  />
                  <button type="button" onClick={addBarcode} className="btn-secondary whitespace-nowrap">
                    Tambah
                  </button>
                </div>
                {barcodeWarning && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {barcodeWarning}
                  </div>
                )}
                {formData.barcodes.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.barcodes.map((code, idx) => (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-mono bg-gray-100 text-gray-700 rounded-lg"
                      >
                        {idx === 0 && (
                          <span className="text-[9px] font-sans font-bold text-blue-600 uppercase">Utama</span>
                        )}
                        {code}
                        <button
                          type="button"
                          onClick={() => removeBarcode(code)}
                          className="text-gray-400 hover:text-red-600"
                          aria-label={`Hapus barcode ${code}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </FormField>

              <FormField label="Deskripsi" htmlFor="deskripsi">
                <textarea
                  id="deskripsi"
                  name="deskripsi"
                  rows={2}
                  className="input-field resize-none"
                  placeholder="Penjelasan detail mengenai barang ini..."
                  value={formData.deskripsi}
                  onChange={handleChange}
                />
              </FormField>

              <FormField label="Status Master" htmlFor="status">
                <select
                  id="status"
                  name="status"
                  className="input-field"
                  value={formData.status}
                  onChange={handleChange}
                >
                  <option value="AKTIF">Aktif</option>
                  <option value="NON_AKTIF">Non-aktif</option>
                </select>
              </FormField>

              <div className="rounded-xl border border-gray-200 p-4 space-y-4">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    name="isReminder"
                    className="h-4 w-4 rounded border-gray-300"
                    checked={formData.isReminder}
                    onChange={(e) => setFormData(prev => ({ ...prev, isReminder: e.target.checked }))}
                  />
                  <span className="text-sm font-medium text-gray-700">Aktifkan Reminder Servis</span>
                </label>

                {formData.isReminder && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Interval KM" htmlFor="intervalKm" hint="(Opsional)">
                      <input
                        type="number"
                        id="intervalKm"
                        name="intervalKm"
                        min={0}
                        className="input-field"
                        placeholder="Contoh: 5000"
                        value={formData.intervalKm}
                        onChange={handleChange}
                      />
                    </FormField>
                    <FormField label="Interval Bulan" htmlFor="intervalBulan" hint="(Opsional)">
                      <input
                        type="number"
                        id="intervalBulan"
                        name="intervalBulan"
                        min={0}
                        className="input-field"
                        placeholder="Contoh: 36"
                        value={formData.intervalBulan}
                        onChange={handleChange}
                      />
                    </FormField>
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                  <button type="button" onClick={resetForm} className="btn-secondary w-full sm:w-auto" disabled={isSubmitting}>
                    Batal
                  </button>
                  <button type="submit" className="btn-primary w-full sm:w-auto" disabled={isSubmitting}>
                    {isSubmitting ? 'Menyimpan...' : editingBarang ? 'Perbarui' : 'Simpan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </Modal>

        {/* ── Modal Cetak Label (QR / Barcode) ── */}
        <PrintLabelModal
          open={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          items={printItems}
        />

        {/* ── Modal Import Barang dari Excel ── */}
        <ImportBarangModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          satuanList={satuanList}
          onImported={() => loadBarang(1)}
        />

        {/* ── Modal Kelola Stok per Cabang ── */}
        <StokCabangModal
          open={stokCabangItem !== null}
          onClose={() => setStokCabangItem(null)}
          barang={stokCabangItem}
        />
      </Layout>
    </ProtectedRoute>
  );
}
