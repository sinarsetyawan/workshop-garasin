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
    PrinterIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import {
    connectAndPrint,
    requestSerialPort,
    printToSerialPort,
    printReceiptHTML,
    PrintData,
    getAuthorizedBluetoothDevices,
    getAuthorizedSerialPorts,
} from '@/lib/thermal-printer';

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
    const [barangLoading, setBarangLoading] = useState(false);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Printer state
    type PrinterConfig =
        | { type: 'bluetooth'; name: string }
        | { type: 'usb'; name: string; vid: number; pid: number; baud?: number }
        | { type: 'pdf' };
    const [defaultPrinter, setDefaultPrinterState] = useState<PrinterConfig | null>(null);
    const [showPrinterSettings, setShowPrinterSettings] = useState(false);
    const [isSavingPrinter, setIsSavingPrinter] = useState(false);
    const [isPrinting, setIsPrinting] = useState(false);
    const [authorizedPorts, setAuthorizedPorts] = useState<any[]>([]);
    const [isTestingPort, setIsTestingPort] = useState<number | null>(null);
    const [isTestingBluetooth, setIsTestingBluetooth] = useState(false);
    const [printTarget, setPrintTarget] = useState<Pembelian | null>(null);
    const [showPrintModal, setShowPrintModal] = useState(false);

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

    const loadBarang = async (search = '') => {
        try {
            setBarangLoading(true);
            const res = await barangApi.getAll({ search, status: '1', perPage: 20 });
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

    // ─── Printer helpers ─────────────────────────────────────────────────────

    const saveDefaultPrinter = (config: PrinterConfig) => {
        setDefaultPrinterState(config);
        localStorage.setItem('default_printer_config_pembelian', JSON.stringify(config));
    };
    const clearDefaultPrinter = () => {
        setDefaultPrinterState(null);
        localStorage.removeItem('default_printer_config_pembelian');
    };
    const loadAuthorizedPorts = async () => {
        try { setAuthorizedPorts(await getAuthorizedSerialPorts()); } catch { /* ignore */ }
    };

    useEffect(() => {
        const saved = localStorage.getItem('default_printer_config_pembelian');
        if (saved) { try { setDefaultPrinterState(JSON.parse(saved)); } catch { /* ignore */ } }
    }, []);

    const buildPrintData = (target: Pembelian): PrintData => ({
        kode_transaksi: target.kodePembelian,
        tanggal_transaksi: target.tanggalPembelian,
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
    });

    const testPrintPort = async (port: any, index: number, baud = 9600) => {
        setIsTestingPort(index);
        try {
            const td: PrintData = {
                kode_transaksi: 'TEST-' + baud, tanggal_transaksi: new Date().toISOString(),
                pelanggan: { nama: 'TES PRINTER' },
                items: [{ nama_barang: 'TES KONEKSI', jumlah: 1, harga_satuan: 0, subtotal: 0 }],
                total_harga: 0, status_transaksi: 'testing',
            };
            await printToSerialPort(port, td, baud);
            setSuccess(`Cetak tes BERHASIL Port ${index + 1} (${baud} baud)`);
        } catch {
            if (baud === 9600) return testPrintPort(port, index, 115200);
            setError('Gagal cetak tes port');
        } finally { setIsTestingPort(null); }
    };

    const testBluetoothPrint = async () => {
        setIsTestingBluetooth(true);
        try {
            const td: PrintData = {
                kode_transaksi: 'TEST-BLE', tanggal_transaksi: new Date().toISOString(),
                pelanggan: { nama: 'TES KONEKSI BLE' },
                items: [{ nama_barang: 'TES CETAK BLUETOOTH', jumlah: 1, harga_satuan: 0, subtotal: 0 }],
                total_harga: 0, status_transaksi: 'testing',
            };
            const authorized = await getAuthorizedBluetoothDevices();
            const bleDevice = defaultPrinter?.type === 'bluetooth'
                ? authorized.find(d => d.name === (defaultPrinter as any).name)
                : undefined;
            if (bleDevice) { await connectAndPrint(td, bleDevice); }
            else { await connectAndPrint(td); }
            setSuccess('✅ Test BLE BERHASIL!');
        } catch (err: any) {
            if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
                setError(`Test BLE gagal: ${err.message}`);
        } finally { setIsTestingBluetooth(false); }
    };

    const pickAndSaveBluetooth = async () => {
        setIsSavingPrinter(true);
        try {
            const device: any = await (navigator as any).bluetooth.requestDevice({
                filters: [
                    { namePrefix: 'RPP' }, { namePrefix: 'MTP' }, { namePrefix: 'POS' },
                    { namePrefix: 'Printer' }, { namePrefix: 'Thermal' }, { namePrefix: 'BT' },
                    { namePrefix: 'ZJ' }, { namePrefix: 'MP' }, { namePrefix: 'ESC' },
                    { namePrefix: 'SPP' }, { namePrefix: 'Goojprt' }, { namePrefix: 'Star' },
                ],
                optionalServices: [
                    '000018f0-0000-1000-8000-00805f9b34fb', '00001101-0000-1000-8000-00805f9b34fb',
                    '0000ff00-0000-1000-8000-00805f9b34fb', '49535343-fe7d-4ae5-8fa9-9fafd205e455',
                    '6e400001-b5a3-f393-e0a9-e50e24dcca9e', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
                ],
            });
            const name = device.name || 'Bluetooth Printer';
            saveDefaultPrinter({ type: 'bluetooth', name });
            setSuccess(`Printer "${name}" disimpan`);
        } catch (err: any) {
            if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
                setError(err.message || 'Gagal memilih printer Bluetooth');
        } finally { setIsSavingPrinter(false); }
    };

    const pickAndSaveUSB = async () => {
        setIsSavingPrinter(true);
        let port: any;
        try { port = await requestSerialPort(); }
        catch (err: any) {
            if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
                setError(err.message || 'Gagal memilih port');
            setIsSavingPrinter(false); return;
        }
        try {
            const info = port.getInfo();
            const name = `USB (VID:${info.usbVendorId?.toString(16)?.toUpperCase() || '?'})`;
            saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0 });
            setSuccess('Port USB disimpan');
        } catch (err: any) { setError(err.message || 'Gagal'); }
        finally { setIsSavingPrinter(false); loadAuthorizedPorts(); }
    };

    const executePrint = async (target: Pembelian) => {
        if (!defaultPrinter) { setShowPrinterSettings(true); return; }
        setIsPrinting(true);
        const printData = buildPrintData(target);
        try {
            if (defaultPrinter.type === 'bluetooth') {
                const authorized = await getAuthorizedBluetoothDevices();
                const bleDevice = authorized.find(d => d.name === defaultPrinter.name);
                if (bleDevice) {
                    try { await connectAndPrint(printData, bleDevice); setSuccess('✅ Struk dicetak via Bluetooth'); return; }
                    catch (e) {
                        const ports = await getAuthorizedSerialPorts();
                        if (ports.length > 0) {
                            await printToSerialPort(ports[0], printData, (defaultPrinter as any).baud || 115200);
                            setSuccess('✅ Struk dicetak'); return;
                        }
                        throw e;
                    }
                }
                await connectAndPrint(printData);
                setSuccess('✅ Struk dicetak via Bluetooth');
            } else if (defaultPrinter.type === 'usb') {
                const ports = await getAuthorizedSerialPorts();
                if (!ports.length) { setError('Port USB tidak tersedia. Buka pengaturan printer.'); return; }
                const cfg = defaultPrinter as any;
                const port = ports.find(p => { const i = p.getInfo(); return cfg.vid && i.usbVendorId === cfg.vid && i.usbProductId === cfg.pid; }) || ports[0];
                await printToSerialPort(port, printData, cfg.baud || 115200);
                setSuccess('✅ Struk dicetak via USB');
            } else {
                printReceiptHTML(printData);
            }
        } catch (err: any) {
            setError(err.message || 'Gagal mencetak');
        } finally { setIsPrinting(false); }
    };

    const handlePrintThermal = async () => {
        const target = printTarget || detailPembelian;
        if (!target) return;
        setShowPrintModal(false);
        try { await connectAndPrint(buildPrintData(target)); setSuccess('Struk dicetak via Bluetooth'); }
        catch (err: any) {
            if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
                setError(err.message || 'Gagal mencetak');
        }
    };
    const handlePrintUSB = async () => {
        const target = printTarget || detailPembelian;
        if (!target) return;
        let port: any;
        try { port = await requestSerialPort(); } catch { return; }
        setShowPrintModal(false);
        try { await printToSerialPort(port, buildPrintData(target)); setSuccess('Struk dicetak via USB'); }
        catch (err: any) { setError(err.message || 'Gagal mencetak USB'); }
    };
    const handlePrintPDF = () => {
        const target = printTarget || detailPembelian;
        if (!target) return;
        setShowPrintModal(false);
        printReceiptHTML(buildPrintData(target));
    };

    // ─────────────────────────────────────────────────────────────────────────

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
                                <p className="text-gray-600">Kelola pembelian barang dari supplier</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => { loadAuthorizedPorts(); setShowPrinterSettings(true); }}
                                    title="Pengaturan Printer"
                                    className={`p-2.5 rounded-xl border transition-all ${defaultPrinter ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'}`}
                                >
                                    <PrinterIcon className="h-5 w-5" />
                                </button>
                                <button onClick={openCreate} className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all">
                                    <PlusIcon className="h-5 w-5 mr-2" />
                                    Pembelian Baru
                                </button>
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
                                                            <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(item.tanggalPembelian)}</div>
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
                                                                <button onClick={() => executePrint(item)} disabled={isPrinting} className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Cetak">
                                                                    <PrinterIcon className="h-4 w-4" />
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

                    {/* Review Modal - Modernized Design */}
                    {reviewPembelian && (
                        <div className="modal-overlay animate-in fade-in duration-200" onClick={() => setReviewPembelian(null)}>
                            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-[2rem] shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>

                                {/* Header: Gradient + Code + Status */}
                                <div className="relative p-8 bg-gradient-to-br from-indigo-600 to-blue-500 text-white overflow-hidden">
                                    <div className="absolute top-[-10%] right-[-10%] w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
                                    <div className="relative flex items-center justify-between">
                                        <div>
                                            <h2 className="text-2xl font-black tracking-tight mb-1">Review Pembelian</h2>
                                            <p className="text-white/80 font-mono text-sm tracking-wider uppercase">{reviewPembelian.kodePembelian}</p>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <span className="px-4 py-1.5 bg-white/20 backdrop-blur-md text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] border border-white/20">
                                                {reviewStatus.toUpperCase()}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-8 space-y-8 bg-slate-50/30">

                                    {/* Supplier Card */}
                                    <div className="relative group">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3 ml-1">Data Supplier</p>
                                        <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm group-hover:shadow-md transition-all">
                                            <div className="flex items-start gap-4">
                                                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center border border-indigo-100 shrink-0">
                                                    <UserCircleIcon className="h-6 w-6 text-indigo-500" />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-lg font-black text-gray-900 uppercase tracking-tight leading-none mb-1">{reviewPembelian.supplierNama}</p>
                                                    <p className="text-sm font-bold text-indigo-600 mb-2">Tanggal: {formatDate(reviewPembelian.tanggalPembelian)}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Item List: Goods */}
                                    <div className="space-y-4">
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1 ml-1">Item Barang</p>
                                        {reviewPembelian.details.map(b => (
                                            <div key={b.id} className="bg-white border border-gray-100 p-5 rounded-3xl flex justify-between items-center group hover:border-green-200 transition-all shadow-sm">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center border border-green-100 shrink-0">
                                                        <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-gray-900 text-sm uppercase tracking-wide">{b.namaBarangSnapshot}</p>
                                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{b.kodeBarang}</p>
                                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">@ {formatCurrency(b.hargaBarangSnapshot)}</p>
                                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Qty: {b.jumlah} {b.satuan}</p>
                                                    </div>
                                                </div>
                                                <span className="font-black text-green-600 text-base">{formatCurrency(b.subtotal)}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Financial Summary */}
                                    <div className="bg-white border border-gray-100 rounded-[2.5rem] p-8 shadow-sm">
                                        <div className="space-y-4 mb-8">
                                            <div className="flex justify-between text-sm font-bold text-gray-400 italic">
                                                <span>Subtotal Barang</span>
                                                <span>{formatCurrency(reviewPembelian.subtotal)}</span>
                                            </div>
                                            <div className="flex justify-between text-sm font-bold text-red-500">
                                                <span>Diskon</span>
                                                <span className="font-black">- {formatCurrency(reviewPembelian.diskon)}</span>
                                            </div>
                                            <div className="flex justify-between text-sm font-bold text-gray-500">
                                                <span>Pajak ({reviewPembelian.persentasePajak ?? 0}%)</span>
                                                <span className="font-black">{formatCurrency(reviewPembelian.nilaiPajak ?? 0)}</span>
                                            </div>
                                            <div className="flex justify-between text-sm font-bold text-gray-500">
                                                <span>Total Pembelian</span>
                                                <span className="font-black">{formatCurrency(reviewPembelian.totalPembelian)}</span>
                                            </div>
                                            {(reviewPembelian.pembulatan ?? 0) !== 0 && (
                                                <div className="flex justify-between text-xs font-bold text-gray-400 italic pt-1 border-t border-gray-50">
                                                    <span>Pembulatan</span>
                                                    <span>{formatCurrency(reviewPembelian.pembulatan)}</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="pt-6 border-t border-dashed border-gray-200 flex justify-between items-center">
                                            <p className="text-sm font-black text-gray-900 uppercase tracking-[0.2em]">Total Pembelian</p>
                                            <p className="text-4xl font-black text-green-500 tracking-tighter">
                                                <span className="text-xl mr-1">Rp</span>
                                                {formatCurrency(reviewPembelian.finalTotal).replace('Rp', '').trim()}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Confirmation Container */}
                                    <div className="bg-white border border-indigo-100 rounded-[2.5rem] p-8 shadow-lg shadow-indigo-500/5 space-y-6">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                                                <CheckCircleIcon className="h-6 w-6" />
                                            </div>
                                            <h3 className="font-black text-gray-900 uppercase tracking-widest text-sm">Konfirmasi Status</h3>
                                        </div>

                                        <div className="space-y-4">
                                            <div>
                                                <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Update Status</label>
                                                <select className="w-full px-4 py-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all appearance-none cursor-pointer"
                                                    value={reviewStatus} onChange={e => setReviewStatus(e.target.value)}>
                                                    <option value="draft">⏳ Draft</option>
                                                    <option value="lunas">✅ Lunas</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Footer Actions */}
                                <div className="sticky bottom-0 bg-white/80 backdrop-blur-md p-6 border-t border-gray-100 flex items-center justify-end gap-4">
                                    <button onClick={() => setReviewPembelian(null)}
                                        className="px-8 py-4 bg-slate-600 hover:bg-slate-700 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] shadow-lg shadow-slate-200 transition-all active:scale-95 disabled:opacity-50"
                                        disabled={isUpdatingStatus}>
                                        Nanti Saja
                                    </button>
                                    <button onClick={handleConfirmStatus} disabled={isUpdatingStatus}
                                        className="px-8 py-4 rounded-2xl text-white font-black text-[11px] uppercase tracking-[0.2em] shadow-xl transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 bg-blue-600 hover:bg-blue-700 shadow-blue-200">
                                        {isUpdatingStatus ? (
                                            <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Memperbarui...</>
                                        ) : (
                                            <>Simpan & Selesai</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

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
                                        </div>
                                    </div>

                                    {detailPembelian.keterangan && (
                                        <div className="p-4 bg-yellow-50/50 border border-yellow-100 rounded-xl">
                                            <p className="text-[10px] font-bold text-yellow-700 uppercase tracking-widest mb-1">Catatan</p>
                                            <p className="text-sm text-yellow-900 italic font-medium">{detailPembelian.keterangan}</p>
                                        </div>
                                    )}
                                </div>

                                <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                                    <button
                                        onClick={() => executePrint(detailPembelian)}
                                        disabled={isPrinting}
                                        className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-md flex items-center gap-2 transform active:scale-95 transition-all group"
                                    >
                                        <PrinterIcon className={`h-4 w-4 ${isPrinting ? 'animate-spin' : 'group-hover:animate-bounce'}`} />
                                        {isPrinting ? 'Mencetak...' : defaultPrinter ? `Cetak (${defaultPrinter.type === 'bluetooth' ? defaultPrinter.name : defaultPrinter.type.toUpperCase()})` : 'Cetak'}
                                    </button>
                                    <button onClick={() => setDetailPembelian(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Printer Settings Modal */}
                    {showPrinterSettings && (
                        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowPrinterSettings(false)}>
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
                                <div className="bg-gradient-to-r from-indigo-700 to-violet-800 p-5 text-white">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <PrinterIcon className="h-6 w-6" />
                                            <div>
                                                <h3 className="font-bold text-lg">Pengaturan Printer</h3>
                                                <p className="text-indigo-200 text-xs mt-0.5">Simpan printer default untuk cetak langsung</p>
                                            </div>
                                        </div>
                                        <button onClick={() => setShowPrinterSettings(false)} className="text-indigo-300 hover:text-white transition-colors"><XMarkIcon className="h-5 w-5" /></button>
                                    </div>
                                </div>

                                {defaultPrinter ? (
                                    <div className="mx-5 mt-5 space-y-2">
                                        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                                <div>
                                                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Printer Aktif</p>
                                                    <p className="text-sm font-bold text-emerald-900">{defaultPrinter.type === 'pdf' ? 'PDF / Browser Print' : (defaultPrinter as any).name}</p>
                                                    <p className="text-[10px] text-emerald-600 mt-0.5 capitalize">{defaultPrinter.type}</p>
                                                </div>
                                            </div>
                                            <button onClick={clearDefaultPrinter} className="text-xs font-bold text-red-500 hover:text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-all border border-red-200">Hapus</button>
                                        </div>
                                        {defaultPrinter.type === 'bluetooth' && (
                                            <button onClick={testBluetoothPrint} disabled={isTestingBluetooth}
                                                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition-all disabled:opacity-50">
                                                <svg className={`h-4 w-4 ${isTestingBluetooth ? 'animate-spin' : ''}`} fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.29 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z" />
                                                </svg>
                                                {isTestingBluetooth ? 'Menguji...' : `Test Cetak BLE "${(defaultPrinter as any).name}"`}
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="mx-5 mt-5 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                                        <p className="text-xs font-bold text-amber-700">⚠️ Belum ada printer default. Pilih di bawah.</p>
                                    </div>
                                )}

                                <div className="p-5 flex flex-col gap-3">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Pilih Printer</p>
                                    <div className="flex gap-2">
                                        <button onClick={pickAndSaveBluetooth} disabled={isSavingPrinter}
                                            className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-blue-100 bg-blue-50 hover:bg-blue-100 transition-all disabled:opacity-50">
                                            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
                                                <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.29 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z" />
                                                </svg>
                                            </div>
                                            <span className="text-[10px] font-bold text-blue-800">Bluetooth BLE</span>
                                        </button>
                                        <button onClick={pickAndSaveUSB} disabled={isSavingPrinter}
                                            className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-violet-100 bg-violet-50 hover:bg-violet-100 transition-all disabled:opacity-50">
                                            <div className="w-10 h-10 rounded-lg bg-violet-600 flex items-center justify-center">
                                                <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                                                </svg>
                                            </div>
                                            <span className="text-[10px] font-bold text-violet-800">USB / Serial</span>
                                        </button>
                                        <button onClick={() => { saveDefaultPrinter({ type: 'pdf' }); setShowPrinterSettings(false); }}
                                            className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-rose-100 bg-rose-50 hover:bg-rose-100 transition-all">
                                            <div className="w-10 h-10 rounded-lg bg-rose-600 flex items-center justify-center">
                                                <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                </svg>
                                            </div>
                                            <span className="text-[10px] font-bold text-rose-800">PDF</span>
                                        </button>
                                    </div>

                                    {authorizedPorts.length > 0 && (
                                        <div className="mt-1 space-y-2">
                                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Port Serial Terdaftar</p>
                                            {authorizedPorts.map((port, idx) => {
                                                const info = port.getInfo();
                                                return (
                                                    <div key={idx} className="p-3 border rounded-xl bg-gray-50 flex items-center justify-between group">
                                                        <span className="text-xs font-bold text-gray-700">Port {idx + 1} {info.usbVendorId ? `(USB ${info.usbVendorId.toString(16).toUpperCase()})` : '(BT/Other)'}</span>
                                                        <div className="flex gap-1.5">
                                                            <button onClick={() => testPrintPort(port, idx)} disabled={isTestingPort !== null}
                                                                className="px-2 py-1 bg-white border border-gray-200 rounded text-[9px] font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                                                                {isTestingPort === idx ? 'Testing...' : 'Test'}
                                                            </button>
                                                            <button onClick={() => {
                                                                const name = info.usbVendorId ? `USB (VID:${info.usbVendorId.toString(16).toUpperCase()})` : `Serial Port ${idx + 1}`;
                                                                saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0, baud: 9600, _idxHint: idx } as any);
                                                                setSuccess(`Port ${idx + 1} dipilih`);
                                                            }} className="px-2 py-1 rounded text-[9px] font-bold bg-blue-600 text-white hover:bg-blue-700">Pilih</button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                                <div className="px-5 pb-5">
                                    <button onClick={() => setShowPrinterSettings(false)} className="w-full py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-all">Tutup</button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* One-time Print Modal */}
                    {showPrintModal && (
                        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowPrintModal(false)}>
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
                                <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-5 text-white">
                                    <div className="flex items-center gap-3">
                                        <PrinterIcon className="h-6 w-6" />
                                        <div>
                                            <h3 className="font-bold text-lg">Cetak Struk</h3>
                                            <p className="text-indigo-100 text-xs">{printTarget?.kodePembelian || ''}</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-5 flex flex-col gap-3">
                                    <button onClick={handlePrintThermal} className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-blue-100 bg-blue-50 hover:bg-blue-100 transition-all text-left">
                                        <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                                            <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.29 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z" /></svg>
                                        </div>
                                        <div><div className="font-bold text-blue-800">Bluetooth Thermal</div><div className="text-xs text-blue-600 mt-0.5">Printer BLE 58mm/80mm</div></div>
                                    </button>
                                    <button onClick={handlePrintUSB} className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-violet-100 bg-violet-50 hover:bg-violet-100 transition-all text-left">
                                        <div className="w-11 h-11 rounded-xl bg-violet-600 flex items-center justify-center shrink-0">
                                            <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" /></svg>
                                        </div>
                                        <div><div className="font-bold text-violet-800">USB / Serial</div><div className="text-xs text-violet-600 mt-0.5">Printer via kabel USB</div></div>
                                    </button>
                                    <button onClick={handlePrintPDF} className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-rose-100 bg-rose-50 hover:bg-rose-100 transition-all text-left">
                                        <div className="w-11 h-11 rounded-xl bg-rose-600 flex items-center justify-center shrink-0">
                                            <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                                        </div>
                                        <div><div className="font-bold text-rose-800">PDF / Browser</div><div className="text-xs text-rose-600 mt-0.5">Cetak via dialog browser</div></div>
                                    </button>
                                    <button onClick={() => setShowPrintModal(false)} className="w-full py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium">Batal</button>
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

    // ─── Render: Form View ─────────────────────────────────────────────────────

    const filteredBarang = barangMaster;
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
                                                    <p className="font-bold text-blue-900 text-lg">{selectedSupplier.namaSupplier}</p>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="text-sm text-blue-700 bg-blue-200/50 px-2 py-0.5 rounded text-xs font-medium">
                                                            Nama : {selectedSupplier.namaKontak}
                                                        </span>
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
                                        <span className="text-gray-500 font-medium">Total Barang</span>
                                        <span className="font-bold text-gray-900">{formatCurrency(editingPembelian ? editingPembelian.subtotal : subtotalBarang)}</span>
                                    </div>

                                    {/* Diskon side-by-side */}
                                    <div className="pt-2">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">DISKON (%)</label>
                                                <div className="relative">
                                                    <input type="number" min="0" max="100" value={0} disabled
                                                        className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-bold text-gray-500 text-center focus:outline-none cursor-not-allowed" placeholder="0" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">DISKON (RP)</label>
                                                <div className="relative">
                                                    <input type="number" min="0" value={diskon}
                                                        onChange={e => setDiskon(parseInt(e.target.value) || 0)}
                                                        className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 text-center focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all" placeholder="0" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {editingPembelian && (
                                        <>
                                            <div className="flex justify-between text-sm items-center pt-2">
                                                <span className="text-gray-500 font-medium">Diskon</span>
                                                <span className="font-bold text-gray-900">{formatCurrency(editingPembelian.diskon)}</span>
                                            </div>
                                            <div className="flex justify-between text-sm items-center">
                                                <span className="text-gray-500 font-medium">Pajak ({editingPembelian.persentasePajak || 0}%)</span>
                                                <span className="font-bold text-gray-900">{formatCurrency(editingPembelian.nilaiPajak || 0)}</span>
                                            </div>
                                            <div className="flex justify-between text-sm items-center">
                                                <span className="text-gray-500 font-medium">Total Pembelian</span>
                                                <span className="font-bold text-gray-900">{formatCurrency(editingPembelian.totalPembelian)}</span>
                                            </div>
                                            {(editingPembelian.pembulatan ?? 0) !== 0 && (
                                                <div className="flex justify-between text-sm items-center text-gray-500">
                                                    <span className="font-medium">Pembulatan</span>
                                                    <span className="font-bold text-gray-900">{formatCurrency(editingPembelian.pembulatan)}</span>
                                                </div>
                                            )}
                                        </>
                                    )}

                                    {!editingPembelian && (
                                        <div className="flex items-start gap-2.5 p-3.5 bg-blue-50/80 border border-blue-100/50 rounded-xl mt-4">
                                            <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                                                <svg className="h-3 w-3 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                            </div>
                                            <p className="text-[11px] text-blue-700 font-medium leading-relaxed">
                                                Pajak dan pembulatan dihitung otomatis saat review atau setelah disimpan.
                                            </p>
                                        </div>
                                    )}

                                    {editingPembelian && (
                                        <div className="border-t border-dashed border-gray-200 pt-4 mt-2">
                                            <div className="flex justify-between items-center">
                                                <span className="font-black text-gray-800 text-sm uppercase tracking-wide">Final Total</span>
                                                <span className="font-black text-2xl text-blue-600">{formatCurrency(editingPembelian.finalTotal)}</span>
                                            </div>
                                        </div>
                                    )}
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
                                        <textarea
                                            className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-100 transition-all resize-none"
                                            rows={3} placeholder="Tuliskan keterangan..." value={keterangan} onChange={e => setKeterangan(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>

                            <button onClick={handleSubmit} disabled={isSubmitting}
                                className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-black text-sm tracking-wide shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:shadow-xl hover:shadow-indigo-200 transform active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                                {isSubmitting ? (
                                    <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Memproses...</>
                                ) : (
                                    <><svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>{editingPembelian ? 'Simpan Perubahan' : 'Selesaikan Pembelian'}</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Supplier Modal */}
                {showSupplierModal && (
                    <div className="modal-overlay animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowSupplierModal(false)}>
                        <div className="modal-content w-full max-w-lg rounded-[28px] shadow-2xl p-0 overflow-hidden bg-white mx-4" onClick={e => e.stopPropagation()}>
                            {/* Header Section (Solid Blue) */}
                            <div className="pt-8 pb-10 px-8 bg-[#3b60f5] text-white">
                                <div className="flex justify-between items-start mb-2">
                                    <h2 className="text-2xl font-bold">Pilih Supplier</h2>
                                </div>
                                <p className="text-blue-100 text-sm mb-6">Cari dan pilih supplier penyedia barang</p>
                                <div className="relative">
                                    <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-6 w-6 text-gray-400" />
                                    <input type="text" placeholder="Masukkan nama supplier..." className="w-full pl-12 pr-4 py-4 bg-white text-gray-700 border-none rounded-2xl text-base shadow-sm focus:ring-4 focus:ring-blue-400/30 transition-all font-medium"
                                        value={supplierSearch} onChange={e => setSupplierSearch(e.target.value)} />
                                </div>
                            </div>

                            {/* List Section */}
                            <div className="p-4 max-h-[400px] overflow-y-auto bg-white pt-2">
                                {supplierLoading ? (
                                    <div className="flex flex-col items-center justify-center py-12">
                                        <div className="w-10 h-10 border-4 border-blue-100 border-t-[#3b60f5] rounded-full animate-spin mb-3" />
                                        <p className="text-gray-500 text-sm font-medium">Mencari supplier...</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3 mt-2">
                                        {filteredSupplier.map(s => (
                                            <div key={s.id} onClick={() => { setSelectedSupplier(s); setShowSupplierModal(false); }}
                                                className="group p-5 bg-white border border-gray-100 rounded-2xl hover:border-[#3b60f5] hover:shadow-lg hover:shadow-blue-50 transition-all cursor-pointer">
                                                <div className="flex justify-between items-center mb-3">
                                                    <p className="font-bold text-gray-900 text-base uppercase group-hover:text-[#3b60f5] transition-colors">{s.namaSupplier}</p>

                                                    <div className="bg-gray-50 p-2 rounded-xl opacity-0 group-hover:opacity-100 transition-all group-hover:bg-blue-50 group-hover:text-[#3b60f5]">
                                                        <PlusIcon className="h-5 w-5" />
                                                    </div>
                                                </div>
                                                {/* <p className="font-normal text-gray-700">Nama : {s.namaKontak}</p> */}
                                                <div className="flex flex-wrap gap-2">
                                                    <span className="text-xs bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg font-bold tracking-wide">
                                                        {s.namaKontak || '-'}
                                                    </span>
                                                    <span className="text-xs bg-gray-100 text-gray-600 px-3 py-1.5 rounded-lg font-bold tracking-wide">
                                                        {s.noHp || '-'}
                                                    </span>
                                                    <span className="text-xs bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg font-bold tracking-wide truncate max-w-[200px]">
                                                        {s.alamat ? s.alamat.toUpperCase() : 'NO ADDRESS'}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                        {filteredSupplier.length === 0 && (
                                            <div className="text-center py-12">
                                                <div className="bg-gray-50 h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4">
                                                    <MagnifyingGlassIcon className="h-8 w-8 text-gray-300" />
                                                </div>
                                                <p className="text-gray-600 text-base font-bold">Supplier tidak ditemukan</p>
                                                <p className="text-gray-400 text-sm mt-1">Coba gunakan kata kunci pencarian yang lain.</p>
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