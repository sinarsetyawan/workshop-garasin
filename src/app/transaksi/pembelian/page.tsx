'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { pembelianApi, supplierApi, barangApi, masterDataApi, cabangApi, perusahaanApi, akunKasApi } from '@/lib/api';
import type { AkunKas } from '@/types/kas';
import { useAuth } from '@/contexts/AuthContext';
import {
    PlusIcon,
    TrashIcon,
    MagnifyingGlassIcon,
    UserCircleIcon,
    PencilIcon,
    EyeIcon,
    CheckCircleIcon,
    XMarkIcon,
    PrinterIcon,
    WhatsAppIcon,
    PhoneIcon,
    MapPinIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import { AutoGrowTextarea } from '@/components/ui/AutoGrowTextarea';
import Modal from '@/components/ui/Modal';
import { formatNumber } from '@/lib/format';
import { PrintData } from '@/lib/thermal-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';
import { buildTagihanMessage } from '@/lib/whatsapp';
import WhatsAppModal from '@/components/WhatsAppModal';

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
    statusPembelian: string; // 'draft', 'lunas', 'cicil'
    totalDibayar?: number;
    sisaHutang?: number;
    jatuhTempo?: string;
    cancelledAt?: string;
    cancelReason?: string;
    keterangan: string;
    persentasePajak: number;
    nilaiPajak: number;
    createdAt: string;
    updatedAt: string;
    details: PembelianDetailItem[];
    cicilan?: CicilanItem[];
}

interface CicilanItem {
    id?: number;
    tanggalCicil: string;
    nominal: number;
    metodePembayaran: string; // 'TUNAI' | 'TRANSFER' | 'QRIS'
    akunKasId?: number | null;
    cicilanKe?: number;
    keterangan: string;
    status?: string;
    cancelledAt?: string;
    cancelReason?: string;
}

interface PembelianDetailItem {
    id: number;
    barangId: number;
    kodeBarang: string;
    namaBarangSnapshot: string;
    hargaBeli: number;
    jumlah: number;
    subtotal: number;
    hargaBarangSnapshot: number;
    satuan: string;
}

interface Supplier {
    id: number;
    namaSupplier: string;
    namaKontak: string;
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
    kodeBarang: string;
    hargaBeli: number;
    stok: number;
    satuan: string;
    jumlah: number;
}

// ─── Component ────────────────────────────────────────────────────────────────

type PageView = 'list' | 'form';

