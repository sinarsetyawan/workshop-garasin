'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { antrianApi, pelangganApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  PrinterIcon,
  XMarkIcon,
  ClockIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';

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
  createdAt: string;
  updatedAt: string | null;
}

interface CurrentServing {
  id: number;
  nomorAntrian: string;
  statusAntrian: string;
  namaPelanggan: string | null;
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

function statusBadgeClass(status: string) {
  switch (status) {
    case 'WAITING': return 'bg-blue-100 text-blue-700';
    case 'CALLING': return 'bg-amber-100 text-amber-700 animate-pulse';
    case 'ON_PROGRESS': return 'bg-indigo-100 text-indigo-700';
    case 'DONE': return 'bg-green-100 text-green-700';
    case 'SKIPPED': return 'bg-orange-100 text-orange-700';
    case 'CANCEL': return 'bg-gray-100 text-gray-600';
    // legacy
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

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  no_hp: string;
  email?: string;
  alamat?: string;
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

// ─── Component ────────────────────────────────────────────────────────────────

export default function AntrianPage() {
  const [antrianList, setAntrianList] = useState<Antrian[]>([]);
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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

  const [showModal, setShowModal] = useState(false);
  const [editingAntrian, setEditingAntrian] = useState<Antrian | null>(null);
  const [formData, setFormData] = useState({
    pelangganId: '',
    statusAntrian: 'WAITING' as AntrianStatus,
  });

  // ─── Queue Info Modal ──────────────────────────────────────────────────────
  const [queueInfoOpen, setQueueInfoOpen] = useState(false);
  const [queueInfo, setQueueInfo] = useState<QueueInfo | null>(null);
  const [queueInfoLoading, setQueueInfoLoading] = useState(false);
  const [queueInfoError, setQueueInfoError] = useState('');
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── Load Pelanggan ─────────────────────────────────────────────────────────

  const loadPelanggan = useCallback(async (search = '') => {
    try {
      const res = await pelangganApi.getAll({ limit: '100', search: search || undefined });
      const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
      setPelangganList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore — form still works if empty
    }
  }, []);

  useEffect(() => {
    loadPelanggan();
  }, [loadPelanggan]);

  // Debounce pelanggan search in form
  useEffect(() => {
    const t = setTimeout(() => loadPelanggan(pelangganSearch), 400);
    return () => clearTimeout(t);
  }, [pelangganSearch, loadPelanggan]);

  // ─── Load Antrian ───────────────────────────────────────────────────────────

  const loadAntrian = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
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
      setAntrianList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data antrian');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, startDate, endDate, pagination.perPage]);

  useEffect(() => {
    loadAntrian(1);
  }, [loadAntrian]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // Auto-hide success
  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(t);
  }, [success]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ pelangganId: '', statusAntrian: 'WAITING' });
    setPelangganSearch('');
    setEditingAntrian(null);
    setShowModal(false);
    setError('');
  };

