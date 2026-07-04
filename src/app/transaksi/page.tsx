'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { transaksiApi, pelangganApi, layananApi, barangApi, mekanikApi, promoApi, masterDataApi, cabangApi, perusahaanApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import type { PromoValid } from '@/types/promo';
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
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import { formatCurrency, formatDate, formatDurasi } from '@/lib/format';
import {
  TRANSAKSI_STATUS_SERVIS_CONFIG,
  TRANSAKSI_STATUS_PEMBAYARAN_CONFIG,
} from '@/lib/constants';
import Modal from '@/components/ui/Modal';
import Pagination from '@/components/ui/Pagination';
import { AutoGrowTextarea } from '@/components/ui/AutoGrowTextarea';
import type { PaginationInfo } from '@/types/api';
import type {
  Transaksi,
  TransaksiLayananItem,
  TransaksiBarangItem,
  LayananData,
  MekanikData,
} from '@/types/transaksi';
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
  kilometer_terakhir?: number;
}

interface BarangData {
  id: number;
  namaBarang: string;
  kodeBarang: string;
  hargaJual: number;
  stok: number;
  satuanNama: string;
}


// Form item types
interface FormLayanan {
  type: 'master' | 'manual';
  layananId: number;
  namaLayanan: string;
  durasi: number;
  hargaLayanan: number;
  mekanikId: number;
  namaMekanik: string;
  keterangan: string;
}

interface FormBarang {
  barangId: number;
  kodeBarang: string;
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

  // Promo klaim (dropdown searchable) — sumber dari /promo/evaluasi
  const [claimablePromos, setClaimablePromos] = useState<PromoValid[]>([]);
  const [isLoadingClaimable, setIsLoadingClaimable] = useState(false);
  const [promoSearch, setPromoSearch] = useState('');
  const [showPromoDropdown, setShowPromoDropdown] = useState(false);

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
  // Konfigurasi tarif (pajak% & fee platform) dari master_data — untuk kalkulasi total realtime.
  const [tarif, setTarif] = useState({ pajakPersen: 0, feePlatform: 0 });
  const [kodePromo, setKodePromo] = useState('');
  const [claimedPromo, setClaimedPromo] = useState<{ nama: string; discountAmount: number } | null>(null);
  const [metodeBayar, setMetodeBayar] = useState('cash');
  const [nominalDiterima, setNominalDiterima] = useState(0);
  const [statusServis, setStatusServis] = useState('draft');
  const [statusPembayaran, setStatusPembayaran] = useState('belum');
  const [keluhan, setKeluhan] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [kmServis, setKmServis] = useState('');
  const [kmServisWarning, setKmServisWarning] = useState(false);

