'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { userPerusahaanApi, userApi, perusahaanApi, cabangApi, roleApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  UserCircleIcon,
  PhoneIcon,
} from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface MembershipItem {
  id: number;
  userId: number | null;
  userNama: string | null;
  userEmail: string | null;
  perusahaanId: number | null;
  perusahaanNama: string | null;
  cabangId: number | null;
  cabangNama: string | null;
  roleId: number | null;
  roleNama: string | null;
  status: string | null;
  joinedAt: string | null;
  leftAt: string | null;
}

interface UserOption {
  id: number;
  nama: string;
  email: string;
}

interface PerusahaanOption {
  id: number;
  nama_perusahaan: string;
}

interface CabangOption {
  id: number;
  nama_cabang: string;
}

interface RoleOption {
  id: number;
  name: string;
  description: string;
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

const STATUS_OPTIONS = [
  { value: '1', label: 'Aktif' },
  { value: '0', label: 'Nonaktif' },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const statusLabel = (s: string | null) => {
  if (s === '1') return 'Aktif';
  if (s === '0') return 'Nonaktif';
  return s || '-';
};

const statusBadgeClass = (s: string | null) => {
  if (s === '1') return 'bg-green-100 text-green-700';
  if (s === '0') return 'bg-gray-100 text-gray-600';
  return 'bg-gray-100 text-gray-600';
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function UserPerusahaanPage() {
  const [list, setList] = useState<MembershipItem[]>([]);
  const [perusahaanList, setPerusahaanList] = useState<PerusahaanOption[]>([]);
  const [roleList, setRoleList] = useState<RoleOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [perusahaanFilter, setPerusahaanFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MembershipItem | null>(null);
  const [formData, setFormData] = useState({
    userId: '',
    perusahaanId: '',
    cabangId: '',
    roleId: '',
    status: '1',
  });

  // User picker (form, tambah saja)
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [userSearch, setUserSearch] = useState('');

  // Cabang options sesuai perusahaan terpilih (form)
  const [cabangOptions, setCabangOptions] = useState<CabangOption[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load dropdown options ──────────────────────────────────────────────────

  const loadPerusahaan = useCallback(async () => {
    try {
      const res = await perusahaanApi.admin.getAll({ perPage: 100 });
      const items = (res as any)?.data?.data ?? [];
      setPerusahaanList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  const loadRoles = useCallback(async () => {
    try {
      const res = await roleApi.getAll({ perPage: 100 });
      const items: RoleOption[] = (res as any)?.data?.data ?? [];
      setRoleList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadPerusahaan();
    loadRoles();
  }, [loadPerusahaan, loadRoles]);

  // ─── Load users for picker (debounced) ──────────────────────────────────────

  const loadUserOptions = useCallback(async (search = '') => {
    try {
      const res = await userApi.admin.getAll({ perPage: 50, search: search || undefined });
      const items: UserOption[] = (res as any)?.data?.data ?? [];
      setUserOptions(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    if (!showModal || editingItem) return;
    const t = setTimeout(() => loadUserOptions(userSearch), 400);
    return () => clearTimeout(t);
  }, [userSearch, showModal, editingItem, loadUserOptions]);

  // ─── Load cabang options sesuai perusahaan terpilih ─────────────────────────

  const loadCabangOptions = useCallback(async (perusahaanId: string) => {
    if (!perusahaanId) {
      setCabangOptions([]);
      return;
    }
    try {
      const res = await cabangApi.admin.getByPerusahaan(Number(perusahaanId));
      const items = (res as any)?.data?.data ?? (res as any)?.data ?? [];
      setCabangOptions(Array.isArray(items) ? items : []);
    } catch {
      setCabangOptions([]);
    }
  }, []);

  useEffect(() => {
    loadCabangOptions(formData.perusahaanId);
  }, [formData.perusahaanId, loadCabangOptions]);

  // ─── Load membership list ────────────────────────────────────────────────────

  const loadList = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await userPerusahaanApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        roleId: roleFilter ? Number(roleFilter) : undefined,
        perusahaanId: perusahaanFilter ? Number(perusahaanFilter) : undefined,
      });
      const resData = (res as any)?.data;
      const items: MembershipItem[] = resData?.data ?? [];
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
      showError(err.message || 'Gagal memuat data keanggotaan');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, roleFilter, perusahaanFilter, pagination.perPage]);

  useEffect(() => {
    loadList(1);
  }, [loadList]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ userId: '', perusahaanId: '', cabangId: '', roleId: '', status: '1' });
    setUserSearch('');
    setEditingItem(null);
    setShowModal(false);
  };

  const handleAdd = () => {
    setEditingItem(null);
    setFormData({ userId: '', perusahaanId: '', cabangId: '', roleId: '', status: '1' });
    setUserSearch('');
    setShowModal(true);
  };

  const handleEdit = (item: MembershipItem) => {
    setEditingItem(item);
    setFormData({
      userId: item.userId != null ? String(item.userId) : '',
      perusahaanId: item.perusahaanId != null ? String(item.perusahaanId) : '',
      cabangId: item.cabangId != null ? String(item.cabangId) : '',
      roleId: item.roleId != null ? String(item.roleId) : '',
      status: item.status || '1',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingItem && !formData.userId) return showError('User wajib dipilih');
    if (!formData.roleId) return showError('Role wajib dipilih');

    setIsSubmitting(true);
    try {
      if (editingItem) {
        await userPerusahaanApi.update(editingItem.id, {
          perusahaanId: formData.perusahaanId ? Number(formData.perusahaanId) : undefined,
          cabangId: formData.cabangId ? Number(formData.cabangId) : undefined,
          roleId: formData.roleId ? Number(formData.roleId) : undefined,
          status: formData.status,
        });
        showSuccess('Keanggotaan berhasil diperbarui');
      } else {
        await userPerusahaanApi.create({
          userId: Number(formData.userId),
          perusahaanId: formData.perusahaanId ? Number(formData.perusahaanId) : undefined,
          cabangId: formData.cabangId ? Number(formData.cabangId) : undefined,
          roleId: Number(formData.roleId),
          status: formData.status,
        });
        showSuccess('Keanggotaan berhasil ditambahkan');
      }
      resetForm();
      await loadList(editingItem ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ──────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await userPerusahaanApi.delete(deleteConfirmId);
      showSuccess('Keanggotaan berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadList(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus keanggotaan');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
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
              <h1 className="text-2xl font-bold text-gray-900">Keanggotaan User</h1>
              <p className="text-gray-600">
                Kelola penugasan user pada perusahaan, cabang, dan role.
              </p>
            </div>
            <button onClick={handleAdd} className="btn-primary flex items-center">
              <PlusIcon className="h-5 w-5 mr-2" />
              Tambah Keanggotaan
            </button>
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama atau email user..."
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
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            >
              <option value="">Semua Role</option>
              {roleList.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <select
              className="input-field md:col-span-4"
              value={perusahaanFilter}
              onChange={e => setPerusahaanFilter(e.target.value)}
            >
              <option value="">Semua Perusahaan</option>
              {perusahaanList.map(p => (
                <option key={p.id} value={p.id}>{p.nama_perusahaan}</option>
              ))}
            </select>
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
                        <th className="table-header">User</th>
                        <th className="table-header">Perusahaan</th>
                        <th className="table-header">Cabang</th>
                        <th className="table-header">Role</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada keanggotaan yang ditemukan' : 'Belum ada data keanggotaan'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">
                                  {item.userNama?.charAt(0).toUpperCase() || '?'}
                                </div>
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{item.userNama || '-'}</div>
                                  <div className="text-xs text-gray-500">{item.userEmail || '-'}</div>
                                </div>
                              </div>
                            </td>
                            <td className="table-cell text-sm text-gray-600">{item.perusahaanNama || '-'}</td>
                            <td className="table-cell text-sm text-gray-600">{item.cabangNama || '-'}</td>
                            <td className="table-cell text-sm text-gray-600">{item.roleNama || '-'}</td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.status)}`}>
                                {statusLabel(item.status)}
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

                {/* Mobile */}
                <div className="lg:hidden space-y-4">
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada keanggotaan yang ditemukan' : 'Belum ada data keanggotaan'}
                    </div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                              {item.userNama?.charAt(0).toUpperCase() || '?'}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-gray-900">{item.userNama || '-'}</div>
                              <div className="text-xs text-gray-500">{item.userEmail || '-'}</div>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-1 pt-2 border-t border-gray-50">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Perusahaan:</span>
                            <span className="text-gray-700">{item.perusahaanNama || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Cabang:</span>
                            <span className="text-gray-700">{item.cabangNama || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Role:</span>
                            <span className="text-gray-700">{item.roleNama || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500 pt-1">
                            <span>Status:</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.status)}`}>
                              {statusLabel(item.status)}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                          <button onClick={() => handleEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                            <TrashIcon className="h-4 w-4" />
                          </button>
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
                        onClick={() => loadList(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadList(pagination.currentPage + 1)}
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
              className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white px-6 pt-5 pb-7 relative">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold opacity-90">
                    <UserCircleIcon className="h-4 w-4" />
                    Keanggotaan User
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
                  {editingItem ? 'Edit Keanggotaan' : 'Tambah Keanggotaan'}
                </h2>
                <p className="text-sm text-indigo-100/90 mt-1">
                  {editingItem
                    ? `Perbarui penugasan untuk ${editingItem.userNama || editingItem.userEmail || 'user ini'}.`
                    : 'Tugaskan user yang sudah ada ke perusahaan, cabang & role.'}
                </p>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="membership-form" onSubmit={handleSubmit} className="space-y-5">

                  {/* User — read-only saat edit */}
                  {editingItem ? (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3">
                      <div className="text-[11px] uppercase tracking-wider text-indigo-500 font-semibold">User</div>
                      <div className="text-sm font-bold text-indigo-800">{editingItem.userNama || '-'}</div>
                      <div className="text-xs text-indigo-500">{editingItem.userEmail || '-'}</div>
                    </div>
                  ) : (
                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
                        <UserCircleIcon className="h-4 w-4 text-indigo-500" />
                        User <span className="text-red-500">*</span>
                      </label>

                      <div className="relative mb-2">
                        <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Cari nama atau email user..."
                          className="input-field pl-10"
                          value={userSearch}
                          onChange={e => setUserSearch(e.target.value)}
                        />
                      </div>

                      <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 max-h-56 overflow-y-auto bg-white">
                        {userOptions.length === 0 ? (
                          <div className="text-center text-sm text-gray-500 py-6">
                            Tidak ada user ditemukan
                          </div>
                        ) : (
                          userOptions.map(u => {
                            const selected = formData.userId === u.id.toString();
                            return (
                              <button
                                type="button"
                                key={u.id}
                                onClick={() => setFormData(prev => ({ ...prev, userId: u.id.toString() }))}
                                className={`w-full text-left px-3 py-2.5 flex items-center gap-3 transition-colors ${
                                  selected ? 'bg-indigo-50 hover:bg-indigo-50' : 'hover:bg-gray-50'
                                }`}
                              >
                                <div className={`h-9 w-9 rounded-lg flex items-center justify-center font-bold text-sm ${
                                  selected ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-600'
                                }`}>
                                  {u.nama?.charAt(0).toUpperCase() || '?'}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-gray-900 truncate">{u.nama}</div>
                                  {u.email && (
                                    <div className="text-xs text-gray-500 flex items-center gap-1">
                                      <PhoneIcon className="h-3 w-3" />
                                      {u.email}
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
                  )}

                  {/* Perusahaan & Cabang */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Perusahaan</label>
                      <select
                        className="input-field"
                        value={formData.perusahaanId}
                        onChange={e => setFormData(prev => ({ ...prev, perusahaanId: e.target.value, cabangId: '' }))}
                      >
                        <option value="">Tanpa Perusahaan (global)</option>
                        {perusahaanList.map(p => (
                          <option key={p.id} value={p.id}>{p.nama_perusahaan}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Cabang</label>
                      <select
                        className="input-field"
                        value={formData.cabangId}
                        onChange={e => setFormData(prev => ({ ...prev, cabangId: e.target.value }))}
                        disabled={!formData.perusahaanId}
                      >
                        <option value="">Tanpa Cabang</option>
                        {cabangOptions.map(c => (
                          <option key={c.id} value={c.id}>{c.nama_cabang}</option>
                        ))}
                      </select>
                      {!formData.perusahaanId && (
                        <p className="text-xs text-gray-400 mt-1">Pilih perusahaan dulu untuk memilih cabang.</p>
                      )}
                    </div>
                  </div>

                  {/* Role & Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Role <span className="text-red-500">*</span>
                      </label>
                      <select
                        className="input-field"
                        value={formData.roleId}
                        onChange={e => setFormData(prev => ({ ...prev, roleId: e.target.value }))}
                        required
                      >
                        <option value="">Pilih Role</option>
                        {roleList.map(r => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Status</label>
                      <select
                        className="input-field"
                        value={formData.status}
                        onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                      >
                        {STATUS_OPTIONS.map(s => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    </div>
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
                    form="membership-form"
                    className="btn-primary w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingItem
                        ? 'Perbarui Keanggotaan'
                        : 'Tambah Keanggotaan'}
                  </button>
                </div>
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
                Apakah Anda yakin ingin menghapus keanggotaan ini? Tindakan ini tidak dapat dibatalkan.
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