  const handleEdit = (item: Antrian) => {
    setEditingAntrian(item);
    const isNewStatus = STATUS_OPTIONS.some(s => s.value === item.statusAntrian);
    setFormData({
      pelangganId: item.pelangganId?.toString() ?? '',
      statusAntrian: (isNewStatus ? item.statusAntrian : 'WAITING') as AntrianStatus,
    });
    setShowModal(true);
    setError('');
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.pelangganId) {
      setError('Pelanggan wajib dipilih');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      if (editingAntrian) {
        await antrianApi.update({
          id: editingAntrian.id,
          pelangganId: Number(formData.pelangganId),
          statusAntrian: formData.statusAntrian,
        });
        setSuccess('Antrian berhasil diperbarui');
      } else {
        await antrianApi.create({
          pelangganId: Number(formData.pelangganId),
          statusAntrian: formData.statusAntrian,
        });
        setSuccess('Antrian berhasil ditambahkan');
      }
      resetForm();
      await loadAntrian(editingAntrian ? pagination.currentPage : 1);
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Print ──────────────────────────────────────────────────────────────────

  const handlePrint = (item: Antrian) => {
    const w = window.open('', '_blank', 'width=400,height=600');
    if (!w) {
      setError('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.');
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
    setError('');
    try {
      await antrianApi.delete(deleteConfirmId);
      setSuccess('Antrian berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        antrianList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadAntrian(newPage);
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus antrian');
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
              <h1 className="text-2xl font-bold text-gray-900">Daftar Antrian</h1>
              <p className="text-gray-600">Kelola antrian pelanggan bengkel hari ini</p>
            </div>
            <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Antrian
            </button>
          </div>

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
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
                onChange={e => { setStatusFilter(e.target.value as '' | AntrianStatus); }}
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
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data...</p>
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
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {antrianList.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada antrian yang ditemukan' : 'Belum ada data antrian'}
                          </td>
                        </tr>
                      ) : (
                        antrianList.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <span className="text-2xl font-bold text-gray-800 tabular-nums">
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
                                  {item.alamatCabang && (
                                    <div className="text-[10px] text-gray-500 truncate max-w-[160px]">{item.alamatCabang}</div>
                                  )}
                                  {item.teleponCabang && (
                                    <div className="text-[10px] text-gray-500">{item.teleponCabang}</div>
                                  )}
                                </div>
                              ) : '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">{formatTanggal(item.tanggalAntrian)}</td>
                            <td className="table-cell text-sm text-gray-600">{formatTanggal(item.createdAt)}</td>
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
                                  onClick={() => handleEdit(item)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => setDeleteConfirmId(item.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Hapus"
                                >
                                  <TrashIcon className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="lg:hidden space-y-4">
                  {antrianList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada antrian yang ditemukan' : 'Belum ada data antrian'}
                    </div>
                  ) : (
                    antrianList.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <span className="text-3xl font-bold text-gray-800 tabular-nums leading-none">
                              {item.nomorAntrian}
                            </span>
                            <div>
                              <div className="text-sm font-medium text-gray-900">{item.namaPelanggan || '-'}</div>
                              <div className="text-xs text-gray-500">{item.noHpPelanggan || ''}</div>
                            </div>
                          </div>
                          <div className="flex space-x-1">
                            <button onClick={() => handleShowQueueInfo(item)} className="text-indigo-600 hover:bg-indigo-50 rounded-lg p-2 transition-colors" title="Cek Posisi">
                              <ClockIcon className="h-4 w-4" />
                            </button>
                            <button onClick={() => handlePrint(item)} className="text-emerald-600 hover:bg-emerald-50 rounded-lg p-2 transition-colors" title="Cetak">
                              <PrinterIcon className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleEdit(item)} className="text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors">
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button onClick={() => setDeleteConfirmId(item.id)} className="text-red-600 hover:bg-red-50 rounded-lg p-2 transition-colors">
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-gray-50 space-y-1">
                          {item.namaCabang && (
                            <div className="flex justify-between text-xs text-gray-500">
                              <span>Cabang:</span>
                              <span className="text-gray-700 font-medium text-right">
                                {item.namaCabang}
                                {item.kodeCabang && <span className="text-gray-400 ml-1">({item.kodeCabang})</span>}
                              </span>
                            </div>
                          )}
                          {item.alamatCabang && (
                            <div className="flex justify-between text-xs text-gray-500 gap-2">
                              <span>Alamat:</span>
                              <span className="text-gray-600 text-right truncate max-w-[60%]">{item.alamatCabang}</span>
                            </div>
                          )}
                          {item.teleponCabang && (
                            <div className="flex justify-between text-xs text-gray-500">
                              <span>Telp:</span>
                              <span className="text-gray-600">{item.teleponCabang}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Tanggal:</span>
                            <span>{formatTanggal(item.tanggalAntrian)}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Dibuat:</span>
                            <span>{formatTanggal(item.createdAt)}</span>
                          </div>
                          <div className="flex justify-end pt-1">
                            <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.statusAntrian)}`}>
                              {statusLabel(item.statusAntrian)}
                            </span>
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
                        onClick={() => loadAntrian(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadAntrian(pagination.currentPage + 1)}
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

        {/* ── Modal Tambah / Edit ── */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden flex flex-col max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              {/* ── Header biru ── */}
              <div className="bg-indigo-600 px-6 pt-6 pb-5 flex-shrink-0">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <svg className="h-5 w-5 text-indigo-200" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span className="text-xs font-semibold text-indigo-200 tracking-widest uppercase">
                      {editingAntrian ? 'Edit Antrian' : 'Database Pelanggan'}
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

                <h2 className="text-2xl font-bold text-white">
                  {editingAntrian ? `No. ${editingAntrian.nomorAntrian}` : 'Cari Pelanggan'}
                </h2>

                {/* Search (hanya mode tambah) */}
                {!editingAntrian && (
                  <div className="mt-4 relative">
                    <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Masukkan nama, nomor HP, atau email..."
                      className="w-full pl-11 pr-4 py-3 rounded-2xl border-0 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white shadow-sm"
                      value={pelangganSearch}
                      onChange={e => setPelangganSearch(e.target.value)}
                      autoFocus
                    />
                  </div>
                )}
              </div>

              {/* ── Error ── */}
              {error && (
                <div className="mx-4 mt-3 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 flex-shrink-0">
                  <svg className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <p className="text-sm text-red-700 flex-1">{error}</p>
                  <button onClick={() => setError('')} className="text-red-400 hover:text-red-600">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}

              {/* ── Body ── */}
              <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">

                {/* ── Mode Tambah: list pelanggan ── */}
                {!editingAntrian && (
                  <div className="flex-1 overflow-y-auto">
                    {/* Count */}
                    {pelangganList.length > 0 && (
                      <div className="px-5 pt-4 pb-2">
                        <span className="text-xs font-bold text-gray-400 tracking-widest uppercase">
                          {pelangganList.length} Pelanggan Ditemukan
                        </span>
                      </div>
                    )}

                    {pelangganList.length === 0 ? (
                      <div className="text-center py-12 text-gray-400 text-sm">
                        {pelangganSearch ? 'Pelanggan tidak ditemukan' : 'Memuat daftar pelanggan...'}
                      </div>
                    ) : (
                      <div className="px-4 pb-4 space-y-2">
                        {pelangganList.map(p => {
                          const selected = formData.pelangganId === p.id.toString();
                          const initial = p.nama_pelanggan?.charAt(0)?.toUpperCase() || '?';
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setFormData(prev => ({ ...prev, pelangganId: p.id.toString() }))}
                              className={`w-full text-left rounded-2xl border-2 p-4 transition-all flex items-center gap-4 ${
                                selected
                                  ? 'border-indigo-500 bg-indigo-50 shadow-md'
                                  : 'border-gray-100 bg-white hover:border-indigo-200 hover:bg-gray-50 shadow-sm'
                              }`}
                            >
                              {/* Avatar */}
                              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-bold flex-shrink-0 ${
                                selected ? 'bg-indigo-200 text-indigo-700' : 'bg-indigo-100 text-indigo-500'
                              }`}>
                                {initial}
                              </div>

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <div className={`font-bold text-sm leading-tight uppercase ${
                                  selected ? 'text-indigo-700' : 'text-gray-900'
                                }`}>
                                  {p.nama_pelanggan}
                                </div>
                                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5">
                                  {p.no_hp && (
                                    <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                                      <svg className="h-3 w-3 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                      </svg>
                                      {p.no_hp}
                                    </span>
                                  )}
                                  {p.email && (
                                    <span className="inline-flex items-center gap-1 text-xs text-gray-500 truncate max-w-[160px]">
                                      <svg className="h-3 w-3 text-indigo-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                      </svg>
                                      {p.email}
                                    </span>
                                  )}
                                </div>
                                {p.alamat && (
                                  <div className="mt-1 flex items-center gap-1 text-xs text-gray-400 truncate">
                                    <svg className="h-3 w-3 text-indigo-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    {p.alamat}
                                  </div>
                                )}
                              </div>

                              {/* Chevron saat terpilih */}
                              {selected && (
                                <div className="flex-shrink-0 w-8 h-8 bg-indigo-100 rounded-xl flex items-center justify-center">
                                  <svg className="h-4 w-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                                  </svg>
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Info generate nomor antrian */}
                    {pelangganList.length > 0 && (
                      <div className="px-4 pb-4">
                        <p className="text-xs text-gray-500 bg-gray-50 rounded-xl px-3 py-2.5 border border-gray-100">
                          Nomor antrian akan di-generate otomatis secara urut untuk hari ini.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Mode Edit: info pelanggan & status ── */}
                {editingAntrian && (
                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                    {/* Card pelanggan terpilih */}
                    <div className="rounded-2xl border-2 border-indigo-500 bg-indigo-50 p-4 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-200 text-indigo-700 flex items-center justify-center text-lg font-bold flex-shrink-0">
                        {editingAntrian.namaPelanggan?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm text-indigo-700 uppercase">{editingAntrian.namaPelanggan || '-'}</div>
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
                  </div>
                )}

                {/* ── Footer ── */}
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
                    disabled={isSubmitting || (!editingAntrian && !formData.pelangganId)}
                    className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Menyimpan...' : editingAntrian ? 'Perbarui' : 'Buat Antrian'}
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
                    {/* My queue card */}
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

                    {/* Currently serving */}
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                      <p className="text-[11px] uppercase font-semibold text-gray-500 tracking-widest mb-2">Sedang Dilayani</p>
                      {queueInfo.currentServing ? (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-2xl font-bold text-gray-900 tabular-nums">{queueInfo.currentServing.nomorAntrian}</p>
                            <p className="text-xs text-gray-600">{queueInfo.currentServing.namaPelanggan || '-'}</p>
                          </div>
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusBadgeClass(queueInfo.currentServing.statusAntrian)}`}>
                            {statusLabel(queueInfo.currentServing.statusAntrian)}
                          </span>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 italic">Belum ada yang dilayani</p>
                      )}
                    </div>

                    {/* Stats */}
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
      </Layout>
    </ProtectedRoute>
  );
}
