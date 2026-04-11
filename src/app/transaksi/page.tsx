'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { transaksiApi, pelangganApi, layananApi, barangApi, mekanikApi } from '@/lib/api';
import {
  PlusIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  PencilIcon,
  EyeIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  XMarkIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Transaksi {
  id: number;
  kodeTransaksi: string;
  pelangganId: number;
  namaPelanggan: string;
  kendaraanId: number;
  nomorPolisi: string;
  merkKendaraan: string;
  tipeKendaraan: string;
  tanggalServis: string;
  kmServis: number;
  keluhan: string;
  subtotalLayanan: number;
  subtotalBarang: number;
  diskon: number;
  diskonPersen: number;
  feePlatform: number;
  pajakPersen: number;
  nilaiPajak: number;
  totalBiaya: number;
  pembulatan: number;
  finalTotalBiaya: number;
  metodeBayar: string;
  nominalDiterima: number;
  kembalian: number;
  statusServis: string;
  statusPembayaran: string;
  keterangan: string;
  layanan: TransaksiLayananItem[];
  barang: TransaksiBarangItem[];
}

interface TransaksiLayananItem {
  id: number;
  layananId: number;
  namaLayanan: string;
  hargaLayanan: number;
  mekanikId: number;
  namaMekanik: string;
  keterangan: string;
}

interface TransaksiBarangItem {
  id: number;
  barangId: number;
  namaBarang: string;
  kodeBarang: string;
  jumlah: number;
  hargaSatuan: number;
  subtotal: number;
  satuan: string;
}

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  email: string;
  alamat: string;
  no_hp: string;
  kendaraan?: Kendaraan[];
}

interface Kendaraan {
  id: number;
  nomor_polisi: string;
  merk: string;
  tipe: string;
  tahun: string;
}

interface LayananData {
  id: number;
  namaLayanan: string;
  hargaLayanan: number;
  statusLayanan: string;
}

interface BarangData {
  id: number;
  namaBarang: string;
  kodeBarang: string;
  hargaJual: number;
  stok: number;
  satuanNama: string;
}

