'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { antrianApi, loketApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  PrinterIcon,
  PhoneIcon,
  XMarkIcon,
  ClockIcon,
  ExclamationCircleIcon,
  WhatsAppIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import { buildAntrianTicketBytes, type AntrianTicketData } from '@/lib/thermal-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';
import { buildAntrianMessage } from '@/lib/whatsapp';
import WhatsAppModal from '@/components/WhatsAppModal';

// ─── Types ───────────────────────────────────────────────────────────────────

type AntrianStatus = 'WAITING' | 'CALLING' | 'ON_PROGRESS' | 'DONE' | 'SKIPPED' | 'CANCEL';

interface Antrian {
  id: number;
  nomorAntrian: string;
  statusAntrian: string;
  tanggalAntrian: string;
  pelangganId: number;
  namaPelanggan: string;
  noHpPelanggan: string;
  cabangId: number | null;
  kodeCabang: string | null;
  namaCabang: string | null;
  alamatCabang: string | null;
  teleponCabang: string | null;
  loketId: number | null;
  nomorLoket: number | null;
  createdAt: string;
  updatedAt: string | null;
}

interface LoketOption {
  id: number;
  nomor_loket: number;
}

interface CurrentServing {
  id: number;
  nomorAntrian: string;
  statusAntrian: string;
  namaPelanggan: string | null;
  nomorLoket: number | null;
}

interface QueueInfo {
  id: number;
  nomorAntrian: string;
  statusAntrian: string;
  tanggalAntrian: string;
  pelangganId: number | null;
  namaPelanggan: string | null;
  noHpPelanggan: string | null;
  cabangId: number | null;
  namaCabang: string | null;
  currentServing: CurrentServing | null;
  peopleAhead: number;
  totalActiveToday: number;
}

const STATUS_OPTIONS: { value: AntrianStatus; label: string }[] = [
  { value: 'WAITING', label: 'Waiting' },
  { value: 'CALLING', label: 'Calling' },
  { value: 'ON_PROGRESS', label: 'On Progress' },
  { value: 'DONE', label: 'Done' },
  { value: 'SKIPPED', label: 'Skipped' },
  { value: 'CANCEL', label: 'Cancel' },
];

const LEFT_STATUSES = new Set(['CALLING', 'ON_PROGRESS']);
const CENTER_STATUSES = new Set(['WAITING']);

function statusBadgeClass(status: string) {
  switch (status) {
    case 'WAITING': return 'bg-blue-100 text-blue-700';
    case 'CALLING': return 'bg-amber-100 text-amber-700 animate-pulse';
    case 'ON_PROGRESS': return 'bg-indigo-100 text-indigo-700';
    case 'DONE': return 'bg-green-100 text-green-700';
    case 'SKIPPED': return 'bg-orange-100 text-orange-700';
    case 'CANCEL': return 'bg-gray-100 text-gray-600';
    case '1': return 'bg-green-100 text-green-700';
    case '0': return 'bg-gray-100 text-gray-600';
    default: return 'bg-gray-100 text-gray-600';
  }
}

