'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { bookingApi, pelangganApi, cabangApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
} from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Booking {
  id: number;
  antrianId: number | null;
  nomorAntrian: string | null;
  tanggalBooking: string | null;
  statusBooking: string;
  waktuMulai: string | null;
  waktuSelesai: string | null;
  createdAt: string;
  updatedAt: string | null;
}

interface Pelanggan {
  id: number;
  nama_pelanggan: string;
  no_hp: string;
}

interface Cabang {
  id: number;
  namaCabang: string;
  kodeCabang: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

const STATUS_OPTIONS = ['Booked', 'InProgress', 'Done', 'Cancelled'];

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

// Convert ISO/server datetime string to value usable in <input type="datetime-local">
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
  // datetime-local already returns "YYYY-MM-DDTHH:mm", append seconds
  return value.length === 16 ? `${value}:00` : value;
}

function statusBadgeClass(status: string) {
  switch (status) {
    case 'Booked':
      return 'bg-blue-100 text-blue-700';
    case 'InProgress':
      return 'bg-amber-100 text-amber-700';
    case 'Done':
      return 'bg-green-100 text-green-700';
    case 'Cancelled':
      return 'bg-gray-100 text-gray-600';
    default:
      return 'bg-gray-100 text-gray-600';
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function BookingPage() {
  const [bookingList, setBookingList] = useState<Booking[]>([]);
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>([]);
  const [cabangList, setCabangList] = useState<Cabang[]>([]);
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
    cabangId: '',
    tanggalBooking: '',
    waktuMulai: '',
    waktuSelesai: '',
    statusBooking: 'Booked',
  });
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── Load pelanggan & cabang ───────────────────────────────────────────────

  const loadPelanggan = useCallback(async (search = '') => {
    try {
      const res = await pelangganApi.getAll({ limit: '100', search: search || undefined });
      const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
      setPelangganList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  const loadCabang = useCallback(async () => {
    try {
      const res = await cabangApi.getAll({ limit: 100 });
      const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
      const list: Cabang[] = Array.isArray(items) ? items : [];
      setCabangList(list);
      setFormData(prev =>
        prev.cabangId === '' && list.length > 0
          ? { ...prev, cabangId: list[0].id.toString() }
          : prev
      );
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadPelanggan();
    loadCabang();
  }, [loadPelanggan, loadCabang]);

  useEffect(() => {
    const t = setTimeout(() => loadPelanggan(pelangganSearch), 400);
    return () => clearTimeout(t);
  }, [pelangganSearch, loadPelanggan]);

  // ─── Load booking ───────────────────────────────────────────────────────────

  const loadBooking = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      setError('');
      const res = await bookingApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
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
      setError(err.message || 'Gagal memuat data booking');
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

  // Auto-hide success
  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(t);
  }, [success]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({
      pelangganId: '',
      cabangId: cabangList.length > 0 ? cabangList[0].id.toString() : '',
      tanggalBooking: '',
      waktuMulai: '',
      waktuSelesai: '',
      statusBooking: 'Booked',
    });
    setPelangganSearch('');
    setEditingBooking(null);
    setShowModal(false);
    setError('');
  };

  const handleEdit = (item: Booking) => {
    setEditingBooking(item);
    setFormData({
      pelangganId: '',
      cabangId: '',
      tanggalBooking: toInputDateTime(item.tanggalBooking),
      waktuMulai: toInputDateTime(item.waktuMulai),
      waktuSelesai: toInputDateTime(item.waktuSelesai),
      statusBooking: item.statusBooking || 'Booked',
    });
    setShowModal(true);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingBooking) {
      if (!formData.pelangganId) {
        setError('Pelanggan wajib dipilih');
        return;
      }
      if (!formData.cabangId) {
        setError('Cabang wajib dipilih');
        return;
      }
    }

    if (formData.waktuMulai && formData.waktuSelesai && formData.waktuMulai >= formData.waktuSelesai) {
      setError('Waktu selesai harus lebih besar dari waktu mulai');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      if (editingBooking) {
        if (editingBooking.antrianId == null) {
          throw new Error('Antrian terkait booking tidak ditemukan');
        }
        await bookingApi.update({
          id: editingBooking.id,
          antrianId: editingBooking.antrianId,
          tanggalBooking: fromInputDateTime(formData.tanggalBooking),
          waktuMulai: fromInputDateTime(formData.waktuMulai),
          waktuSelesai: fromInputDateTime(formData.waktuSelesai),
          statusBooking: formData.statusBooking,
        });
        setSuccess('Booking berhasil diperbarui');
      } else {
        await bookingApi.create({
          pelangganId: Number(formData.pelangganId),
          cabangId: Number(formData.cabangId),
          tanggalBooking: fromInputDateTime(formData.tanggalBooking),
          waktuMulai: fromInputDateTime(formData.waktuMulai),
          waktuSelesai: fromInputDateTime(formData.waktuSelesai),
          statusBooking: formData.statusBooking,
        });
        setSuccess('Booking berhasil ditambahkan. Antrian otomatis dibuat.');
      }
      resetForm();
      await loadBooking(editingBooking ? pagination.currentPage : 1);
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    setError('');
    try {
      await bookingApi.delete(deleteConfirmId);
      setSuccess('Booking berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        bookingList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadBooking(newPage);
    } catch (err: any) {
      setError(err.message || 'Gagal menghapus booking');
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
                Kelola jadwal booking pelanggan. Setiap booking baru otomatis membuat nomor antrian.
              </p>
            </div>
            <button
              onClick={() => {
                setEditingBooking(null);
                setFormData({
                  pelangganId: '',
                  cabangId: cabangList.length > 0 ? cabangList[0].id.toString() : '',
                  tanggalBooking: '',
                  waktuMulai: '',
                  waktuSelesai: '',
                  statusBooking: 'Booked',
                });
                setPelangganSearch('');
                setShowModal(true);
              }}
              className="btn-primary flex items-center"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Booking
            </button>
          </div>

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari berdasarkan nomor antrian..."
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
                        <th className="table-header">Tanggal Booking</th>
                        <th className="table-header">Waktu Mulai</th>
                        <th className="table-header">Waktu Selesai</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {bookingList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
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
                            <td className="table-cell text-sm text-gray-600">
                              {formatTanggal(item.tanggalBooking)}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {formatTanggal(item.waktuMulai)}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {formatTanggal(item.waktuSelesai)}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.statusBooking)}`}>
                                {item.statusBooking}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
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
                              <div className="text-xs text-gray-500">Tanggal Booking</div>
                              <div className="text-sm font-medium text-gray-900">{formatTanggal(item.tanggalBooking)}</div>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <button onClick={() => handleEdit(item)} className="text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors">
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button onClick={() => setDeleteConfirmId(item.id)} className="text-red-600 hover:bg-red-50 rounded-lg p-2 transition-colors">
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 mt-2 pt-2 border-t border-gray-50">
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Mulai:</span>
                            <span className="text-xs text-gray-900">{formatTanggal(item.waktuMulai)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-xs text-gray-500">Selesai:</span>
                            <span className="text-xs text-gray-900">{formatTanggal(item.waktuSelesai)}</span>
                          </div>
                          <div className="pt-2">
                            <span className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.statusBooking)}`}>
                              {item.statusBooking}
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
                        onClick={() => loadBooking(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadBooking(pagination.currentPage + 1)}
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
            <div className="modal-content max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>

              {/* Sticky Header */}
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingBooking ? 'Edit Booking' : 'Tambah Booking'}
                  </h2>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {error && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2">
                    <svg className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
              </div>

              <div className="px-1">
                <form onSubmit={handleSubmit} className="space-y-4">

                  {/* Info antrian */}
                  {!editingBooking && (
                    <p className="text-xs text-blue-700 bg-blue-50 rounded-lg px-3 py-2 border border-blue-100">
                      Saat booking dibuat, sistem akan otomatis men-generate nomor antrian baru untuk pelanggan & cabang yang dipilih.
                    </p>
                  )}

                  {editingBooking && editingBooking.nomorAntrian && (
                    <div className="bg-gray-50 rounded-lg px-3 py-2 border border-gray-200">
                      <div className="text-xs text-gray-500">Nomor Antrian Terkait</div>
                      <div className="text-lg font-bold text-gray-800 tabular-nums">{editingBooking.nomorAntrian}</div>
                    </div>
                  )}

                  {/* Pilih Pelanggan & Cabang — hanya saat tambah */}
                  {!editingBooking && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Pelanggan <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          placeholder="Ketik untuk cari pelanggan..."
                          className="input-field mb-2"
                          value={pelangganSearch}
                          onChange={e => setPelangganSearch(e.target.value)}
                        />
                        <select
                          className="input-field"
                          value={formData.pelangganId}
                          onChange={e => setFormData(prev => ({ ...prev, pelangganId: e.target.value }))}
                          required
                          size={pelangganList.length > 0 ? Math.min(pelangganList.length + 1, 6) : 3}
                        >
                          <option value="">-- Pilih Pelanggan --</option>
                          {pelangganList.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.nama_pelanggan} {p.no_hp ? `(${p.no_hp})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Cabang <span className="text-red-500">*</span>
                        </label>
                        <select
                          className="input-field"
                          value={formData.cabangId}
                          onChange={e => setFormData(prev => ({ ...prev, cabangId: e.target.value }))}
                          required
                        >
                          <option value="">-- Pilih Cabang --</option>
                          {cabangList.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.namaCabang} {c.kodeCabang ? `(${c.kodeCabang})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  {/* Tanggal Booking */}
                  <div>
                    <label htmlFor="tanggalBooking" className="block text-sm font-medium text-gray-700 mb-1">
                      Tanggal Booking
                    </label>
                    <input
                      type="datetime-local"
                      id="tanggalBooking"
                      name="tanggalBooking"
                      className="input-field"
                      value={formData.tanggalBooking}
                      onChange={e => setFormData(prev => ({ ...prev, tanggalBooking: e.target.value }))}
                    />
                    <p className="text-xs text-gray-500 mt-1">Kosongkan untuk memakai waktu saat ini.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="waktuMulai" className="block text-sm font-medium text-gray-700 mb-1">
                        Waktu Mulai
                      </label>
                      <input
                        type="datetime-local"
                        id="waktuMulai"
                        name="waktuMulai"
                        className="input-field"
                        value={formData.waktuMulai}
                        onChange={e => setFormData(prev => ({ ...prev, waktuMulai: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label htmlFor="waktuSelesai" className="block text-sm font-medium text-gray-700 mb-1">
                        Waktu Selesai
                      </label>
                      <input
                        type="datetime-local"
                        id="waktuSelesai"
                        name="waktuSelesai"
                        className="input-field"
                        value={formData.waktuSelesai}
                        onChange={e => setFormData(prev => ({ ...prev, waktuSelesai: e.target.value }))}
                      />
                    </div>
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="statusBooking" className="block text-sm font-medium text-gray-700 mb-1">
                      Status Booking
                    </label>
                    <select
                      id="statusBooking"
                      name="statusBooking"
                      className="input-field"
                      value={formData.statusBooking}
                      onChange={e => setFormData(prev => ({ ...prev, statusBooking: e.target.value }))}
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                    <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                      <button type="button" onClick={resetForm} className="btn-secondary w-full sm:w-auto" disabled={isSubmitting}>
                        Batal
                      </button>
                      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={isSubmitting}>
                        {isSubmitting ? 'Menyimpan...' : editingBooking ? 'Perbarui' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                </form>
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
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
