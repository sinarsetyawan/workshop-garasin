'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { roleApi, permissionApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  PencilIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Permission {
  id: number;
  code: string;
  description: string;
}

interface Role {
  id: number;
  name: string;
  description: string;
  permissions: Permission[];
  // true bila permission role ini berasal dari override khusus tenant aktif.
  overridden?: boolean;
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

const GROUP_LABELS: Record<string, string> = {
  MENU: 'Akses Menu',
  PELANGGAN: 'Pelanggan',
  LAYANAN: 'Layanan',
  MEKANIK: 'Mekanik',
  BARANG: 'Barang',
  TRANSAKSI: 'Transaksi',
  RETUR: 'Retur',
  REFUND: 'Refund',
  MASTER: 'Master Data',
  JADWAL: 'Jadwal',
  SUPPLIER: 'Supplier',
  ANTRIAN: 'Antrian',
  BOOKING: 'Booking',
  CABANG: 'Cabang',
  PERUSAHAAN: 'Perusahaan',
  USER: 'Management User',
  ROLE: 'Role & Akses',
};

// Role yang tidak boleh di-override per tenant (menghindari self-lockout).
const NON_OVERRIDABLE = new Set(['owner', 'superadmin']);
const isOverridable = (name: string) => !NON_OVERRIDABLE.has((name ?? '').toLowerCase());

// Permission untuk menu platform-level; hanya SuperAdmin yang boleh mengaturnya.
// Harus konsisten dengan SUPERADMIN_ROUTES di ProtectedRoute.tsx dan dengan
// SUPERADMIN_ONLY_PERMISSIONS di RoleService.java (backend yang menegakkan).
const SUPERADMIN_ONLY_PERMISSIONS = new Set([
  'MENU_PERUSAHAAN',
  'USER_LINTAS_PERUSAHAAN',
  'MENU_MASTER_PARAMETER',
]);

const prefixOf = (code: string) => code.split('_')[0];

const labelOfPrefix = (prefix: string) => GROUP_LABELS[prefix] ?? prefix;

const groupPermissions = (perms: Permission[]) => {
  const acc: Record<string, Permission[]> = {};
  for (const p of perms) {
    const key = prefixOf(p.code);
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
  }
  Object.values(acc).forEach(arr => arr.sort((a, b) => a.code.localeCompare(b.code)));
  return acc;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function RolePage() {
  const { user, isSuperAdmin } = useAuth();
  // Override akses role per-tenant hanya untuk Owner & SuperAdmin.
  const canManage = isSuperAdmin || user?.roleNama === 'Owner';

  const [roleList, setRoleList] = useState<Role[]>([]);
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

  const [allPermissions, setAllPermissions] = useState<Permission[]>([]);
  const [permissionsLoading, setPermissionsLoading] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState<{ name: string; description: string; permissionIds: number[] }>({
    name: '',
    description: '',
    permissionIds: [],
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Permission platform-level disembunyikan dari picker saat mode non-superadmin.
  const visiblePermissions = useMemo(
    () => isSuperAdmin
      ? allPermissions
      : allPermissions.filter(p => !SUPERADMIN_ONLY_PERMISSIONS.has(p.code)),
    [allPermissions, isSuperAdmin],
  );
  const groupedPermissions = useMemo(() => groupPermissions(visiblePermissions), [visiblePermissions]);
  const selectedSet = useMemo(() => new Set(formData.permissionIds), [formData.permissionIds]);
  // Hanya hitung yang benar-benar terlihat agar angkanya cocok dengan checkbox.
  const visibleSelectedCount = useMemo(
    () => visiblePermissions.filter(p => selectedSet.has(p.id)).length,
    [visiblePermissions, selectedSet],
  );

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadRoles = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await roleApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
      });
      const resData = (res as any)?.data;
      const items: Role[] = resData?.data ?? [];
      setRoleList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      showError(err.message || 'Gagal memuat data role');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, pagination.perPage]);