interface MekanikData {
  id: number;
  nama: string;
  spesialisasi: string;
  status: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// Form item types
interface FormLayanan {
  layananId: number;
  namaLayanan: string;
  hargaLayanan: number;
  mekanikId: number;
  namaMekanik: string;
  keterangan: string;
}

interface FormBarang {
  barangId: number;
  namaBarang: string;
  hargaSatuan: number;
  stok: number;
  satuan: string;
  jumlah: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

type PageView = 'list' | 'form';

export default function TransaksiPage() {
  const [view, setView] = useState<PageView>('list');
  const [editingTransaksi, setEditingTransaksi] = useState<Transaksi | null>(null);

  // List state
  const [transaksiList, setTransaksiList] = useState<Transaksi[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [detailTransaksi, setDetailTransaksi] = useState<Transaksi | null>(null);

  // Form master data
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [layananMaster, setLayananMaster] = useState<LayananData[]>([]);
  const [barangMaster, setBarangMaster] = useState<BarangData[]>([]);
  const [mekanikMaster, setMekanikMaster] = useState<MekanikData[]>([]);

  // Form state
  const [selectedPelanggan, setSelectedPelanggan] = useState<Pelanggan | null>(null);
  const [selectedKendaraan, setSelectedKendaraan] = useState<Kendaraan | null>(null);
  const [formLayanan, setFormLayanan] = useState<FormLayanan[]>([]);
  const [formBarang, setFormBarang] = useState<FormBarang[]>([]);
  const [diskon, setDiskon] = useState(0);
  const [diskonPersen, setDiskonPersen] = useState(0);
  const [metodeBayar, setMetodeBayar] = useState('cash');
  const [nominalDiterima, setNominalDiterima] = useState(0);
  const [statusServis, setStatusServis] = useState('draft');
  const [statusPembayaran, setStatusPembayaran] = useState('belum');
  const [keluhan, setKeluhan] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [kmServis, setKmServis] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Review modal after create
  const [reviewTransaksi, setReviewTransaksi] = useState<Transaksi | null>(null);
  const [reviewStatus, setReviewStatus] = useState('proses');
  const [reviewStatusPembayaran, setReviewStatusPembayaran] = useState('belum');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Modal state
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [showLayananModal, setShowLayananModal] = useState(false);
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [layananSearch, setLayananSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  const [pelangganLoading, setPelangganLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── Load List ─────────────────────────────────────────────────────────────

  const loadTransaksi = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
      const res = await transaksiApi.getAll({
        page,
        perPage: 10,
        search: searchTerm,
        status: statusFilter,
        startDate: startDate,
        endDate: endDate
      });
      const resData = (res as any)?.data;
      setTransaksiList(resData?.data ?? []);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? 0,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data transaksi');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, statusFilter, startDate, endDate]);

  useEffect(() => { loadTransaksi(1); }, [loadTransaksi]);

  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(t);
  }, [success]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  // ─── Load Master Data ──────────────────────────────────────────────────────

  const loadMasterData = async () => {
    try {
      const [resLayanan, resBarang, resMekanik] = await Promise.all([
        layananApi.getAll({ perPage: 100, status: '1' }).catch(() => null),
        barangApi.getAll({ perPage: 100, status: '1' }).catch(() => null),
        mekanikApi.getAll({ perPage: 100, status: '1' }).catch(() => null),
      ]);
      if ((resLayanan as any)?.status) setLayananMaster((resLayanan as any).data?.data ?? []);
      if ((resBarang as any)?.status) setBarangMaster((resBarang as any).data?.data ?? []);
      if ((resMekanik as any)?.status) setMekanikMaster((resMekanik as any).data?.data ?? []);
    } catch (err) { console.error('Failed to load master data', err); }
  };

  const loadPelanggan = async (search = '') => {
    try {
      setPelangganLoading(true);
      const res = await pelangganApi.getAll({ search, page: '1', limit: '20' } as any);
      const data = (res as any);
      console.log(data.data.data);
      if (data?.status) {
        const list = data.data?.data ?? data.data.data ?? [];
        setPelangganList(list);
      }
    } catch (err) { console.error('Failed to load pelanggan', err); }
    finally { setPelangganLoading(false); }
  };

  useEffect(() => {
    const t = setTimeout(() => loadPelanggan(pelangganSearch), 500);
    return () => clearTimeout(t);
  }, [pelangganSearch]);

  // ─── Form helpers ──────────────────────────────────────────────────────────

  const resetForm = () => {
    setSelectedPelanggan(null); setSelectedKendaraan(null);
    setFormLayanan([]); setFormBarang([]);
    setDiskon(0); setDiskonPersen(0); setMetodeBayar('cash'); setNominalDiterima(0);
    setStatusServis('draft'); setStatusPembayaran('belum');
    setKeluhan(''); setKeterangan(''); setKmServis('');
    setEditingTransaksi(null); setError('');
  };

  const openCreate = async () => {
    resetForm();
    await loadMasterData();
    setView('form');
  };

  const openEdit = async (item: Transaksi) => {
    resetForm();
    await loadMasterData();
    setEditingTransaksi(item);
    setDiskon(item.diskon);
    setDiskonPersen(item.diskonPersen ?? 0);
    setMetodeBayar(item.metodeBayar);
    setNominalDiterima(item.nominalDiterima);
    setStatusServis(item.statusServis);
    setStatusPembayaran(item.statusPembayaran);
    setKeluhan(item.keluhan || '');
    setKeterangan(item.keterangan || '');
    setKmServis(item.kmServis?.toString() || '');
    // Restore layanan
    setFormLayanan(item.layanan.map(l => ({
      layananId: l.layananId, namaLayanan: l.namaLayanan, hargaLayanan: l.hargaLayanan,
      mekanikId: l.mekanikId, namaMekanik: l.namaMekanik, keterangan: l.keterangan,
    })));
    // Restore barang
    setFormBarang(item.barang.map(b => ({
      barangId: b.barangId, namaBarang: b.namaBarang, hargaSatuan: b.hargaSatuan,
      satuan: b.satuan, stok: 99, jumlah: b.jumlah,
    })));
    setView('form');
  };

  const subtotalLayanan = formLayanan.reduce((s, l) => s + l.hargaLayanan, 0);
  const subtotalBarang = formBarang.reduce((s, b) => s + b.hargaSatuan * b.jumlah, 0);

  // ─── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!editingTransaksi && (!selectedPelanggan || !selectedKendaraan)) {
      setError('Pilih pelanggan dan kendaraan terlebih dahulu'); return;
    }
    if (formLayanan.length === 0 && formBarang.length === 0) {
      setError('Tambahkan minimal satu layanan atau barang'); return;
    }

    setIsSubmitting(true); setError(''); setSuccess('');
    try {
      const payload = {
        pelangganId: editingTransaksi?.pelangganId ?? selectedPelanggan!.id,
        kendaraanId: editingTransaksi?.kendaraanId ?? selectedKendaraan!.id,
        layanan: formLayanan.map(l => ({ layananId: l.layananId, mekanikId: l.mekanikId, keterangan: l.keterangan })),
        barang: formBarang.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
        diskon, diskonPersen, metodeBayar, nominalDiterima,
        statusServis, statusPembayaran, keterangan, kmServis: parseInt(kmServis) || 0, keluhan,
      };

      if (editingTransaksi) {
        const res = await transaksiApi.update({ id: editingTransaksi.id, ...payload });
        const updated = (res as any)?.data as Transaksi || editingTransaksi;
        setReviewTransaksi(updated);
        setReviewStatus(updated.statusServis || 'draft');
        setReviewStatusPembayaran(updated.statusPembayaran || 'belum');
        setView('list');
        resetForm();
        await loadTransaksi(1);
      } else {
        const res = await transaksiApi.create(payload);
        const created = (res as any)?.data as Transaksi;
        setReviewTransaksi(created);
        setReviewStatus(created.statusServis || 'draft');
        setReviewStatusPembayaran(created.statusPembayaran || 'belum');
        setView('list');
        resetForm();
        await loadTransaksi(1);
      }
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Confirm status from review modal ──────────────────────────────────────

  const handleConfirmStatus = async () => {
    if (!reviewTransaksi) return;
    setIsUpdatingStatus(true);
    try {
      const newStatusPembayaran = reviewStatus === 'batal' ? 'batal' : reviewStatusPembayaran;
      await transaksiApi.update({
        id: reviewTransaksi.id,
        pelangganId: reviewTransaksi.pelangganId,
        kendaraanId: reviewTransaksi.kendaraanId,
        layanan: reviewTransaksi.layanan.map(l => ({ layananId: l.layananId, mekanikId: l.mekanikId, keterangan: l.keterangan })),
        barang: reviewTransaksi.barang.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
        diskon: reviewTransaksi.diskon,
        diskonPersen: 0,
        metodeBayar: metodeBayar,
        nominalDiterima: nominalDiterima,
        statusServis: reviewStatus,
        statusPembayaran: newStatusPembayaran,
        keterangan: reviewTransaksi.keterangan,
        kmServis: reviewTransaksi.kmServis,
        keluhan: reviewTransaksi.keluhan,
      });
      setSuccess(`Transaksi berhasil dibuat & status diperbarui ke "${reviewStatus}"`);
      setReviewTransaksi(null);
      await loadTransaksi(1);
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // ─── Delete ────────────────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await transaksiApi.delete(deleteConfirmId);
      setSuccess('Transaksi berhasil dihapus');
      setDeleteConfirmId(null);
      await loadTransaksi(pagination.currentPage);
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus transaksi');
      setDeleteConfirmId(null);
    } finally { setIsDeleting(false); }
  };

  const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  const formatDate = (s: string) => s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

  const statusServisColor: Record<string, string> = {
    proses: 'bg-blue-100 text-blue-700',
    selesai: 'bg-green-100 text-green-700',
    batal: 'bg-red-100 text-red-700',
    draft: 'bg-gray-100 text-gray-600',
  };

  const statusPembayaranColor: Record<string, string> = {
    lunas: 'bg-green-100 text-green-700',
    belum_lunas: 'bg-red-100 text-red-700',
    batal: 'bg-red-100 text-red-700',
  };

  // ─── Render: List View ─────────────────────────────────────────────────────

  if (view === 'list') {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Transaksi Servis</h1>
                <p className="text-gray-600">Daftar semua transaksi servis</p>
              </div>
              <button onClick={openCreate} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" />
                Transaksi Baru
              </button>
            </div>

            {/* {
              error && <div className="acttoast acttoast-top acttoast-end">
                <div className="actalert actalert-info">
                  <span>{error}</span>
                </div>
              </div>
            }
            {
              success && <div className="acttoast acttoast-top acttoast-end">
                <div className="actalert actalert-success">
                  <span>{success}</span>
                </div>
              </div>
            } */}

            {/* Filter */}
            <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="relative md:col-span-2">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type="text" placeholder="Cari kode transaksi atau nama pelanggan..." className="input-field pl-10"
                  value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
              </div>
              <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
                <select className="input-field md:w-1/3" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                  <option value="">Semua Status</option>
                  <option value="proses">Proses</option>
                  <option value="selesai">Selesai</option>
                  <option value="batal">Batal</option>
                </select>
                <DateRangePicker
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(start, end) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Table */}
            <div className="card">
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-600">Memuat data transaksi...</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="table-header">Kode / Tanggal</th>
                          <th className="table-header">Pelanggan / Kendaraan</th>
                          <th className="table-header">Total</th>
                          <th className="table-header">Status Servis</th>
                          <th className="table-header">Status Bayar</th>
                          <th className="table-header">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {transaksiList.length === 0 ? (
                          <tr><td colSpan={5} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada transaksi ditemukan' : 'Belum ada data transaksi'}
                          </td></tr>
                        ) : transaksiList.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <div className="font-mono text-sm font-medium text-gray-900">{item.kodeTransaksi}</div>
                              <div className="text-xs text-gray-500">{formatDate(item.tanggalServis)}</div>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-medium text-gray-900">{item.namaPelanggan}</div>
                              <div className="text-xs text-gray-500">{item.merkKendaraan} {item.tipeKendaraan} · {item.nomorPolisi?.toUpperCase()}</div>
                            </td>
                            <td className="table-cell">
                              <div className="font-semibold text-green-600">{formatCurrency(item.totalBiaya)}</div>
                              <div className="text-xs text-gray-500">{item.metodeBayar}</div>
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusServisColor[item.statusServis] ?? 'bg-gray-100 text-gray-600'}`}>
                                {item.statusServis}
                              </span>
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusPembayaranColor[item.statusPembayaran] ?? 'bg-gray-100 text-gray-600'}`}>
                                {item.statusPembayaran}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                <button onClick={() => setDetailTransaksi(item)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg" title="Detail">
                                  <EyeIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => openEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg" title="Hapus">
                                  <TrashIcon className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {pagination.totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                      <p className="text-sm text-gray-600">Halaman {pagination.currentPage} dari {pagination.totalPages} ({pagination.totalItems} data)</p>
                      <div className="flex space-x-2">
                        <button onClick={() => loadTransaksi(pagination.currentPage - 1)} disabled={!pagination.hasPrevious}
                          className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50">← Prev</button>
                        <button onClick={() => loadTransaksi(pagination.currentPage + 1)} disabled={!pagination.hasNext}
                          className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50">Next →</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Delete Confirm Modal */}
          {deleteConfirmId !== null && (
            <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
              <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
                <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
                <p className="text-gray-600 mb-6">Apakah Anda yakin ingin menghapus transaksi ini?</p>
                <div className="flex justify-end space-x-3">
                  <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>Batal</button>
                  <button onClick={handleDelete} disabled={isDeleting}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
                    {isDeleting ? 'Menghapus...' : 'Hapus'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Review Modal - muncul setelah create dengan draft + belum lunas */}
          {reviewTransaksi && (
            <div className="modal-overlay">
              <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">Transaksi Berhasil Dibuat</h2>
                      <p className="text-sm text-gray-500 font-mono mt-0.5">{reviewTransaksi.kodeTransaksi}</p>
                    </div>
                    <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">Draft</span>
                  </div>
                </div>

                {/* Pelanggan & Kendaraan */}
                <div className="bg-blue-50 rounded-lg p-3 mb-4">
                  <p className="font-semibold text-blue-900">{reviewTransaksi.namaPelanggan}</p>
                  <p className="text-sm text-blue-700">
                    {reviewTransaksi.merkKendaraan} {reviewTransaksi.tipeKendaraan} ·{' '}
                    <span className="font-mono uppercase">{reviewTransaksi.nomorPolisi}</span>
                  </p>
                  {reviewTransaksi.keluhan && (
                    <p className="text-xs text-blue-600 mt-1">Keluhan: {reviewTransaksi.keluhan}</p>
                  )}
                </div>

                {/* Layanan */}
                {reviewTransaksi.layanan.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Layanan</h4>
                    <div className="space-y-1">
                      {reviewTransaksi.layanan.map(l => (
                        <div key={l.id} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                          <div>
                            <span className="font-medium text-gray-900">{l.namaLayanan}</span>
                            <span className="text-gray-500 ml-2 text-xs">· {l.namaMekanik}</span>
                          </div>
                          <span className="font-medium text-gray-700">{formatCurrency(l.hargaLayanan)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Barang */}
                {reviewTransaksi.barang.length > 0 && (
                  <div className="mb-4">
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Barang</h4>
                    <div className="space-y-1">
                      {reviewTransaksi.barang.map(b => (
                        <div key={b.id} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                          <div>
                            <span className="font-medium text-gray-900">{b.namaBarang}</span>
                            <span className="text-gray-500 ml-2 text-xs">× {b.jumlah} {b.satuan}</span>
                          </div>
                          <span className="font-medium text-gray-700">{formatCurrency(b.subtotal)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border border-gray-200 rounded-lg p-3 mb-4 space-y-1.5 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal Layanan</span><span>{formatCurrency(reviewTransaksi.subtotalLayanan)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal Barang</span><span>{formatCurrency(reviewTransaksi.subtotalBarang)}</span>
                  </div>
                  <div className="flex justify-between text-red-600">
                    <span>Diskon ({reviewTransaksi.diskonPersen ?? 0}%)</span><span>- {formatCurrency(reviewTransaksi.diskon)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Fee Platform</span><span>{formatCurrency(reviewTransaksi.feePlatform ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Pajak ({reviewTransaksi.pajakPersen ?? 0}%)</span><span>{formatCurrency((reviewTransaksi as any).nilaiPajak ?? 0)}</span>
                  </div>
                  {(reviewTransaksi.pembulatan ?? 0) !== 0 && (
                    <div className="flex justify-between text-gray-500 text-xs">
                      <span>Pembulatan</span><span>{formatCurrency(reviewTransaksi.pembulatan)}</span>
                    </div>
                  )}
                  <hr />
                  <div className="flex justify-between font-bold text-base">
                    <span>Total Biaya (sebelum bulatkan)</span><span className="text-gray-700">{formatCurrency(reviewTransaksi.totalBiaya)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg">
                    <span>Final Total</span><span className="text-green-600">{formatCurrency(reviewTransaksi.finalTotalBiaya)}</span>
                  </div>

                  <div className="flex justify-between font-bold text-base">
                    <span>Nominal Diterima</span><span className="text-gray-700">{formatCurrency(reviewTransaksi.nominalDiterima)}</span>
                  </div>
                </div>

                {/* Input Nominal Diterima (Dipindah ke modal review) */}
                <div className="border border-blue-200 bg-blue-50 rounded-lg p-4 mb-5 space-y-3">
                  <h4 className="font-semibold text-blue-900 mb-2">Informasi Pembayaran</h4>
                  <div>
                    <label className="block text-sm font-medium text-blue-800 mb-1">Metode Bayar</label>
                    <select className="input-field border-blue-300" value={metodeBayar} onChange={e => setMetodeBayar(e.target.value)}>
                      <option value="cash">Cash</option>
                      <option value="transfer">Transfer</option>
                      <option value="qris">QRIS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-blue-800 mb-1">Nominal Diterima</label>
                    <input type="number" min="0" className="input-field border-blue-300" value={nominalDiterima}
                      onChange={e => setNominalDiterima(parseInt(e.target.value) || 0)} />
                  </div>
                  {nominalDiterima > 0 && (
                    <div className={`p-2 rounded text-sm ${nominalDiterima - reviewTransaksi.finalTotalBiaya >= 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      <span className="font-medium">{nominalDiterima - reviewTransaksi.finalTotalBiaya >= 0 ? 'Kembalian:' : 'Kurang bayar:'} </span>
                      <span className="font-bold ml-1">{formatCurrency(Math.abs(nominalDiterima - reviewTransaksi.finalTotalBiaya))}</span>
                    </div>
                  )}
                </div>

                {/* Pilih Status Servis & Pembayaran */}
                <div className="grid grid-cols-2 gap-4 mb-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Status Servis</label>
                    <select className="input-field" value={reviewStatus} onChange={e => setReviewStatus(e.target.value)}>
                      <option value="draft">Draft</option>
                      <option value="proses">Proses</option>
                      <option value="selesai">Selesai</option>
                      <option value="batal">Batal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Status Pembayaran</label>
                    <select className="input-field" value={reviewStatus === 'batal' ? 'batal' : reviewStatusPembayaran}
                      onChange={e => setReviewStatusPembayaran(e.target.value)} disabled={reviewStatus === 'batal'}>
                      <option value="belum">Belum Lunas</option>
                      <option value="lunas">Lunas</option>
                      <option value="batal">Batal</option>
                    </select>
                  </div>
                </div>
                {reviewStatus === 'batal' && (
                  <div className="mb-5 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                    ⚠️ Memilih <strong>Batal</strong> akan otomatis mengubah status pembayaran menjadi <strong>Batal</strong> juga.
                  </div>
                )}

                {/* Actions */}
                <div className="sticky bottom-0 bg-white pt-3 border-t border-gray-200 flex flex-col sm:flex-row justify-end gap-2">
                  <button onClick={() => setReviewTransaksi(null)} className="btn-secondary w-full sm:w-auto" disabled={isUpdatingStatus}>
                    Tutup (Biarkan Draft)
                  </button>
                  <button onClick={handleConfirmStatus} disabled={isUpdatingStatus}
                    className={`w-full sm:w-auto px-4 py-2 rounded-lg text-white font-medium transition-colors disabled:opacity-50 ${reviewStatus === 'batal' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
                    {isUpdatingStatus ? 'Memperbarui...' : `Konfirmasi → ${reviewStatus.charAt(0).toUpperCase() + reviewStatus.slice(1)}`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Detail View Modal */}
          {detailTransaksi && (
            <div className="modal-overlay" onClick={() => setDetailTransaksi(null)}>
              <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b pb-3 mb-4 sticky top-0 bg-white">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Detail Transaksi</h2>
                    <p className="text-sm font-mono text-gray-500">{detailTransaksi.kodeTransaksi}</p>
                  </div>
                  <button onClick={() => setDetailTransaksi(null)} className="text-gray-400 hover:text-gray-600">×</button>
                </div>

                <div className="bg-blue-50 rounded-lg p-3 mb-4">
                  <p className="font-semibold text-blue-900">{detailTransaksi.namaPelanggan}</p>
                  <p className="text-sm text-blue-700">
                    {detailTransaksi.merkKendaraan} {detailTransaksi.tipeKendaraan} · <span className="font-mono uppercase">{detailTransaksi.nomorPolisi}</span>
                  </p>
                  <p className="text-sm text-blue-800 mt-1">Status: <span className="font-semibold capitalize">{detailTransaksi.statusServis}</span> / <span className="capitalize">{detailTransaksi.statusPembayaran}</span></p>
                  <p className="text-xs text-blue-600 mt-1">Keluhan: {detailTransaksi.keluhan || '-'}</p>
                </div>

                <div className="mb-4">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">Item</h4>
                  <div className="space-y-1">
                    {detailTransaksi.layanan?.map(l => (
                      <div key={'l-' + l.id} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                        <div>
                          <span className="font-medium text-gray-900">{l.namaLayanan}</span>
                          <span className="text-gray-500 ml-2 text-xs">· {l.namaMekanik}</span>
                        </div>
                        <span className="font-medium text-gray-700">{formatCurrency(l.hargaLayanan)}</span>
                      </div>
                    ))}
                    {detailTransaksi.barang?.map(b => (
                      <div key={'b-' + b.id} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                        <div>
                          <span className="font-medium text-gray-900">{b.namaBarang}</span>
                          <span className="text-gray-500 ml-2 text-xs">× {b.jumlah} {b.satuan}</span>
                        </div>
                        <span className="font-medium text-gray-700">{formatCurrency(b.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-gray-200 rounded-lg p-3 space-y-1.5 text-sm mb-4">
                  <div className="flex justify-between text-gray-600"><span>Subtotal Layanan</span><span>{formatCurrency(detailTransaksi.subtotalLayanan)}</span></div>
                  <div className="flex justify-between text-gray-600"><span>Subtotal Barang</span><span>{formatCurrency(detailTransaksi.subtotalBarang)}</span></div>
                  <div className="flex justify-between text-red-600">
                    <span>Diskon ({detailTransaksi.diskonPersen ?? 0}%)</span><span>- {formatCurrency(detailTransaksi.diskon)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600"><span>Fee Platform</span><span>{formatCurrency(detailTransaksi.feePlatform)}</span></div>
                  <div className="flex justify-between text-gray-600"><span>Pajak ({detailTransaksi.pajakPersen}%)</span><span>{formatCurrency((detailTransaksi as any).nilaiPajak)}</span></div>
                  {(detailTransaksi.pembulatan ?? 0) !== 0 && (
                    <div className="flex justify-between text-gray-500 text-xs"><span>Pembulatan</span><span>{formatCurrency(detailTransaksi.pembulatan)}</span></div>
                  )}
                  <hr className="my-1" />
                  <div className="flex justify-between text-gray-600 text-sm"><span>Total Biaya</span><span>{formatCurrency(detailTransaksi.totalBiaya)}</span></div>
                  <div className="flex justify-between font-bold text-base"><span>Final Total</span><span className="text-green-600">{formatCurrency(detailTransaksi.finalTotalBiaya)}</span></div>
                  <div className="flex justify-between text-sm mt-2 text-gray-600"><span>Nominal Diterima</span><span>{formatCurrency(detailTransaksi.nominalDiterima)}</span></div>
                  <div className="flex justify-between text-sm text-gray-600"><span>Kembalian</span><span>{formatCurrency(detailTransaksi.kembalian)}</span></div>
                </div>

                <div className="flex justify-end pt-2">
                  <button onClick={() => setDetailTransaksi(null)} className="btn-secondary">Tutup</button>
                </div>
              </div>
            </div>
          )}

          {/* Floating Toast Notification */}
          {(error || success) && (
            <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
              {error && (
                <div
                  onClick={() => setError('')}
                  className="alert alert-error shadow-2xl border-red-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in hover:scale-[1.02] transition-transform duration-200"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center space-x-3 text-white">
                      <ExclamationCircleIcon className="h-6 w-6 shrink-0" />
                      <span className="text-sm font-semibold pr-2">{error}</span>
                    </div>
                    <XMarkIcon className="h-5 w-5 text-white/80 shrink-0 hover:text-white" />
                  </div>
                </div>
              )}
              {success && (
                <div
                  onClick={() => setSuccess('')}
                  className="alert alert-success shadow-2xl border-green-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in hover:scale-[1.02] transition-transform duration-200"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center space-x-3 text-white">
                      <CheckCircleIcon className="h-6 w-6 shrink-0" />
                      <span className="text-sm font-semibold pr-2">{success}</span>
                    </div>
                    <XMarkIcon className="h-5 w-5 text-white/80 shrink-0 hover:text-white" />
                  </div>
                </div>
              )}
            </div>
          )}
        </Layout>
      </ProtectedRoute>
    );
  }

  // ─── Render: Form View ─────────────────────────────────────────────────────

  const filteredLayanan = layananMaster.filter(l => l.namaLayanan.toLowerCase().includes(layananSearch.toLowerCase()));
  const filteredBarang = barangMaster.filter(b => b.namaBarang.toLowerCase().includes(barangSearch.toLowerCase()));
  const filteredPelanggan = pelangganList; // Backend handles search and pagination

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Form Header */}
          <div className="flex items-center space-x-4">
            <button onClick={() => { setView('list'); resetForm(); }} className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{editingTransaksi ? 'Edit Transaksi' : 'Transaksi Baru'}</h1>
              <p className="text-gray-600">{editingTransaksi ? `Kode: ${editingTransaksi.kodeTransaksi}` : 'Buat transaksi servis baru'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Selections */}
            <div className="lg:col-span-2 space-y-4">

              {/* Pelanggan & Kendaraan */}
              {!editingTransaksi && (
                <div className="card">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-semibold text-gray-900">Pelanggan</h3>
                    <button onClick={() => { loadPelanggan(); setShowPelangganModal(true); }} className="btn-primary text-sm flex items-center">
                      <UserCircleIcon className="h-4 w-4 mr-1" /> Pilih
                    </button>
                  </div>
                  {selectedPelanggan ? (
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-blue-900">{selectedPelanggan.nama_pelanggan}</p>
                          <p className="text-sm text-blue-700">{selectedPelanggan.no_hp}</p>
                          {selectedPelanggan.kendaraan && selectedPelanggan.kendaraan.length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs text-blue-600 mb-1">Pilih kendaraan:</p>
                              <div className="flex flex-wrap gap-2">
                                {selectedPelanggan.kendaraan.map(k => (
                                  <button key={k.id}
                                    onClick={() => setSelectedKendaraan(k)}
                                    className={`text-xs px-2 py-1 rounded border ${selectedKendaraan?.id === k.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-700 border-blue-300'}`}>
                                    {k.nomor_polisi?.toUpperCase()} · {k.merk} {k.tipe}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        <button onClick={() => { setSelectedPelanggan(null); setSelectedKendaraan(null); }} className="text-blue-600">
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-center py-6 text-gray-500 text-sm">Belum ada pelanggan dipilih</p>
                  )}
                </div>
              )}

              {editingTransaksi && (
                <div className="card bg-blue-50">
                  <p className="font-semibold text-blue-900">{editingTransaksi.namaPelanggan}</p>
                  <p className="text-sm text-blue-700">{editingTransaksi.merkKendaraan} {editingTransaksi.tipeKendaraan} · {editingTransaksi.nomorPolisi?.toUpperCase()}</p>
                </div>
              )}

              {/* Layanan */}
              <div className="card">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-semibold text-gray-900">Layanan ({formLayanan.length})</h3>
                  <button onClick={() => setShowLayananModal(true)} className="btn-primary text-sm flex items-center">
                    <PlusIcon className="h-4 w-4 mr-1" /> Tambah
                  </button>
                </div>
                {formLayanan.length === 0 ? (
                  <p className="text-center py-4 text-gray-400 text-sm">Belum ada layanan</p>
                ) : (
                  <div className="space-y-2">
                    {formLayanan.map((l, idx) => (
                      <div key={idx} className="flex justify-between items-start p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium text-sm text-gray-900">{l.namaLayanan}</p>
                          <p className="text-xs text-gray-500">Mekanik: {l.namaMekanik}</p>
                          {l.keterangan && <p className="text-xs text-gray-400">{l.keterangan}</p>}
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-semibold text-green-600">{formatCurrency(l.hargaLayanan)}</span>
                          <button onClick={() => setFormLayanan(prev => prev.filter((_, i) => i !== idx))} className="text-red-500">
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Barang */}
              <div className="card">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-semibold text-gray-900">Barang ({formBarang.length})</h3>
                  <button onClick={() => setShowBarangModal(true)} className="btn-primary text-sm flex items-center">
                    <PlusIcon className="h-4 w-4 mr-1" /> Tambah
                  </button>
                </div>
                {formBarang.length === 0 ? (
                  <p className="text-center py-4 text-gray-400 text-sm">Belum ada barang</p>
                ) : (
                  <div className="space-y-2">
                    {formBarang.map((b, idx) => (
                      <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div className="flex-1">
                          <p className="font-medium text-sm text-gray-900">{b.namaBarang}</p>
                          <p className="text-xs text-gray-500">{formatCurrency(b.hargaSatuan)} × {b.jumlah} {b.satuan}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input type="number" min="1" max={b.stok} value={b.jumlah}
                            onChange={e => {
                              const newJml = parseInt(e.target.value) || 1;
                              if (newJml > b.stok) {
                                setError(`Stok ${b.namaBarang} tidak mencukupi (Tersedia: ${b.stok})`);
                                return;
                              }
                              setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                            }}
                            className="w-16 px-2 py-1 border border-gray-300 rounded text-sm text-center" />
                          <span className="text-sm font-semibold text-green-600 w-24 text-right">{formatCurrency(b.hargaSatuan * b.jumlah)}</span>
                          <button onClick={() => setFormBarang(prev => prev.filter((_, i) => i !== idx))} className="text-red-500">
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Summary & Info */}
            <div className="space-y-4">
              {/* Ringkasan */}
              <div className="card">
                <h3 className="font-semibold text-gray-900 mb-3">Ringkasan Biaya</h3>
                {editingTransaksi ? (
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-gray-600"><span>Subtotal Layanan</span><span>{formatCurrency(editingTransaksi.subtotalLayanan)}</span></div>
                    <div className="flex justify-between text-gray-600"><span>Subtotal Barang</span><span>{formatCurrency(editingTransaksi.subtotalBarang)}</span></div>

                    {/* Diskon - dual input (Bisa diedit) */}
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-2 space-y-2 mt-2 mb-2">
                      <p className="text-xs font-semibold text-orange-700">Diskon (pilih salah satu)</p>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-gray-600 w-24 shrink-0">Persen (%)</label>
                        <div className="flex items-center gap-1 flex-1">
                          <input type="number" min="0" max="100" value={diskonPersen}
                            onChange={e => { setDiskonPersen(parseFloat(e.target.value) || 0); if (e.target.value) setDiskon(0); }}
                            className="w-full px-2 py-1 border border-gray-300 rounded text-sm text-right" placeholder="0" />
                          <span className="text-gray-500 text-xs">%</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-gray-600 w-24 shrink-0">Nominal (Rp)</label>
                        <input type="number" min="0" value={diskon}
                          onChange={e => { setDiskon(parseInt(e.target.value) || 0); if (e.target.value) setDiskonPersen(0); }}
                          className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm text-right" placeholder="0" />
                      </div>
                    </div>
                    <div className="flex justify-between text-gray-600"><span>Fee Platform</span><span>{formatCurrency(editingTransaksi.feePlatform)}</span></div>
                    <div className="flex justify-between text-gray-600"><span>Pajak ({editingTransaksi.pajakPersen}%)</span><span>{formatCurrency((editingTransaksi as any).nilaiPajak)}</span></div>
                    {(editingTransaksi.pembulatan ?? 0) !== 0 && (
                      <div className="flex justify-between text-gray-500 text-xs"><span>Pembulatan</span><span>{formatCurrency(editingTransaksi.pembulatan)}</span></div>
                    )}
                    <hr className="my-2" />
                    <div className="flex justify-between text-gray-600 text-sm mb-1"><span>Total Biaya</span><span>{formatCurrency(editingTransaksi.totalBiaya)}</span></div>
                    <div className="flex justify-between font-bold text-base mb-2"><span>Final Total</span><span className="text-green-600">{formatCurrency(editingTransaksi.finalTotalBiaya)}</span></div>
                    <div className="mt-4 p-2 bg-gray-50 border border-gray-200 rounded text-xs text-gray-500">
                      * Semua angka di atas merupakan nilai akhir (fixed) dari sistem. Perubahan diskon baru akan berlaku setelah disimpan.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-gray-600"><span>Subtotal Layanan</span><span>{formatCurrency(subtotalLayanan)}</span></div>
                    <div className="flex justify-between text-gray-600"><span>Subtotal Barang</span><span>{formatCurrency(subtotalBarang)}</span></div>

                    {/* Diskon - dual input */}
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-2 space-y-2 mt-2">
                      <p className="text-xs font-semibold text-orange-700">Diskon (pilih salah satu)</p>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-gray-600 w-24 shrink-0">Persen (%)</label>
                        <div className="flex items-center gap-1 flex-1">
                          <input type="number" min="0" max="100" value={diskonPersen}
                            onChange={e => { setDiskonPersen(parseFloat(e.target.value) || 0); if (e.target.value) setDiskon(0); }}
                            className="w-full px-2 py-1 border border-gray-300 rounded text-sm text-right" placeholder="0" />
                          <span className="text-gray-500 text-xs">%</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-gray-600 w-24 shrink-0">Nominal (Rp)</label>
                        <input type="number" min="0" value={diskon}
                          onChange={e => { setDiskon(parseInt(e.target.value) || 0); if (e.target.value) setDiskonPersen(0); }}
                          className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm text-right" placeholder="0" />
                      </div>
                    </div>
                    <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700 mt-2">
                      💡 Perhitungan total biaya akhir (pajak dsb) dan pembayaran akan diproses melalui sistem (Review) setelah disimpan.
                    </div>
                  </div>
                )}
              </div>

              {/* Info Servis */}
              <div className="card space-y-3">
                <h3 className="font-semibold text-gray-900">Info Servis</h3>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">KM Servis</label>
                  <input type="number" className="input-field" placeholder="1000" value={kmServis} onChange={e => setKmServis(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Keluhan</label>
                  <textarea className="input-field resize-none" rows={2} placeholder="Keluhan pelanggan..." value={keluhan} onChange={e => setKeluhan(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Keterangan Tambahan</label>
                  <textarea className="input-field resize-none" rows={2} placeholder="Keterangan tambahan..." value={keterangan} onChange={e => setKeterangan(e.target.value)} />
                </div>
              </div>

              <button onClick={handleSubmit} disabled={isSubmitting}
                className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
                {isSubmitting ? 'Menyimpan...' : editingTransaksi ? 'Perbarui Transaksi' : 'Simpan Transaksi'}
              </button>
            </div>
          </div>
        </div>

        {/* Pelanggan Modal */}
        {showPelangganModal && (
          <div className="modal-overlay" onClick={() => setShowPelangganModal(false)}>
            <div className="modal-content max-w-lg" onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 bg-white pb-3 border-b mb-3">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Pilih Pelanggan</h2>
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder="Cari pelanggan..." className="input-field pl-10"
                    value={pelangganSearch} onChange={e => setPelangganSearch(e.target.value)} />
                </div>
              </div>
              {pelangganLoading ? (
                <div className="flex justify-center py-6"><div className="loading-spinner"></div></div>
              ) : (
                <div className="max-h-80 overflow-y-auto space-y-2">
                  {filteredPelanggan.map(p => (
                    <div key={p.id} onClick={() => { setSelectedPelanggan(p); setSelectedKendaraan(null); setShowPelangganModal(false); }}
                      className="p-3 border border-gray-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                      <p className="font-medium text-gray-900">{p.nama_pelanggan}</p>
                      <p className="text-sm text-gray-500">{p.no_hp}</p>
                      <p className="text-sm text-gray-500">{p.email}</p>
                      <p className="text-sm text-gray-500">{p.alamat}</p>
                      {p.kendaraan && <p className="text-xs text-gray-400">{p.kendaraan.length} kendaraan</p>}
                    </div>
                  ))}
                  {filteredPelanggan.length === 0 && <p className="text-center py-6 text-gray-500">Tidak ada pelanggan ditemukan</p>}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Layanan Modal */}
        {showLayananModal && (
          <div className="modal-overlay" onClick={() => setShowLayananModal(false)}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 bg-white pb-3 border-b mb-3">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Pilih Layanan</h2>
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder="Cari layanan..." className="input-field pl-10"
                    value={layananSearch} onChange={e => setLayananSearch(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                {filteredLayanan.map(l => {
                  const alreadyAdded = formLayanan.some(fl => fl.layananId === l.id);
                  return (
                    <div key={l.id} className={`p-3 border rounded-lg ${alreadyAdded ? 'border-green-300 bg-green-50' : 'border-gray-200'}`}>
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-gray-900">{l.namaLayanan}</p>
                          <p className="text-sm font-semibold text-green-600">{formatCurrency(l.hargaLayanan)}</p>
                        </div>
                        {alreadyAdded && <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded">Ditambahkan</span>}
                      </div>
                      {!alreadyAdded && (
                        <div className="mt-2 space-y-2">
                          <select id={`mek-${l.id}`} className="input-field text-sm">
                            <option value="">Pilih Mekanik</option>
                            {mekanikMaster.map(m => <option key={m.id} value={m.id}>{m.nama} {m.spesialisasi ? `(${m.spesialisasi})` : ''}</option>)}
                          </select>
                          <div className="flex space-x-2">
                            <input type="text" placeholder="Keterangan (opsional)" className="input-field text-sm flex-1" id={`ket-${l.id}`} />
                            <button onClick={() => {
                              const mekEl = document.getElementById(`mek-${l.id}`) as HTMLSelectElement;
                              const ketEl = document.getElementById(`ket-${l.id}`) as HTMLInputElement;
                              const mekId = parseInt(mekEl?.value);
                              if (!mekId) { setError('Pilih mekanik terlebih dahulu'); return; }
                              const mek = mekanikMaster.find(m => m.id === mekId);
                              setFormLayanan(prev => [...prev, {
                                layananId: l.id, namaLayanan: l.namaLayanan, hargaLayanan: l.hargaLayanan,
                                mekanikId: mekId, namaMekanik: mek?.nama ?? '', keterangan: ketEl?.value ?? '',
                              }]);
                              setError('');
                            }} className="btn-primary text-sm px-3">Tambah</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredLayanan.length === 0 && <p className="text-center py-6 text-gray-500">Tidak ada layanan ditemukan</p>}
              </div>
            </div>
          </div>
        )}

        {/* Barang Modal */}
        {showBarangModal && (
          <div className="modal-overlay" onClick={() => setShowBarangModal(false)}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="sticky top-0 bg-white pb-3 border-b mb-3">
                <h2 className="text-lg font-bold text-gray-900 mb-2">Pilih Barang</h2>
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder="Cari barang..." className="input-field pl-10"
                    value={barangSearch} onChange={e => setBarangSearch(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                {filteredBarang.map(b => {
                  const existing = formBarang.find(fb => fb.barangId === b.id);
                  return (
                    <div key={b.id} className={`p-3 border rounded-lg ${existing ? 'border-green-300 bg-green-50' : 'border-gray-200'}`}>
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-gray-900">{b.namaBarang}</p>
                          <p className="text-xs text-gray-500">Stok: {b.stok} {b.satuanNama} · {formatCurrency(b.hargaJual)}</p>
                        </div>
                        {existing && <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded">Ditambahkan ({existing.jumlah})</span>}
                      </div>
                      <div className="flex items-center space-x-2 mt-2">
                        <input type="number" min="1" max={b.stok} defaultValue="1" id={`jml-${b.id}`}
                          className="w-20 px-2 py-1 border border-gray-300 rounded text-sm text-center" />
                        <button onClick={() => {
                          const el = document.getElementById(`jml-${b.id}`) as HTMLInputElement;
                          const jumlah = parseInt(el?.value) || 1;
                          if (jumlah > b.stok) { setError(`Stok ${b.namaBarang} tidak mencukupi`); return; }
                          if (existing) {
                            if (existing.jumlah + jumlah > b.stok) {
                              setError(`Total quantitas ${b.namaBarang} melebihi stok yang tersedia (${b.stok})`);
                              return;
                            }
                            setFormBarang(prev => prev.map(x => x.barangId === b.id ? { ...x, jumlah: x.jumlah + jumlah } : x));
                          } else {
                            setFormBarang(prev => [...prev, {
                              barangId: b.id, namaBarang: b.namaBarang,
                              hargaSatuan: b.hargaJual, stok: b.stok, satuan: b.satuanNama, jumlah,
                            }]);
                          }
                          setError('');
                        }} className="btn-primary text-sm px-3">Tambah</button>
                      </div>
                    </div>
                  );
                })}
                {filteredBarang.length === 0 && <p className="text-center py-6 text-gray-500">Tidak ada barang ditemukan</p>}
              </div>
            </div>
          </div>
        )}

        {/* Floating Toast Notification */}
        {(error || success) && (
          <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
            {error && (
              <div
                onClick={() => setError('')}
                className="alert alert-error shadow-2xl border-red-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in hover:scale-[1.02] transition-transform duration-200"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-3 text-white">
                    <ExclamationCircleIcon className="h-6 w-6 shrink-0" />
                    <span className="text-sm font-semibold pr-2">{error}</span>
                  </div>
                  <XMarkIcon className="h-5 w-5 text-white/80 shrink-0 hover:text-white" />
                </div>
              </div>
            )}
            {success && (
              <div
                onClick={() => setSuccess('')}
                className="alert alert-success shadow-2xl border-green-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in hover:scale-[1.02] transition-transform duration-200"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-3 text-white">
                    <CheckCircleIcon className="h-6 w-6 shrink-0" />
                    <span className="text-sm font-semibold pr-2">{success}</span>
                  </div>
                  <XMarkIcon className="h-5 w-5 text-white/80 shrink-0 hover:text-white" />
                </div>
              </div>
            )}
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}