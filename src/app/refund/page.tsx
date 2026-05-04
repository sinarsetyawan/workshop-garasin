'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { refundApi, transaksiApi } from '@/lib/api';
import { Transaksi } from '@/lib/types';
import {
    PlusIcon,
    TrashIcon,
    EyeIcon,
    PencilIcon,
    CheckCircleIcon,
    ExclamationCircleIcon,
    XMarkIcon,
    MagnifyingGlassIcon
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';

const formatCurrency = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

const formatDate = (s: string | null) =>
    s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

const statusColor: Record<string, string> = {
    lunas: 'bg-green-100 text-green-700',
    selesai: 'bg-green-100 text-green-700',
    draft: 'bg-orange-100 text-orange-700',
    batal: 'bg-red-100 text-red-700',
};

export default function RefundPage() {
    const [view, setView] = useState<'list' | 'form'>('list');
    const [refundList, setRefundList] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [page, setPage] = useState(1);
    const [inputSearch, setInputSearch] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [detailRefund, setDetailRefund] = useState<any>(null);
    const [editingRefund, setEditingRefund] = useState<any>(null);

    const [listReferensi, setListReferensi] = useState<Transaksi[]>([]);
    const [selectedRef, setSelectedRef] = useState<Transaksi | null>(null);
    const [isLoadingReferensi, setIsLoadingReferensi] = useState(false);
    const [showReferensiModal, setShowReferensiModal] = useState(false);
    const [searchRefText, setSearchRefText] = useState('');

    const [alasan, setAlasan] = useState('');
    const [metodePengembalian, setMetodePengembalian] = useState('cash');
    const [totalRefundPotongan, setTotalRefundPotongan] = useState(0);
    const [details, setDetails] = useState<any[]>([]);

    const [reviewRefund, setReviewRefund] = useState<any>(null);
    const [reviewStatus, setReviewStatus] = useState('draft');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

    const loadRefunds = useCallback(async (p = 1) => {
        setIsLoading(true);
        try {
            const res: any = await refundApi.getAll({
                page: p, perPage: 10,
                search, status: statusFilter,
                startDate, endDate
            });
            const resData = res?.data;
            setRefundList(resData?.data || resData?.content || []);
            setTotalPages(resData?.totalPages || 1);
            setTotalItems(resData?.totalItems || 0);
            setPage(p);
        } catch (err: any) {
            setError(err.message || 'Gagal mengambil data refund');
        } finally {
            setIsLoading(false);
        }
    }, [search, statusFilter, startDate, endDate]);

    useEffect(() => { loadRefunds(1); }, [loadRefunds]);

    useEffect(() => {
        const t = setTimeout(() => setSearch(inputSearch), 500);
        return () => clearTimeout(t);
    }, [inputSearch]);

    useEffect(() => {
        if (success) setTimeout(() => setSuccess(''), 3000);
        if (error) setTimeout(() => setError(''), 5000);
    }, [success, error]);

    const loadReferensi = async (query = '') => {
        setIsLoadingReferensi(true);
        setListReferensi([]);
        try {
            const res: any = await transaksiApi.getAll({
                page: 1,
                perPage: 10,
                search: query,
                status: '',
                startDate: '',
                endDate: '',
                statusPembayaran: 'lunas'
            });
            setListReferensi(res?.data?.data || res?.data || []);
        } catch {
            setError('Gagal memuat referensi transaksi');
        } finally {
            setIsLoadingReferensi(false);
        }
    };

    useEffect(() => {
        if (view === 'form' && !editingRefund) {
            loadReferensi('');
            setSearchRefText('');
            setSelectedRef(null);
            setDetails([]);
        }
    }, [view, editingRefund]);

    useEffect(() => {
        if (!showReferensiModal) return;
        const timer = setTimeout(() => { loadReferensi(searchRefText); }, 500);
        return () => clearTimeout(timer);
    }, [searchRefText, showReferensiModal]);

    const handleSelectRef = (item: Transaksi) => {
        setSelectedRef(item);
        setShowReferensiModal(false);

        const mapped: any[] = [];
        if (item.barang && item.barang.length > 0) {
            item.barang.forEach((d) => {
                mapped.push({
                    id: d.id,
                    transaksiBarangId: d.id,
                    transaksiLayananId: 0,
                    tipeItem: 'barang',
                    namaItem: d.namaBarang,
                    harga: d.hargaSatuan || 0,
                    maxJumlah: d.jumlah,
                    jumlah: d.jumlah,
                });
            });
        }
        if (item.layanan && item.layanan.length > 0) {
            item.layanan.forEach((d) => {
                mapped.push({
                    id: d.id,
                    transaksiBarangId: 0,
                    transaksiLayananId: d.id,
                    tipeItem: 'layanan',
                    namaItem: d.namaLayanan,
                    harga: d.hargaLayanan || 0,
                    maxJumlah: 1,
                    jumlah: 1,
                });
            });
        }
        setDetails(mapped);
    };

    const subtotalDetails = details.reduce((acc, d) => acc + (d.harga * d.jumlah), 0);
    const baseAmount = Math.max(0, subtotalDetails - totalRefundPotongan);

    const handleDraftSubmit = async () => {
        if (!selectedRef) { setError('Pilih referensi transaksi terlebih dahulu'); return; }
        if (details.every(d => d.jumlah <= 0)) { setError('Harus ada item yang direfund dengan jumlah > 0'); return; }
        setIsSubmitting(true);
        try {
            const activeDetails = details.filter(d => d.jumlah > 0);
            const payload = {
                transaksiId: selectedRef.id,
                alasan,
                metodePengembalian,
                totalRefundPotongan,
                details: activeDetails.map(d => ({
                    tipeItem: d.tipeItem,
                    transaksiBarangId: d.transaksiBarangId || 0,
                    transaksiLayananId: d.transaksiLayananId || 0,
                    qty: d.jumlah
                }))
            };
            const res: any = await refundApi.create(payload);
            setReviewRefund(res.data);
            setReviewStatus('draft');
        } catch (err: any) {
            setError(err.message || 'Gagal menyimpan refund');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditSubmit = async () => {
        if (!editingRefund) return;
        setIsSubmitting(true);
        try {
            const activeDetails = details.filter(d => d.jumlah > 0);
            const payload = {
                id: editingRefund.id,
                alasan,
                metodePengembalian,
                totalRefundPotongan,
                details: activeDetails.map(d => ({
                    tipeItem: d.tipeItem,
                    transaksiBarangId: d.transaksiBarangId || 0,
                    transaksiLayananId: d.transaksiLayananId || 0,
                    qty: d.jumlah
                }))
            };
            const res: any = await refundApi.update(payload);
            setReviewRefund(res.data);
            setReviewStatus(editingRefund.status || 'draft');
        } catch (err: any) {
            setError(err.message || 'Gagal memperbarui refund');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleReviewConfirm = async () => {
        if (!reviewRefund) return;
        setIsSubmitting(true);
        try {
            const activeDetails = reviewRefund.details || details.filter(d => d.jumlah > 0);
            const payload = {
                id: reviewRefund.id,
                alasan: reviewRefund.alasan || alasan,
                metodePengembalian: reviewRefund.metodePengembalian || metodePengembalian,
                totalRefundPotongan: reviewRefund.totalRefundPotongan ?? totalRefundPotongan,
                status: reviewStatus,
                details: activeDetails.map((d: any) => ({
                    tipeItem: d.tipeItem,
                    transaksiBarangId: d.transaksiBarangId || 0,
                    transaksiLayananId: d.transaksiLayananId || 0,
                    qty: d.qty || d.jumlah
                }))
            };
            await refundApi.update(payload);
            setSuccess('Status refund berhasil diperbarui menjadi ' + reviewStatus);
            setReviewRefund(null);
            resetForm();
            setView('list');
            loadRefunds(1);
        } catch (err: any) {
            setError(err.message || 'Gagal mengupdate refund');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteConfirmId) return;
        try {
            await refundApi.delete(deleteConfirmId);
            setSuccess('Refund berhasil dibatalkan');
            loadRefunds(page);
        } catch (err: any) {
            setError('Gagal menghapus refund: ' + err.message);
        } finally {
            setDeleteConfirmId(null);
        }
    };

    const openEdit = async (r: any) => {
        setEditingRefund(r);
        setAlasan(r.alasan || '');
        setMetodePengembalian(r.metodePengembalian || 'cash');
        setTotalRefundPotongan(r.totalRefundPotongan || 0);

        const mapped = (r.details || []).map((d: any) => ({
            id: d.id,
            transaksiBarangId: d.transaksiBarangId,
            transaksiLayananId: d.transaksiLayananId,
            tipeItem: d.tipeItem,
            namaItem: d.namaItem,
            harga: d.harga || 0,
            maxJumlah: d.qty || 1,
            jumlah: d.qty,
        }));
        setDetails(mapped);

        try {
            const searchKode = r.kodeTransaksi || '';
            const res: any = await transaksiApi.getAll({
                page: 1,
                perPage: 10,
                search: searchKode,
                status: '',
                startDate: '',
                endDate: '',
                statusPembayaran: 'lunas'
            });
            const items: any[] = res?.data?.data || res?.data || [];
            const match = items.find((i: any) => i.id === r.transaksiId) || items[0] || null;
            setSelectedRef(match);
        } catch {
            setSelectedRef({ id: r.transaksiId, kodeTransaksi: r.kodeTransaksi } as any);
        }

        setView('form');
    };

    const resetForm = () => {
        setSelectedRef(null);
        setDetails([]);
        setAlasan('');
        setMetodePengembalian('cash');
        setTotalRefundPotongan(0);
        setReviewRefund(null);
        setReviewStatus('draft');
        setEditingRefund(null);
    };

    const Toast = () => (
        (error || success) ? (
            <div className="fixed top-20 right-6 z-[9999] flex flex-col gap-3">
                {error && (
                    <div className="alert alert-error px-6 py-4 shadow-xl border-red-200 bg-white max-w-sm">
                        <ExclamationCircleIcon className="h-6 w-6 shrink-0 text-red-500" />
                        <span className="text-sm font-bold text-red-900">{error}</span>
                        <button onClick={() => setError('')} className="ml-4"><XMarkIcon className="h-5 w-5 text-red-500" /></button>
                    </div>
                )}
                {success && (
                    <div className="alert alert-success px-6 py-4 shadow-xl border-green-200 bg-white max-w-sm">
                        <CheckCircleIcon className="h-6 w-6 shrink-0 text-green-500" />
                        <span className="text-sm font-bold text-green-900">{success}</span>
                        <button onClick={() => setSuccess('')} className="ml-4"><XMarkIcon className="h-5 w-5 text-green-500" /></button>
                    </div>
                )}
            </div>
        ) : null
    );

    // ─── LIST VIEW ─────────────────────────────────────────────────────────────

    if (view === 'list') {
        return (
            <ProtectedRoute>
                <Layout>
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Data Refund</h1>
                                <p className="text-gray-600">Manajemen pengembalian layanan dan barang transaksi</p>
                            </div>
                            <button
                                onClick={() => { resetForm(); setView('form'); }}
                                className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all"
                            >
                                <PlusIcon className="h-5 w-5 mr-2" /> Buat Refund
                            </button>
                        </div>

                        <div className="card grid grid-cols-1 md:grid-cols-4 gap-3 shadow-sm border border-gray-100">
                            <div className="relative md:col-span-1">
                                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Cari kode refund..."
                                    className="input-field pl-10 bg-gray-50/50 border-gray-200 focus:bg-white"
                                    value={inputSearch}
                                    onChange={(e) => setInputSearch(e.target.value)}
                                />
                            </div>
                            <div className="flex flex-col md:flex-row gap-3 md:col-span-3">
                                <select className="input-field md:w-1/4 bg-gray-50/50 border-gray-200 focus:bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                                    <option value="">Semua Status</option>
                                    <option value="draft">Draft</option>
                                    <option value="lunas">Lunas</option>
                                    <option value="batal">Batal</option>
                                </select>
                                <DateRangePicker startDate={startDate} endDate={endDate} onChange={(s, e) => { setStartDate(s); setEndDate(e); }} className="flex-1" />
                            </div>
                        </div>

                        <div className="card shadow-sm border border-gray-100">
                            {isLoading ? (
                                <div className="text-center py-12">
                                    <div className="loading-spinner mx-auto mb-4"></div>
                                    <p className="text-gray-500 text-sm font-medium">Memuat data refund...</p>
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-gray-200">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="table-header">No. Refund / Tanggal</th>
                                                    <th className="table-header">Transaksi Ref</th>
                                                    <th className="table-header">Total Pengembalian</th>
                                                    <th className="table-header">Status</th>
                                                    <th className="table-header">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white divide-y divide-gray-200">
                                                {refundList.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={5} className="table-cell text-center py-12 text-gray-500">
                                                            <div className="flex flex-col items-center">
                                                                <MagnifyingGlassIcon className="h-10 w-10 text-gray-300 mb-2" />
                                                                <p className="font-medium text-gray-500">{search ? 'Tidak ada refund ditemukan' : 'Belum ada data refund'}</p>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ) : refundList.map((r) => (
                                                    <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                                                        <td className="table-cell">
                                                            <div className="font-mono text-sm font-bold text-gray-900 uppercase">{r.kodeRefund || `RF-${r.id}`}</div>
                                                            <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(r.createdAt)}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="text-sm font-bold text-gray-800">{r.kodeTransaksi}</div>
                                                            {r.namaPelanggan && <div className="text-xs text-gray-500 mt-0.5">{r.namaPelanggan}</div>}
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="font-bold text-green-600">{formatCurrency(r.totalRefund)}</div>
                                                            {r.totalRefundPotongan > 0 && (
                                                                <div className="text-xs text-red-400">Potongan: {formatCurrency(r.totalRefundPotongan)}</div>
                                                            )}
                                                        </td>
                                                        <td className="table-cell">
                                                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusColor[r.status] ?? 'bg-gray-100 text-gray-600'}`}>
                                                                {r.status || 'Draft'}
                                                            </span>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="flex space-x-1.5">
                                                                <button onClick={() => setDetailRefund(r)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Detail">
                                                                    <EyeIcon className="h-4 w-4" />
                                                                </button>
                                                                {r.status !== 'lunas' && (
                                                                    <>
                                                                        <button onClick={() => openEdit(r)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Edit Refund">
                                                                            <PencilIcon className="h-4 w-4" />
                                                                        </button>
                                                                        <button onClick={() => setDeleteConfirmId(r.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Batalkan">
                                                                            <TrashIcon className="h-4 w-4" />
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {totalPages > 1 && (
                                        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Halaman {page} / {totalPages} · {totalItems} refund</p>
                                            <div className="flex space-x-2">
                                                <button onClick={() => loadRefunds(page - 1)} disabled={page <= 1} className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">← Prev</button>
                                                <button onClick={() => loadRefunds(page + 1)} disabled={page >= totalPages} className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">Next →</button>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {/* Delete Confirm Modal */}
                        {deleteConfirmId !== null && (
                            <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
                                <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
                                    <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Pembatalan</h2>
                                    <p className="text-gray-600 mb-6">Apakah Anda yakin ingin membatalkan refund ini?</p>
                                    <div className="flex justify-end space-x-3">
                                        <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary">Batal</button>
                                        <button onClick={handleDelete} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">Batalkan Refund</button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Detail Modal */}
                        {detailRefund && (
                            <div className="modal-overlay" onClick={() => setDetailRefund(null)}>
                                <div className="modal-content max-w-2xl max-h-[85vh] overflow-y-auto p-0 rounded-2xl" onClick={e => e.stopPropagation()}>
                                    <div className="p-6 bg-gradient-to-br from-indigo-600 to-purple-700 text-white sticky top-0 z-20">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h2 className="text-xl font-bold">Detail Refund</h2>
                                                <p className="text-indigo-100 text-xs font-mono mt-1">{detailRefund.kodeRefund || `RF-${detailRefund.id}`}</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/20 bg-white/10">{detailRefund.status}</span>
                                                <button onClick={() => setDetailRefund(null)} className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-all"><XMarkIcon className="h-5 w-5" /></button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="p-6 space-y-5">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="bg-gray-50 p-3 rounded-xl">
                                                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Metode Pengembalian</p>
                                                <p className="font-bold text-gray-800 uppercase text-sm">{detailRefund.metodePengembalian}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-xl">
                                                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Transaksi</p>
                                                <p className="font-bold text-gray-800 text-sm">{detailRefund.kodeTransaksi}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-xl">
                                                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Pelanggan</p>
                                                <p className="font-bold text-gray-800 text-sm">{detailRefund.namaPelanggan || '-'}</p>
                                            </div>
                                            <div className="bg-gray-50 p-3 rounded-xl">
                                                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Tanggal Refund</p>
                                                <p className="font-bold text-gray-800 text-sm">{formatDate(detailRefund.createdAt)}</p>
                                            </div>
                                        </div>
                                        {detailRefund.alasan && (
                                            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm italic">💬 Alasan: {detailRefund.alasan}</div>
                                        )}
                                        <div>
                                            <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-3">Item Refund</p>
                                            <div className="space-y-2">
                                                {(detailRefund.details || []).map((d: any, idx: number) => (
                                                    <div key={idx} className="flex justify-between items-center text-sm p-3 bg-gray-50 border border-gray-100 rounded-xl">
                                                        <div>
                                                            <p className="font-bold text-gray-900 uppercase">{d.namaItem || `Item #${d.id}`}</p>
                                                            <p className="text-[10px] text-gray-500 uppercase">{d.tipeItem}</p>
                                                            <p className="text-xs text-gray-400 mt-0.5">Qty: {d.qty} × {formatCurrency(d.harga || 0)}</p>
                                                        </div>
                                                        <span className="font-bold text-gray-700">{formatCurrency(d.subtotal || 0)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/30 space-y-2 text-sm">
                                            <div className="flex justify-between text-gray-500">
                                                <span>Subtotal Refund</span>
                                                <span className="font-medium">{formatCurrency(detailRefund.subTotalRefund || 0)}</span>
                                            </div>
                                            {detailRefund.totalRefundPotongan > 0 && (
                                                <div className="flex justify-between text-red-500 font-bold">
                                                    <span>Potongan</span>
                                                    <span>- {formatCurrency(detailRefund.totalRefundPotongan)}</span>
                                                </div>
                                            )}
                                            {detailRefund.totalDiskonRefund > 0 && (
                                                <div className="flex justify-between text-red-500 font-bold">
                                                    <span>Diskon</span>
                                                    <span>- {formatCurrency(detailRefund.totalDiskonRefund)}</span>
                                                </div>
                                            )}
                                            {detailRefund.totalPajakRefund > 0 && (
                                                <div className="flex justify-between text-gray-500">
                                                    <span>Pajak</span>
                                                    <span>{formatCurrency(detailRefund.totalPajakRefund)}</span>
                                                </div>
                                            )}
                                            {detailRefund.selisihPembulatan > 0 && (
                                                <div className="flex justify-between text-amber-500 text-sm">
                                                    <span>Selisih Pembulatan</span>
                                                    <span className="font-medium">{formatCurrency(detailRefund.selisihPembulatan)}</span>
                                                </div>
                                            )}
                                            <div className="pt-3 mt-1 border-t border-dashed border-gray-200 flex justify-between items-center">
                                                <span className="font-bold text-gray-900 uppercase tracking-wider">Total Pengembalian (Final)</span>
                                                <span className="text-2xl font-black text-green-600">{formatCurrency(detailRefund.totalBiayaFinal || detailRefund.totalRefund)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                    <Toast />
                </Layout>
            </ProtectedRoute>
        );
    }

    // ─── FORM VIEW ─────────────────────────────────────────────────────────────

    return (
        <ProtectedRoute>
            <Layout>
                <div className="space-y-6 pb-12">

                    {/* Header */}
                    <div className="flex items-center gap-4">
                        <button onClick={() => { setView('list'); resetForm(); }} className="p-3 border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-2xl transition-all shadow-sm">
                            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">
                                {editingRefund ? `Edit Refund · ${editingRefund.kodeRefund || 'RF-' + editingRefund.id}` : 'Buat Refund Baru'}
                            </h1>
                            <p className="text-sm text-gray-500">
                                {editingRefund ? 'Sesuaikan jumlah dan informasi refund' : 'Pilih transaksi dan detail item yang akan direfund'}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                        {/* Left — Main Content */}
                        <div className="lg:col-span-3 space-y-6">

                            {/* Referensi Transaksi */}
                            {!editingRefund ? (
                                <div className="card shadow-sm border border-gray-100">
                                    <div className="flex justify-between items-center mb-4">
                                        <p className="text-xs font-black uppercase text-gray-400 tracking-widest">Referensi Transaksi</p>
                                        <button onClick={() => setShowReferensiModal(true)}
                                            className="px-4 py-2 bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100 rounded-xl text-xs font-bold transition-all shadow-sm">
                                            🔍 Cari Transaksi
                                        </button>
                                    </div>
                                    {!selectedRef ? (
                                        <div className="text-center py-8 text-gray-400 border border-dashed border-gray-200 rounded-xl bg-gray-50/50 font-medium">
                                            Klik tombol <span className="text-orange-500 font-bold">Cari Transaksi</span> untuk memilih referensi
                                        </div>
                                    ) : (
                                        <div className="rounded-2xl border border-gray-100 overflow-hidden">
                                            {/* Preview Header */}
                                            <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 text-white">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <p className="text-[10px] font-black uppercase tracking-widest text-orange-100 mb-1">Referensi Terpilih</p>
                                                        <p className="font-black text-lg font-mono">{selectedRef.kodeTransaksi}</p>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 border border-white/30">
                                                            {selectedRef.statusPembayaran}
                                                        </span>
                                                        <button onClick={() => { setSelectedRef(null); setDetails([]); }}
                                                            className="p-1.5 bg-white/10 hover:bg-white/25 rounded-lg transition-all text-white text-xs font-bold">
                                                            <XMarkIcon className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Preview Body */}
                                            <div className="p-4 bg-amber-50/30 space-y-4">
                                                {/* Info Grid */}
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                                    <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                        <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Pelanggan</p>
                                                        <p className="font-bold text-gray-800 text-sm leading-tight">{selectedRef.namaPelanggan}</p>
                                                    </div>
                                                    <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                        <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Kendaraan</p>
                                                        <p className="font-bold text-gray-800 text-sm">{selectedRef.nomorPolisi}</p>
                                                        <p className="text-xs text-gray-500 mt-0.5">{selectedRef.merkKendaraan} {selectedRef.tipeKendaraan}</p>
                                                    </div>
                                                    <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                        <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Tanggal Servis</p>
                                                        <p className="font-bold text-gray-800 text-sm">{formatDate(selectedRef.tanggalServis)}</p>
                                                    </div>
                                                    <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                        <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Total Biaya</p>
                                                        <p className="font-bold text-orange-600 text-sm">{formatCurrency(selectedRef.totalBiaya)}</p>
                                                    </div>
                                                </div>

                                                {/* Item Preview */}
                                                {(selectedRef.layanan?.length > 0 || selectedRef.barang?.length > 0) && (
                                                    <div>
                                                        <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
                                                            Item Transaksi ({(selectedRef.layanan?.length || 0) + (selectedRef.barang?.length || 0)} item)
                                                        </p>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                            {selectedRef.layanan?.map((l) => (
                                                                <div key={l.id} className="bg-white border border-orange-100 rounded-xl p-3 flex justify-between items-center">
                                                                    <div>
                                                                        <p className="font-bold text-gray-900 text-sm">{l.namaLayanan}</p>
                                                                        <p className="text-[10px] text-indigo-500 font-mono font-bold uppercase">Layanan</p>
                                                                        <p className="text-xs text-gray-400 mt-0.5">1 × {formatCurrency(l.hargaLayanan || 0)}</p>
                                                                    </div>
                                                                    <p className="font-black text-gray-700 text-sm">{formatCurrency(l.hargaLayanan || 0)}</p>
                                                                </div>
                                                            ))}
                                                            {selectedRef.barang?.map((b) => (
                                                                <div key={b.id} className="bg-white border border-orange-100 rounded-xl p-3 flex justify-between items-center">
                                                                    <div>
                                                                        <p className="font-bold text-gray-900 text-sm">{b.namaBarang}</p>
                                                                        <p className="text-[10px] text-purple-500 font-mono font-bold uppercase">Barang</p>
                                                                        <p className="text-xs text-gray-400 mt-0.5">{b.jumlah} × {formatCurrency(b.hargaSatuan || 0)}</p>
                                                                    </div>
                                                                    <p className="font-black text-gray-700 text-sm">{formatCurrency(b.subtotal || 0)}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : selectedRef && (
                                /* Preview Referensi saat Edit */
                                <div className="card shadow-sm border border-gray-100">
                                    <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-3">Referensi Transaksi</p>
                                    <div className="rounded-2xl border border-gray-100 overflow-hidden">
                                        <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 text-white">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-[10px] font-black uppercase tracking-widest text-orange-100 mb-1">Referensi</p>
                                                    <p className="font-black text-lg font-mono">{editingRefund.kodeTransaksi}</p>
                                                </div>
                                                <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 border border-white/30">
                                                    {(selectedRef as Transaksi).statusPembayaran}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="p-4 bg-amber-50/30">
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                                <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                    <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Pelanggan</p>
                                                    <p className="font-bold text-gray-800 text-sm leading-tight">{(selectedRef as Transaksi).namaPelanggan}</p>
                                                </div>
                                                <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                    <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Kendaraan</p>
                                                    <p className="font-bold text-gray-800 text-sm">{(selectedRef as Transaksi).nomorPolisi}</p>
                                                    <p className="text-xs text-gray-500 mt-0.5">{(selectedRef as Transaksi).merkKendaraan}</p>
                                                </div>
                                                <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                    <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Tanggal Servis</p>
                                                    <p className="font-bold text-gray-800 text-sm">{formatDate((selectedRef as Transaksi).tanggalServis)}</p>
                                                </div>
                                                <div className="bg-white p-3 rounded-xl border border-orange-100">
                                                    <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Total Biaya</p>
                                                    <p className="font-bold text-orange-600 text-sm">{formatCurrency((selectedRef as Transaksi).totalBiaya)}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Detail Item Refund */}
                            {details.length > 0 && (
                                <div className="card shadow-sm border border-gray-100">
                                    <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-1">Detail Item Refund</p>
                                    <p className="text-xs text-amber-500 italic mb-4 font-bold">Sesuaikan jumlah item. Nol (0) berarti tidak direfund.</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {details.map((d, index) => {
                                            const subtotalItem = d.harga * d.jumlah;
                                            return (
                                                <div key={index} className="p-4 border border-gray-100 rounded-2xl bg-gray-50/50 flex flex-col gap-3">
                                                    <div className="flex justify-between items-start">
                                                        <div>
                                                            <p className="font-bold text-gray-900 uppercase text-sm">{d.namaItem}</p>
                                                            <p className="text-[10px] text-indigo-500 font-mono font-bold uppercase">{d.tipeItem}</p>
                                                            <p className="text-xs text-gray-400 mt-0.5">Harga: {formatCurrency(d.harga)}</p>
                                                        </div>
                                                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-bold text-gray-400">Qty:</span>
                                                                <input type="number" min="0" max={d.maxJumlah}
                                                                    className="w-16 px-2 py-1.5 text-center rounded-xl border border-gray-200 text-sm font-black text-indigo-700 focus:bg-white focus:ring-2 outline-none"
                                                                    value={d.jumlah}
                                                                    onChange={(e) => {
                                                                        let val = parseInt(e.target.value) || 0;
                                                                        val = Math.min(Math.max(0, val), d.maxJumlah);
                                                                        const newDet = [...details];
                                                                        newDet[index].jumlah = val;
                                                                        setDetails(newDet);
                                                                    }}
                                                                />
                                                                <span className="text-xs font-bold text-gray-400">/{d.maxJumlah}</span>
                                                            </div>
                                                            <p className="text-sm font-black text-indigo-700">{formatCurrency(subtotalItem)}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Subtotal Summary */}
                                    <div className="mt-4 pt-4 border-t border-gray-100 space-y-1.5 text-sm">
                                        <div className="flex justify-between text-gray-500">
                                            <span>Subtotal</span>
                                            <span className="font-medium">{formatCurrency(subtotalDetails)}</span>
                                        </div>
                                        {totalRefundPotongan > 0 && (
                                            <div className="flex justify-between text-red-500 font-bold">
                                                <span>Potongan</span>
                                                <span>- {formatCurrency(totalRefundPotongan)}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between font-black text-gray-900 text-base pt-1 border-t border-dashed border-gray-200 mt-1">
                                            <span>Estimasi Pengembalian</span>
                                            <span className="text-green-600">{formatCurrency(baseAmount)}</span>
                                        </div>
                                        <p className="text-[10px] text-gray-400 italic mt-2">*Final cost akan dihitung setelah pajak dibulati ke bawah</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Right — Sidebar */}
                        <div className="space-y-6">
                            <div className="card shadow-sm border border-gray-100 sticky top-6">
                                <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-4">Informasi Refund</p>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Alasan Umum</label>
                                        <textarea className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                                            rows={3} placeholder="Service tidak jadi / banyak problem..."
                                            value={alasan} onChange={e => setAlasan(e.target.value)} />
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
                                    <div>
                                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Potongan (Rp)</label>
                                        <input type="number" className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                                            value={totalRefundPotongan} onChange={e => setTotalRefundPotongan(parseInt(e.target.value) || 0)} min="0" />
                                    </div>
                                </div>
                                <div className="mt-6 pt-4 border-t border-gray-100 space-y-2">
                                    <button
                                        onClick={editingRefund ? handleEditSubmit : handleDraftSubmit}
                                        disabled={isSubmitting || !selectedRef}
                                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-indigo-200 transition-all active:scale-95 flex justify-center items-center gap-2"
                                    >
                                        {isSubmitting
                                            ? <><div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div> Menyimpan...</>
                                            : (editingRefund ? '💾 Simpan Perubahan' : 'Simpan Refund')
                                        }
                                    </button>
                                    {editingRefund && (
                                        <button onClick={() => { resetForm(); setView('list'); }}
                                            className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-2xl font-bold text-xs uppercase tracking-widest transition-all">
                                            Batal
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Review Modal (after create / edit) */}
                    {reviewRefund && (
                        <div className="modal-overlay">
                            <div className="modal-content max-w-xl shadow-2xl p-0 overflow-hidden rounded-[2rem] max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                                <div className="bg-gradient-to-br from-indigo-600 to-purple-700 p-7 text-white relative overflow-hidden">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <CheckCircleIcon className="w-10 h-10 text-white mb-2" />
                                            <h2 className="text-xl font-black text-white">
                                                {editingRefund ? 'Refund Berhasil Diperbarui!' : 'Refund Berhasil Dibuat!'}
                                            </h2>
                                            <p className="text-indigo-100 text-xs font-mono mt-1">{reviewRefund.kodeRefund || `RF-${reviewRefund.id}`}</p>
                                        </div>
                                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/20 bg-white/10 capitalize">{reviewRefund.status}</span>
                                    </div>
                                </div>
                                <div className="p-6 bg-slate-50 space-y-5">
                                    {/* Info Grid */}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                                            <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Metode</p>
                                            <p className="font-bold text-gray-800 uppercase text-sm">{reviewRefund.metodePengembalian}</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                                            <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Transaksi</p>
                                            <p className="font-bold text-gray-800 text-sm">{reviewRefund.kodeTransaksi}</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                                            <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Pelanggan</p>
                                            <p className="font-bold text-gray-800 text-sm">{reviewRefund.namaPelanggan || '-'}</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                                            <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Total Item</p>
                                            <p className="font-bold text-gray-800 text-sm">{reviewRefund.details?.length || 0} item</p>
                                        </div>
                                    </div>

                                    {/* Item List */}
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-3">Item yang Direfund</p>
                                        <div className="space-y-2">
                                            {(reviewRefund.details || []).map((d: any, idx: number) => (
                                                <div key={idx} className="flex justify-between items-center text-sm p-3 bg-white border border-gray-100 rounded-xl">
                                                    <div>
                                                        <p className="font-bold text-gray-900 uppercase">{d.namaItem}</p>
                                                        <p className="text-[10px] text-gray-500 uppercase">{d.tipeItem}</p>
                                                        <p className="text-xs text-gray-400 mt-0.5">Qty: {d.qty} × {formatCurrency(d.harga || 0)}</p>
                                                    </div>
                                                    <span className="font-bold text-gray-700">{formatCurrency(d.subtotal || 0)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Total Summary */}
                                    <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-2 text-sm">
                                        <div className="flex justify-between text-gray-500">
                                            <span>Subtotal</span>
                                            <span>{formatCurrency(reviewRefund.subTotalRefund || 0)}</span>
                                        </div>
                                        {reviewRefund.totalRefundPotongan > 0 && (
                                            <div className="flex justify-between text-red-500 font-bold">
                                                <span>Potongan</span>
                                                <span>- {formatCurrency(reviewRefund.totalRefundPotongan)}</span>
                                            </div>
                                        )}
                                        {reviewRefund.totalDiskonRefund > 0 && (
                                            <div className="flex justify-between text-red-500 font-bold">
                                                <span>Diskon</span>
                                                <span>- {formatCurrency(reviewRefund.totalDiskonRefund)}</span>
                                            </div>
                                        )}
                                        {reviewRefund.totalPajakRefund > 0 && (
                                            <div className="flex justify-between text-gray-500">
                                                <span>Pajak</span>
                                                <span>{formatCurrency(reviewRefund.totalPajakRefund)}</span>
                                            </div>
                                        )}
                                        {reviewRefund.selisihPembulatan > 0 && (
                                            <div className="flex justify-between text-amber-500 text-sm">
                                                <span>Selisih Pembulatan</span>
                                                <span className="font-medium">{formatCurrency(reviewRefund.selisihPembulatan)}</span>
                                            </div>
                                        )}
                                        <div className="pt-3 mt-1 border-t border-dashed border-gray-200 flex justify-between items-center">
                                            <span className="font-bold text-gray-900 uppercase tracking-wider">Total Pengembalian (Final)</span>
                                            <span className="text-2xl font-black text-green-600">{formatCurrency(reviewRefund.totalBiayaFinal || reviewRefund.totalRefund)}</span>
                                        </div>
                                    </div>

                                    {/* Status Selector */}
                                    <div className="bg-white border border-indigo-100 rounded-2xl p-4">
                                        <p className="text-[10px] font-black uppercase text-indigo-400 tracking-widest mb-3">Tentukan Status Akhir</p>
                                        <select className="w-full px-4 py-3 bg-indigo-50 border border-indigo-100 text-indigo-900 rounded-xl font-bold focus:ring-4 focus:ring-indigo-100 outline-none transition-all"
                                            value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)}>
                                            <option value="draft">⏳ Draft / Tertunda</option>
                                            <option value="lunas">✅ Lunas / Selesai</option>
                                        </select>
                                        {reviewStatus === 'lunas' && (
                                            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-xl">
                                                <p className="text-xs text-green-700 font-bold uppercase">Status diset ke Lunas</p>
                                                <p className="text-[10px] text-green-600 mt-1">Laporan keuangan akan disesuaikan.</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Buttons */}
                                    <div className="flex gap-3">
                                        <button onClick={() => { setReviewRefund(null); resetForm(); setView('list'); loadRefunds(1); }}
                                            className="w-1/3 py-4 bg-gray-100 text-gray-600 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition-all active:scale-95">
                                            Nanti
                                        </button>
                                        <button onClick={handleReviewConfirm} disabled={isSubmitting}
                                            className="w-2/3 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all active:scale-95 disabled:opacity-50">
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
                            <div className="modal-content max-w-3xl shadow-2xl p-0 rounded-3xl overflow-hidden" onClick={e => e.stopPropagation()}>
                                <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-6 pt-6 pb-5">
                                    <div className="flex justify-between items-center mb-4">
                                        <div>
                                            <h2 className="text-xl font-black text-white uppercase tracking-tight">Pilih Transaksi</h2>
                                            <p className="text-orange-100 text-xs mt-0.5 font-medium">Hanya menampilkan transaksi berstatus Lunas</p>
                                        </div>
                                        <button onClick={() => setShowReferensiModal(false)} className="p-2 bg-white/20 hover:bg-white/30 rounded-xl text-white transition-all">
                                            <XMarkIcon className="w-5 h-5" />
                                        </button>
                                    </div>
                                    <div className="relative">
                                        <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                        <input type="text"
                                            placeholder="Cari kode transaksi / pelanggan..."
                                            className="w-full pl-12 pr-4 py-3.5 bg-white rounded-2xl font-bold text-gray-700 focus:ring-2 focus:ring-orange-300 outline-none shadow-md"
                                            value={searchRefText}
                                            onChange={e => setSearchRefText(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="p-5 max-h-[60vh] overflow-y-auto bg-gray-50">
                                    {isLoadingReferensi ? (
                                        <div className="text-center py-12 font-bold text-gray-400">
                                            <div className="loading-spinner mx-auto mb-3"></div>
                                            Sedang mencari...
                                        </div>
                                    ) : listReferensi.length === 0 ? (
                                        <div className="text-center py-12 text-gray-400 font-medium bg-white rounded-2xl border border-dashed border-gray-200">
                                            Tidak ada referensi ditemukan
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {listReferensi.map((item: any) => (
                                                <div key={item.id}
                                                    onClick={() => handleSelectRef(item)}
                                                    className="bg-white border border-gray-200 hover:border-orange-300 hover:shadow-md hover:shadow-orange-100 rounded-2xl p-4 cursor-pointer transition-all group"
                                                >
                                                    <div className="flex justify-between items-start mb-3">
                                                        <div>
                                                            <p className="font-mono font-black text-gray-900 group-hover:text-orange-600 transition-colors text-sm">
                                                                {item.kodeTransaksi}
                                                            </p>
                                                            <p className="text-xs text-gray-500 mt-0.5">{formatDate(item.createdAt)}</p>
                                                        </div>
                                                        <span className="text-[10px] font-black uppercase tracking-widest text-orange-500 bg-orange-50 px-3 py-1 rounded-lg border border-orange-200">
                                                            Pilih
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap gap-1.5 mb-3">
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                                                            📦 {(item.barang?.length || 0) + (item.layanan?.length || 0)} item
                                                        </span>
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-green-50 text-green-700">
                                                            💰 {formatCurrency(item.totalBiaya || item.total_bayar || 0)}
                                                        </span>
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${statusColor[item.statusPembayaran] || 'bg-gray-100 text-gray-600'}`}>
                                                            {item.statusPembayaran}
                                                        </span>
                                                    </div>

                                                    <p className="text-sm font-bold text-gray-700 truncate">
                                                        👤 {item.namaPelanggan || '-'}
                                                    </p>

                                                    {(item.barang?.length > 0 || item.layanan?.length > 0) && (
                                                        <div className="mt-3 pt-3 border-t border-gray-100">
                                                            {[...(item.layanan || []), ...(item.barang || [])].slice(0, 2).map((d: any) => (
                                                                <div key={d.id} className="flex justify-between text-xs text-gray-500 py-0.5">
                                                                    <span className="font-medium truncate mr-2">
                                                                        {d.namaLayanan || d.namaBarang}
                                                                        <span className="text-gray-400"> ×{d.jumlah || 1}</span>
                                                                    </span>
                                                                    <span className="font-bold shrink-0">{formatCurrency(d.hargaLayanan || d.subtotal || 0)}</span>
                                                                </div>
                                                            ))}
                                                            {(item.barang?.length || 0) + (item.layanan?.length || 0) > 2 && (
                                                                <p className="text-[10px] text-gray-400 mt-1.5">+{(item.barang?.length || 0) + (item.layanan?.length || 0) - 2} item lainnya...</p>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <Toast />
                </div>
            </Layout>
        </ProtectedRoute>
    );
}
