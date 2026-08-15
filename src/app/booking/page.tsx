'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { bookingApi, pelangganApi, cabangApi, layananApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  CalendarIcon,
  XMarkIcon,
  UserCircleIcon,
  PhoneIcon,
  ClockIcon,
  PrinterIcon,
  EyeIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import Pagination from '@/components/ui/Pagination';
import Modal from '@/components/ui/Modal';
import { AutoGrowTextarea } from '@/components/ui/AutoGrowTextarea';
import type { Booking, ChannelBooking, DailySummary } from '@/types/booking';
import type { Layanan } from '@/types/layanan';
import { toDateStr, formatCurrency, formatDurasi } from '@/lib/format';
import {
  BOOKING_STATUS_OPTIONS,
  MONTH_NAMES,
  HARI_LABELS_SHORT,
  CHANNEL_BADGE_CONFIG,
  CHANNEL_OPTIONS as SHARED_CHANNEL_OPTIONS,
} from '@/lib/constants';
import { buildAntrianTicketBytes, type AntrianTicketData } from '@/lib/thermal-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  no_hp: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

interface FormLayananItem {
  layananId: number;
  kodeLayanan?: string | null;
  namaLayanan: string;
  hargaLayanan: number;
  durasi?: number | null;
}

const STATUS_OPTIONS = BOOKING_STATUS_OPTIONS;

const CHANNEL_OPTIONS = SHARED_CHANNEL_OPTIONS;

