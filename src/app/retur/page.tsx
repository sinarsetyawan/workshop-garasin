'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { returApi, pembelianApi, penjualanApi, masterDataApi, promoApi, cabangApi, perusahaanApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import {
  PlusIcon,
  TrashIcon,
  EyeIcon,
  PencilIcon,
  CheckCircleIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  PrinterIcon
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

// ─── Interfaces ───────────────────────────────────────────────────────────────

interface PenjualanDetail {
  id: number;
  barangId: number;
  kodeBarang: string;
  namaBarangSnapshot: string;
  jumlah: number;
  totalHarga: number;
  hargaBarangSnapshot: number;
}

interface PenjualanRef {
  id: number;
  noFaktur: string;
  tanggalBayar: string | null;
  pelangganId: number;
  pelangganNama: string;
  pelangganHp: string;
  pelangganEmail: string;
  pelangganAlamat: string;
  totalPenjualan: number;
  subtotalPenjualan: number;
  finalTotal: number;
  diskon: number;
  diskonPersen: number;
  metodeBayar: string;
  statusPembayaran: string;
  createdAt: string;
  details: PenjualanDetail[];
}

interface PembelianDetail {
  id: number;
  barangId: number;
  namaBarangSnapshot: string;
  kodeBarang: string;
  hargaBeli: number;
  jumlah: number;
  subtotal: number;
  hargaBarangSnapshot: number;
  satuan: string;
}

interface PembelianRef {
  id: number;
  kodePembelian: string;
  supplierId: number;
  supplierNama: string;
  tanggalPembelian: string;
  subtotal: number;
  diskon: number;
  nilaiPajak: number;
  totalPembelian: number;
  finalTotal: number;
  statusPembelian: string;
  tanggalBayar: string | null;
  createdAt: string;
  details: PembelianDetail[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

// ─── Component ────────────────────────────────────────────────────────────────

export default function ReturPage() {
  // Header struk (nama/alamat/telepon perusahaan & cabang) untuk dicetak — mirror Transaksi.
  const { user } = useAuth();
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
  const [returList, setReturList] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // Pagination & Filter
  const [page, setPage] = useState(1);
  const [inputSearch, setInputSearch] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tipeReturFilter, setTipeReturFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [detailRetur, setDetailRetur] = useState<any>(null);
  const [editingRetur, setEditingRetur] = useState<any>(null);

  // Form Create State
  const [tipeRetur, setTipeRetur] = useState<'pembelian' | 'penjualan'>('penjualan');
  const [listReferensi, setListReferensi] = useState<any[]>([]);
  const [selectedRef, setSelectedRef] = useState<PenjualanRef | PembelianRef | null>(null);
  const [isLoadingReferensi, setIsLoadingReferensi] = useState(false);
  const [showReferensiModal, setShowReferensiModal] = useState(false);
  const [searchRefText, setSearchRefText] = useState('');
  const [alasanRetur, setAlasanRetur] = useState('');
  const [metodePengembalian, setMetodePengembalian] = useState('cash');
  const [potonganRetur, setPotonganRetur] = useState(0);
  const [persenPotonganRetur, setPersenPotonganRetur] = useState(0);
  const [details, setDetails] = useState<any[]>([]);
  // Konfigurasi tarif (pajak%) dari master_data — untuk kalkulasi total realtime (mirror ReturService).
  const [tarif, setTarif] = useState({ pajakPersen: 0 });
  // Snapshot promo penjualan asal (untuk potongan promo proporsional sesuai jenis/target).
  const [promoInfo, setPromoInfo] = useState<{ promoId: number; nama: string; nominalPromo: number; types: string[]; isAll: boolean } | null>(null);

  // Review Modal State
  const [reviewRetur, setReviewRetur] = useState<any>(null);
  const [reviewStatus, setReviewStatus] = useState('draft');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // ─── Printer State ─────────────────────────────────────────────────────────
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

  const saveDefaultPrinter = (config: PrinterConfig) => {
    setDefaultPrinterState(config);
    localStorage.setItem('default_printer_config_retur', JSON.stringify(config));
  };
  const clearDefaultPrinter = () => {
    setDefaultPrinterState(null);
    localStorage.removeItem('default_printer_config_retur');
  };
  const loadAuthorizedPorts = async () => {
    try { setAuthorizedPorts(await getAuthorizedSerialPorts()); } catch { /* ignore */ }
  };

  useEffect(() => {
    const saved = localStorage.getItem('default_printer_config_retur');
    if (saved) { try { setDefaultPrinterState(JSON.parse(saved)); } catch { /* ignore */ } }
  }, []);

  const buildPrintData = (target: any): PrintData => ({
    kode_transaksi: target.noFaktur || `RT-${target.id}`,
    tanggal_transaksi: target.createdAt || new Date().toISOString(),
    merchant: merchantHeader,
    judul_struk: 'STRUK RETUR',
    label_pihak: target.tipeRetur === 'pembelian' ? 'Supplier' : 'Pelanggan',
    pelanggan: { nama: target.namaPelanggan || target.namaSupplier || '-' },
    items: (target.details || []).map((d: any) => ({
      nama_barang: `[RETUR ${(target.tipeRetur || '').toUpperCase()}] ${d.namaBarangSnapshot || 'Item'}`,
      jumlah: d.jumlah || 0,
      harga_satuan: d.hargaSatuanSnapshot || 0,
      subtotal: d.subtotalSnapshot || ((d.jumlah || 0) * (d.hargaSatuanSnapshot || 0)),
    })),
    total_harga: target.totalPengembalian || 0,
    status_transaksi: target.statusRetur || 'draft',
    subtotal_barang: (target.details || []).reduce((a: number, d: any) => a + (d.subtotalSnapshot || 0), 0),
    diskon: (target.potonganRetur || 0) + (target.nominalPromoRetur || 0),
    diskon_persen: target.persenPotonganRetur || 0,
    nilai_pajak: target.pajakRetur || 0,
    metode_bayar: target.metodePengembalian || '',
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
      showSuccess(`Cetak tes BERHASIL Port ${index + 1} (${baud} baud)`);
    } catch {
      if (baud === 9600) return testPrintPort(port, index, 115200);
      showError('Gagal cetak tes port');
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
      showSuccess('✅ Test BLE BERHASIL!');
    } catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(`Test BLE gagal: ${err.message}`);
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
      showSuccess(`Printer "${name}" disimpan`);
    } catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(err.message || 'Gagal memilih printer Bluetooth');
    } finally { setIsSavingPrinter(false); }
  };

