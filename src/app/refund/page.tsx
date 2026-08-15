'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { refundApi, transaksiApi, masterDataApi, promoApi, cabangApi, perusahaanApi, akunKasApi } from '@/lib/api';
import type { AkunKas } from '@/types/kas';
import { useAuth } from '@/contexts/AuthContext';
import { Transaksi } from '@/lib/types';
import {
    PlusIcon,
    TrashIcon,
    EyeIcon,
    PencilIcon,
    CheckCircleIcon,
    XMarkIcon,
    MagnifyingGlassIcon,
    PrinterIcon,
    WhatsAppIcon
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import { PrintData } from '@/lib/thermal-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';
import { buildTagihanMessage } from '@/lib/whatsapp';
import WhatsAppModal from '@/components/WhatsAppModal';
import Modal from '@/components/ui/Modal';
import AppSelect from '@/components/ui/AppSelect';

const formatCurrency = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

const formatDate = (s: string | null) =>
    s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

const formatDurasi = (minutes?: number | null) => {
    const m = minutes ?? 0;
    if (m <= 0) return '-';
    const jam = Math.floor(m / 60);
    const menit = m % 60;
    if (jam === 0) return `${menit} menit`;
    if (menit === 0) return `${jam} jam`;
    return `${jam} jam ${menit} menit`;
};

const statusColor: Record<string, string> = {
    lunas: 'bg-green-100 text-green-700',
    selesai: 'bg-green-100 text-green-700',
    draft: 'bg-orange-100 text-orange-700',
    batal: 'bg-red-100 text-red-700',
};

export default function RefundPage() {
    // Header struk (nama/alamat/telepon perusahaan & cabang) untuk dicetak — mirror Transaksi.
    const { user, hasPermission } = useAuth();
    const canCreate = hasPermission('REFUND_CREATE');
    const [merchantHeader, setMerchantHeader] = useState<PrintData['merchant']>();

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                if (user?.cabangId) {
                    const res = await cabangApi.getById(user.cabangId);
                    const d = res.data as any;
                    // Logo tersimpan di perusahaan, bukan cabang — ambil terpisah bila ada.
                    let logo: string | undefined;
                    if (user?.perusahaanId) {
                        try {
                            const pres = await perusahaanApi.getById(user.perusahaanId);
                            logo = (pres.data as any)?.logo || undefined;
                        } catch { /* logo opsional */ }
                    }
                    if (!cancelled && res.status && d) {
                        setMerchantHeader({
                            nama: d.nama_perusahaan || user.namaPerusahaan || 'BENGKEL',
                            cabang: d.nama_cabang || undefined,
                            alamat: d.alamat || undefined,
                            telepon: d.telepon || undefined,
                            logo,
                        });
                    }
                } else if (user?.perusahaanId) {
                    const res = await perusahaanApi.getById(user.perusahaanId);
                    const d = res.data as any;
                    if (!cancelled && res.status && d) {
                        setMerchantHeader({
                            nama: d.nama_perusahaan || d.namaPerusahaan || user.namaPerusahaan || 'BENGKEL',
                            alamat: d.alamat || undefined,
                            telepon: d.telepon || undefined,
                            logo: d.logo || undefined,
                        });
                    }
                }
            } catch {
                // silent — header opsional, fallback ke default di printer
            }
        })();
        return () => { cancelled = true; };
    }, [user?.cabangId, user?.perusahaanId]); // eslint-disable-line react-hooks/exhaustive-deps

    const [view, setView] = useState<'list' | 'form'>('list');
    const [refundList, setRefundList] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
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
    const [akunKasId, setAkunKasId] = useState<number | null>(null);
    const [akunBankList, setAkunBankList] = useState<AkunKas[]>([]);
    const [totalRefundPotongan, setTotalRefundPotongan] = useState(0);
    const [persenRefundPotongan, setPersenRefundPotongan] = useState(0);
    const [details, setDetails] = useState<any[]>([]);
    // Konfigurasi tarif (pajak%) + flag refund pertama — untuk kalkulasi total realtime (mirror TransaksiRefundService).
    const [tarif, setTarif] = useState({ pajakPersen: 0 });
    const [isFirstRefund, setIsFirstRefund] = useState(true);
    // Snapshot promo transaksi asal (untuk potongan promo proporsional sesuai jenis/target).
    const [promoInfo, setPromoInfo] = useState<{ promoId: number; nama: string; nominalPromo: number; types: string[]; isAll: boolean } | null>(null);

    const [reviewRefund, setReviewRefund] = useState<any>(null);
    const [reviewStatus, setReviewStatus] = useState('draft');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

    // Printer thermal (hook bersama — mirror transaksi)
    const printer = useThermalPrinter();

    const buildPrintData = (target: any): PrintData => ({
        kode_transaksi: target.kodeRefund || `RF-${target.id}`,
        tanggal_transaksi: target.createdAt || new Date().toISOString(),
        merchant: merchantHeader,
        judul_struk: 'STRUK REFUND',
        label_pihak: 'Pelanggan',
        pelanggan: { nama: target.namaPelanggan || '-' },
        items: (target.details || []).map((d: any) => ({
            nama_barang: `[REFUND${d.tipeItem === 'layanan' ? ' • LAYANAN' : ' • BARANG'}] ${d.namaItem || 'Item'}`,
            jumlah: d.qty || 0,
            harga_satuan: d.harga || 0,
            subtotal: d.subtotal || ((d.qty || 0) * (d.harga || 0)),
        })),
        total_harga: target.totalBiayaFinal || target.totalRefund || 0,
        status_transaksi: target.status || 'draft',
        subtotal_barang: target.subTotalRefund || 0,
        diskon: (target.totalDiskonRefund || 0) + (target.totalRefundPotongan || 0) + (target.nominalPromoRefund || 0),
        nilai_pajak: target.totalPajakRefund || 0,
        total_sebelum_bulat: target.totalRefund || 0,
        selisih_pembulatan: target.selisihPembulatan || 0,
        metode_bayar: target.metodePengembalian || '',
    });

    // Cetak ke printer default; bila belum ada → buka pengaturan printer.
    const executePrint = (target: any) => {
        if (!printer.defaultPrinter) { showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.'); return; }
        printer.printReceipt(buildPrintData(target));
    };

    // Kirim detail refund via WhatsApp.
    const [waTarget, setWaTarget] = useState<any | null>(null);
    const handleWhatsApp = (target: any) => setWaTarget(target);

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
            showError(err.message || 'Gagal mengambil data refund');
        } finally {
            setIsLoading(false);
        }
    }, [search, statusFilter, startDate, endDate]);

    useEffect(() => { loadRefunds(1); }, [loadRefunds]);

    useEffect(() => {
        const t = setTimeout(() => setSearch(inputSearch), 500);
        return () => clearTimeout(t);
    }, [inputSearch]);

    // Daftar rekening (akun kas tipe BANK) untuk pilihan sumber dana transfer/QRIS.
    useEffect(() => {
        akunKasApi.getAktif()
            .then(res => {
                const list = ((res as any)?.data ?? []) as AkunKas[];
                setAkunBankList(list.filter(a => a.tipe === 'BANK'));
            })
            .catch(() => { /* fallback: dropdown rekening kosong */ });
    }, []);

    // Ambil konfigurasi tarif (pajak%) sekali saat mount untuk kalkulasi realtime.
    useEffect(() => {
        masterDataApi.getTarifConfig()
            .then(res => setTarif({ pajakPersen: Number((res as any)?.data?.pajakPersen) || 0 }))
            .catch(() => { /* fallback ke 0 — total tetap tampil tanpa pajak */ });
    }, []);

    // Deteksi apakah ini refund pertama utk transaksi (mirror countByTransaksiId di backend).
    // Refund pertama → pajak & diskon dikembalikan; berikutnya → tidak.
    const detectFirstRefund = async (transaksiId: number, kodeTransaksi: string, excludeRefundId?: number) => {
        try {
            const res: any = await refundApi.getAll({ search: kodeTransaksi, perPage: 50 });
            const items: any[] = res?.data?.data || res?.data?.content || [];
            const others = items.filter(r => r.transaksiId === transaksiId && r.id !== excludeRefundId);
            setIsFirstRefund(others.length === 0);
        } catch {
            setIsFirstRefund(true);
        }
    };

    // Ambil detail promo (target/jenis) transaksi asal untuk potongan promo proporsional.
    const loadPromoInfo = async (ref: any) => {
        const promoId = ref?.promoId;
        const nominalPromo = Number(ref?.nominalPromo) || 0;
        if (!promoId || nominalPromo <= 0) { setPromoInfo(null); return; }
        try {
            const res: any = await promoApi.getById(promoId);
            const p = res?.data;
            const types: string[] = (p?.targets || []).map((t: any) => t.targetType);
            const isAll = types.length === 0 || types.includes('ALL_TRANSACTION');
            setPromoInfo({ promoId, nama: ref?.promoNama || p?.nama || 'Promo', nominalPromo, types, isAll });
        } catch {
            setPromoInfo({ promoId, nama: ref?.promoNama || 'Promo', nominalPromo, types: [], isAll: true });
        }
    };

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
            showError('Gagal memuat referensi transaksi');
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
        detectFirstRefund(item.id, item.kodeTransaksi);
        loadPromoInfo(item);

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

    // ─── Kalkulasi total realtime (mirror TransaksiRefundService) ────────────────
    // Refund pertama: diskon transaksi & pajak (floor) dikembalikan. Berikutnya: tidak.
    // Pajak HALF_UP 2 desimal lalu dibulati ke bawah (floor); selisih = pembulatan.
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
    const calc = useMemo(() => {
        const subtotal = subtotalDetails;
        const potongan = persenRefundPotongan > 0
            ? round2((subtotal * persenRefundPotongan) / 100)
            : (totalRefundPotongan || 0);
        let diskon = 0, pajak = 0, selisih = 0;
        if (isFirstRefund) {
            diskon = Number((selectedRef as any)?.diskon) || 0;
            // create: pajak atas (subtotal - diskon); update/edit: pajak atas subtotal (quirk backend).
            const pajakBase = editingRefund ? subtotal : (subtotal - diskon);
            const pajakAsli = round2((pajakBase * tarif.pajakPersen) / 100);
            pajak = Math.floor(pajakAsli);
            selisih = round2(pajakAsli - pajak);
        }

        // ── Promo proporsional (mirror PromoProrateUtil): porsi promo asal yang
        //    menempel pada item refund, sesuai jenis/target promo. ──
        let promo = 0;
        if (promoInfo && promoInfo.nominalPromo > 0 && selectedRef) {
            const qualifies = (tipe: 'SERVICE' | 'PRODUCT') => promoInfo.isAll || promoInfo.types.includes(tipe);
            let origQ = 0;
            (selectedRef.layanan || []).forEach((l: any) => { if (qualifies('SERVICE')) origQ += (l.hargaLayanan || 0); });
            (selectedRef.barang || []).forEach((b: any) => { if (qualifies('PRODUCT')) origQ += (b.hargaSatuan || 0) * (b.jumlah || 0); });
            let refQ = 0;
            details.filter(d => d.jumlah > 0).forEach(d => {
                const tipe = d.tipeItem === 'layanan' ? 'SERVICE' : 'PRODUCT';
                if (qualifies(tipe)) refQ += d.harga * d.jumlah;
            });
            if (origQ > 0 && refQ > 0) {
                promo = Math.min(round2((promoInfo.nominalPromo * refQ) / origQ), promoInfo.nominalPromo);
            }
        }

        let total = subtotal - diskon + pajak - potongan - promo;
        if (total < 0) total = 0;
        return { subtotal, potongan, diskon, pajak, selisih, promo, total };
    }, [subtotalDetails, totalRefundPotongan, persenRefundPotongan, isFirstRefund, selectedRef, tarif, editingRefund, promoInfo, details]);

    // Bangun PREVIEW refund dari data klien + calc — TANPA call API. Penyimpanan
    // dilakukan saat user menekan "Konfirmasi Status" di modal review (handleReviewConfirm).
    const buildReviewPreview = () => {
        const activeDetails = details.filter(d => d.jumlah > 0);
        return {
            id: editingRefund?.id ?? 0,
            kodeRefund: editingRefund?.kodeRefund ?? '(PREVIEW)',
            status: editingRefund?.status ?? 'draft',
            metodePengembalian,
            kodeTransaksi: (selectedRef as any)?.kodeTransaksi,
            namaPelanggan: (selectedRef as any)?.namaPelanggan,
            subTotalRefund: calc.subtotal,
            totalRefundPotongan: calc.potongan,
            persenRefundPotongan: persenRefundPotongan,
            totalDiskonRefund: calc.diskon,
            totalPajakRefund: calc.pajak,
            selisihPembulatan: calc.selisih,
            nominalPromoRefund: calc.promo,
            promoNama: promoInfo?.nama ?? null,
            totalRefund: calc.total,
            totalBiayaFinal: calc.total,
            details: activeDetails.map((d, i) => ({
                id: -(i + 1),
                tipeItem: d.tipeItem,
                transaksiBarangId: d.transaksiBarangId || 0,
                transaksiLayananId: d.transaksiLayananId || 0,
                namaItem: d.namaItem,
                qty: d.jumlah,
                harga: d.harga,
                subtotal: d.harga * d.jumlah,
            })),
        };
    };

    const handleDraftSubmit = async () => {
        if (!selectedRef) { showError('Pilih referensi transaksi terlebih dahulu'); return; }
        if (details.every(d => d.jumlah <= 0)) { showError('Harus ada item yang direfund dengan jumlah > 0'); return; }
        setReviewRefund(buildReviewPreview());
        setReviewStatus('draft');
    };

    const handleEditSubmit = async () => {
        if (!editingRefund) return;
        if (details.every(d => d.jumlah <= 0)) { showError('Harus ada item yang direfund dengan jumlah > 0'); return; }
        setReviewRefund(buildReviewPreview());
        setReviewStatus(editingRefund.status || 'draft');
    };

    const handleReviewConfirm = async () => {
        if (!reviewRefund || !selectedRef) return;
        // Saat refund diselesaikan (lunas), dana benar-benar keluar → rekening wajib untuk transfer/QRIS.
        if (reviewStatus === 'lunas' && (metodePengembalian === 'transfer' || metodePengembalian === 'qris') && !akunKasId) {
            showError('Pilih rekening sumber dana untuk metode transfer/QRIS');
            return;
        }
        setIsSubmitting(true);
        try {
            const activeDetails = details.filter(d => d.jumlah > 0);
            const detailPayload = activeDetails.map(d => ({
                tipeItem: d.tipeItem,
                transaksiBarangId: d.transaksiBarangId || 0,
                transaksiLayananId: d.transaksiLayananId || 0,
                qty: d.jumlah,
            }));

            if (editingRefund) {
                // ── Edit: 1x update dengan status terpilih ──
                await refundApi.update({
                    id: editingRefund.id,
                    alasan, metodePengembalian,
                    akunKasId: metodePengembalian === 'cash' ? undefined : (akunKasId ?? undefined),
                    totalRefundPotongan, persenRefundPotongan,
                    status: reviewStatus,
                    details: detailPayload,
                });
            } else {
                // ── Buat baru: create (status draft) lalu update bila status final dipilih ──
                const res: any = await refundApi.create({
                    transaksiId: selectedRef.id,
                    alasan, metodePengembalian,
                    akunKasId: metodePengembalian === 'cash' ? undefined : (akunKasId ?? undefined),
                    totalRefundPotongan, persenRefundPotongan,
                    details: detailPayload,
                });
                const created = res?.data;
                if (reviewStatus !== 'draft' && created?.id) {
                    await refundApi.update({
                        id: created.id,
                        alasan, metodePengembalian,
                        akunKasId: metodePengembalian === 'cash' ? undefined : (akunKasId ?? undefined),
                        totalRefundPotongan, persenRefundPotongan,
                        status: reviewStatus,
                        details: detailPayload,
                    });
                }
            }

            showSuccess(`Refund berhasil ${editingRefund ? 'diperbarui' : 'dibuat'} dengan status "${reviewStatus}"`);
            setReviewRefund(null);
            resetForm();
            setView('list');
            loadRefunds(1);
        } catch (err: any) {
            showError(err.message || 'Gagal menyimpan refund');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteConfirmId) return;
        try {
            await refundApi.delete(deleteConfirmId);
            showSuccess('Refund berhasil dibatalkan');
            loadRefunds(page);
        } catch (err: any) {
            showError('Gagal menghapus refund: ' + err.message);
        } finally {
            setDeleteConfirmId(null);
        }
    };

    const openEdit = async (r: any) => {
        setEditingRefund(r);
        setAlasan(r.alasan || '');
        setMetodePengembalian(r.metodePengembalian || 'cash');
        setAkunKasId(null);
        setTotalRefundPotongan(r.totalRefundPotongan || 0);
        setPersenRefundPotongan(r.persenRefundPotongan || 0);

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
            loadPromoInfo(match);
        } catch {
            setSelectedRef({ id: r.transaksiId, kodeTransaksi: r.kodeTransaksi } as any);
        }

        detectFirstRefund(r.transaksiId, r.kodeTransaksi, r.id);
        setView('form');
    };

    const resetForm = () => {
        setSelectedRef(null);
        setDetails([]);
        setAlasan('');
        setMetodePengembalian('cash');
        setAkunKasId(null);
        setTotalRefundPotongan(0);
        setPersenRefundPotongan(0);
        setReviewRefund(null);
        setReviewStatus('draft');
        setEditingRefund(null);
        setIsFirstRefund(true);
        setPromoInfo(null);
    };

    const sidebarSelectClass =
        'px-4 py-3 bg-gray-50 border-gray-200 text-gray-700 focus:ring-indigo-100';

    const reviewStatusOptions = useMemo(
        () => [
            { value: 'draft', label: '⏳ Draft / Tertunda' },
            { value: 'lunas', label: '✅ Lunas / Selesai' },
        ],
        [],
    );

    const metodePengembalianOptions = useMemo(
        () => [
            { value: 'cash', label: '💵 Cash / Tunai' },
            { value: 'transfer', label: '🏦 Transfer' },
            { value: 'qris', label: '📱 QRIS' },
        ],
        [],
    );

    const rekeningOptions = useMemo(
        () => [
            { value: '', label: '— Pilih rekening —' },
            ...akunBankList.map((a) => ({
                value: String(a.id),
                label: `${a.nama}${a.nomorRekening ? ` — ${a.nomorRekening}` : ''}${a.atasNama ? ` (a.n. ${a.atasNama})` : ''}`,
            })),
        ],
        [akunBankList],
    );

    const closeReviewModal = () => {
        setReviewRefund(null);
        resetForm();
        setView('list');
        loadRefunds(1);
    };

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
                            <div className="flex items-center gap-2">
                                {canCreate && (
                                <button
                                    onClick={() => { resetForm(); setView('form'); }}
                                    className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all"
                                >
                                    <PlusIcon className="h-5 w-5 mr-2" /> Buat Refund
                                </button>
                                )}
                            </div>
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
                                                                <button onClick={() => executePrint(r)} disabled={printer.isPrinting} className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Cetak">
                                                                    <PrinterIcon className="h-4 w-4" />
                                                                </button>
                                                                <button onClick={() => handleWhatsApp(r)} className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all" title="Kirim WhatsApp">
                                                                    <WhatsAppIcon className="h-4 w-4" />
                                                                </button>
                                                                {canCreate && r.status !== 'lunas' && (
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
                                                    <span>Potongan{detailRefund.persenRefundPotongan > 0 ? ` (${detailRefund.persenRefundPotongan}%)` : ''}</span>
                                                    <span>- {formatCurrency(detailRefund.totalRefundPotongan)}</span>
                                                </div>
                                            )}
                                            {detailRefund.totalDiskonRefund > 0 && (
                                                <div className="flex justify-between text-red-500 font-bold">
                                                    <span>Diskon</span>
                                                    <span>- {formatCurrency(detailRefund.totalDiskonRefund)}</span>
                                                </div>
                                            )}
                                            {detailRefund.nominalPromoRefund > 0 && (
                                                <div className="flex justify-between text-green-600 font-bold">
                                                    <span>Promo{detailRefund.promoNama ? ` (${detailRefund.promoNama})` : ''}</span>
                                                    <span>- {formatCurrency(detailRefund.nominalPromoRefund)}</span>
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
                                    <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3 rounded-b-2xl">
                                        <button
                                            onClick={() => executePrint(detailRefund)}
                                            disabled={printer.isPrinting}
                                            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-md transform active:scale-95 transition-all flex items-center gap-2 group"
                                        >
                                            <PrinterIcon className={`h-4 w-4 ${printer.isPrinting ? 'animate-spin' : 'group-hover:animate-bounce'}`} />
                                            {printer.isPrinting ? 'Mencetak...' : printer.defaultPrinter ? `Cetak (${printer.defaultPrinter.type === 'bluetooth' ? printer.defaultPrinter.name : printer.defaultPrinter.type.toUpperCase()})` : 'Cetak'}
                                        </button>
                                        <button
                                            onClick={() => handleWhatsApp(detailRefund)}
                                            className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-bold shadow-md transform active:scale-95 transition-all flex items-center gap-2"
                                        >
                                            <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                                        </button>
                                        <button onClick={() => setDetailRefund(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <WhatsAppModal
                            open={!!waTarget}
                            onClose={() => setWaTarget(null)}
                            message={waTarget ? buildTagihanMessage(buildPrintData(waTarget)) : ''}
                            title={waTarget ? `Refund ${waTarget.kodeRefund || waTarget.id}` : 'Detail Refund'}
                        />

                    </div>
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
                                                                        <p className="text-[10px] text-indigo-500 font-mono font-bold uppercase">Layanan{l.durasi ? ` · ⏱ ${formatDurasi(l.durasi)}` : ''}</p>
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
                                        {calc.diskon > 0 && (
                                            <div className="flex justify-between text-red-500 font-bold">
                                                <span>Diskon</span>
                                                <span>- {formatCurrency(calc.diskon)}</span>
                                            </div>
                                        )}
                                        {calc.pajak > 0 && (
                                            <div className="flex justify-between text-gray-500">
                                                <span>Pajak ({tarif.pajakPersen}%)</span>
                                                <span>{formatCurrency(calc.pajak)}</span>
                                            </div>
                                        )}
                                        {calc.promo > 0 && (
                                            <div className="flex justify-between text-green-600 font-bold">
                                                <span>Promo{promoInfo?.nama ? ` (${promoInfo.nama})` : ''}</span>
                                                <span>- {formatCurrency(calc.promo)}</span>
                                            </div>
                                        )}
                                        {calc.potongan > 0 && (
                                            <div className="flex justify-between text-red-500 font-bold">
                                                <span>Potongan{persenRefundPotongan > 0 ? ` (${persenRefundPotongan}%)` : ''}</span>
                                                <span>- {formatCurrency(calc.potongan)}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between font-black text-gray-900 text-base pt-1 border-t border-dashed border-gray-200 mt-1">
                                            <span>Estimasi Pengembalian</span>
                                            <span className="text-green-600">{formatCurrency(calc.total)}</span>
                                        </div>
                                        {!isFirstRefund && (
                                            <p className="text-[10px] text-amber-500 italic mt-2">*Refund lanjutan: pajak & diskon transaksi tidak dikembalikan</p>
                                        )}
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
                                        <AppSelect
                                            value={metodePengembalian}
                                            onChange={(m) => {
                                                setMetodePengembalian(m);
                                                if (m === 'cash') setAkunKasId(null);
                                            }}
                                            options={metodePengembalianOptions}
                                            className={sidebarSelectClass}
                                            aria-label="Metode pengembalian"
                                        />
                                    </div>
                                    {(metodePengembalian === 'transfer' || metodePengembalian === 'qris') && (
                                        <div>
                                            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Rekening Sumber Dana</label>
                                            <AppSelect
                                                value={akunKasId != null ? String(akunKasId) : ''}
                                                onChange={(v) => setAkunKasId(v ? Number(v) : null)}
                                                options={rekeningOptions}
                                                className={sidebarSelectClass}
                                                aria-label="Rekening sumber dana"
                                            />
                                            {akunBankList.length === 0 && (
                                                <p className="mt-1 text-[10px] text-red-500 font-bold">Belum ada rekening (akun BANK) aktif. Tambahkan di menu Kas &amp; Bank.</p>
                                            )}
                                        </div>
                                    )}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Potongan (Rp)</label>
                                            <input type="number" className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                                                value={totalRefundPotongan} onChange={e => setTotalRefundPotongan(parseInt(e.target.value) || 0)} min="0" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Potongan (%)</label>
                                            <input type="number" className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                                                value={persenRefundPotongan} onChange={e => setPersenRefundPotongan(parseInt(e.target.value) || 0)} min="0" max="100" />
                                        </div>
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
                        <Modal
                            open
                            onClose={closeReviewModal}
                            ariaLabel="Review Refund"
                            scrollableBody
                            contentClassName="max-w-xl max-h-[90vh] p-0 rounded-[2rem] shadow-2xl"
                        >
                                <div className="bg-gradient-to-br from-indigo-600 to-purple-700 p-7 text-white relative overflow-hidden">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <CheckCircleIcon className="w-10 h-10 text-white mb-2" />
                                            <h2 className="text-xl font-black text-white">
                                                {editingRefund ? 'Review Perubahan Refund' : 'Review Refund'}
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
                                                <span>Potongan{reviewRefund.persenRefundPotongan > 0 ? ` (${reviewRefund.persenRefundPotongan}%)` : ''}</span>
                                                <span>- {formatCurrency(reviewRefund.totalRefundPotongan)}</span>
                                            </div>
                                        )}
                                        {reviewRefund.totalDiskonRefund > 0 && (
                                            <div className="flex justify-between text-red-500 font-bold">
                                                <span>Diskon</span>
                                                <span>- {formatCurrency(reviewRefund.totalDiskonRefund)}</span>
                                            </div>
                                        )}
                                        {reviewRefund.nominalPromoRefund > 0 && (
                                            <div className="flex justify-between text-green-600 font-bold">
                                                <span>Promo{reviewRefund.promoNama ? ` (${reviewRefund.promoNama})` : ''}</span>
                                                <span>- {formatCurrency(reviewRefund.nominalPromoRefund)}</span>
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
                                        <AppSelect
                                            value={reviewStatus}
                                            onChange={setReviewStatus}
                                            options={reviewStatusOptions}
                                            className="px-4 py-3 bg-indigo-50 border-indigo-100 text-indigo-900 focus:ring-4 focus:ring-indigo-100"
                                            aria-label="Tentukan status akhir refund"
                                        />
                                        {reviewStatus === 'lunas' && (
                                            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-xl">
                                                <p className="text-xs text-green-700 font-bold uppercase">Status diset ke Lunas</p>
                                                <p className="text-[10px] text-green-600 mt-1">Laporan keuangan akan disesuaikan.</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Buttons */}
                                    <div className="flex gap-3">
                                        <button type="button" onClick={closeReviewModal}
                                            className="w-1/3 py-4 bg-gray-100 text-gray-600 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition-all active:scale-95">
                                            Nanti
                                        </button>
                                        <button type="button" onClick={handleReviewConfirm} disabled={isSubmitting}
                                            className="w-2/3 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all active:scale-95 disabled:opacity-50">
                                            {isSubmitting ? 'Memproses...' : 'Konfirmasi Status'}
                                        </button>
                                    </div>
                                </div>
                        </Modal>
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

                </div>
            </Layout>
        </ProtectedRoute>
    );
}