function channelBadgeClass(channel: string | null) {
  // Fallback lama bg-gray-100 text-gray-600 (bukan -800) — pertahankan.
  if (!channel) return 'bg-gray-100 text-gray-600';
  return CHANNEL_BADGE_CONFIG[channel]?.className ?? 'bg-gray-100 text-gray-600';
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTanggal(iso: string | null) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Convert ISO/server datetime string to internal "YYYY-MM-DDTHH:mm" string
function toInputDateTime(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Convert datetime-local input to ISO-ish format the backend (LocalDateTime) accepts
function fromInputDateTime(value: string) {
  if (!value) return undefined;
  return value.length === 16 ? `${value}:00` : value;
}

// Convert internal "YYYY-MM-DDTHH:mm" string to Date (for react-datepicker)
function stringToDate(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

// Convert Date (from react-datepicker) back to internal "YYYY-MM-DDTHH:mm" string
function dateToString(d: Date | null): string {
  if (!d) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ─── Time-only helpers (LocalTime) ──────────────────────────────────────────

// Backend LocalTime ("HH:mm" / "HH:mm:ss") → "HH:mm"
function toInputTime(value: string | null | undefined) {
  if (!value) return '';
  const m = /^(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[1]}:${m[2]}` : '';
}

// "HH:mm" → "HH:mm:00" (LocalTime payload). Empty → undefined to omit field.
function fromInputTime(value: string) {
  if (!value) return undefined;
  return value.length === 5 ? `${value}:00` : value;
}

// "HH:mm" → Date today with that time (for react-datepicker selected value)
function timeStringToDate(value: string): Date | null {
  if (!value) return null;
  const m = /^(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const d = new Date();
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d;
}

// Date → "HH:mm"
function dateToTimeString(d: Date | null): string {
  if (!d) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Display jam saja (untuk tabel)
function formatJam(value: string | null) {
  return toInputTime(value) || '-';
}

function statusBadgeClass(status: string) {
  switch (status) {
    case 'BOOKED':
      return 'bg-blue-100 text-blue-700';
    case 'CHECKIN':
      return 'bg-emerald-100 text-emerald-700';
    case 'DONE':
      return 'bg-green-100 text-green-700';
    case 'NO_SHOW':
      return 'bg-orange-100 text-orange-700';
    case 'CANCEL':
      return 'bg-gray-100 text-gray-600';
    default:
      return 'bg-gray-100 text-gray-600';
  }
}

function hasBookingLayanan(booking: Booking) {
  return (booking.layananItems?.length ?? 0) > 0;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function BookingPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('BOOKING_CREATE');
  const canUpdate = hasPermission('BOOKING_UPDATE');
  const canDelete = hasPermission('BOOKING_DELETE');
  const printer = useThermalPrinter();

  const [bookingList, setBookingList] = useState<Booking[]>([]);
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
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

  const [showModal, setShowModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [formData, setFormData] = useState({
    pelangganId: '',
    tanggalBooking: '',
    waktuMulai: '',
    waktuSelesai: '',
    statusBooking: 'BOOKED',
    channelBooking: 'ONLINE' as ChannelBooking,
  });
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);

  const [keluhan, setKeluhan] = useState('');
  const [formLayanan, setFormLayanan] = useState<FormLayananItem[]>([]);
  const [showLayananModal, setShowLayananModal] = useState(false);
  const [layananSearch, setLayananSearch] = useState('');
  const [layananOptions, setLayananOptions] = useState<Layanan[]>([]);
  const [layananLoading, setLayananLoading] = useState(false);

  const [quotaWarning, setQuotaWarning] = useState<string | null>(null);
  const pendingPayloadRef = useRef<Parameters<typeof bookingApi.create>[0] | null>(null);


  // ─── Calendar ──────────────────────────────────────────────────────────────

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0-indexed
  const [dailySummary, setDailySummary] = useState<DailySummary[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const loadDailySummary = useCallback(async (year: number, month: number) => {
    try {
      const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
      const res = await bookingApi.getDailySummary(monthStr);
      setDailySummary(res.data ?? []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadDailySummary(calYear, calMonth);
  }, [calYear, calMonth, loadDailySummary]);

  // ─── Load pelanggan & cabang ───────────────────────────────────────────────

  const loadPelanggan = useCallback(async (search = '') => {
    try {
      const res = await pelangganApi.getAll({
        limit: '100',
        search: search || undefined,
        status: '1',
      });
      const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
      setPelangganList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadPelanggan();
  }, [loadPelanggan]);

  useEffect(() => {
    const t = setTimeout(() => loadPelanggan(pelangganSearch), 400);
    return () => clearTimeout(t);
  }, [pelangganSearch, loadPelanggan]);

  const loadLayananOptions = useCallback(async (search = '') => {
    try {
      setLayananLoading(true);
      const res = await layananApi.getAll({ search: search || undefined, perPage: 100, status: '1' });
      const items = res.data?.data ?? [];
      setLayananOptions(Array.isArray(items) ? items : []);
    } catch {
      setLayananOptions([]);
    } finally {
      setLayananLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!showLayananModal) return;
    const t = setTimeout(() => loadLayananOptions(layananSearch), 400);
    return () => clearTimeout(t);
  }, [showLayananModal, layananSearch, loadLayananOptions]);

  // ─── Load booking ───────────────────────────────────────────────────────────

  const loadBooking = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await bookingApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = res.data;
      const items: Booking[] = resData?.data ?? [];
      setBookingList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading booking:', err);
      showError(err.message || 'Gagal memuat data booking');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, startDate, endDate, pagination.perPage]);

  useEffect(() => {
    loadBooking(1);
  }, [loadBooking]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({
      pelangganId: '',
      tanggalBooking: '',
      waktuMulai: '',
      waktuSelesai: '',
      statusBooking: 'BOOKED',
      channelBooking: 'ONLINE',
    });
    setPelangganSearch('');
    setKeluhan('');
    setFormLayanan([]);
    setShowLayananModal(false);
    setLayananSearch('');
    setLayananOptions([]);
    setEditingBooking(null);
    setShowModal(false);
  };

  const buildLayananExtras = () => ({
    keluhan: keluhan.trim() || undefined,
    layananIds: formLayanan.map(l => l.layananId),
  });

  const subtotalLayanan = formLayanan.reduce((s, l) => s + (l.hargaLayanan || 0), 0);
  const estimasiPengerjaan = formLayanan.reduce((s, l) => s + (l.durasi ?? 0), 0);

  const handleAddLayanan = (l: Layanan) => {
    if (formLayanan.some(fl => fl.layananId === l.id)) {
      showError('Layanan sudah ditambahkan');
      return;
    }
    setFormLayanan(prev => [...prev, {
      layananId: l.id,
      kodeLayanan: l.kodeLayanan,
      namaLayanan: l.namaLayanan,
      hargaLayanan: l.hargaLayanan,
      durasi: l.durasi,
    }]);
    setShowLayananModal(false);
    setLayananSearch('');
  };

  const handleEdit = (item: Booking) => {
    setEditingBooking(item);
    setFormData({
      pelangganId: '',
      tanggalBooking: toInputDateTime(item.tanggalBooking),
      waktuMulai: toInputTime(item.waktuMulai),
      waktuSelesai: toInputTime(item.waktuSelesai),
      statusBooking: item.statusBooking || 'BOOKED',
      channelBooking: (item.channelBooking ?? 'ONLINE') as ChannelBooking,
    });
    setKeluhan(item.keluhan ?? '');
    setFormLayanan((item.layananItems ?? []).map(l => ({
      layananId: l.layananId,
      kodeLayanan: l.kodeLayanan,
      namaLayanan: l.namaLayanan,
      hargaLayanan: l.hargaLayanan,
      durasi: l.durasi,
    })));
    setShowLayananModal(false);
    setLayananSearch('');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingBooking) {
      if (!formData.pelangganId) {
        showError('Pelanggan wajib dipilih');
        return;
      }
    }

    if (formData.waktuMulai && formData.waktuSelesai && formData.waktuMulai >= formData.waktuSelesai) {
      showError('Waktu selesai harus lebih besar dari waktu mulai');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingBooking) {
        await bookingApi.update({
          id: editingBooking.id,
          antrianId: editingBooking.antrianId ?? undefined,
          tanggalBooking: fromInputDateTime(formData.tanggalBooking),
          waktuMulai: fromInputTime(formData.waktuMulai),
          waktuSelesai: fromInputTime(formData.waktuSelesai),
          statusBooking: formData.statusBooking,
          channelBooking: formData.channelBooking,
          keluhan: keluhan.trim(),
          layananIds: formLayanan.map(l => l.layananId),
        });
        showSuccess('Booking berhasil diperbarui');
        resetForm();
        await loadBooking(pagination.currentPage);
      } else {
        const payload = {
          pelangganId: Number(formData.pelangganId),
          channelBooking: formData.channelBooking,
          tanggalBooking: fromInputDateTime(formData.tanggalBooking),
          waktuMulai: fromInputTime(formData.waktuMulai),
          waktuSelesai: fromInputTime(formData.waktuSelesai),
          statusBooking: formData.statusBooking,
          ...buildLayananExtras(),
        };
        await bookingApi.create(payload);
        const isWalkInToday = formData.channelBooking === 'WALK_IN'
          && (!formData.tanggalBooking || formData.tanggalBooking.startsWith(new Date().toISOString().slice(0, 10)));
        showSuccess(isWalkInToday
          ? 'Booking ditambahkan & antrian otomatis dibuat (walk-in hari ini).'
          : 'Booking ditambahkan. Antrian akan dibuat saat customer check-in.');
        resetForm();
        await loadBooking(1);
      }
    } catch (err: any) {
      const msg: string = err.message || '';
      if (!editingBooking && msg.startsWith('422')) {
        pendingPayloadRef.current = {
          pelangganId: Number(formData.pelangganId),
          channelBooking: formData.channelBooking,
          tanggalBooking: fromInputDateTime(formData.tanggalBooking),
          waktuMulai: fromInputTime(formData.waktuMulai),
          waktuSelesai: fromInputTime(formData.waktuSelesai),
          statusBooking: formData.statusBooking,
          ...buildLayananExtras(),
        };
        setQuotaWarning(msg.replace(/^422\s*/, ''));
      } else {
        showError(msg || 'Terjadi kesalahan');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmOverrideQuota = async () => {
    if (!pendingPayloadRef.current) return;
    setIsSubmitting(true);
    try {
      await bookingApi.create({ ...pendingPayloadRef.current, overrideWalkIn: true });
      const isWalkInToday = pendingPayloadRef.current.channelBooking === 'WALK_IN'
        && (!pendingPayloadRef.current.tanggalBooking
          || pendingPayloadRef.current.tanggalBooking.startsWith(new Date().toISOString().slice(0, 10)));
      showSuccess(isWalkInToday
        ? 'Booking ditambahkan & antrian otomatis dibuat (walk-in hari ini, melebihi kuota).'
        : 'Booking ditambahkan (melebihi kuota walk-in). Antrian dibuat saat check-in.');
      pendingPayloadRef.current = null;
      setQuotaWarning(null);
      resetForm();
      await loadBooking(1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckin = async (item: Booking) => {
    if (!confirm(`Check-in booking ini? Antrian baru akan dibuat untuk tanggal ${formatTanggal(item.tanggalBooking)}.`)) return;
    try {
      let lat: number | undefined;
      let lng: number | undefined;
      if (item.kodeCabang) {
        try {
          const res = await cabangApi.search(item.kodeCabang);
          const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
          const cabang = Array.isArray(items)
            ? items.find((c: any) => c.kode_cabang === item.kodeCabang)
            : null;
          lat = cabang?.latitude ?? undefined;
          lng = cabang?.longitude ?? undefined;
        } catch {
          // lookup gagal — lanjut checkin tanpa koordinat, backend akan menolak
          // hanya jika cabang memang mewajibkan geofence
        }
      }
      await bookingApi.checkin(item.id, lat, lng);
      showSuccess('Booking berhasil di-checkin. Antrian dibuat.');
      await loadBooking(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal check-in booking');
    }
  };

  // ─── Print ──────────────────────────────────────────────────────────────────

  const buildTicketData = (item: Booking): AntrianTicketData => ({
    nomorAntrian: item.nomorAntrian || '-',
    merchant: {
      nama: item.namaCabang || 'Booking Service',
      alamat: item.alamatCabang || undefined,
      telepon: item.teleponCabang || undefined,
    },
    namaPelanggan: item.namaPelanggan || undefined,
    tanggal: item.tanggalBooking || undefined,
    statusLabel: item.statusBooking,
    extraRows: [
      ...(item.waktuMulai ? [{ label: 'Jam Mulai:', value: formatJam(item.waktuMulai) }] : []),
      ...(item.waktuSelesai ? [{ label: 'Jam Selesai:', value: formatJam(item.waktuSelesai) }] : []),
    ],
    footer_lines: [
      'Mohon hadir sesuai jadwal',
      'booking yang telah ditentukan.',
      'Terima kasih',
    ],
  });

  const printBookingHTML = (item: Booking) => {
    const w = window.open('', '_blank', 'width=400,height=600');
    if (!w) {
      showError('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.');
      return;
    }

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Booking ${item.nomorAntrian || item.id}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', monospace;
      width: 72mm;
      margin: 0 auto;
      padding: 8px 4px;
      color: #000;
      font-size: 11px;
      line-height: 1.4;
    }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .uppercase { text-transform: uppercase; }
    hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
    .nomor {
      font-size: 56px;
      font-weight: bold;
      letter-spacing: 4px;
      margin: 8px 0;
      line-height: 1;
    }
    .label { font-size: 10px; color: #555; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; }
    .row span:last-child { text-align: right; word-break: break-word; }
    .footer { margin-top: 10px; font-size: 10px; }
  </style>
</head>
<body>
  <div class="center bold uppercase">${item.namaCabang || 'Booking Service'}</div>
  ${item.kodeCabang ? `<div class="center label">Kode: ${item.kodeCabang}</div>` : ''}
  ${item.alamatCabang ? `<div class="center label">${item.alamatCabang}</div>` : ''}
  ${item.teleponCabang ? `<div class="center label">Telp: ${item.teleponCabang}</div>` : ''}
  <hr />
  <div class="center label">NOMOR ANTRIAN</div>
  <div class="center nomor">${item.nomorAntrian || '-'}</div>
  <hr />
  <div class="row"><span>Tanggal Booking</span><span class="bold">${formatTanggal(item.tanggalBooking)}</span></div>
  ${item.namaPelanggan ? `<div class="row"><span>Pelanggan</span><span>${item.namaPelanggan}</span></div>` : ''}
  ${item.waktuMulai ? `<div class="row"><span>Jam Mulai</span><span>${formatJam(item.waktuMulai)}</span></div>` : ''}
  ${item.waktuSelesai ? `<div class="row"><span>Jam Selesai</span><span>${formatJam(item.waktuSelesai)}</span></div>` : ''}
  <div class="row"><span>Status</span><span>${item.statusBooking}</span></div>
  <hr />
  <div class="center footer">Mohon hadir sesuai jadwal<br/>booking yang telah ditentukan.</div>
  <div class="center footer bold" style="margin-top:6px">Terima kasih</div>
  <script>
    window.onload = function() {
      window.focus();
      window.print();
      setTimeout(function(){ window.close(); }, 300);
    };
  </script>
</body>
</html>`;

    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const handlePrint = (item: Booking) => {
    if (!printer.defaultPrinter) {
      showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.');
      return;
    }
    printer.executePrint(
      async () => buildAntrianTicketBytes(buildTicketData(item)),
      () => printBookingHTML(item),
      { successMessage: 'Tiket booking dicetak' },
    );
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await bookingApi.delete(deleteConfirmId);
      showSuccess('Booking berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        bookingList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadBooking(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus booking');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Booking Service</h1>
              <p className="text-gray-600">
                Kelola jadwal booking pelanggan. Antrian dibuat saat customer check-in (atau otomatis untuk walk-in hari ini).
              </p>
            </div>
            {canCreate && (
              <button
                onClick={() => {
                  setEditingBooking(null);
                  setFormData({
                    pelangganId: '',
                    tanggalBooking: '',
                    waktuMulai: '',
                    waktuSelesai: '',
                    statusBooking: 'BOOKED',
                    channelBooking: 'ONLINE',
                  });
                  setPelangganSearch('');
                  setShowModal(true);
                }}
                className="btn-primary flex items-center"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Booking
              </button>
            )}
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari kode booking, nomor antrian, atau nama pelanggan..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="">Semua Status</option>
              {STATUS_OPTIONS.map(s => (
                <option key={s} value={s}>{s}</option>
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

          {/* ── Mini Calendar (booking per hari) ── */}
          {(() => {
            const firstDay = new Date(calYear, calMonth, 1);
            const lastDay = new Date(calYear, calMonth + 1, 0);
            const startDow = firstDay.getDay();
            const isoStart = startDow === 0 ? 7 : startDow;
            const summaryByDate: Record<string, DailySummary> = {};
            dailySummary.forEach(s => { summaryByDate[s.tanggal] = s; });
            const todayStr = toDateStr(now.getFullYear(), now.getMonth(), now.getDate());

            const cells: React.ReactNode[] = [];
            for (let i = 0; i < isoStart - 1; i++) {
              cells.push(<div key={`pad-${i}`} />);
            }
            for (let d = 1; d <= lastDay.getDate(); d++) {
              const dateStr = toDateStr(calYear, calMonth, d);
              const s = summaryByDate[dateStr];
              const isSelected = selectedDate === dateStr;
              const isToday = dateStr === todayStr;
              cells.push(
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      setSelectedDate(null);
                      setStartDate('');
                      setEndDate('');
                    } else {
                      setSelectedDate(dateStr);
                      setStartDate(dateStr);
                      setEndDate(dateStr);
                    }
                  }}
                  className={`relative aspect-square rounded-xl flex flex-col items-center justify-center text-xs transition-all border
                    ${isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                      : s && s.total > 0
                        ? 'bg-white border-gray-200 hover:border-indigo-300 hover:bg-indigo-50'
                        : 'bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200'}
                    ${isToday && !isSelected ? 'ring-2 ring-indigo-400' : ''}
                  `}
                >
                  <span className={`font-semibold leading-none mb-0.5 ${isSelected ? 'text-white' : 'text-gray-800'}`}>{d}</span>
                  {s && s.total > 0 && !isSelected && (
                    <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                      {s.online > 0 && (
                        <span className="inline-block bg-sky-400 text-white text-[8px] font-bold leading-none px-1 rounded-full">
                          {s.online}
                        </span>
                      )}
                      {s.walkIn > 0 && (
                        <span className="inline-block bg-amber-400 text-white text-[8px] font-bold leading-none px-1 rounded-full">
                          {s.walkIn}
                        </span>
                      )}
                      {s.frontdesk > 0 && (
                        <span className="inline-block bg-purple-400 text-white text-[8px] font-bold leading-none px-1 rounded-full">
                          {s.frontdesk}
                        </span>
                      )}
                    </div>
                  )}
                  {s && s.total > 0 && isSelected && (
                    <span className="text-[9px] text-indigo-100 leading-none">{s.total} booking</span>
                  )}
                </button>
              );
            }

            return (
              <div className="card">
                {/* Nav */}
                <div className="flex items-center justify-between mb-3">
                  <button
                    onClick={() => {
                      if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                      else setCalMonth(m => m - 1);
                    }}
                    className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
                  >←</button>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900">{MONTH_NAMES[calMonth]} {calYear}</span>
                    {selectedDate && (
                      <button
                        onClick={() => { setSelectedDate(null); setStartDate(''); setEndDate(''); }}
                        className="text-xs text-indigo-600 hover:text-indigo-800 underline"
                      >
                        Reset filter
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                      else setCalMonth(m => m + 1);
                    }}
                    className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
                  >→</button>
                </div>

                {/* Day headers */}
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {HARI_LABELS_SHORT.map(h => (
                    <div key={h} className="text-center text-[10px] font-semibold text-gray-400 uppercase py-0.5">{h}</div>
                  ))}
                </div>

                {/* Cells */}
                <div className="grid grid-cols-7 gap-1">{cells}</div>

                {/* Legend */}
                <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-gray-500">
                  <div className="flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full bg-sky-400 inline-block"></span> Online
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full bg-amber-400 inline-block"></span> Walk-in
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full bg-purple-400 inline-block"></span> Frontdesk
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-3 h-3 rounded-full bg-indigo-400 inline-block ring-1 ring-indigo-400 ring-offset-1"></span> Hari ini
                  </div>
                  <span className="text-gray-400">· Klik tanggal untuk filter tabel</span>
                </div>
              </div>
            );
          })()}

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
                        <th className="table-header">No. Antrian</th>
                        <th className="table-header">Kode Booking</th>
                        <th className="table-header">Nama</th>
                        <th className="table-header">Email</th>
                        <th className="table-header">Tanggal Booking</th>
                        <th className="table-header">Channel</th>
                        <th className="table-header">Waktu Mulai</th>
                        <th className="table-header">Waktu Selesai</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {bookingList.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada booking yang ditemukan' : 'Belum ada data booking'}
                          </td>
                        </tr>
                      ) : (
                        bookingList.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <span className="text-lg font-bold text-gray-800 tabular-nums">
                                {item.nomorAntrian || '-'}
                              </span>
                            </td>
                            <td className="table-cell">
                              <span className="text-xs font-mono font-semibold text-indigo-700 uppercase tracking-wide">
                                {item.kodeBooking || '-'}
                              </span>
                            </td>
                            <td className="table-cell text-sm font-medium text-gray-900">
                              {item.namaPelanggan || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.emailPelanggan || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {formatTanggal(item.tanggalBooking)}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${channelBadgeClass(item.channelBooking)}`}>
                                {item.channelBooking || '-'}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-600 tabular-nums">
                              {formatJam(item.waktuMulai)}
                            </td>
                            <td className="table-cell text-sm text-gray-600 tabular-nums">
                              {formatJam(item.waktuSelesai)}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.statusBooking)}`}>
                                {item.statusBooking}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                {item.statusBooking === 'BOOKED' && (
                                  <button
                                    onClick={() => handleCheckin(item)}
                                    className="px-2 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                                    title="Check-in customer"
                                  >
                                    Check-in
                                  </button>
                                )}
                                <button
                                  onClick={() => handlePrint(item)}
                                  className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                  title="Cetak Booking"
                                >
                                  <PrinterIcon className="h-4 w-4" />
                                </button>
                                {hasBookingLayanan(item) && (
                                  <button
                                    onClick={() => setDetailBooking(item)}
                                    className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                    title="Detail layanan"
                                  >
                                    <EyeIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canUpdate && (
                                  <button
                                    onClick={() => handleEdit(item)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit"
                                  >
                                    <PencilIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canDelete && item.statusBooking !== 'CANCEL' && item.statusBooking !== 'DONE' && (
                                  <button
                                    onClick={() => setDeleteConfirmId(item.id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Batalkan"
                                  >
                                    <TrashIcon className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile view */}
                <div className="lg:hidden space-y-4">
                  {bookingList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada booking yang ditemukan' : 'Belum ada data booking'}
                    </div>
                  ) : (
                    bookingList.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <span className="text-2xl font-bold text-gray-800 tabular-nums leading-none">
                              {item.nomorAntrian || '-'}
                            </span>
                            <div>
                              <div className="text-xs text-gray-500">Kode Booking</div>
                              <div className="text-xs font-mono font-semibold text-indigo-700 uppercase tracking-wide">
                                {item.kodeBooking || '-'}
                              </div>
                              <div className="text-xs text-gray-500 mt-1">Pelanggan</div>
                              <div className="text-sm font-medium text-gray-900">{item.namaPelanggan || '-'}</div>
                              {item.emailPelanggan && (
                                <div className="text-xs text-gray-500 mt-0.5">{item.emailPelanggan}</div>
                              )}
                              <div className="text-xs text-gray-500 mt-1">Tanggal Booking</div>
                              <div className="text-sm font-medium text-gray-900">{formatTanggal(item.tanggalBooking)}</div>
                            </div>
                          </div>
                          <div className="flex space-x-1 items-center">
                            {item.statusBooking === 'BOOKED' && (
                              <button
                                onClick={() => handleCheckin(item)}
                                className="px-2 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                                title="Check-in"
                              >
                                Check-in
                              </button>
                            )}
                            <button onClick={() => handlePrint(item)} className="text-emerald-600 hover:bg-emerald-50 rounded-lg p-2 transition-colors" title="Cetak">
                              <PrinterIcon className="h-4 w-4" />
                            </button>
                            {hasBookingLayanan(item) && (
                              <button
                                onClick={() => setDetailBooking(item)}
                                className="text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg p-2 transition-colors"
                                title="Detail layanan"
                              >
                                <EyeIcon className="h-4 w-4" />
                              </button>
                            )}
                            {canUpdate && (
                              <button onClick={() => handleEdit(item)} className="text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors">
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            )}
                            {canDelete && item.statusBooking !== 'CANCEL' && item.statusBooking !== 'DONE' && (
                              <button onClick={() => setDeleteConfirmId(item.id)} className="text-red-600 hover:bg-red-50 rounded-lg p-2 transition-colors" title="Batalkan">
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2 mt-2 pt-2 border-t border-gray-50">
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Mulai:</span>
                            <span className="text-xs text-gray-900 tabular-nums">{formatJam(item.waktuMulai)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Selesai:</span>
                            <span className="text-xs text-gray-900 tabular-nums">{formatJam(item.waktuSelesai)}</span>
                          </div>
                          <div className="pt-2 flex flex-wrap gap-1">
                            <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.statusBooking)}`}>
                              {item.statusBooking}
                            </span>
                            {item.channelBooking && (
                              <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${channelBadgeClass(item.channelBooking)}`}>
                                {item.channelBooking}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <Pagination
                  currentPage={pagination.currentPage}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.totalItems}
                  hasNext={pagination.hasNext}
                  hasPrevious={pagination.hasPrevious}
                  onPageChange={loadBooking}
                />
              </>
            )}
          </div>
        </div>

        {/* ── Modal Tambah / Edit ── */}
        {showModal && (
          <Modal
            open
            onClose={resetForm}
            bare
            ariaLabel={editingBooking ? 'Edit Booking' : 'Tambah Booking'}
            contentClassName="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col"
          >
              {/* ── Header (purple) ───────────────────────────────────── */}
              <div className="bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white px-6 pt-5 pb-7 relative">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold opacity-90">
                    <CalendarIcon className="h-4 w-4" />
                    Booking Service
                  </div>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                    aria-label="Tutup"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold mt-4">
                  {editingBooking ? 'Edit Booking' : 'Tambah Booking'}
                </h2>
                <p className="text-sm text-indigo-100/90 mt-1">
                  {editingBooking
                    ? 'Perbarui jadwal & status booking pelanggan.'
                    : 'Sistem akan otomatis membuat nomor antrian baru.'}
                </p>
              </div>

              {/* ── Body ─────────────────────────────────────────────── */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="booking-form" onSubmit={handleSubmit} className="space-y-5">
                  {/* Info nomor antrian terkait (edit mode) */}
                  {editingBooking && editingBooking.nomorAntrian && (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-indigo-500 font-semibold">
                          Nomor Antrian Terkait
                        </div>
                        <div className="text-xl font-bold text-indigo-800 tabular-nums">
                          {editingBooking.nomorAntrian}
                        </div>
                      </div>
                      <ClockIcon className="h-7 w-7 text-indigo-300" />
                    </div>
                  )}

                  {/* Info pelanggan (edit mode — read-only) */}
                  {editingBooking && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                      <div className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mb-2">
                        Pelanggan
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="h-9 w-9 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                          {editingBooking.namaPelanggan?.charAt(0).toUpperCase() || '?'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-gray-900 truncate">
                            {editingBooking.namaPelanggan || '-'}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5 truncate">
                            {editingBooking.emailPelanggan || '-'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Pelanggan & Cabang — hanya saat tambah */}
                  {!editingBooking && (
                    <>
                      <div>
                        <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                          <UserCircleIcon className="h-4 w-4 text-indigo-500" />
                          Pelanggan <span className="text-red-500">*</span>
                        </label>

                        <div className="relative mb-2">
                          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Cari nama atau nomor HP pelanggan..."
                            className="input-field pl-10"
                            value={pelangganSearch}
                            onChange={e => setPelangganSearch(e.target.value)}
                          />
                        </div>

                        <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 max-h-56 overflow-y-auto bg-white">
                          {pelangganList.length === 0 ? (
                            <div className="text-center text-sm text-gray-500 py-6">
                              Tidak ada pelanggan ditemukan
                            </div>
                          ) : (
                            pelangganList.map(p => {
                              const selected = formData.pelangganId === p.id.toString();
                              return (
                                <button
                                  type="button"
                                  key={p.id}
                                  onClick={() =>
                                    setFormData(prev => ({ ...prev, pelangganId: p.id.toString() }))
                                  }
                                  className={`w-full text-left px-3 py-2.5 flex items-center gap-3 transition-colors ${selected
                                    ? 'bg-indigo-50 hover:bg-indigo-50'
                                    : 'hover:bg-gray-50'
                                    }`}
                                >
                                  <div
                                    className={`h-9 w-9 rounded-lg flex items-center justify-center font-bold text-sm ${selected
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-indigo-100 text-indigo-600'
                                      }`}
                                  >
                                    {p.nama_pelanggan?.charAt(0).toUpperCase() || '?'}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-semibold text-gray-900 truncate">
                                      {p.nama_pelanggan}
                                    </div>
                                    {p.no_hp && (
                                      <div className="text-xs text-gray-500 flex items-center gap-1">
                                        <PhoneIcon className="h-3 w-3" />
                                        {p.no_hp}
                                      </div>
                                    )}
                                  </div>
                                  {selected && (
                                    <span className="text-[10px] font-semibold uppercase tracking-wider bg-indigo-600 text-white px-2 py-0.5 rounded-full">
                                      Dipilih
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>

                    </>
                  )}

                  {/* Channel Booking */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                      Channel Booking <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {CHANNEL_OPTIONS.map(opt => {
                        const selected = formData.channelBooking === opt.value;
                        return (
                          <button
                            type="button"
                            key={opt.value}
                            onClick={() => setFormData(prev => ({ ...prev, channelBooking: opt.value }))}
                            className={`text-left px-3 py-2.5 rounded-xl border-2 transition-all ${selected
                              ? `${channelBadgeClass(opt.value)} border-current ring-2 ring-offset-1 ring-current/30`
                              : 'border-gray-200 hover:border-indigo-300 bg-white text-gray-700'
                              }`}
                          >
                            <div className="text-sm font-semibold">{opt.label}</div>
                            <div className={`text-[11px] mt-0.5 ${selected ? 'opacity-80' : 'text-gray-500'}`}>
                              {opt.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tanggal Booking */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                      <CalendarIcon className="h-4 w-4 text-indigo-500" />
                      Tanggal Booking
                    </label>
                    {editingBooking && editingBooking.antrianId != null ? (
                      <div className="input-field pl-10 w-full bg-gray-50 text-gray-500 cursor-not-allowed relative flex items-center">
                        <CalendarIcon className="absolute left-3 h-4 w-4 text-gray-400" />
                        <span className="pl-3">{formatTanggal(editingBooking.tanggalBooking)}</span>
                      </div>
                    ) : (
                      <div className="relative group">
                        <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-indigo-500 transition-colors z-10" />
                        <DatePicker
                          selected={stringToDate(formData.tanggalBooking)}
                          onChange={(date: Date | null) =>
                            setFormData(prev => ({ ...prev, tanggalBooking: dateToString(date) }))
                          }
                          showTimeSelect
                          timeIntervals={15}
                          timeCaption="Jam"
                          dateFormat="dd MMM yyyy, HH:mm"
                          placeholderText="Pilih tanggal & jam booking"
                          isClearable
                          minDate={new Date()}
                          filterDate={(d: Date) => {
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            const cmp = new Date(d);
                            cmp.setHours(0, 0, 0, 0);
                            return cmp.getTime() >= today.getTime();
                          }}
                          className="input-field pl-10 w-full bg-white border-gray-200 hover:border-indigo-400 focus:border-indigo-500 transition-all shadow-sm"
                          wrapperClassName="w-full"
                        />
                      </div>
                    )}
                    {!editingBooking && (
                      <p className="text-xs text-gray-500 mt-1.5">
                        Kosongkan untuk memakai waktu saat ini.
                      </p>
                    )}
                    {editingBooking && editingBooking.antrianId != null && (
                      <p className="text-xs text-amber-600 mt-1.5">
                        Tanggal booking tidak dapat diubah karena antrian sudah dibuat.
                      </p>
                    )}
                  </div>

                  {/* Waktu Mulai & Selesai */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                      <ClockIcon className="h-4 w-4 text-indigo-500" />
                      Estimasi Pengerjaan
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <label className="absolute -top-2 left-2 px-1 bg-white text-[10px] font-semibold text-gray-500 z-10 uppercase tracking-wider">
                          Mulai
                        </label>
                        <div className="relative group">
                          <ClockIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-indigo-500 transition-colors z-10" />
                          <DatePicker
                            selected={timeStringToDate(formData.waktuMulai)}
                            onChange={(date: Date | null) =>
                              setFormData(prev => ({ ...prev, waktuMulai: dateToTimeString(date) }))
                            }
                            showTimeSelect
                            showTimeSelectOnly
                            timeIntervals={15}
                            timeCaption="Jam"
                            dateFormat="HH:mm"
                            placeholderText="Jam mulai"
                            isClearable
                            className="input-field pl-10 w-full text-xs md:text-sm bg-white border-gray-200 hover:border-indigo-400 focus:border-indigo-500 transition-all shadow-sm"
                            wrapperClassName="w-full"
                          />
                        </div>
                      </div>

                      <div className="text-gray-400 font-medium">
                        <div className="h-[1px] w-3 bg-gray-300"></div>
                      </div>

                      <div className="relative flex-1">
                        <label className="absolute -top-2 left-2 px-1 bg-white text-[10px] font-semibold text-gray-500 z-10 uppercase tracking-wider">
                          Selesai
                        </label>
                        <div className="relative group">
                          <ClockIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-indigo-500 transition-colors z-10" />
                          <DatePicker
                            selected={timeStringToDate(formData.waktuSelesai)}
                            onChange={(date: Date | null) =>
                              setFormData(prev => ({ ...prev, waktuSelesai: dateToTimeString(date) }))
                            }
                            showTimeSelect
                            showTimeSelectOnly
                            timeIntervals={15}
                            timeCaption="Jam"
                            dateFormat="HH:mm"
                            placeholderText="Jam selesai"
                            isClearable
                            className="input-field pl-10 w-full text-xs md:text-sm bg-white border-gray-200 hover:border-indigo-400 focus:border-indigo-500 transition-all shadow-sm"
                            wrapperClassName="w-full"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Keluhan */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                      Keluhan
                    </label>
                    <AutoGrowTextarea
                      className="w-full px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all placeholder:text-gray-400"
                      rows={2}
                      placeholder="Keluhan yang dirasakan pelanggan..."
                      value={keluhan}
                      onChange={e => setKeluhan(e.target.value)}
                    />
                  </div>

                  {/* Daftar Layanan */}
                  <div className="border border-gray-100 rounded-xl p-4 bg-gray-50/30">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <p className="text-xs font-black text-gray-800 tracking-widest uppercase">Daftar Layanan</p>
                        <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full uppercase tracking-wider">
                          {formLayanan.length} item
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLayananSearch('');
                          setShowLayananModal(true);
                          loadLayananOptions('');
                        }}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95"
                      >
                        <PlusIcon className="h-4 w-4" /> Tambah Layanan
                      </button>
                    </div>
                    {formLayanan.length === 0 ? (
                      <div className="border-[1.5px] border-dashed border-gray-200 bg-white rounded-xl py-8 flex flex-col items-center">
                        <p className="text-sm font-medium text-gray-400">Belum ada layanan yang ditambahkan</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {formLayanan.map((l, idx) => (
                          <div
                            key={`${l.layananId}-${idx}`}
                            className="flex items-center justify-between p-3 bg-white border border-gray-100 rounded-xl shadow-sm group"
                          >
                            <div>
                              <p className="font-bold text-gray-900 text-sm">{l.namaLayanan}</p>
                              <div className="flex flex-wrap gap-2 mt-1">
                                {l.kodeLayanan && (
                                  <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                                    {l.kodeLayanan}
                                  </span>
                                )}
                                {!!l.durasi && (
                                  <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                                    {formatDurasi(l.durasi)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-bold text-indigo-600 text-sm">{formatCurrency(l.hargaLayanan)}</span>
                              <button
                                type="button"
                                onClick={() => setFormLayanan(prev => prev.filter((_, i) => i !== idx))}
                                className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                title="Hapus layanan"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                        <div className="pt-3 border-t border-dashed border-gray-200 space-y-2 px-1">
                          {estimasiPengerjaan > 0 && (
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Estimasi Durasi</span>
                              <span className="font-bold text-gray-600 text-sm">{formatDurasi(estimasiPengerjaan)}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Subtotal Layanan</span>
                            <span className="font-black text-indigo-600 text-base">{formatCurrency(subtotalLayanan)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Status */}
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                      Status Booking
                    </label>
                    {/* BOOKED & CHECKIN hanya ditampilkan sebagai info, tidak bisa dipilih manual */}
                    {(formData.statusBooking === 'BOOKED' || formData.statusBooking === 'CHECKIN') && (
                      <div className="mb-3 flex items-center gap-2 p-2.5 rounded-lg bg-gray-50 border border-gray-200">
                        <span className="text-xs text-gray-500">Status saat ini:</span>
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClass(formData.statusBooking)}`}>
                          {formData.statusBooking}
                        </span>
                        <span className="text-xs text-gray-400">(diatur sistem)</span>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      {(['NO_SHOW', 'DONE', 'CANCEL'] as const).map(s => {
                        const selected = formData.statusBooking === s;
                        return (
                          <button
                            type="button"
                            key={s}
                            onClick={() => setFormData(prev => ({ ...prev, statusBooking: s }))}
                            className={`px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                              selected
                                ? `${statusBadgeClass(s)} border-current ring-2 ring-offset-1 ring-current/30`
                                : 'border-gray-200 text-gray-600 hover:border-indigo-300'
                            }`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </form>
              </div>

              {/* ── Footer ───────────────────────────────────────────── */}
              <div className="border-t border-gray-200 bg-gray-50 px-6 py-4">
                <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="btn-secondary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    form="booking-form"
                    className="btn-primary w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingBooking
                        ? 'Perbarui Booking'
                        : 'Buat Booking'}
                  </button>
                </div>
              </div>
          </Modal>
        )}

        {/* ── Modal Picker Layanan ── */}
        <Modal
          open={showLayananModal}
          onClose={() => { setShowLayananModal(false); setLayananSearch(''); }}
          ariaLabel="Pilih Layanan"
          contentClassName="max-w-lg max-h-[85vh] overflow-hidden flex flex-col p-0 rounded-2xl shadow-2xl"
        >
          <div className="p-4 border-b border-gray-100 bg-white sticky top-0 z-10">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-gray-900">Pilih Layanan</h3>
              <button
                type="button"
                onClick={() => { setShowLayananModal(false); setLayananSearch(''); }}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Tutup"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Cari layanan..."
                className="input-field pl-10 w-full"
                value={layananSearch}
                onChange={e => setLayananSearch(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {layananLoading ? (
              <div className="flex flex-col items-center justify-center py-10">
                <div className="w-8 h-8 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin mb-2" />
                <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Mencari layanan...</p>
              </div>
            ) : layananOptions.length === 0 ? (
              <p className="text-center py-8 text-gray-400 text-sm">Tidak ada layanan ditemukan</p>
            ) : (
              layananOptions.map(l => {
                const alreadyAdded = formLayanan.some(fl => fl.layananId === l.id);
                return (
                  <div
                    key={l.id}
                    className={`p-4 border rounded-xl transition-all ${
                      alreadyAdded ? 'border-green-200 bg-green-50' : 'border-gray-100 hover:border-indigo-100 hover:bg-indigo-50/30'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <p className="font-bold text-gray-900 text-sm">{l.namaLayanan}</p>
                        {l.kodeLayanan && (
                          <p className="text-[10px] font-mono text-gray-400">{l.kodeLayanan}</p>
                        )}
                        <p className="text-sm font-bold text-indigo-600 mt-0.5">{formatCurrency(l.hargaLayanan)}</p>
                        {!!l.durasi && (
                          <p className="text-[11px] font-medium text-gray-400 mt-0.5">{formatDurasi(l.durasi)}</p>
                        )}
                      </div>
                      {alreadyAdded ? (
                        <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full uppercase shrink-0">
                          Ditambahkan
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddLayanan(l)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shrink-0 transition-colors"
                        >
                          Tambah
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Modal>

        {/* ── Modal Peringatan Kuota Walk-in ── */}
        <Modal
          open={quotaWarning !== null}
          onClose={() => setQuotaWarning(null)}
          ariaLabel="Kuota Walk-in Penuh"
          contentClassName="max-w-sm"
        >
          <div className="flex items-start gap-3 mb-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 text-xl font-bold">
              ⚠
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Kuota Walk-in Penuh</h2>
              <p className="text-gray-600 mt-1 text-sm">{quotaWarning}</p>
            </div>
          </div>
          <div className="flex justify-end space-x-3">
            <button
              onClick={() => { setQuotaWarning(null); pendingPayloadRef.current = null; }}
              className="btn-secondary"
              disabled={isSubmitting}
            >
              Batal
            </button>
            <button
              onClick={handleConfirmOverrideQuota}
              className="px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 font-medium"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Menyimpan...' : 'Tetap Booking'}
            </button>
          </div>
        </Modal>

        {/* ── Modal Konfirmasi Hapus ── */}
        <Modal
          open={deleteConfirmId !== null}
          onClose={() => setDeleteConfirmId(null)}
          ariaLabel="Konfirmasi Hapus"
          contentClassName="max-w-sm"
        >
          <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
          <p className="text-gray-600 mb-6">
            Apakah Anda yakin ingin menghapus booking ini? Tindakan ini tidak dapat dibatalkan.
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
        </Modal>

        {/* ── Modal Detail Booking (Layanan) ── */}
        {detailBooking && (
          <Modal
            open
            onClose={() => setDetailBooking(null)}
            overlayClassName="animate-fade-in"
            ariaLabel="Detail Booking"
            contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-2xl shadow-2xl"
          >
            <div className="p-6 bg-gradient-to-br from-indigo-600 to-violet-700 text-white sticky top-0 z-20">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">Detail Booking</h2>
                  <p className="text-indigo-200 text-xs font-mono mt-1 uppercase tracking-widest">
                    {detailBooking.kodeBooking || detailBooking.nomorAntrian || `#${detailBooking.id}`}
                  </p>
                </div>
                <button
                  onClick={() => setDetailBooking(null)}
                  className="text-indigo-200 hover:text-white transition-colors bg-white/10 p-2 rounded-lg"
                  aria-label="Tutup"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${statusBadgeClass(detailBooking.statusBooking)}`}>
                  {detailBooking.statusBooking}
                </span>
                {detailBooking.channelBooking && (
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${channelBadgeClass(detailBooking.channelBooking)}`}>
                    {detailBooking.channelBooking}
                  </span>
                )}
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Pelanggan</p>
                    <p className="font-medium text-slate-800">{detailBooking.namaPelanggan || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Email</p>
                    <p className="font-medium text-slate-800 break-all">{detailBooking.emailPelanggan || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Tanggal Booking</p>
                    <p className="font-medium text-slate-800">{formatTanggal(detailBooking.tanggalBooking)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">No. Antrian</p>
                    <p className="font-bold text-slate-800 tabular-nums">{detailBooking.nomorAntrian || '-'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Waktu Mulai</p>
                    <p className="font-medium text-slate-800 tabular-nums">{formatJam(detailBooking.waktuMulai)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Waktu Selesai</p>
                    <p className="font-medium text-slate-800 tabular-nums">{formatJam(detailBooking.waktuSelesai)}</p>
                  </div>
                  {detailBooking.namaCabang && (
                    <div className="sm:col-span-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Cabang</p>
                      <p className="font-medium text-slate-800">{detailBooking.namaCabang}</p>
                    </div>
                  )}
                </div>
                {detailBooking.keluhan && (
                  <div className="flex flex-col gap-1 pt-3 border-t border-slate-200/60">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Keluhan</p>
                    <p className="text-sm text-slate-600 font-medium italic">&quot;{detailBooking.keluhan}&quot;</p>
                  </div>
                )}
              </div>

              {detailBooking.layananItems && detailBooking.layananItems.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <div className="w-8 h-[1px] bg-gray-200"></div> Layanan
                  </h4>
                  <div className="space-y-2">
                    {detailBooking.layananItems.map((l, idx) => (
                      <div
                        key={`${l.layananId}-${idx}`}
                        className="flex justify-between items-center p-4 bg-white border border-gray-100 rounded-xl shadow-sm"
                      >
                        <div>
                          <p className="font-bold text-gray-900">{l.namaLayanan}</p>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {l.kodeLayanan && (
                              <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                                {l.kodeLayanan}
                              </span>
                            )}
                            {!!l.durasi && (
                              <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded tracking-tighter">
                                {formatDurasi(l.durasi)}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="font-bold text-gray-700">{formatCurrency(l.hargaLayanan)}</span>
                      </div>
                    ))}
                    {(() => {
                      const totalHarga = detailBooking.layananItems!.reduce((sum, l) => sum + (l.hargaLayanan || 0), 0);
                      const totalDurasi = detailBooking.layananItems!.reduce((sum, l) => sum + (l.durasi ?? 0), 0);
                      return (
                        <div className="border border-indigo-100 bg-indigo-50/50 rounded-xl p-4 space-y-2 mt-2">
                          {totalDurasi > 0 && (
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Estimasi Durasi</span>
                              <span className="font-bold text-indigo-700">{formatDurasi(totalDurasi)}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Total Estimasi Harga</span>
                            <span className="font-bold text-indigo-700 text-base">{formatCurrency(totalHarga)}</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex justify-end">
              <button onClick={() => setDetailBooking(null)} className="btn-secondary px-8 shadow-sm">
                Tutup
              </button>
            </div>
          </Modal>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
