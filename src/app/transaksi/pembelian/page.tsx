'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { pembelianApi, supplierApi, barangApi } from '@/lib/api';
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

interface Pembelian {
    id: number;
    kodePembelian: string;
    supplierId: number;
    supplierNama: string;
    tanggalPembelian: string;
    subtotal: number;
    diskon: number;
    pajak: number;
    pembulatan: number;
    finalTotal: number;
    totalPembelian: number;
    statusPembelian: string; // 'draft', 'lunas'
    keterangan: string;
    persentasePajak: number;
    nilaiPajak: number;
    createdAt: string;
    updatedAt: string;
    details: PembelianDetailItem[];
}

interface PembelianDetailItem {
    id: number;
    barangId: number;
    namaBarangSnapshot: string;
    hargaBeli: number;
    jumlah: number;
    subtotal: number;
    hargaBarangSnapshot: number;
}

interface Supplier {
    id: number;
    nama: string;
    noHp?: string;
    alamat?: string;
    email?: string;
    status: string;
}

interface Pelanggan {
    id: number;
    nama_pelanggan: string;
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

interface BarangData {
    id: number;
    namaBarang: string;
    kodeBarang: string;
    hargaBeli: number;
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

// Form item types
interface FormBarang {
    barangId: number;
    namaBarang: string;
    hargaBeli: number;
    stok: number;
    satuan: string;
    jumlah: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

type PageView = 'list' | 'form';

export default function beliPage() {
    const [view, setView] = useState<PageView>('list');
    const [editingPembelian, setEditingPembelian] = useState<Pembelian | null>(null);

    // List state
    const [pembelianList, setPembelianList] = useState<Pembelian[]>([]);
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
    const [detailPembelian, setDetailPembelian] = useState<Pembelian | null>(null);

    // Form master data
    const [supplierList, setSupplierList] = useState<Supplier[]>([]);
    const [barangMaster, setBarangMaster] = useState<BarangData[]>([]);

    // Form state
    const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
    const [formBarang, setFormBarang] = useState<FormBarang[]>([]);
    const [diskon, setDiskon] = useState(0);
    const [statusPembelian, setStatusPembelian] = useState('draft');
    const [keterangan, setKeterangan] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Review modal after create
    const [reviewPembelian, setReviewPembelian] = useState<Pembelian | null>(null);
    const [reviewStatus, setReviewStatus] = useState('draft');
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    // Modal state
    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [showBarangModal, setShowBarangModal] = useState(false);
    const [supplierSearch, setSupplierSearch] = useState('');
    const [barangSearch, setBarangSearch] = useState('');
    const [supplierLoading, setSupplierLoading] = useState(false);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // ─── Load List ─────────────────────────────────────────────────────────────

    const loadPembelian = useCallback(async (page = 1) => {
        try {
            setIsLoading(true);
            setError('');
            const res = await pembelianApi.getAll({
                page,
                perPage: 10,
                search: searchTerm,
                status: statusFilter,
                startDate: startDate,
                endDate: endDate
            });
            const resData = (res as any)?.data;
            setPembelianList(resData?.data ?? []);
            setPagination({
                currentPage: resData?.currentPage ?? page,
                perPage: resData?.perPage ?? 10,
                totalPages: resData?.totalPages ?? 1,
                totalItems: resData?.totalItems ?? 0,
                hasNext: resData?.hasNext ?? false,
                hasPrevious: resData?.hasPrevious ?? false,
            });
        } catch (err: any) {
            setError(err.message || 'Gagal memuat data pembelian');
        } finally {
            setIsLoading(false);
        }
    }, [searchTerm, statusFilter, startDate, endDate]);

    useEffect(() => { loadPembelian(1); }, [loadPembelian]);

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

    const loadSupplier = async (search = '') => {
        try {
            setSupplierLoading(true);
            const res = await supplierApi.getAll({ search, page: 1, perPage: 20 } as any);
            const data = (res as any);
            if (data?.status) {
                const list = data.data?.data ?? data.data ?? [];
                setSupplierList(list);
            }
        } catch (err) { console.error('Failed to load supplier', err); }
        finally { setSupplierLoading(false); }
    };

    useEffect(() => {
        const t = setTimeout(() => loadSupplier(supplierSearch), 500);
        return () => clearTimeout(t);
    }, [supplierSearch]);

    // ─── Form helpers ──────────────────────────────────────────────────────────

    const resetForm = () => {
        setSelectedSupplier(null);
        setFormBarang([]);
        setDiskon(0);
        setStatusPembelian('draft');
        setKeterangan('');
        setEditingPembelian(null);
        setError('');
    };

    const openCreate = async () => {
        resetForm();
        await loadMasterData();
        setView('form');
    };

    const openEdit = async (item: Pembelian) => {
        resetForm();
        await loadMasterData();
        setEditingPembelian(item);
        setDiskon(item.diskon);
        setStatusPembelian(item.statusPembelian);
        setKeterangan(item.keterangan || '');
        // Restore barang
        setFormBarang(item.details.map(d => ({
            barangId: d.barangId,
            namaBarang: d.namaBarangSnapshot,
            hargaBeli: d.hargaBeli,
            satuan: '',
            stok: d.id, // Placeholder
            jumlah: d.jumlah,
        })));
        setView('form');
    };

    const subtotalBarang = formBarang.reduce((s, b) => s + b.hargaBeli * b.jumlah, 0);

    // ─── Submit ────────────────────────────────────────────────────────────────

    const handleSubmit = async () => {
        if (!editingPembelian && !selectedSupplier) {
            setError('Pilih supplier terlebih dahulu'); return;
        }
        if (formBarang.length === 0) {
            setError('Tambahkan minimal satu barang'); return;
        }

        setIsSubmitting(true); setError(''); setSuccess('');
        try {
            const payload = {
                supplierId: editingPembelian?.supplierId ?? selectedSupplier!.id,
                diskon,
                statusPembelian,
                keterangan,
                details: formBarang.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
            };

            if (editingPembelian) {
                const res = await pembelianApi.update({ id: editingPembelian.id, ...payload });
                const updated = (res as any)?.data as Pembelian || editingPembelian;
                setReviewPembelian(updated);
                setReviewStatus(updated.statusPembelian || 'draft');
                setSuccess('Pembelian berhasil diperbarui');
                setView('list');
                resetForm();
                await loadPembelian(1);
            } else {
                const res = await pembelianApi.create(payload);
                const created = (res as any)?.data as Pembelian;
                setReviewPembelian(created);
                setReviewStatus(created.statusPembelian || 'draft');
                setSuccess('Pembelian berhasil dibuat');
                setView('list');
                resetForm();
                await loadPembelian(1);
            }
        } catch (err: any) {
            setError(err.message || 'Terjadi kesalahan');
        } finally {
            setIsSubmitting(false);
        }
    };

    // ─── Confirm status from review modal ──────────────────────────────────────

    const handleConfirmStatus = async () => {
        if (!reviewPembelian) return;
        setIsUpdatingStatus(true);
        try {
            await pembelianApi.update({
                id: reviewPembelian.id,
                supplierId: reviewPembelian.supplierId,
                diskon: reviewPembelian.diskon,
                statusPembelian: reviewStatus,
                keterangan: reviewPembelian.keterangan,
                details: reviewPembelian.details.map(d => ({ barangId: d.barangId, jumlah: d.jumlah, hargaBeli: d.hargaBeli })),
            });
            setSuccess(`Pembelian berhasil diperbarui ke "${reviewStatus}"`);
            setReviewPembelian(null);
            await loadPembelian(1);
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
            await pembelianApi.delete(deleteConfirmId);
            setSuccess('Pembelian berhasil dihapus');
            setDeleteConfirmId(null);
            await loadPembelian(pagination.currentPage);
        } catch (err: any) {
            setError(err.message || 'Gagal menghapus pembelian');
            setDeleteConfirmId(null);
        } finally { setIsDeleting(false); }
    };

    const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
    const formatDate = (s: string) => s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

    const statusPembelianColor: Record<string, string> = {
        lunas: 'bg-green-100 text-green-700',
        draft: 'bg-gray-100 text-gray-600'
    };

    // ─── Render: List View ─────────────────────────────────────────────────────

    if (view === 'list') {
        return (
            <ProtectedRoute>
                <Layout>
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Pembelian Barang</h1>
                                <p className="text-gray-600">Daftar semua pembelian ke supplier</p>
                            </div>
                            <button onClick={openCreate} className="btn-primary flex items-center">
                                <PlusIcon className="h-5 w-5 mr-2" />
                                Pembelian Baru
                            </button>
                        </div>

                        {/* Filter */}
                        <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div className="relative md:col-span-2">
                                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                <input type="text" placeholder="Cari kode pembelian atau supplier..." className="input-field pl-10"
                                    value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
                            </div>
                            <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
                                <select className="input-field md:w-1/3" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                                    <option value="">Semua Status</option>
                                    <option value="draft">Draft</option>
                                    <option value="lunas">Lunas</option>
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
                                    <p className="text-gray-600">Memuat data pembelian...</p>
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-gray-200">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="table-header">Kode / Tanggal</th>
                                                    <th className="table-header">Supplier</th>
                                                    <th className="table-header">Total</th>
                                                    <th className="table-header">Status</th>
                                                    <th className="table-header">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white divide-y divide-gray-200">
                                                {pembelianList.length === 0 ? (
                                                    <tr><td colSpan={5} className="table-cell text-center py-8 text-gray-500">
                                                        {searchTerm ? 'Tidak ada pembelian ditemukan' : 'Belum ada data pembelian'}
                                                    </td></tr>
                                                ) : pembelianList.map(item => (
                                                    <tr key={item.id} className="hover:bg-gray-50">
                                                        <td className="table-cell">
                                                            <div className="font-mono text-sm font-medium text-gray-900">{item.kodePembelian}</div>
                                                            <div className="text-xs text-gray-500">{formatDate(item.tanggalPembelian)}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="text-sm font-medium text-gray-900">{item.supplierNama}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="font-semibold text-green-600">{formatCurrency(item.finalTotal)}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusPembelianColor[item.statusPembelian] ?? 'bg-gray-100 text-gray-600'}`}>
                                                                {item.statusPembelian}
                                                            </span>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="flex space-x-2">
                                                                <button onClick={() => setDetailPembelian(item)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg" title="Detail">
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
                                                <button onClick={() => loadPembelian(pagination.currentPage - 1)} disabled={!pagination.hasPrevious}
                                                    className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50">← Prev</button>
                                                <button onClick={() => loadPembelian(pagination.currentPage + 1)} disabled={!pagination.hasNext}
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
                                <p className="text-gray-600 mb-6">Apakah Anda yakin ingin menghapus pembelian ini?</p>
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

                    {/* Review Modal */}
                    {reviewPembelian && (
                        <div className="modal-overlay">
                            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto">
                                <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-xl font-bold text-gray-900">Pembelian Berhasil Dibuat</h2>
                                            <p className="text-sm text-gray-500 font-mono mt-0.5">{reviewPembelian.kodePembelian}</p>
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusPembelianColor[reviewPembelian.statusPembelian]}`}>
                                            {reviewPembelian.statusPembelian}
                                        </span>
                                    </div>
                                </div>

                                <div className="bg-blue-50 rounded-lg p-3 mb-4">
                                    <p className="font-semibold text-blue-900">{reviewPembelian.supplierNama}</p>
                                    <p className="text-sm text-blue-700">Tanggal: {formatDate(reviewPembelian.tanggalPembelian)}</p>
                                </div>

                                <div className="mb-4">
                                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Barang</h4>
                                    <div className="space-y-1">
                                        {reviewPembelian.details.map(d => (
                                            <div key={d.id} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                                                <div>
                                                    <span className="font-medium text-gray-900">{d.namaBarangSnapshot}</span>
                                                    <span className="text-gray-500 ml-2 text-xs">× {d.jumlah}</span>
                                                </div>
                                                <span className="font-medium text-gray-700">{formatCurrency(d.subtotal)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="border border-gray-200 rounded-lg p-3 mb-4 space-y-1.5 text-sm">
                                    <div className="flex justify-between text-gray-600">
                                        <span>Subtotal</span><span>{formatCurrency(reviewPembelian.subtotal)}</span>
                                    </div>
                                    <div className="flex justify-between text-red-600">
                                        <span>Diskon</span><span>- {formatCurrency(reviewPembelian.diskon)}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600">
                                        <span>Pajak ({reviewPembelian.persentasePajak}%)</span><span>{formatCurrency(reviewPembelian.nilaiPajak)}</span>
                                    </div>
                                    <div className="flex justify-between font-semibold text-gray-700">
                                        <span>Total</span><span>{formatCurrency(reviewPembelian.totalPembelian)}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-600 italic">
                                        <span>Pembulatan</span><span>{formatCurrency(reviewPembelian.pembulatan)}</span>
                                    </div>
                                    <hr />
                                    <div className="flex justify-between font-bold text-lg">
                                        <span>Total Pembelian</span><span className="text-green-600">{formatCurrency(reviewPembelian.finalTotal)}</span>
                                    </div>
                                </div>

                                <div className="mb-5">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Status Pembelian</label>
                                    <select className="input-field" value={reviewStatus} onChange={e => setReviewStatus(e.target.value)}>
                                        <option value="draft">Draft</option>
                                        <option value="lunas">Lunas</option>
                                    </select>
                                </div>

                                <div className="sticky bottom-0 bg-white pt-3 border-t border-gray-200 flex flex-col sm:flex-row justify-end gap-2">
                                    <button onClick={() => setReviewPembelian(null)} className="btn-secondary w-full sm:w-auto" disabled={isUpdatingStatus}>
                                        Tutup
                                    </button>
                                    <button onClick={handleConfirmStatus} disabled={isUpdatingStatus}
                                        className="w-full sm:w-auto px-4 py-2 rounded-lg text-white font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-50">
                                        {isUpdatingStatus ? 'Memperbarui...' : 'Konfirmasi Status'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Detail View Modal */}
                    {detailPembelian && (
                        <div className="modal-overlay" onClick={() => setDetailPembelian(null)}>
                            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                                <div className="flex items-center justify-between border-b pb-3 mb-4 sticky top-0 bg-white">
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900">Detail Pembelian</h2>
                                        <p className="text-sm font-mono text-gray-500">{detailPembelian.kodePembelian}</p>
                                    </div>
                                    <button onClick={() => setDetailPembelian(null)} className="text-gray-400 hover:text-gray-600">×</button>
                                </div>

                                <div className="bg-blue-50 rounded-lg p-3 mb-4">
                                    <p className="font-semibold text-blue-900">{detailPembelian.supplierNama}</p>
                                    <p className="text-sm text-blue-700">Tanggal: {formatDate(detailPembelian.tanggalPembelian)}</p>
                                    <p className="text-sm text-blue-800 mt-1">Status: <span className="font-semibold capitalize">{detailPembelian.statusPembelian}</span></p>
                                </div>

                                <div className="mb-4">
                                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Item Barang</h4>
                                    <div className="space-y-1">
                                        {detailPembelian.details?.map(d => (
                                            <div key={d.id} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                                                <div>
                                                    <span className="font-medium text-gray-900">{d.namaBarangSnapshot}</span>
                                                    <span className="text-gray-500 ml-2 text-xs">× {d.jumlah}</span>
                                                </div>
                                                <span className="font-medium text-gray-700">{formatCurrency(d.subtotal)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="border border-gray-200 rounded-lg p-3 space-y-1.5 text-sm mb-4">
                                    <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{formatCurrency(detailPembelian.subtotal)}</span></div>
                                    <div className="flex justify-between text-red-600"><span>Diskon</span><span>- {formatCurrency(detailPembelian.diskon)}</span></div>
                                    <div className="flex justify-between text-gray-600"><span>Pajak ({detailPembelian.persentasePajak}%)</span><span>{formatCurrency(detailPembelian.nilaiPajak)}</span></div>
                                    <div className="flex justify-between text-gray-600"><span>Total Asli</span><span>{formatCurrency(detailPembelian.totalPembelian)}</span></div>
                                    <div className="flex justify-between text-gray-600 italic"><span>Pembulatan</span><span>{formatCurrency(detailPembelian.pembulatan)}</span></div>
                                    <hr />
                                    <div className="flex justify-between font-bold text-lg"><span>Final Total</span><span className="text-green-600">{formatCurrency(detailPembelian.finalTotal)}</span></div>
                                </div>

                                {detailPembelian.keterangan && (
                                    <div className="mb-4">
                                        <h4 className="text-sm font-semibold text-gray-700 mb-1">Keterangan</h4>
                                        <p className="text-sm text-gray-600 p-2 bg-gray-50 rounded">{detailPembelian.keterangan}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Toast */}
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
                    {/* </div> */}
                </Layout>
            </ProtectedRoute>
        );
    }

    // ─── Render: Form View ─────────────────────────────────────────────────────

    const filteredBarang = barangMaster.filter(b => b.namaBarang.toLowerCase().includes(barangSearch.toLowerCase()));
    const filteredSupplier = supplierList;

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
                            <h1 className="text-2xl font-bold text-gray-900">{editingPembelian ? 'Edit Pembelian' : 'Pembelian Baru'}</h1>
                            <p className="text-gray-600">{editingPembelian ? `Kode: ${editingPembelian.kodePembelian}` : 'Buat pembelian barang baru'}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Left: Selections */}
                        <div className="lg:col-span-2 space-y-4">

                            {/* Supplier */}
                            {!editingPembelian && (
                                <div className="card shadow-sm border border-gray-100">
                                    <div className="flex justify-between items-center mb-3">
                                        <h3 className="font-semibold text-gray-900">Supplier</h3>
                                        <button onClick={() => { loadSupplier(); setShowSupplierModal(true); }} className="btn-primary text-sm flex items-center">
                                            <UserCircleIcon className="h-4 w-4 mr-1" /> Pilih Supplier
                                        </button>
                                    </div>
                                    {selectedSupplier ? (
                                        <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 relative group transition-all hover:bg-blue-100/50">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-bold text-blue-900 text-lg">{selectedSupplier.nama}</p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="text-sm text-blue-700 bg-blue-200/50 px-2 py-0.5 rounded text-xs font-medium">
                                                            Kontak: {selectedSupplier.noHp}
                                                        </span>
                                                        {selectedSupplier.alamat && (
                                                            <span className="text-sm text-blue-700 bg-blue-200/50 px-2 py-0.5 rounded text-xs font-medium truncate max-w-[200px]">
                                                                {selectedSupplier.alamat}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <button onClick={() => setSelectedSupplier(null)}
                                                    className="p-1.5 text-blue-400 hover:text-red-500 hover:bg-white rounded-lg transition-colors shadow-sm">
                                                    <TrashIcon className="h-5 w-5" />
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-center py-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                                            <div className="bg-gray-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
                                                <UserCircleIcon className="h-6 w-6 text-gray-400" />
                                            </div>
                                            <p className="text-gray-500 text-sm font-medium">Pilih supplier untuk memulai pembelian</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {editingPembelian && (
                                <div className="card bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-white p-2 rounded-lg shadow-sm">
                                            <UserCircleIcon className="h-6 w-6 text-blue-600" />
                                        </div>
                                        <div>
                                            <p className="text-xs text-blue-600 font-bold uppercase tracking-wider">Supplier</p>
                                            <p className="font-bold text-blue-900 text-xl">{editingPembelian.supplierNama}</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Barang */}
                            <div className="card shadow-sm border border-gray-100">
                                <div className="flex justify-between items-center mb-4">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-gray-900">Daftar Barang</h3>
                                        <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-xs font-bold">
                                            {formBarang.length} Item
                                        </span>
                                    </div>
                                    <button onClick={() => setShowBarangModal(true)}
                                        className="btn-primary text-sm flex items-center bg-indigo-600 hover:bg-indigo-700 shadow-md transform active:scale-95 transition-all">
                                        <PlusIcon className="h-4 w-4 mr-1.5" /> Tambah Barang
                                    </button>
                                </div>

                                {formBarang.length === 0 ? (
                                    <div className="text-center py-12 bg-gray-50/50 rounded-xl border-2 border-dashed border-gray-100">
                                        <p className="text-gray-400 text-sm font-medium">Keranjang pembelian masih kosong</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {formBarang.map((b, idx) => (
                                            <div key={idx} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                                                <div className="flex-1">
                                                    <p className="font-bold text-gray-900">{b.namaBarang}</p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                                            @ {formatCurrency(b.hargaBeli)}
                                                        </span>
                                                        {b.satuan && (
                                                            <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                                                Satuan: {b.satuan}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center space-x-4">
                                                    <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-200">
                                                        <button onClick={() => {
                                                            const newJml = Math.max(1, b.jumlah - 1);
                                                            setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                                                        }} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-indigo-600 transition-colors">-</button>
                                                        <input type="number" min="1" value={b.jumlah}
                                                            onChange={e => {
                                                                const newJml = Math.max(1, parseInt(e.target.value) || 1);
                                                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                                                            }}
                                                            className="w-12 bg-transparent text-center font-bold text-gray-900 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                                                        <button onClick={() => {
                                                            const newJml = b.jumlah + 1;
                                                            setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                                                        }} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-indigo-600 transition-colors">+</button>
                                                    </div>
                                                    <div className="w-32 text-right">
                                                        <span className="text-sm font-bold text-indigo-600">{formatCurrency(b.hargaBeli * b.jumlah)}</span>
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
                            {/* Ringkasan */}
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
                                        <span>Total Item</span>
                                        <span className="text-gray-900 font-bold">{formatCurrency(subtotalBarang)}</span>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Diskon Tambahan (Rp)</label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">IDR</span>
                                            <input type="number" min="0" value={diskon}
                                                onChange={e => setDiskon(parseInt(e.target.value) || 0)}
                                                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-right font-bold text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all" placeholder="0" />
                                        </div>
                                    </div>

                                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-[11px] leading-relaxed text-blue-700 font-medium">
                                        <div className="flex gap-2">
                                            <svg className="h-4 w-4 shrink-0 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            <span>
                                                Pajak dan pembulatan akan dihitung secara otomatis oleh sistem setelah data disimpan.
                                            </span>
                                        </div>
                                    </div>

                                    {editingPembelian && (
                                        <div className="bg-white border-2 border-indigo-50 rounded-xl p-4 space-y-3 mt-2 shadow-sm animate-fade-in">
                                            <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Detail Terakhir</span>
                                                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase ${statusPembelianColor[editingPembelian.statusPembelian] ?? 'bg-gray-100 text-gray-600'}`}>
                                                    {editingPembelian.statusPembelian}
                                                </span>
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-xs font-medium">
                                                    <span className="text-gray-500">Subtotal</span>
                                                    <span className="text-gray-900">{formatCurrency(editingPembelian.subtotal)}</span>
                                                </div>
                                                <div className="flex justify-between text-xs font-medium">
                                                    <span className="text-gray-500">Diskon</span>
                                                    <span className="text-red-500">- {formatCurrency(editingPembelian.diskon)}</span>
                                                </div>
                                                <div className="flex justify-between text-xs font-medium">
                                                    <span className="text-gray-500">Pajak ({editingPembelian.persentasePajak || 0}%)</span>
                                                    <span className="text-gray-900">{formatCurrency(editingPembelian.nilaiPajak || 0)}</span>
                                                </div>
                                                <div className="flex justify-between text-xs font-medium">
                                                    <span className="text-gray-500">Total</span>
                                                    <span className="text-gray-900">{formatCurrency(editingPembelian.totalPembelian)}</span>
                                                </div>
                                                <div className="flex justify-between text-xs font-medium italic">
                                                    <span className="text-gray-500">Pembulatan</span>
                                                    <span className="text-gray-900">{formatCurrency(editingPembelian.pembulatan || 0)}</span>
                                                </div>
                                                <div className="pt-2 border-t border-dashed border-gray-100 flex justify-between items-center">
                                                    <span className="text-xs font-bold text-indigo-600">Final Total</span>
                                                    <span className="text-sm font-bold text-indigo-600">{formatCurrency(editingPembelian.finalTotal)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Info Pembelian */}
                            <div className="card space-y-4 shadow-sm">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                    <span className="bg-emerald-100 p-1.5 rounded-lg">
                                        <svg className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                    </span>
                                    Status & Catatan
                                </h3>
                                {/* <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Status Pembelian</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {['draft', 'lunas'].map((s) => (
                                            <button key={s}
                                                onClick={() => setStatusPembelian(s as any)}
                                                className={`py-2 px-3 rounded-lg text-xs font-bold capitalize transition-all border ${statusPembelian === s ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                </div> */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">Keterangan Internal</label>
                                    <textarea className="input-field resize-none bg-gray-50 border-gray-200 focus:bg-white text-sm" rows={3} placeholder="Catatan tambahan..." value={keterangan} onChange={e => setKeterangan(e.target.value)} />
                                </div>
                            </div>

                            <button onClick={handleSubmit} disabled={isSubmitting}
                                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transform active:scale-95 transition-all text-center flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                                {isSubmitting ? (
                                    <>
                                        <div className="loading-spinner h-5 w-5 border-white border-b-transparent"></div>
                                        <span>Memproses...</span>
                                    </>
                                ) : (
                                    <>
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span>{editingPembelian ? 'Simpan Perubahan' : 'Selesaikan Pembelian'}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Supplier Modal */}
                {showSupplierModal && (
                    <div className="modal-overlay animate-fade-in" onClick={() => setShowSupplierModal(false)}>
                        <div className="modal-content max-w-lg rounded-2xl shadow-2xl p-0 overflow-hidden" onClick={e => e.stopPropagation()}>
                            <div className="p-6 bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
                                <h2 className="text-xl font-bold mb-1">Pilih Supplier</h2>
                                <p className="text-white/80 text-xs">Cari dan pilih supplier penyedia barang</p>
                                <div className="relative mt-4">
                                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                    <input type="text" placeholder="Masukkan nama supplier..." className="w-full pl-10 pr-4 py-3 bg-white text-gray-900 border-none rounded-xl text-sm focus:ring-2 focus:ring-white/50"
                                        value={supplierSearch} onChange={e => setSupplierSearch(e.target.value)} />
                                </div>
                            </div>
                            <div className="p-4 max-h-[400px] overflow-y-auto bg-gray-50/50">
                                {supplierLoading ? (
                                    <div className="flex flex-col items-center justify-center py-12">
                                        <div className="loading-spinner h-8 w-8 text-indigo-500 mb-2"></div>
                                        <p className="text-gray-500 text-xs font-medium">Mencari supplier...</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2">
                                        {filteredSupplier.map(s => (
                                            <div key={s.id} onClick={() => { setSelectedSupplier(s); setShowSupplierModal(false); }}
                                                className="group p-4 bg-white border border-gray-100 rounded-xl hover:border-indigo-200 hover:shadow-md transition-all cursor-pointer">
                                                <div className="flex justify-between items-center">
                                                    <div>
                                                        <p className="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors uppercase">{s.nama}</p>
                                                        <div className="flex gap-2 mt-1">
                                                            <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded font-bold uppercase">{s.noHp}</span>
                                                            <span className="text-[10px] bg-blue-50 text-blue-500 px-2 py-0.5 rounded font-bold uppercase truncate max-w-[150px]">{s.alamat || 'No Address'}</span>
                                                        </div>
                                                    </div>
                                                    <div className="bg-gray-50 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                                                        <PlusIcon className="h-4 w-4 text-indigo-500" />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                        {filteredSupplier.length === 0 && (
                                            <div className="text-center py-12">
                                                <div className="bg-gray-100 h-12 w-12 rounded-full flex items-center justify-center mx-auto mb-3">
                                                    <svg className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                    </svg>
                                                </div>
                                                <p className="text-gray-500 text-sm font-bold">Supplier tidak ditemukan</p>
                                                <p className="text-gray-400 text-xs mt-1">Pastikan nama supplier yang anda cari sudah benar</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Barang Modal */}
                {showBarangModal && (
                    <div className="modal-overlay animate-fade-in" onClick={() => setShowBarangModal(false)}>
                        <div className="modal-content max-w-2xl rounded-2xl shadow-2xl p-0 overflow-hidden" onClick={e => e.stopPropagation()}>
                            <div className="p-6 bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                                <div className="flex justify-between items-center mb-4">
                                    <div>
                                        <h2 className="text-xl font-bold mb-1">Daftar Katalog Barang</h2>
                                        <p className="text-white/80 text-xs">Pilih barang yang masuk dalam pembelian ini</p>
                                    </div>
                                    <button onClick={() => setShowBarangModal(false)} className="bg-white/10 p-2 rounded-lg hover:bg-white/20 transition-colors">
                                        <XMarkIcon className="h-5 w-5" />
                                    </button>
                                </div>
                                <div className="relative mt-2">
                                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                    <input type="text" placeholder="Masukkan kode atau nama barang..." className="w-full pl-10 pr-4 py-3 bg-white text-gray-900 border-none rounded-xl text-sm focus:ring-2 focus:ring-white/50"
                                        value={barangSearch} onChange={e => setBarangSearch(e.target.value)} />
                                </div>
                            </div>
                            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto bg-gray-50/50">
                                {filteredBarang.map(b => {
                                    const existing = formBarang.find(fb => fb.barangId === b.id);
                                    return (
                                        <div key={b.id} className={`group p-4 bg-white border rounded-xl shadow-sm transition-all flex flex-col relative ${existing ? 'border-emerald-500 ring-1 ring-emerald-500 ring-offset-2' : 'border-gray-100 hover:border-emerald-200'}`}>
                                            {existing && (
                                                <div className="absolute top-2 right-2 flex gap-1">
                                                    <span className="bg-emerald-500 text-white p-1 rounded-lg">
                                                        <CheckCircleIcon className="h-4 w-4" />
                                                    </span>
                                                </div>
                                            )}
                                            <div className="mb-3">
                                                <p className="font-bold text-gray-900 group-hover:text-emerald-600 transition-colors uppercase leading-tight line-clamp-2">{b.namaBarang}</p>
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                    <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-1 rounded font-bold uppercase">Stok: {b.stok} {b.satuanNama}</span>
                                                    <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-1 rounded font-bold">Beli: {formatCurrency(b.hargaBeli)}</span>
                                                </div>
                                            </div>
                                            <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between gap-2">
                                                <div className="flex items-center bg-gray-100 p-1 rounded-lg border border-gray-200">
                                                    <input type="number" min="1" defaultValue="1" id={`jml-${b.id}`}
                                                        className="w-16 bg-transparent text-center font-bold text-gray-900 focus:outline-none text-xs" />
                                                </div>
                                                <button onClick={() => {
                                                    const el = document.getElementById(`jml-${b.id}`) as HTMLInputElement;
                                                    const jumlah = parseInt(el?.value) || 1;
                                                    if (existing) {
                                                        setFormBarang(prev => prev.map(x => x.barangId === b.id ? { ...x, jumlah: x.jumlah + jumlah } : x));
                                                    } else {
                                                        setFormBarang(prev => [...prev, {
                                                            barangId: b.id, namaBarang: b.namaBarang,
                                                            hargaBeli: b.hargaBeli, stok: b.stok, satuan: b.satuanNama, jumlah,
                                                        }]);
                                                    }
                                                    setError('');
                                                }} className={`text-xs px-4 py-2 font-bold rounded-lg transition-all shadow-sm active:scale-95 ${existing ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                                                    {existing ? 'Tambah Lagi' : 'Pilih Barang'}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {filteredBarang.length === 0 && (
                                    <div className="col-span-full text-center py-16">
                                        <div className="bg-gray-100 h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <svg className="h-8 w-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                            </svg>
                                        </div>
                                        <p className="text-gray-600 font-bold">Katalog Barang Kosong</p>
                                        <p className="text-gray-400 text-xs mt-1">Coba gunakan kata kunci pencarian lain</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
                {/* Toast */}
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