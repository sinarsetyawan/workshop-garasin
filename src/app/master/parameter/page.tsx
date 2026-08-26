'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { masterDataApi, perusahaanApi } from '@/lib/api';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
} from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface MasterData {
  id: number;
  perusahaanId: number | null;
  key: string;
  value: string;
  description: string | null;
  is_active: number;
  createdAt: string | null;
  updatedAt: string | null;
}

interface PerusahaanOption {
  id: number;
  nama_perusahaan: string;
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
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

const statusBadge = (active: number) =>
  active === 1
    ? 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800'
    : 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600';

// ─── Component ────────────────────────────────────────────────────────────────

export default function MasterParameterPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('MASTER_CREATE');
  const canUpdate = hasPermission('MASTER_UPDATE');
  const canDelete = hasPermission('MASTER_DELETE');

  const [list, setList] = useState<MasterData[]>([]);
  const [keys, setKeys] = useState<string[]>([]);
  const [perusahaanList, setPerusahaanList] = useState<PerusahaanOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterKey, setFilterKey] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterData | null>(null);
  const [formData, setFormData] = useState({
    key: '',
    value: '',
    description: '',
    isActive: '1',
    perusahaanId: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ─── Load Keys (untuk autocomplete & filter) ────────────────────────────────

  const loadKeys = useCallback(async () => {
    try {
      const res = await masterDataApi.getKeys();
      const items = ((res as any)?.data ?? []) as string[];
      setKeys(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const loadPerusahaan = useCallback(async () => {
    try {
      const res = await perusahaanApi.admin.getAll({ perPage: 100 });
      const items = ((res as any)?.data?.data ?? []) as PerusahaanOption[];
      setPerusahaanList(Array.isArray(items) ? items : []);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    loadPerusahaan();
  }, [loadPerusahaan]);

  const perusahaanLabel = (id: number | null | undefined) => {
    if (id == null) return 'Global';
    const p = perusahaanList.find(x => x.id === id);
    return p ? `#${id} — ${p.nama_perusahaan}` : `#${id}`;
  };

  const parsePerusahaanId = (value: string): number | null =>
    value === '' ? null : Number(value);

  // ─── Load Data ──────────────────────────────────────────────────────────────

  const loadData = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await masterDataApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        key: filterKey || undefined,
        status: filterStatus !== '' ? Number(filterStatus) : undefined,
      });
      const resData = (res as any)?.data;
      const rawItems = resData?.data ?? [];
      const items: MasterData[] = rawItems.map((row: MasterData) => ({
        ...row,
        perusahaanId: row.perusahaanId ?? null,
      }));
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
      showError(err.message || 'Gagal memuat data master');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, filterKey, filterStatus, pagination.perPage]);

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  // ─── Form ────────────────────────────────────────────────────────────────────

  const resetForm = () => {
    setFormData({ key: '', value: '', description: '', isActive: '1', perusahaanId: '' });
    setEditingItem(null);
    setShowModal(false);
  };

  const openCreate = () => {
    setEditingItem(null);
    setFormData({
      key: filterKey || '',
      value: '',
      description: '',
      isActive: '1',
      perusahaanId: '',
    });
    setShowModal(true);
  };

  const handleEdit = (item: MasterData) => {
    setEditingItem(item);
    setFormData({
      key: item.key,
      value: item.value,
      description: item.description || '',
      isActive: String(item.is_active ?? 1),
      perusahaanId: item.perusahaanId != null ? String(item.perusahaanId) : '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.key.trim()) {
      showError('Key wajib diisi');
      return;
    }
    if (!formData.value.trim()) {
      showError('Value wajib diisi');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        key: formData.key.trim(),
        value: formData.value.trim(),
        description: formData.description.trim() || undefined,
        isActive: Number(formData.isActive),
        perusahaanId: parsePerusahaanId(formData.perusahaanId),
      };
      if (editingItem) {
        await masterDataApi.update({
          id: editingItem.id,
          ...payload,
        });
        showSuccess('Master data berhasil diperbarui');
      } else {
        await masterDataApi.create(payload);
        showSuccess('Master data berhasil ditambahkan');
      }
      resetForm();
      await Promise.all([
        loadData(editingItem ? pagination.currentPage : 1),
        loadKeys(),
      ]);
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
      await masterDataApi.delete(deleteConfirmId);
      showSuccess('Master data berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        list.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await Promise.all([loadData(newPage), loadKeys()]);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus master data');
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
              <h1 className="text-2xl font-bold text-gray-900">Master Parameter</h1>
              <p className="text-gray-600">Kelola master data parameter (jenis kendaraan, warna, dll).</p>
            </div>
            {canCreate && (
              <button onClick={openCreate} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Parameter
              </button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="card">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Filter Key</label>
                <select
                  className="input-field"
                  value={filterKey}
                  onChange={e => setFilterKey(e.target.value)}
                >
                  <option value="">Semua Key</option>
                  {keys.map(k => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Cari Value / Deskripsi</label>
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Ketik untuk mencari..."
                    className="input-field pl-10"
                    value={inputSearch}
                    onChange={e => setInputSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Status</label>
                <select
                  className="input-field"
                  value={filterStatus}
                  onChange={e => setFilterStatus(e.target.value)}
                >
                  <option value="">Semua Status</option>
                  <option value="1">Aktif</option>
                  <option value="0">Nonaktif</option>
                </select>
              </div>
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
                        <th className="table-header">No</th>
                        <th className="table-header">Key</th>
                        <th className="table-header">Value</th>
                        <th className="table-header">Deskripsi</th>
                        <th className="table-header">Perusahaan</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Dibuat</th>
                        <th className="table-header">Diperbarui</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm || filterKey || filterStatus
                              ? 'Tidak ada parameter yang cocok dengan filter'
                              : 'Belum ada data master'}
                          </td>
                        </tr>
                      ) : (
                        list.map((item, index) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-sm text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + index + 1}
                            </td>
                            <td className="table-cell">
                              <span className="font-mono text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                                {item.key}
                              </span>
                            </td>
                            <td className="table-cell font-medium text-gray-900">{item.value}</td>
                            <td className="table-cell text-sm text-gray-600 max-w-xs truncate">
                              {item.description || '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {perusahaanLabel(item.perusahaanId)}
                            </td>
                            <td className="table-cell">
                              <span className={statusBadge(item.is_active)}>
                                {item.is_active === 1 ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="table-cell text-sm text-gray-500 whitespace-nowrap">
                              {formatDateTime(item.createdAt)}
                            </td>
                            <td className="table-cell text-sm text-gray-500 whitespace-nowrap">
                              {formatDateTime(item.updatedAt)}
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                {canUpdate && (
                                  <button
                                    onClick={() => handleEdit(item)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit"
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
                <div className="lg:hidden space-y-4">
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      {searchTerm || filterKey || filterStatus
                        ? 'Tidak ada parameter yang cocok dengan filter'
                        : 'Belum ada data master'}
                    </div>
                  ) : (
                    list.map(item => (
                      <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-start justify-between mb-2 gap-3">
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                              {item.key}
                            </span>
                            <div className="text-sm font-semibold text-gray-900 mt-1">{item.value}</div>
                            {item.description && (
                              <div className="text-xs text-gray-500 mt-0.5">{item.description}</div>
                            )}
                          </div>
                        </div>
                        <div className="pt-2 border-t border-gray-50 space-y-1">
                          <div className="text-xs text-gray-500">
                            Perusahaan: {perusahaanLabel(item.perusahaanId)}
                          </div>
                          <div className="flex items-center justify-between">
                            <span className={statusBadge(item.is_active)}>
                              {item.is_active === 1 ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Dibuat: {formatDateTime(item.createdAt)}
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Diperbarui: {formatDateTime(item.updatedAt)}
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-gray-50">
                          {canUpdate && (
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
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
                        onClick={() => loadData(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadData(pagination.currentPage + 1)}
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

        {/* Datalist untuk autocomplete key */}
        <datalist id="master-key-suggestions">
          {keys.map(k => <option key={k} value={k} />)}
        </datalist>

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
                    Master Parameter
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
                  {editingItem ? 'Edit Parameter' : 'Tambah Parameter'}
                </h2>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <form id="param-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Key <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      list="master-key-suggestions"
                      className="input-field font-mono"
                      placeholder="Contoh: jenis_kendaraan"
                      value={formData.key}
                      onChange={e => setFormData(prev => ({ ...prev, key: e.target.value }))}
                      required
                    />
                    <p className="text-[11px] text-gray-400 mt-1">
                      Ketik bebas atau pilih dari saran (snake_case dianjurkan)
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Value <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: Mobil"
                      value={formData.value}
                      onChange={e => setFormData(prev => ({ ...prev, value: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Deskripsi
                    </label>
                    <textarea
                      className="input-field resize-none"
                      rows={3}
                      placeholder="Deskripsi opsional"
                      value={formData.description}
                      onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Perusahaan
                    </label>
                    <select
                      className="input-field"
                      value={formData.perusahaanId}
                      onChange={e => setFormData(prev => ({ ...prev, perusahaanId: e.target.value }))}
                    >
                      <option value="">Global (semua perusahaan)</option>
                      {perusahaanList.map(p => (
                        <option key={p.id} value={String(p.id)}>
                          #{p.id} — {p.nama_perusahaan}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-gray-400 mt-1">
                      Kosongkan ke Global untuk parameter yang berlaku semua tenant
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      className="input-field"
                      value={formData.isActive}
                      onChange={e => setFormData(prev => ({ ...prev, isActive: e.target.value }))}
                    >
                      <option value="1">Aktif</option>
                      <option value="0">Nonaktif</option>
                    </select>
                  </div>

                  {editingItem && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-500 space-y-1">
                      <div>Dibuat: {formatDateTime(editingItem.createdAt)}</div>
                      <div>Diperbarui: {formatDateTime(editingItem.updatedAt)}</div>
                    </div>
                  )}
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
                    form="param-form"
                    className="btn-primary w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? 'Menyimpan...'
                      : editingItem
                        ? 'Perbarui Parameter'
                        : 'Tambah Parameter'}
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
                Apakah Anda yakin ingin menghapus parameter ini? Tindakan ini tidak dapat dibatalkan.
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
