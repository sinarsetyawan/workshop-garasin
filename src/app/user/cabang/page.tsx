'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { userApi, cabangApi, roleApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  UserCircleIcon,
} from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface UserItem {
  id: number;
  email: string;
  nama: string;
  noTelepon: string | null;
  alamat: string | null;
  status: string | null;
  roleId: number | null;
  roleNama: string | null;
  perusahaanId: number | null;
  cabangId: number | null;
  namaCabang: string | null;
  googleId: string | null;
  profilePicture: string | null;
  emailVerified: boolean | null;
  createdAt: string | null;
  updatedAt: string | null;
  // Khusus role Mekanik
  kodeMekanik?: string | null;
  spesialisasi?: string | null;
  pengalaman?: string | null;
  cabangIds?: number[] | null;
}

interface CabangOption {
  id: number;
  nama_cabang: string;
  kode_cabang: string | null;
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

export default function UserPage() {
  const { user, isSuperAdmin, hasPermission } = useAuth();
  const canCreate = hasPermission('USER_CREATE');
  const canUpdate = hasPermission('USER_UPDATE');
  const canDelete = hasPermission('USER_DELETE');

  const myRole = (user?.roleNama ?? '').toLowerCase();
  const isOwner = myRole === 'owner';
  const isPrivileged = isOwner || isSuperAdmin; // boleh kelola Admin & Owner, lintas cabang

  // Admin di-scope ke cabang-nya sendiri; Owner/SuperAdmin lintas cabang.
  const lockedCabangId = !isPrivileged && user?.cabangId != null ? user.cabangId : null;

  // Boleh-kah current user mengelola baris target?
  const canManageRow = (item: UserItem) => {
    if (isPrivileged) return true;
    const r = (item.roleNama ?? '').toLowerCase();
    return r !== 'owner' && r !== 'admin'; // Admin tidak boleh sentuh Admin/Owner
  };

  const [list, setList] = useState<UserItem[]>([]);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [roleList, setRoleList] = useState<RoleOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('1');
  const [cabangFilter, setCabangFilter] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    nama: '',
    noTelepon: '',
    alamat: '',
    roleId: '',
    cabangId: '',
    status: '1',
    newPassword: '',
    // Khusus role Mekanik
    spesialisasi: '',
    pengalaman: '',
    cabangIds: [] as number[],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pengecekan email terdaftar (mode tambah keanggotaan)
  const [emailCheck, setEmailCheck] = useState<{
    exists: boolean;
    nama: string | null;
    alreadyMember: boolean;
  } | null>(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const isMembershipMode = !editingUser && !!emailCheck?.exists;

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load cabang options ────────────────────────────────────────────────────

  const loadCabang = useCallback(async () => {
    try {
      const res = await cabangApi.getAll({ limit: 100 });
      const items = (res as any)?.data?.data ?? [];
      setCabangList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  const loadRoles = useCallback(async () => {
    try {
      const res = await roleApi.getCabangOptions();
      const items: RoleOption[] = (res as any)?.data ?? [];
      setRoleList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadCabang();
    loadRoles();
  }, [loadCabang, loadRoles]);

  // ─── Load users ─────────────────────────────────────────────────────────────

  const loadUsers = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await userApi.cabang.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        cabangId: lockedCabangId ?? (cabangFilter ? Number(cabangFilter) : undefined),
      });
      const resData = (res as any)?.data;
      const items: UserItem[] = resData?.data ?? [];
      // Dedupe berdasarkan id untuk mencegah duplicate key di React
      const uniqueItems = Array.from(new Map(items.map((u) => [u.id, u])).values());
      setList(uniqueItems);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      showError(err.message || 'Gagal memuat data user');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, statusFilter, cabangFilter, pagination.perPage, lockedCabangId]);

  useEffect(() => {
    loadUsers(1);
  }, [loadUsers]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // Cek email terdaftar saat menambah user (debounced)
  useEffect(() => {
    if (!showModal || editingUser) return;
    const email = formData.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailCheck(null);
      setIsCheckingEmail(false);
      return;
    }
    setIsCheckingEmail(true);
    const t = setTimeout(async () => {
      try {
        const res = await userApi.cabang.lookup(email);
        const data = (res as any)?.data;
        setEmailCheck({
          exists: !!data?.exists,
          nama: data?.nama ?? null,
          alreadyMember: !!data?.alreadyMember,
        });
        if (data?.exists && data?.nama) {
          setFormData(prev => (prev.nama ? prev : { ...prev, nama: data.nama }));
        }
      } catch {
        setEmailCheck(null);
      } finally {
        setIsCheckingEmail(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [formData.email, showModal, editingUser]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const emptyForm = () => ({
    email: '',
    password: '',
    nama: '',
    noTelepon: '',
    alamat: '',
    roleId: '',
    cabangId: lockedCabangId != null ? String(lockedCabangId) : '',
    status: '1',
    newPassword: '',
    spesialisasi: '',
    pengalaman: '',
    cabangIds: lockedCabangId != null ? [lockedCabangId] : [],
  });

  const resetForm = () => {
    setFormData(emptyForm());
    setEmailCheck(null);
    setIsCheckingEmail(false);
    setEditingUser(null);
    setShowModal(false);
  };

  const handleAdd = () => {
    setEditingUser(null);
    setEmailCheck(null);
    setIsCheckingEmail(false);
    setFormData(emptyForm());
    setShowModal(true);
  };

  const handleEdit = (item: UserItem) => {
    setEditingUser(item);
    setFormData({
      email: item.email,
      password: '',
      nama: item.nama || '',
      noTelepon: item.noTelepon || '',
      alamat: item.alamat || '',
      roleId: item.roleId != null ? String(item.roleId) : '',
      cabangId: item.cabangId != null ? String(item.cabangId) : '',
      status: item.status || '1',
      newPassword: '',
      spesialisasi: item.spesialisasi || '',
      pengalaman: item.pengalaman || '',
      cabangIds: item.cabangIds ?? [],
    });
    setShowModal(true);
  };

  const toggleCabang = (id: number) => {
    setFormData(prev => ({
      ...prev,
      cabangIds: prev.cabangIds.includes(id)
        ? prev.cabangIds.filter(c => c !== id)
        : [...prev.cabangIds, id],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingUser) {
      if (!formData.email.trim()) return showError('Email wajib diisi');
      if (emailCheck?.alreadyMember) {
        return showError('Email ini sudah menjadi anggota perusahaan ini');
      }
      if (!isMembershipMode) {
        if (!formData.password.trim()) return showError('Password wajib diisi');
        if (formData.password.length < 6) return showError('Password minimal 6 karakter');
      }
    } else {
      if (formData.newPassword && formData.newPassword.length < 6) {
        return showError('Password baru minimal 6 karakter');
      }
    }
    if (!formData.nama.trim()) return showError('Nama wajib diisi');

    // Role Mekanik: penempatan multi-cabang wajib ≥1 cabang.
    const selectedRoleName = roleList.find(r => String(r.id) === formData.roleId)?.name?.toLowerCase();
    const isMekanik = selectedRoleName === 'mekanik';
    if (isMekanik && formData.cabangIds.length === 0) {
      return showError('Pilih minimal satu cabang penempatan untuk mekanik');
    }

    // Field khusus mekanik dikirim hanya bila role Mekanik.
    const mekanikFields = isMekanik
      ? {
          spesialisasi: formData.spesialisasi.trim() || undefined,
          pengalaman: formData.pengalaman.trim() || undefined,
          cabangIds: formData.cabangIds,
        }
      : {};

    setIsSubmitting(true);

    try {
      if (editingUser) {
        await userApi.cabang.update(editingUser.id, {
          nama: formData.nama.trim(),
          noTelepon: formData.noTelepon.trim() || undefined,
          alamat: formData.alamat.trim() || undefined,
          status: formData.status,
          roleId: formData.roleId ? Number(formData.roleId) : undefined,
          cabangId: formData.cabangId ? Number(formData.cabangId) : null,
          newPassword: formData.newPassword || undefined,
          ...mekanikFields,
        });
        showSuccess('User berhasil diperbarui');
      } else {
        await userApi.cabang.create({
          email: formData.email.trim(),
          // Mode keanggotaan: identitas sudah ada, password di-ignore backend.
          // Kirim placeholder acak ≥6 char agar lolos validasi DTO.
          password: isMembershipMode ? crypto.randomUUID().slice(0, 12) : formData.password,
          nama: formData.nama.trim(),
          noTelepon: formData.noTelepon.trim() || undefined,
          alamat: formData.alamat.trim() || undefined,
          roleId: formData.roleId ? Number(formData.roleId) : undefined,
          cabangId: formData.cabangId ? Number(formData.cabangId) : undefined,
          status: formData.status,
          ...mekanikFields,
        });
        showSuccess(isMembershipMode
          ? 'User ditambahkan sebagai anggota cabang'
          : 'User berhasil ditambahkan');
      }
      resetForm();
      await loadUsers(editingUser ? pagination.currentPage : 1);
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
      await userApi.cabang.deactivate(deleteConfirmId);
      showSuccess('User berhasil dinonaktifkan');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadUsers(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menonaktifkan user');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  // Role yang boleh di-assign dari dropdown (API sudah exclude Owner & SuperAdmin).
  const assignableRoles = roleList.filter((r) => {
    const n = r.name.toLowerCase();
    if (n === 'owner' || n === 'superadmin') return false; // tak bisa assign Owner
    if (!isPrivileged && n === 'admin') return false;       // Admin hanya Kasir/Gudang
    return true;
  });

  // Saat mengedit user ber-role Owner, role-nya dikunci agar tetap Owner.
  const isRoleLocked = !!editingUser && (editingUser.roleNama ?? '').toLowerCase() === 'owner';

  // Role Mekanik: user juga otomatis terdaftar sebagai mekanik pada cabang terpilih.
  const selectedRoleIsMekanik =
    roleList.find(r => String(r.id) === formData.roleId)?.name?.toLowerCase() === 'mekanik';

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Manajemen User</h1>
              <p className="text-gray-600">Kelola user, admin, dan staf dalam perusahaan ini.</p>
            </div>
            {canCreate && (
              <button onClick={handleAdd} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah User
              </button>
            )}
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama atau email..."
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
            {lockedCabangId == null && (
              <select
                className="input-field"
                value={cabangFilter}
                onChange={e => setCabangFilter(e.target.value)}
              >
                <option value="">Semua Cabang</option>
                {cabangList.map(c => (
                  <option key={c.id} value={c.id}>{c.nama_cabang}</option>
                ))}
              </select>
            )}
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
                        <th className="table-header">Nama</th>
                        <th className="table-header">Email</th>
                        <th className="table-header">Telepon</th>
                        <th className="table-header">Role</th>
                        <th className="table-header">Cabang</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada user yang ditemukan' : 'Belum ada data user'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <div className="flex items-center gap-3">
                                {item.profilePicture ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={item.profilePicture} alt={item.nama} className="h-8 w-8 rounded-full object-cover" />
                                ) : (
                                  <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm">
                                    {item.nama?.charAt(0).toUpperCase() || '?'}
                                  </div>
                                )}
                                <div>
                                  <div className="text-sm font-medium text-gray-900">{item.nama || '-'}</div>
                                  {item.googleId && (
                                    <div className="text-[10px] text-gray-400">Google</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="table-cell text-sm text-gray-600">{item.email}</td>
                            <td className="table-cell text-sm text-gray-600">{item.noTelepon || '-'}</td>
                            <td className="table-cell text-sm text-gray-600">{item.roleNama || '-'}</td>
                            <td className="table-cell text-sm text-gray-600">{item.namaCabang || '-'}</td>
                            <td className="table-cell">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadgeClass(item.status)}`}>
                                {statusLabel(item.status)}
                              </span>
                            </td>
                            <td className="table-cell">
                              {(() => {
                                const manageable = canManageRow(item);
                                const showEdit = canUpdate && manageable;
                                const showDelete = canDelete && manageable;
                                return (
                                  <div className="flex space-x-2">
                                    {showEdit && (
                                      <button
                                        onClick={() => handleEdit(item)}
                                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                        title="Edit"
                                      >
                                        <PencilIcon className="h-4 w-4" />
                                      </button>
                                    )}
                                    {showDelete && (
                                      <button
                                        onClick={() => setDeleteConfirmId(item.id)}
                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Nonaktifkan"
                                      >
                                        <TrashIcon className="h-4 w-4" />
                                      </button>
                                    )}
                                    {!showEdit && !showDelete && (
                                      <span className="text-xs text-gray-400">-</span>
                                    )}
                                  </div>
                                );
                              })()}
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
                      {searchTerm ? 'Tidak ada user yang ditemukan' : 'Belum ada data user'}
                    </div>
                  ) : (
                    list.map((item) => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            {item.profilePicture ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.profilePicture} alt={item.nama} className="h-10 w-10 rounded-full object-cover" />
                            ) : (
                              <div className="h-10 w-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                                {item.nama?.charAt(0).toUpperCase() || '?'}
                              </div>
                            )}
                            <div>
                              <div className="text-sm font-semibold text-gray-900">{item.nama || '-'}</div>
                              <div className="text-xs text-gray-500">{item.email}</div>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-1 pt-2 border-t border-gray-50">
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Telepon:</span>
                            <span className="text-gray-700">{item.noTelepon || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Role:</span>
                            <span className="text-gray-700">{item.roleNama || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Cabang:</span>
                            <span className="text-gray-700">{item.namaCabang || '-'}</span>
                          </div>
                          <div className="flex justify-between text-xs text-gray-500 pt-1">
                            <span>Status:</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium leading-none ${statusBadgeClass(item.status)}`}>
                              {statusLabel(item.status)}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                          {canUpdate && canManageRow(item) && (
                            <button onClick={() => handleEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && canManageRow(item) && (
                            <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          )}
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
                        onClick={() => loadUsers(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadUsers(pagination.currentPage + 1)}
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
                    Manajemen User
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
                  {editingUser ? 'Edit User' : 'Tambah User'}
                </h2>
                <p className="text-sm text-indigo-100/90 mt-1">
                  {editingUser
                    ? `Perbarui data user ${editingUser.email}.`
                    : 'Buat akun user baru dalam perusahaan ini.'}
                </p>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Email <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        className="input-field"
                        placeholder="user@bengkel.com"
                        value={formData.email}
                        onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                        disabled={!!editingUser}
                        required={!editingUser}
                      />
                      {editingUser && (
                        <p className="text-xs text-gray-400 mt-1">Email tidak dapat diubah.</p>
                      )}
                      {!editingUser && isCheckingEmail && (
                        <p className="text-xs text-gray-400 mt-1">Mengecek email…</p>
                      )}
                      {!editingUser && emailCheck?.exists && emailCheck.alreadyMember && (
                        <div className="mt-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                          Email ini sudah menjadi anggota perusahaan ini.
                        </div>
                      )}
                      {!editingUser && emailCheck?.exists && !emailCheck.alreadyMember && (
                        <div className="mt-2 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 text-xs text-indigo-700">
                          Email terdaftar atas nama <span className="font-semibold">{emailCheck.nama || '-'}</span>.
                          User akan ditambahkan sebagai anggota cabang — password tidak diperlukan.
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Nama Lengkap <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Budi Santoso"
                        value={formData.nama}
                        onChange={e => setFormData(prev => ({ ...prev, nama: e.target.value }))}
                        readOnly={isMembershipMode}
                        required
                      />
                      {isMembershipMode && (
                        <p className="text-xs text-gray-400 mt-1">Nama mengikuti data user terdaftar.</p>
                      )}
                    </div>
                  </div>

                  {!editingUser && !isMembershipMode ? (
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Password <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="password"
                        className="input-field"
                        placeholder="Minimal 6 karakter"
                        value={formData.password}
                        onChange={e => setFormData(prev => ({ ...prev, password: e.target.value }))}
                        required
                        minLength={6}
                      />
                    </div>
                  ) : editingUser ? (
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Password Baru (opsional)
                      </label>
                      <input
                        type="password"
                        className="input-field"
                        placeholder="Kosongkan jika tidak ingin mengubah"
                        value={formData.newPassword}
                        onChange={e => setFormData(prev => ({ ...prev, newPassword: e.target.value }))}
                        minLength={6}
                      />
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Nomor Telepon
                      </label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="081234567890"
                        value={formData.noTelepon}
                        onChange={e => setFormData(prev => ({ ...prev, noTelepon: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Role
                      </label>
                      <select
                        className="input-field"
                        value={formData.roleId}
                        onChange={e => setFormData(prev => ({ ...prev, roleId: e.target.value }))}
                        disabled={isRoleLocked}
                      >
                        <option value="">Pilih Role</option>
                        {isRoleLocked && (
                          <option value={formData.roleId}>{editingUser?.roleNama}</option>
                        )}
                        {assignableRoles.map(r => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                      {isRoleLocked && (
                        <p className="text-xs text-gray-400 mt-1">Role Owner tidak dapat diubah.</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Alamat
                    </label>
                    <textarea
                      className="input-field resize-none"
                      rows={2}
                      placeholder="Alamat lengkap"
                      value={formData.alamat}
                      onChange={e => setFormData(prev => ({ ...prev, alamat: e.target.value }))}
                    />
                  </div>

                  {/* Field khusus role Mekanik */}
                  {selectedRoleIsMekanik && (
                    <>
                      {editingUser?.kodeMekanik && (
                        <p className="text-xs text-gray-500">
                          Kode Mekanik: <span className="font-semibold text-gray-700">{editingUser.kodeMekanik}</span>
                        </p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Spesialisasi
                          </label>
                          <input
                            type="text"
                            className="input-field"
                            placeholder="Contoh: Kaki-kaki, motor bebek"
                            value={formData.spesialisasi}
                            onChange={e => setFormData(prev => ({ ...prev, spesialisasi: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Pengalaman
                          </label>
                          <input
                            type="text"
                            className="input-field"
                            placeholder="Contoh: 5 tahun di Astra Honda"
                            value={formData.pengalaman}
                            onChange={e => setFormData(prev => ({ ...prev, pengalaman: e.target.value }))}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          Cabang Penempatan <span className="text-red-500">*</span>
                        </label>
                        <p className="text-xs text-gray-500 mb-2">
                          Mekanik dapat ditempatkan di beberapa cabang (mutasi / pinjam antar cabang).
                        </p>
                        {cabangList.length === 0 ? (
                          <p className="text-sm text-gray-400">Belum ada data cabang.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-lg border border-gray-200 p-3">
                            {cabangList.map(c => {
                              const disabled = lockedCabangId != null && c.id !== lockedCabangId;
                              return (
                                <label key={c.id} className={`flex items-center gap-2 select-none ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}>
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-gray-300"
                                    checked={formData.cabangIds.includes(c.id)}
                                    disabled={disabled}
                                    onChange={() => toggleCabang(c.id)}
                                  />
                                  <span className="text-sm text-gray-700">{c.nama_cabang}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                        {lockedCabangId != null && (
                          <p className="text-xs text-gray-400 mt-1">Penempatan dikunci ke cabang Anda.</p>
                        )}
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {!selectedRoleIsMekanik && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                          Cabang
                        </label>
                        <select
                          className="input-field"
                          value={formData.cabangId}
                          onChange={e => setFormData(prev => ({ ...prev, cabangId: e.target.value }))}
                          disabled={lockedCabangId != null}
                        >
                          <option value="">Tanpa Cabang</option>
                          {cabangList.map(c => (
                            <option key={c.id} value={c.id}>{c.nama_cabang}</option>
                          ))}
                        </select>
                        {lockedCabangId != null && (
                          <p className="text-xs text-gray-400 mt-1">Cabang dikunci ke cabang Anda.</p>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Status
                      </label>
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
                    form="user-form"
                    className="btn-primary w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700"
                    disabled={isSubmitting || (!editingUser && !!emailCheck?.alreadyMember)}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingUser
                        ? 'Perbarui User'
                        : isMembershipMode
                          ? 'Tambah Anggota'
                          : 'Tambah User'}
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
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Nonaktifkan</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menonaktifkan user ini? User akan diset ke status nonaktif dan dapat diaktifkan kembali nanti.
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
                  {isDeleting ? 'Memproses...' : 'Nonaktifkan'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
