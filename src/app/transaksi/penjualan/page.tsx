'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { penjualanApi, pelangganApi, barangApi } from '@/lib/api';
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

interface Penjualan {
  id: number;
  noFaktur: string;
  pelangganId: number;
  pelangganNama: string;
  tanggalPenjualan: string;
  totalPenjualan: number;
  pembulatan: number | null;
  finalTotal: number | null;
  feePlatform: number;
  pajakPersen: number;
  nilaiPajak: number;
  diskonPersen: number;
  diskon: number;
  metodeBayar: string;
  nominalDiterima: number;
  kembalian: number;
  statusPembayaran: string;
  keterangan: string;
  createdAt: string;
  updatedAt: string;
  details: PenjualanDetail[];
}

interface PenjualanDetail {
  id: number;
  barangId: number;
  kodeBarang: string;
  namaBarangSnapshot: string;
  jumlah: number;
  totalHarga: number;
  hargaBarangSnapshot: number;
}

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  no_hp: string;
}

interface BarangData {
  id: number;
  namaBarang: string;
  kodeBarang: string;
  hargaJual: number;
  stok: number;
  satuanNama: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

interface FormBarang {
  barangId: number;
  namaBarang: string;
  hargaJual: number;
  stok: number;
  satuan: string;
  jumlah: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

type PageView = 'list' | 'form';

export default function JualPage() {
  const [view, setView] = useState<PageView>('list');
  const [editingPenjualan, setEditingPenjualan] = useState<Penjualan | null>(null);

  // List state
  const [penjualanList, setPenjualanList] = useState<Penjualan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [detailPenjualan, setDetailPenjualan] = useState<Penjualan | null>(null);

  // Form master data
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [barangMaster, setBarangMaster] = useState<BarangData[]>([]);

  // Form state
  const [selectedPelanggan, setSelectedPelanggan] = useState<Pelanggan | null>(null);
  const [formBarang, setFormBarang] = useState<FormBarang[]>([]);
  const [diskon, setDiskon] = useState(0);
  const [diskonPersen, setDiskonPersen] = useState(0);
  const [metodeBayar, setMetodeBayar] = useState('cash');
  const [nominalDiterima, setNominalDiterima] = useState(0);
  const [statusPembayaran, setStatusPembayaran] = useState('draft');
  const [keterangan, setKeterangan] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Review modal after create
  const [reviewPenjualan, setReviewPenjualan] = useState<Penjualan | null>(null);
  const [reviewStatusPembayaran, setReviewStatusPembayaran] = useState('draft');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Modal state
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  const [pelangganLoading, setPelangganLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const subtotalBarang = formBarang.reduce((acc, b) => acc + (b.hargaJual * b.jumlah), 0);

  // Derived calculations for summary
  const nilaiDiskon = diskonPersen > 0 ? (subtotalBarang * diskonPersen / 100) : diskon;
  const totalSebelumPajak = subtotalBarang - nilaiDiskon;
  // Based on Penjualan API, we assume fixed 11% tax and 3000 fee for "Ringkasan Sementara" if needed
  // But we'll stay close to the pembelian style where we show input for now.

  // ─── Load List ─────────────────────────────────────────────────────────────

  const loadPenjualan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
      const res = await penjualanApi.getAll({ page, perPage: 10, search: searchTerm, status: statusFilter });
      const resData = (res as any)?.data;
      setPenjualanList(resData?.data ?? []);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? 0,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data penjualan');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, statusFilter]);

  useEffect(() => { loadPenjualan(1); }, [loadPenjualan]);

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
      const resBarang = await barangApi.getAll({ perPage: 100, status: '1' }).catch(() => null);
      if ((resBarang as any)?.status) setBarangMaster((resBarang as any).data?.data ?? []);
    } catch (err) { console.error('Failed to load master data', err); }
  };