  // Review modal after create
  const [reviewTransaksi, setReviewTransaksi] = useState<Transaksi | null>(null);
  const [reviewStatus, setReviewStatus] = useState('proses');
  const [reviewStatusPembayaran, setReviewStatusPembayaran] = useState('belum');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isReviewFromUpdate, setIsReviewFromUpdate] = useState(false);

  // Modal state
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [showLayananModal, setShowLayananModal] = useState(false);
  const [layananModalType, setLayananModalType] = useState<'master' | 'manual'>('master');
  const [manualNama, setManualNama] = useState('');
  const [manualHarga, setManualHarga] = useState(0);
  const [manualDurasi, setManualDurasi] = useState(0);
  const [manualMekanikId, setManualMekanikId] = useState(0);
  const [manualKeterangan, setManualKeterangan] = useState('');
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [layananSearch, setLayananSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  const [pelangganLoading, setPelangganLoading] = useState(false);
  const [layananLoading, setLayananLoading] = useState(false);
  const [barangLoading, setBarangLoading] = useState(false);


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
  // Baud rate untuk printer USB/Serial. Salah baud = printer terima "sampah" &
  // jadi offline walau port terbuka. 9600 default paling aman untuk thermal.
  const [usbBaud, setUsbBaud] = useState<number>(9600);
  const [isTestingBluetooth, setIsTestingBluetooth] = useState(false);
  const [printTarget, setPrintTarget] = useState<Transaksi | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Header struk (nama/alamat/telepon perusahaan & cabang) untuk dicetak
  const { user, hasPermission } = useAuth();
  const canCreate = hasPermission('TRANSAKSI_CREATE');
  const canUpdate = hasPermission('TRANSAKSI_UPDATE');
  const canDelete = hasPermission('TRANSAKSI_DELETE');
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

  // ─── Load List ─────────────────────────────────────────────────────────────

  const loadTransaksi = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await transaksiApi.getAll({
        page,
        perPage: 10,
        search: searchTerm,
        status: statusFilter,
        startDate: startDate,
        endDate: endDate
      });
      const resData = res.data;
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
      showError(err.message || 'Gagal memuat data transaksi');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, statusFilter, startDate, endDate]);

  useEffect(() => { loadTransaksi(1); }, [loadTransaksi]);

  // Ambil konfigurasi tarif (pajak% & fee platform) sekali saat mount untuk kalkulasi realtime.
  useEffect(() => {
    masterDataApi.getTarifConfig()
      .then(res => {
        const d = (res as any)?.data ?? {};
        setTarif({
          pajakPersen: Number(d.pajakPersen) || 0,
          feePlatform: Number(d.feePlatform) || 0,
        });
      })
      .catch(() => { /* fallback ke 0 — total tetap tampil tanpa pajak/fee */ });
  }, []);

  // ─── Promo klaim (evaluasi keranjang) ────────────────────────────────────────
  // Ambil daftar promo yang valid utk keranjang saat ini + estimasi nominal diskon.
  const loadClaimablePromos = async () => {
    const items = [
      ...formLayanan.map(l => ({ targetType: 'SERVICE', refId: l.layananId || null, qty: 1, harga: l.hargaLayanan })),
      ...formBarang.map(b => ({ targetType: 'PRODUCT', refId: b.barangId, qty: b.jumlah, harga: b.hargaSatuan })),
    ];
    if (items.length === 0) {
      setClaimablePromos([]);
      return;
    }
    const pelangganId = editingTransaksi?.pelangganId ?? selectedPelanggan?.id ?? null;
    setIsLoadingClaimable(true);
    try {
      const res = await promoApi.evaluasi({ pelangganId, items });
      setClaimablePromos(((res as any)?.data ?? []) as PromoValid[]);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat promo');
      setClaimablePromos([]);
    } finally {
      setIsLoadingClaimable(false);
    }
  };

  const openPromoDropdown = () => {
    setShowPromoDropdown(true);
    loadClaimablePromos();
  };

  const selectPromo = (p: PromoValid) => {
    setKodePromo(p.kode ?? '');
    setClaimedPromo({ nama: p.nama, discountAmount: Number(p.discountAmount) || 0 });
    setShowPromoDropdown(false);
    setPromoSearch('');
  };

  const clearPromo = () => {
    setKodePromo('');
    setClaimedPromo(null);
    setPromoSearch('');
  };

  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);


  // ─── Load Master Data ──────────────────────────────────────────────────────

  const loadMasterData = async () => {
    try {
      const [resLayanan, resBarang, resMekanik] = await Promise.all([
        layananApi.getAll({ perPage: 100, status: '1' }).catch(() => null),
        barangApi.getAll({ perPage: 100, status: 'AKTIF' }).catch(() => null),
        // Hanya mekanik yang ditempatkan (membership aktif) di cabang aktif sesi.
        mekanikApi.getByCabang().catch(() => null),
      ]);
      if (resLayanan?.status) setLayananMaster(resLayanan.data?.data ?? []);
      if (resBarang?.status) setBarangMaster(resBarang.data?.data ?? []);
      if (resMekanik?.status) setMekanikMaster((resMekanik.data as any)?.data ?? resMekanik.data ?? []);
    } catch (err) { console.error('Failed to load master data', err); }
  };

  const loadPelanggan = async (search = '') => {
    try {
      setPelangganLoading(true);
      const res = await pelangganApi.getAll({ search, page: '1', limit: '20' } as any);
      const data = (res as any);
      if (data?.status) {
        const list = data.data?.data ?? data.data.data ?? [];
        setPelangganList(list);
      }
    } catch (err) { console.error('Failed to load pelanggan', err); }
    finally { setPelangganLoading(false); }
  };

  const loadLayananSearch = async (search = '') => {
    try {
      setLayananLoading(true);
      const res = await layananApi.getAll({ search, perPage: 100, status: '1' });
      if (res?.status) {
        setLayananMaster(res.data?.data ?? []);
      }
    } catch (err) { console.error('Failed to load layanan', err); }
    finally { setLayananLoading(false); }
  };

  const loadBarangSearch = async (search = '') => {
    try {
      setBarangLoading(true);
      const res = await barangApi.getAll({ search, perPage: 100, status: 'AKTIF' });
      if (res?.status) {
        setBarangMaster(res.data?.data ?? []);
      }
    } catch (err) { console.error('Failed to load barang', err); }
    finally { setBarangLoading(false); }
  };

  useEffect(() => {
    const t = setTimeout(() => loadPelanggan(pelangganSearch), 500);
    return () => clearTimeout(t);
  }, [pelangganSearch]);

  useEffect(() => {
    const t = setTimeout(() => loadLayananSearch(layananSearch), 500);
    return () => clearTimeout(t);
  }, [layananSearch]);

  useEffect(() => {
    const t = setTimeout(() => loadBarangSearch(barangSearch), 500);
    return () => clearTimeout(t);
  }, [barangSearch]);

  // Peringatan (debounce): KM servis lebih kecil dari KM terakhir kendaraan
  useEffect(() => {
    const t = setTimeout(() => {
      const kmLast = selectedKendaraan?.kilometer_terakhir;
      setKmServisWarning(
        kmServis !== '' && typeof kmLast === 'number' && parseInt(kmServis) < kmLast
      );
    }, 500);
    return () => clearTimeout(t);
  }, [kmServis, selectedKendaraan]);

  // ─── Form helpers ──────────────────────────────────────────────────────────

  const resetForm = () => {
    setSelectedPelanggan(null); setSelectedKendaraan(null);
    setFormLayanan([]); setFormBarang([]);
    setDiskon(0); setDiskonPersen(0); setKodePromo(''); setClaimedPromo(null); setMetodeBayar('cash'); setNominalDiterima(0);
    setClaimablePromos([]); setPromoSearch(''); setShowPromoDropdown(false);
    setStatusServis('draft'); setStatusPembayaran('belum');
    setKeluhan(''); setKeterangan(''); setKmServis('');
    setEditingTransaksi(null);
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
    if (item.promoNama) {
      setKodePromo(item.promoKode ?? '');
      setClaimedPromo({ nama: item.promoNama, discountAmount: item.nominalPromo ?? 0 });
    }
    setMetodeBayar(item.metodeBayar);
    setNominalDiterima(item.nominalDiterima);
    setStatusServis(item.statusServis);
    setStatusPembayaran(item.statusPembayaran);
    setKeluhan(item.keluhan || '');
    setKeterangan(item.keterangan || '');
    setKmServis(item.kmServis?.toString() || '');
    // Restore layanan
    setFormLayanan(item.layanan.map(l => ({
      type: (l.layananId ? 'master' : 'manual') as 'master' | 'manual',
      layananId: l.layananId || 0, namaLayanan: l.namaLayanan, durasi: l.durasi || 0, hargaLayanan: l.hargaLayanan,
      mekanikId: l.mekanikId, namaMekanik: l.namaMekanik, keterangan: l.keterangan || '',
    })));
    // Restore barang
    setFormBarang(item.barang.map(b => ({
      barangId: b.barangId, kodeBarang: b.kodeBarang, namaBarang: b.namaBarang, hargaSatuan: b.hargaSatuan,
      satuan: b.satuan || 'pcs', stok: 99, jumlah: b.jumlah,
    })));
    setView('form');
  };

  const subtotalLayanan = formLayanan.reduce((s, l) => s + l.hargaLayanan, 0);
  const subtotalBarang = formBarang.reduce((s, b) => s + b.hargaSatuan * b.jumlah, 0);
  const estimasiPengerjaan = formLayanan.reduce((s, l) => s + (l.durasi || 0), 0);

  // ─── Kalkulasi total realtime (mirror TransaksiService) ───────────────────────
  // HALF_UP 2 desimal — sama dengan RoundingMode.HALF_UP di backend.
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const calc = useMemo(() => {
    const sub = subtotalLayanan + subtotalBarang;
    const diskonAmount = diskonPersen > 0 ? round2((sub * diskonPersen) / 100) : (diskon || 0);
    const nominalPromo = claimedPromo?.discountAmount ?? 0;
    const base = sub - diskonAmount - nominalPromo;
    const nilaiPajak = round2((base * tarif.pajakPersen) / 100);
    const feePlatform = tarif.feePlatform || 0;
    const totalBiaya = base + nilaiPajak + feePlatform;
    // Pembulatan ke atas kelipatan 100 (RoundingMode.CEILING).
    const finalTotalBiaya = Math.ceil(totalBiaya / 100) * 100;
    const pembulatan = finalTotalBiaya - totalBiaya;
    return {
      sub, diskonAmount, nominalPromo, base,
      pajakPersen: tarif.pajakPersen, nilaiPajak, feePlatform,
      totalBiaya, finalTotalBiaya, pembulatan,
    };
  }, [subtotalLayanan, subtotalBarang, diskon, diskonPersen, claimedPromo, tarif]);

  // ─── Klaim Promo (kode voucher) ──────────────────────────────────────────────
  // Backend resolve kode → promo & apply berdasarkan record tersimpan (sumber kebenaran).
  const claimPromo = async (transaksiId: number) => {
    const kode = kodePromo.trim();
    if (!kode) return;
    try {
      const res = await promoApi.applyTransaksiByKode(transaksiId, kode);
      const data = (res as any)?.data;
      if (data) setClaimedPromo({ nama: data.nama, discountAmount: Number(data.discountAmount) || 0 });
      showSuccess('Promo berhasil diklaim');
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('sudah diterapkan')) {
        // promo sama sudah terpasang (kasus update) — perlakukan sebagai sukses
        return;
      }
      showError(msg || 'Gagal menerapkan promo');
    }
  };

  // ─── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!editingTransaksi && (!selectedPelanggan || !selectedKendaraan)) {
      showError('Pilih pelanggan dan kendaraan terlebih dahulu'); return;
    }
    if (formLayanan.length === 0 && formBarang.length === 0) {
      showError('Tambahkan minimal satu layanan atau barang'); return;
    }

    // Bangun PREVIEW dari data klien + calc — TANPA call API. Penyimpanan dilakukan
    // saat user menekan "Simpan & Selesai" di modal review (handleConfirmStatus).
    const previewLayanan: TransaksiLayananItem[] = formLayanan.map((l, i) => ({
      id: -(i + 1),
      layananId: l.type === 'master' ? l.layananId : 0,
      namaLayanan: l.namaLayanan,
      durasi: l.durasi,
      hargaLayanan: l.hargaLayanan,
      mekanikId: l.mekanikId,
      namaMekanik: l.namaMekanik,
      keterangan: l.keterangan,
    }));
    const previewBarang: TransaksiBarangItem[] = formBarang.map((b, i) => ({
      id: -(i + 1),
      barangId: b.barangId,
      namaBarang: b.namaBarang,
      kodeBarang: b.kodeBarang,
      jumlah: b.jumlah,
      hargaSatuan: b.hargaSatuan,
      subtotal: b.hargaSatuan * b.jumlah,
      satuan: b.satuan,
    }));

    const financials = {
      subtotalLayanan, subtotalBarang, estimasiPengerjaan,
      diskon, diskonPersen,
      nominalPromo: calc.nominalPromo,
      promoNama: claimedPromo?.nama ?? null,
      promoKode: kodePromo || null,
      feePlatform: calc.feePlatform,
      pajakPersen: calc.pajakPersen,
      nilaiPajak: calc.nilaiPajak,
      totalBiaya: calc.totalBiaya,
      finalTotalBiaya: calc.finalTotalBiaya,
      pembulatan: calc.pembulatan,
      kmServis: parseInt(kmServis) || 0,
      keluhan, keterangan,
      layanan: previewLayanan, barang: previewBarang,
    };

    let preview: Transaksi;
    if (editingTransaksi) {
      preview = { ...editingTransaksi, ...financials } as Transaksi;
      setIsReviewFromUpdate(true);
      setReviewStatus(editingTransaksi.statusServis === 'draft' ? 'proses' : (editingTransaksi.statusServis || 'proses'));
      setReviewStatusPembayaran(editingTransaksi.statusPembayaran || 'belum');
    } else {
      preview = {
        id: 0,
        kodeTransaksi: '(PREVIEW)',
        pelangganId: selectedPelanggan!.id,
        namaPelanggan: selectedPelanggan!.nama_pelanggan,
        kendaraanId: selectedKendaraan!.id,
        nomorPolisi: selectedKendaraan!.nomor_polisi,
        merkKendaraan: selectedKendaraan!.merk,
        tipeKendaraan: selectedKendaraan!.tipe,
        tanggalServis: new Date().toISOString(),
        metodeBayar, nominalDiterima, kembalian: 0,
        statusServis: 'draft', statusPembayaran: 'belum',
        createdAt: new Date().toISOString(),
        ...financials,
      } as Transaksi;
      setIsReviewFromUpdate(false);
      setReviewStatus('draft');
      setReviewStatusPembayaran('belum');
    }
    setReviewTransaksi(preview);
  };

  // ─── Confirm status from review modal ──────────────────────────────────────

  const handleConfirmStatus = async () => {
    if (!reviewTransaksi) return;
    setIsUpdatingStatus(true);
    try {
      const newStatusPembayaran = reviewStatus === 'batal' ? 'batal' : reviewStatusPembayaran;

      // Validasi: Jika Lunas maka wajib isi nominal & metode bayar
      if (reviewStatus === 'selesai' && newStatusPembayaran === 'lunas') {
        if (nominalDiterima <= 0) {
          showError('Nominal diterima wajib diisi untuk status Lunas');
          setIsUpdatingStatus(false);
          return;
        }
        if (!metodeBayar) {
          showError('Metode bayar wajib dipilih untuk status Lunas');
          setIsUpdatingStatus(false);
          return;
        }
      }

      // Payload bersama (create & update). Diskon % maupun Rp ikut terkirim.
      const payload = {
        pelangganId: reviewTransaksi.pelangganId,
        kendaraanId: reviewTransaksi.kendaraanId,
        layanan: reviewTransaksi.layanan.map(l => ({
          type: l.layananId ? 'master' : 'manual',
          layananId: l.layananId || undefined,
          namaLayanan: l.layananId ? undefined : l.namaLayanan,
          harga: l.hargaLayanan,
          durasi: l.durasi || 0,
          mekanikId: l.mekanikId,
          keterangan: l.keterangan,
        })),
        barang: reviewTransaksi.barang.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
        diskon: reviewTransaksi.diskon,
        diskonPersen: reviewTransaksi.diskonPersen ?? 0,
        metodeBayar,
        keterangan: reviewTransaksi.keterangan,
        kmServis: reviewTransaksi.kmServis,
        keluhan: reviewTransaksi.keluhan,
      };

      const currentKode = kodePromo.trim();

      if (isReviewFromUpdate && editingTransaksi) {
        // ── Edit: 1x update; lepas/ganti promo bila berubah (kecuali transaksi lunas) ──
        const oldKode = editingTransaksi.promoKode ?? '';
        const hadPromo = !!editingTransaksi.promoId;
        const promoChanged = currentKode !== oldKode;
        const isLunas = editingTransaksi.statusPembayaran === 'lunas';

        if (!isLunas && hadPromo && promoChanged) {
          await promoApi.removeFromTransaksi(editingTransaksi.id);
        }
        await transaksiApi.update({
          id: editingTransaksi.id,
          ...payload,
          nominalDiterima,
          statusServis: reviewStatus,
          statusPembayaran: newStatusPembayaran,
        });
        if (!isLunas && currentKode.length > 0 && promoChanged) {
          await claimPromo(editingTransaksi.id);
        }
      } else {
        // ── Buat baru: 1x create (status Draft/Proses, belum bayar) + apply promo ──
        const res = await transaksiApi.create({
          ...payload,
          nominalDiterima: 0,
          statusServis: reviewStatus,
          statusPembayaran: 'belum',
        });
        const created = (res as any)?.data as Transaksi;
        if (currentKode.length > 0 && created?.id) {
          await claimPromo(created.id);
        }
      }

      showSuccess(`Transaksi berhasil ${isReviewFromUpdate ? 'diperbarui' : 'dibuat'} & status menjadi "${reviewStatus}"`);
      setReviewTransaksi(null);
      resetForm();
      setView('list');
      await loadTransaksi(1);
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan transaksi');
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
      showSuccess('Transaksi berhasil dihapus');
      setDeleteConfirmId(null);
      await loadTransaksi(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus transaksi');
      setDeleteConfirmId(null);
    } finally { setIsDeleting(false); }
  };

  // ─── Printer helpers ───────────────────────────────────────────────────────

  const saveDefaultPrinter = (config: PrinterConfig) => {
    setDefaultPrinterState(config);
    localStorage.setItem('default_printer_config_servis', JSON.stringify(config));
  };
  const clearDefaultPrinter = () => {
    setDefaultPrinterState(null);
    localStorage.removeItem('default_printer_config_servis');
  };
  const loadAuthorizedPorts = async () => {
    try { setAuthorizedPorts(await getAuthorizedSerialPorts()); } catch { /* ignore */ }
  };

  useEffect(() => {
    const saved = localStorage.getItem('default_printer_config_servis');
    if (saved) {
      try {
        const cfg = JSON.parse(saved);
        setDefaultPrinterState(cfg);
        if (cfg?.type === 'usb' && cfg.baud) setUsbBaud(cfg.baud);
      } catch { /* ignore */ }
    }
  }, []);

  const buildPrintData = (target: Transaksi): PrintData => ({
    kode_transaksi: target.kodeTransaksi,
    tanggal_transaksi: target.tanggalServis,
    merchant: merchantHeader,
    pelanggan: { nama: target.namaPelanggan },
    kendaraan: {
      nomor_polisi: target.nomorPolisi,
      merk: target.merkKendaraan,
      tipe: target.tipeKendaraan,
      km: target.kmServis,
    },
    keluhan: target.keluhan,
    nominal_promo: target.nominalPromo,
    promo_kode: target.promoKode ?? undefined,
    promo_nama: target.promoNama ?? undefined,
    layanan_items: target.layanan.map(l => ({
      nama_layanan: l.namaLayanan,
      mekanik: l.namaMekanik || undefined,
      harga: l.hargaLayanan,
    })),
    items: target.barang.map(b => ({
      nama_barang: b.namaBarang, jumlah: b.jumlah, harga_satuan: b.hargaSatuan, subtotal: b.subtotal,
    })),
    total_harga: target.finalTotalBiaya || target.totalBiaya,
    status_transaksi: target.statusPembayaran,
    subtotal_barang: target.subtotalLayanan + target.subtotalBarang,
    diskon: target.diskon,
    diskon_persen: target.diskonPersen,
    nilai_pajak: target.nilaiPajak,
    nilai_tarif_layanan: target.feePlatform,
    total_sebelum_bulat: target.totalBiaya,
    selisih_pembulatan: target.pembulatan,
    metode_bayar: target.metodeBayar,
    nominal_diterima: target.nominalDiterima,
    kembalian: target.kembalian,
  });

  const testPrintPort = async (port: any, index: number, baud = usbBaud) => {
    setIsTestingPort(index);
    try {
      const td: PrintData = {
        kode_transaksi: 'TEST-' + baud, tanggal_transaksi: new Date().toISOString(),
        pelanggan: { nama: 'TES PRINTER' },
        items: [{ nama_barang: 'TES KONEKSI', jumlah: 1, harga_satuan: 0, subtotal: 0 }],
        total_harga: 0, status_transaksi: 'testing',
      };
      await printToSerialPort(port, td, baud);
      // Cetakan bisa "berhasil" secara koneksi tapi berupa karakter acak kalau baud
      // salah — minta user cek hasil fisik, jangan auto-ganti baud diam-diam.
      showSuccess(`Terkirim ke Port ${index + 1} @ ${baud} baud. Cek hasil cetak — bila teks acak, ganti baud lalu tes lagi.`);
    } catch {
      showError(`Gagal cetak tes port @ ${baud} baud. Coba baud lain.`);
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
      saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0, baud: usbBaud });
      showSuccess('Port USB disimpan');
    } catch (err: any) { showError(err.message || 'Gagal'); }
    finally { setIsSavingPrinter(false); loadAuthorizedPorts(); }
  };

  const executePrint = async (target: Transaksi) => {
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

  const handlePrintThermal = async () => {
    const target = printTarget || detailTransaksi;
    if (!target) return;
    setShowPrintModal(false);
    try { await connectAndPrint(buildPrintData(target)); showSuccess('Struk dicetak via Bluetooth'); }
    catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(err.message || 'Gagal mencetak');
    }
  };
  const handlePrintUSB = async () => {
    const target = printTarget || detailTransaksi;
    if (!target) return;
    let port: any;
    try { port = await requestSerialPort(); }
    catch { return; }
    setShowPrintModal(false);
    try { await printToSerialPort(port, buildPrintData(target), usbBaud); showSuccess('Struk dicetak via USB'); }
    catch (err: any) { showError(err.message || 'Gagal mencetak USB'); }
  };
  const handlePrintPDF = () => {
    const target = printTarget || detailTransaksi;
    if (!target) return;
    setShowPrintModal(false);
    printReceiptHTML(buildPrintData(target));
  };

  // ───────────────────────────────────────────────────────────────────────────

  const statusServisColor: Record<string, string> = Object.fromEntries(
    Object.entries(TRANSAKSI_STATUS_SERVIS_CONFIG).map(([k, v]) => [k, v.className]));

  const statusPembayaranColor: Record<string, string> = Object.fromEntries(
    Object.entries(TRANSAKSI_STATUS_PEMBAYARAN_CONFIG).map(([k, v]) => [k, v.className]));

  // ─── Review Modal (dirender di list & form view) ───────────────────────────
  const reviewModal = reviewTransaksi && (
    <Modal
      open
      onClose={() => setReviewTransaksi(null)}
      overlayClassName="animate-in fade-in duration-200"
      ariaLabel="Review Transaksi"
      contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-[2rem] shadow-2xl"
    >

        {/* Header: Gradient + Code + Status */}
        <div className="relative p-8 bg-gradient-to-br from-indigo-600 to-blue-500 text-white overflow-hidden">
          <div className="absolute top-[-10%] right-[-10%] w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
          <div className="relative flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-black tracking-tight mb-1">Review Transaksi</h2>
              <p className="text-white/80 font-mono text-sm tracking-wider uppercase">{reviewTransaksi.kodeTransaksi}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className="px-4 py-1.5 bg-white/20 backdrop-blur-md text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] border border-white/20">
                {reviewStatus.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        <div className="p-8 space-y-8 bg-slate-50/30">

          {/* Pelanggan Card */}
          <div className="relative group">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3 ml-1">Data Pelanggan</p>
            <div className="bg-white border border-gray-100 p-6 rounded-3xl shadow-sm group-hover:shadow-md transition-all">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center border border-indigo-100 shrink-0">
                  <UserCircleIcon className="h-6 w-6 text-indigo-500" />
                </div>
                <div className="flex-1">
                  <p className="text-lg font-black text-gray-900 uppercase tracking-tight leading-none mb-1">{reviewTransaksi.namaPelanggan}</p>
                  <p className="text-sm font-bold text-indigo-600 mb-2">{reviewTransaksi.nomorPolisi} · {reviewTransaksi.merkKendaraan} {reviewTransaksi.tipeKendaraan}</p>
                  {reviewTransaksi.keluhan && (
                    <div className="flex items-start gap-2 pt-3 border-t border-gray-50 mt-1">
                      <ExclamationCircleIcon className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <p className="text-xs text-gray-500 font-medium leading-relaxed italic">&quot;{reviewTransaksi.keluhan}&quot;</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Item List: Services & Goods */}
          <div className="space-y-4">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1 ml-1">Item Layanan</p>

            {/* Services */}
            {reviewTransaksi.layanan.map(l => (
              <div key={l.id} className="bg-white border border-gray-100 p-5 rounded-3xl flex justify-between items-center group hover:border-indigo-200 transition-all shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center border border-indigo-100 shrink-0">
                    <svg className="w-5 h-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm uppercase tracking-wide">{l.namaLayanan}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Mekanik: {l.namaMekanik}</p>
                    {!!l.durasi && <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">⏱ Durasi: {formatDurasi(l.durasi)}</p>}
                  </div>
                </div>
                <span className="font-black text-indigo-600 text-base">{formatCurrency(l.hargaLayanan)}</span>
              </div>
            ))}
            {!!reviewTransaksi.estimasiPengerjaan && (
              <div className="flex justify-between items-center px-1">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Estimasi Pengerjaan</span>
                <span className="font-bold text-gray-600 text-sm">⏱ {formatDurasi(reviewTransaksi.estimasiPengerjaan)}</span>
              </div>
            )}


            {/* Goods */}
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1 ml-1">Item Barang</p>
            {reviewTransaksi.barang.map(b => (
              <div key={b.id} className="bg-white border border-gray-100 p-5 rounded-3xl flex justify-between items-center group hover:border-green-200 transition-all shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center border border-green-100 shrink-0">
                    <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm uppercase tracking-wide">{b.namaBarang}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{b.kodeBarang}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">@ {formatCurrency(b.hargaSatuan)}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Qty: {b.jumlah} {b.satuan}</p>
                  </div>
                </div>
                <span className="font-black text-green-600 text-base">{formatCurrency(b.subtotal)}</span>
              </div>
            ))}
          </div>

          {/* Financial Summary: Matched with image layout */}
          <div className="bg-white border border-gray-100 rounded-[2.5rem] p-8 shadow-sm">
            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-sm font-bold text-gray-400 italic">
                <span>Subtotal Layanan & Barang</span>
                <span>{formatCurrency(reviewTransaksi.subtotalLayanan + reviewTransaksi.subtotalBarang)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-red-500">
                <span>Diskon ({reviewTransaksi.diskonPersen ?? 0}%)</span>
                <span className="font-black">- {formatCurrency(reviewTransaksi.diskon)}</span>
              </div>
              {(reviewTransaksi.nominalPromo ?? 0) > 0 && (
                <div className="flex justify-between text-sm font-bold text-green-600">
                  <span>Promo{reviewTransaksi.promoNama ? ` (${reviewTransaksi.promoNama})` : ''}</span>
                  <span className="font-black">- {formatCurrency(reviewTransaksi.nominalPromo ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-gray-500">
                <span>Pajak ({reviewTransaksi.pajakPersen ?? 0}%)</span>
                <span className="font-black">{formatCurrency((reviewTransaksi as any).nilaiPajak ?? 0)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-gray-500">
                <span>Fee Platform</span>
                <span className="font-black">{formatCurrency(reviewTransaksi.feePlatform ?? 0)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-gray-500">
                <span>Total Biaya</span>
                <span className="font-black">{formatCurrency(reviewTransaksi.totalBiaya)}</span>
              </div>
              {(reviewTransaksi.pembulatan ?? 0) !== 0 && (
                <div className="flex justify-between text-xs font-bold text-gray-400 italic pt-1 border-t border-gray-50">
                  <span>Pembulatan</span>
                  <span>{formatCurrency(reviewTransaksi.pembulatan)}</span>
                </div>
              )}
            </div>
            <div className="pt-6 border-t border-dashed border-gray-200 flex justify-between items-center">
              <p className="text-sm font-black text-gray-900 uppercase tracking-[0.2em]">Total Transaksi</p>
              <p className="text-4xl font-black text-green-500 tracking-tighter">
                <span className="text-xl mr-1">Rp</span>
                {formatCurrency(reviewTransaksi.finalTotalBiaya).replace('Rp', '').trim()}
              </p>
            </div>
          </div>

          {/* Confirmation & Payment: Stylized Card */}
          <div className="bg-white border border-indigo-100 rounded-[2.5rem] p-8 shadow-lg shadow-indigo-500/5 space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                <CheckCircleIcon className="h-6 w-6" />
              </div>
              <h3 className="font-black text-gray-900 uppercase tracking-widest text-sm">Konfirmasi Transaksi</h3>
            </div>

            <div className={(isReviewFromUpdate && reviewStatus === 'selesai' && reviewStatusPembayaran === 'lunas') ? "grid grid-cols-1 sm:grid-cols-2 gap-6" : "flex flex-col gap-6"}>
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Update Status</label>
                  <select className="w-full px-4 py-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all appearance-none cursor-pointer"
                    value={reviewStatus} onChange={e => setReviewStatus(e.target.value)}>
                    {!isReviewFromUpdate ? (
                      <>
                        <option value="draft">⏳ Draft</option>
                        <option value="proses">🛠️ Proses</option>
                      </>
                    ) : (
                      <>
                        <option value="proses">🛠️ Proses</option>
                        <option value="selesai">✅ Selesai</option>
                        <option value="batal">❌ Batal</option>
                      </>
                    )}
                  </select>
                </div>
                {(isReviewFromUpdate && reviewStatus === 'selesai') && (
                  <div>
                    <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Pembayaran</label>
                    <select className="w-full px-4 py-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all appearance-none cursor-pointer"
                      value={reviewStatusPembayaran}
                      onChange={e => setReviewStatusPembayaran(e.target.value)}>
                      <option value="belum">🔴 Belum Lunas</option>
                      <option value="lunas">🟢 Lunas</option>
                    </select>
                  </div>
                )}
              </div>

              {(isReviewFromUpdate && reviewStatus === 'selesai' && reviewStatusPembayaran === 'lunas') && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Metode Bayar</label>
                    <select className="w-full px-4 py-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all"
                      value={metodeBayar} onChange={e => setMetodeBayar(e.target.value)}>
                      <option value="cash">💵 Cash</option>
                      <option value="transfer">🏦 Transfer</option>
                      <option value="qris">📱 QRIS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Nominal Diterima</label>
                    <div className="relative">
                      <input type="number" min="0" className="w-full px-4 py-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-4 focus:ring-indigo-100 transition-all"
                        value={nominalDiterima} onChange={e => setNominalDiterima(parseInt(e.target.value) || 0)} placeholder="0" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Change/Debt Info */}
            {nominalDiterima > 0 && (
              <div className={`p-5 rounded-3xl flex items-center justify-between border ${nominalDiterima - reviewTransaksi.finalTotalBiaya >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                <span className={`text-xs font-black uppercase tracking-widest ${nominalDiterima - reviewTransaksi.finalTotalBiaya >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {nominalDiterima - reviewTransaksi.finalTotalBiaya >= 0 ? 'Kembalian' : 'Kurang Bayar'}
                </span>
                <span className={`text-lg font-black ${nominalDiterima - reviewTransaksi.finalTotalBiaya >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {formatCurrency(Math.abs(nominalDiterima - reviewTransaksi.finalTotalBiaya))}
                </span>
              </div>
            )}

            {reviewStatus === 'batal' && (
              <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3">
                <ExclamationCircleIcon className="h-5 w-5 text-red-500 shrink-0" />
                <p className="text-[10px] text-red-700 font-bold uppercase leading-relaxed tracking-wider">
                  Perhatian: Status BATAL akan membatalkan seluruh transaksi ini secara permanen.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 bg-white/80 backdrop-blur-md p-6 border-t border-gray-100 flex items-center justify-end gap-4">
          <button onClick={() => setReviewTransaksi(null)}
            className="px-8 py-4 bg-slate-600 hover:bg-slate-700 text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] shadow-lg shadow-slate-200 transition-all active:scale-95 disabled:opacity-50"
            disabled={isUpdatingStatus}>
            Nanti Saja
          </button>
          <button onClick={handleConfirmStatus} disabled={isUpdatingStatus}
            className={`px-8 py-4 rounded-2xl text-white font-black text-[11px] uppercase tracking-[0.2em] shadow-xl transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 ${reviewStatus === 'batal' ? 'bg-red-600 hover:bg-red-700 shadow-red-200' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'}`}>
            {isUpdatingStatus ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Menyimpan...</>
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
                <h1 className="text-2xl font-bold text-gray-900">Transaksi Servis</h1>
                <p className="text-gray-600">Kelola dan pantau transaksi servis kendaraan</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { loadAuthorizedPorts(); setShowPrinterSettings(true); }}
                  title="Pengaturan Printer"
                  className={`p-2.5 rounded-xl border transition-all ${defaultPrinter ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'}`}
                >
                  <PrinterIcon className="h-5 w-5" />
                </button>
                {canCreate && (
                <button onClick={openCreate} className="btn-primary flex items-center shadow-lg shadow-blue-100 transform active:scale-95 transition-all">
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Transaksi Baru
                </button>
                )}
              </div>
            </div>

            {/* Filter */}
            <div className="card grid grid-cols-1 md:grid-cols-4 gap-3 shadow-sm border border-gray-100">
              <div className="relative md:col-span-2">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input type="text" placeholder="Cari kode transaksi atau nama pelanggan..." className="input-field pl-10 bg-gray-50/50 border-gray-200 focus:bg-white"
                  value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
              </div>
              <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
                <select className="input-field md:w-1/3 bg-gray-50/50 border-gray-200 focus:bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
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
            <div className="card shadow-sm border border-gray-100">
              {isLoading ? (
                <div className="text-center py-12">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-500 text-sm font-medium">Memuat data transaksi...</p>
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
                          <tr><td colSpan={6} className="table-cell text-center py-12 text-gray-500">
                            <div className="flex flex-col items-center">
                              <MagnifyingGlassIcon className="h-10 w-10 text-gray-300 mb-2" />
                              <p className="font-medium">{searchTerm ? 'Tidak ada transaksi ditemukan' : 'Belum ada data transaksi'}</p>
                            </div>
                          </td></tr>
                        ) : transaksiList.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                            <td className="table-cell">
                              <div className="font-mono text-sm font-bold text-gray-900 uppercase">{item.kodeTransaksi}</div>
                              <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(item.createdAt)}</div>
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-bold text-gray-800">{item.namaPelanggan}</div>
                              <div className="text-xs text-gray-500 font-medium">{item.merkKendaraan} {item.tipeKendaraan} · <span className="font-mono uppercase">{item.nomorPolisi}</span></div>
                            </td>
                            <td className="table-cell">
                              <div className="font-bold text-green-600">{formatCurrency(item.finalTotalBiaya || item.totalBiaya)}</div>
                              <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{item.metodeBayar}</div>
                            </td>
                            <td className="table-cell">
                              <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusServisColor[item.statusServis] ?? 'bg-gray-100 text-gray-600'}`}>
                                {item.statusServis}
                              </span>
                            </td>
                            <td className="table-cell">
                              <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusPembayaranColor[item.statusPembayaran] ?? 'bg-gray-100 text-gray-600'}`}>
                                {item.statusPembayaran}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-1.5">
                                <button onClick={() => setDetailTransaksi(item)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Detail">
                                  <EyeIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => executePrint(item)} disabled={isPrinting} className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Cetak">
                                  <PrinterIcon className="h-4 w-4" />
                                </button>
                                {canUpdate && (
                                <button onClick={() => openEdit(item)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all" title="Edit">
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                                )}
                                {canDelete && (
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
                        <button onClick={() => loadTransaksi(pagination.currentPage - 1)} disabled={!pagination.hasPrevious}
                          className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">← Prev</button>
                        <button onClick={() => loadTransaksi(pagination.currentPage + 1)} disabled={!pagination.hasNext}
                          className="px-4 py-1.5 text-xs font-bold rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-all">Next →</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>


          {/* Delete Confirm Modal */}
          <Modal
            open={deleteConfirmId !== null}
            onClose={() => setDeleteConfirmId(null)}
            ariaLabel="Konfirmasi Hapus"
            contentClassName="max-w-sm"
          >
            <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
            <p className="text-gray-600 mb-6">Apakah Anda yakin ingin menghapus transaksi ini?</p>
            <div className="flex justify-end space-x-3">
              <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>Batal</button>
              <button onClick={handleDelete} disabled={isDeleting}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
                {isDeleting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </Modal>

          {/* Review Modal - Modernized Design */}
          {reviewModal}

          {/* Detail View Modal */}
          {detailTransaksi && (
            <Modal
              open
              onClose={() => setDetailTransaksi(null)}
              overlayClassName="animate-fade-in"
              ariaLabel="Detail Transaksi Servis"
              contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl"
            >
                {/* Header */}
                <div className="p-6 bg-gradient-to-br from-slate-700 to-slate-900 text-white sticky top-0 z-20">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold">Detail Transaksi Servis</h2>
                      <p className="text-slate-300 text-xs font-mono mt-1 uppercase tracking-widest">{detailTransaksi.kodeTransaksi}</p>
                    </div>
                    <button onClick={() => setDetailTransaksi(null)} className="text-slate-400 hover:text-white transition-colors bg-white/10 p-2 rounded-lg">
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  {/* Pelanggan & Kendaraan */}
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Pelanggan</p>
                        <p className="text-2xl font-black text-slate-800 uppercase leading-none">{detailTransaksi.namaPelanggan}</p>
                        <p className="text-sm text-slate-500 font-medium mt-2">{detailTransaksi.merkKendaraan} {detailTransaksi.tipeKendaraan} · <span className="font-mono uppercase">{detailTransaksi.nomorPolisi}</span></p>
                      </div>
                      <div className="flex flex-col gap-2 sm:text-right">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Status Servis</p>
                          <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm bg-white border ${statusServisColor[detailTransaksi.statusServis]}`}>
                            {detailTransaksi.statusServis}
                          </span>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Status Pembayaran</p>
                          <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm bg-white border ${statusPembayaranColor[detailTransaksi.statusPembayaran]}`}>
                            {detailTransaksi.statusPembayaran}
                          </span>
                        </div>
                      </div>
                    </div>
                    {detailTransaksi.keluhan && (
                      <div className="flex flex-col gap-1 pt-3 border-t border-slate-200/60">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Keluhan</p>
                        <p className="text-xs text-slate-600 font-medium italic">&quot;{detailTransaksi.keluhan}&quot;</p>
                      </div>
                    )}
                  </div>

                  {/* Layanan */}
                  {detailTransaksi.layanan?.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <div className="w-8 h-[1px] bg-gray-200"></div> Layanan
                      </h4>
                      <div className="space-y-2">
                        {detailTransaksi.layanan.map(l => (
                          <div key={'l-' + l.id} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                            <div>
                              <p className="font-bold text-gray-900 uppercase">{l.namaLayanan}</p>
                              <div className="flex gap-2 mt-1">
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">Mekanik: {l.namaMekanik}</span>
                                {!!l.durasi && <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">⏱ {formatDurasi(l.durasi)}</span>}
                              </div>
                            </div>
                            <span className="font-bold text-gray-700">{formatCurrency(l.hargaLayanan)}</span>
                          </div>
                        ))}
                        {!!detailTransaksi.estimasiPengerjaan && (
                          <div className="flex justify-between items-center px-2 pt-1">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Estimasi Pengerjaan</span>
                            <span className="text-xs font-bold text-gray-600">⏱ {formatDurasi(detailTransaksi.estimasiPengerjaan)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Barang */}
                  {detailTransaksi.barang?.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <div className="w-8 h-[1px] bg-gray-200"></div> Barang
                      </h4>
                      <div className="space-y-2">
                        {detailTransaksi.barang.map(b => (
                          <div key={'b-' + b.id} className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                            <div>
                              <p className="font-bold text-gray-900 uppercase">{b.namaBarang}</p>
                              <div className="flex gap-2 mt-1">
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">{b.kodeBarang}</span>
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">Qty: {b.jumlah} {b.satuan}</span>
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">@ {formatCurrency(b.hargaSatuan)}</span>
                              </div>
                            </div>
                            <span className="font-bold text-gray-700">{formatCurrency(b.subtotal)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Summary Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-gray-200 rounded-2xl p-5 space-y-2 text-sm bg-gray-50/50">
                      <div className="flex justify-between text-gray-500 font-medium pb-2 border-b border-gray-100 mb-2">
                        <span>Sub Layanan + Barang</span><span className="font-bold text-gray-700">{formatCurrency((detailTransaksi.subtotalLayanan || 0) + (detailTransaksi.subtotalBarang || 0))}</span>
                      </div>
                      <div className="flex justify-between text-red-500 font-bold text-xs uppercase tracking-wide">
                        <span>Diskon ({detailTransaksi.diskonPersen ?? 0}%)</span><span>- {formatCurrency(detailTransaksi.diskon)}</span>
                      </div>
                      {!!detailTransaksi.nominalPromo && (
                        <div className="flex justify-between items-start text-emerald-600 font-bold text-xs uppercase tracking-wide">
                          <span className="flex flex-col">
                            <span>Promo</span>
                            {detailTransaksi.promoNama && (
                              <span className="text-[10px] font-medium normal-case text-emerald-500/80">
                                {detailTransaksi.promoNama}{detailTransaksi.promoKode ? ` · ${detailTransaksi.promoKode}` : ''}
                              </span>
                            )}
                          </span>
                          <span>- {formatCurrency(detailTransaksi.nominalPromo)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-gray-500 font-medium text-xs">
                        <span>Pajak ({detailTransaksi.pajakPersen}%)</span><span>{formatCurrency(detailTransaksi.nilaiPajak)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 font-medium text-xs">
                        <span>Fee Platform</span><span>{formatCurrency(detailTransaksi.feePlatform)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 font-medium text-xs">
                        <span>Total Biaya</span><span>{formatCurrency(detailTransaksi.totalBiaya)}</span>
                      </div>
                      {(detailTransaksi.pembulatan ?? 0) !== 0 && (
                        <div className="flex justify-between text-gray-400 text-[10px] italic">
                          <span>Pembulatan</span><span>{formatCurrency(detailTransaksi.pembulatan || 0)}</span>
                        </div>
                      )}
                      <div className="pt-4 mt-2 border-t border-gray-200 flex justify-between items-center">
                        <span className="font-black text-gray-900 uppercase tracking-wider text-xs">Grand Total</span>
                        <span className="text-xl font-black text-green-600 leading-none">{formatCurrency(detailTransaksi.finalTotalBiaya || detailTransaksi.totalBiaya)}</span>
                      </div>
                    </div>

                    <div className="border border-slate-200 bg-slate-50/50 rounded-2xl p-5 space-y-3 flex flex-col justify-center">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Metode Bayar</span>
                        <span className="font-black text-slate-700 uppercase">{detailTransaksi.metodeBayar}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs mt-2">
                        <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Nominal Masuk</span>
                        <span className="font-black text-slate-700">{formatCurrency(detailTransaksi.nominalDiterima)}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-slate-200">
                        <span className="font-bold text-slate-400 uppercase tracking-widest leading-none">Kembalian</span>
                        <span className="font-black text-green-600">{formatCurrency(detailTransaksi.kembalian)}</span>
                      </div>
                    </div>
                  </div>

                  {detailTransaksi.keterangan && (
                    <div className="p-4 bg-yellow-50/50 border border-yellow-100 rounded-xl">
                      <p className="text-[10px] font-bold text-yellow-700 uppercase tracking-widest mb-1">Catatan</p>
                      <p className="text-sm text-yellow-900 italic font-medium">{detailTransaksi.keterangan}</p>
                    </div>
                  )}
                </div>

                <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3 rounded-b-2xl">
                  <button
                    onClick={() => executePrint(detailTransaksi)}
                    disabled={isPrinting}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-md transform active:scale-95 transition-all flex items-center gap-2 group"
                  >
                    <PrinterIcon className={`h-4 w-4 ${isPrinting ? 'animate-spin' : 'group-hover:animate-bounce'}`} />
                    {isPrinting ? 'Mencetak...' : defaultPrinter ? `Cetak (${defaultPrinter.type === 'bluetooth' ? defaultPrinter.name : defaultPrinter.type.toUpperCase()})` : 'Cetak'}
                  </button>
                  <button onClick={() => setDetailTransaksi(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                </div>
            </Modal>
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
                        <p className="text-slate-300 text-xs mt-0.5">Simpan printer default untuk cetak langsung</p>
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

                  <div className="mt-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Baud Rate USB / Serial</label>
                    <select
                      value={usbBaud}
                      onChange={(e) => setUsbBaud(Number(e.target.value))}
                      className="mt-1 w-full px-3 py-2 border rounded-xl bg-white text-xs font-bold text-gray-700"
                    >
                      {[9600, 19200, 38400, 57600, 115200].map((b) => (
                        <option key={b} value={b}>{b} baud{b === 9600 ? ' (default thermal)' : ''}</option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-gray-400">Kalau cetak USB jadi offline / teks acak: ganti baud, klik Test, cek hasilnya, lalu Pilih.</p>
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
                                saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0, baud: usbBaud, _idxHint: idx } as any);
                                showSuccess(`Port ${idx + 1} dipilih @ ${usbBaud} baud`);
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
                <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-5 text-white">
                  <div className="flex items-center gap-3">
                    <PrinterIcon className="h-6 w-6" />
                    <div>
                      <h3 className="font-bold text-lg">Cetak Struk</h3>
                      <p className="text-emerald-100 text-xs">{printTarget?.kodeTransaksi || ''}</p>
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

        </Layout>
      </ProtectedRoute>
    );
  }

  // ─── Render: Form View ─────────────────────────────────────────────────

  const filteredLayanan = layananMaster;
  const filteredBarang = barangMaster;
  const filteredPelanggan = pelangganList;

  return (
    <ProtectedRoute>
      <Layout>
        {/* Review Modal juga dirender di form view agar popup muncul setelah "Lanjut ke Pembayaran" */}
        {reviewModal}
        <div className="space-y-6 pb-10">
          {/* Form Header */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => { setView('list'); resetForm(); }}
              className="p-2 border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-xl transition-all shadow-sm"
              title="Kembali"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{editingTransaksi ? 'Edit Transaksi' : 'Transaksi Baru'}</h1>
              <p className="text-sm text-gray-500">{editingTransaksi ? `Edit transaksi: ${editingTransaksi.kodeTransaksi}` : 'Buat transaksi servis baru'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ─── Left Column (Pelanggan, Layanan, Barang) ─── */}
            <div className="lg:col-span-2 space-y-4">

              {/* Pelanggan */}
              {!editingTransaksi && (
                <div className="card shadow-sm border border-gray-100 bg-white">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-xs font-black text-gray-800 tracking-widest uppercase">Pilih Pelanggan</p>
                    <button onClick={() => { loadPelanggan(); setShowPelangganModal(true); }}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95">
                      <UserCircleIcon className="h-4 w-4" /> Pilih Pelanggan
                    </button>
                  </div>
                  {selectedPelanggan ? (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="font-bold text-indigo-900 text-lg uppercase tracking-wide">{selectedPelanggan.nama_pelanggan}</p>
                          <p className="text-sm text-indigo-600 mt-1 font-medium">{selectedPelanggan.no_hp}</p>
                          {selectedPelanggan.kendaraan && selectedPelanggan.kendaraan.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-indigo-100/50">
                              <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-3">Pilih Kendaraan</p>
                              <div className="flex flex-wrap gap-2">
                                {selectedPelanggan.kendaraan.map(k => (
                                  <button key={k.id} onClick={() => setSelectedKendaraan(k)}
                                    className={`text-xs px-4 py-2 rounded-lg font-bold border transition-all ${selectedKendaraan?.id === k.id ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200 ring-2 ring-indigo-200 ring-offset-1' : 'bg-white text-indigo-700 border-indigo-200 hover:border-indigo-400'}`}>
                                    {k.nomor_polisi?.toUpperCase()} · {k.merk} {k.tipe}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        <button onClick={() => { setSelectedPelanggan(null); setSelectedKendaraan(null); }}
                          className="p-2 text-indigo-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all" title="Hapus Pemilihan">
                          <XMarkIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-[1.5px] border-dashed border-gray-200 bg-gray-50/50 rounded-xl py-12 flex flex-col items-center text-center cursor-pointer hover:bg-gray-50 hover:border-blue-300 transition-colors" onClick={() => { loadPelanggan(); setShowPelangganModal(true); }}>
                      <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center mb-3">
                        <UserCircleIcon className="h-6 w-6 text-gray-400" />
                      </div>
                      <p className="text-sm font-medium text-gray-500">Klik pilih untuk mencari data pelanggan</p>
                    </div>
                  )}
                </div>
              )}

              {editingTransaksi && (
                <div className="card shadow-sm border border-indigo-100 bg-indigo-50/50">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center border border-indigo-100">
                      <UserCircleIcon className="h-6 w-6 text-indigo-400" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-0.5">Pelanggan Transaksi</p>
                      <p className="font-bold text-indigo-900 text-lg uppercase tracking-wide leading-none">{editingTransaksi.namaPelanggan}</p>
                      <p className="text-xs font-medium text-indigo-600 mt-1.5">{editingTransaksi.merkKendaraan} {editingTransaksi.tipeKendaraan} · <span className="font-mono uppercase font-bold">{editingTransaksi.nomorPolisi}</span></p>
                    </div>
                  </div>
                </div>
              )}

              {/* Layanan */}
              <div className="card shadow-sm border border-gray-100 bg-white">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <p className="text-xs font-black text-gray-800 tracking-widest uppercase">Daftar Layanan</p>
                    <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full uppercase tracking-wider">{formLayanan.length} item</span>
                  </div>
                  <button onClick={() => setShowLayananModal(true)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95">
                    <PlusIcon className="h-4 w-4" /> Tambah Layanan
                  </button>
                </div>
                {formLayanan.length === 0 ? (
                  <div className="border-[1.5px] border-dashed border-gray-200 bg-gray-50/50 rounded-xl py-12 flex flex-col items-center">
                    <p className="text-sm font-medium text-gray-400">Belum ada layanan yang ditambahkan</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {formLayanan.map((l, idx) => (
                      <div key={idx} className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md transition-shadow group">
                        <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0 border border-indigo-100">
                            <svg className="w-5 h-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-bold text-gray-900 text-sm uppercase tracking-wide">{l.namaLayanan}</p>
                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${l.type === 'manual' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700'}`}>
                                {l.type === 'manual' ? '✏ Manual' : '⚙ Master'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md uppercase tracking-wider">{l.namaMekanik}</span>
                              {!!l.durasi && <span className="text-[10px] font-bold text-gray-500 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-md tracking-wider">⏱ {formatDurasi(l.durasi)}</span>}
                              {l.keterangan && <span className="text-[10px] text-gray-500 italic bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">{l.keterangan}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-black text-indigo-600 text-base">{formatCurrency(l.hargaLayanan)}</span>
                          <button onClick={() => setFormLayanan(prev => prev.filter((_, i) => i !== idx))}
                            className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100">
                            <TrashIcon className="h-5 w-5" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {formLayanan.length > 0 && (
                      <div className="pt-4 border-t border-dashed border-gray-200 space-y-2 px-2">
                        {estimasiPengerjaan > 0 && (
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Estimasi Pengerjaan</span>
                            <span className="font-bold text-gray-600 text-sm">⏱ {formatDurasi(estimasiPengerjaan)}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Subtotal Layanan</span>
                          <span className="font-black text-indigo-600 text-lg">{formatCurrency(subtotalLayanan)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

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
                            <p className="text-[11px] font-medium text-gray-500 mt-1">{formatCurrency(b.hargaSatuan)} / {b.satuan}</p>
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
                            <input type="number" min="1" max={b.stok} value={b.jumlah}
                              onChange={e => {
                                const newJml = parseInt(e.target.value) || 1;
                                if (newJml > b.stok) { showError(`Stok ${b.namaBarang} tidak mencukupi (${b.stok})`); return; }
                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newJml } : x));
                              }}
                              className="w-10 text-sm font-black text-center font-bold text-gray-900 bg-transparent border-none focus:ring-0 p-0" />
                            <button
                              onClick={() => {
                                const newVal = b.jumlah + 1;
                                if (newVal > b.stok) { showError(`Stok ${b.namaBarang} tidak mencukupi`); return; }
                                setFormBarang(prev => prev.map((x, i) => i === idx ? { ...x, jumlah: newVal } : x));
                              }}
                              className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded-md transition-colors"
                            >+</button>
                          </div>
                          <span className="font-black text-green-600 text-base w-28 text-right">{formatCurrency(b.hargaSatuan * b.jumlah)}</span>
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

            {/* ─── Right Column (Summary, Info Servis) ─── */}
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
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Status Servis</p>
                      <span className={`inline-block px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border shadow-sm bg-white ${statusServisColor[editingTransaksi?.statusServis || statusServis] || 'border-gray-200 text-gray-600'}`}>
                        {editingTransaksi?.statusServis || statusServis}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Status Bayar</p>
                      <span className={`inline-block px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border shadow-sm bg-white ${statusPembayaranColor[editingTransaksi?.statusPembayaran || statusPembayaran] || 'border-gray-200 text-gray-600'}`}>
                        {editingTransaksi?.statusPembayaran || statusPembayaran}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-sm pt-1">
                    <span className="text-gray-500 font-medium">Subtotal Layanan</span>
                    <span className="font-bold text-gray-900">{formatCurrency(subtotalLayanan)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Subtotal Barang</span>
                    <span className="font-bold text-gray-900">{formatCurrency(subtotalBarang)}</span>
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

                  {/* Promo — dropdown searchable, hanya promo yang bisa diklaim */}
                  <div className="pt-2 relative">
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">PROMO</label>
                    {claimedPromo ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-green-50 border border-green-200 rounded-xl">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-green-700 truncate">{claimedPromo.nama}{kodePromo ? ` · ${kodePromo}` : ''}</p>
                          <p className="text-[10px] font-bold text-green-600">− {formatCurrency(claimedPromo.discountAmount)}</p>
                        </div>
                        <button type="button" onClick={clearPromo} className="p-1 text-green-500 hover:text-red-500 shrink-0" title="Hapus promo">
                          <XMarkIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <input type="text" value={promoSearch}
                          onFocus={openPromoDropdown}
                          onChange={e => { setPromoSearch(e.target.value); setShowPromoDropdown(true); }}
                          className="w-full px-3 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-amber-100 transition-all" placeholder="Cari & pilih promo…" />
                        {showPromoDropdown && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setShowPromoDropdown(false)} />
                            <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-56 overflow-y-auto">
                              {isLoadingClaimable ? (
                                <p className="px-3 py-3 text-sm text-gray-500">Memuat promo…</p>
                              ) : (() => {
                                const q = promoSearch.toLowerCase();
                                const filtered = claimablePromos.filter(p =>
                                  (p.nama ?? '').toLowerCase().includes(q) || (p.kode ?? '').toLowerCase().includes(q));
                                return filtered.length === 0 ? (
                                  <p className="px-3 py-3 text-sm text-gray-500">Tidak ada promo yang bisa diklaim</p>
                                ) : filtered.map(p => (
                                  <button type="button" key={p.promoId} onClick={() => selectPromo(p)}
                                    className="w-full text-left px-3 py-2.5 hover:bg-amber-50 transition-colors border-b border-gray-50 last:border-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-gray-900 truncate">{p.nama}</p>
                                        <p className="text-[10px] text-gray-500">{p.kode ? `Kode: ${p.kode}` : 'Tanpa kode'}</p>
                                      </div>
                                      <span className="text-[11px] font-black text-green-600 shrink-0">− {formatCurrency(Number(p.discountAmount) || 0)}</span>
                                    </div>
                                  </button>
                                ));
                              })()}
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </div>

                  {/* Rincian dihitung realtime di sisi klien (mirror TransaksiService) */}
                  {calc.diskonAmount > 0 && (
                    <div className="flex justify-between text-sm items-center pt-2 text-red-500">
                      <span className="font-medium">Diskon {diskonPersen > 0 ? `(${diskonPersen}%)` : ''}</span>
                      <span className="font-bold">− {formatCurrency(calc.diskonAmount)}</span>
                    </div>
                  )}
                  {calc.nominalPromo > 0 && (
                    <div className="flex justify-between text-sm items-center text-green-600">
                      <span className="font-medium">Promo{claimedPromo?.nama ? ` (${claimedPromo.nama})` : ''}</span>
                      <span className="font-bold">− {formatCurrency(calc.nominalPromo)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm items-center pt-2">
                    <span className="text-gray-500 font-medium">Pajak ({calc.pajakPersen}%)</span>
                    <span className="font-bold text-gray-900">{formatCurrency(calc.nilaiPajak)}</span>
                  </div>
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-gray-500 font-medium">Fee Platform</span>
                    <span className="font-bold text-gray-900">{formatCurrency(calc.feePlatform)}</span>
                  </div>
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-gray-500 font-medium">Total Biaya</span>
                    <span className="font-bold text-gray-900">{formatCurrency(calc.totalBiaya)}</span>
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
                      <span className="font-black text-2xl text-blue-600">{formatCurrency(calc.finalTotalBiaya)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Info Servis */}
              <div className="card shadow-sm border border-gray-100 bg-white">
                <div className="flex items-center gap-3 mb-5 border-b border-gray-50 pb-4">
                  <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center border border-emerald-100">
                    <svg className="h-4 w-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-gray-900 tracking-wide text-sm uppercase">Info & Catatan Servis</h3>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-bold-400 uppercase tracking-widest mb-1.5">KM Servis</label>
                    <input type="number" className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-emerald-100 transition-all placeholder:text-gray-400 font-medium" placeholder="KM Servis saat ini..." value={kmServis} onChange={e => setKmServis(e.target.value)} />
                    {kmServisWarning && (
                      <p className="mt-1.5 text-[11px] font-bold text-amber-600">
                        ⚠️ KM servis lebih kecil dari KM terakhir kendaraan ini
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-bold-400 uppercase tracking-widest mb-1.5">Keluhan</label>
                    <AutoGrowTextarea className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-emerald-100 transition-all placeholder:text-gray-400 font-medium" rows={2} placeholder="Keluhan yang dirasakan pelanggan..." value={keluhan} onChange={e => setKeluhan(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-bold-400 uppercase tracking-widest mb-1.5">Keterangan</label>
                    <AutoGrowTextarea className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-emerald-100 transition-all placeholder:text-gray-400 font-medium" rows={2} placeholder="Tambahkan keterangan servis jika ada..." value={keterangan} onChange={e => setKeterangan(e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Submit — buka preview (tanpa call API); penyimpanan saat konfirmasi */}
              <button onClick={handleSubmit}
                className="w-full py-4 rounded-xl font-bold text-white shadow-xl shadow-blue-600/20 bg-blue-600 hover:bg-blue-700 hover:shadow-blue-600/30 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                <><svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>{editingTransaksi ? 'Simpan Perubahan' : 'Lanjut ke Pembayaran'}</>
              </button>
            </div>
          </div>
        </div>
        {/* Pelanggan Modal */}
        {showPelangganModal && (
          <Modal
            open
            onClose={() => setShowPelangganModal(false)}
            overlayClassName="animate-fade-in"
            ariaLabel="Pilih Pelanggan"
            contentClassName="max-w-lg p-0 rounded-2xl shadow-2xl overflow-hidden"
          >

              {/* Header */}
              <div className="relative p-6 bg-gradient-to-br from-indigo-600 to-blue-500 text-white overflow-hidden">
                <div className="absolute -top-6 -right-6 w-24 h-24 bg-white/10 rounded-full" />
                <div className="absolute -bottom-8 -left-4 w-20 h-20 bg-white/5 rounded-full" />
                <div className="relative flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <UserCircleIcon className="h-5 w-5 text-indigo-200" />
                      <p className="text-[10px] font-bold text-indigo-200 uppercase tracking-[0.2em]">Database Pelanggan</p>
                    </div>
                    <h2 className="text-xl font-black tracking-tight">Cari Pelanggan</h2>
                  </div>
                  <button onClick={() => setShowPelangganModal(false)}
                    className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-all">
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="relative mt-4">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Masukkan nama, nomor HP, atau email..."
                    className="w-full pl-10 pr-4 py-3 bg-white text-gray-800 border-none rounded-xl text-sm font-medium shadow-lg placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-white/50"
                    value={pelangganSearch}
                    onChange={e => setPelangganSearch(e.target.value)}
                    autoFocus
                  />
                </div>
              </div>

              {/* Result count */}
              {!pelangganLoading && filteredPelanggan.length > 0 && (
                <div className="px-4 pt-3 pb-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    {filteredPelanggan.length} pelanggan ditemukan
                  </p>
                </div>
              )}

              {/* List */}
              <div className="max-h-[380px] overflow-y-auto px-3 pb-4 pt-1">
                {pelangganLoading ? (
                  <div className="flex flex-col items-center justify-center py-14">
                    <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin mb-3" />
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Mencari data...</p>
                  </div>
                ) : filteredPelanggan.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-14">
                    <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-3">
                      <UserCircleIcon className="h-8 w-8 text-gray-300" />
                    </div>
                    <p className="text-gray-500 font-bold text-sm">Tidak Ada Hasil</p>
                    <p className="text-gray-400 text-xs mt-1">Coba kata kunci yang berbeda</p>
                  </div>
                ) : (
                  <div className="space-y-2 mt-1">
                    {filteredPelanggan.map(p => (
                      <div
                        key={p.id}
                        onClick={() => { setSelectedPelanggan(p); setSelectedKendaraan(null); setShowPelangganModal(false); }}
                        className="group relative p-4 bg-white border border-gray-100 rounded-xl hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-50 cursor-pointer transition-all duration-200"
                      >
                        <div className="flex items-center gap-3">
                          {/* Avatar */}
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-100 to-blue-100 flex items-center justify-center shrink-0 group-hover:from-indigo-200 group-hover:to-blue-200 transition-colors">
                            <span className="text-sm font-black text-indigo-600">
                              {p.nama_pelanggan?.charAt(0).toUpperCase()}
                            </span>
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-gray-900 group-hover:text-indigo-700 transition-colors text-sm leading-tight truncate uppercase">
                              {p.nama_pelanggan}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                              {p.no_hp && (
                                <span className="flex items-center gap-1 text-[10px] text-gray-500 font-semibold">
                                  <PhoneIcon className="h-3 w-3 text-indigo-400" />
                                  {p.no_hp}
                                </span>
                              )}
                              {p.email && (
                                <span className="flex items-center gap-1 text-[10px] text-gray-400 font-medium truncate max-w-[150px]">
                                  <EnvelopeIcon className="h-3 w-3 text-gray-300 shrink-0" />
                                  {p.email}
                                </span>
                              )}
                            </div>
                            {p.alamat && (
                              <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-gray-50">
                                <MapPinIcon className="h-3 w-3 text-gray-300 shrink-0" />
                                <span className="text-[10px] text-gray-400 line-clamp-1">{p.alamat}</span>
                              </div>
                            )}
                          </div>

                          {/* Chevron indicator */}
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


        {/* Layanan Modal */}
        {showLayananModal && (
          <Modal
            open
            onClose={() => setShowLayananModal(false)}
            ariaLabel="Tambah Layanan"
            contentClassName="max-w-2xl max-h-[90vh] flex flex-col p-0 rounded-2xl overflow-hidden shadow-2xl"
          >
              <div className="sticky top-0 bg-white z-10 p-5 border-b border-gray-100">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-bold text-gray-900">Tambah Layanan</h2>
                  <button onClick={() => setShowLayananModal(false)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"><XMarkIcon className="h-4 w-4" /></button>
                </div>
                {/* Tab Toggle */}
                <div className="flex gap-2 p-1 bg-gray-100 rounded-xl mb-3">
                  <button
                    onClick={() => setLayananModalType('master')}
                    className={`flex-1 py-2 text-xs font-black rounded-lg uppercase tracking-widest transition-all ${layananModalType === 'master' ? 'bg-white shadow text-indigo-700' : 'text-gray-500 hover:text-gray-700'}`}
                  >⚙ Master Layanan</button>
                  <button
                    onClick={() => setLayananModalType('manual')}
                    className={`flex-1 py-2 text-xs font-black rounded-lg uppercase tracking-widest transition-all ${layananModalType === 'manual' ? 'bg-white shadow text-amber-600' : 'text-gray-500 hover:text-gray-700'}`}
                  >✏ Input Manual</button>
                </div>
                {layananModalType === 'master' && (
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input type="text" placeholder="Cari layanan..." className="input-field pl-10 text-sm bg-gray-50 border-gray-200 focus:bg-white"
                      value={layananSearch} onChange={e => setLayananSearch(e.target.value)} />
                  </div>
                )}
              </div>

              <div className="p-4 flex-1 overflow-y-auto">
                {layananModalType === 'manual' ? (
                  /* ── Form Manual ── */
                  <div className="space-y-4">
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                      <p className="text-xs font-bold text-amber-700 mb-3 uppercase tracking-widest">Definisikan layanan secara bebas</p>
                      <div className="space-y-3">
                        <div>
                          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Nama Layanan *</label>
                          <input type="text" placeholder="Contoh: Tune Up Karburator" className="input-field text-sm bg-white border-gray-200"
                            value={manualNama} onChange={e => setManualNama(e.target.value)} />
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Harga (Rp) *</label>
                          <input type="number" min={0} placeholder="0" className="input-field text-sm bg-white border-gray-200"
                            value={manualHarga || ''} onChange={e => setManualHarga(parseInt(e.target.value) || 0)} />
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Durasi (menit)</label>
                          <input type="number" min={0} placeholder="0" className="input-field text-sm bg-white border-gray-200"
                            value={manualDurasi || ''} onChange={e => setManualDurasi(parseInt(e.target.value) || 0)} />
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Mekanik *</label>
                          <select className="input-field text-sm bg-white border-gray-200"
                            value={manualMekanikId || ''} onChange={e => setManualMekanikId(parseInt(e.target.value) || 0)}>
                            <option value="">Pilih Mekanik</option>
                            {mekanikMaster.map(m => <option key={m.id} value={m.id}>{m.nama}{m.spesialisasi ? ` (${m.spesialisasi})` : ''}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1 block">Keterangan (opsional)</label>
                          <input type="text" placeholder="Catatan tambahan..." className="input-field text-sm bg-white border-gray-200"
                            value={manualKeterangan} onChange={e => setManualKeterangan(e.target.value)} />
                        </div>
                        <button
                          onClick={() => {
                            if (!manualNama.trim()) { showError('Nama layanan wajib diisi'); return; }
                            if (manualHarga <= 0) { showError('Harga harus lebih dari 0'); return; }
                            if (!manualMekanikId) { showError('Pilih mekanik terlebih dahulu'); return; }
                            const mek = mekanikMaster.find(m => m.id === manualMekanikId);
                            setFormLayanan(prev => [...prev, {
                              type: 'manual', layananId: 0,
                              namaLayanan: manualNama.trim(), durasi: manualDurasi, hargaLayanan: manualHarga,
                              mekanikId: manualMekanikId, namaMekanik: mek?.nama ?? '',
                              keterangan: manualKeterangan,
                            }]);
                            setManualNama(''); setManualHarga(0); setManualDurasi(0); setManualMekanikId(0); setManualKeterangan('');
                            setShowLayananModal(false);
                          }}
                          className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold rounded-xl transition-all active:scale-95"
                        >+ Tambah Layanan Manual</button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* ── Master List ── */
                  <div className="space-y-2">
                    {layananLoading ? (
                      <div className="flex flex-col items-center justify-center py-10">
                        <div className="w-8 h-8 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin mb-2" />
                        <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Mencari layanan...</p>
                      </div>
                    ) : filteredLayanan.length === 0 ? (
                      <p className="text-center py-8 text-gray-400 text-sm">Tidak ada layanan ditemukan</p>
                    ) : (
                      filteredLayanan.map(l => {
                        const alreadyAdded = formLayanan.some(fl => fl.type === 'master' && fl.layananId === l.id);
                        return (
                          <div key={l.id} className={`p-4 border rounded-xl transition-all ${alreadyAdded ? 'border-green-200 bg-green-50' : 'border-gray-100 hover:border-indigo-100 hover:bg-indigo-50/30'}`}>
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <p className="font-bold text-gray-900 text-sm">{l.namaLayanan}</p>
                                <p className="text-sm font-bold text-indigo-600 mt-0.5">{formatCurrency(l.hargaLayanan)}</p>
                                {!!l.durasi && <p className="text-[11px] font-medium text-gray-400 mt-0.5">⏱ {formatDurasi(l.durasi)}</p>}
                              </div>
                              {alreadyAdded && <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full uppercase">✓ Ditambahkan</span>}
                            </div>
                            {!alreadyAdded && (
                              <div className="mt-3 space-y-2">
                                <select id={`mek-${l.id}`} className="input-field text-sm bg-gray-50 border-gray-200 focus:bg-white" defaultValue="">
                                  <option value="">Pilih Mekanik</option>
                                  {mekanikMaster.map(m => <option key={m.id} value={m.id}>{m.nama}{m.spesialisasi ? ` (${m.spesialisasi})` : ''}</option>)}
                                </select>
                                <div className="flex gap-2">
                                  <input type="text" placeholder="Keterangan (opsional)" className="input-field text-sm flex-1 bg-gray-50 border-gray-200 focus:bg-white" id={`ket-${l.id}`} />
                                  <button onClick={() => {
                                    const mekEl = document.getElementById(`mek-${l.id}`) as HTMLSelectElement;
                                    const ketEl = document.getElementById(`ket-${l.id}`) as HTMLInputElement;
                                    const mekId = parseInt(mekEl?.value);
                                    if (!mekId) { showError('Pilih mekanik terlebih dahulu'); return; }
                                    const mek = mekanikMaster.find(m => m.id === mekId);
                                    setFormLayanan(prev => [...prev, { type: 'master', layananId: l.id, namaLayanan: l.namaLayanan, durasi: l.durasi || 0, hargaLayanan: l.hargaLayanan, mekanikId: mekId, namaMekanik: mek?.nama ?? '', keterangan: ketEl?.value ?? '' }]);
                                  }} className="btn-primary text-sm px-4">Tambah</button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
          </Modal>
        )}

        {/* Barang Modal */}
        {showBarangModal && (
          <Modal
            open
            onClose={() => setShowBarangModal(false)}
            overlayClassName="animate-fade-in"
            ariaLabel="Katalog Barang"
            contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl overflow-hidden"
          >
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

              <div className="p-4 bg-gray-50/50 min-h-[300px] max-h-[500px] overflow-y-auto">
                {barangLoading ? (
                  <div className="flex flex-col items-center justify-center py-20">
                    <div className="w-10 h-10 border-4 border-emerald-100 border-t-emerald-500 rounded-full animate-spin mb-3" />
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Mencari barang...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded font-bold uppercase">KODE : {b.kodeBarang}</span>
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded font-bold uppercase">📦 STOK: {b.stok} {b.satuanNama}</span>
                              <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-1 rounded font-bold">💰 BELI: {formatCurrency(b.hargaJual)}</span>
                            </div>
                          </div>
                          <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between gap-2">
                            <div className="flex items-center bg-gray-100 p-1 rounded-lg border border-gray-200">
                              <input type="number" min="1" max={b.stok} defaultValue="1" id={`jml-${b.id}`} className="w-12 bg-transparent text-center font-bold text-gray-900 focus:outline-none text-[10px]" />
                            </div>
                            <button onClick={() => {
                              const val = (document.getElementById(`jml-${b.id}`) as HTMLInputElement)?.value;
                              const count = parseInt(val) || 1;
                              if (count > b.stok) { showError(`Stok ${b.namaBarang} tidak mencukupi (Max: ${b.stok})`); return; }
                              if (existing) {
                                if (existing.jumlah + count > b.stok) { showError(`Total qty ${b.namaBarang} melebihi stok`); return; }
                                setFormBarang(prev => prev.map(x => x.barangId === b.id ? { ...x, jumlah: x.jumlah + count } : x));
                              } else {
                                setFormBarang(prev => [...prev, { barangId: b.id, namaBarang: b.namaBarang, kodeBarang: b.kodeBarang, hargaSatuan: b.hargaJual, stok: b.stok, satuan: b.satuanNama, jumlah: count }]);
                              }
                            }} className={`text-[10px] px-3 py-2 font-bold rounded-xl transition-all shadow-sm active:scale-95 ${existing ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                              {existing ? 'BELI LAGI' : 'PILIH BARANG'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
        </Modal>
        )}

      </Layout>
    </ProtectedRoute >
  );
}