function statusLabel(status: string) {
  if (status === '1') return 'Aktif (legacy)';
  if (status === '0') return 'Nonaktif (legacy)';
  return status;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTanggal(iso: string) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatTanggalShort(iso: string) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function localISODate(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function todayISO() {
  return localISODate(new Date());
}

function yesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localISODate(d);
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AntrianPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('ANTRIAN_CREATE');
  const canUpdate = hasPermission('ANTRIAN_UPDATE');
  const canDelete = hasPermission('ANTRIAN_DELETE');

  // Today's kanban
  const [todayList, setTodayList] = useState<Antrian[]>([]);
  const [todayLoading, setTodayLoading] = useState(true);

  // History (manual)
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyList, setHistoryList] = useState<Antrian[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | AntrianStatus>('');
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

  // Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingAntrian, setEditingAntrian] = useState<Antrian | null>(null);
  const [formData, setFormData] = useState({
    pelangganId: '',
    statusAntrian: 'WAITING' as AntrianStatus,
    loketId: '' as string,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Loket options for CALLING (per cabang of edited antrian)
  const [loketList, setLoketList] = useState<LoketOption[]>([]);
  const [loketLoading, setLoketLoading] = useState(false);

  // QueueInfo modal
  const [queueInfoOpen, setQueueInfoOpen] = useState(false);
  const [queueInfo, setQueueInfo] = useState<QueueInfo | null>(null);
  const [queueInfoLoading, setQueueInfoLoading] = useState(false);
  const [queueInfoError, setQueueInfoError] = useState('');

  // Delete confirm
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Carryover warning
  const [carryoverList, setCarryoverList] = useState<Antrian[]>([]);
  const [carryoverOpen, setCarryoverOpen] = useState(false);
  const [carryoverChecking, setCarryoverChecking] = useState(false);
  const [carryoverProcessing, setCarryoverProcessing] = useState(false);

  // Printer thermal (hook bersama — konfigurasi global dari menu Pengaturan Printer)
  const printer = useThermalPrinter();


  // ─── Load Today (auto) ──────────────────────────────────────────────────────

  const loadToday = useCallback(async () => {
    try {
      setTodayLoading(true);
      const today = todayISO();
      const res = await antrianApi.getAll({
        startDate: today,
        endDate: today,
        perPage: 200,
        page: 1,
      });
      const items: Antrian[] = (res as any)?.data?.data ?? [];
      setTodayList(Array.isArray(items) ? items : []);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat antrian hari ini');
    } finally {
      setTodayLoading(false);
    }
  }, []);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  // ─── Manual carryover check ─────────────────────────────────────────────────

  const handleCheckCarryover = async () => {
    setCarryoverChecking(true);
    try {
      const res = await antrianApi.getAll({
        status: 'ON_PROGRESS',
        endDate: yesterdayISO(),
        perPage: 100,
        page: 1,
      });
      const items: Antrian[] = (res as any)?.data?.data ?? [];
      const today = todayISO();
      const overdue = items.filter(it => {
        const d = it.tanggalAntrian?.slice(0, 10);
        return d && d < today;
      });
      if (overdue.length > 0) {
        setCarryoverList(overdue);
        setCarryoverOpen(true);
      } else {
        showSuccess('Tidak ada antrian tertunda dari hari sebelumnya');
      }
    } catch (err: any) {
      showError(err.message || 'Gagal mengecek antrian tertunda');
    } finally {
      setCarryoverChecking(false);
    }
  };

  // ─── Load History (manual) ──────────────────────────────────────────────────

  const loadHistory = useCallback(async (page = 1) => {
    try {
      setHistoryLoading(true);
      const res = await antrianApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: Antrian[] = resData?.data ?? [];
      setHistoryList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
      setHistoryLoaded(true);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat data antrian');
    } finally {
      setHistoryLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, startDate, endDate, pagination.perPage]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // Auto reload history when filters change — only if history is open & already loaded
  useEffect(() => {
    if (historyOpen && historyLoaded) {
      loadHistory(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, startDate, endDate]);

  const refreshAll = useCallback(async () => {
    await loadToday();
    if (historyOpen && historyLoaded) {
      await loadHistory(pagination.currentPage);
    }
  }, [loadToday, loadHistory, historyOpen, historyLoaded, pagination.currentPage]);

  const toggleHistory = () => {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next && !historyLoaded) {
      loadHistory(1);
    }
  };

  // ─── Carryover process ──────────────────────────────────────────────────────

  const processCarryover = async () => {
    if (carryoverList.length === 0) return;
    setCarryoverProcessing(true);
    try {
      for (const old of carryoverList) {
        await antrianApi.create({
          pelangganId: old.pelangganId,
          statusAntrian: 'ON_PROGRESS',
        });
        await antrianApi.update({
          id: old.id,
          pelangganId: old.pelangganId,
          statusAntrian: 'DONE',
        });
      }
      const count = carryoverList.length;
      setCarryoverList([]);
      setCarryoverOpen(false);
      showSuccess(`${count} antrian tertunda berhasil dipindahkan ke hari ini`);
      await refreshAll();
    } catch (err: any) {
      showError(err.message || 'Gagal memproses antrian tertunda');
    } finally {
      setCarryoverProcessing(false);
    }
  };

  const cancelCarryover = () => {
    setCarryoverOpen(false);
    setCarryoverList([]);
  };

  // ─── Edit form ──────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ pelangganId: '', statusAntrian: 'WAITING', loketId: '' });
    setEditingAntrian(null);
    setLoketList([]);
    setShowModal(false);
  };

  const loadLoketForCabang = useCallback(async (cabangId: number | null) => {
    if (!cabangId) {
      setLoketList([]);
      return;
    }
    setLoketLoading(true);
    try {
      const res = await loketApi.getByCabang(cabangId);
      const items: LoketOption[] = (res as any)?.data ?? [];
      setLoketList(Array.isArray(items) ? items : []);
    } catch {
      setLoketList([]);
    } finally {
      setLoketLoading(false);
    }
  }, []);

  const handleEdit = (item: Antrian) => {
    setEditingAntrian(item);
    const isNewStatus = STATUS_OPTIONS.some(s => s.value === item.statusAntrian);
    setFormData({
      pelangganId: item.pelangganId?.toString() ?? '',
      statusAntrian: (isNewStatus ? item.statusAntrian : 'WAITING') as AntrianStatus,
      loketId: item.loketId != null ? String(item.loketId) : '',
    });
    setShowModal(true);
    loadLoketForCabang(item.cabangId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAntrian) return;

    if (formData.statusAntrian === 'CALLING' && !formData.loketId) {
      showError('Nomor loket wajib dipilih saat status Calling');
      return;
    }

    setIsSubmitting(true);

    try {
      await antrianApi.update({
        id: editingAntrian.id,
        pelangganId: Number(formData.pelangganId),
        statusAntrian: formData.statusAntrian,
        loketId: formData.loketId ? Number(formData.loketId) : undefined,
      });
      showSuccess('Antrian berhasil diperbarui');
      resetForm();
      await refreshAll();
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Panggil Ulang ──────────────────────────────────────────────────────────

  const handleRecall = async (item: Antrian) => {
    try {
      await antrianApi.recall(item.id);
      showSuccess(`Memanggil ulang antrian ${item.nomorAntrian}`);
    } catch (err: any) {
      showError(err.message || 'Gagal memanggil ulang antrian');
    }
  };

  // ─── Queue Info ─────────────────────────────────────────────────────────────

  const handleShowQueueInfo = async (item: Antrian) => {
    setQueueInfoOpen(true);
    setQueueInfo(null);
    setQueueInfoError('');
    setQueueInfoLoading(true);
    try {
      const res = await antrianApi.getQueueInfo(item.id);
      const data = (res as any)?.data as QueueInfo | undefined;
      if (data) {
        setQueueInfo(data);
      } else {
        setQueueInfoError((res as any)?.message || 'Gagal memuat info antrian');
      }
    } catch (err: any) {
      setQueueInfoError(err.message || 'Gagal memuat info antrian');
    } finally {
      setQueueInfoLoading(false);
    }
  };

  const closeQueueInfo = () => {
    setQueueInfoOpen(false);
    setQueueInfo(null);
    setQueueInfoError('');
  };

  // ─── Print ──────────────────────────────────────────────────────────────────

  // Map antrian → data tiket ESC/POS (header cabang dari item).
  const buildTicketData = (item: Antrian): AntrianTicketData => ({
    nomorAntrian: item.nomorAntrian,
    merchant: {
      nama: item.namaCabang || 'ANTRIAN',
      alamat: item.alamatCabang || undefined,
      telepon: item.teleponCabang || undefined,
    },
    namaPelanggan: item.namaPelanggan || undefined,
    noHpPelanggan: item.noHpPelanggan || undefined,
    tanggal: item.tanggalAntrian,
    statusLabel: statusLabel(item.statusAntrian),
  });

  // Cetak tiket ke printer default (thermal) dengan fallback HTML (PDF/browser).
  const handlePrint = (item: Antrian) => {
    if (!printer.defaultPrinter) { showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.'); return; }
    printer.executePrint(
      async () => buildAntrianTicketBytes(buildTicketData(item)),
      () => printAntrianHTML(item),
      { successMessage: 'Tiket antrian dicetak' },
    );
  };

  // Kirim info antrian via WhatsApp.
  const [waTarget, setWaTarget] = useState<Antrian | null>(null);
  const handleWhatsApp = (item: Antrian) => setWaTarget(item);

  const printAntrianHTML = (item: Antrian) => {
    const w = window.open('', '_blank', 'width=400,height=600');
    if (!w) {
      showError('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.');
      return;
    }

    const tgl = formatTanggal(item.tanggalAntrian);
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Antrian ${item.nomorAntrian}</title>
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
  <div class="center bold uppercase">${item.namaCabang || 'Cabang'}</div>
  ${item.kodeCabang ? `<div class="center label">Kode: ${item.kodeCabang}</div>` : ''}
  ${item.alamatCabang ? `<div class="center label">${item.alamatCabang}</div>` : ''}
  ${item.teleponCabang ? `<div class="center label">Telp: ${item.teleponCabang}</div>` : ''}
  <hr />
  <div class="center label">NOMOR ANTRIAN</div>
  <div class="center nomor">${item.nomorAntrian}</div>
  <hr />
  <div class="row"><span>Pelanggan</span><span class="bold">${item.namaPelanggan || '-'}</span></div>
  ${item.noHpPelanggan ? `<div class="row"><span>No. HP</span><span>${item.noHpPelanggan}</span></div>` : ''}
  <div class="row"><span>Tanggal</span><span>${tgl}</span></div>
  <div class="row"><span>Status</span><span>${statusLabel(item.statusAntrian)}</span></div>
  <hr />
  <div class="center footer">Mohon menunggu hingga<br/>nomor antrian Anda dipanggil.</div>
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

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await antrianApi.delete(deleteConfirmId);
      showSuccess('Antrian berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        historyList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadToday();
      if (historyOpen && historyLoaded) {
        await loadHistory(newPage);
      }
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus antrian');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Grouped Today ──────────────────────────────────────────────────────────

  const grouped = useMemo(() => {
    const left: Antrian[] = [];
    const center: Antrian[] = [];
    const right: Antrian[] = [];
    for (const it of todayList) {
      if (LEFT_STATUSES.has(it.statusAntrian)) left.push(it);
      else if (CENTER_STATUSES.has(it.statusAntrian)) center.push(it);
      else right.push(it);
    }
    const cmp = (a: Antrian, b: Antrian) =>
      a.nomorAntrian.localeCompare(b.nomorAntrian, undefined, { numeric: true });
    left.sort(cmp);
    center.sort(cmp);
    right.sort(cmp);
    return { left, center, right };
  }, [todayList]);

  const todayLabel = useMemo(
    () => new Date().toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
    [],
  );

  // ─── Card renderer ──────────────────────────────────────────────────────────

  const renderCard = (item: Antrian) => (
    <div
      key={item.id}
      className="bg-white border border-gray-200 rounded-xl p-3 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all"
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <div className="text-2xl font-bold text-gray-800 tabular-nums leading-none">
            {item.nomorAntrian}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-gray-900 truncate">
            {item.namaPelanggan || '-'}
          </div>
          {item.noHpPelanggan && (
            <div className="text-[11px] text-gray-500 truncate">{item.noHpPelanggan}</div>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${statusBadgeClass(item.statusAntrian)}`}>
              {statusLabel(item.statusAntrian)}
            </span>
            {item.nomorLoket != null && (
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                Loket {item.nomorLoket}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-end gap-1">
        {LEFT_STATUSES.has(item.statusAntrian) && item.nomorLoket != null && (
          <button
            onClick={() => handleRecall(item)}
            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
            title="Panggil Ulang"
          >
            <PhoneIcon className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          onClick={() => handleShowQueueInfo(item)}
          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
          title="Cek Posisi"
        >
          <ClockIcon className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => handlePrint(item)}
          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
          title="Cetak"
        >
          <PrinterIcon className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => handleWhatsApp(item)}
          className="p-1.5 text-green-600 hover:bg-green-50 rounded-md transition-colors"
          title="Kirim WhatsApp"
        >
          <WhatsAppIcon className="h-3.5 w-3.5" />
        </button>
        {canUpdate && (
          <button
            onClick={() => handleEdit(item)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            title="Edit Status"
          >
            <PencilIcon className="h-3.5 w-3.5" />
          </button>
        )}
        {canDelete && (
          <button
            onClick={() => setDeleteConfirmId(item.id)}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
            title="Hapus"
          >
            <TrashIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Daftar Antrian</h1>
              <p className="text-gray-600 text-sm">{todayLabel}</p>
            </div>
            <div className="flex gap-2 self-start md:self-auto">
              <button
                onClick={loadToday}
                disabled={todayLoading}
                className="px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 flex items-center gap-2"
                title="Refresh antrian hari ini"
              >
                <svg className={`h-4 w-4 ${todayLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Refresh</span>
              </button>
              <button
                onClick={handleCheckCarryover}
                disabled={carryoverChecking}
                className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-sm text-amber-700 hover:bg-amber-100 transition-colors disabled:opacity-50 flex items-center gap-2"
                title="Cek antrian tertunda dari hari sebelumnya"
              >
                {carryoverChecking ? (
                  <div className="loading-spinner h-4 w-4 border-amber-600"></div>
                ) : (
                  <ExclamationCircleIcon className="h-4 w-4" />
                )}
                <span>Cek Tertunda</span>
              </button>
            </div>
          </div>

          {/* ─── Kanban Today ─── */}
          <div>
            {todayLoading ? (
              <div className="card text-center py-12">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat antrian hari ini...</p>
              </div>
            ) : todayList.length === 0 ? (
              <div className="card text-center py-12">
                <ClockIcon className="h-12 w-12 mx-auto text-gray-300 mb-3" />
                <p className="text-gray-700 font-medium">Belum ada antrian hari ini</p>
                <p className="text-sm text-gray-500 mt-1">
                  Antrian dibuat otomatis melalui proses <span className="font-semibold">Booking</span>
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* Left: Calling + On Progress */}
                <div className="bg-gradient-to-b from-amber-50/80 to-white border border-amber-200 rounded-2xl p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-amber-800 uppercase tracking-wide">
                        Sedang Dilayani
                      </h3>
                      <p className="text-[11px] text-amber-600/80">Calling & On Progress</p>
                    </div>
                    <span className="text-2xl font-bold text-amber-700 tabular-nums">
                      {grouped.left.length}
                    </span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {grouped.left.length === 0 ? (
                      <p className="text-center text-xs text-amber-700/60 py-6 italic">
                        Tidak ada antrian aktif
                      </p>
                    ) : (
                      grouped.left.map(renderCard)
                    )}
                  </div>
                </div>

                {/* Center: Waiting */}
                <div className="bg-gradient-to-b from-blue-50/80 to-white border border-blue-200 rounded-2xl p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-blue-800 uppercase tracking-wide">
                        Menunggu
                      </h3>
                      <p className="text-[11px] text-blue-600/80">Waiting</p>
                    </div>
                    <span className="text-2xl font-bold text-blue-700 tabular-nums">
                      {grouped.center.length}
                    </span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {grouped.center.length === 0 ? (
                      <p className="text-center text-xs text-blue-700/60 py-6 italic">
                        Tidak ada yang menunggu
                      </p>
                    ) : (
                      grouped.center.map(renderCard)
                    )}
                  </div>
                </div>

                {/* Right: Selesai / Lainnya */}
                <div className="bg-gradient-to-b from-gray-50 to-white border border-gray-200 rounded-2xl p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">
                        Selesai / Lainnya
                      </h3>
                      <p className="text-[11px] text-gray-500">Done, Skipped, Cancel</p>
                    </div>
                    <span className="text-2xl font-bold text-gray-700 tabular-nums">
                      {grouped.right.length}
                    </span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {grouped.right.length === 0 ? (
                      <p className="text-center text-xs text-gray-500/70 py-6 italic">
                        Belum ada yang selesai
                      </p>
                    ) : (
                      grouped.right.map(renderCard)
                    )}
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* ─── Collapsible History ─── */}
          <div className="card">
            <button
              type="button"
              onClick={toggleHistory}
              className="w-full flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <ClockIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Riwayat Antrian</h2>
                  <p className="text-xs text-gray-500">
                    {historyLoaded
                      ? `${pagination.totalItems} entri — klik untuk ${historyOpen ? 'sembunyikan' : 'tampilkan'}`
                      : 'Klik untuk memuat data riwayat'}
                  </p>
                </div>
              </div>
              <svg
                className={`h-5 w-5 text-gray-400 transition-transform ${historyOpen ? 'rotate-180' : ''}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {historyOpen && (
              <div className="mt-5 space-y-4">
                {/* Filter */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="relative md:col-span-2">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Cari nama pelanggan / nomor antrian..."
                      className="input-field pl-10"
                      value={inputSearch}
                      onChange={e => setInputSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col md:flex-row gap-3 md:col-span-2">
                    <select
                      className="input-field md:w-1/3"
                      value={statusFilter}
                      onChange={e => setStatusFilter(e.target.value as '' | AntrianStatus)}
                    >
                      <option value="">Semua Status</option>
                      {STATUS_OPTIONS.map(s => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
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
                {historyLoading ? (
                  <div className="text-center py-8">
                    <div className="loading-spinner mx-auto mb-4"></div>
                    <p className="text-gray-600">Memuat riwayat...</p>
                  </div>
                ) : (
                  <>
                    {/* Desktop */}
                    <div className="hidden lg:block overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="table-header">No. Antrian</th>
                            <th className="table-header">Pelanggan</th>
                            <th className="table-header">No. HP</th>
                            <th className="table-header">Cabang</th>
                            <th className="table-header">Tanggal</th>
                            <th className="table-header">Status</th>
                            <th className="table-header">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {historyList.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="table-cell text-center py-8 text-gray-500">
                                {searchTerm || statusFilter || startDate || endDate
                                  ? 'Tidak ada antrian yang ditemukan'
                                  : 'Belum ada data riwayat'}
                              </td>
                            </tr>
                          ) : (
                            historyList.map(item => (
                              <tr key={item.id} className="hover:bg-gray-50">
                                <td className="table-cell">
                                  <span className="text-xl font-bold text-gray-800 tabular-nums">
                                    {item.nomorAntrian}
                                  </span>
                                </td>
                                <td className="table-cell">
                                  <div className="text-sm font-medium text-gray-900">{item.namaPelanggan || '-'}</div>
                                </td>
                                <td className="table-cell text-sm text-gray-600">{item.noHpPelanggan || '-'}</td>
                                <td className="table-cell text-sm text-gray-600">
                                  {item.namaCabang ? (
                                    <div>
                                      <div className="font-medium text-gray-800">{item.namaCabang}</div>
                                      {item.kodeCabang && (
                                        <div className="text-[10px] text-gray-400 font-mono">{item.kodeCabang}</div>
                                      )}
                                    </div>
                                  ) : '-'}
                                </td>
                                <td className="table-cell text-sm text-gray-600">{formatTanggal(item.tanggalAntrian)}</td>
                                <td className="table-cell">
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.statusAntrian)}`}>
                                    {statusLabel(item.statusAntrian)}
                                  </span>
                                </td>
                                <td className="table-cell">
                                  <div className="flex space-x-2">
                                    <button
                                      onClick={() => handleShowQueueInfo(item)}
                                      className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                      title="Cek Posisi Antrian"
                                    >
                                      <ClockIcon className="h-4 w-4" />
                                    </button>
                                    <button
                                      onClick={() => handlePrint(item)}
                                      className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                      title="Cetak Antrian"
                                    >
                                      <PrinterIcon className="h-4 w-4" />
                                    </button>
                                    <button
                                      onClick={() => handleWhatsApp(item)}
                                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                      title="Kirim WhatsApp"
                                    >
                                      <WhatsAppIcon className="h-4 w-4" />
                                    </button>
                                    {canUpdate && (
                                      <button
                                        onClick={() => handleEdit(item)}
                                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                        title="Edit Status"
                                      >
                                        <PencilIcon className="h-4 w-4" />
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        onClick={() => setDeleteConfirmId(item.id)}
                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Hapus"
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

                    {/* Mobile */}
                    <div className="lg:hidden space-y-3">
                      {historyList.length === 0 ? (
                        <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                          {searchTerm || statusFilter || startDate || endDate
                            ? 'Tidak ada antrian yang ditemukan'
                            : 'Belum ada data riwayat'}
                        </div>
                      ) : (
                        historyList.map(item => (
                          <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-3">
                                <span className="text-2xl font-bold text-gray-800 tabular-nums leading-none">
                                  {item.nomorAntrian}
                                </span>
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{item.namaPelanggan || '-'}</div>
                                  <div className="text-xs text-gray-500">{item.noHpPelanggan || ''}</div>
                                </div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusBadgeClass(item.statusAntrian)}`}>
                                {statusLabel(item.statusAntrian)}
                              </span>
                            </div>
                            <div className="pt-2 mt-2 border-t border-gray-100 text-xs text-gray-500 flex justify-between">
                              <span>{formatTanggal(item.tanggalAntrian)}</span>
                              <div className="flex space-x-1">
                                <button onClick={() => handleShowQueueInfo(item)} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded">
                                  <ClockIcon className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => handlePrint(item)} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded">
                                  <PrinterIcon className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => handleWhatsApp(item)} className="p-1 text-green-600 hover:bg-green-50 rounded" title="Kirim WhatsApp">
                                  <WhatsAppIcon className="h-3.5 w-3.5" />
                                </button>
                                {canUpdate && (
                                  <button onClick={() => handleEdit(item)} className="p-1 text-blue-600 hover:bg-blue-50 rounded">
                                    <PencilIcon className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button onClick={() => setDeleteConfirmId(item.id)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                                    <TrashIcon className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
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
                            onClick={() => loadHistory(pagination.currentPage - 1)}
                            disabled={!pagination.hasPrevious}
                            className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                          >
                            ← Prev
                          </button>
                          <button
                            onClick={() => loadHistory(pagination.currentPage + 1)}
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
            )}
          </div>
        </div>

        {/* ── Modal Edit Status Antrian ── */}
        {showModal && editingAntrian && (
          <div className="modal-overlay" onClick={resetForm}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden flex flex-col max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-indigo-600 px-6 pt-6 pb-5 flex-shrink-0">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <svg className="h-5 w-5 text-indigo-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-xs font-semibold text-indigo-200 tracking-widest uppercase">
                      Edit Status Antrian
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="bg-indigo-500/50 hover:bg-indigo-500/80 text-white rounded-full p-1.5 transition-colors"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <h2 className="text-2xl font-bold text-white">No. {editingAntrian.nomorAntrian}</h2>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                  {/* Pelanggan card */}
                  <div className="rounded-2xl border-2 border-indigo-500 bg-indigo-50 p-4 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-200 text-indigo-700 flex items-center justify-center text-lg font-bold flex-shrink-0">
                      {editingAntrian.namaPelanggan?.charAt(0)?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-indigo-700 uppercase">
                        {editingAntrian.namaPelanggan || '-'}
                      </div>
                      {editingAntrian.noHpPelanggan && (
                        <div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                          <svg className="h-3 w-3 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                          {editingAntrian.noHpPelanggan}
                        </div>
                      )}
                      <div className="mt-1.5 flex items-center gap-1 text-xs text-gray-400">
                        <svg className="h-3 w-3 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {formatTanggal(editingAntrian.tanggalAntrian)}
                      </div>
                    </div>
                  </div>

                  {/* Status toggle */}
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">
                      Status Antrian
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {STATUS_OPTIONS.map(opt => {
                        const selected = formData.statusAntrian === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, statusAntrian: opt.value }))}
                            className={`py-2.5 rounded-xl border-2 text-xs font-bold transition-all ${
                              selected
                                ? `${statusBadgeClass(opt.value)} border-current ring-2 ring-offset-1 ring-current/30`
                                : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Nomor Loket — wajib saat CALLING */}
                  {formData.statusAntrian === 'CALLING' && (
                    <div>
                      <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">
                        Nomor Loket <span className="text-red-500">*</span>
                      </label>
                      {loketLoading ? (
                        <div className="text-sm text-gray-400 italic">Memuat loket...</div>
                      ) : loketList.length === 0 ? (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
                          Belum ada loket aktif untuk cabang ini. Tambahkan di menu Master → Loket.
                        </div>
                      ) : (
                        <select
                          className="input-field"
                          value={formData.loketId}
                          onChange={e => setFormData(prev => ({ ...prev, loketId: e.target.value }))}
                          required
                        >
                          <option value="">Pilih Loket...</option>
                          {loketList.map(l => (
                            <option key={l.id} value={l.id}>Loket {l.nomor_loket}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="px-4 pb-4 pt-3 border-t border-gray-100 flex-shrink-0 flex gap-3">
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Menyimpan...' : 'Perbarui'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Modal Cek Posisi Antrian ── */}
        {queueInfoOpen && (
          <div className="modal-overlay" onClick={closeQueueInfo}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-gradient-to-br from-indigo-600 to-purple-600 text-white px-6 pt-5 pb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">
                      Info Antrian
                    </span>
                    <h2 className="text-2xl font-bold mt-1">Cek Posisi Antrian</h2>
                  </div>
                  <button
                    onClick={closeQueueInfo}
                    className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="px-6 py-5">
                {queueInfoLoading ? (
                  <div className="text-center py-8">
                    <div className="loading-spinner mx-auto mb-3"></div>
                    <p className="text-sm text-gray-600">Memuat info antrian...</p>
                  </div>
                ) : queueInfoError ? (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {queueInfoError}
                  </div>
                ) : queueInfo ? (
                  <div className="space-y-4">
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-indigo-200 rounded-xl p-4 text-center">
                      <p className="text-[11px] uppercase font-semibold text-indigo-500 tracking-widest">Nomor Antrian Anda</p>
                      <p className="text-5xl font-bold text-indigo-700 tabular-nums my-2">{queueInfo.nomorAntrian}</p>
                      <p className="text-sm text-gray-700 font-semibold">{queueInfo.namaPelanggan || '-'}</p>
                      {queueInfo.noHpPelanggan && (
                        <p className="text-xs text-gray-500">{queueInfo.noHpPelanggan}</p>
                      )}
                      <div className="mt-2 flex justify-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass(queueInfo.statusAntrian)}`}>
                          {statusLabel(queueInfo.statusAntrian)}
                        </span>
                      </div>
                    </div>

                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <p className="text-[11px] uppercase font-semibold text-gray-500 tracking-widest mb-2">Sedang Dilayani</p>
                      {queueInfo.currentServing ? (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-2xl font-bold text-gray-900 tabular-nums">{queueInfo.currentServing.nomorAntrian}</p>
                            <p className="text-xs text-gray-600">{queueInfo.currentServing.namaPelanggan || '-'}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass(queueInfo.currentServing.statusAntrian)}`}>
                              {statusLabel(queueInfo.currentServing.statusAntrian)}
                            </span>
                            {queueInfo.currentServing.nomorLoket != null && (
                              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-700">
                                Loket {queueInfo.currentServing.nomorLoket}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 italic">Belum ada yang dilayani</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                        <p className="text-[10px] uppercase font-semibold text-amber-700 tracking-widest">Menunggu di depan</p>
                        <p className="text-3xl font-bold text-amber-700 mt-1">{queueInfo.peopleAhead}</p>
                        <p className="text-[11px] text-amber-600">{queueInfo.peopleAhead === 0 ? 'Giliran Anda!' : 'orang'}</p>
                      </div>
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                        <p className="text-[10px] uppercase font-semibold text-emerald-700 tracking-widest">Total Aktif Hari Ini</p>
                        <p className="text-3xl font-bold text-emerald-700 mt-1">{queueInfo.totalActiveToday}</p>
                        <p className="text-[11px] text-emerald-600">antrian</p>
                      </div>
                    </div>

                    {queueInfo.namaCabang && (
                      <p className="text-xs text-center text-gray-400">Cabang: {queueInfo.namaCabang}</p>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="border-t border-gray-200 bg-gray-50 px-6 py-3 flex justify-end">
                <button onClick={closeQueueInfo} className="btn-secondary text-sm">Tutup</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Carryover Warning ── */}
        {carryoverOpen && (
          <div className="modal-overlay" onClick={carryoverProcessing ? undefined : cancelCarryover}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden flex flex-col max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-gradient-to-br from-amber-500 to-orange-500 text-white px-6 pt-5 pb-5 flex-shrink-0">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
                    <ExclamationCircleIcon className="h-7 w-7 text-white" />
                  </div>
                  <div className="flex-1">
                    <span className="text-[11px] uppercase tracking-widest font-semibold opacity-90">
                      Antrian Tertunda
                    </span>
                    <h2 className="text-xl font-bold mt-0.5">
                      {carryoverList.length} Antrian dari Hari Sebelumnya Belum Selesai
                    </h2>
                    <p className="text-xs text-white/90 mt-1">
                      Antrian berikut masih berstatus <span className="font-semibold">ON_PROGRESS</span> dan belum diselesaikan.
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-5 py-4 flex-1 overflow-y-auto">
                <div className="space-y-2">
                  {carryoverList.map(item => (
                    <div
                      key={item.id}
                      className="border-2 border-amber-200 bg-amber-50/50 rounded-xl p-3 flex items-center gap-3"
                    >
                      <div className="text-2xl font-bold text-amber-700 tabular-nums leading-none w-12 text-center">
                        {item.nomorAntrian}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-900 truncate">
                          {item.namaPelanggan || '-'}
                        </div>
                        {item.noHpPelanggan && (
                          <div className="text-[11px] text-gray-500 truncate">{item.noHpPelanggan}</div>
                        )}
                        <div className="text-[11px] text-amber-700 mt-0.5">
                          Tanggal: {formatTanggalShort(item.tanggalAntrian)}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusBadgeClass(item.statusAntrian)}`}>
                        {statusLabel(item.statusAntrian)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800">
                  <p className="font-semibold mb-1">Apa yang akan terjadi?</p>
                  <ul className="list-disc list-inside space-y-0.5 text-blue-700">
                    <li>Antrian di atas akan ditutup (status <b>DONE</b>) pada tanggal asalnya.</li>
                    <li>Antrian baru akan dibuat hari ini dengan status <b>ON_PROGRESS</b> dan nomor antrian baru.</li>
                  </ul>
                </div>

              </div>

              <div className="px-5 pb-5 pt-3 border-t border-gray-100 flex-shrink-0 flex gap-3">
                <button
                  type="button"
                  onClick={cancelCarryover}
                  disabled={carryoverProcessing}
                  className="flex-1 py-3 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Tutup
                </button>
                {canCreate && (
                  <button
                    type="button"
                    onClick={processCarryover}
                    disabled={carryoverProcessing}
                    className="flex-1 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {carryoverProcessing ? (
                      <>
                        <div className="loading-spinner h-4 w-4 border-white"></div>
                        Memproses...
                      </>
                    ) : (
                      'Lanjutkan ke Hari Ini'
                    )}
                  </button>
                )}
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
                Apakah Anda yakin ingin menghapus antrian ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex justify-end space-x-3">
                <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>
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

        <WhatsAppModal
          open={!!waTarget}
          onClose={() => setWaTarget(null)}
          defaultPhone={waTarget?.noHpPelanggan}
          message={waTarget ? buildAntrianMessage(buildTicketData(waTarget)) : ''}
          title={waTarget ? `Antrian ${waTarget.nomorAntrian}` : 'Info Antrian'}
        />

      </Layout>
    </ProtectedRoute>
  );
}
