'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { tagihanPlatformApi, perusahaanApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import {
  EyeIcon,
  PencilIcon,
  TrashIcon,
  CurrencyDollarIcon,
  PrinterIcon,
  ClockIcon,
  ExclamationCircleIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import { showSuccess, showError } from '@/lib/toast';
import { PrintData } from '@/lib/thermal-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';

// ─── Types ───────────────────────────────────────────────────────────────────

interface TagihanPlatformDetail {
  id: number;
  cabangId: number | null;
  kodeCabang: string | null;
  namaCabang: string | null;
  statusTransaksi: string | null;
  jumlahTransaksi: number;
  totalPembayaran: number | string;
  feePlatform: number | string;
  createdAt: string | null;
}

interface TagihanPlatform {
  id: number;
  perusahaanId: number | null;
  periodeBulan: number;
  periodeTahun: number;
  totalTransaksi: number;
  totalFeePlatform: number | string;
  status: string; // pending | paid | overdue
  invoiceNumber: string | null;
  ipaymuReference: string | null;
  paymentUrl: string | null;
  paymentMethod: string | null;
  paymentChannel: string | null;
  jatuhTempo: string | null;
  createdAt: string | null;
  paidAt: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  details?: TagihanPlatformDetail[];
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

const STATUS_OPTIONS = ['pending', 'paid', 'overdue'];

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const toNumber = (v: number | string | null | undefined) => {
  const num = typeof v === 'string' ? parseFloat(v) : (v ?? 0);
  return isNaN(num as number) ? 0 : (num as number);
};

const formatCurrency = (n: number | string | null | undefined) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(toNumber(n));

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  qris: 'QRIS',
  va: 'Transfer / Virtual Account',
  cstore: 'Gerai Retail',
  cc: 'Kartu Kredit',
};

const formatPaymentMethod = (method: string | null, channel: string | null) => {
  if (!method && !channel) return '-';
  const label = method ? (PAYMENT_METHOD_LABEL[method.toLowerCase()] || method.toUpperCase()) : '-';
  return channel ? `${label} (${channel.toUpperCase()})` : label;
};

const formatDate = (s: string | null) =>
  s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

const formatDateTime = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    : '-';

const formatPeriode = (bulan: number, tahun: number) => {
  const namaBulan = NAMA_BULAN[bulan - 1] || `Bulan ${bulan}`;
  return `${namaBulan} ${tahun}`;
};

const statusBadgeClass = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'paid':
      return 'bg-green-100 text-green-700';
    case 'pending':
      return 'bg-amber-100 text-amber-700';
    case 'overdue':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-gray-100 text-gray-600';
  }
};

const statusLabel = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'paid':
      return 'Lunas';
    case 'pending':
      return 'Menunggu';
    case 'overdue':
      return 'Jatuh Tempo';
    default:
      return status || '-';
  }
};