  const pickAndSaveUSB = async () => {
    setIsSavingPrinter(true);
    let port: any;
    try { port = await requestSerialPort(); }
    catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(err.message || 'Gagal memilih port');
      setIsSavingPrinter(false); return;
    }
    try {
      const info = port.getInfo();
      const name = `USB (VID:${info.usbVendorId?.toString(16)?.toUpperCase() || '?'})`;
      saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0 });
      showSuccess('Port USB disimpan');
    } catch (err: any) { showError(err.message || 'Gagal'); }
    finally { setIsSavingPrinter(false); loadAuthorizedPorts(); }
  };

  const executePrint = async (target: any) => {
    if (!defaultPrinter) { setShowPrinterSettings(true); return; }
    setIsPrinting(true);
    const printData = buildPrintData(target);
    try {
      if (defaultPrinter.type === 'bluetooth') {
        const authorized = await getAuthorizedBluetoothDevices();
        const bleDevice = authorized.find(d => d.name === defaultPrinter.name);
        if (bleDevice) {
          try { await connectAndPrint(printData, bleDevice); showSuccess('✅ Struk dicetak via Bluetooth'); return; }
          catch (e) {
            const ports = await getAuthorizedSerialPorts();
            if (ports.length > 0) {
              await printToSerialPort(ports[0], printData, (defaultPrinter as any).baud || 115200);
              showSuccess('✅ Struk dicetak'); return;
            }
            throw e;
          }
        }
        await connectAndPrint(printData);
        showSuccess('✅ Struk dicetak via Bluetooth');
      } else if (defaultPrinter.type === 'usb') {
        const ports = await getAuthorizedSerialPorts();
        if (!ports.length) { showError('Port USB tidak tersedia. Buka pengaturan printer.'); return; }
        const cfg = defaultPrinter as any;
        const port = ports.find(p => { const i = p.getInfo(); return cfg.vid && i.usbVendorId === cfg.vid && i.usbProductId === cfg.pid; }) || ports[0];
        await printToSerialPort(port, printData, cfg.baud || 115200);
        showSuccess('✅ Struk dicetak via USB');
      } else {
        printReceiptHTML(printData);
      }
    } catch (err: any) {
      showError(err.message || 'Gagal mencetak');
    } finally { setIsPrinting(false); }
  };

  // ─── Load list ─────────────────────────────────────────────────────────────

  const loadReturs = useCallback(async (p = 1) => {
    setIsLoading(true);
    try {
      const res: any = await returApi.getAll({
        page: p, perPage: 10,
        search, status: statusFilter,
        tipeRetur: tipeReturFilter,
        startDate, endDate
      });
      const resData = res?.data;
      setReturList(resData?.data || resData?.content || []);
      setTotalPages(resData?.totalPages || 1);
      setTotalItems(resData?.totalItems || 0);
      setPage(p);
    } catch (err: any) {
      showError(err.message || 'Gagal mengambil data retur');
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, tipeReturFilter, startDate, endDate]);

  useEffect(() => { loadReturs(1); }, [loadReturs]);

  useEffect(() => {
    const t = setTimeout(() => setSearch(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // Ambil konfigurasi tarif (pajak%) sekali saat mount untuk kalkulasi realtime.
  useEffect(() => {
    masterDataApi.getTarifConfig()
      .then(res => setTarif({ pajakPersen: Number((res as any)?.data?.pajakPersen) || 0 }))
      .catch(() => { /* fallback ke 0 — total tetap tampil tanpa pajak */ });
  }, []);

  // ─── Referensi ─────────────────────────────────────────────────────────────

  const loadReferensi = async (type: string, query = '') => {
    setIsLoadingReferensi(true);
    setListReferensi([]);
    try {
      if (type === 'pembelian') {
        const res: any = await pembelianApi.getAll({ perPage: 10, search: query, status: 'lunas' });
        setListReferensi(res?.data?.data || []);
      } else {
        const res: any = await penjualanApi.getAll({ perPage: 10, search: query, status: 'lunas' });
        setListReferensi(res?.data?.data || []);
      }
    } catch {
      showError('Gagal memuat referensi ' + type);
    } finally {
      setIsLoadingReferensi(false);
    }
  };

  useEffect(() => {
    if (view === 'form' && !editingRetur) {
      loadReferensi(tipeRetur, '');
      setSearchRefText('');
      setSelectedRef(null);
      setDetails([]);
      setPromoInfo(null);
    }
  }, [view, tipeRetur, editingRetur]);

  useEffect(() => {
    if (!showReferensiModal) return;
    const timer = setTimeout(() => { loadReferensi(tipeRetur, searchRefText); }, 500);
    return () => clearTimeout(timer);
  }, [searchRefText, showReferensiModal, tipeRetur]);

  // Ambil detail promo (target/jenis) penjualan asal untuk potongan promo proporsional.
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

  const handleSelectRef = (item: any) => {
    setSelectedRef(item);
    setShowReferensiModal(false);
    if (tipeRetur === 'penjualan') loadPromoInfo(item); else setPromoInfo(null);
    if (item.details && item.details.length > 0) {
      const mapped = item.details.map((d: any) => ({
        detailId: d.id,
        namaBarang: d.namaBarangSnapshot || 'Item',
        kodeBarang: d.kodeBarang || '',
        hargaSatuan: d.hargaBeli || d.hargaBarangSnapshot || 0,
        maxJumlah: d.jumlah,
        jumlah: d.jumlah,
        alasanRetur: ''
      }));
      setDetails(mapped);
    } else {
      setDetails([]);
    }
  };

  // ─── Computed ──────────────────────────────────────────────────────────────

  const subtotalDetails = details.reduce((acc, d) => acc + (d.hargaSatuan * d.jumlah), 0);

  // ─── Kalkulasi total realtime (mirror ReturService) ──────────────────────────
  // HALF_UP 2 desimal — sama dengan RoundingMode.HALF_UP di backend. Retur tanpa pembulatan.
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const calc = useMemo(() => {
    const subtotal = subtotalDetails;
    const potongan = persenPotonganRetur > 0
      ? round2((subtotal * persenPotonganRetur) / 100)
      : (potonganRetur || 0);
    const base = subtotal - potongan;
    const pajak = round2((base * tarif.pajakPersen) / 100);

    // ── Promo proporsional (mirror PromoProrateUtil): porsi promo penjualan asal
    //    yang menempel pada item retur. Penjualan = item produk. ──
    let promo = 0;
    if (promoInfo && promoInfo.nominalPromo > 0 && selectedRef) {
      const qualifies = promoInfo.isAll || promoInfo.types.includes('PRODUCT');
      if (qualifies) {
        const origQ = ((selectedRef as any).details || []).reduce(
          (a: number, d: any) => a + (Number(d.totalHarga) || (Number(d.hargaBarangSnapshot) || 0) * (d.jumlah || 0)), 0);
        const refQ = details.filter(d => d.jumlah > 0).reduce((a, d) => a + d.hargaSatuan * d.jumlah, 0);
        if (origQ > 0 && refQ > 0) {
          promo = Math.min(round2((promoInfo.nominalPromo * refQ) / origQ), promoInfo.nominalPromo);
        }
      }
    }

    const total = Math.max(0, base + pajak - promo);
    return { subtotal, potongan, base, pajakPersen: tarif.pajakPersen, pajak, promo, total };
  }, [subtotalDetails, potonganRetur, persenPotonganRetur, tarif, promoInfo, selectedRef, details]);

  // ─── Submit ────────────────────────────────────────────────────────────────

  // Bangun PREVIEW retur dari data klien + calc — TANPA call API. Penyimpanan
  // dilakukan saat user menekan "Konfirmasi Status" di modal review (handleReviewConfirm).
  const buildReviewPreview = () => {
    const activeDetails = details.filter(d => d.jumlah > 0);
    const totalJumlah = activeDetails.reduce((a, d) => a + d.jumlah, 0);
    const namaPihak = tipeRetur === 'penjualan'
      ? (selectedRef as PenjualanRef)?.pelangganNama
      : (selectedRef as PembelianRef)?.supplierNama;
    return {
      id: editingRetur?.id ?? 0,
      noFaktur: editingRetur?.noFaktur ?? '(PREVIEW)',
      tipeRetur,
      referensiId: selectedRef?.id,
      statusRetur: editingRetur?.statusRetur ?? 'draft',
      metodePengembalian,
      [tipeRetur === 'penjualan' ? 'namaPelanggan' : 'namaSupplier']: namaPihak,
      totalJumlahRetur: totalJumlah,
      potonganRetur: calc.potongan,
      persenPotonganRetur,
      pajakRetur: calc.pajak,
      persenPajakRetur: calc.pajakPersen,
      nominalPromoRetur: calc.promo,
      promoNama: promoInfo?.nama ?? null,
      totalPengembalian: calc.total,
      details: activeDetails.map((d, i) => ({
        id: -(i + 1),
        detailId: d.detailId,
        namaBarangSnapshot: d.namaBarang,
        jumlah: d.jumlah,
        hargaSatuanSnapshot: d.hargaSatuan,
        subtotalSnapshot: d.hargaSatuan * d.jumlah,
        alasanRetur: d.alasanRetur || alasanRetur,
      })),
    };
  };

  const handleDraftSubmit = async () => {
    if (!selectedRef) { showError('Pilih referensi transaksi terlebih dahulu'); return; }
    if (details.every(d => d.jumlah <= 0)) { showError('Harus ada item yang diretur dengan jumlah > 0'); return; }
    setReviewRetur(buildReviewPreview());
    setReviewStatus('draft');
  };

  const handleReviewConfirm = async () => {
    if (!reviewRetur || !selectedRef) return;
    setIsSubmitting(true);
    try {
      const activeDetails = details.filter(d => d.jumlah > 0);
      const detailPayload = activeDetails.map(d => ({
        detailId: d.detailId,
        jumlah: d.jumlah,
        alasanRetur: d.alasanRetur || alasanRetur,
      }));

      if (editingRetur) {
        // ── Edit: 1x update dengan status terpilih ──
        await returApi.updateNew({
          id: editingRetur.id,
          alasanRetur, metodePengembalian, potonganRetur, persenPotonganRetur,
          statusRetur: reviewStatus,
          details: detailPayload,
        });
      } else {
        // ── Buat baru: create (status draft) lalu update bila status final dipilih ──
        const payload: any = {
          tipeRetur,
          referensiId: selectedRef.id,
          referensiKode: tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).noFaktur : (selectedRef as PembelianRef).kodePembelian,
          alasanRetur, metodePengembalian, potonganRetur, persenPotonganRetur,
          details: detailPayload,
        };
        if (tipeRetur === 'penjualan') payload.pelangganId = (selectedRef as PenjualanRef).pelangganId;
        else payload.supplierId = (selectedRef as PembelianRef).supplierId;

        const res: any = await returApi.createNew(payload);
        const created = res?.data;
        if (reviewStatus !== 'draft' && created?.id) {
          await returApi.updateNew({
            id: created.id,
            alasanRetur, metodePengembalian, potonganRetur, persenPotonganRetur,
            statusRetur: reviewStatus,
            details: detailPayload,
          });
        }
      }

      showSuccess(`Retur berhasil ${editingRetur ? 'diperbarui' : 'dibuat'} dengan status "${reviewStatus}"`);
      setReviewRetur(null);
      resetForm();
      setView('list');
      loadReturs(1);
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan retur');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await returApi.delete(deleteConfirmId);
      showSuccess('Retur berhasil dibatalkan');
      loadReturs(page);
    } catch (err: any) {
      showError('Gagal menghapus retur: ' + err.message);
    } finally {
      setDeleteConfirmId(null);
    }
  };

  const openEdit = async (r: any) => {
    setEditingRetur(r);
    setTipeRetur(r.tipeRetur as 'penjualan' | 'pembelian');
    setAlasanRetur(r.alasanRetur || '');
    setMetodePengembalian(r.metodePengembalian || 'cash');
    setPotonganRetur(r.potonganRetur || 0);
    setPersenPotonganRetur(r.persenPotonganRetur || 0);
    const mapped = (r.details || []).map((d: any) => ({
      detailId: d.penjualanDetailId || d.pembelianDetailId,
      namaBarang: d.namaBarangSnapshot,
      kodeBarang: d.kodeBarang || '',
      hargaSatuan: d.hargaSatuanSnapshot || 0,
      maxJumlah: d.jumlah,
      jumlah: d.jumlah,
      alasanRetur: d.alasanRetur || ''
    }));
    setDetails(mapped);

    // Load referensi lengkap dari API supaya preview tampil
    try {
      const searchKode = r.referensiKode || '';
      if (r.tipeRetur === 'penjualan') {
        const res: any = await penjualanApi.getAll({ perPage: 10, search: searchKode, status: 'lunas' });
        const items: any[] = res?.data?.data || [];
        const match = items.find((i: any) => i.id === r.referensiId) || items[0] || null;
        setSelectedRef(match);
        loadPromoInfo(match);
      } else {
        const res: any = await pembelianApi.getAll({ perPage: 10, search: searchKode, status: 'lunas' });
        const items: any[] = res?.data?.data || [];
        const match = items.find((i: any) => i.id === r.referensiId) || items[0] || null;
        setSelectedRef(match);
      }
    } catch {
      // Fallback: set minimal ref agar tombol simpan tetap aktif
      setSelectedRef({ id: r.referensiId } as any);
    }

    setView('form');
  };

  const handleEditSubmit = async () => {
    if (!editingRetur) return;
    if (details.every(d => d.jumlah <= 0)) { showError('Harus ada item yang diretur dengan jumlah > 0'); return; }
    setReviewRetur(buildReviewPreview());
    setReviewStatus(editingRetur.statusRetur || 'draft');
  };

  const resetForm = () => {
    setTipeRetur('penjualan');
    setSelectedRef(null);
    setDetails([]);
    setAlasanRetur('');
    setMetodePengembalian('cash');
    setPotonganRetur(0);
    setPersenPotonganRetur(0);
    setReviewRetur(null);
    setEditingRetur(null);
    setPromoInfo(null);
  };

  // ─── LIST VIEW ─────────────────────────────────────────────────────────────
  if (view === 'list') {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="space-y-6">

            {/* Header */}
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Data Retur</h1>
                <p className="text-gray-600">Manajemen pengembalian barang penjualan dan pembelian</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { loadAuthorizedPorts(); setShowPrinterSettings(true); }}
                  title="Pengaturan Printer"
                  className={`p-2.5 rounded-xl border transition-all ${defaultPrinter ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'}`}
                >
                  <PrinterIcon className="h-5 w-5" />
                </button>
                <button
                  onClick={() => { resetForm(); setView('form'); }}
                  className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all"
                >
                  <PlusIcon className="h-5 w-5 mr-2" /> Buat Retur
                </button>
              </div>
            </div>

            {/* Filter */}
            <div className="card grid grid-cols-1 md:grid-cols-4 gap-3 shadow-sm border border-gray-100">
              <div className="relative md:col-span-1">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari nomor faktur retur..."
                  className="input-field pl-10 bg-gray-50/50 border-gray-200 focus:bg-white"
                  value={inputSearch}
                  onChange={(e) => setInputSearch(e.target.value)}
                />
              </div>
              <div className="flex flex-col md:flex-row gap-3 md:col-span-3">
                <select className="input-field md:w-1/4 bg-gray-50/50 border-gray-200 focus:bg-white" value={tipeReturFilter} onChange={e => setTipeReturFilter(e.target.value)}>
                  <option value="">Semua Tipe</option>
                  <option value="penjualan">Penjualan</option>
                  <option value="pembelian">Pembelian</option>
                </select>
                <select className="input-field md:w-1/4 bg-gray-50/50 border-gray-200 focus:bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                  <option value="">Semua Status</option>
                  <option value="draft">Draft</option>
                  <option value="lunas">Lunas</option>
                  <option value="batal">Batal</option>
                </select>
                <DateRangePicker startDate={startDate} endDate={endDate} onChange={(s, e) => { setStartDate(s); setEndDate(e); }} className="flex-1" />
              </div>
            </div>

            {/* Table */}
            <div className="card shadow-sm border border-gray-100">
              {isLoading ? (
                <div className="text-center py-12">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-500 text-sm font-medium">Memuat data retur...</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="table-header">No. Retur / Tanggal</th>
                          <th className="table-header">Tipe & Pihak</th>
                          <th className="table-header">Total Item</th>
                          <th className="table-header">Total Pengembalian</th>
                          <th className="table-header">Status</th>
                          <th className="table-header">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {returList.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="table-cell text-center py-12 text-gray-500">
                              <div className="flex flex-col items-center">
                                <MagnifyingGlassIcon className="h-10 w-10 text-gray-300 mb-2" />
                                <p className="font-medium text-gray-500">{search ? 'Tidak ada retur ditemukan' : 'Belum ada data retur'}</p>
                              </div>
                            </td>
                          </tr>
                        ) : returList.map((r) => (
                          <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                            <td className="table-cell">
                              <div className="font-mono text-sm font-bold text-gray-900 uppercase">{r.noFaktur || `RT-${r.id}`}</div>
                              <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(r.createdAt)}</div>
                            </td>
                            <td className="table-cell">
                              <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600">{r.tipeRetur}</span>
                              <div className="text-sm font-bold text-gray-800 mt-1">{r.namaPelanggan || r.namaSupplier || `Ref #${r.referensiId}`}</div>
                            </td>
                            <td className="table-cell">
                              <div className="font-bold text-gray-700">{r.totalJumlahRetur} item</div>
                              <div className="text-xs text-gray-400">{r.details?.length || 0} jenis barang</div>
                            </td>
                            <td className="table-cell">
                              <div className="font-bold text-green-600">{formatCurrency(r.totalPengembalian)}</div>
                              {r.potonganRetur > 0 && (
                                <div className="text-xs text-red-400">Potongan: {formatCurrency(r.potonganRetur)}</div>
                              )}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusColor[r.statusRetur] ?? 'bg-gray-100 text-gray-600'}`}>
                                {r.statusRetur || 'Draft'}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-1.5">
                                <button onClick={() => setDetailRetur(r)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Detail">
                                  <EyeIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => executePrint(r)} disabled={isPrinting} className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Cetak">
                                  <PrinterIcon className="h-4 w-4" />
                                </button>
                                {r.statusRetur !== 'lunas' && (
                                  <>
                                    <button onClick={() => openEdit(r)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Edit Retur">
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
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Halaman {page} / {totalPages} · {totalItems} retur</p>
                      <div className="flex space-x-2">
                        <button onClick={() => loadReturs(page - 1)} disabled={page <= 1} className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">← Prev</button>
                        <button onClick={() => loadReturs(page + 1)} disabled={page >= totalPages} className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">Next →</button>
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
                  <p className="text-gray-600 mb-6">Apakah Anda yakin ingin membatalkan retur ini?</p>
                  <div className="flex justify-end space-x-3">
                    <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary">Batal</button>
                    <button onClick={handleDelete} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">Batalkan Retur</button>
                  </div>
                </div>
              </div>
            )}

            {/* Detail Modal */}
            {detailRetur && (
              <div className="modal-overlay" onClick={() => setDetailRetur(null)}>
                <div className="modal-content max-w-2xl max-h-[85vh] overflow-y-auto p-0 rounded-2xl" onClick={e => e.stopPropagation()}>
                  <div className="p-6 bg-gradient-to-br from-indigo-600 to-purple-700 text-white sticky top-0 z-20">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold">Detail Retur</h2>
                        <p className="text-indigo-100 text-xs font-mono mt-1">{detailRetur.noFaktur || `RT-${detailRetur.id}`}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/20 bg-white/10">{detailRetur.statusRetur}</span>
                        <button onClick={() => setDetailRetur(null)} className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-all"><XMarkIcon className="h-5 w-5" /></button>
                      </div>
                    </div>
                  </div>
                  <div className="p-6 space-y-5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-gray-50 p-3 rounded-xl">
                        <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Tipe Retur</p>
                        <p className="font-bold text-gray-800 uppercase text-sm">{detailRetur.tipeRetur}</p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-xl">
                        <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Metode Pengembalian</p>
                        <p className="font-bold text-gray-800 uppercase text-sm">{detailRetur.metodePengembalian}</p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-xl">
                        <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">{detailRetur.tipeRetur === 'penjualan' ? 'Pelanggan' : 'Supplier'}</p>
                        <p className="font-bold text-gray-800 text-sm">{detailRetur.namaPelanggan || detailRetur.namaSupplier || '-'}</p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-xl">
                        <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Tanggal Retur</p>
                        <p className="font-bold text-gray-800 text-sm">{formatDate(detailRetur.createdAt)}</p>
                      </div>
                    </div>
                    {detailRetur.alasanRetur && (
                      <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm italic">💬 Alasan: {detailRetur.alasanRetur}</div>
                    )}
                    <div>
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-3">Item Retur</p>
                      <div className="space-y-2">
                        {(detailRetur.details || []).map((d: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center text-sm p-3 bg-gray-50 border border-gray-100 rounded-xl">
                            <div>
                              <p className="font-bold text-gray-900 uppercase">{d.namaBarangSnapshot || `Item #${d.id}`}</p>
                              {d.alasanRetur && <p className="text-xs text-red-500 mt-0.5">{d.alasanRetur}</p>}
                              <p className="text-xs text-gray-400 mt-0.5">Qty: {d.jumlah} × {formatCurrency(d.hargaSatuanSnapshot || 0)}</p>
                            </div>
                            <span className="font-bold text-gray-700">{formatCurrency(d.subtotalSnapshot || 0)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/30 space-y-2 text-sm">
                      <div className="flex justify-between text-gray-500">
                        <span>Subtotal ({detailRetur.totalJumlahRetur} item)</span>
                        <span className="font-medium">{formatCurrency((detailRetur.details || []).reduce((a: number, d: any) => a + (d.subtotalSnapshot || 0), 0))}</span>
                      </div>
                      {detailRetur.potonganRetur > 0 && (
                        <div className="flex justify-between text-red-500 font-bold">
                          <span>Potongan ({detailRetur.persenPotonganRetur ?? 0}%)</span>
                          <span>- {formatCurrency(detailRetur.potonganRetur)}</span>
                        </div>
                      )}
                      {detailRetur.nominalPromoRetur > 0 && (
                        <div className="flex justify-between text-green-600 font-bold">
                          <span>Promo{detailRetur.promoNama ? ` (${detailRetur.promoNama})` : ''}</span>
                          <span>- {formatCurrency(detailRetur.nominalPromoRetur)}</span>
                        </div>
                      )}
                      {detailRetur.pajakRetur > 0 && (
                        <div className="flex justify-between text-gray-500">
                          <span>Pajak ({detailRetur.persenPajakRetur ?? 0}%)</span>
                          <span>{formatCurrency(detailRetur.pajakRetur)}</span>
                        </div>
                      )}
                      <div className="pt-3 mt-1 border-t border-dashed border-gray-200 flex justify-between items-center">
                        <span className="font-bold text-gray-900 uppercase tracking-wider">Total Pengembalian</span>
                        <span className="text-2xl font-black text-green-600">{formatCurrency(detailRetur.totalPengembalian)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3 rounded-b-2xl">
                    <button
                      onClick={() => executePrint(detailRetur)}
                      disabled={isPrinting}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-md transform active:scale-95 transition-all flex items-center gap-2 group"
                    >
                      <PrinterIcon className={`h-4 w-4 ${isPrinting ? 'animate-spin' : 'group-hover:animate-bounce'}`} />
                      {isPrinting ? 'Mencetak...' : defaultPrinter ? `Cetak (${defaultPrinter.type === 'bluetooth' ? defaultPrinter.name : defaultPrinter.type.toUpperCase()})` : 'Cetak'}
                    </button>
                    <button onClick={() => setDetailRetur(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                  </div>
                </div>
              </div>
            )}

            {/* Printer Settings Modal */}
            {showPrinterSettings && (
              <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowPrinterSettings(false)}>
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
                  <div className="bg-gradient-to-r from-slate-700 to-slate-900 p-5 text-white">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <PrinterIcon className="h-6 w-6" />
                        <div>
                          <h3 className="font-bold text-lg">Pengaturan Printer</h3>
                          <p className="text-slate-300 text-xs mt-0.5">Simpan printer default untuk cetak retur</p>
                        </div>
                      </div>
                      <button onClick={() => setShowPrinterSettings(false)} className="text-slate-400 hover:text-white transition-colors">
                        <XMarkIcon className="h-5 w-5" />
                      </button>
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
                              <div>
                                <span className="text-xs font-bold text-gray-700">Port {idx + 1} {info.usbVendorId ? `(USB ${info.usbVendorId.toString(16).toUpperCase()})` : '(BT/Other)'}</span>
                              </div>
                              <div className="flex gap-1.5">
                                <button onClick={() => testPrintPort(port, idx)} disabled={isTestingPort !== null}
                                  className="px-2 py-1 bg-white border border-gray-200 rounded text-[9px] font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                                  {isTestingPort === idx ? 'Testing...' : 'Test'}
                                </button>
                                <button onClick={() => {
                                  const name = info.usbVendorId ? `USB (VID:${info.usbVendorId.toString(16).toUpperCase()})` : `Serial Port ${idx + 1}`;
                                  saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0, baud: 9600 } as any);
                                  showSuccess(`Port ${idx + 1} dipilih`);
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
          </div>
        </Layout>
      </ProtectedRoute>
    );
  }

  // ─── FORM VIEW ─────────────────────────────────────────────────────────────

  const refPenjualan = tipeRetur === 'penjualan' ? selectedRef as PenjualanRef | null : null;
  const refPembelian = tipeRetur === 'pembelian' ? selectedRef as PembelianRef | null : null;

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
                {editingRetur ? `Edit Retur · ${editingRetur.noFaktur || 'RT-' + editingRetur.id}` : 'Buat Retur Baru'}
              </h1>
              <p className="text-sm text-gray-500">
                {editingRetur ? 'Sesuaikan jumlah dan informasi retur' : 'Pilih jenis referensi dan detail barang yang akan diretur'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Left — Main Content */}
            <div className="lg:col-span-3 space-y-6">

              {/* Tipe Retur — hidden when editing */}
              {!editingRetur && (
                <div className="card shadow-sm border border-indigo-100 bg-indigo-50/30">
                  <p className="text-xs font-black uppercase text-indigo-400 tracking-widest mb-4">Tipe Retur</p>
                  <div className="flex border border-indigo-100 bg-white rounded-2xl overflow-hidden p-1 shadow-inner">
                    {(['penjualan', 'pembelian'] as const).map(tipe => (
                      <button key={tipe} onClick={() => setTipeRetur(tipe)}
                        className={`flex-1 py-3 text-sm font-bold uppercase tracking-widest rounded-xl transition-all ${tipeRetur === tipe ? 'bg-indigo-600 text-white shadow-md shadow-indigo-300' : 'text-gray-400 hover:bg-gray-50 hover:text-indigo-500'}`}>
                        Retur {tipe}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Pilih Referensi — show when creating OR show preview when editing */}
              {!editingRetur ? (
                <div className="card shadow-sm border border-gray-100">
                  <div className="flex justify-between items-center mb-4">
                    <p className="text-xs font-black uppercase text-gray-400 tracking-widest">Referensi {tipeRetur}</p>
                    <button onClick={() => setShowReferensiModal(true)}
                      className="px-4 py-2 bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100 rounded-xl text-xs font-bold transition-all shadow-sm">
                      🔍 Cari Referensi
                    </button>
                  </div>
                  {!selectedRef ? (
                    <div className="text-center py-8 text-gray-400 border border-dashed border-gray-200 rounded-xl bg-gray-50/50 font-medium">
                      Klik tombol <span className="text-orange-500 font-bold">Cari Referensi</span> untuk memilih transaksi
                    </div>
                  ) : (
                    /* ── Preview Transaksi ─────────────────────────────── */
                    <div className="rounded-2xl border border-gray-100 overflow-hidden">
                      {/* Preview Header */}
                      <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 text-white">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-orange-100 mb-1">Referensi Terpilih</p>
                            <p className="font-black text-lg font-mono">
                              {tipeRetur === 'penjualan' ? refPenjualan?.noFaktur : refPembelian?.kodePembelian}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 border border-white/30`}>
                              {tipeRetur === 'penjualan' ? refPenjualan?.statusPembayaran : refPembelian?.statusPembelian}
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
                            <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">
                              {tipeRetur === 'penjualan' ? 'Pelanggan' : 'Supplier'}
                            </p>
                            <p className="font-bold text-gray-800 text-sm leading-tight">
                              {tipeRetur === 'penjualan' ? refPenjualan?.pelangganNama : refPembelian?.supplierNama}
                            </p>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-orange-100">
                            <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Tanggal</p>
                            <p className="font-bold text-gray-800 text-sm">{formatDate(
                              tipeRetur === 'penjualan' ? refPenjualan?.createdAt || null : refPembelian?.createdAt || null
                            )}</p>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-orange-100">
                            <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Subtotal</p>
                            <p className="font-bold text-gray-800 text-sm">{formatCurrency(
                              tipeRetur === 'penjualan' ? refPenjualan?.subtotalPenjualan || 0 : refPembelian?.subtotal || 0
                            )}</p>
                          </div>
                          <div className="bg-white p-3 rounded-xl border border-orange-100">
                            <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Final Total</p>
                            <p className="font-bold text-orange-600 text-sm">{formatCurrency(
                              tipeRetur === 'penjualan' ? refPenjualan?.finalTotal || 0 : refPembelian?.finalTotal || 0
                            )}</p>
                          </div>
                        </div>

                        {/* Detail Items Preview */}
                        <div>
                          <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">Item Transaksi ({selectedRef ? (selectedRef as any).details?.length || 0 : 0} item)</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {(tipeRetur === 'penjualan' ? refPenjualan?.details : refPembelian?.details)?.map((d: any) => (
                              <div key={d.id} className="bg-white border border-orange-100 rounded-xl p-3 flex justify-between items-center">
                                <div>
                                  <p className="font-bold text-gray-900 text-sm">{d.namaBarangSnapshot}</p>
                                  <p className="text-[10px] text-orange-500 font-mono font-bold">{d.kodeBarang}</p>
                                  <p className="text-xs text-gray-400 mt-0.5">Qty: {d.jumlah} × {formatCurrency(d.hargaBarangSnapshot || d.hargaBeli || 0)}</p>
                                </div>
                                <p className="font-black text-gray-700 text-sm">{formatCurrency(d.totalHarga || d.subtotal || 0)}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : selectedRef && (selectedRef as any).id && Object.keys(selectedRef).length > 1 && (
                /* ── Preview Referensi saat Edit ─────────────────────── */
                <div className="card shadow-sm border border-gray-100">
                  <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-3">Referensi Transaksi</p>
                  <div className="rounded-2xl border border-gray-100 overflow-hidden">
                    <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 text-white">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-orange-100 mb-1">Referensi {tipeRetur}</p>
                          <p className="font-black text-lg font-mono">
                            {tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).noFaktur : (selectedRef as PembelianRef).kodePembelian}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 border border-white/30">
                          {tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).statusPembayaran : (selectedRef as PembelianRef).statusPembelian}
                        </span>
                      </div>
                    </div>
                    <div className="p-4 bg-amber-50/30">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="bg-white p-3 rounded-xl border border-orange-100">
                          <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">
                            {tipeRetur === 'penjualan' ? 'Pelanggan' : 'Supplier'}
                          </p>
                          <p className="font-bold text-gray-800 text-sm leading-tight">
                            {tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).pelangganNama : (selectedRef as PembelianRef).supplierNama}
                          </p>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-orange-100">
                          <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Tanggal</p>
                          <p className="font-bold text-gray-800 text-sm">
                            {formatDate(tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).createdAt || null : (selectedRef as PembelianRef).createdAt || null)}
                          </p>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-orange-100">
                          <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Subtotal</p>
                          <p className="font-bold text-gray-800 text-sm">
                            {formatCurrency(tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).subtotalPenjualan || 0 : (selectedRef as PembelianRef).subtotal || 0)}
                          </p>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-orange-100">
                          <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Final Total</p>
                          <p className="font-bold text-orange-600 text-sm">
                            {formatCurrency(tipeRetur === 'penjualan' ? (selectedRef as PenjualanRef).finalTotal || 0 : (selectedRef as PembelianRef).finalTotal || 0)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {details.length > 0 && (
                <div className="card shadow-sm border border-gray-100">
                  <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-1">Detail Item Retur</p>
                  <p className="text-xs text-amber-500 italic mb-4 font-bold">Sesuaikan jumlah item. Nol (0) berarti tidak diretur.</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {details.map((d, index) => {
                      const subtotalItem = d.hargaSatuan * d.jumlah;
                      return (
                        <div key={index} className="p-4 border border-gray-100 rounded-2xl bg-gray-50/50 flex flex-col gap-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-gray-900 uppercase text-sm">{d.namaBarang}</p>
                              <p className="text-[10px] text-indigo-500 font-mono font-bold">{d.kodeBarang}</p>
                              <p className="text-xs text-gray-400 mt-0.5">Harga: {formatCurrency(d.hargaSatuan)}</p>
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
                          {d.jumlah > 0 && (
                            <input type="text" placeholder="Alasan retur item ini..."
                              className="w-full text-xs px-3 py-2 border border-gray-200 bg-white rounded-xl focus:ring-2 focus:ring-indigo-100 outline-none"
                              value={d.alasanRetur}
                              onChange={(e) => {
                                const newDet = [...details];
                                newDet[index].alasanRetur = e.target.value;
                                setDetails(newDet);
                              }}
                            />
                          )}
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
                    {calc.potongan > 0 && (
                      <div className="flex justify-between text-red-500 font-bold">
                        <span>Potongan{persenPotonganRetur > 0 ? ` (${persenPotonganRetur}%)` : ''}</span>
                        <span>- {formatCurrency(calc.potongan)}</span>
                      </div>
                    )}
                    {calc.promo > 0 && (
                      <div className="flex justify-between text-green-600 font-bold">
                        <span>Promo{promoInfo?.nama ? ` (${promoInfo.nama})` : ''}</span>
                        <span>- {formatCurrency(calc.promo)}</span>
                      </div>
                    )}
                    {calc.pajak > 0 && (
                      <div className="flex justify-between text-gray-500">
                        <span>Pajak ({calc.pajakPersen}%)</span>
                        <span>{formatCurrency(calc.pajak)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-gray-900 text-base pt-1 border-t border-dashed border-gray-200 mt-1">
                      <span>Estimasi Pengembalian</span>
                      <span className="text-green-600">{formatCurrency(calc.total)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right — Sidebar */}
            <div className="space-y-6">
              <div className="card shadow-sm border border-gray-100 sticky top-6">
                <p className="text-xs font-black uppercase text-gray-400 tracking-widest mb-4">Informasi Retur</p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Alasan Umum</label>
                    <textarea className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                      rows={3} placeholder="Barang rusak / tidak sesuai..."
                      value={alasanRetur} onChange={e => setAlasanRetur(e.target.value)} />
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
                      <input type="number" className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                        value={potonganRetur} onChange={e => setPotonganRetur(parseInt(e.target.value) || 0)} min="0" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Potongan (%)</label>
                      <input type="number" className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-red-600 focus:bg-white outline-none focus:ring-2 focus:ring-indigo-100"
                        value={persenPotonganRetur} onChange={e => setPersenPotonganRetur(parseInt(e.target.value) || 0)} min="0" max="100" />
                    </div>
                  </div>
                </div>
                <div className="mt-6 pt-4 border-t border-gray-100 space-y-2">
                  <button
                    onClick={editingRetur ? handleEditSubmit : handleDraftSubmit}
                    disabled={isSubmitting || !selectedRef}
                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-indigo-200 transition-all active:scale-95 flex justify-center items-center gap-2"
                  >
                    {isSubmitting
                      ? <><div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div> Menyimpan...</>
                      : (editingRetur ? '💾 Simpan Perubahan' : 'Simpan Retur')
                    }
                  </button>
                  {editingRetur && (
                    <button onClick={() => { resetForm(); setView('list'); }}
                      className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-2xl font-bold text-xs uppercase tracking-widest transition-all">
                      Batal
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Review Modal (after create) */}
          {reviewRetur && (
            <div className="modal-overlay">
              <div className="modal-content max-w-xl shadow-2xl p-0 overflow-hidden rounded-[2rem] max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="bg-gradient-to-br from-indigo-600 to-purple-700 p-7 text-white relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                  <div className="flex items-start justify-between">
                    <div>
                      <CheckCircleIcon className="w-10 h-10 text-white mb-2" />
                      <h2 className="text-xl font-black text-white">{editingRetur ? 'Review Perubahan Retur' : 'Review Retur'}</h2>
                      <p className="text-indigo-100 text-xs font-mono mt-1">{reviewRetur.noFaktur}</p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/20 bg-white/10 capitalize">{reviewRetur.statusRetur}</span>
                  </div>
                </div>
                <div className="p-6 bg-slate-50 space-y-5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-3 rounded-xl border border-gray-100">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Tipe Retur</p>
                      <p className="font-bold text-gray-800 uppercase text-sm">{reviewRetur.tipeRetur}</p>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-gray-100">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">{reviewRetur.tipeRetur === 'penjualan' ? 'Pelanggan' : 'Supplier'}</p>
                      <p className="font-bold text-gray-800 text-sm">{reviewRetur.namaPelanggan || reviewRetur.namaSupplier || '-'}</p>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-gray-100">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Metode</p>
                      <p className="font-bold text-gray-800 uppercase text-sm">{reviewRetur.metodePengembalian}</p>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-gray-100">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Total Item</p>
                      <p className="font-bold text-gray-800 text-sm">{reviewRetur.totalJumlahRetur} item</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-3">Item yang Diretur</p>
                    <div className="space-y-2">
                      {(reviewRetur.details || []).map((d: any) => (
                        <div key={d.id} className="flex justify-between items-center text-sm p-3 bg-white border border-gray-100 rounded-xl">
                          <div>
                            <p className="font-bold text-gray-900 uppercase">{d.namaBarangSnapshot}</p>
                            {d.alasanRetur && <p className="text-xs text-amber-600 mt-0.5">{d.alasanRetur}</p>}
                            <p className="text-xs text-gray-400 mt-0.5">Qty: {d.jumlah} × {formatCurrency(d.hargaSatuanSnapshot || 0)}</p>
                          </div>
                          <span className="font-bold text-gray-700">{formatCurrency(d.subtotalSnapshot || 0)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-gray-500">
                      <span>Subtotal</span>
                      <span>{formatCurrency((reviewRetur.details || []).reduce((a: number, d: any) => a + (d.subtotalSnapshot || 0), 0))}</span>
                    </div>
                    {reviewRetur.potonganRetur > 0 && (
                      <div className="flex justify-between text-red-500 font-bold">
                        <span>Potongan ({reviewRetur.persenPotonganRetur ?? 0}%)</span>
                        <span>- {formatCurrency(reviewRetur.potonganRetur)}</span>
                      </div>
                    )}
                    {reviewRetur.nominalPromoRetur > 0 && (
                      <div className="flex justify-between text-green-600 font-bold">
                        <span>Promo{reviewRetur.promoNama ? ` (${reviewRetur.promoNama})` : ''}</span>
                        <span>- {formatCurrency(reviewRetur.nominalPromoRetur)}</span>
                      </div>
                    )}
                    {reviewRetur.pajakRetur > 0 && (
                      <div className="flex justify-between text-gray-500">
                        <span>Pajak ({reviewRetur.persenPajakRetur ?? 0}%)</span>
                        <span>{formatCurrency(reviewRetur.pajakRetur)}</span>
                      </div>
                    )}
                    <div className="pt-3 mt-1 border-t border-dashed border-gray-200 flex justify-between items-center">
                      <span className="font-bold text-gray-900 uppercase tracking-wider">Total Pengembalian</span>
                      <span className="text-2xl font-black text-green-600">{formatCurrency(reviewRetur.totalPengembalian)}</span>
                    </div>
                  </div>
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
                        <p className="text-[10px] text-green-600 mt-1">Stok akan diperbarui dan laporan keuangan disesuaikan.</p>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => { setReviewRetur(null); resetForm(); setView('list'); loadReturs(1); }}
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

          {/* ── Modal Pencarian Referensi ── */}
          {showReferensiModal && (
            <div className="modal-overlay" onClick={() => setShowReferensiModal(false)}>
              <div className="modal-content max-w-3xl shadow-2xl p-0 rounded-3xl overflow-hidden" onClick={e => e.stopPropagation()}>
                {/* Orange Header */}
                <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-6 pt-6 pb-5">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h2 className="text-xl font-black text-white uppercase tracking-tight">
                        {tipeRetur === 'penjualan' ? 'Pilih Transaksi Penjualan' : 'Pilih Transaksi Pembelian'}
                      </h2>
                      <p className="text-orange-100 text-xs mt-0.5 font-medium">Hanya menampilkan transaksi berstatus Lunas</p>
                    </div>
                    <button onClick={() => setShowReferensiModal(false)} className="p-2 bg-white/20 hover:bg-white/30 rounded-xl text-white transition-all">
                      <XMarkIcon className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input type="text"
                      placeholder={`Cari nomor faktur / kode ${tipeRetur}...`}
                      className="w-full pl-12 pr-4 py-3.5 bg-white rounded-2xl font-bold text-gray-700 focus:ring-2 focus:ring-orange-300 outline-none shadow-md"
                      value={searchRefText}
                      onChange={e => setSearchRefText(e.target.value)}
                    />
                  </div>
                </div>

                {/* Grid Results */}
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
                          {/* Card Header */}
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <p className="font-mono font-black text-gray-900 group-hover:text-orange-600 transition-colors text-sm">
                                {tipeRetur === 'penjualan' ? item.noFaktur : item.kodePembelian}
                              </p>
                              <p className="text-xs text-gray-500 mt-0.5">{formatDate(item.createdAt)}</p>
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-orange-500 bg-orange-50 px-3 py-1 rounded-lg border border-orange-200">
                              Pilih
                            </span>
                          </div>

                          {/* Info Badges */}
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600">
                              📦 {item.details?.length || 0} item
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-green-50 text-green-700">
                              💰 {formatCurrency(item.finalTotal || item.totalPenjualan || item.totalPembelian || 0)}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${statusColor[item.statusPembayaran || item.statusPembelian] || 'bg-gray-100 text-gray-600'}`}>
                              {item.statusPembayaran || item.statusPembelian}
                            </span>
                          </div>

                          {/* Pihak */}
                          <p className="text-sm font-bold text-gray-700 truncate">
                            {tipeRetur === 'penjualan'
                              ? `👤 ${item.pelangganNama || '-'}`
                              : `🏢 ${item.supplierNama || '-'}`}
                          </p>

                          {/* Item preview */}
                          {item.details && item.details.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-gray-100">
                              {item.details.slice(0, 2).map((d: any) => (
                                <div key={d.id} className="flex justify-between text-xs text-gray-500 py-0.5">
                                  <span className="font-medium truncate mr-2">{d.namaBarangSnapshot} <span className="text-gray-400">×{d.jumlah}</span></span>
                                  <span className="font-bold shrink-0">{formatCurrency(d.totalHarga || d.subtotal || 0)}</span>
                                </div>
                              ))}
                              {item.details.length > 2 && (
                                <p className="text-[10px] text-gray-400 mt-1.5">+{item.details.length - 2} item lainnya...</p>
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
