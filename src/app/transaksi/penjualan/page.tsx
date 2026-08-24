'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { penjualanApi, pelangganApi, barangApi, promoApi, masterDataApi, cabangApi, perusahaanApi, akunKasApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import type { PromoValid } from '@/types/promo';
import type { AkunKas } from '@/types/kas';
import { PrintData } from '@/lib/thermal-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';
import { buildTagihanMessage } from '@/lib/whatsapp';
import WhatsAppModal from '@/components/WhatsAppModal';
import {
  PlusIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  PencilIcon,
  EyeIcon,
  CheckCircleIcon,
  XMarkIcon,
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  PrinterIcon,
  WhatsAppIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import { AutoGrowTextarea } from '@/components/ui/AutoGrowTextarea';
import Modal from '@/components/ui/Modal';
import AppSelect from '@/components/ui/AppSelect';
import { formatNumber } from '@/lib/format';


interface Penjualan {
  id: number;
  noFaktur: string;
  pelangganId: number;
  pelangganNama: string;
  pelangganHp: string;
  pelangganEmail: string;
  pelangganAlamat: string;
  tanggalBayar: string;
  subtotalPenjualan?: number;
  totalPenjualan: number;
  pembulatan: number | null;
  finalTotal: number | null;
  feePlatform: number;
  pajakPersen: number;
  nilaiPajak: number;
  diskonPersen: number;
  diskon: number;
  promoId?: number | null;
  promoKode?: string | null;
  promoNama?: string | null;
  nominalPromo?: number;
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
  email: string;
  alamat: string;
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
  kodeBarang: string;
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
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [detailPenjualan, setDetailPenjualan] = useState<Penjualan | null>(null);

  // Promo klaim (dropdown searchable) — sumber dari /promo/evaluasi
  const [claimablePromos, setClaimablePromos] = useState<PromoValid[]>([]);
  const [isLoadingClaimable, setIsLoadingClaimable] = useState(false);
  const [promoSearch, setPromoSearch] = useState('');
  const [showPromoDropdown, setShowPromoDropdown] = useState(false);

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


  // Form master data
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [barangMaster, setBarangMaster] = useState<BarangData[]>([]);

  // Form state
  const [selectedPelanggan, setSelectedPelanggan] = useState<Pelanggan | null>(null);
  const [formBarang, setFormBarang] = useState<FormBarang[]>([]);
  const [diskon, setDiskon] = useState(0);
  const [diskonPersen, setDiskonPersen] = useState(0);
  const [kodePromo, setKodePromo] = useState('');
  const [claimedPromo, setClaimedPromo] = useState<{ nama: string; discountAmount: number } | null>(null);
  const [metodeBayar, setMetodeBayar] = useState('cash');
  const [akunKasId, setAkunKasId] = useState<number | null>(null);
  const [akunBankList, setAkunBankList] = useState<AkunKas[]>([]);
  const [nominalDiterima, setNominalDiterima] = useState(0);
  const [statusPembayaran, setStatusPembayaran] = useState('draft');
  const [keterangan, setKeterangan] = useState('');
  // Konfigurasi tarif (pajak% & fee platform) dari master_data — untuk kalkulasi total realtime.
  const [tarif, setTarif] = useState({ pajakPersen: 0, feePlatform: 0 });

  // Review modal (preview sebelum simpan)
  const [reviewPenjualan, setReviewPenjualan] = useState<Penjualan | null>(null);
  const [reviewStatusPembayaran, setReviewStatusPembayaran] = useState('draft');
  const [isReviewFromUpdate, setIsReviewFromUpdate] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Modal state
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  const [pelangganLoading, setPelangganLoading] = useState(false);
  const [barangLoading, setBarangLoading] = useState(false);

  // Printer thermal (hook bersama — konfigurasi global dari menu Pengaturan Printer)
  const printer = useThermalPrinter();

  const subtotalBarang = formBarang.reduce((acc, b) => acc + (b.hargaJual * b.jumlah), 0);

  // ─── Kalkulasi total realtime (mirror PenjualanService.calculateAndApplyFinancials) ───
  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const calc = useMemo(() => {
    const sub = subtotalBarang;
    const diskonAmount = diskonPersen > 0 ? round2((sub * diskonPersen) / 100) : (diskon || 0);
    const nominalPromo = claimedPromo?.discountAmount ?? 0;
    const base = sub - diskonAmount - nominalPromo;
    const nilaiPajak = round2((base * tarif.pajakPersen) / 100);
    const feePlatform = tarif.feePlatform || 0;
    const totalBiaya = base + nilaiPajak + feePlatform;
    const finalTotalBiaya = Math.ceil(totalBiaya / 100) * 100;
    const pembulatan = finalTotalBiaya - totalBiaya;
    return {
      sub, diskonAmount, nominalPromo, base,
      pajakPersen: tarif.pajakPersen, nilaiPajak, feePlatform,
      totalBiaya, finalTotalBiaya, pembulatan,
    };
  }, [subtotalBarang, diskon, diskonPersen, claimedPromo, tarif]);

  // ─── Load List ─────────────────────────────────────────────────────────────

  const loadPenjualan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await penjualanApi.getAll({
        page,
        perPage: 10,
        search: searchTerm,
        status: statusFilter,
        startDate: startDate,
        endDate: endDate
      });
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
      showError(err.message || 'Gagal memuat data penjualan');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, statusFilter, startDate, endDate]);

  useEffect(() => { loadPenjualan(1); }, [loadPenjualan]);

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
      .catch(() => { /* fallback ke 0 */ });
  }, []);

  // Daftar rekening (akun kas tipe BANK) untuk pilihan tujuan transfer/QRIS.
  useEffect(() => {
    akunKasApi.getAktif()
      .then(res => {
        const list = ((res as any)?.data ?? []) as AkunKas[];
        setAkunBankList(list.filter(a => a.tipe === 'BANK'));
      })
      .catch(() => { /* fallback: dropdown rekening kosong */ });
  }, []);

  // ─── Promo klaim (evaluasi keranjang) ────────────────────────────────────────
  // Ambil daftar promo yang valid utk keranjang saat ini + estimasi nominal diskon.
  const loadClaimablePromos = async () => {
    const items = formBarang.map(b => ({ targetType: 'PRODUCT', refId: b.barangId, qty: b.jumlah, harga: b.hargaJual }));
    if (items.length === 0) {
      setClaimablePromos([]);
      if (claimedPromo) {
        clearPromo();
        showError('Promo dihapus karena keranjang kosong');
      }
      return;
    }
    const pelangganId = editingPenjualan?.pelangganId ?? selectedPelanggan?.id ?? null;
    setIsLoadingClaimable(true);
    try {
      const res = await promoApi.evaluasi({ pelangganId, items });
      const list = ((res as any)?.data ?? []) as PromoValid[];
      setClaimablePromos(list);
      // Re-sinkronkan nominal promo yang sedang aktif dengan hasil evaluasi
      // keranjang terbaru — supaya nominal tidak "nyangkut" di nilai lama
      // saat qty barang berubah.
      if (claimedPromo) {
        const match = list.find(p => (kodePromo ? p.kode === kodePromo : p.nama === claimedPromo.nama));
        if (match) {
          setClaimedPromo({ nama: match.nama, discountAmount: Number(match.discountAmount) || 0 });
        } else {
          clearPromo();
          showError('Promo tidak lagi berlaku untuk keranjang saat ini dan telah dihapus');
        }
      }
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

  // Recalculation promo saat qty/item keranjang berubah — evaluasi ulang ke
  // backend supaya nominal promo tidak "nyangkut" di nilai lama.
  // claimedPromo/kodePromo sengaja tidak masuk deps agar tidak infinite loop
  // (effect ini sendiri yang men-set claimedPromo lewat loadClaimablePromos).
  useEffect(() => {
    if (!claimedPromo) return;
    const t = setTimeout(() => { loadClaimablePromos(); }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formBarang]);

  // ─── Load Master Data ──────────────────────────────────────────────────────

  const loadBarang = async (search = '') => {
    try {
      setBarangLoading(true);
      const res = await barangApi.getAll({ search, perPage: 20, status: 'AKTIF' });
      if ((res as any)?.status) setBarangMaster((res as any).data?.data ?? []);
    } catch (err) { console.error('Failed to load barang', err); }
    finally { setBarangLoading(false); }
  };

  const loadMasterData = async () => {
    await loadBarang('');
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

  useEffect(() => {
    const t = setTimeout(() => loadBarang(barangSearch), 500);
    return () => clearTimeout(t);
  }, [barangSearch]);

  // ─── Form helpers ──────────────────────────────────────────────────────────

  const resetForm = () => {
    setSelectedPelanggan(null);
    setFormBarang([]);
    setDiskon(0); setDiskonPersen(0); setKodePromo(''); setClaimedPromo(null); setMetodeBayar('cash'); setAkunKasId(null); setNominalDiterima(0);
    setClaimablePromos([]); setPromoSearch(''); setShowPromoDropdown(false);
    setStatusPembayaran('draft');
    setKeterangan('');
    setEditingPenjualan(null);
  };

  // Tambah satu barang ke keranjang dengan validasi stok. Return true jika berhasil.
  const addBarangToCart = (b: BarangData, count = 1): boolean => {
    const qty = count < 1 ? 1 : count;
    const existing = formBarang.find(fb => fb.barangId === b.id);
    if (qty > b.stok) { showError(`Stok ${b.namaBarang} tidak mencukupi (Max: ${b.stok})`); return false; }
    if (existing) {
      if (existing.jumlah + qty > b.stok) { showError(`Total qty ${b.namaBarang} melebihi stok`); return false; }
      setFormBarang(prev => prev.map(x => x.barangId === b.id ? { ...x, jumlah: x.jumlah + qty } : x));
    } else {
      setFormBarang(prev => [...prev, { barangId: b.id, kodeBarang: b.kodeBarang, namaBarang: b.namaBarang, hargaJual: b.hargaJual, stok: b.stok, satuan: b.satuanNama, jumlah: qty }]);
    }
    return true;
  };

  // Scanner keyboard-wedge: ketik cepat lalu Enter. Enter → lookup barcode persis,
  // jika ketemu langsung masuk keranjang; jika tidak, biarkan sebagai pencarian teks.
  const handleBarangScan = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = barangSearch.trim();
    if (!code) return;
    try {
      const res = await barangApi.getByBarcode(code);
      const found = (res as any)?.data as BarangData | undefined;
      if ((res as any)?.status && found) {
        if (addBarangToCart(found, 1)) {
          showSuccess(`${found.namaBarang} ditambahkan`);
          setBarangSearch('');
        }
      }
    } catch {
      // Barcode tidak ditemukan → tetap sebagai pencarian teks biasa (list ter-update via debounce).
    }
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
    if (item.promoNama) {
      setKodePromo(item.promoKode ?? '');
      setClaimedPromo({ nama: item.promoNama, discountAmount: item.nominalPromo ?? 0 });
    }
    setMetodeBayar(item.metodeBayar);
    setAkunKasId(null);
    setNominalDiterima(item.nominalDiterima);
    setStatusPembayaran(item.statusPembayaran);
    setKeterangan(item.keterangan || '');
    setFormBarang(item.details.map(b => ({
      barangId: b.barangId, kodeBarang: b.kodeBarang, namaBarang: b.namaBarangSnapshot, hargaJual: b.hargaBarangSnapshot,
      satuan: 'pcs', stok: 999, jumlah: b.jumlah,
    })));
    setView('form');
  };

  // ─── Klaim Promo (kode voucher) ──────────────────────────────────────────────
  // Backend resolve kode → promo & apply berdasarkan record tersimpan (sumber kebenaran).
  const claimPromo = async (penjualanId: number, silent = false) => {
    const kode = kodePromo.trim();
    if (!kode) return;
    try {
      const res = await promoApi.applyPenjualanByKode(penjualanId, kode);
      const data = (res as any)?.data;
      if (data) setClaimedPromo({ nama: data.nama, discountAmount: Number(data.discountAmount) || 0 });
      if (!silent) showSuccess('Promo berhasil diklaim');
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('sudah diterapkan')) {
        return;
      }
      showError(msg || 'Gagal menerapkan promo');
      throw err;
    }
  };

  // ─── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!editingPenjualan && !selectedPelanggan) {
      showError('Pilih pelanggan terlebih dahulu'); return;
    }
    if (formBarang.length === 0) {
      showError('Tambahkan minimal satu barang'); return;
    }

    // Bangun PREVIEW dari data klien + calc — TANPA call API. Penyimpanan dilakukan
    // saat user menekan "Simpan & Selesai" di modal review (handleConfirmStatus).
    const previewDetails: PenjualanDetail[] = formBarang.map((b, i) => ({
      id: -(i + 1),
      barangId: b.barangId,
      kodeBarang: b.kodeBarang,
      namaBarangSnapshot: b.namaBarang,
      jumlah: b.jumlah,
      totalHarga: b.hargaJual * b.jumlah,
      hargaBarangSnapshot: b.hargaJual,
    }));

    const financials = {
      subtotalPenjualan: calc.sub,
      diskon, diskonPersen,
      nominalPromo: calc.nominalPromo,
      promoNama: claimedPromo?.nama ?? null,
      promoKode: kodePromo || null,
      nilaiPajak: calc.nilaiPajak,
      pajakPersen: calc.pajakPersen,
      feePlatform: calc.feePlatform,
      totalPenjualan: calc.totalBiaya,
      finalTotal: calc.finalTotalBiaya,
      pembulatan: calc.pembulatan,
      keterangan,
      details: previewDetails,
    };

    let preview: Penjualan;
    if (editingPenjualan) {
      preview = { ...editingPenjualan, ...financials } as Penjualan;
      setIsReviewFromUpdate(true);
      setReviewStatusPembayaran(editingPenjualan.statusPembayaran || 'draft');
    } else {
      preview = {
        id: 0,
        noFaktur: '(PREVIEW)',
        pelangganId: selectedPelanggan!.id,
        pelangganNama: selectedPelanggan!.nama_pelanggan,
        pelangganHp: selectedPelanggan!.no_hp,
        pelangganEmail: selectedPelanggan!.email,
        pelangganAlamat: selectedPelanggan!.alamat,
        tanggalBayar: '',
        metodeBayar, nominalDiterima, kembalian: 0,
        statusPembayaran: 'draft',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...financials,
      } as Penjualan;
      setIsReviewFromUpdate(false);
      setReviewStatusPembayaran('draft');
    }
    setReviewPenjualan(preview);
  };

  const handleConfirmStatus = async () => {
    if (!reviewPenjualan) return;
    if (reviewStatusPembayaran === 'lunas') {
      if (nominalDiterima <= 0) {
        showError('Nominal diterima wajib diisi jika status Lunas');
        return;
      }
      if (!metodeBayar) {
        showError('Metode bayar wajib dipilih jika status Lunas');
        return;
      }
      if ((metodeBayar === 'transfer' || metodeBayar === 'qris') && !akunKasId) {
        showError('Pilih rekening tujuan untuk metode transfer/QRIS');
        return;
      }
    }
    setIsUpdatingStatus(true);
    try {
      const payload = {
        pelangganId: reviewPenjualan.pelangganId,
        details: reviewPenjualan.details.map(b => ({ barangId: b.barangId, jumlah: b.jumlah })),
        diskon: reviewPenjualan.diskon,
        diskonPersen: reviewPenjualan.diskonPersen ?? 0,
        metodeBayar,
        akunKasId: metodeBayar === 'cash' ? undefined : (akunKasId ?? undefined),
        keterangan: reviewPenjualan.keterangan,
      };
      const currentKode = kodePromo.trim();
      const hasPromo = currentKode.length > 0;
      const wantLunas = reviewStatusPembayaran === 'lunas';
      // Promo harus diterapkan ke record draft dulu (backend tolak apply jika sudah lunas)
      const deferLunas = wantLunas && hasPromo;

      if (isReviewFromUpdate && editingPenjualan) {
        const oldKode = editingPenjualan.promoKode ?? '';
        const hadPromo = !!editingPenjualan.promoId;
        const promoChanged = currentKode !== oldKode;
        const isLunas = editingPenjualan.statusPembayaran === 'lunas';

        if (isLunas) {
          await penjualanApi.update({
            id: editingPenjualan.id,
            ...payload,
            nominalDiterima,
            statusPembayaran: reviewStatusPembayaran,
          });
        } else {
          if (hadPromo && promoChanged) {
            await promoApi.removeFromPenjualan(editingPenjualan.id);
          }
          await penjualanApi.update({
            id: editingPenjualan.id,
            ...payload,
            nominalDiterima: wantLunas && !deferLunas ? nominalDiterima : 0,
            statusPembayaran: deferLunas ? editingPenjualan.statusPembayaran : reviewStatusPembayaran,
          });
          if (hasPromo && promoChanged) {
            await claimPromo(editingPenjualan.id, true);
          }
          if (deferLunas) {
            await penjualanApi.update({
              id: editingPenjualan.id,
              ...payload,
              nominalDiterima,
              statusPembayaran: 'lunas',
            });
          }
        }
      } else {
        const res = await penjualanApi.create({
          ...payload,
          nominalDiterima: wantLunas && !deferLunas ? nominalDiterima : 0,
          statusPembayaran: wantLunas && !deferLunas ? 'lunas' : 'draft',
        });
        const created = (res as any)?.data as Penjualan;
        if (hasPromo && created?.id) {
          await claimPromo(created.id, true);
        }
        if (deferLunas && created?.id) {
          await penjualanApi.update({
            id: created.id,
            ...payload,
            nominalDiterima,
            statusPembayaran: 'lunas',
          });
        }
      }

      showSuccess(`Penjualan berhasil ${isReviewFromUpdate ? 'diperbarui' : 'dibuat'}`);
      setReviewPenjualan(null);
      resetForm();
      setView('list');
      await loadPenjualan(1);
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan penjualan');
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
        showSuccess('Penjualan berhasil dihapus');
        setDeleteConfirmId(null);
        await loadPenjualan(pagination.currentPage);
      } else {
        showError(res.message || 'Gagal menghapus penjualan');
        setDeleteConfirmId(null);
      }
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus penjualan');
      setDeleteConfirmId(null);
    } finally { setIsDeleting(false); }
  };

  // ─── Build PrintData from a Penjualan record ─────────────────────────────
  const buildPrintData = (target: Penjualan): PrintData => ({
    kode_transaksi: target.noFaktur,
    tanggal_transaksi: target.tanggalBayar,
    merchant: merchantHeader,
    pelanggan: { nama: target.pelangganNama, no_hp: target.pelangganHp || undefined },
    items: target.details.map((b: any) => ({
      nama_barang: b.namaBarangSnapshot || b.namaBarang,
      jumlah: b.jumlah,
      harga_satuan: b.hargaBarangSnapshot || b.hargaJual,
      subtotal: b.totalHarga || b.hargaJual * b.jumlah,
    })),
    total_harga: target.finalTotal || target.totalPenjualan,
    status_transaksi: target.statusPembayaran,
    subtotal_barang: target.totalPenjualan,
    diskon: target.diskon,
    diskon_persen: target.diskonPersen,
    nilai_pajak: target.nilaiPajak,
    selisih_pembulatan: target.pembulatan || 0,
    metode_bayar: target.metodeBayar,
    nominal_diterima: target.nominalDiterima,
    kembalian: target.kembalian,
  });

  // Cetak ke printer default global; bila belum ada → arahkan ke menu Pengaturan Printer.
  const executePrint = (target: Penjualan) => {
    if (!printer.defaultPrinter) { showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.'); return; }
    printer.printReceipt(buildPrintData(target));
  };

  // Kirim detail tagihan via WhatsApp.
  const [waTarget, setWaTarget] = useState<Penjualan | null>(null);
  const handleWhatsApp = (target: Penjualan) => setWaTarget(target);

  const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  const formatDate = (s: string) => s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

  const statusPembayaranColor: Record<string, string> = {
    lunas: 'bg-green-100 text-green-700',
    belum_lunas: 'bg-red-100 text-red-700',
    batal: 'bg-red-100 text-red-700',
  };

  const reviewStatusOptions = useMemo(
    () => [
      { value: 'draft', label: '⏳ Draft' },
      { value: 'lunas', label: '✅ Lunas' },
    ],
    [],
  );

  const metodeBayarOptions = useMemo(
    () => [
      { value: 'cash', label: '💵 Cash' },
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

  // ─── Review Modal (dirender di list & form view) ───────────────────────────
  const reviewModal = reviewPenjualan && (
    <Modal
      open
      onClose={() => setReviewPenjualan(null)}
      overlayClassName="animate-in fade-in duration-200"
      ariaLabel="Review Penjualan"
      scrollableBody
      contentClassName="max-w-2xl max-h-[90vh] p-0 rounded-[2rem] shadow-2xl"
    >
        <div className="p-6 bg-gradient-to-br from-indigo-600 to-blue-500 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black tracking-tight mb-0.5">Review Penjualan</h2>
              <p className="text-white/90 font-mono text-sm tracking-wide uppercase">{reviewPenjualan.noFaktur}</p>
            </div>
            <span className="px-3 py-1 bg-white/20 text-white rounded-lg text-[10px] font-black uppercase tracking-widest border border-white/20">
              {reviewStatusPembayaran.replace('_', ' ')}
            </span>
          </div>
        </div>

        <div className="p-5 md:p-6 space-y-5 bg-gray-50/50">
          <div>
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 ml-1">Data Pelanggan</p>
            <div className="bg-white border border-gray-100 p-4 rounded-xl shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center border border-indigo-100 shrink-0">
                  <UserCircleIcon className="h-5 w-5 text-indigo-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-black text-gray-900 uppercase tracking-tight leading-tight">{reviewPenjualan.pelangganNama}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {reviewPenjualan.pelangganHp && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                        <PhoneIcon className="h-3 w-3 shrink-0" />
                        {reviewPenjualan.pelangganHp}
                      </span>
                    )}
                    {reviewPenjualan.pelangganEmail && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                        <EnvelopeIcon className="h-3 w-3 shrink-0" />
                        {reviewPenjualan.pelangganEmail}
                      </span>
                    )}
                    {reviewPenjualan.pelangganAlamat && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter max-w-full">
                        <MapPinIcon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{reviewPenjualan.pelangganAlamat}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {reviewPenjualan.details.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 ml-1">Item Barang</p>
              {reviewPenjualan.details.map(b => (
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
                        <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">Qty: {b.jumlah}</span>
                        <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">@ {formatCurrency(b.hargaBarangSnapshot)}</span>
                      </div>
                    </div>
                  </div>
                  <span className="font-bold text-green-600 text-sm shrink-0 ml-3">{formatCurrency(b.totalHarga)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm text-gray-600 font-medium">
                <span>Subtotal Barang</span>
                <span className="font-bold text-gray-800">{formatCurrency(reviewPenjualan.subtotalPenjualan ?? reviewPenjualan.totalPenjualan)}</span>
              </div>
              <div className="flex justify-between text-sm text-red-600 font-medium">
                <span>Diskon ({reviewPenjualan.diskonPersen ?? 0}%)</span>
                <span className="font-bold">- {formatCurrency(reviewPenjualan.diskon)}</span>
              </div>
              {(reviewPenjualan.nominalPromo ?? 0) > 0 && (
                <div className="flex justify-between text-sm text-green-600 font-medium">
                  <span>Promo{reviewPenjualan.promoNama ? ` (${reviewPenjualan.promoNama})` : ''}</span>
                  <span className="font-bold">- {formatCurrency(reviewPenjualan.nominalPromo ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm text-gray-600 font-medium">
                <span>Pajak ({reviewPenjualan.pajakPersen ?? 0}%)</span>
                <span className="font-bold text-gray-800">{formatCurrency(reviewPenjualan.nilaiPajak)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600 font-medium">
                <span>Fee Platform</span>
                <span className="font-bold text-gray-800">{formatCurrency(reviewPenjualan.feePlatform)}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600 font-medium">
                <span>Total Biaya</span>
                <span className="font-bold text-gray-800">{formatCurrency(reviewPenjualan.totalPenjualan || 0)}</span>
              </div>
              {(reviewPenjualan.pembulatan ?? 0) !== 0 && (
                <div className="flex justify-between text-xs text-gray-500 font-medium pt-1 border-t border-gray-100">
                  <span>Pembulatan</span>
                  <span className="font-bold text-gray-700">{formatCurrency(reviewPenjualan.pembulatan || 0)}</span>
                </div>
              )}
            </div>
            <div className="pt-4 border-t border-dashed border-gray-200 flex justify-between items-center">
              <p className="text-xs font-black text-gray-900 uppercase tracking-widest">Total Penjualan</p>
              <p className="text-2xl font-black text-green-600 tracking-tight">
                {formatCurrency(reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-indigo-100 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                <CheckCircleIcon className="h-5 w-5" />
              </div>
              <h3 className="font-black text-gray-900 uppercase tracking-widest text-sm">Konfirmasi Penjualan</h3>
            </div>

            <div className={reviewStatusPembayaran === 'lunas' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'flex flex-col gap-4'}>
              <div>
                <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Update Status</label>
                <AppSelect
                  value={reviewStatusPembayaran}
                  onChange={setReviewStatusPembayaran}
                  options={reviewStatusOptions}
                  aria-label="Update status penjualan"
                />
              </div>

              {reviewStatusPembayaran === 'lunas' && (
                <>
                  <div>
                    <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Metode Bayar</label>
                    <AppSelect
                      value={metodeBayar}
                      onChange={(m) => {
                        setMetodeBayar(m);
                        if (m === 'cash') setAkunKasId(null);
                      }}
                      options={metodeBayarOptions}
                      aria-label="Metode bayar"
                    />
                  </div>

                  {(metodeBayar === 'transfer' || metodeBayar === 'qris') && (
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Rekening Tujuan</label>
                      <AppSelect
                        value={akunKasId != null ? String(akunKasId) : ''}
                        onChange={(v) => setAkunKasId(v ? Number(v) : null)}
                        options={rekeningOptions}
                        aria-label="Rekening tujuan"
                      />
                      {akunBankList.length === 0 && (
                        <p className="mt-1 text-[10px] text-red-500 font-bold">Belum ada rekening (akun BANK) aktif. Tambahkan di menu Kas &amp; Bank.</p>
                      )}
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Nominal Diterima</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="w-full px-4 py-2.5 bg-indigo-50/50 border border-indigo-100 rounded-xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all tabular-nums"
                      value={nominalDiterima ? formatNumber(nominalDiterima) : ''}
                      onChange={e => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setNominalDiterima(digits ? parseInt(digits, 10) : 0);
                      }}
                      placeholder="Masukkan nominal diterima"
                    />
                  </div>
                </>
              )}
            </div>

            {reviewStatusPembayaran === 'lunas' && nominalDiterima > 0 && (
              <div className={`p-4 rounded-xl flex items-center justify-between border ${(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)) >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                <span className={`text-xs font-black uppercase tracking-widest ${(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)) >= 0 ? 'Kembalian' : 'Sisa Tagihan'}
                </span>
                <span className={`text-base font-black ${(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)) >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {formatCurrency(Math.abs(nominalDiterima - (reviewPenjualan.finalTotal || reviewPenjualan.totalPenjualan)))}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 bg-white/80 backdrop-blur-md p-5 border-t border-gray-100 flex items-center justify-end gap-3">
          <button
            onClick={() => setReviewPenjualan(null)}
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
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Menyimpan...</>
            ) : (
              <>Simpan & Selesai</>
            )}
          </button>
        </div>
    </Modal>
  );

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
              <div className="flex items-center gap-2">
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
                <input type="text" placeholder="Cari nomor faktur atau pelanggan..." className="input-field pl-10 bg-gray-50/50 border-gray-200 focus:bg-white"
                  value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
              </div>
              <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
                <select className="input-field md:w-1/3 bg-gray-50/50 border-gray-200 focus:bg-white" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                  <option value="">Semua Status</option>
                  <option value="lunas">Lunas</option>
                  <option value="belum_lunas">Belum Lunas</option>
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
                              <div className="text-xs text-gray-500 mt-0.5 font-medium">{formatDate(item.createdAt)}</div>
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
                                <button onClick={() => executePrint(item)} disabled={printer.isPrinting} className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Cetak">
                                  <PrinterIcon className="h-4 w-4" />
                                </button>
                                <button onClick={() => handleWhatsApp(item)} className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all" title="Kirim WhatsApp">
                                  <WhatsAppIcon className="h-4 w-4" />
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

            {/* Review Modal (didefinisikan sebagai const, dirender di list & form view) */}
            {reviewModal}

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
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Pelanggan</p>
                          <p className="text-2xl font-black text-slate-800 uppercase leading-none">{detailPenjualan.pelangganNama}</p>
                        </div>
                        <div className="sm:text-right">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-1">Status Pembayaran</p>
                          <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm bg-white border ${statusPembayaranColor[detailPenjualan.statusPembayaran]}`}>
                            {detailPenjualan.statusPembayaran.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 border-t border-slate-200/60">
                        <div className="flex items-center text-slate-600">
                          <PhoneIcon className="h-3.5 w-3.5 mr-2 text-slate-400" />
                          <span className="text-xs font-bold tracking-tight">{detailPenjualan.pelangganHp}</span>
                        </div>
                        {detailPenjualan.pelangganEmail && (
                          <div className="flex items-center text-slate-600">
                            <EnvelopeIcon className="h-3.5 w-3.5 mr-2 text-slate-400" />
                            <span className="text-xs font-medium">{detailPenjualan.pelangganEmail}</span>
                          </div>
                        )}
                        {detailPenjualan.pelangganAlamat && (
                          <div className="flex items-center text-slate-600 w-full">
                            <MapPinIcon className="h-3.5 w-3.5 mr-2 text-slate-400 flex-shrink-0" />
                            <span className="text-xs font-medium">{detailPenjualan.pelangganAlamat}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <div className="w-8 h-[1px] bg-gray-200"></div> Daftar Barang
                      </h4>
                      <div className="space-y-2">
                        {detailPenjualan.details.map(b => (
                          <div key={'b-' + b.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-4 bg-white border border-gray-100 rounded-xl shadow-sm">
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-gray-900 uppercase truncate">{b.namaBarangSnapshot}</p>
                              <div className="flex flex-wrap gap-2 mt-1">
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter truncate max-w-full">{b.kodeBarang}</span>
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter shrink-0">Qty: {b.jumlah}</span>
                                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter shrink-0">@ {formatCurrency(b.hargaBarangSnapshot)}</span>
                              </div>
                            </div>
                            <span className="font-bold text-gray-700 shrink-0 self-end sm:self-auto border-t border-gray-100 pt-2 sm:border-t-0 sm:pt-0">{formatCurrency(b.totalHarga)}</span>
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
                        <div className="flex justify-between text-gray-500 font-medium text-xs">
                          <span>Total Penjualan</span><span>{formatCurrency(detailPenjualan.totalPenjualan)}</span>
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
                        <p className="text-sm text-yellow-900 italic font-medium">{detailPenjualan.keterangan}</p>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                    <button
                      onClick={() => executePrint(detailPenjualan)}
                      disabled={printer.isPrinting}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-bold shadow-md transform active:scale-95 transition-all flex items-center gap-2 group"
                    >
                      <PrinterIcon className={`h-4 w-4 ${printer.isPrinting ? 'animate-spin' : 'group-hover:animate-bounce'}`} />
                      {printer.isPrinting ? 'Mencetak...' : printer.defaultPrinter ? `Cetak (${printer.defaultPrinter.type === 'bluetooth' ? printer.defaultPrinter.name : printer.defaultPrinter.type.toUpperCase()})` : 'Cetak'}
                    </button>
                    <button
                      onClick={() => handleWhatsApp(detailPenjualan)}
                      className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-bold shadow-md transform active:scale-95 transition-all flex items-center gap-2"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      WhatsApp
                    </button>
                    <button onClick={() => setDetailPenjualan(null)} className="btn-secondary px-8 shadow-sm">Tutup</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <WhatsAppModal
            open={!!waTarget}
            onClose={() => setWaTarget(null)}
            defaultPhone={waTarget?.pelangganHp}
            message={waTarget ? buildTagihanMessage(buildPrintData(waTarget)) : ''}
            title={waTarget ? `Faktur ${waTarget.noFaktur}` : 'Detail Tagihan'}
          />

        </Layout>
      </ProtectedRoute>
    );
  }

  // ─── Render: Form View ─────────────────────────────────────────────────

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
              <h1 className="text-2xl font-bold text-gray-900">{editingPenjualan ? 'Edit Penjualan' : 'Penjualan Baru'}</h1>
              <p className="text-sm text-gray-500">{editingPenjualan ? `No Faktur: ${editingPenjualan.noFaktur}` : 'Buat transaksi penjualan baru untuk barang'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ─── Left Column (Pelanggan, Barang) ─── */}
            <div className="lg:col-span-2 space-y-4">

              {/* Pelanggan */}
              {!editingPenjualan && (
                <div className="card shadow-sm border border-gray-100 bg-white">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                    <p className="text-xs font-black text-gray-800 tracking-widest uppercase">Pilih Pelanggan</p>
                    <button onClick={() => { loadPelanggan(); setShowPelangganModal(true); }}
                      className="self-start sm:self-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95">
                      <UserCircleIcon className="h-4 w-4" /> Pilih Pelanggan
                    </button>
                  </div>
                  {selectedPelanggan ? (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="font-bold text-indigo-900 text-lg uppercase tracking-wide">{selectedPelanggan.nama_pelanggan}</p>
                          <p className="text-sm text-indigo-600 mt-1 font-medium">{selectedPelanggan.no_hp}</p>
                        </div>
                        <button onClick={() => setSelectedPelanggan(null)}
                          className="p-2 text-indigo-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all" title="Hapus Pemilihan">
                          <XMarkIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-[1.5px] border-dashed border-gray-200 bg-gray-50/50 rounded-xl py-12 flex flex-col items-center text-center cursor-pointer hover:bg-gray-50 hover:border-blue-300 transition-colors" onClick={() => { loadPelanggan(); setShowPelangganModal(true); }}>
                      <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center mb-3 border border-gray-100">
                        <UserCircleIcon className="h-6 w-6 text-gray-400" />
                      </div>
                      <p className="text-sm font-medium text-gray-500">Klik pilih untuk mencari data pelanggan</p>
                    </div>
                  )}
                </div>
              )}

              {editingPenjualan && (
                <div className="card shadow-sm border border-indigo-100 bg-indigo-50/50">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center border border-indigo-100">
                      <UserCircleIcon className="h-6 w-6 text-indigo-400" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-0.5">Pelanggan Transaksi</p>
                      <p className="font-bold text-indigo-900 text-lg uppercase tracking-wide leading-none">{editingPenjualan.pelangganNama}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Barang */}
              <div className="card shadow-sm border border-gray-100 bg-white">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <p className="text-xs font-black text-gray-800 tracking-widest uppercase">Daftar Barang</p>
                    <span className="text-[10px] font-bold bg-green-100 text-green-700 px-3 py-1 rounded-full uppercase tracking-wider">{formBarang.length} item</span>
                  </div>
                  <button onClick={() => setShowBarangModal(true)}
                    className="self-start sm:self-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95">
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
                      <div key={idx} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 bg-white border border-gray-100 rounded-xl shadow-sm hover:shadow-md transition-shadow group">
                        <div className="flex items-start gap-4 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center shrink-0 border border-green-100">
                            <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 text-sm uppercase tracking-wide truncate">{b.namaBarang}</p>
                            <p className="text-[11px] font-medium text-gray-500 truncate">{b.kodeBarang}</p>
                            <p className="text-[11px] font-medium text-gray-500 mt-1">{formatCurrency(b.hargaJual)} / {b.satuan}</p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3 shrink-0 border-t border-gray-100 pt-3 pl-[52px] sm:border-t-0 sm:pt-0 sm:pl-0">
                          <div className="flex items-center self-start bg-gray-50 border border-gray-200 rounded-lg p-0.5 shadow-sm">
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
                          <div className="flex items-center justify-end gap-3">
                            <span className="font-black text-green-600 text-base sm:min-w-[5rem] text-right">{formatCurrency(b.hargaJual * b.jumlah)}</span>
                            <button onClick={() => setFormBarang(prev => prev.filter((_, i) => i !== idx))}
                              className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                              <TrashIcon className="h-5 w-5" />
                            </button>
                          </div>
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

            {/* ─── Right Column (Summary, Info) ─── */}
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
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5">Status Penjualan</p>
                      <span className={`inline-block px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border shadow-sm bg-white ${statusPembayaranColor[editingPenjualan?.statusPembayaran || statusPembayaran] || 'border-gray-200 text-gray-600'}`}>
                        {editingPenjualan?.statusPembayaran || statusPembayaran}
                      </span>
                    </div>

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

                  {/* Rincian dihitung realtime di sisi klien (mirror PenjualanService) */}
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

              {/* Info Servis / Catatan Transaksi */}
              <div className="card shadow-sm border border-gray-100 bg-white">
                <div className="flex items-center gap-3 mb-5 border-b border-gray-50 pb-4">
                  <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center border border-emerald-100">
                    <svg className="h-4 w-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-gray-900 tracking-wide text-sm uppercase">Catatan Transaksi</h3>
                </div>
                <div>
                  <AutoGrowTextarea className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-emerald-100 transition-all placeholder:text-gray-400 font-medium" rows={3} placeholder="Tambahkan keterangan jika ada..." value={keterangan} onChange={e => setKeterangan(e.target.value)} />
                </div>
              </div>

              {/* Submit Button — buka preview (tanpa call API); penyimpanan saat konfirmasi */}
              <button onClick={handleSubmit}
                className="w-full py-4 rounded-xl font-bold text-white shadow-xl shadow-blue-600/20 bg-blue-600 hover:bg-blue-700 hover:shadow-blue-600/30 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                <><svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>{editingPenjualan ? 'Simpan Perubahan' : 'Lanjut ke Pembayaran'}</>
              </button>
            </div>
          </div>
        </div>
        {/* Modals within Form View */}
        {/* Pelanggan Selection Modal */}
        {showPelangganModal && (
          <div className="modal-overlay animate-fade-in" onClick={() => setShowPelangganModal(false)}>
            <div className="modal-content max-w-lg p-0 rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>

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

              {/* Result count badge */}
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
                        onClick={() => { setSelectedPelanggan(p); setShowPelangganModal(false); }}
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

                          {/* Select indicator */}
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
                  <input type="text" placeholder="Scan barcode / ketik kode atau nama barang..." className="w-full pl-10 pr-4 py-3 bg-white text-gray-900 border-none rounded-xl text-sm focus:ring-2 focus:ring-white/50 shadow-inner" value={barangSearch} onChange={e => setBarangSearch(e.target.value)} onKeyDown={handleBarangScan} autoFocus />
                </div>
              </div>

              <div className="p-4 bg-gray-50/50 min-h-[300px] max-h-[500px] overflow-y-auto">
                {barangLoading ? (
                  <div className="flex flex-col items-center justify-center py-12 col-span-full">
                    <div className="loading-spinner h-8 w-8 text-emerald-500 mb-2"></div>
                    <p className="text-gray-500 text-xs font-bold uppercase tracking-widest text-center">Mencari Barang...</p>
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
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded font-bold uppercase">{b.kodeBarang}</span>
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
                              addBarangToCart(b, count);
                            }} className={`text-[10px] px-3 py-2 font-bold rounded-xl transition-all shadow-sm active:scale-95 ${existing ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                              {existing ? 'BELI LAGI' : 'TAMBAH KE KERANJANG'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </Layout>
    </ProtectedRoute>
  );
}