// Status langganan platform yang perlu peringatan + ajakan membayar di halaman ini.
const PLATFORM_WARNING: Record<string, { title: string; className: string }> = {
  GRACE_PERIOD: {
    title: '⚠ Masa toleransi berlaku — tagihan belum dilunasi',
    className: 'bg-amber-50 border-amber-200 text-amber-700',
  },
  EXPIRED_LIMITED: {
    title: '⚠ Akses terbatas — langganan kedaluwarsa',
    className: 'bg-orange-50 border-orange-200 text-orange-700',
  },
  SUSPENDED: {
    title: '✕ Akun ditangguhkan — tagihan belum dilunasi',
    className: 'bg-red-50 border-red-200 text-red-700',
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function TagihanPlatformPage() {
  const [list, setList] = useState<TagihanPlatform[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [periodeBulan, setPeriodeBulan] = useState<string>('');
  const [periodeTahun, setPeriodeTahun] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [detailItem, setDetailItem] = useState<TagihanPlatform | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [editingItem, setEditingItem] = useState<TagihanPlatform | null>(null);
  const [formData, setFormData] = useState({
    status: 'pending',
    ipaymuReference: '',
    paymentUrl: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [payingId, setPayingId] = useState<number | null>(null);
  const [payChoiceItem, setPayChoiceItem] = useState<TagihanPlatform | null>(null);

  // Ringkasan tagihan belum lunas (pending + overdue), independen dari filter/paginasi tabel.
  const [unpaidBills, setUnpaidBills] = useState<TagihanPlatform[]>([]);
  const [isDueSummaryLoading, setIsDueSummaryLoading] = useState(true);

  // Printer thermal (hook bersama — mirror transaksi)
  const printer = useThermalPrinter();

  // Header struk (nama/alamat/telepon perusahaan) untuk dicetak
  const { user } = useAuth();
  const [merchantHeader, setMerchantHeader] = useState<PrintData['merchant']>();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!user?.perusahaanId) return;
        const res = await perusahaanApi.getById(user.perusahaanId);
        const d = res.data as any;
        if (!cancelled && res.status && d) {
          setMerchantHeader({
            nama: d.nama_perusahaan || d.namaPerusahaan || user.namaPerusahaan || 'PLATFORM',
            alamat: d.alamat || undefined,
            telepon: d.telepon || undefined,
            logo: d.logo || undefined,
          });
        }
      } catch { /* header opsional */ }
    })();
    return () => { cancelled = true; };
  }, [user?.perusahaanId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bangun struk/invoice tagihan platform dari record.
  const buildPrintData = (item: TagihanPlatform): PrintData => ({
    kode_transaksi: item.invoiceNumber || `TAG-${item.id}`,
    tanggal_transaksi: item.createdAt || new Date().toISOString(),
    merchant: merchantHeader,
    judul_struk: 'INVOICE PLATFORM',
    label_pihak: 'Perusahaan',
    label_items: 'RINCIAN PER CABANG',
    footer_lines: [
      `Periode: ${formatPeriode(item.periodeBulan, item.periodeTahun)}`,
      `Jatuh Tempo: ${formatDate(item.jatuhTempo)}`,
      'Fee platform dari transaksi Lunas.',
    ],
    pelanggan: { nama: user?.namaPerusahaan || merchantHeader?.nama || '-' },
    items: (item.details || []).map((d) => ({
      nama_barang: `${d.namaCabang || 'Cabang'}${d.kodeCabang ? ` (${d.kodeCabang})` : ''}`,
      jumlah: d.jumlahTransaksi ?? 0,
      harga_satuan: toNumber(d.feePlatform),
      subtotal: toNumber(d.feePlatform),
    })),
    total_harga: toNumber(item.totalFeePlatform),
    status_transaksi: item.status || 'pending',
    subtotal_barang: (item.details || []).reduce((s, d) => s + toNumber(d.feePlatform), 0),
    metode_bayar: item.paymentMethod || '',
  });

  // Cetak ke printer default; bila belum ada → buka pengaturan printer.
  const executePrint = async (item: TagihanPlatform) => {
    // Ambil rincian per cabang dulu bila belum ada (list tak menyertakan details).
    let target = item;
    if (!item.details || item.details.length === 0) {
      try {
        const res = await tagihanPlatformApi.getById(item.id);
        const data = (res as any)?.data;
        if (data) target = data;
      } catch { /* cetak tanpa rincian */ }
    }
    if (!printer.defaultPrinter) { showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.'); return; }
    printer.printReceipt(buildPrintData(target), 'Invoice tagihan dicetak');
  };

  const tahunSekarang = new Date().getFullYear();
  const tahunOptions = Array.from({ length: 6 }, (_, i) => tahunSekarang - i);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadTagihan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await tagihanPlatformApi.getAll({
        page,
        perPage: pagination.perPage,
        status: statusFilter || undefined,
        periodeBulan: periodeBulan ? Number(periodeBulan) : undefined,
        periodeTahun: periodeTahun ? Number(periodeTahun) : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: TagihanPlatform[] = resData?.data ?? [];
      setList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading tagihan platform:', err);
      showError(err.message || 'Gagal memuat data tagihan platform');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, periodeBulan, periodeTahun, startDate, endDate, pagination.perPage]);

  useEffect(() => {
    loadTagihan(1);
  }, [loadTagihan]);

  // Ambil tagihan belum lunas (pending + overdue) untuk kartu ringkasan, terlepas dari filter tabel.
  const loadDueSummary = useCallback(async () => {
    setIsDueSummaryLoading(true);
    try {
      const [pendingRes, overdueRes] = await Promise.all([
        tagihanPlatformApi.getAll({ status: 'pending', perPage: 50, page: 1 }),
        tagihanPlatformApi.getAll({ status: 'overdue', perPage: 50, page: 1 }),
      ]);
      const pending: TagihanPlatform[] = (pendingRes as any)?.data?.data ?? [];
      const overdue: TagihanPlatform[] = (overdueRes as any)?.data?.data ?? [];
      const merged = [...overdue, ...pending].sort((a, b) => {
        const da = a.jatuhTempo ? new Date(a.jatuhTempo).getTime() : Infinity;
        const db = b.jatuhTempo ? new Date(b.jatuhTempo).getTime() : Infinity;
        return da - db;
      });
      setUnpaidBills(merged);
    } catch (err) {
      console.error('Error loading ringkasan tagihan:', err);
      setUnpaidBills([]);
    } finally {
      setIsDueSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDueSummary();
  }, [loadDueSummary]);

  // ─── Edit ───────────────────────────────────────────────────────────────────

  const openEdit = (item: TagihanPlatform) => {
    if (item.status?.toLowerCase() === 'paid') {
      showError('Tagihan yang sudah lunas tidak dapat diubah');
      return;
    }
    setEditingItem(item);
    setFormData({
      status: item.status || 'pending',
      ipaymuReference: item.ipaymuReference || '',
      paymentUrl: item.paymentUrl || '',
    });
  };

  const closeEdit = () => {
    setEditingItem(null);
    setFormData({ status: 'pending', ipaymuReference: '', paymentUrl: '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!formData.status.trim()) {
      showError('Status wajib diisi');
      return;
    }

    setIsSubmitting(true);

    try {
      await tagihanPlatformApi.update(editingItem.id, {
        status: formData.status,
        ipaymuReference: formData.ipaymuReference.trim() || undefined,
        paymentUrl: formData.paymentUrl.trim() || undefined,
      });
      showSuccess('Tagihan berhasil diperbarui');
      closeEdit();
      await loadTagihan(pagination.currentPage);
      await loadDueSummary();
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await tagihanPlatformApi.delete(deleteConfirmId);
      showSuccess('Tagihan berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadTagihan(newPage);
      await loadDueSummary();
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus tagihan');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Bayar (iPaymu) ──────────────────────────────────────────────────────────

  // Klik tombol "Bayar" → buka dialog pilihan metode (QRIS / Transfer / lanjutkan sesi lama).
  const handlePay = (item: TagihanPlatform) => {
    if (item.status?.toLowerCase() === 'paid') return;
    setPayChoiceItem(item);
  };

  // Buat sesi pembayaran baru dengan metode terpilih, lalu buka halaman bayar iPaymu.
  const startPayment = async (item: TagihanPlatform, paymentMethod?: string) => {
    setPayingId(item.id);
    try {
      const res = await tagihanPlatformApi.pay(item.id, paymentMethod);
      const url = (res as any)?.data?.paymentUrl as string | undefined;
      if (!url) {
        showError('URL pembayaran tidak tersedia');
        return;
      }
      // Refresh list agar paymentUrl/reference tersimpan tampil, lalu buka halaman bayar.
      await loadTagihan(pagination.currentPage);
      await loadDueSummary();
      window.open(url, '_blank', 'noopener,noreferrer');
      setPayChoiceItem(null);
    } catch (err: any) {
      showError(err.message || 'Gagal membuat sesi pembayaran');
    } finally {
      setPayingId(null);
    }
  };

  // Lanjutkan sesi pembayaran sebelumnya (buka URL lama yang sudah tersimpan).
  const continuePayment = (item: TagihanPlatform) => {
    if (item.paymentUrl) {
      window.open(item.paymentUrl, '_blank', 'noopener,noreferrer');
    }
    setPayChoiceItem(null);
  };

  // ─── Detail ─────────────────────────────────────────────────────────────────

  const openDetail = async (item: TagihanPlatform) => {
    setDetailItem(item);
    setIsLoadingDetail(true);
    try {
      const res = await tagihanPlatformApi.getById(item.id);
      const data = (res as any)?.data;
      if (data) {
        setDetailItem(data);
      }
    } catch (err: any) {
      console.error('Error loading detail tagihan:', err);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  const totalOutstanding = unpaidBills.reduce((s, b) => s + toNumber(b.totalFeePlatform), 0);
  const mostUrgent = unpaidBills[0];
  const otherUnpaidCount = Math.max(unpaidBills.length - 1, 0);

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Tagihan Platform</h1>
              <p className="text-gray-600">Kelola tagihan fee platform per periode bulan/tahun.</p>
            </div>
          </div>

          {/* Peringatan langganan — tetap bisa membayar meski sudah lewat masa toleransi */}
          {PLATFORM_WARNING[user?.statusPlatform ?? ''] && (
            <div className={`card border ${PLATFORM_WARNING[user!.statusPlatform!].className}`}>
              <p className="font-semibold text-sm">
                {PLATFORM_WARNING[user!.statusPlatform!].title}
              </p>
              <p className="text-xs mt-0.5">
                Lunasi tagihan di bawah ini untuk memulihkan akses penuh. Pembayaran yang berhasil
                otomatis mengaktifkan kembali perusahaan Anda.
              </p>
            </div>
          )}

          {/* Ringkasan tagihan saat ini yang harus dibayarkan */}
          {isDueSummaryLoading ? (
            <div className="card">
              <div className="loading-spinner mx-auto"></div>
            </div>
          ) : mostUrgent ? (
            <div
              className={`card border ${mostUrgent.status?.toLowerCase() === 'overdue'
                ? 'bg-red-50 border-red-200'
                : 'bg-amber-50 border-amber-200'
                }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {mostUrgent.status?.toLowerCase() === 'overdue' ? (
                      <ExclamationCircleIcon className="h-5 w-5 text-red-600" />
                    ) : (
                      <ClockIcon className="h-5 w-5 text-amber-600" />
                    )}
                    <h2 className="text-sm font-semibold text-gray-800">Tagihan Saat Ini</h2>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(mostUrgent.status)}`}>
                      {statusLabel(mostUrgent.status)}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalOutstanding)}</p>
                  <p className="text-xs text-gray-600 mt-1">
                    {mostUrgent.invoiceNumber || '-'} · {formatPeriode(mostUrgent.periodeBulan, mostUrgent.periodeTahun)}
                    {' '}· Jatuh tempo {formatDate(mostUrgent.jatuhTempo)}
                  </p>
                  {otherUnpaidCount > 0 && (
                    <p className="text-xs text-gray-500 mt-1">
                      +{otherUnpaidCount} tagihan lain menunggu pembayaran
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openDetail(mostUrgent)}
                    className="btn-secondary whitespace-nowrap"
                  >
                    Lihat Rincian
                  </button>
                  <button
                    onClick={() => handlePay(mostUrgent)}
                    disabled={payingId === mostUrgent.id}
                    className="btn-primary whitespace-nowrap disabled:opacity-50"
                  >
                    {payingId === mostUrgent.id
                      ? 'Memproses...'
                      : mostUrgent.paymentUrl
                        ? 'Lanjutkan Pembayaran'
                        : 'Bayar Sekarang'}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              className="input-field"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="">Semua Status</option>
              {STATUS_OPTIONS.map(s => (
                <option key={s} value={s}>{statusLabel(s)}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={periodeBulan}
              onChange={e => setPeriodeBulan(e.target.value)}
            >
              <option value="">Semua Bulan</option>
              {NAMA_BULAN.map((nama, i) => (
                <option key={i + 1} value={i + 1}>{nama}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={periodeTahun}
              onChange={e => setPeriodeTahun(e.target.value)}
            >
              <option value="">Semua Tahun</option>
              {tahunOptions.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              onChange={(start, end) => {
                setStartDate(start);
                setEndDate(end);
              }}
            />
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data...</p>
              </div>
            ) : (
              <>
                {/* Desktop view */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Invoice</th>
                        <th className="table-header">Periode</th>
                        <th className="table-header text-right" title="Jumlah transaksi lunas pada periode">Total Transaksi</th>
                        <th className="table-header text-right">Total Fee</th>
                        <th className="table-header">Jatuh Tempo</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="table-cell text-center py-8 text-gray-500">
                            Belum ada data tagihan platform
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => {
                          const isPaid = item.status?.toLowerCase() === 'paid';
                          return (
                            <tr key={item.id} className="hover:bg-gray-50">
                              <td className="table-cell">
                                <div className="text-sm font-medium text-gray-900">{item.invoiceNumber || '-'}</div>
                              </td>
                              <td className="table-cell text-sm text-gray-700">
                                {formatPeriode(item.periodeBulan, item.periodeTahun)}
                              </td>
                              <td className="table-cell text-sm text-right text-gray-700 tabular-nums">
                                {item.totalTransaksi || 0}
                              </td>
                              <td className="table-cell text-sm text-right font-medium text-gray-900 tabular-nums">
                                {formatCurrency(item.totalFeePlatform)}
                              </td>
                              <td className="table-cell text-sm text-gray-600">{formatDate(item.jatuhTempo)}</td>
                              <td className="table-cell">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.status)}`}>
                                  {statusLabel(item.status)}
                                </span>
                              </td>
                              <td className="table-cell text-sm text-gray-600">{formatDate(item.createdAt)}</td>
                              <td className="table-cell">
                                <div className="flex space-x-1">
                                  {!isPaid && (
                                    <button
                                      onClick={() => handlePay(item)}
                                      disabled={payingId === item.id}
                                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                      title={item.paymentUrl ? 'Lanjutkan pembayaran' : 'Bayar via iPaymu'}
                                    >
                                      <CurrencyDollarIcon className="h-4 w-4" />
                                    </button>
                                  )}
                                  <button
                                    onClick={() => executePrint(item)}
                                    disabled={printer.isPrinting}
                                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50"
                                    title="Cetak Invoice"
                                  >
                                    <PrinterIcon className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => openDetail(item)}
                                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                    title="Detail"
                                  >
                                    <EyeIcon className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => openEdit(item)}
                                    disabled={isPaid}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                    title={isPaid ? 'Tagihan lunas tidak dapat diubah' : 'Edit'}
                                  >
                                    <PencilIcon className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => setDeleteConfirmId(item.id)}
                                    disabled={isPaid}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                    title={isPaid ? 'Tagihan lunas tidak dapat dihapus' : 'Hapus'}
                                  >
                                    <TrashIcon className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile view */}
                <div className="lg:hidden space-y-4">
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      Belum ada data tagihan platform
                    </div>
                  ) : (
                    list.map((item) => {
                      const isPaid = item.status?.toLowerCase() === 'paid';
                      return (
                        <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h4 className="text-sm font-medium text-gray-900">{item.invoiceNumber || '-'}</h4>
                              <p className="text-xs text-gray-500">{formatPeriode(item.periodeBulan, item.periodeTahun)}</p>
                            </div>
                            <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.status)}`}>
                              {statusLabel(item.status)}
                            </span>
                          </div>
                          <div className="space-y-2 mt-2 pt-2 border-t border-gray-50">
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500" title="Jumlah transaksi lunas">Total Transaksi:</span>
                              <span className="text-xs text-gray-900 font-medium tabular-nums">{item.totalTransaksi || 0}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Total Fee:</span>
                              <span className="text-xs text-gray-900 font-medium tabular-nums">{formatCurrency(item.totalFeePlatform)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Jatuh Tempo:</span>
                              <span className="text-xs text-gray-900">{formatDate(item.jatuhTempo)}</span>
                            </div>
                          </div>
                          <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                            {!isPaid && (
                              <button
                                onClick={() => handlePay(item)}
                                disabled={payingId === item.id}
                                className="text-green-600 hover:bg-green-50 rounded-lg p-2 transition-colors disabled:text-gray-300"
                                title={item.paymentUrl ? 'Lanjutkan pembayaran' : 'Bayar via iPaymu'}
                              >
                                <CurrencyDollarIcon className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => executePrint(item)}
                              disabled={printer.isPrinting}
                              className="text-emerald-600 hover:bg-emerald-50 rounded-lg p-2 transition-colors disabled:opacity-50"
                              title="Cetak Invoice"
                            >
                              <PrinterIcon className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openDetail(item)}
                              className="text-gray-600 hover:bg-gray-100 rounded-lg p-2 transition-colors"
                            >
                              <EyeIcon className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEdit(item)}
                              disabled={isPaid}
                              className="text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors disabled:text-gray-300"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteConfirmId(item.id)}
                              disabled={isPaid}
                              className="text-red-600 hover:bg-red-50 rounded-lg p-2 transition-colors disabled:text-gray-300"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Halaman {pagination.currentPage} dari {pagination.totalPages}
                      {' '}({pagination.totalItems} item)
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadTagihan(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadTagihan(pagination.currentPage + 1)}
                        disabled={!pagination.hasNext}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ── Modal Detail ── */}
        {detailItem && (
          <div className="modal-overlay" onClick={() => setDetailItem(null)}>
            <div className="modal-content max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center pb-4 border-b border-gray-200 mb-4">
                <h2 className="text-xl font-bold text-gray-900">Detail Tagihan</h2>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Invoice</span><span className="font-medium">{detailItem.invoiceNumber || '-'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Periode</span><span>{formatPeriode(detailItem.periodeBulan, detailItem.periodeTahun)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500" title="Jumlah transaksi lunas">Total Transaksi</span><span className="tabular-nums">{detailItem.totalTransaksi || 0}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Total Fee Platform</span><span className="font-medium tabular-nums">{formatCurrency(detailItem.totalFeePlatform)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Status</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(detailItem.status)}`}>
                    {statusLabel(detailItem.status)}
                  </span>
                </div>
                <div className="flex justify-between"><span className="text-gray-500">Jatuh Tempo</span><span>{formatDate(detailItem.jatuhTempo)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Dibuat</span><span>{formatDateTime(detailItem.createdAt)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Dilunasi</span><span>{formatDateTime(detailItem.paidAt)}</span></div>
                {(detailItem.paymentMethod || detailItem.paymentChannel) && (
                  <div className="flex justify-between"><span className="text-gray-500">Metode Pembayaran</span><span className="font-medium">{formatPaymentMethod(detailItem.paymentMethod, detailItem.paymentChannel)}</span></div>
                )}

                {detailItem.ipaymuReference && (
                  <div className="pt-2 border-t border-gray-100">
                    <div className="text-xs text-gray-500 mb-1">Referensi iPaymu</div>
                    <div className="text-xs font-mono break-all">{detailItem.ipaymuReference}</div>
                  </div>
                )}
                {detailItem.paymentUrl && (
                  <div className="pt-2 border-t border-gray-100">
                    <div className="text-xs text-gray-500 mb-1">URL Pembayaran</div>
                    <a
                      href={detailItem.paymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline break-all"
                    >
                      {detailItem.paymentUrl}
                    </a>
                  </div>
                )}
              </div>

              {/* ── Detail Per Cabang ── */}
              <div className="mt-5 pt-4 border-t border-gray-200">
                <h3 className="text-sm font-semibold text-gray-800 mb-3">Rincian Per Cabang</h3>
                {isLoadingDetail ? (
                  <div className="text-center py-6">
                    <div className="loading-spinner mx-auto mb-2"></div>
                    <p className="text-xs text-gray-500">Memuat detail...</p>
                  </div>
                ) : detailItem.details && detailItem.details.length > 0 ? (
                  <>
                    {/* Desktop table */}
                    <div className="hidden sm:block overflow-x-auto rounded-lg border border-gray-200">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cabang</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Jml Transaksi</th>
                            <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total Pembayaran</th>
                            <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Fee Platform</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                          {detailItem.details.map((d) => (
                            <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                              <td className="px-3 py-2 text-sm">
                                <div className="font-medium text-gray-900">{d.namaCabang || '-'}</div>
                                <div className="text-xs text-gray-400">{d.kodeCabang || ''}</div>
                              </td>
                              <td className="px-3 py-2 text-sm">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusBadgeClass(d.statusTransaksi || '')}`}>
                                  {statusLabel(d.statusTransaksi || '-')}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-sm text-right tabular-nums text-gray-700">{d.jumlahTransaksi ?? 0}</td>
                              <td className="px-3 py-2 text-sm text-right tabular-nums text-gray-700">{formatCurrency(d.totalPembayaran)}</td>
                              <td className="px-3 py-2 text-sm text-right tabular-nums font-medium text-gray-900">{formatCurrency(d.feePlatform)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-gray-50">
                          {(() => {
                            const sumDetailFee = detailItem.details!.reduce((s, d) => s + toNumber(d.feePlatform), 0);
                            const headerFee = toNumber(detailItem.totalFeePlatform);
                            const minAdjustment = headerFee - sumDetailFee;
                            const isFloored = minAdjustment > 0;
                            return (
                              <>
                                <tr>
                                  <td colSpan={2} className="px-3 py-2 text-xs font-semibold text-gray-700 uppercase">
                                    {isFloored ? 'Subtotal' : 'Total'}
                                  </td>
                                  <td className="px-3 py-2 text-sm text-right tabular-nums font-semibold text-gray-900">
                                    {detailItem.details!.reduce((sum, d) => sum + (d.jumlahTransaksi ?? 0), 0)}
                                  </td>
                                  <td className="px-3 py-2 text-sm text-right tabular-nums font-semibold text-gray-900">
                                    {formatCurrency(detailItem.details!.reduce((sum, d) => sum + toNumber(d.totalPembayaran), 0))}
                                  </td>
                                  <td className="px-3 py-2 text-sm text-right tabular-nums font-semibold text-gray-900">
                                    {formatCurrency(sumDetailFee)}
                                  </td>
                                </tr>
                                {isFloored && (
                                  <>
                                    <tr>
                                      <td colSpan={4} className="px-3 py-2 text-xs text-amber-700">
                                        Penyesuaian biaya minimum platform
                                      </td>
                                      <td className="px-3 py-2 text-sm text-right tabular-nums text-amber-700">
                                        +{formatCurrency(minAdjustment)}
                                      </td>
                                    </tr>
                                    <tr className="border-t border-gray-200">
                                      <td colSpan={4} className="px-3 py-2 text-xs font-bold text-gray-800 uppercase">Total Ditagih</td>
                                      <td className="px-3 py-2 text-sm text-right tabular-nums font-bold text-gray-900">
                                        {formatCurrency(headerFee)}
                                      </td>
                                    </tr>
                                  </>
                                )}
                              </>
                            );
                          })()}
                        </tfoot>
                      </table>
                    </div>

                    {/* Mobile cards */}
                    <div className="sm:hidden space-y-3">
                      {detailItem.details.map((d) => (
                        <div key={d.id} className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <div className="text-sm font-medium text-gray-900">{d.namaCabang || '-'}</div>
                              <div className="text-xs text-gray-400">{d.kodeCabang || ''}</div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusBadgeClass(d.statusTransaksi || '')}`}>
                              {statusLabel(d.statusTransaksi || '-')}
                            </span>
                          </div>
                          <div className="space-y-1 pt-2 border-t border-gray-200">
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Jml Transaksi:</span>
                              <span className="text-xs font-medium tabular-nums">{d.jumlahTransaksi ?? 0}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Total Pembayaran:</span>
                              <span className="text-xs font-medium tabular-nums">{formatCurrency(d.totalPembayaran)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Fee Platform:</span>
                              <span className="text-xs font-semibold tabular-nums">{formatCurrency(d.feePlatform)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                      {(() => {
                        const sumDetailFee = detailItem.details!.reduce((s, d) => s + toNumber(d.feePlatform), 0);
                        const headerFee = toNumber(detailItem.totalFeePlatform);
                        const minAdjustment = headerFee - sumDetailFee;
                        if (minAdjustment <= 0) return null;
                        return (
                          <div className="bg-white rounded-lg p-3 border border-gray-200 space-y-1">
                            <div className="flex justify-between">
                              <span className="text-xs text-gray-500">Subtotal Fee:</span>
                              <span className="text-xs tabular-nums">{formatCurrency(sumDetailFee)}</span>
                            </div>
                            <div className="flex justify-between text-amber-700">
                              <span className="text-xs">Penyesuaian biaya minimum:</span>
                              <span className="text-xs tabular-nums">+{formatCurrency(minAdjustment)}</span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-gray-200">
                              <span className="text-xs font-bold text-gray-800">Total Ditagih:</span>
                              <span className="text-xs font-bold tabular-nums">{formatCurrency(headerFee)}</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </>
                ) : toNumber(detailItem.totalFeePlatform) > 0 ? (
                  <div className="text-center py-4 px-3 text-xs text-gray-600 bg-amber-50 rounded-lg border border-amber-200">
                    Tidak ada transaksi lunas pada periode ini. Dikenakan biaya minimum
                    langganan sebesar{' '}
                    <span className="font-semibold text-gray-800">{formatCurrency(detailItem.totalFeePlatform)}</span>.
                  </div>
                ) : (
                  <div className="text-center py-4 text-xs text-gray-400 bg-gray-50 rounded-lg border border-gray-200">
                    Tidak ada data detail untuk tagihan ini
                  </div>
                )}

                <p className="mt-3 text-xs text-gray-400">
                  Fee platform hanya dihitung dari transaksi servis &amp; penjualan berstatus Lunas.
                  Berlaku biaya minimum langganan per bulan.
                </p>
              </div>

              <div className="flex justify-end pt-4 mt-4 border-t border-gray-200">
                <button onClick={() => setDetailItem(null)} className="btn-secondary">Tutup</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Edit ── */}
        {editingItem && (
          <div className="modal-overlay" onClick={closeEdit}>
            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center pb-4 border-b border-gray-200 mb-4">
                <h2 className="text-xl font-bold text-gray-900">Update Tagihan</h2>
                <button
                  type="button"
                  onClick={closeEdit}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="bg-gray-50 rounded-lg px-3 py-2 border border-gray-200 mb-4">
                <div className="text-xs text-gray-500">Invoice</div>
                <div className="text-sm font-medium text-gray-800">{editingItem.invoiceNumber || '-'}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {formatPeriode(editingItem.periodeBulan, editingItem.periodeTahun)} ·
                  {' '}{formatCurrency(editingItem.totalFeePlatform)}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
                    Status <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="status"
                    name="status"
                    className="input-field"
                    value={formData.status}
                    onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                    required
                  >
                    {STATUS_OPTIONS.map(s => (
                      <option key={s} value={s}>{statusLabel(s)}</option>
                    ))}
                  </select>
                  {formData.status === 'paid' && (
                    <p className="text-xs text-amber-600 mt-1">
                      Setelah disimpan sebagai &quot;Lunas&quot;, tagihan tidak dapat diubah/hapus lagi.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="ipaymuReference" className="block text-sm font-medium text-gray-700 mb-1">
                    Referensi iPaymu
                  </label>
                  <input
                    type="text"
                    id="ipaymuReference"
                    name="ipaymuReference"
                    className="input-field"
                    placeholder="ipaymu-ref-..."
                    value={formData.ipaymuReference}
                    onChange={e => setFormData(prev => ({ ...prev, ipaymuReference: e.target.value }))}
                  />
                </div>

                <div>
                  <label htmlFor="paymentUrl" className="block text-sm font-medium text-gray-700 mb-1">
                    URL Pembayaran
                  </label>
                  <input
                    type="url"
                    id="paymentUrl"
                    name="paymentUrl"
                    className="input-field"
                    placeholder="https://payment.ipaymu.com/..."
                    value={formData.paymentUrl}
                    onChange={e => setFormData(prev => ({ ...prev, paymentUrl: e.target.value }))}
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={closeEdit} className="btn-secondary" disabled={isSubmitting}>
                    Batal
                  </button>
                  <button type="submit" className="btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Modal Pilih Metode Pembayaran ── */}
        {payChoiceItem && (
          <div className="modal-overlay" onClick={() => payingId === null && setPayChoiceItem(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Pilih Metode Pembayaran</h2>
              <p className="text-gray-600 mb-5 text-sm">
                Pilih metode pembayaran untuk tagihan{' '}
                <span className="font-semibold">{payChoiceItem.invoiceNumber || '-'}</span>.
                Memilih metode akan membuat sesi pembayaran baru.
              </p>
              <div className="space-y-3">
                <button
                  onClick={() => startPayment(payChoiceItem, 'qris')}
                  className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 text-left font-medium"
                  disabled={payingId === payChoiceItem.id}
                >
                  QRIS
                  <span className="block text-xs font-normal text-blue-100">
                    Scan QR via e-wallet / m-banking
                  </span>
                </button>
                <button
                  onClick={() => startPayment(payChoiceItem, 'va')}
                  className="w-full px-4 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 text-left font-medium"
                  disabled={payingId === payChoiceItem.id}
                >
                  Transfer / Virtual Account
                  <span className="block text-xs font-normal text-emerald-100">
                    Transfer bank via Virtual Account
                  </span>
                </button>
                {payChoiceItem.paymentUrl && (
                  <button
                    onClick={() => continuePayment(payChoiceItem)}
                    className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 text-sm"
                    disabled={payingId === payChoiceItem.id}
                  >
                    Lanjutkan pembayaran sebelumnya
                  </button>
                )}
              </div>
              <div className="flex justify-end mt-5">
                <button
                  onClick={() => setPayChoiceItem(null)}
                  className="btn-secondary"
                  disabled={payingId === payChoiceItem.id}
                >
                  {payingId === payChoiceItem.id ? 'Memproses...' : 'Batal'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus tagihan ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="btn-secondary"
                  disabled={isDeleting}
                >
                  Batal
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Menghapus...' : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}

      </Layout>
    </ProtectedRoute>
  );
}