export default function BeliPage() {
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
    const [diskonPersen, setDiskonPersen] = useState(0);
    const [statusPembelian, setStatusPembelian] = useState('draft');
    const [keterangan, setKeterangan] = useState('');
    // Konfigurasi tarif pajak pembelian (master_data key 'pajak_pembelian') untuk kalkulasi realtime.
    const [tarifPembelian, setTarifPembelian] = useState({ pajakPersen: 0 });

    // Review modal after create
    const [reviewPembelian, setReviewPembelian] = useState<Pembelian | null>(null);
    const [reviewStatus, setReviewStatus] = useState('draft');
    const [formCicilan, setFormCicilan] = useState<CicilanItem[]>([]);
    const [akunBankList, setAkunBankList] = useState<AkunKas[]>([]);
    const [metodeBayar, setMetodeBayar] = useState('cash');
    const [akunKasId, setAkunKasId] = useState<number | null>(null);
    // Tanggal jatuh tempo (deadline pelunasan) — terpisah dari tanggal angsuran.
    const [jatuhTempoInput, setJatuhTempoInput] = useState('');
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    // Modal state
    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [showBarangModal, setShowBarangModal] = useState(false);
    const [supplierSearch, setSupplierSearch] = useState('');
    const [barangSearch, setBarangSearch] = useState('');
    const [supplierLoading, setSupplierLoading] = useState(false);
    const [barangLoading, setBarangLoading] = useState(false);

    // Printer thermal (hook bersama — mirror transaksi)
    const printer = useThermalPrinter();

    // Header struk (nama/alamat/telepon perusahaan & cabang) untuk dicetak
    const { user, hasPermission } = useAuth();
    const canCreate = hasPermission('TRANSAKSI_CREATE');
    const canUpdate = hasPermission('TRANSAKSI_UPDATE');
    const canDelete = hasPermission('TRANSAKSI_DELETE');
    const canCancelCicilan = hasPermission('SUPPLIER_HUTANG_CANCEL');
    const [merchantHeader, setMerchantHeader] = useState<PrintData['merchant']>();

    // Batal cicilan modal
    const [cancelCicilanTarget, setCancelCicilanTarget] = useState<CicilanItem | null>(null);
    const [cancelCicilanReason, setCancelCicilanReason] = useState('');
    const [isCancellingCicilan, setIsCancellingCicilan] = useState(false);

    // Batal pembelian (void) modal
    const [voidTarget, setVoidTarget] = useState<Pembelian | null>(null);
    const [voidReason, setVoidReason] = useState('');
    const [isVoiding, setIsVoiding] = useState(false);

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

    // ─── Load List ─────────────────────────────────────────────────────────────

    const loadPembelian = useCallback(async (page = 1) => {
        try {
            setIsLoading(true);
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
            showError(err.message || 'Gagal memuat data pembelian');
        } finally {
            setIsLoading(false);
        }
    }, [searchTerm, statusFilter, startDate, endDate]);

    useEffect(() => { loadPembelian(1); }, [loadPembelian]);

    useEffect(() => {
        const t = setTimeout(() => setSearchTerm(inputSearch), 500);
        return () => clearTimeout(t);
    }, [inputSearch]);

    // Daftar rekening (akun kas tipe BANK) untuk pilihan tujuan transfer/QRIS per angsuran.
    useEffect(() => {
        akunKasApi.getAktif()
            .then(res => {
                const list = ((res as any)?.data ?? []) as AkunKas[];
                setAkunBankList(list.filter(a => a.tipe === 'BANK'));
            })
            .catch(() => { /* fallback: dropdown rekening kosong */ });
    }, []);

    // Ambil konfigurasi pajak pembelian (master_data key 'pajak_pembelian') sekali saat mount.
    useEffect(() => {
        masterDataApi.getByKey('pajak_pembelian')
            .then(res => {
                const list = (res as any)?.data ?? [];
                const val = Array.isArray(list) && list.length > 0 ? Number(list[0]?.value) : 0;
                setTarifPembelian({ pajakPersen: Number.isFinite(val) ? val : 0 });
            })
            .catch(() => { /* fallback ke 0 */ });
    }, []);

    // ─── Load Master Data ──────────────────────────────────────────────────────

    const loadMasterData = async () => {
        try {
            const resBarang = await barangApi.getAll({ perPage: 100, status: 'AKTIF' }).catch(() => null);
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

    const loadBarang = async (search = '') => {
        try {
            setBarangLoading(true);
            const res = await barangApi.getAll({ search, status: 'AKTIF', perPage: 20 });
            if ((res as any)?.status) {
                setBarangMaster((res as any).data?.data ?? []);
            }
        } catch (err) {
            console.error('Failed to load barang', err);
        } finally {
            setBarangLoading(false);
        }
    };

    useEffect(() => {
        const t = setTimeout(() => loadBarang(barangSearch), 500);
        return () => clearTimeout(t);
    }, [barangSearch]);

    // ─── Form helpers ──────────────────────────────────────────────────────────

    const resetForm = () => {
        setSelectedSupplier(null);
        setFormBarang([]);
        setDiskon(0);
        setDiskonPersen(0);
        setStatusPembelian('draft');
        setKeterangan('');
        setFormCicilan([]);
        setJatuhTempoInput('');
        setMetodeBayar('cash');
        setAkunKasId(null);
        setEditingPembelian(null);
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
        setJatuhTempoInput(item.jatuhTempo ? item.jatuhTempo.slice(0, 10) : '');
        setFormCicilan((item.cicilan || []).map(c => ({
            id: c.id,
            tanggalCicil: c.tanggalCicil ? c.tanggalCicil.slice(0, 10) : '',
            nominal: c.nominal,
            metodePembayaran: c.metodePembayaran || 'TUNAI',
            akunKasId: (c as any).akunKasId ?? null,
            cicilanKe: c.cicilanKe,
            keterangan: c.keterangan || '',
        })));
        // Restore barang
        setFormBarang(item.details.map(d => ({
            barangId: d.barangId,
            kodeBarang: d.kodeBarang,
            namaBarang: d.namaBarangSnapshot,
            hargaBeli: d.hargaBeli,
            satuan: '',
            stok: d.id, // Placeholder
            jumlah: d.jumlah,
        })));
        setView('form');
    };

    const subtotalBarang = formBarang.reduce((s, b) => s + b.hargaBeli * b.jumlah, 0);

    // ─── Kalkulasi total realtime (mirror PembelianService) ───
    // Catatan: pembelian TIDAK punya fee platform, dan pembulatan ke BAWAH (FLOOR).
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
    const calc = useMemo(() => {
        const sub = subtotalBarang;
        const diskonAmount = diskonPersen > 0 ? round2((sub * diskonPersen) / 100) : (diskon || 0);
        const base = sub - diskonAmount;
        const pajakPersen = tarifPembelian.pajakPersen;
        const nilaiPajak = round2((base * pajakPersen) / 100);
        const totalPembelian = base + nilaiPajak;
        const finalTotal = Math.floor(totalPembelian / 100) * 100;
        const pembulatan = finalTotal - totalPembelian;
        return { sub, diskonAmount, base, pajakPersen, nilaiPajak, totalPembelian, finalTotal, pembulatan };
    }, [subtotalBarang, diskon, diskonPersen, tarifPembelian]);

    // ─── Submit ────────────────────────────────────────────────────────────────

    const handleSubmit = async () => {
        if (!editingPembelian && !selectedSupplier) {
            showError('Pilih supplier terlebih dahulu'); return;
        }
        if (formBarang.length === 0) {
            showError('Tambahkan minimal satu barang'); return;
        }

        // Bangun PREVIEW dari data klien + calc — TANPA call API. Penyimpanan dilakukan
        // saat user menekan "Simpan & Selesai" di modal review (handleConfirmStatus).
        const previewDetails: PembelianDetailItem[] = formBarang.map((b, i) => ({
            id: -(i + 1),
            barangId: b.barangId,
            kodeBarang: b.kodeBarang,
            namaBarangSnapshot: b.namaBarang,
            hargaBeli: b.hargaBeli,
            jumlah: b.jumlah,
            subtotal: b.hargaBeli * b.jumlah,
            hargaBarangSnapshot: b.hargaBeli,
            satuan: b.satuan,
        }));

        const financials = {
            subtotal: calc.sub,
            diskon: calc.diskonAmount,
            persentasePajak: calc.pajakPersen,
            nilaiPajak: calc.nilaiPajak,
            totalPembelian: calc.totalPembelian,
            pembulatan: calc.pembulatan,
            finalTotal: calc.finalTotal,
            keterangan,
            details: previewDetails,
        };

        let preview: Pembelian;
        if (editingPembelian) {
            preview = { ...editingPembelian, ...financials } as Pembelian;
        } else {
            preview = {
                id: 0,
                kodePembelian: '(PREVIEW)',
                supplierId: selectedSupplier!.id,
                supplierNama: selectedSupplier!.namaSupplier,
                tanggalPembelian: new Date().toISOString(),
                pajak: 0,
                statusPembelian: 'draft',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                ...financials,
            } as Pembelian;
        }
        setReviewPembelian(preview);
        setReviewStatus(editingPembelian?.statusPembelian || 'draft');
    };

    // ─── Confirm status from review modal — titik simpan satu-satunya ───────────

    const totalCicilan = formCicilan.reduce((s, c) => s + (c.nominal || 0), 0);

    const handleConfirmStatus = async () => {
        if (!reviewPembelian) return;

        // Validasi angsuran awal bila status = cicil. Angsuran awal OPSIONAL
        // (boleh kosong / hutang penuh); nominal fleksibel — tidak divalidasi
        // harus sama dengan total pembelian.
        const isCicil = reviewStatus === 'cicil';
        const isLunas = reviewStatus === 'lunas';
        if (isLunas) {
            if (!metodeBayar) {
                showError('Metode bayar wajib dipilih untuk pembelian lunas'); return;
            }
            if ((metodeBayar === 'transfer' || metodeBayar === 'qris') && !akunKasId) {
                showError('Pilih rekening tujuan untuk metode transfer/QRIS'); return;
            }
        }
        if (isCicil && !jatuhTempoInput) {
            showError('Tanggal jatuh tempo wajib diisi untuk pembelian tempo'); return;
        }
        if (isCicil && formCicilan.length > 0) {
            if (formCicilan.some(c => !c.tanggalCicil)) {
                showError('Tanggal setiap angsuran wajib diisi'); return;
            }
            if (formCicilan.some(c => !c.nominal || c.nominal <= 0)) {
                showError('Nominal setiap angsuran harus lebih dari 0'); return;
            }
            if (formCicilan.some(c => !c.metodePembayaran)) {
                showError('Metode pembayaran setiap angsuran wajib dipilih'); return;
            }
            if (formCicilan.some(c => (c.metodePembayaran === 'TRANSFER' || c.metodePembayaran === 'QRIS') && !c.akunKasId)) {
                showError('Pilih rekening tujuan untuk angsuran bermetode transfer/QRIS'); return;
            }
            if (totalCicilan > calc.finalTotal) {
                showError(`Total angsuran (${formatCurrency(totalCicilan)}) tidak boleh melebihi total pembelian (${formatCurrency(calc.finalTotal)})`);
                return;
            }
        }

        setIsUpdatingStatus(true);
        try {
            const payload = {
                supplierId: editingPembelian?.supplierId ?? selectedSupplier!.id,
                diskon: calc.diskonAmount,
                statusPembelian: reviewStatus,
                keterangan,
                metodeBayar: isLunas ? metodeBayar : undefined,
                akunKasId: isLunas && metodeBayar !== 'cash' ? (akunKasId ?? undefined) : undefined,
                jatuhTempo: isCicil && jatuhTempoInput ? `${jatuhTempoInput}T00:00:00` : undefined,
                details: formBarang.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
                cicilan: isCicil && formCicilan.length > 0
                    ? formCicilan.map(c => ({
                        // Kirim sebagai datetime ISO (backend memakai LocalDateTime)
                        tanggalCicil: `${c.tanggalCicil}T00:00:00`,
                        nominal: c.nominal,
                        metodePembayaran: c.metodePembayaran,
                        akunKasId: c.metodePembayaran === 'TUNAI' ? undefined : (c.akunKasId ?? undefined),
                        keterangan: c.keterangan || undefined,
                    }))
                    : undefined,
            };

            if (editingPembelian) {
                await pembelianApi.update({ id: editingPembelian.id, ...payload });
            } else {
                await pembelianApi.create(payload);
            }

            showSuccess(`Pembelian berhasil ${editingPembelian ? 'diperbarui' : 'dibuat'}`);
            setReviewPembelian(null);
            resetForm();
            setView('list');
            await loadPembelian(1);
        } catch (err: any) {
            showError(err.message || 'Gagal menyimpan pembelian');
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
            showSuccess('Pembelian berhasil dihapus');
            setDeleteConfirmId(null);
            await loadPembelian(pagination.currentPage);
        } catch (err: any) {
            showError(err.message || 'Gagal menghapus pembelian');
            setDeleteConfirmId(null);
        } finally { setIsDeleting(false); }
    };

    // ─── Batal cicilan ────────────────────────────────────────────────────────

    const handleCancelCicilan = async () => {
        if (!detailPembelian || !cancelCicilanTarget?.id) return;
        if (!cancelCicilanReason.trim()) { showError('Alasan pembatalan wajib diisi'); return; }
        setIsCancellingCicilan(true);
        try {
            const res: any = await pembelianApi.batalCicilan(
                detailPembelian.id,
                cancelCicilanTarget.id,
                { alasan: cancelCicilanReason.trim() },
            );
            showSuccess('Angsuran berhasil dibatalkan');
            const updated: Pembelian | undefined = res?.data;
            if (updated) setDetailPembelian(updated);
            setCancelCicilanTarget(null);
            setCancelCicilanReason('');
            await loadPembelian(pagination.currentPage);
        } catch (err: any) {
            showError(err.message || 'Gagal membatalkan angsuran');
        } finally { setIsCancellingCicilan(false); }
    };

    // ─── Batal pembelian (void) ─────────────────────────────────────────────────

    const handleVoidPembelian = async () => {
        if (!voidTarget) return;
        if (!voidReason.trim()) { showError('Alasan pembatalan wajib diisi'); return; }
        setIsVoiding(true);
        try {
            const res: any = await pembelianApi.batalPembelian(voidTarget.id, { alasan: voidReason.trim() });
            showSuccess('Pembelian berhasil dibatalkan');
            const updated: Pembelian | undefined = res?.data;
            if (updated && detailPembelian && detailPembelian.id === updated.id) setDetailPembelian(updated);
            setVoidTarget(null);
            setVoidReason('');
            await loadPembelian(pagination.currentPage);
        } catch (err: any) {
            showError(err.message || 'Gagal membatalkan pembelian');
        } finally { setIsVoiding(false); }
    };

    // ─── Printer helpers ─────────────────────────────────────────────────────

    const buildPrintData = (target: Pembelian): PrintData => ({
        kode_transaksi: target.kodePembelian,
        tanggal_transaksi: target.tanggalPembelian,
        merchant: merchantHeader,
        judul_struk: 'STRUK PEMBELIAN',
        label_pihak: 'Supplier',
        label_items: 'BARANG',
        footer_lines: ['Terima kasih', 'Dokumen pembelian dari supplier'],
        pelanggan: { nama: target.supplierNama },
        items: target.details.map(d => ({
            nama_barang: d.namaBarangSnapshot,
            jumlah: d.jumlah,
            harga_satuan: d.hargaBeli,
            subtotal: d.subtotal,
        })),
        total_harga: target.finalTotal,
        status_transaksi: target.statusPembelian,
        subtotal_barang: target.subtotal,
        diskon: target.diskon,
        nilai_pajak: target.nilaiPajak,
        total_sebelum_bulat: target.totalPembelian,
        selisih_pembulatan: target.pembulatan,
        metode_bayar: 'PEMBELIAN',
        total_dibayar: target.totalDibayar,
        sisa_hutang: target.sisaHutang,
        jatuh_tempo: target.jatuhTempo,
        cicilan_items: (target.cicilan || []).map(c => ({
            cicilan_ke: c.cicilanKe,
            tanggal: c.tanggalCicil,
            nominal: c.nominal,
            metode: c.metodePembayaran,
            cancelled: c.status === 'CANCELLED',
        })),
    });

    // Cetak ke printer default; bila belum ada → buka pengaturan printer.
    const executePrint = (target: Pembelian) => {
        if (!printer.defaultPrinter) { showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.'); return; }
        printer.printReceipt(buildPrintData(target));
    };

    // Kirim detail pembelian ke supplier via WhatsApp.
    const [waTarget, setWaTarget] = useState<Pembelian | null>(null);
    const handleWhatsApp = (target: Pembelian) => setWaTarget(target);

    // ─────────────────────────────────────────────────────────────────────────

    const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
    const formatDate = (s: string) => s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

    const statusPembelianColor: Record<string, string> = {
        lunas: 'bg-green-100 text-green-700',
        cicil: 'bg-amber-100 text-amber-700',
        draft: 'bg-gray-100 text-gray-600',
        batal: 'bg-red-100 text-red-700'
    };

    // ─── Review Modal (didefinisikan sebagai const, dirender di list & form view) ───
    const reviewModal = reviewPembelian && (
        <Modal
            open
            onClose={() => setReviewPembelian(null)}
            overlayClassName="animate-in fade-in duration-200"
            ariaLabel="Review Pembelian"
            contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-[2rem] shadow-2xl"
        >
                <div className="p-6 bg-gradient-to-br from-indigo-600 to-blue-500 text-white">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-black tracking-tight mb-0.5">Review Pembelian</h2>
                            <p className="text-white/90 font-mono text-sm tracking-wide uppercase">{reviewPembelian.kodePembelian}</p>
                        </div>
                        <span className="px-3 py-1 bg-white/20 text-white rounded-lg text-[10px] font-black uppercase tracking-widest border border-white/20">
                            {reviewStatus.toUpperCase()}
                        </span>
                    </div>
                </div>

                <div className="p-5 md:p-6 space-y-5 bg-gray-50/50">
                    <div>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 ml-1">Data Supplier</p>
                        <div className="bg-white border border-gray-100 p-4 rounded-xl shadow-sm">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center border border-indigo-100 shrink-0">
                                    <UserCircleIcon className="h-5 w-5 text-indigo-500" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-base font-black text-gray-900 uppercase tracking-tight leading-tight">{reviewPembelian.supplierNama}</p>
                                    <div className="flex flex-wrap items-center gap-2 mt-2">
                                        <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                                            Tanggal: {formatDate(reviewPembelian.tanggalPembelian)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 ml-1">Item Barang</p>
                        {reviewPembelian.details.map(b => (
                            <div key={b.id} className="bg-white border border-gray-100 p-4 rounded-xl flex justify-between items-center shadow-sm">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-9 h-9 bg-green-50 rounded-lg flex items-center justify-center border border-green-100 shrink-0">
                                        <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-bold text-gray-900 text-sm uppercase tracking-wide">{b.namaBarangSnapshot}</p>
                                        <div className="flex flex-wrap items-center gap-2 mt-1">
                                            {b.kodeBarang && (
                                                <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">{b.kodeBarang}</span>
                                            )}
                                            <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">Qty: {b.jumlah} {b.satuan}</span>
                                            <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">@ {formatCurrency(b.hargaBarangSnapshot)}</span>
                                        </div>
                                    </div>
                                </div>
                                <span className="font-bold text-green-600 text-sm shrink-0 ml-3">{formatCurrency(b.subtotal)}</span>
                            </div>
                        ))}
                    </div>

                    <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
                        <div className="space-y-2 mb-4">
                            <div className="flex justify-between text-sm text-gray-600 font-medium">
                                <span>Subtotal Barang</span>
                                <span className="font-bold text-gray-800">{formatCurrency(reviewPembelian.subtotal)}</span>
                            </div>
                            <div className="flex justify-between text-sm text-red-600 font-medium">
                                <span>Diskon</span>
                                <span className="font-bold">- {formatCurrency(reviewPembelian.diskon)}</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600 font-medium">
                                <span>Pajak ({reviewPembelian.persentasePajak ?? 0}%)</span>
                                <span className="font-bold text-gray-800">{formatCurrency(reviewPembelian.nilaiPajak ?? 0)}</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600 font-medium">
                                <span>Total Pembelian</span>
                                <span className="font-bold text-gray-800">{formatCurrency(reviewPembelian.totalPembelian)}</span>
                            </div>
                            {(reviewPembelian.pembulatan ?? 0) !== 0 && (
                                <div className="flex justify-between text-xs text-gray-500 font-medium pt-1 border-t border-gray-100">
                                    <span>Pembulatan</span>
                                    <span className="font-bold text-gray-700">{formatCurrency(reviewPembelian.pembulatan)}</span>
                                </div>
                            )}
                        </div>
                        <div className="pt-4 border-t border-dashed border-gray-200 flex justify-between items-center">
                            <p className="text-xs font-black text-gray-900 uppercase tracking-widest">Total Pembelian</p>
                            <p className="text-2xl font-black text-green-600 tracking-tight">
                                {formatCurrency(reviewPembelian.finalTotal)}
                            </p>
                        </div>
                    </div>

                    <div className="bg-white border border-indigo-100 rounded-2xl p-5 shadow-sm space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                                <CheckCircleIcon className="h-5 w-5" />
                            </div>
                            <h3 className="font-black text-gray-900 uppercase tracking-widest text-sm">Konfirmasi Pembelian</h3>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Update Status</label>
                                <select
                                    className="w-full px-4 py-2.5 bg-indigo-50/50 border border-indigo-100 rounded-xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all appearance-none cursor-pointer"
                                    value={reviewStatus}
                                    onChange={e => setReviewStatus(e.target.value)}
                                >
                                    <option value="draft">⏳ Draft</option>
                                    <option value="lunas">✅ Lunas</option>
                                    <option value="cicil">🗓️ Tempo (Hutang Supplier)</option>
                                </select>
                            </div>

                            {reviewStatus === 'lunas' && (
                                <div className="bg-green-50/60 border border-green-100 rounded-xl p-4 space-y-3">
                                    <p className="text-xs text-green-800 font-medium">
                                        Pembayaran penuh {formatCurrency(reviewPembelian.finalTotal)} akan dicatat keluar dari kas/bank.
                                    </p>
                                    <div>
                                        <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Metode Bayar</label>
                                        <select
                                            className="w-full px-4 py-2.5 bg-white border border-indigo-100 rounded-xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all appearance-none cursor-pointer"
                                            value={metodeBayar}
                                            onChange={e => {
                                                const m = e.target.value;
                                                setMetodeBayar(m);
                                                if (m === 'cash') setAkunKasId(null);
                                            }}
                                        >
                                            <option value="cash">💵 Cash</option>
                                            <option value="transfer">🏦 Transfer</option>
                                            <option value="qris">📱 QRIS</option>
                                        </select>
                                    </div>
                                    {(metodeBayar === 'transfer' || metodeBayar === 'qris') && (
                                        <div>
                                            <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Rekening Sumber</label>
                                            <select
                                                className="w-full px-4 py-2.5 bg-white border border-indigo-100 rounded-xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all appearance-none cursor-pointer"
                                                value={akunKasId ?? ''}
                                                onChange={e => setAkunKasId(e.target.value ? Number(e.target.value) : null)}
                                            >
                                                <option value="">— Pilih rekening —</option>
                                                {akunBankList.map(a => (
                                                    <option key={a.id} value={a.id}>
                                                        {a.nama}{a.nomorRekening ? ` — ${a.nomorRekening}` : ''}{a.atasNama ? ` (a.n. ${a.atasNama})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                            {akunBankList.length === 0 && (
                                                <p className="mt-1 text-[10px] text-red-500 font-bold">Belum ada rekening (akun BANK) aktif. Tambahkan di menu Kas &amp; Bank.</p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {reviewStatus === 'cicil' && (
                                <div className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-4">
                                    <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">
                                        Tanggal Jatuh Tempo <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        value={jatuhTempoInput}
                                        onChange={e => setJatuhTempoInput(e.target.value)}
                                        className="w-full px-4 py-2.5 bg-white border border-indigo-100 rounded-xl text-sm font-bold text-indigo-900 focus:ring-2 focus:ring-indigo-100 transition-all"
                                    />
                                    <p className="text-xs text-gray-600 mt-2">
                                        Batas akhir pelunasan hutang ke supplier — terpisah dari tanggal pembayaran tempo di bawah.
                                    </p>
                                </div>
                            )}

                            {reviewStatus === 'cicil' && (
                                <div className="bg-amber-50/60 border border-amber-100 rounded-xl p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Pembayaran Tempo (Opsional)</p>
                                        <button
                                            type="button"
                                            onClick={() => setFormCicilan(prev => [...prev, { tanggalCicil: '', nominal: 0, metodePembayaran: 'TUNAI', akunKasId: null, keterangan: '' }])}
                                            className="flex items-center gap-1 text-[10px] font-black text-amber-700 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg uppercase tracking-widest transition-all active:scale-95"
                                        >
                                            <PlusIcon className="h-3.5 w-3.5" /> Tambah
                                        </button>
                                    </div>

                                    {formCicilan.length === 0 && (
                                        <p className="text-xs text-amber-700 py-1">
                                            Belum ada angsuran. Boleh dikosongkan (hutang penuh) — angsuran dapat ditambahkan nanti di menu Hutang Supplier.
                                        </p>
                                    )}

                                    {formCicilan.map((c, idx) => (
                                        <div key={idx} className="bg-white border border-amber-100 rounded-xl p-3 space-y-2">
                                            <label className="block text-[9px] font-bold text-amber-600 uppercase tracking-widest">Tanggal Melakukan Tempo</label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="date"
                                                    value={c.tanggalCicil}
                                                    onChange={e => setFormCicilan(prev => prev.map((x, i) => i === idx ? { ...x, tanggalCicil: e.target.value } : x))}
                                                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-200 transition-all"
                                                />
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    placeholder="Nominal"
                                                    value={c.nominal ? formatNumber(c.nominal) : ''}
                                                    onChange={e => {
                                                        const digits = e.target.value.replace(/\D/g, '');
                                                        setFormCicilan(prev => prev.map((x, i) =>
                                                            i === idx ? { ...x, nominal: digits ? parseInt(digits, 10) : 0 } : x
                                                        ));
                                                    }}
                                                    className="w-32 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 text-right tabular-nums focus:bg-white focus:ring-2 focus:ring-amber-200 transition-all"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setFormCicilan(prev => prev.filter((_, i) => i !== idx))}
                                                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                >
                                                    <TrashIcon className="h-4 w-4" />
                                                </button>
                                            </div>
                                            <select
                                                value={c.metodePembayaran}
                                                onChange={e => setFormCicilan(prev => prev.map((x, i) => i === idx ? { ...x, metodePembayaran: e.target.value, akunKasId: e.target.value === 'TUNAI' ? null : x.akunKasId } : x))}
                                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-200 transition-all appearance-none cursor-pointer"
                                            >
                                                <option value="TUNAI">💵 Tunai</option>
                                                <option value="TRANSFER">🏦 Transfer</option>
                                                <option value="QRIS">📱 QRIS</option>
                                            </select>
                                            {(c.metodePembayaran === 'TRANSFER' || c.metodePembayaran === 'QRIS') && (
                                                <select
                                                    value={c.akunKasId ?? ''}
                                                    onChange={e => setFormCicilan(prev => prev.map((x, i) => i === idx ? { ...x, akunKasId: e.target.value ? Number(e.target.value) : null } : x))}
                                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-200 transition-all appearance-none cursor-pointer"
                                                >
                                                    <option value="">— Pilih rekening tujuan —</option>
                                                    {akunBankList.map(a => (
                                                        <option key={a.id} value={a.id}>
                                                            {a.nama}{a.nomorRekening ? ` — ${a.nomorRekening}` : ''}{a.atasNama ? ` (a.n. ${a.atasNama})` : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                            <AutoGrowTextarea
                                                value={c.keterangan}
                                                onChange={e => setFormCicilan(prev => prev.map((x, i) => i === idx ? { ...x, keterangan: e.target.value } : x))}
                                                placeholder="Keterangan (opsional)"
                                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-700 focus:bg-white focus:ring-2 focus:ring-amber-200 transition-all resize-none"
                                            />
                                        </div>
                                    ))}

                                    <div className="pt-2 border-t border-amber-100 space-y-1 text-xs">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-amber-700">Total Dibayar (Awal)</span>
                                            <span className="font-black text-gray-700">{formatCurrency(totalCicilan)}</span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-amber-700">Sisa Hutang</span>
                                            <span className="font-black text-red-500">{formatCurrency(Math.max(reviewPembelian.finalTotal - totalCicilan, 0))}</span>
                                        </div>
                                    </div>
                                    {totalCicilan > reviewPembelian.finalTotal && (
                                        <p className="text-[11px] text-red-500 font-semibold">
                                            Total angsuran tidak boleh melebihi total pembelian ({formatCurrency(reviewPembelian.finalTotal)}).
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="sticky bottom-0 bg-white/80 backdrop-blur-md p-5 border-t border-gray-100 flex items-center justify-end gap-3">
                    <button
                        onClick={() => setReviewPembelian(null)}
                        className="px-6 py-3 bg-slate-600 hover:bg-slate-700 text-white rounded-xl font-black text-[11px] uppercase tracking-widest shadow-md transition-all active:scale-95 disabled:opacity-50"
                        disabled={isUpdatingStatus}
                    >
                        Nanti Saja
                    </button>
                    <button
                        onClick={handleConfirmStatus}
                        disabled={isUpdatingStatus}
                        className="px-6 py-3 rounded-xl text-white font-black text-[11px] uppercase tracking-widest bg-blue-600 hover:bg-blue-700 shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
                    >
                        {isUpdatingStatus ? (
                            <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Memperbarui...</>
                        ) : (
                            <>Simpan & Selesai</>
                        )}
                    </button>
                </div>
        </Modal>
    );

    // ─── Render: List View ─────────────────────────────────────────────────────

    if (view === 'list') {
        return (
            <ProtectedRoute>
                <Layout>
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Pembelian Barang</h1>
                                <p className="text-gray-600">Kelola pembelian barang dari supplier</p>
                            </div>
                            <div className="flex items-center gap-2">
                                {canCreate && (
                                <button onClick={openCreate} className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all">
                                    <PlusIcon className="h-5 w-5 mr-2" />
                                    Pembelian Baru
                                </button>
                                )}
                            </div>
                        </div>

                        {/* Filter */}
                        <div className="card grid grid-cols-1 md:grid-cols-4 gap-3 shadow-sm border border-gray-100">
                            <div className="relative md:col-span-2">
                                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                <input type="text" placeholder="Cari kode pembelian atau supplier..." className="input-field pl-10 bg-gray-50/50 border-gray-200 focus:bg-white"
                                    value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
                            </div>
                            <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
                                <select className="input-field md:w-1/3 bg-gray-50/50 border-gray-200 focus:bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                                    <option value="">Semua Status</option>
                                    <option value="draft">Draft</option>
                                    <option value="cicil">Cicil</option>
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
                        <div className="card shadow-sm border border-gray-100">
                            {isLoading ? (
                                <div className="text-center py-12">
                                    <div className="loading-spinner mx-auto mb-4"></div>
                                    <p className="text-gray-500 text-sm font-medium">Memuat data pembelian...</p>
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
                                                    <tr><td colSpan={5} className="table-cell text-center py-12 text-gray-500">
                                                        <div className="flex flex-col items-center">
                                                            <MagnifyingGlassIcon className="h-10 w-10 text-gray-300 mb-2" />
                                                            <p className="font-medium">{searchTerm ? 'Tidak ada pembelian ditemukan' : 'Belum ada data pembelian'}</p>
                                                        </div>
                                                    </td></tr>
                                                ) : pembelianList.map(item => (
                                                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                                        <td className="table-cell">
                                                            <div className="font-mono text-sm font-bold text-gray-900 uppercase">{item.kodePembelian}</div>
                                                            <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(item.createdAt)}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="text-sm font-bold text-gray-800">{item.supplierNama}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="font-bold text-green-600">{formatCurrency(item.finalTotal)}</div>
                                                        </td>
                                                        <td className="table-cell">
                                                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusPembelianColor[item.statusPembelian] ?? 'bg-gray-100 text-gray-600'}`}>
                                                                {item.statusPembelian}
                                                            </span>
                                                        </td>
                                                        <td className="table-cell">
                                                            <div className="flex space-x-1.5">
                                                                <button onClick={() => setDetailPembelian(item)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Detail">
                                                                    <EyeIcon className="h-4 w-4" />
                                                                </button>
                                                                <button onClick={() => executePrint(item)} disabled={printer.isPrinting} className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Cetak">
                                                                    <PrinterIcon className="h-4 w-4" />
                                                                </button>
                                                                <button onClick={() => handleWhatsApp(item)} className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all" title="Kirim WhatsApp">
                                                                    <WhatsAppIcon className="h-4 w-4" />
                                                                </button>
                                                                {canUpdate && item.statusPembelian === 'draft' && (
                                                                <button onClick={() => openEdit(item)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Edit">
                                                                    <PencilIcon className="h-4 w-4" />
                                                                </button>
                                                                )}
                                                                {canDelete && item.statusPembelian === 'cicil' && (
                                                                <button onClick={() => { setVoidTarget(item); setVoidReason(''); }} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Batal Pembelian">
                                                                    <XMarkIcon className="h-4 w-4" />
                                                                </button>
                                                                )}
                                                                {canDelete && item.statusPembelian === 'draft' && (
                                                                <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Hapus">
                                                                    <TrashIcon className="h-4 w-4" />
                                                                </button>
                                                                )}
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
                                                <button onClick={() => loadPembelian(pagination.currentPage - 1)} disabled={!pagination.hasPrevious}
                                                    className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">← Prev</button>
                                                <button onClick={() => loadPembelian(pagination.currentPage + 1)} disabled={!pagination.hasNext}
                                                    className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">Next →</button>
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

                    {/* Review Modal (didefinisikan sebagai const, dirender di list & form view) */}
                    {reviewModal}

                    {/* Detail View Modal */}
                    {detailPembelian && (
                        <div className="modal-overlay animate-fade-in" onClick={() => setDetailPembelian(null)}>
                            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
                                <div className="p-6 bg-gradient-to-br from-slate-700 to-slate-900 text-white sticky top-0 z-20">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-xl font-bold">Detail Transaksi</h2>
                                            <p className="text-slate-300 text-xs font-mono mt-1 uppercase tracking-widest">{detailPembelian.kodePembelian}</p>
                                        </div>
                                        <button onClick={() => setDetailPembelian(null)} className="text-slate-400 hover:text-white transition-colors bg-white/10 p-2 rounded-lg">
                                            <XMarkIcon className="h-5 w-5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="p-6 space-y-6">
                                    {/* Supplier info */}
                                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                            <div>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Pelanggan</p>
                                                <p className="text-2xl font-black text-slate-800 uppercase leading-none">{detailPembelian.supplierNama}</p>
                                            </div>
                                            <div className="sm:text-right">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Status Pembayaran</p>
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm bg-white border ${statusPembelianColor[detailPembelian.statusPembelian]}`}>
                                                    {detailPembelian.statusPembelian}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Item Barang */}
                                    <div>
                                        <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                            <div className="w-8 h-[1px] bg-gray-200"></div> Daftar Barang
                                        </h4>
                                        <div className="space-y-2">
                                            {detailPembelian.details?.map(d => (
                                                <div key={d.id} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                                                    <div>
                                                        <p className="font-bold text-gray-900 uppercase">{d.namaBarangSnapshot}</p>
                                                        <div className="flex gap-2 mt-1">
                                                            <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">Qty: {d.jumlah}</span>
                                                            <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">@ {formatCurrency(d.hargaBeli)}</span>
                                                        </div>
                                                    </div>
                                                    <span className="font-bold text-gray-700">{formatCurrency(d.subtotal)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Summary */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="border border-gray-200 rounded-2xl p-5 space-y-2 text-sm bg-gray-50/50">
                                            <div className="flex justify-between text-gray-500 font-medium pb-2 border-b border-gray-100 mb-2">
                                                <span>Subtotal Barang</span><span className="font-bold text-gray-700">{formatCurrency(detailPembelian.subtotal)}</span>
                                            </div>
                                            {detailPembelian.diskon > 0 && (
                                                <div className="flex justify-between text-red-500 font-bold text-xs uppercase tracking-wide">
                                                    <span>Diskon</span><span>- {formatCurrency(detailPembelian.diskon)}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between text-gray-500 font-medium text-xs">
                                                <span>Pajak ({detailPembelian.persentasePajak}%)</span><span>{formatCurrency(detailPembelian.nilaiPajak)}</span>
                                            </div>
                                            <div className="flex justify-between text-gray-500 font-medium text-xs">
                                                <span>Total Pembelian</span><span>{formatCurrency(detailPembelian.totalPembelian)}</span>
                                            </div>
                                            {(detailPembelian.pembulatan ?? 0) !== 0 && (
                                                <div className="flex justify-between text-gray-400 text-[10px] italic">
                                                    <span>Pembulatan</span><span>{formatCurrency(detailPembelian.pembulatan)}</span>
                                                </div>
                                            )}
                                            <div className="pt-4 mt-2 border-t border-gray-200 flex justify-between items-center">
                                                <span className="font-black text-gray-900 uppercase tracking-wider text-xs">Grand Total</span>
                                                <span className="text-xl font-black text-green-600 leading-none">{formatCurrency(detailPembelian.finalTotal)}</span>
                                            </div>
                                        </div>

                                        <div className="border border-slate-200 bg-slate-50/50 rounded-2xl p-5 space-y-3 flex flex-col justify-center">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Tanggal Beli</span>
                                                <span className="font-black text-slate-700 uppercase">{formatDate(detailPembelian.tanggalPembelian)}</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-slate-200">
                                                <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Status</span>
                                                <span className={`font-black uppercase ${detailPembelian.statusPembelian === 'lunas' ? 'text-green-600' : 'text-gray-500'}`}>{detailPembelian.statusPembelian}</span>
                                            </div>
                                            {detailPembelian.statusPembelian === 'cicil' && (
                                                <>
                                                    <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-slate-200">
                                                        <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Total Dibayar</span>
                                                        <span className="font-black text-slate-700 uppercase">{formatCurrency(detailPembelian.totalDibayar ?? 0)}</span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-slate-200">
                                                        <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Sisa Hutang</span>
                                                        <span className="font-black text-red-500 uppercase">{formatCurrency(detailPembelian.sisaHutang ?? 0)}</span>
                                                    </div>
                                                    {detailPembelian.jatuhTempo && (
                                                        <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-slate-200">
                                                            <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Jatuh Tempo</span>
                                                            <span className="font-black text-amber-600 uppercase">{formatDate(detailPembelian.jatuhTempo)}</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {(detailPembelian.cicilan?.length ?? 0) > 0 && (
                                        <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-xl">
                                            <p className="text-[10px] font-bold text-amber-700 uppercase tracking-widest mb-3">Riwayat Angsuran</p>
                                            <div className="space-y-2">
                                                {detailPembelian.cicilan!.map((c, idx) => {
                                                    const isCancelled = c.status === 'CANCELLED';
                                                    return (
                                                        <div
                                                            key={c.id ?? idx}
                                                            className={`flex justify-between items-start text-xs border rounded-lg px-3 py-2 ${isCancelled ? 'bg-red-50 border-red-100' : 'bg-white border-amber-100'}`}
                                                        >
                                                            <div className="min-w-0">
                                                                <div className={isCancelled ? 'line-through text-slate-400' : ''}>
                                                                    <span className={`font-black mr-2 ${isCancelled ? 'text-slate-400' : 'text-amber-700'}`}>#{c.cicilanKe ?? idx + 1}</span>
                                                                    <span className="font-bold text-slate-700">{formatDate(c.tanggalCicil)}</span>
                                                                    {c.metodePembayaran && <span className="text-indigo-500 ml-2 font-bold uppercase text-[10px]">{c.metodePembayaran}</span>}
                                                                    {c.keterangan && <span className="text-slate-400 ml-2 italic">{c.keterangan}</span>}
                                                                </div>
                                                                {isCancelled && (
                                                                    <div className="mt-1 flex flex-wrap items-center gap-1">
                                                                        <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 text-[9px] font-bold uppercase">Dibatalkan</span>
                                                                        {c.cancelReason && <span className="text-red-500 italic">{c.cancelReason}</span>}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                                                                <span className={`font-black ${isCancelled ? 'text-slate-400 line-through' : 'text-green-600'}`}>{formatCurrency(c.nominal)}</span>
                                                                {!isCancelled && canCancelCicilan && c.id && (
                                                                    <button
                                                                        onClick={() => { setCancelCicilanTarget(c); setCancelCicilanReason(''); }}
                                                                        className="text-[10px] font-semibold text-red-600 hover:text-red-700 hover:underline"
                                                                    >
                                                                        Batalkan
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {detailPembelian.statusPembelian === 'batal' && (
                                        <div className="p-4 bg-red-50/60 border border-red-100 rounded-xl">
                                            <p className="text-[10px] font-bold text-red-600 uppercase tracking-widest mb-1">Pembelian Dibatalkan</p>
                                            <p className="text-sm text-red-800 italic font-medium">{detailPembelian.cancelReason || 'Tanpa alasan'}</p>
                                            {detailPembelian.cancelledAt && (
                                                <p className="text-[10px] text-red-400 mt-1 font-semibold">{formatDate(detailPembelian.cancelledAt)}</p>
                                            )}
                                        </div>
                                    )}

                                    {detailPembelian.keterangan && (
                                        <div className="p-4 bg-yellow-50/50 border border-yellow-100 rounded-xl">
                                            <p className="text-[10px] font-bold text-yellow-700 uppercase tracking-widest mb-1">Catatan</p>
                                            <p className="text-sm text-yellow-900 italic font-medium">{detailPembelian.keterangan}</p>
                                        </div>
                                    )}
                                </div>

                                <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                                    {canDelete && detailPembelian.statusPembelian === 'cicil' && (
                                        <button
                                            onClick={() => { setVoidTarget(detailPembelian); setVoidReason(''); }}
                                            className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg font-bold shadow-md flex items-center gap-2 transform active:scale-95 transition-all"
                                        >
                                            <XMarkIcon className="h-4 w-4" /> Batal Pembelian
                                        </button>
                                    )}
                                    <button
                                        onClick={() => executePrint(detailPembelian)}
                                        disabled={printer.isPrinting}
                                        className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-md flex items-center gap-2 transform active:scale-95 transition-all group"
                                    >
                                        <PrinterIcon className={`h-4 w-4 ${printer.isPrinting ? 'animate-spin' : 'group-hover:animate-bounce'}`} />
                                        {printer.isPrinting ? 'Mencetak...' : printer.defaultPrinter ? `Cetak (${printer.defaultPrinter.type === 'bluetooth' ? printer.defaultPrinter.name : printer.defaultPrinter.type.toUpperCase()})` : 'Cetak'}
                                    </button>
                                    <button
                                        onClick={() => handleWhatsApp(detailPembelian)}
                                        className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-bold shadow-md flex items-center gap-2 transform active:scale-95 transition-all"
                                    >
                                        <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                                    </button>
                                    <button onClick={() => setDetailPembelian(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── Modal Batalkan Angsuran ── */}
                    {cancelCicilanTarget && (
                        <div className="modal-overlay" onClick={() => !isCancellingCicilan && setCancelCicilanTarget(null)}>
                            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
                                <div className="flex justify-between items-center mb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-900">Batalkan Angsuran</h2>
                                        <p className="text-xs text-gray-500">
                                            #{cancelCicilanTarget.cicilanKe ?? '-'} · {formatDate(cancelCicilanTarget.tanggalCicil)} · {formatCurrency(cancelCicilanTarget.nominal)}
                                        </p>
                                    </div>
                                    <button onClick={() => setCancelCicilanTarget(null)} className="p-2 text-gray-400 hover:text-gray-600" disabled={isCancellingCicilan}>
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>

                                <div className="bg-red-50 border border-red-100 rounded-lg p-3 mb-4 text-xs text-red-700">
                                    Angsuran akan ditandai <span className="font-bold">DIBATALKAN</span> dan tidak lagi dihitung ke total dibayar.
                                    Riwayatnya tetap tersimpan. Bila hutang menjadi belum lunas, status pembelian kembali ke <span className="font-bold">cicil</span>.
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Alasan Pembatalan <span className="text-red-500">*</span></label>
                                    <textarea
                                        rows={3}
                                        className="input-field resize-none"
                                        placeholder="Mis. transfer batal / salah input nominal"
                                        value={cancelCicilanReason}
                                        onChange={e => setCancelCicilanReason(e.target.value)}
                                    />
                                </div>

                                <div className="flex justify-end gap-3 mt-6">
                                    <button onClick={() => setCancelCicilanTarget(null)} className="btn-secondary" disabled={isCancellingCicilan}>Batal</button>
                                    <button
                                        onClick={handleCancelCicilan}
                                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm font-semibold"
                                        disabled={isCancellingCicilan}
                                    >
                                        {isCancellingCicilan ? 'Memproses...' : 'Batalkan Angsuran'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── Modal Batal Pembelian (void) ── */}
                    {voidTarget && (
                        <div className="modal-overlay" onClick={() => !isVoiding && setVoidTarget(null)}>
                            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
                                <div className="flex justify-between items-center mb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-900">Batal Pembelian</h2>
                                        <p className="text-xs text-gray-500 font-mono">{voidTarget.kodePembelian} · {voidTarget.supplierNama}</p>
                                    </div>
                                    <button onClick={() => setVoidTarget(null)} className="p-2 text-gray-400 hover:text-gray-600" disabled={isVoiding}>
                                        <XMarkIcon className="h-5 w-5" />
                                    </button>
                                </div>

                                <div className="bg-red-50 border border-red-100 rounded-lg p-3 mb-4 text-xs text-red-700 space-y-1">
                                    <p>Pembelian akan ditandai <span className="font-bold">BATAL</span>: stok yang sempat masuk <span className="font-bold">dibalik</span>, seluruh angsuran dibatalkan, dan hutang dinolkan.</p>
                                    <p className="italic">Bila barang sudah terjual/diretur sehingga stok tak cukup dibalik, pembatalan akan ditolak — gunakan menu Retur.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Alasan Pembatalan <span className="text-red-500">*</span></label>
                                    <textarea
                                        rows={3}
                                        className="input-field resize-none"
                                        placeholder="Mis. salah input supplier / batal beli"
                                        value={voidReason}
                                        onChange={e => setVoidReason(e.target.value)}
                                    />
                                </div>

                                <div className="flex justify-end gap-3 mt-6">
                                    <button onClick={() => setVoidTarget(null)} className="btn-secondary" disabled={isVoiding}>Kembali</button>
                                    <button
                                        onClick={handleVoidPembelian}
                                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm font-semibold"
                                        disabled={isVoiding}
                                    >
                                        {isVoiding ? 'Memproses...' : 'Batalkan Pembelian'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <WhatsAppModal
                        open={!!waTarget}
                        onClose={() => setWaTarget(null)}
                        message={waTarget ? buildTagihanMessage(buildPrintData(waTarget)) : ''}
                        title={waTarget ? `Pembelian ${waTarget.kodePembelian}` : 'Detail Pembelian'}
                    />

                </Layout>
            </ProtectedRoute>
        );
    }

    // ─── Render: Form View ─────────────────────────────────────────────────────

    const filteredBarang = barangMaster;
    const filteredSupplier = supplierList;

    return (
        <ProtectedRoute>
            <Layout>
                {/* Review Modal juga dirender di form view agar popup muncul setelah "Selesaikan Pembelian" */}
                {reviewModal}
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
                                        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-sm">
                                            <div className="flex items-start gap-3">
                                                <div className="w-9 h-9 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
                                                    <span className="text-sm font-black text-gray-800">
                                                        {selectedSupplier.namaSupplier?.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-black text-gray-900 text-sm uppercase tracking-wide truncate">
                                                        {selectedSupplier.namaSupplier}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                                                        {selectedSupplier.namaKontak && (
                                                            <span className="text-xs text-gray-800 font-semibold">{selectedSupplier.namaKontak}</span>
                                                        )}
                                                        {selectedSupplier.noHp && (
                                                            <span className="flex items-center gap-1 text-xs text-gray-800 font-semibold">
                                                                <PhoneIcon className="h-3 w-3 text-gray-500 shrink-0" />
                                                                {selectedSupplier.noHp}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {selectedSupplier.alamat && (
                                                        <div className="flex items-start gap-1.5 mt-1.5 pt-1.5 border-t border-gray-200">
                                                            <MapPinIcon className="h-3 w-3 text-gray-500 shrink-0 mt-0.5" />
                                                            <span className="text-xs text-gray-700 font-medium line-clamp-2 leading-snug">{selectedSupplier.alamat}</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedSupplier(null)}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-lg transition-colors shrink-0"
                                                    title="Hapus pilihan"
                                                >
                                                    <XMarkIcon className="h-4 w-4" />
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
                            <div className="card shadow-sm border border-gray-100 bg-white">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <p className="text-xs font-black text-gray-800 tracking-widest uppercase">Daftar Barang</p>
                                        <span className="text-[10px] font-bold bg-green-100 text-green-700 px-3 py-1 rounded-full uppercase tracking-wider">{formBarang.length} item</span>
                                    </div>
                                    <button onClick={() => setShowBarangModal(true)}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95">
                                        <PlusIcon className="h-4 w-4" /> Tambah Barang
                                    </button>
                                </div>

                                {formBarang.length === 0 ? (
                                    <div className="border-[1.5px] border-dashed border-gray-200 bg-gray-50/50 rounded-xl py-12 flex flex-col items-center">
                                        <p className="text-sm font-medium text-gray-400">Belum ada barang yang ditambahkan</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {formBarang.map((b, idx) => (
                                            <div key={idx} className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md transition-shadow group">
                                                <div className="flex items-start gap-4">
                                                    <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center shrink-0 border border-green-100">
                                                        <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-gray-900 text-sm uppercase tracking-wide">{b.namaBarang}</p>
                                                        <p className="text-[11px] font-medium text-gray-500">{b.kodeBarang}</p>
                                                        <p className="text-[11px] font-medium text-gray-500 mt-1">{formatCurrency(b.hargaBeli)} {b.satuan ? `/ ${b.satuan}` : '/ pcs'}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-6">
                                                    <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg p-0.5 shadow-sm">
                                                        <button
                                                            onClick={() => {
                                                                const newVal = Math.max(1, b.jumlah - 1);
                                                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newVal } : x));
                                                            }}
                                                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded-md transition-colors"
                                                        >-</button>
                                                        <input type="number" min="1" value={b.jumlah}
                                                            onChange={e => {
                                                                const newJml = Math.max(1, parseInt(e.target.value) || 1);
                                                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                                                            }}
                                                            className="w-10 text-sm font-black text-center text-gray-900 bg-transparent border-none focus:ring-0 p-0" />
                                                        <button
                                                            onClick={() => {
                                                                const newVal = b.jumlah + 1;
                                                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newVal } : x));
                                                            }}
                                                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded-md transition-colors"
                                                        >+</button>
                                                    </div>
                                                    <span className="font-black text-green-600 text-base w-28 text-right">{formatCurrency(b.hargaBeli * b.jumlah)}</span>
                                                    <button onClick={() => setFormBarang(prev => prev.filter((_, i) => i !== idx))}
                                                        className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100">
                                                        <TrashIcon className="h-5 w-5" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {formBarang.length > 0 && (
                                            <div className="pt-4 border-t border-dashed border-gray-200 flex justify-between items-center px-2">
                                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Subtotal Barang</span>
                                                <span className="font-black text-green-600 text-lg">{formatCurrency(subtotalBarang)}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right: Summary & Info */}
                        <div className="space-y-4">
                            {/* Ringkasan Biaya */}
                            <div className="card shadow-sm border border-gray-100 bg-white">
                                <div className="flex items-center gap-3 mb-5 border-b border-gray-50 pb-4">
                                    <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center border border-indigo-100">
                                        <svg className="h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 20h16a2 2 0 002-2V6a2 2 0 00-2-2H4a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <h3 className="font-bold text-gray-900 tracking-wide text-sm">Ringkasan Biaya</h3>
                                </div>

                                <div className="space-y-4">
                                    {/* Status Badges */}
                                    <div className="grid grid-cols-2 gap-3 pb-4 border-b border-gray-100">
                                        <div>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Status Pembelian</p>
                                            <span className={`inline-block px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border shadow-sm bg-white ${(editingPembelian?.statusPembelian || statusPembelian) === 'lunas' ? 'border-green-500 text-green-700' : 'border-gray-200 text-gray-600'}`}>
                                                {editingPembelian?.statusPembelian || statusPembelian}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500 font-medium">Subtotal Barang</span>
                                        <span className="font-bold text-gray-900">{formatCurrency(calc.sub)}</span>
                                    </div>

                                    {/* Diskon side-by-side */}
                                    <div className="pt-2">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">DISKON (%)</label>
                                                <div className="relative">
                                                    <input type="number" min="0" max="100" value={diskonPersen}
                                                        onChange={e => {
                                                            let v = parseFloat(e.target.value) || 0;
                                                            if (v > 100) v = 100;
                                                            if (v < 0) v = 0;
                                                            setDiskonPersen(v);
                                                            if (e.target.value) setDiskon(0);
                                                        }}
                                                        className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 text-center focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all" placeholder="0" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">DISKON (RP)</label>
                                                <div className="relative">
                                                    <input type="number" min="0" value={diskon}
                                                        onChange={e => { setDiskon(parseInt(e.target.value) || 0); if (e.target.value) setDiskonPersen(0); }}
                                                        className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 text-center focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all" placeholder="0" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Rincian dihitung realtime di sisi klien (mirror PembelianService) */}
                                    {calc.diskonAmount > 0 && (
                                        <div className="flex justify-between text-sm items-center pt-2 text-red-500">
                                            <span className="font-medium">Diskon {diskonPersen > 0 ? `(${diskonPersen}%)` : ''}</span>
                                            <span className="font-bold">− {formatCurrency(calc.diskonAmount)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-sm items-center pt-2">
                                        <span className="text-gray-500 font-medium">Pajak ({calc.pajakPersen}%)</span>
                                        <span className="font-bold text-gray-900">{formatCurrency(calc.nilaiPajak)}</span>
                                    </div>
                                    <div className="flex justify-between text-sm items-center">
                                        <span className="text-gray-500 font-medium">Total Pembelian</span>
                                        <span className="font-bold text-gray-900">{formatCurrency(calc.totalPembelian)}</span>
                                    </div>
                                    {calc.pembulatan !== 0 && (
                                        <div className="flex justify-between text-sm items-center text-gray-500">
                                            <span className="font-medium">Pembulatan</span>
                                            <span className="font-bold text-gray-900">{formatCurrency(calc.pembulatan)}</span>
                                        </div>
                                    )}

                                    <div className="border-t border-dashed border-gray-200 pt-4 mt-2">
                                        <div className="flex justify-between items-center">
                                            <span className="font-black text-gray-800 text-sm uppercase tracking-wide">Final Total</span>
                                            <span className="font-black text-2xl text-blue-600">{formatCurrency(calc.finalTotal)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Info & Catatan */}
                            <div className="card shadow-sm border border-gray-100 bg-white">
                                <div className="flex items-center gap-3 mb-5 border-b border-gray-50 pb-4">
                                    <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center border border-emerald-100">
                                        <svg className="h-4 w-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                    </div>
                                    <h3 className="font-bold text-gray-900 tracking-wide text-sm">Status & Catatan</h3>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Keterangan Internal</label>
                                        <AutoGrowTextarea
                                            className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-100 transition-all"
                                            rows={3} placeholder="Tuliskan keterangan..." value={keterangan} onChange={e => setKeterangan(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Submit — buka preview (tanpa call API); penyimpanan saat konfirmasi */}
                            <button onClick={handleSubmit}
                                className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-black text-sm tracking-wide shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:shadow-xl hover:shadow-indigo-200 transform active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                                <><svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>{editingPembelian ? 'Simpan Perubahan' : 'Selesaikan Pembelian'}</>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Supplier Modal */}
                {showSupplierModal && (
                    <Modal
                        open
                        onClose={() => setShowSupplierModal(false)}
                        overlayClassName="animate-fade-in"
                        ariaLabel="Pilih Supplier"
                        contentClassName="max-w-lg p-0 rounded-2xl shadow-2xl overflow-hidden mx-4"
                    >
                        <div className="relative p-6 bg-gradient-to-br from-indigo-600 to-blue-500 text-white overflow-hidden">
                            <div className="absolute -top-6 -right-6 w-24 h-24 bg-white/10 rounded-full" />
                            <div className="absolute -bottom-8 -left-4 w-20 h-20 bg-white/5 rounded-full" />
                            <div className="relative flex items-start justify-between">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <UserCircleIcon className="h-5 w-5 text-indigo-200" />
                                        <p className="text-[10px] font-bold text-indigo-200 uppercase tracking-[0.2em]">Database Supplier</p>
                                    </div>
                                    <h2 className="text-xl font-black tracking-tight">Cari Supplier</h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowSupplierModal(false)}
                                    className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-all"
                                >
                                    <XMarkIcon className="h-4 w-4" />
                                </button>
                            </div>
                            <div className="relative mt-4">
                                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Masukkan nama supplier..."
                                    className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border-none rounded-xl text-sm font-medium shadow-lg placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-white/50"
                                    value={supplierSearch}
                                    onChange={e => setSupplierSearch(e.target.value)}
                                    autoFocus
                                />
                            </div>
                        </div>

                        {!supplierLoading && filteredSupplier.length > 0 && (
                            <div className="px-4 pt-3 pb-1">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                    {filteredSupplier.length} supplier ditemukan
                                </p>
                            </div>
                        )}

                        <div className="max-h-[380px] overflow-y-auto px-3 pb-4 pt-1">
                            {supplierLoading ? (
                                <div className="flex flex-col items-center justify-center py-14">
                                    <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin mb-3" />
                                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Mencari data...</p>
                                </div>
                            ) : filteredSupplier.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-14">
                                    <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-3">
                                        <UserCircleIcon className="h-8 w-8 text-gray-300" />
                                    </div>
                                    <p className="text-gray-500 font-bold text-sm">Tidak Ada Hasil</p>
                                    <p className="text-gray-400 text-xs mt-1">Coba kata kunci yang berbeda</p>
                                </div>
                            ) : (
                                <div className="space-y-2 mt-1">
                                    {filteredSupplier.map(s => (
                                        <div
                                            key={s.id}
                                            onClick={() => { setSelectedSupplier(s); setShowSupplierModal(false); }}
                                            className="group relative p-4 bg-white border border-gray-100 rounded-xl hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-50 cursor-pointer transition-all duration-200"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center shrink-0 group-hover:from-indigo-200 group-hover:to-blue-200 transition-colors">
                                                    <span className="text-sm font-black text-indigo-600">
                                                        {s.namaSupplier?.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-bold text-gray-900 group-hover:text-indigo-700 transition-colors text-sm leading-tight truncate uppercase">
                                                        {s.namaSupplier}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                                                        {s.namaKontak && (
                                                            <span className="text-[10px] text-gray-500 font-semibold">{s.namaKontak}</span>
                                                        )}
                                                        {s.noHp && (
                                                            <span className="flex items-center gap-1 text-[10px] text-gray-500 font-semibold">
                                                                <PhoneIcon className="h-3 w-3 text-indigo-400" />
                                                                {s.noHp}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {s.alamat && (
                                                        <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-gray-50">
                                                            <MapPinIcon className="h-3 w-3 text-gray-300 shrink-0" />
                                                            <span className="text-[10px] text-gray-400 line-clamp-1">{s.alamat}</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="shrink-0 w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all group-hover:bg-indigo-100">
                                                    <svg className="h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                                    </svg>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </Modal>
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
                            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto bg-gray-50/50 min-h-[300px]">
                                {barangLoading ? (
                                    <div className="col-span-full flex flex-col items-center justify-center py-20">
                                        <div className="w-10 h-10 border-4 border-emerald-100 border-t-emerald-500 rounded-full animate-spin mb-3"></div>
                                        <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Mencari barang...</p>
                                    </div>
                                ) : (
                                    <>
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
                                                        <p className="text-[11px] font-medium text-gray-500 mt-1">{b.kodeBarang}</p>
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
                                                                    kodeBarang: b.kodeBarang,
                                                                    hargaBeli: b.hargaBeli, stok: b.stok, satuan: b.satuanNama, jumlah,
                                                                }]);
                                                            }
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
                                                <p className="text-gray-500 text-sm font-bold uppercase tracking-wider">Barang tidak ditemukan</p>
                                                <p className="text-gray-400 text-xs mt-1">Gunakan kata kunci pencarian yang lebih umum.</p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </Layout>
        </ProtectedRoute>
    );
}