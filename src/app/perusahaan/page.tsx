'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { perusahaanApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  EyeIcon,
  CheckCircleIcon,
} from '@/components/Icons';
import Modal from '@/components/ui/Modal';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Perusahaan {
  id: number;
  nama_perusahaan: string;
  alamat: string | null;
  telepon: string | null;
  email_owner: string | null;
  status_platform: string | null;
  platform_expired_at: string | null;
  platform_grace_until: string | null;
  trial_ended_at: string | null;
  platform_limited_until: string | null;
  platform_suspended_until: string | null;
  terminated_at: string | null;
  created_at: string | null;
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

const formatDateTime = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

const statusBadgeClass = (s: string | null) => {
  switch (s) {
    case 'ACTIVE':          return 'bg-green-100 text-green-700';
    case 'TRIAL':           return 'bg-cyan-100 text-cyan-700';
    case 'GRACE_PERIOD':    return 'bg-amber-100 text-amber-700';
    case 'EXPIRED_LIMITED': return 'bg-orange-100 text-orange-700';
    case 'SUSPENDED':       return 'bg-red-100 text-red-700';
    case 'TERMINATED':      return 'bg-gray-200 text-gray-500';
    default:                return 'bg-gray-100 text-gray-600';
  }
};

// Perusahaan di luar ACTIVE/TRIAL sedang dalam cascade langganan -> boleh diaktifkan kembali.
const canActivate = (s: string | null) => s !== 'ACTIVE' && s !== 'TRIAL';

const statusLabel = (s: string | null) => {
  switch (s) {
    case 'ACTIVE':          return 'Aktif';
    case 'TRIAL':           return 'Masa Coba';
    case 'GRACE_PERIOD':    return 'Masa Toleransi';
    case 'EXPIRED_LIMITED': return 'Terbatas';
    case 'SUSPENDED':       return 'Ditangguhkan';
    case 'TERMINATED':      return 'Dihentikan';
    default:                return s || '-';
  }
};

// Fase lifecycle platform berurutan untuk modal detail. `status` dipakai
// meng-highlight baris fase yang sedang berlaku (ACTIVE tidak punya baris).
const LIFECYCLE_PHASES: { label: string; field: keyof Perusahaan; status: string }[] = [
  { label: 'Masa coba berakhir',            field: 'trial_ended_at',            status: 'TRIAL' },
  { label: 'Langganan expired',             field: 'platform_expired_at',       status: 'ACTIVE_EXPIRY' },
  { label: 'Masa toleransi (grace) sampai', field: 'platform_grace_until',      status: 'GRACE_PERIOD' },
  { label: 'Mode terbatas sampai',          field: 'platform_limited_until',    status: 'EXPIRED_LIMITED' },
  { label: 'Ditangguhkan sampai',           field: 'platform_suspended_until',  status: 'SUSPENDED' },
  { label: 'Dihentikan permanen pada',      field: 'terminated_at',             status: 'TERMINATED' },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function PerusahaanPage() {
  const [list, setList] = useState<Perusahaan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingPerusahaan, setEditingPerusahaan] = useState<Perusahaan | null>(null);
  const [formData, setFormData] = useState({
    nama_perusahaan: '',
    alamat: '',
    telepon: '',
    email_owner: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deactivateConfirmId, setDeactivateConfirmId] = useState<number | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const [activateTarget, setActivateTarget] = useState<Perusahaan | null>(null);
  const [lunasiTagihan, setLunasiTagihan] = useState(true);
  const [isActivating, setIsActivating] = useState(false);

  const [detailPerusahaan, setDetailPerusahaan] = useState<Perusahaan | null>(null);

  // ─── Load Data ──────────────────────────────────────────────────────────────

  const loadPerusahaan = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await perusahaanApi.admin.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
      });
      const resData = (res as any)?.data;
      const items: Perusahaan[] = resData?.data ?? [];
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
      showError(err.message || 'Gagal memuat data perusahaan');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, pagination.perPage]);

  useEffect(() => {
    loadPerusahaan(1);
  }, [loadPerusahaan]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ nama_perusahaan: '', alamat: '', telepon: '', email_owner: '' });
    setEditingPerusahaan(null);
    setShowModal(false);
  };

  const handleAdd = () => {
    setEditingPerusahaan(null);
    setFormData({ nama_perusahaan: '', alamat: '', telepon: '', email_owner: '' });
    setShowModal(true);
  };

  const handleEdit = (item: Perusahaan) => {
    setEditingPerusahaan(item);
    setFormData({
      nama_perusahaan: item.nama_perusahaan,
      alamat: item.alamat || '',
      telepon: item.telepon || '',
      email_owner: item.email_owner || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nama_perusahaan.trim()) {
      showError('Nama perusahaan wajib diisi');
      return;
    }

    setIsSubmitting(true);

    const payload = {
      nama_perusahaan: formData.nama_perusahaan.trim(),
      alamat: formData.alamat.trim() || undefined,
      telepon: formData.telepon.trim() || undefined,
      email_owner: formData.email_owner.trim() || undefined,
    };

    try {
      if (editingPerusahaan) {
        await perusahaanApi.admin.update(editingPerusahaan.id, payload);
        showSuccess('Perusahaan berhasil diperbarui');
      } else {
        await perusahaanApi.admin.create(payload);
        showSuccess('Perusahaan berhasil ditambahkan');
      }
      resetForm();
      await loadPerusahaan(editingPerusahaan ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Deactivate ──────────────────────────────────────────────────────────────

  const handleDeactivateConfirm = async () => {
    if (deactivateConfirmId === null) return;
    setIsDeactivating(true);
    try {
      await perusahaanApi.admin.deactivate(deactivateConfirmId);
      showSuccess('Perusahaan berhasil dinonaktifkan');
      setDeactivateConfirmId(null);
      await loadPerusahaan(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menonaktifkan perusahaan');
      setDeactivateConfirmId(null);
    } finally {
      setIsDeactivating(false);
    }
  };

  // ─── Aktifkan Kembali ────────────────────────────────────────────────────────

  const openActivate = (item: Perusahaan) => {
    // Tutup modal detail agar tidak ada dua overlay bertumpuk.
    setDetailPerusahaan(null);
    setActivateTarget(item);
    setLunasiTagihan(true);
  };

  const handleActivateConfirm = async () => {
    if (!activateTarget) return;
    setIsActivating(true);
    try {
      const res: any = await perusahaanApi.admin.activate(activateTarget.id, { lunasiTagihan });
      showSuccess(res?.message || 'Perusahaan berhasil diaktifkan kembali');
      setActivateTarget(null);
      setDetailPerusahaan(null);
      await loadPerusahaan(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal mengaktifkan perusahaan');
    } finally {
      setIsActivating(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Perusahaan (Superadmin)</h1>
              <p className="text-gray-600">Kelola data perusahaan dalam platform.</p>
            </div>
            <button onClick={handleAdd} className="btn-primary flex items-center">
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Perusahaan
            </button>
          </div>

          {/* Search */}
          <div className="card">
            <div className="relative max-w-sm">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama perusahaan atau telepon..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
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
                        <th className="table-header">Nama Perusahaan</th>
                        <th className="table-header">Email Owner</th>
                        <th className="table-header">Telepon</th>
                        <th className="table-header">Alamat</th>
                        <th className="table-header">Status Platform</th>
                        <th className="table-header">Expired</th>
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada perusahaan yang ditemukan' : 'Belum ada data perusahaan'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell font-medium text-gray-900">
                              {item.nama_perusahaan}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.email_owner || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.telepon || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600 max-w-xs truncate">
                              {item.alamat || '-'}
                            </td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.status_platform)}`}>
                                {statusLabel(item.status_platform)}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-500">
                              {formatDateTime(item.platform_expired_at)}
                            </td>
                            <td className="table-cell text-sm text-gray-500">
                              {formatDateTime(item.created_at)}
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                <button
                                  onClick={() => setDetailPerusahaan(item)}
                                  className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                  title="Detail"
                                >
                                  <EyeIcon className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleEdit(item)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                                {canActivate(item.status_platform) && (
                                  <button
                                    onClick={() => openActivate(item)}
                                    className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                    title="Aktifkan kembali"
                                  >
                                    <CheckCircleIcon className="h-4 w-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => setDeactivateConfirmId(item.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Nonaktifkan"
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
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada perusahaan yang ditemukan' : 'Belum ada data perusahaan'}
                    </div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{item.nama_perusahaan}</div>
                            {item.email_owner && (
                              <div className="text-xs text-gray-500">{item.email_owner}</div>
                            )}
                          </div>
                          <div className="flex space-x-1">
                            <button
                              onClick={() => setDetailPerusahaan(item)}
                              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              <EyeIcon className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            {canActivate(item.status_platform) && (
                              <button
                                onClick={() => openActivate(item)}
                                className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                title="Aktifkan kembali"
                              >
                                <CheckCircleIcon className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => setDeactivateConfirmId(item.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1 pt-2 border-t border-gray-50">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Telepon:</span>
                            <span className="text-gray-700">{item.telepon || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Alamat:</span>
                            <span className="text-gray-700 text-right max-w-[60%]">{item.alamat || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500 pt-1">
                            <span>Status Platform:</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.status_platform)}`}>
                              {statusLabel(item.status_platform)}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Expired:</span>
                            <span>{formatDateTime(item.platform_expired_at)}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Dibuat:</span>
                            <span>{formatDateTime(item.created_at)}</span>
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
                        onClick={() => loadPerusahaan(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadPerusahaan(pagination.currentPage + 1)}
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
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-gradient-to-br from-blue-600 to-indigo-600 text-white px-6 pt-5 pb-7">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">
                    Manajemen Perusahaan
                  </span>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <h2 className="text-2xl font-bold mt-4">
                  {editingPerusahaan ? 'Edit Perusahaan' : 'Tambah Perusahaan'}
                </h2>
                {editingPerusahaan && (
                  <p className="text-sm text-blue-100/90 mt-1">
                    ID: {editingPerusahaan.id}
                  </p>
                )}
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="perusahaan-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Nama Perusahaan <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: PT Bengkel Sejahtera"
                      value={formData.nama_perusahaan}
                      onChange={e => setFormData(prev => ({ ...prev, nama_perusahaan: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Email Owner
                    </label>
                    <input
                      type="email"
                      className="input-field"
                      placeholder="owner@bengkel.com"
                      value={formData.email_owner}
                      onChange={e => setFormData(prev => ({ ...prev, email_owner: e.target.value }))}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Telepon
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: 021-12345678"
                      value={formData.telepon}
                      onChange={e => setFormData(prev => ({ ...prev, telepon: e.target.value }))}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Alamat
                    </label>
                    <textarea
                      className="input-field resize-none"
                      rows={3}
                      placeholder="Alamat lengkap perusahaan"
                      value={formData.alamat}
                      onChange={e => setFormData(prev => ({ ...prev, alamat: e.target.value }))}
                    />
                  </div>
                </form>
              </div>

              {/* Footer */}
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
                    form="perusahaan-form"
                    className="btn-primary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingPerusahaan
                        ? 'Perbarui Perusahaan'
                        : 'Tambah Perusahaan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Nonaktifkan ── */}
        {deactivateConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeactivateConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Nonaktifkan</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menangguhkan perusahaan ini? Status platform akan diset ke <strong>SUSPENDED</strong>. Perusahaan dapat diaktifkan kembali setelah melunasi tagihan.
              </p>
              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setDeactivateConfirmId(null)}
                  className="btn-secondary"
                  disabled={isDeactivating}
                >
                  Batal
                </button>
                <button
                  onClick={handleDeactivateConfirm}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                  disabled={isDeactivating}
                >
                  {isDeactivating ? 'Memproses...' : 'Nonaktifkan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Aktifkan Kembali ── */}
        {activateTarget && (
          <div className="modal-overlay" onClick={() => setActivateTarget(null)}>
            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Aktifkan Kembali Perusahaan</h2>
              <p className="text-gray-600 mb-4">
                <strong>{activateTarget.nama_perusahaan}</strong> saat ini berstatus{' '}
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBadgeClass(activateTarget.status_platform)}`}>
                  {statusLabel(activateTarget.status_platform)}
                </span>
                . Status akan dikembalikan ke <strong>Aktif</strong> dan seluruh jadwal masa toleransi
                hingga penghentian dikosongkan, sehingga tenant dapat beroperasi kembali.
              </p>

              {activateTarget.status_platform === 'TERMINATED' && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
                  Perusahaan ini sudah <strong>dihentikan permanen</strong>. Aktivasi akan memulihkan
                  akses login seluruh pengguna dan menjalankan kembali penagihan bulanan.
                </div>
              )}

              <label className="flex items-start gap-2 mb-6 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
                  checked={lunasiTagihan}
                  onChange={e => setLunasiTagihan(e.target.checked)}
                />
                <span className="text-sm text-gray-700">
                  Tandai semua tagihan tertunggak sebagai lunas
                  <span className="block text-xs text-gray-500">
                    Nonaktifkan bila tagihan akan ditagih ulang di luar sistem.
                  </span>
                </span>
              </label>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setActivateTarget(null)}
                  className="btn-secondary"
                  disabled={isActivating}
                >
                  Batal
                </button>
                <button
                  onClick={handleActivateConfirm}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                  disabled={isActivating}
                >
                  {isActivating ? 'Memproses...' : 'Aktifkan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Detail Lifecycle Platform ── */}
        {detailPerusahaan && (
          <Modal
            open
            onClose={() => setDetailPerusahaan(null)}
            title={detailPerusahaan.nama_perusahaan}
            contentClassName="max-w-lg max-h-[90vh] overflow-y-auto"
          >
            <div className="space-y-5">
              {/* Info umum */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Email Owner</span>
                  <span className="text-gray-800">{detailPerusahaan.email_owner || '-'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Telepon</span>
                  <span className="text-gray-800">{detailPerusahaan.telepon || '-'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Alamat</span>
                  <span className="text-gray-800 text-right max-w-[60%]">{detailPerusahaan.alamat || '-'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Dibuat</span>
                  <span className="text-gray-800">{formatDateTime(detailPerusahaan.created_at)}</span>
                </div>
              </div>

              {/* Status platform */}
              <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                <span className="text-sm font-semibold text-gray-700">Status Platform</span>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(detailPerusahaan.status_platform)}`}>
                  {statusLabel(detailPerusahaan.status_platform)}
                </span>
              </div>

              {/* Timeline lifecycle */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">
                  Timeline Platform
                </p>
                <div className="divide-y divide-gray-100 rounded-lg border border-gray-100 overflow-hidden">
                  {LIFECYCLE_PHASES.map(phase => {
                    const isCurrent = detailPerusahaan.status_platform === phase.status;
                    return (
                      <div
                        key={phase.field}
                        className={`flex justify-between items-center px-3 py-2 text-sm ${isCurrent ? statusBadgeClass(phase.status) : ''}`}
                      >
                        <span className={isCurrent ? 'font-semibold' : 'text-gray-500'}>
                          {phase.label}
                          {isCurrent && <span className="ml-2 text-[10px] uppercase font-bold">● saat ini</span>}
                        </span>
                        <span className={isCurrent ? 'font-semibold' : 'text-gray-800'}>
                          {formatDateTime(detailPerusahaan[phase.field] as string | null)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button onClick={() => setDetailPerusahaan(null)} className="btn-secondary">
                  Tutup
                </button>
                {canActivate(detailPerusahaan.status_platform) && (
                  <button
                    onClick={() => openActivate(detailPerusahaan)}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                    Aktifkan Kembali
                  </button>
                )}
              </div>
            </div>
          </Modal>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