  const loadPermissions = useCallback(async () => {
    try {
      setPermissionsLoading(true);
      const res = await permissionApi.getAll();
      const items: Permission[] = (res as any)?.data ?? [];
      setAllPermissions(Array.isArray(items) ? items : []);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat daftar permission');
    } finally {
      setPermissionsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoles(1);
    loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  useEffect(() => {
    loadRoles(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ name: '', description: '', permissionIds: [] });
    setEditingRole(null);
    setShowModal(false);
  };

  const handleEdit = (item: Role) => {
    setEditingRole(item);
    setFormData({
      name: item.name,
      description: item.description ?? '',
      permissionIds: (item.permissions ?? []).map(p => p.id),
    });
    setShowModal(true);
  };

  const togglePermission = (id: number) => {
    setFormData(prev => {
      const exists = prev.permissionIds.includes(id);
      return {
        ...prev,
        permissionIds: exists
          ? prev.permissionIds.filter(x => x !== id)
          : [...prev.permissionIds, id],
      };
    });
  };

  const toggleGroup = (prefix: string) => {
    const group = groupedPermissions[prefix] ?? [];
    const allSelected = group.every(p => selectedSet.has(p.id));
    setFormData(prev => {
      const next = new Set(prev.permissionIds);
      if (allSelected) {
        group.forEach(p => next.delete(p.id));
      } else {
        group.forEach(p => next.add(p.id));
      }
      return { ...prev, permissionIds: Array.from(next) };
    });
  };

  // Simpan override permission untuk tenant aktif (bukan mengubah role global).
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;

    // Permission yang disembunyikan dari picker tidak boleh ikut terhapus hanya
    // karena tidak pernah dirender. Payload = pilihan yang terlihat + permission
    // tersembunyi yang sudah dimiliki role ini, dipertahankan apa adanya.
    const visibleIds = new Set(visiblePermissions.map(p => p.id));
    const hiddenExistingIds = (editingRole.permissions ?? [])
      .filter(p => !visibleIds.has(p.id))
      .map(p => p.id);
    const permissionIds = Array.from(new Set([
      ...formData.permissionIds.filter(id => visibleIds.has(id)),
      ...hiddenExistingIds,
    ]));

    setIsSubmitting(true);
    try {
      await roleApi.saveOverride({
        roleId: editingRole.id,
        permissionIds,
      });
      showSuccess('Akses role berhasil disesuaikan untuk perusahaan ini');
      resetForm();
      await loadRoles(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Kembalikan role ke akses default (hapus override tenant).
  const handleReset = async () => {
    if (!editingRole) return;
    setIsResetting(true);
    try {
      await roleApi.resetOverride(editingRole.id);
      showSuccess('Akses role dikembalikan ke default');
      resetForm();
      await loadRoles(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal mengembalikan ke default');
    } finally {
      setIsResetting(false);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute requiredPermission="MENU_ROLE">
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Role & Akses</h1>
              <p className="text-gray-600 text-sm">
                Sesuaikan akses tiap role untuk perusahaan ini. Default mengikuti sistem;
                perubahan hanya berlaku untuk perusahaan Anda.
              </p>
            </div>
          </div>

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-3">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari nama / deskripsi role..."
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
                <p className="text-gray-600">Memuat data role...</p>
              </div>
            ) : (
              <>
                {/* Desktop */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">No</th>
                        <th className="table-header">Nama Role</th>
                        <th className="table-header">Deskripsi</th>
                        <th className="table-header">Jumlah Permission</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {roleList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada role yang ditemukan' : 'Belum ada role'}
                          </td>
                        </tr>
                      ) : (
                        roleList.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + idx + 1}
                            </td>
                            <td className="table-cell">
                              <div className="text-sm font-semibold text-gray-900">{item.name}</div>
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item.description || '-'}
                            </td>
                            <td className="table-cell">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700">
                                {item.permissions?.length ?? 0} permission
                              </span>
                            </td>
                            <td className="table-cell">
                              {item.overridden ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                                  Override tenant ini
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                                  Default
                                </span>
                              )}
                            </td>
                            <td className="table-cell">
                              {canManage && isOverridable(item.name) ? (
                                <button
                                  onClick={() => handleEdit(item)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                  title="Sesuaikan akses role untuk perusahaan ini"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                  Sesuaikan Akses
                                </button>
                              ) : (
                                <span className="text-xs text-gray-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="lg:hidden space-y-3">
                  {roleList.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm ? 'Tidak ada role yang ditemukan' : 'Belum ada role'}
                    </div>
                  ) : (
                    roleList.map(item => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{item.name}</div>
                            <div className="text-xs text-gray-500 mt-0.5">{item.description || '-'}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100 text-indigo-700">
                            {item.permissions?.length ?? 0}
                          </span>
                        </div>
                        <div className="pt-2 mt-2 border-t border-gray-100 flex items-center justify-between gap-1">
                          {item.overridden ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 text-amber-700">
                              Override tenant ini
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600">
                              Default
                            </span>
                          )}
                          {canManage && isOverridable(item.name) && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded"
                            >
                              <PencilIcon className="h-3.5 w-3.5" />
                              Sesuaikan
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
                        onClick={() => loadRoles(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadRoles(pagination.currentPage + 1)}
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

        {/* ── Modal Sesuaikan Akses (override per-tenant) ── */}
        {showModal && editingRole && (
          <div className="modal-overlay" onClick={resetForm}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 overflow-hidden flex flex-col max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-indigo-600 px-6 pt-6 pb-5 flex-shrink-0">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <span className="text-xs font-semibold text-indigo-200 tracking-widest uppercase">
                      Sesuaikan Akses
                    </span>
                    <h2 className="text-2xl font-bold text-white mt-1">
                      {editingRole.name}
                    </h2>
                    {editingRole.description && (
                      <p className="text-sm text-indigo-100 mt-1">{editingRole.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="bg-indigo-500/50 hover:bg-indigo-500/80 text-white rounded-full p-1.5 transition-colors"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                  {/* Info override */}
                  <div className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-sm text-amber-800">
                    Perubahan permission di bawah hanya berlaku untuk <b>perusahaan ini</b>,
                    tidak memengaruhi perusahaan lain. {editingRole.overridden
                      ? 'Role ini sudah memakai akses khusus (override).'
                      : 'Role ini masih memakai akses default sistem.'}
                  </div>

                  {/* Permission picker */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest">
                        Permission ({visibleSelectedCount} terpilih)
                      </label>
                      <div className="text-xs text-gray-400">
                        Total {visiblePermissions.length} permission tersedia
                      </div>
                    </div>

                    {permissionsLoading ? (
                      <div className="text-center py-8 bg-gray-50 rounded-lg">
                        <div className="loading-spinner mx-auto mb-2"></div>
                        <p className="text-xs text-gray-500">Memuat permission...</p>
                      </div>
                    ) : visiblePermissions.length === 0 ? (
                      <div className="text-center py-6 bg-gray-50 rounded-lg text-sm text-gray-500">
                        Tidak ada permission tersedia
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {Object.keys(groupedPermissions).sort().map(prefix => {
                          const group = groupedPermissions[prefix];
                          const allChecked = group.every(p => selectedSet.has(p.id));
                          const someChecked = !allChecked && group.some(p => selectedSet.has(p.id));
                          return (
                            <div key={prefix} className="border border-gray-200 rounded-xl overflow-hidden">
                              <div className="flex items-center justify-between bg-gray-50 px-3 py-2 border-b border-gray-200">
                                <span className="text-sm font-bold text-gray-700">
                                  {labelOfPrefix(prefix)}
                                  <span className="ml-2 text-[11px] font-normal text-gray-400">({group.length})</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleGroup(prefix)}
                                  className={`text-[11px] font-semibold px-2 py-1 rounded ${
                                    allChecked
                                      ? 'bg-indigo-600 text-white'
                                      : someChecked
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                                  }`}
                                >
                                  {allChecked ? 'Batalkan semua' : 'Pilih semua'}
                                </button>
                              </div>
                              <div className="p-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
                                {group.map(p => {
                                  const checked = selectedSet.has(p.id);
                                  return (
                                    <label
                                      key={p.id}
                                      className={`flex items-start gap-2 px-2 py-1.5 rounded cursor-pointer transition-colors ${
                                        checked ? 'bg-indigo-50' : 'hover:bg-gray-50'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => togglePermission(p.id)}
                                        className="mt-0.5 h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-[12px] font-mono font-semibold text-gray-800 truncate">
                                          {p.code}
                                        </div>
                                        {p.description && (
                                          <div className="text-[11px] text-gray-500 truncate">{p.description}</div>
                                        )}
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="px-5 pb-5 pt-3 border-t border-gray-100 flex-shrink-0 flex flex-col sm:flex-row gap-3">
                  {editingRole.overridden && (
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={isSubmitting || isResetting}
                      className="sm:flex-1 py-3 rounded-2xl border border-amber-200 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition-colors disabled:opacity-50"
                    >
                      {isResetting ? 'Mengembalikan...' : 'Reset ke default'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={isSubmitting || isResetting}
                    className="sm:flex-1 py-3 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || isResetting}
                    className="sm:flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Override'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