  const loadPelanggan = async (search = '') => {
    try {
      setPelangganLoading(true);
      const res = await pelangganApi.getAll({ search, page: '1', limit: '20' } as any);
      const data = (res as any);
      if (data?.status) {
        const list = data.data?.data ?? [];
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
    setSelectedPelanggan(null);
    setFormBarang([]);
    setDiskon(0); setDiskonPersen(0); setMetodeBayar('cash'); setNominalDiterima(0);
    setStatusPembayaran('draft');
    setKeterangan('');
    setEditingPenjualan(null); setError('');
  };

  const openCreate = async () => {
    resetForm();
    await loadMasterData();
    setView('form');
  };

  const openEdit = async (item: Penjualan) => {
    resetForm();
    await loadMasterData();
    setEditingPenjualan(item);
    setDiskon(item.diskon);
    setDiskonPersen(item.diskonPersen ?? 0);
    setMetodeBayar(item.metodeBayar);
    setNominalDiterima(item.nominalDiterima);
    setStatusPembayaran(item.statusPembayaran);
    setKeterangan(item.keterangan || '');
    setFormBarang(item.details.map(b => ({
      barangId: b.barangId, namaBarang: b.namaBarangSnapshot, hargaJual: b.hargaBarangSnapshot,
      satuan: 'pcs', stok: 999, jumlah: b.jumlah,
    })));
    setView('form');
  };

  // ─── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!editingPenjualan && !selectedPelanggan) {
      setError('Pilih pelanggan terlebih dahulu'); return;
    }
    if (formBarang.length === 0) {
      setError('Tambahkan minimal satu barang'); return;
    }

    setIsSubmitting(true); setError(''); setSuccess('');
    try {
      const payload = {
        pelangganId: editingPenjualan?.pelangganId ?? selectedPelanggan!.id,
        diskon, diskonPersen, metodeBayar, nominalDiterima,
        statusPembayaran, keterangan,
        details: formBarang.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
      };

      if (editingPenjualan) {
        const res = await penjualanApi.update({ id: editingPenjualan.id, ...payload });
        const updated = (res as any)?.data as Penjualan || editingPenjualan;
        setReviewPenjualan(updated);
        setReviewStatusPembayaran(updated.statusPembayaran || 'belum');
        setView('list');
        resetForm();
        await loadPenjualan(1);
      } else {
        const res = await penjualanApi.create(payload);
        const created = (res as any)?.data as Penjualan;
        setReviewPenjualan(created);
        setReviewStatusPembayaran(created.statusPembayaran || 'belum');
        setView('list');
        resetForm();
        await loadPenjualan(1);
      }
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!reviewPenjualan) return;
    setIsUpdatingStatus(true);
    try {
      await penjualanApi.update({
        id: reviewPenjualan.id,
        pelangganId: reviewPenjualan.pelangganId,
        details: reviewPenjualan.details.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
        diskon: reviewPenjualan.diskon,
        diskonPersen: reviewPenjualan.diskonPersen,
        metodeBayar: metodeBayar,
        nominalDiterima: nominalDiterima,
        statusPembayaran: reviewStatusPembayaran,
        keterangan: reviewPenjualan.keterangan,
      });
      setSuccess(`Penjualan berhasil diperbarui`);
      setReviewPenjualan(null);
      await loadPenjualan(1);
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      const res = await penjualanApi.delete(deleteConfirmId);
      if (res.status) {
        setSuccess('Penjualan berhasil dihapus');
        setDeleteConfirmId(null);
        await loadPenjualan(pagination.currentPage);
      } else {
        setError(res.message || 'Gagal menghapus penjualan');
        setDeleteConfirmId(null);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus penjualan');
      setDeleteConfirmId(null);
    } finally { setIsDeleting(false); }
  };

  const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  const formatDate = (s: string) => s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

  const statusPembayaranColor: Record<string, string> = {
    lunas: 'bg-green-100 text-green-700',
    belum_lunas: 'bg-red-100 text-red-700',
    batal: 'bg-red-100 text-red-700',
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  if (view === 'list') {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Transaksi Penjualan</h1>
                <p className="text-gray-600">Kelola dan pantau transaksi penjualan barang</p>
              </div>
              <button onClick={openCreate} className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all">
                <PlusIcon className="h-5 w-5 mr-2" />
                Transaksi Baru
              </button>
            </div>

            {/* Filter */}
            <div className="card grid grid-cols-1 md:grid-cols-3 gap-3 shadow-sm border border-gray-100">
              <div className="relative md:col-span-2">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type="text" placeholder="Cari nomor faktur atau pelanggan..." className="input-field pl-10 bg-gray-50/50 border-gray-200 focus:bg-white"
                  value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
              </div>
              <select className="input-field bg-gray-50/50 border-gray-200 focus:bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="">Semua Status</option>
                <option value="lunas">Lunas</option>
                <option value="belum_lunas">Belum Lunas</option>
                <option value="batal">Batal</option>
              </select>
            </div>

            <div className="card shadow-sm border border-gray-100">
              {isLoading ? (
                <div className="text-center py-12">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-500 text-sm font-medium">Memuat data penjualan...</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="table-header">No Faktur / Tanggal</th>
                          <th className="table-header">Pelanggan</th>
                          <th className="table-header">Total</th>
                          <th className="table-header">Status Bayar</th>
                          <th className="table-header">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {penjualanList.length === 0 ? (
                          <tr><td colSpan={5} className="table-cell text-center py-12 text-gray-500">
                            <div className="flex flex-col items-center">
                              <MagnifyingGlassIcon className="h-10 w-10 text-gray-300 mb-2" />
                              <p className="font-medium text-gray-500">{searchTerm ? 'Tidak ada penjualan ditemukan' : 'Belum ada data penjualan'}</p>
                            </div>
                          </td></tr>
                        ) : penjualanList.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                            <td className="table-cell">
                              <div className="font-mono text-sm font-bold text-gray-900 group-hover:text-blue-600 uppercase">{item.noFaktur}</div>
                              <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(item.tanggalPenjualan)}</div>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-bold text-gray-800">{item.pelangganNama}</div>
                            </td>
                            <td className="table-cell">
                              <div className="font-bold text-green-600">{formatCurrency(item.finalTotal || item.totalPenjualan)}</div>
                              <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{item.metodeBayar}</div>
                            </td>
                            <td className="table-cell">
                              <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusPembayaranColor[item.statusPembayaran] ?? 'bg-gray-100 text-gray-600'}`}>
                                {item.statusPembayaran.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-1.5">
                                <button onClick={() => setDetailPenjualan(item)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Detail">
                                  <EyeIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => openEdit(item)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Edit">
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Hapus">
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
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Halaman {pagination.currentPage} / {pagination.totalPages}</p>
                      <div className="flex space-x-2">
                        <button onClick={() => loadPenjualan(pagination.currentPage - 1)} disabled={!pagination.hasPrevious}
                          className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">← Prev</button>
                        <button onClick={() => loadPenjualan(pagination.currentPage + 1)} disabled={!pagination.hasNext}
                          className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">Next →</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modals within List View */}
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

            {/* Review Modal within List View */}
            {reviewPenjualan && (
              <div className="modal-overlay animate-fade-in" onClick={() => setReviewPenjualan(null)}>
                <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
                  <div className="p-6 bg-gradient-to-br from-blue-600 to-indigo-700 text-white sticky top-0 z-20">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold">Review Penjualan</h2>
                        <p className="text-blue-100 text-xs font-mono mt-1">{reviewPenjualan.noFaktur}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/20 bg-white/10`}>
                        {reviewPenjualan.statusPembayaran.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="p-6 space-y-6">
                    <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 flex items-center gap-3">
                      <div className="bg-white p-2 rounded-lg shadow-sm">
                        <UserCircleIcon className="h-5 w-5 text-blue-600" />
                      </div>
                      <p className="font-bold text-blue-900 uppercase tracking-tight">{reviewPenjualan.pelangganNama}</p>
                    </div>

                    {reviewPenjualan.details.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Item Barang</h4>
                        <div className="space-y-2">
                          {reviewPenjualan.details.map(b => (
                            <div key={b.id} className="flex justify-between items-center text-sm p-3 bg-gray-50 border border-gray-100 rounded-xl">
                              <div>
                                <p className="font-bold text-gray-900 uppercase">{b.namaBarangSnapshot}</p>
                                <p className="text-xs text-gray-500 mt-0.5 font-medium">Qty: {b.jumlah}</p>
                              </div>
                              <span className="font-bold text-gray-700">{formatCurrency(b.totalHarga)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/30 space-y-2 text-sm">
                      <div className="flex justify-between text-gray-500 font-medium italic">
                        <span>Subtotal Barang</span><span>{formatCurrency(reviewPenjualan.totalPenjualan)}</span>
                      </div>
                      <div className="flex justify-between text-red-500 font-bold">
                        <span>Diskon ({reviewPenjualan.diskonPersen ?? 0}%)</span><span>- {formatCurrency(reviewPenjualan.diskon)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 font-medium">
                        <span>Pajak ({reviewPenjualan.pajakPersen ?? 0}%)</span><span>{formatCurrency(reviewPenjualan.nilaiPajak)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 font-medium">
                        <span>Fee Platform</span><span>{formatCurrency(reviewPenjualan.feePlatform)}</span>
                      </div>
                      {(reviewPenjualan.pembulatan ?? 0) !== 0 && (
                        <div className="flex justify-between text-gray-400 text-xs italic">
                          <span>Pembulatan</span><span>{formatCurrency(reviewPenjualan.pembulatan || 0)}</span>
                        </div>
                      )}
                      <div className="pt-3 mt-1 border-t border-dashed border-gray-200 flex justify-between items-center">
                        <span className="font-bold text-gray-900 uppercase tracking-wider">Total Penjualan</span>
                        <span className="text-2xl font-black text-green-600">{formatCurrency(reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)}</span>
                      </div>
                    </div>

                    <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 space-y-4">
                      <h4 className="font-bold text-indigo-900 text-xs uppercase tracking-widest flex items-center gap-2">
                        <CheckCircleIcon className="h-4 w-4 text-indigo-600" /> Konfirmasi Pembayaran
                      </h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold text-indigo-700 uppercase tracking-widest mb-1.5">Metode Bayar</label>
                          <select className="input-field py-2.5 text-sm border-indigo-200 bg-white" value={metodeBayar} onChange={e => setMetodeBayar(e.target.value)}>
                            <option value="cash">💵 Cash</option>
                            <option value="transfer">🏦 Transfer</option>
                            <option value="qris">📱 QRIS</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-indigo-700 uppercase tracking-widest mb-1.5">Nominal Diterima</label>
                          <input type="number" min="0" className="input-field py-2.5 text-sm border-indigo-200 bg-white font-bold text-right" value={nominalDiterima}
                            onChange={e => setNominalDiterima(parseInt(e.target.value) || 0)} />
                        </div>
                      </div>

                      {nominalDiterima > 0 && (
                        <div className={`p-4 rounded-xl border flex items-center justify-between ${(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)) >= 0 ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                          <span className="text-xs font-bold uppercase tracking-widest">{(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)) >= 0 ? 'Kembalian' : 'Sisa Tagihan'}</span>
                          <span className="text-lg font-black">{formatCurrency(Math.abs(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)))}</span>
                        </div>
                      )}

                      <div>
                        <label className="block text-[10px] font-bold text-indigo-700 uppercase tracking-widest mb-1.5">Update Status</label>
                        <select className="input-field py-2.5 border-indigo-200 bg-white sm:max-w-xs" value={reviewStatusPembayaran} onChange={e => setReviewStatusPembayaran(e.target.value)}>
                          <option value="lunas">✅ Lunas</option>
                          <option value="belum_lunas">⏳ Belum Lunas</option>
                          <option value="batal">❌ Batal</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-gray-50 border-t border-gray-100 sticky bottom-0 z-20 flex justify-end gap-3 rounded-b-2xl">
                    <button onClick={() => setReviewPenjualan(null)} className="btn-secondary px-6" disabled={isUpdatingStatus}>Nanti Saja</button>
                    <button onClick={handleConfirmStatus} disabled={isUpdatingStatus} className="btn-primary px-8 bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-100 transform active:scale-95 transition-all">
                      {isUpdatingStatus ? 'Menyimpan...' : 'Simpan & Selesai'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {detailPenjualan && (
              <div className="modal-overlay animate-fade-in" onClick={() => setDetailPenjualan(null)}>
                <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
                  <div className="p-6 bg-gradient-to-br from-slate-700 to-slate-900 text-white sticky top-0 z-20">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold">Detail Transaksi</h2>
                        <p className="text-slate-300 text-xs font-mono mt-1 uppercase tracking-widest">{detailPenjualan.noFaktur}</p>
                      </div>
                      <button onClick={() => setDetailPenjualan(null)} className="text-slate-400 hover:text-white transition-colors bg-white/10 p-2 rounded-lg">
                        <XMarkIcon className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-6 space-y-6">
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-slate-100 rounded-full -mr-10 -mt-10 opacity-50"></div>
                      <div className="relative z-10">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Pelanggan</p>
                        <p className="text-xl font-black text-slate-800 uppercase leading-none">{detailPenjualan.pelangganNama}</p>
                      </div>
                      <div className="relative z-10 sm:text-right">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Status Pembayaran</p>
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm bg-white border ${statusPembayaranColor[detailPenjualan.statusPembayaran]}`}>
                          {detailPenjualan.statusPembayaran.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <div className="w-8 h-[1px] bg-gray-200"></div> Daftar Barang
                      </h4>
                      <div className="space-y-2">
                        {detailPenjualan.details.map(b => (
                          <div key={'b-' + b.id} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                            <div>
                              <p className="font-bold text-gray-900 uppercase">{b.namaBarangSnapshot}</p>
                              <div className="flex gap-2 mt-1">
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">Qty: {b.jumlah}</span>
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">@ {formatCurrency(b.hargaBarangSnapshot)}</span>
                              </div>
                            </div>
                            <span className="font-bold text-gray-700">{formatCurrency(b.totalHarga)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="border border-gray-200 rounded-2xl p-5 space-y-2 text-sm bg-gray-50/50">
                        <div className="flex justify-between text-gray-500 font-medium pb-2 border-b border-gray-100 mb-2">
                          <span>Subtotal Barang</span><span className="font-bold text-gray-700">{formatCurrency(detailPenjualan.totalPenjualan)}</span>
                        </div>
                        <div className="flex justify-between text-red-500 font-bold text-xs uppercase tracking-wide">
                          <span>Diskon ({detailPenjualan.diskonPersen ?? 0}%)</span><span>- {formatCurrency(detailPenjualan.diskon)}</span>
                        </div>
                        <div className="flex justify-between text-gray-500 font-medium text-xs">
                          <span>Pajak ({detailPenjualan.pajakPersen}%)</span><span>{formatCurrency(detailPenjualan.nilaiPajak)}</span>
                        </div>
                        <div className="flex justify-between text-gray-500 font-medium text-xs">
                          <span>Fee Platform</span><span>{formatCurrency(detailPenjualan.feePlatform)}</span>
                        </div>
                        {(detailPenjualan.pembulatan ?? 0) !== 0 && (
                          <div className="flex justify-between text-gray-400 text-[10px] italic">
                            <span>Pembulatan</span><span>{formatCurrency(detailPenjualan.pembulatan || 0)}</span>
                          </div>
                        )}
                        <div className="pt-4 mt-2 border-t border-gray-200 flex justify-between items-center">
                          <span className="font-black text-gray-900 uppercase tracking-wider text-xs">Grand Total</span>
                          <span className="text-xl font-black text-green-600 leading-none">{formatCurrency(detailPenjualan.finalTotal || detailPenjualan.totalPenjualan)}</span>
                        </div>
                      </div>

                      <div className="border border-slate-200 bg-slate-50/50 rounded-2xl p-5 space-y-3 flex flex-col justify-center">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Metode Bayar</span>
                          <span className="font-black text-slate-700 uppercase">{detailPenjualan.metodeBayar}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs mt-2">
                          <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Nominal Masuk</span>
                          <span className="font-black text-slate-700">{formatCurrency(detailPenjualan.nominalDiterima)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-slate-200">
                          <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Kembalian</span>
                          <span className="font-black text-green-600">{formatCurrency(detailPenjualan.kembalian)}</span>
                        </div>
                      </div>
                    </div>

                    {detailPenjualan.keterangan && (
                      <div className="p-4 bg-yellow-50/50 border border-yellow-100 rounded-xl">
                        <p className="text-[10px] font-bold text-yellow-700 uppercase tracking-widest mb-1">Catatan</p>
                        <p className="text-sm text-yellow-900 italic font-medium">"{detailPenjualan.keterangan}"</p>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                    <button onClick={() => setDetailPenjualan(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Floating Toast Notification */}
          {(error || success) && (
            <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
              {error && (
                <div onClick={() => setError('')} className="alert alert-error shadow-2xl border-red-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in hover:scale-[1.02] transition-transform duration-200">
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
                <div onClick={() => setSuccess('')} className="alert alert-success shadow-2xl border-green-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in hover:scale-[1.02] transition-transform duration-200">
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

  const filteredBarang = barangMaster.filter(b => b.namaBarang.toLowerCase().includes(barangSearch.toLowerCase()));
  const filteredPelanggan = pelangganList;

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex items-center space-x-4">
            <button onClick={() => { setView('list'); resetForm(); }} className="p-2 text-gray-400 hover:text-gray-700 hover:bg-white rounded-lg transition-all shadow-sm border border-gray-100">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{editingPenjualan ? 'Edit Penjualan' : 'Penjualan Baru'}</h1>
              <p className="text-gray-600">{editingPenjualan ? `No Faktur: ${editingPenjualan.noFaktur}` : 'Buat transaksi penjualan baru untuk barang'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {!editingPenjualan && (
                <div className="card shadow-sm border border-gray-100">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-gray-900 uppercase text-xs tracking-widest">Pilih Pelanggan</h3>
                    <button onClick={() => { loadPelanggan(); setShowPelangganModal(true); }} className="btn-primary text-xs flex items-center shadow-md">
                      <UserCircleIcon className="h-4 w-4 mr-1.5" /> Pilih Pelanggan
                    </button>
                  </div>
                  {selectedPelanggan ? (
                    <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 relative group transition-all hover:bg-blue-100/50">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          <div className="bg-white p-2.5 rounded-lg shadow-sm">
                            <UserCircleIcon className="h-6 w-6 text-blue-600" />
                          </div>
                          <div>
                            <p className="font-bold text-blue-900 text-lg uppercase">{selectedPelanggan.nama_pelanggan}</p>
                            <p className="text-sm text-blue-700 font-bold bg-blue-200/50 px-2 py-0.5 rounded-lg mt-1 inline-block">{selectedPelanggan.no_hp}</p>
                          </div>
                        </div>
                        <button onClick={() => setSelectedPelanggan(null)} className="p-1.5 text-blue-400 hover:text-red-500 hover:bg-white rounded-lg transition-colors shadow-sm">
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                      <div className="bg-gray-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
                        <UserCircleIcon className="h-6 w-6 text-gray-400" />
                      </div>
                      <p className="text-gray-500 text-sm font-medium">Klik pilih untuk mencari data pelanggan</p>
                    </div>
                  )}
                </div>
              )}

              {editingPenjualan && (
                <div className="card bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="bg-white p-2.5 rounded-lg shadow-sm border border-blue-100/50">
                      <UserCircleIcon className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-[10px] text-blue-600 font-bold uppercase tracking-widest leading-none mb-1.5">Pelanggan</p>
                      <p className="font-bold text-blue-900 text-xl uppercase leading-none">{editingPenjualan.pelangganNama}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Barang */}
              <div className="card shadow-sm border border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-gray-900 uppercase text-xs tracking-widest">Daftar Barang</h3>
                    <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-[10px] font-bold">
                      {formBarang.length} Item
                    </span>
                  </div>
                  <button onClick={() => setShowBarangModal(true)}
                    className="btn-primary text-xs flex items-center bg-indigo-600 hover:bg-indigo-700 shadow-md transform active:scale-95 transition-all">
                    <PlusIcon className="h-4 w-4 mr-1.5" /> Tambah Barang
                  </button>
                </div>

                {formBarang.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50/50 rounded-xl border-2 border-dashed border-gray-100">
                    <p className="text-gray-400 text-sm font-medium">Belum ada barang yang ditambahkan</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {formBarang.map((b, idx) => (
                      <div key={idx} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md transition-all">
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-gray-900 uppercase truncate">{b.namaBarang}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                              @ {formatCurrency(b.hargaJual)}
                            </span>
                            {b.satuan && (
                              <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded italic">
                                {b.satuan}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-200 shadow-inner">
                            <button onClick={() => {
                              const newJml = Math.max(1, b.jumlah - 1);
                              setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                            }} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-indigo-600 transition-colors font-bold text-lg">-</button>
                            <input type="number" min="1" max={b.stok} value={b.jumlah}
                              onChange={e => {
                                const newJml = Math.max(1, parseInt(e.target.value) || 1);
                                if (newJml > b.stok) { setError(`Stok ${b.namaBarang} tidak mencukupi (Max: ${b.stok})`); return; }
                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                              }}
                              className="w-12 bg-transparent text-center font-bold text-gray-900 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-sm" />
                            <button onClick={() => {
                              const newJml = b.jumlah + 1;
                              if (newJml > b.stok) { setError(`Stok ${b.namaBarang} tidak mencukupi (Max: ${b.stok})`); return; }
                              setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                            }} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-indigo-600 transition-colors font-bold text-lg">+</button>
                          </div>
                          <div className="w-28 text-right hidden sm:block">
                            <span className="text-sm font-bold text-indigo-600">{formatCurrency(b.hargaJual * b.jumlah)}</span>
                          </div>
                          <button onClick={() => setFormBarang(prev => prev.filter((_, i) => i !== idx))}
                            className="p-2 text-gray-300 hover:text-red-500 transition-colors">
                            <TrashIcon className="h-5 w-5" />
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
              <div className="card shadow-lg border-2 border-indigo-50">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <span className="bg-indigo-100 p-1.5 rounded-lg">
                    <svg className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                  </span>
                  Ringkasan Biaya
                </h3>

                <div className="space-y-4 text-sm">
                  <div className="flex justify-between items-center text-gray-600 font-medium pb-2 border-b border-gray-50">
                    <span>Total Barang</span>
                    <span className="text-gray-900 font-bold">{formatCurrency(subtotalBarang)}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Diskon (%)</label>
                      <input type="number" min="0" max="100" value={diskonPersen}
                        onChange={e => {
                          const val = parseFloat(e.target.value) || 0;
                          if (val > 100) {
                            setDiskonPersen(100);
                            setError('Diskon persen maksimal 100%');
                          } else {
                            setDiskonPersen(val < 0 ? 0 : val);
                            if (error === 'Diskon persen maksimal 100%') setError('');
                          }
                          setDiskon(0);
                        }}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-right font-bold text-gray-900 focus:ring-2 focus:ring-indigo-500 transition-all" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Diskon (Rp)</label>
                      <input type="number" min="0" value={diskon}
                        onChange={e => { setDiskon(parseInt(e.target.value) || 0); setDiskonPersen(0); }}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-right font-bold text-gray-900 focus:ring-2 focus:ring-indigo-500 transition-all" />
                    </div>
                  </div>

                  <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-[11px] leading-relaxed text-blue-700 font-medium">
                    <div className="flex gap-2">
                      <svg className="h-4 w-4 shrink-0 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>
                        Fee platform, pajak, dan pembulatan dihitung otomatis saat review atau setelah disimpan.
                      </span>
                    </div>
                  </div>

                  {editingPenjualan && (
                    <div className="bg-white border-2 border-indigo-50 rounded-xl p-4 space-y-2 mt-2 shadow-sm animate-fade-in relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
                      <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Snapshot Terakhir</span>
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase bg-green-100 text-green-700">
                          {editingPenjualan.statusPembayaran}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-gray-500">Pajak ({editingPenjualan.pajakPersen}%)</span>
                          <span className="text-gray-900">{formatCurrency(editingPenjualan.nilaiPajak)}</span>
                        </div>
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-gray-500">Fee Platform</span>
                          <span className="text-gray-900">{formatCurrency(editingPenjualan.feePlatform)}</span>
                        </div>
                        <div className="pt-2 border-t border-dashed border-gray-100 flex justify-between items-center">
                          <span className="text-xs font-bold text-indigo-600 uppercase">Grand Total</span>
                          <span className="text-sm font-bold text-indigo-600">{formatCurrency(editingPenjualan.finalTotal || editingPenjualan.totalPenjualan)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Catatan Card */}
              <div className="card shadow-sm border border-gray-100 space-y-3">
                <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm uppercase tracking-widest">
                  <span className="bg-emerald-100 p-1.5 rounded-lg">
                    <svg className="h-4 w-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </span>
                  Catatan Transaksi
                </h3>
                <textarea className="input-field resize-none bg-gray-50 border-gray-200 focus:bg-white text-sm rounded-xl" rows={3} placeholder="Tambahkan keterangan jika ada..." value={keterangan} onChange={e => setKeterangan(e.target.value)} />
              </div>

              <button onClick={handleSubmit} disabled={isSubmitting}
                className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-100 hover:bg-blue-700 transform active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                {isSubmitting ? (
                  <>
                    <div className="loading-spinner h-5 w-5 border-white border-b-transparent"></div>
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <CheckCircleIcon className="h-5 w-5" />
                    <span>{editingPenjualan ? 'Simpan Perubahan' : 'Lanjut ke Pembayaran'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Modals within Form View */}
        {/* Pelanggan Selection Modal */}
        {showPelangganModal && (
          <div className="modal-overlay animate-fade-in" onClick={() => setShowPelangganModal(false)}>
            <div className="modal-content max-w-lg p-0 rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-6 bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
                <h2 className="text-xl font-bold mb-1 uppercase tracking-tight">Cari Pelanggan</h2>
                <p className="text-white/80 text-[10px] font-bold uppercase tracking-wider">Database pelanggan terdaftar</p>
                <div className="relative mt-4">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder="Masukkan nama pelanggan..." className="w-full pl-10 pr-4 py-3 bg-white text-gray-900 border-none rounded-xl text-sm focus:ring-2 focus:ring-white/50 shadow-inner" value={pelangganSearch} onChange={e => setPelangganSearch(e.target.value)} />
                </div>
              </div>
              <div className="p-4 max-h-[400px] overflow-y-auto bg-gray-50/50">
                {pelangganLoading ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="loading-spinner h-8 w-8 text-indigo-500 mb-2"></div>
                    <p className="text-gray-500 text-xs font-bold uppercase tracking-widest">Mencari...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {filteredPelanggan.map(p => (
                      <div key={p.id} onClick={() => { setSelectedPelanggan(p); setShowPelangganModal(false); }} className="group p-4 bg-white border border-gray-100 rounded-xl hover:border-indigo-200 hover:shadow-md transition-all cursor-pointer">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors uppercase leading-none">{p.nama_pelanggan}</p>
                            <p className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-lg mt-2 font-bold inline-block">{p.no_hp}</p>
                          </div>
                          <div className="bg-indigo-50 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                            <PlusIcon className="h-4 w-4 text-indigo-500" />
                          </div>
                        </div>
                      </div>
                    ))}
                    {filteredPelanggan.length === 0 && (
                      <div className="text-center py-12">
                        <UserCircleIcon className="h-10 w-10 text-gray-200 mx-auto mb-2" />
                        <p className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">Data tidak ditemukan</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Barang Selection Modal */}
        {showBarangModal && (
          <div className="modal-overlay animate-fade-in" onClick={() => setShowBarangModal(false)}>
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-6 bg-gradient-to-br from-emerald-500 to-teal-600 text-white sticky top-0 z-20 shadow-md">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h2 className="text-xl font-bold uppercase tracking-tight">Katalog Barang</h2>
                    <p className="text-white/80 text-[10px] font-bold uppercase tracking-widest">Stok tersedia di gudang</p>
                  </div>
                  <button onClick={() => setShowBarangModal(false)} className="bg-white/10 p-2 rounded-lg hover:bg-white/20 transition-colors">
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <div className="relative mt-2">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder="Masukkan kode atau nama barang..." className="w-full pl-10 pr-4 py-3 bg-white text-gray-900 border-none rounded-xl text-sm focus:ring-2 focus:ring-white/50 shadow-inner" value={barangSearch} onChange={e => setBarangSearch(e.target.value)} />
                </div>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50/50">
                {filteredBarang.length === 0 ? (
                  <div className="col-span-full text-center py-16">
                    <CheckCircleIcon className="h-12 w-12 text-gray-200 mx-auto mb-2" />
                    <p className="text-gray-400 font-bold uppercase text-xs tracking-widest">Barang tidak ditemukan</p>
                  </div>
                ) : filteredBarang.map(b => {
                  const existing = formBarang.find(fb => fb.barangId === b.id);
                  return (
                    <div key={b.id} className={`group p-4 bg-white border rounded-2xl shadow-sm transition-all flex flex-col relative ${existing ? 'border-emerald-500 ring-1 ring-emerald-500 ring-offset-2' : 'border-gray-100 hover:border-emerald-200'}`}>
                      {existing && (
                        <div className="absolute top-2 right-2 flex gap-1">
                          <span className="bg-emerald-500 text-white p-1 rounded-lg">
                            <CheckCircleIcon className="h-3 w-3" />
                          </span>
                        </div>
                      )}
                      <div className="mb-4">
                        <p className="font-bold text-gray-900 group-hover:text-emerald-700 transition-colors uppercase leading-tight line-clamp-2">{b.namaBarang}</p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded font-bold uppercase">📦 Stok: {b.stok}</span>
                          <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-1 rounded font-bold">💰 {formatCurrency(b.hargaJual)}</span>
                        </div>
                      </div>
                      <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between gap-2">
                        <div className="flex items-center bg-gray-100 p-1 rounded-lg border border-gray-200">
                          <input type="number" min="1" max={b.stok} defaultValue="1" id={`jml-form-${b.id}`} className="w-12 bg-transparent text-center font-bold text-gray-900 focus:outline-none text-[10px]" />
                        </div>
                        <button onClick={() => {
                          const val = (document.getElementById(`jml-form-${b.id}`) as HTMLInputElement)?.value;
                          const count = parseInt(val) || 1;
                          if (count > b.stok) { setError(`Stok ${b.namaBarang} tidak mencukupi (Max: ${b.stok})`); return; }
                          if (existing) {
                            if (existing.jumlah + count > b.stok) { setError(`Total qty ${b.namaBarang} melebihi stok`); return; }
                            setFormBarang(prev => prev.map(x => x.barangId === b.id ? { ...x, jumlah: x.jumlah + count } : x));
                          } else {
                            setFormBarang(prev => [...prev, { barangId: b.id, namaBarang: b.namaBarang, hargaJual: b.hargaJual, stok: b.stok, satuan: b.satuanNama, jumlah: count }]);
                          }
                          setError('');
                        }} className={`text-[10px] px-3 py-2 font-bold rounded-xl transition-all shadow-sm active:scale-95 ${existing ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                          {existing ? 'BELI LAGI' : 'TAMBAH KE KERANJANG'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Floating Toast Notification */}
        {(error || success) && (
          <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
            {error && (
              <div onClick={() => setError('')} className="alert alert-error shadow-2xl border-red-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in">
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-3 text-white">
                    <ExclamationCircleIcon className="h-6 w-6 shrink-0" />
                    <span className="text-sm font-semibold pr-2">{error}</span>
                  </div>
                  <XMarkIcon className="h-5 w-5 text-white/80" />
                </div>
              </div>
            )}
            {success && (
              <div onClick={() => setSuccess('')} className="alert alert-success shadow-2xl border-green-400 pointer-events-auto min-w-[340px] cursor-pointer animate-toast-in">
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-3 text-white">
                    <CheckCircleIcon className="h-6 w-6 shrink-0" />
                    <span className="text-sm font-semibold pr-2">{success}</span>
                  </div>
                  <XMarkIcon className="h-5 w-5 text-white/80" />
                </div>
              </div>
            )}
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}