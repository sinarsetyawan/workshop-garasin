'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { returApi, pembelianApi, penjualanApi } from '@/lib/api';
import {
  PlusIcon,
  TrashIcon,
  EyeIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  XMarkIcon,
  MagnifyingGlassIcon
} from '@/components/Icons';

export default function ReturPage() {
  const [view, setView] = useState<'list' | 'form'>('list');
  const [returList, setReturList] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Pagination & Filter
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [detailRetur, setDetailRetur] = useState<any>(null);

  // Form Create State
  const [tipeRetur, setTipeRetur] = useState<'pembelian' | 'penjualan'>('penjualan');
  const [listReferensi, setListReferensi] = useState<any[]>([]);
  const [selectedRef, setSelectedRef] = useState<any>(null);
  const [isLoadingReferensi, setIsLoadingReferensi] = useState(false);
  const [showReferensiModal, setShowReferensiModal] = useState(false);
  const [searchRefText, setSearchRefText] = useState('');
  const [alasanRetur, setAlasanRetur] = useState('');
  const [metodePengembalian, setMetodePengembalian] = useState('cash');
  const [potonganRetur, setPotonganRetur] = useState(0);
  const [persenPotonganRetur, setPersenPotonganRetur] = useState(0);

  const [details, setDetails] = useState<any[]>([]);

  // Review Modal State
  const [reviewRetur, setReviewRetur] = useState<any>(null);
  const [reviewStatus, setReviewStatus] = useState('draft');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const loadReturs = useCallback(async (p = 1) => {
    setIsLoading(true);
    try {
      const res: any = await returApi.getAll({ page: p, limit: 10, search });
      setReturList(res?.data?.data || res?.data?.content || []);
      setTotalPages(res?.data?.totalPages || 1);
      setPage(p);
    } catch (err: any) {
      setError(err.message || 'Gagal mengambil data retur');
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => { loadReturs(1); }, [loadReturs]);

  useEffect(() => {
    if (success) { setTimeout(() => setSuccess(''), 3000); }
    if (error) { setTimeout(() => setError(''), 5000); }
  }, [success, error]);

  const loadReferensi = async (type: string, query = '') => {
    setIsLoadingReferensi(true);
    setListReferensi([]);
    try {
      if (type === 'pembelian') {
        const res: any = await pembelianApi.getAll({ perPage: 10, search: query });
        setListReferensi(res?.data?.data || []);
      } else {
        const res: any = await penjualanApi.getAll({ perPage: 10, search: query });
        setListReferensi(res?.data?.data || []);
      }
    } catch (err) {
      setError('Gagal memuat referensi ' + type);
    } finally {
      setIsLoadingReferensi(false);
    }
  };

  useEffect(() => {
    if (view === 'form') {
      loadReferensi(tipeRetur, '');
      setSearchRefText('');
      setSelectedRef(null);
      setDetails([]);
    }
  }, [view, tipeRetur]);

  useEffect(() => {
    if (!showReferensiModal) return;
    const timer = setTimeout(() => {
      loadReferensi(tipeRetur, searchRefText);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchRefText, showReferensiModal, tipeRetur]);

  const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const handleSelectRef = (id: number) => {
    // Cari dari listReferensi yang sudah di-load via getAll
    const item = listReferensi.find((r: any) => r.id === id);
    if (!item) { setError('Referensi tidak ditemukan'); return; }

    setSelectedRef(item);

    // Auto-populate details dari item yang dipilih
    if (item.details && item.details.length > 0) {
      const mapped = item.details.map((d: any) => ({
        detailId: d.id,
        namaBarang: d.namaBarangSnapshot || 'Item',
        kodeBarang: d.kodeBarang || '',
        hargaSatuan: d.hargaBeli || d.hargaBarangSnapshot || 0,
        maxJumlah: d.jumlah,
        jumlah: d.jumlah, // default full qty
        alasanRetur: ''
      }));
      setDetails(mapped);
    } else {
      setDetails([]);
    }
  };

  const handleDraftSubmit = async () => {
    if (!selectedRef) { setError('Pilih referensi transaksi terlebih dahulu'); return; }
    if (details.every(d => d.jumlah <= 0)) { setError('Harus ada item yang diretur dengan jumlah > 0'); return; }

    setIsSubmitting(true);
    try {
      const activeDetails = details.filter(d => d.jumlah > 0);

      const payload = {
        tipeRetur,
        pelangganId: tipeRetur === 'penjualan' ? (selectedRef.pelangganId || selectedRef.pelanggan_id) : 0,
        supplierId: tipeRetur === 'pembelian' ? (selectedRef.supplierId || selectedRef.supplier_id) : 0,
        referensiId: selectedRef.id,
        alasanRetur,
        metodePengembalian,
        potonganRetur,
        persenPotonganRetur,
        details: activeDetails.map(d => ({
          detailId: d.detailId,
          jumlah: d.jumlah,
          alasanRetur: d.alasanRetur || alasanRetur
        }))
      };

      const res: any = await returApi.createNew(payload);
      setSuccess('Retur berhasil dikonfirmasi/draf!');
      setReviewRetur(res.data);
      setReviewStatus('draft'); // Default status
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan retur');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReviewConfirm = async () => {
    if (!reviewRetur) return;
    setIsSubmitting(true);
    try {
      const activeDetails = reviewRetur.details || details.filter(d => d.jumlah > 0);
      const payload = {
        id: reviewRetur.id,
        alasanRetur: reviewRetur.alasanRetur || alasanRetur,
        metodePengembalian: reviewRetur.metodePengembalian || metodePengembalian,
        potonganRetur: reviewRetur.potonganRetur || potonganRetur,
        persenPotonganRetur: reviewRetur.persenPotonganRetur || persenPotonganRetur,
        statusRetur: reviewStatus,
        details: activeDetails.map((d: any) => ({
          detailId: d.detailId || d.id, // using detail id depends on api output
          jumlah: d.jumlah,
          alasanRetur: d.alasanRetur || alasanRetur
        }))
      };

      await returApi.updateNew(payload);
      setSuccess('Status retur berhasil diperbarui menjadi ' + reviewStatus);
      setReviewRetur(null);
      resetForm();
      setView('list');
      loadReturs(1);
    } catch (err: any) {
      setError(err.message || 'Gagal mengupdate retur');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await returApi.delete(deleteConfirmId);
      setSuccess('Retur berhasil dibatalkan (soft delete)');
      loadReturs(page);
    } catch (err: any) {
      setError('Gagal menghapus retur: ' + err.message);
    } finally {
      setDeleteConfirmId(null);
    }
  };

  const resetForm = () => {
    setTipeRetur('penjualan');
    setSelectedRef(null);
    setDetails([]);
    setAlasanRetur('');
    setMetodePengembalian('cash');
    setPotonganRetur(0);
    setPersenPotonganRetur(0);
  };

  if (view === 'list') {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
              <div>
                <h1 className="text-3xl font-black text-gray-900 tracking-tight">Data Retur</h1>
                <p className="text-gray-500 font-medium">Manajemen pengembalian barang penjualan dan pembelian</p>
              </div>
              <button onClick={() => { resetForm(); setView('form'); }} className="btn-primary shadow-lg shadow-blue-200 flex items-center justify-center">
                <PlusIcon className="h-5 w-5 mr-2" /> Buat Retur
              </button>
            </div>

            <div className="card shadow-sm border border-gray-100 w-full overflow-hidden">
              <div className="p-4 border-b border-gray-100 flex justify-between">
                <div className="relative w-1/3">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder="Cari..." className="input-field pl-10 bg-gray-50/50 w-full"
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadReturs(1)} />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="table-header">No. Retur</th>
                      <th className="table-header">Tipe & Ref</th>
                      <th className="table-header text-center">Status</th>
                      <th className="table-header text-right">Potongan</th>
                      <th className="table-header text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {isLoading ? (
                      <tr><td colSpan={5} className="text-center py-10 text-gray-400 font-bold">Memuat...</td></tr>
                    ) : returList.length === 0 ? (
                      <tr><td colSpan={5} className="text-center py-10 text-gray-400">Belum ada data retur</td></tr>
                    ) : (
                      returList.map((r, i) => (
                        <tr key={r.id || i} className="hover:bg-gray-50">
                          <td className="px-6 py-4 font-bold text-gray-900">{r.noRetur || `RET-${r.id}`}</td>
                          <td className="px-6 py-4">
                            <div className="uppercase font-bold text-xs text-indigo-600">{r.tipeRetur}</div>
                            <div className="text-sm text-gray-500">Ref: {r.noReferensi || r.referensiId}</div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`text-[10px] uppercase font-black px-3 py-1 rounded-full ${r.statusRetur === 'lunas' || r.statusRetur === 'selesai' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                              {r.statusRetur || 'Draft'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right font-bold text-red-500">
                            {formatCurrency(r.potonganRetur || 0)}
                          </td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button onClick={() => setDetailRetur(r)} className="p-2 text-gray-400 hover:text-blue-500 bg-gray-50 rounded-lg"><EyeIcon className="h-4 w-4" /></button>
                            {r.statusRetur !== 'lunas' && r.statusRetur !== 'selesai' && r.statusRetur !== 'batal' && (
                              <button onClick={() => setDeleteConfirmId(r.id)} className="p-2 text-gray-400 hover:text-red-500 bg-gray-50 rounded-lg"><TrashIcon className="h-4 w-4" /></button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {deleteConfirmId && (
            <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
              <div className="card max-w-sm" onClick={e => e.stopPropagation()}>
                <h3 className="text-xl font-bold mb-2">Konfirmasi</h3>
                <p className="text-gray-600 mb-6">Apakah yakin ingin membatalkan (soft delete) retur ini?</p>
                <div className="flex justify-end gap-3">
                  <button className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl font-bold transition-all" onClick={() => setDeleteConfirmId(null)}>Tutup</button>
                  <button className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition-all shadow-md active:scale-95" onClick={handleDelete}>Batalkan Retur</button>
                </div>
              </div>
            </div>
          )}

          {detailRetur && (
            <div className="modal-overlay" onClick={() => setDetailRetur(null)}>
              <div className="modal-content max-w-2xl max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <h2 className="text-2xl font-bold mb-4">Detail Retur #{detailRetur.id}</h2>
                <div className="bg-gray-50 p-6 rounded-2xl space-y-4">
                  <p className="font-bold uppercase text-gray-500 text-xs">Informasi Umum</p>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><span className="text-gray-400">Tipe Retur:</span> <span className="font-bold text-gray-900 uppercase ml-2">{detailRetur.tipeRetur}</span></div>
                    <div><span className="text-gray-400">Referensi:</span> <span className="font-bold text-gray-900 ml-2">{detailRetur.noReferensi || detailRetur.referensiId}</span></div>
                    <div><span className="text-gray-400">Metode:</span> <span className="font-bold text-gray-900 uppercase ml-2">{detailRetur.metodePengembalian}</span></div>
                    <div><span className="text-gray-400">Status:</span> <span className="font-bold text-gray-900 uppercase ml-2 text-indigo-600">{detailRetur.statusRetur}</span></div>
                  </div>
                  {detailRetur.alasanRetur && (
                    <div className="p-3 bg-red-50 text-red-800 rounded-lg mt-2 text-sm italic">
                      Alasan: {detailRetur.alasanRetur}
                    </div>
                  )}
                  <p className="font-bold uppercase text-gray-500 text-xs mt-6 mb-2">Item Retur</p>
                  {detailRetur.details && detailRetur.details.map((d: any, idx: number) => (
                    <div key={idx} className="bg-white p-3 rounded-lg border border-gray-200 flex justify-between">
                      <div>
                        <p className="font-bold text-gray-900">{d.namaBarang || 'Item Detail ' + (d.detailId || d.id)}</p>
                        <p className="text-xs text-red-500">{d.alasanRetur}</p>
                      </div>
                      <p className="font-black text-gray-700">{d.jumlah} Qty</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Toast Notification */}
          {(error || success) && (
            <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3">
              {error && <div className="alert alert-error px-6 py-4 shadow-xl border-red-200 bg-white">
                <ExclamationCircleIcon className="h-6 w-6 shrink-0 text-red-500" />
                <span className="text-sm font-bold text-red-900">{error}</span>
                <XMarkIcon className="h-5 w-5 text-red-500 cursor-pointer ml-4" onClick={() => setError('')} />
              </div>}
              {success && <div className="alert alert-success px-6 py-4 shadow-xl border-green-200 bg-white">
                <CheckCircleIcon className="h-6 w-6 shrink-0 text-green-500" />
                <span className="text-sm font-bold text-green-900">{success}</span>
                <XMarkIcon className="h-5 w-5 text-green-500 cursor-pointer ml-4" onClick={() => setSuccess('')} />
              </div>}
            </div>
          )}
        </Layout>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6 max-w-4xl mx-auto pb-12">
          {/* Form Create HEADER */}
          <div className="flex items-center gap-4 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
            <button
              onClick={() => { setView('list'); resetForm(); }}
              className="p-3 border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-2xl transition-all shadow-sm"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-3xl font-black text-gray-900 tracking-tight">Buat Retur Baru</h1>
              <p className="text-sm text-gray-500 font-medium">Pilih jenis referensi retur Anda</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-6">

              {/* Jenis Retur */}
              <div className="card shadow-sm border border-indigo-100 bg-indigo-50/30">
                <p className="text-xs font-black uppercase text-indigo-400 tracking-widest mb-4">Tipe Retur</p>
                <div className="flex border border-indigo-100 bg-white rounded-2xl overflow-hidden p-1 shadow-inner">
                  {(['penjualan', 'pembelian'] as const).map(tipe => (
                    <button
                      key={tipe}
                      onClick={() => setTipeRetur(tipe)}
                      className={`flex-1 py-3 text-sm font-bold uppercase tracking-widest rounded-xl transition-all ${tipeRetur === tipe ? 'bg-indigo-600 text-white shadow-md shadow-indigo-300' : 'text-gray-400 hover:bg-gray-50 hover:text-indigo-500'}`}
                    >
                      Retur {tipe}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pilih Referensi */}
              <div className="card shadow-sm border border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-0">Cari Referensi {tipeRetur}</p>
                  <button onClick={() => setShowReferensiModal(true)}
                    className="px-4 py-2 bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold transition-all shadow-sm">
                    🔍 Cari Referensi
                  </button>
                </div>

                {!selectedRef ? (
                  <div className="text-center py-6 text-gray-400 border border-dashed border-gray-200 rounded-xl bg-gray-50/50">
                    Klik tombol cari untuk memilih referensi
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-start justify-between gap-4">
                    <div className="flex gap-4 items-center">
                      <CheckCircleIcon className="w-8 h-8 text-emerald-500 shrink-0" />
                      <div>
                        <p className="font-bold text-emerald-900 uppercase">Referensi Terpilih</p>
                        <p className="text-xs text-emerald-700 font-medium">{tipeRetur === 'penjualan' ? selectedRef.noFaktur : selectedRef.kodePembelian}</p>
                      </div>
                    </div>
                    <button onClick={() => { setSelectedRef(null); setDetails([]); }} className="text-xs text-red-500 hover:text-red-700 font-bold p-2 bg-red-50 rounded-lg shrink-0">Ganti</button>
                  </div>
                )}
              </div>

              {/* Info Detail Referensi Terpilih */}
              {selectedRef && (
                <div className="card shadow-sm border border-gray-100">
                  <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-4">
                    Informasi {tipeRetur === 'penjualan' ? 'Penjualan' : 'Pembelian'}
                  </p>
                  <div className="grid grid-cols-2 gap-3 mb-5">
                    {tipeRetur === 'penjualan' ? (
                      <>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Pelanggan</p>
                          <p className="font-bold text-gray-800 text-sm">{selectedRef.pelangganNama || '-'}</p>
                          <p className="text-xs text-gray-500">{selectedRef.pelangganHp || '-'}</p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Total Pembayaran</p>
                          <p className="font-bold text-gray-800 text-sm">{formatCurrency(selectedRef.finalTotal)}</p>
                          <p className="text-xs text-gray-500">Subtotal: {formatCurrency(selectedRef.subtotalPenjualan)}</p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Status</p>
                          <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-lg ${selectedRef.statusPembayaran === 'lunas' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                            {selectedRef.statusPembayaran || '-'}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Tanggal Bayar</p>
                          <p className="font-bold text-gray-800 text-sm">
                            {selectedRef.tanggalBayar ? new Date(selectedRef.tanggalBayar).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Supplier</p>
                          <p className="font-bold text-gray-800 text-sm">{selectedRef.supplierNama || '-'}</p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Total Pembelian</p>
                          <p className="font-bold text-gray-800 text-sm">{formatCurrency(selectedRef.finalTotal)}</p>
                          <p className="text-xs text-gray-500">Subtotal: {formatCurrency(selectedRef.subtotal)}</p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Status</p>
                          <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-lg ${selectedRef.statusPembelian === 'lunas' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                            {selectedRef.statusPembelian || '-'}
                          </span>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-xl">
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Tanggal Bayar</p>
                          <p className="font-bold text-gray-800 text-sm">
                            {selectedRef.tanggalBayar ? new Date(selectedRef.tanggalBayar).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Histori Barang */}
                  <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-3">Histori Barang</p>
                  <div className="space-y-2 mb-1">
                    {selectedRef.details?.map((d: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-xl px-4 py-3">
                        <div>
                          <p className="font-bold text-gray-800 text-sm">{d.namaBarangSnapshot}</p>
                          <div className="flex gap-2 mt-1 flex-wrap">
                            <span className="text-[10px] bg-gray-200 text-gray-600 px-2 py-0.5 rounded-md font-bold">{d.kodeBarang}</span>
                            {tipeRetur === 'pembelian' && d.satuan && (
                              <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-md font-bold">{d.satuan}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-black text-indigo-700 text-sm">{formatCurrency(d.hargaBarangSnapshot || d.hargaBeli)}</p>
                          <p className="text-[10px] text-gray-400 font-bold">x {d.jumlah}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* List Detail Barang untuk Retur (dengan Qty dan Alasan) */}
              {details.length > 0 && (
                <div className="card shadow-sm border border-gray-100">
                  <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-4">Detail Item Retur</p>
                  <p className="text-xs text-amber-500 italic mb-4 font-bold">Sesuaikan jumlah item yang ingin diretur. Nol (0) berarti tidak diretur.</p>
                  <div className="space-y-4">
                    {details.map((d, index) => (
                      <div key={index} className="p-5 border border-gray-100 rounded-3xl bg-gray-50/50 flex flex-col gap-3">
                        <div className="flex justify-between items-center">
                          <p className="font-bold text-gray-900 uppercase">{d.namaBarang}</p>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-400">Qty Retur:</span>
                            <input type="number"
                              min="0" max={d.maxJumlah}
                              className="w-20 px-3 py-2 text-center rounded-xl border border-gray-200 text-sm font-black text-indigo-700 focus:bg-white focus:ring-2 outline-none"
                              value={d.jumlah}
                              onChange={(e) => {
                                let val = parseInt(e.target.value) || 0;
                                val = Math.min(Math.max(0, val), d.maxJumlah);
                                const newDet = [...details];
                                newDet[index].jumlah = val;
                                setDetails(newDet);
                              }}
                            />
                            <span className="text-xs font-bold text-gray-400">/ {d.maxJumlah}</span>
                          </div>
                        </div>
                        {d.jumlah > 0 && (
                          <input type="text" placeholder="Alasan retur spesifik item ini..."
                            className="w-full text-xs px-4 py-2 border border-gray-200 bg-white rounded-xl focus:ring-2 focus:ring-indigo-100 outline-none mt-2"
                            value={d.alasanRetur}
                            onChange={(e) => {
                              const newDet = [...details];
                              newDet[index].alasanRetur = e.target.value;
                              setDetails(newDet);
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar Kanan - Form Info Retur */}
            <div className="space-y-6">
              <div className="card shadow-sm border border-gray-100 sticky top-6">
                <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-4">Informasi Retur</p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Alasan Umum</label>
                    <textarea
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                      rows={3} placeholder="Barang rusak / tidak sesuai..."
                      value={alasanRetur} onChange={e => setAlasanRetur(e.target.value)}
                    ></textarea>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Metode Pengembalian</label>
                    <select className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                      value={metodePengembalian} onChange={e => setMetodePengembalian(e.target.value)}>
                      <option value="cash">💵 Cash / Tunai</option>
                      <option value="transfer">🏦 Transfer</option>
                      <option value="qris">📱 QRIS</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Potongan (Rp)</label>
                      <input type="number" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                        value={potonganRetur} onChange={e => setPotonganRetur(parseInt(e.target.value) || 0)} min="0" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Potongan (%)</label>
                      <input type="number" className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                        value={persenPotonganRetur} onChange={e => setPersenPotonganRetur(parseInt(e.target.value) || 0)} min="0" max="100" />
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-gray-100">
                  <button
                    onClick={handleDraftSubmit}
                    disabled={isSubmitting || !selectedRef}
                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-indigo-200 transition-all active:scale-95 flex justify-center items-center gap-2"
                  >
                    {isSubmitting ? <><div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div> Menyimpan...</> : 'Simpan Retur'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Modal Review (Update Status to Lunas) */}
          {reviewRetur && (
            <div className="modal-overlay" onClick={() => setReviewRetur(null)}>
              <div className="modal-content max-w-lg shadow-2xl p-0 overflow-hidden rounded-[2.5rem]" onClick={e => e.stopPropagation()}>
                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-8 text-center relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                  <CheckCircleIcon className="w-16 h-16 text-white mx-auto mb-4" />
                  <h2 className="text-2xl font-black text-white">Retur Dikonfirmasi</h2>
                  <p className="text-indigo-100 text-sm mt-2">ID Retur: {reviewRetur.id}</p>
                </div>
                <div className="p-8 space-y-6 bg-slate-50">
                  <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-3">Tentukan Status Akhir</p>
                    <select
                      className="w-full px-4 py-3 bg-indigo-50 border border-indigo-100 text-indigo-900 rounded-xl font-bold focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value)}
                    >
                      <option value="draft">⏳ Draft / Tertunda</option>
                      <option value="lunas">✅ Lunas / Selesai</option>
                    </select>
                    {reviewStatus === 'lunas' && (
                      <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-xl animate-fade-in">
                        <p className="text-xs text-green-700 font-bold uppercase">Status diset ke Lunas</p>
                        <p className="text-[10px] text-green-600 mt-1">Transaksi retur akan diselesaikan dan laporan keuangan akan disesuaikan.</p>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-4">
                    <button onClick={() => { setReviewRetur(null); resetForm(); setView('list'); loadReturs(1); }} className="w-1/3 py-4 bg-gray-200 text-gray-600 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-300 transition-all active:scale-95">
                      Nanti
                    </button>
                    <button onClick={handleReviewConfirm} disabled={isSubmitting} className="w-2/3 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all active:scale-95">
                      {isSubmitting ? 'Memproses...' : 'Konfirmasi Status'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Modal Pencarian Referensi */}
          {showReferensiModal && (
            <div className="modal-overlay" onClick={() => setShowReferensiModal(false)}>
              <div className="modal-content max-w-2xl shadow-2xl p-6 rounded-3xl" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">Cari Referensi {tipeRetur}</h2>
                  <button onClick={() => setShowReferensiModal(false)} className="p-2 text-gray-400 hover:text-gray-800 bg-gray-100 rounded-xl"><XMarkIcon className="w-5 h-5" /></button>
                </div>

                <div className="relative mb-6">
                  <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input type="text" placeholder={`Cari nomor faktur / kode ${tipeRetur}...`}
                    className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl font-bold text-gray-700 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none"
                    value={searchRefText} onChange={e => setSearchRefText(e.target.value)} />
                </div>

                <div className="max-h-[60vh] overflow-y-auto space-y-3">
                  {isLoadingReferensi ? (
                    <div className="text-center py-10 font-bold text-gray-400">Sedang mencari...</div>
                  ) : listReferensi.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 font-medium bg-gray-50 rounded-2xl border border-dashed border-gray-200">Tidak ada referensi ditemukan</div>
                  ) : (
                    listReferensi.map((item: any) => (
                      <div key={item.id}
                        onClick={() => { handleSelectRef(item.id); setShowReferensiModal(false); }}
                        className="p-4 border border-gray-100 rounded-2xl bg-white hover:bg-indigo-50 hover:border-indigo-100 cursor-pointer flex justify-between items-center transition-all group"
                      >
                        <div>
                          <p className="font-bold text-gray-900 uppercase group-hover:text-indigo-700">
                            {tipeRetur === 'penjualan' ? item.noFaktur : item.kodePembelian}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {tipeRetur === 'penjualan' ? `Pelanggan: ${item.pelangganNama || '-'}` : `Supplier: ${item.supplierNama || '-'}`}
                            <span className="mx-2">•</span>
                            {formatCurrency(item.finalTotal || item.totalPenjualan || item.totalPembelian)}
                          </p>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 bg-indigo-50 px-3 py-1 rounded-lg">Pilih</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Toast */}
          {(error || success) && (
            <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3">
              {error && <div className="alert alert-error px-6 py-4 shadow-xl border-red-200 bg-white">
                <ExclamationCircleIcon className="h-6 w-6 shrink-0 text-red-500" />
                <span className="text-sm font-bold text-red-900">{error}</span>
                <XMarkIcon className="h-5 w-5 text-red-500 cursor-pointer ml-4" onClick={() => setError('')} />
              </div>}
            </div>
          )}

        </div>
      </Layout>
    </ProtectedRoute>
  );
}
