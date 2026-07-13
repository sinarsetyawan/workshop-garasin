'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { kategoriKasApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { ARAH_KAS_OPTIONS, ARAH_KAS_BADGE_CONFIG } from '@/lib/constants';
import { PlusIcon, PencilIcon, TrashIcon, MagnifyingGlassIcon } from '@/components/Icons';
import type { KategoriKas } from '@/types/kas';

interface PaginationInfo {
  currentPage: number; perPage: number; totalPages: number;
  totalItems: number; hasNext: boolean; hasPrevious: boolean;
}

const emptyForm = { kode: '', nama: '', arah: 'KELUAR', isAktif: true, status: '1' };

export default function KategoriKasPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('KATEGORI_KAS_CREATE');
  const canUpdate = hasPermission('KATEGORI_KAS_UPDATE');
  const canDelete = hasPermission('KATEGORI_KAS_DELETE');

  const [list, setList] = useState<KategoriKas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [arahFilter, setArahFilter] = useState('');
  const [sumberFilter, setSumberFilter] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<KategoriKas | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await kategoriKasApi.getAll({
        page, perPage: pagination.perPage,
        search: searchTerm || undefined, arah: arahFilter || undefined, sumber: sumberFilter || undefined,
      });
      const d = (res as any)?.data;
      const items: KategoriKas[] = d?.data ?? [];
      setList(items);
      setPagination({
        currentPage: d?.currentPage ?? page, perPage: d?.perPage ?? 10,
        totalPages: d?.totalPages ?? 1, totalItems: d?.totalItems ?? items.length,
        hasNext: d?.hasNext ?? false, hasPrevious: d?.hasPrevious ?? false,
      });
    } catch (err: any) {
      showError(err.message || 'Gagal memuat kategori');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, arahFilter, sumberFilter, pagination.perPage]);

  useEffect(() => { load(1); }, [load]);
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  const resetForm = () => { setForm(emptyForm); setEditing(null); setShowModal(false); };

  const handleEdit = (item: KategoriKas) => {
    if (item.isSistem) { showError('Kategori sistem tidak bisa diubah'); return; }
    setEditing(item);
    setForm({ kode: item.kode, nama: item.nama, arah: item.arah, isAktif: item.isAktif ?? true, status: item.status || '1' });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kode.trim()) { showError('Kode wajib diisi'); return; }
    if (!form.nama.trim()) { showError('Nama wajib diisi'); return; }
    setIsSubmitting(true);
    try {
      if (editing) {
        await kategoriKasApi.update({ id: editing.id, kode: form.kode.trim(), nama: form.nama.trim(), arah: form.arah, isAktif: form.isAktif, status: form.status });
        showSuccess('Kategori berhasil diperbarui');
      } else {
        await kategoriKasApi.create({ kode: form.kode.trim(), nama: form.nama.trim(), arah: form.arah, isAktif: form.isAktif });
        showSuccess('Kategori berhasil ditambahkan');
      }
      resetForm();
      await load(editing ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await kategoriKasApi.delete(deleteConfirmId);
      showSuccess('Kategori berhasil dinonaktifkan');
      setDeleteConfirmId(null);
      await load(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus kategori');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const badge = (arah: string) => ARAH_KAS_BADGE_CONFIG[arah] ?? { label: arah, className: 'bg-gray-100 text-gray-700' };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Kategori Kas</h1>
              <p className="text-gray-600">Kategori arus kas. Kategori sistem terkunci; kategori buatan Anda bersumber MANUAL.</p>
            </div>
            {canCreate && (
              <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" /> Tambah Kategori
              </button>
            )}
          </div>

          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input type="text" placeholder="Cari kategori..." className="input-field pl-10"
                value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
            </div>
            <select className="input-field" value={arahFilter} onChange={e => setArahFilter(e.target.value)}>
              <option value="">Semua Arah</option>
              {ARAH_KAS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="input-field" value={sumberFilter} onChange={e => setSumberFilter(e.target.value)}>
              <option value="">Semua Sumber</option>
              <option value="OTOMATIS">Otomatis</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>

          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="table-header">Kode</th>
                      <th className="table-header">Nama</th>
                      <th className="table-header">Arah</th>
                      <th className="table-header">Sumber</th>
                      <th className="table-header">Status</th>
                      <th className="table-header">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {list.length === 0 ? (
                      <tr><td colSpan={6} className="table-cell text-center py-8 text-gray-500">Belum ada kategori</td></tr>
                    ) : list.map(item => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="table-cell font-mono text-sm">{item.kode}</td>
                        <td className="table-cell">
                          <div className="font-medium text-gray-900">{item.nama}</div>
                          {item.isSistem && <span className="text-xs text-gray-400">Sistem</span>}
                        </td>
                        <td className="table-cell">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${badge(item.arah).className}`}>{badge(item.arah).label}</span>
                        </td>
                        <td className="table-cell text-sm">{item.sumber}</td>
                        <td className="table-cell">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${item.status === '1' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                            {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                          </span>
                        </td>
                        <td className="table-cell">
                          <div className="flex space-x-2">
                            {canUpdate && !item.isSistem && (
                              <button onClick={() => handleEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            )}
                            {canDelete && !item.isSistem && (
                              <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg" title="Nonaktifkan">
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            )}
                            {item.isSistem && <span className="text-xs text-gray-400">Terkunci</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">
                Halaman {pagination.currentPage} dari {pagination.totalPages} ({pagination.totalItems} item)
              </span>
              <div className="flex gap-2">
                <button className="btn-secondary" disabled={!pagination.hasPrevious} onClick={() => load(pagination.currentPage - 1)}>Sebelumnya</button>
                <button className="btn-secondary" disabled={!pagination.hasNext} onClick={() => load(pagination.currentPage + 1)}>Berikutnya</button>
              </div>
            </div>
          )}
        </div>

        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <form className="modal-content max-w-md" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
              <h2 className="text-lg font-bold text-gray-900 mb-4">{editing ? 'Edit Kategori' : 'Tambah Kategori'}</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kode <span className="text-red-500">*</span></label>
                  <input className="input-field" value={form.kode} onChange={e => setForm(p => ({ ...p, kode: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nama <span className="text-red-500">*</span></label>
                  <input className="input-field" value={form.nama} onChange={e => setForm(p => ({ ...p, nama: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Arah <span className="text-red-500">*</span></label>
                  <select className="input-field" value={form.arah} onChange={e => setForm(p => ({ ...p, arah: e.target.value }))}>
                    {ARAH_KAS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.isAktif} onChange={e => setForm(p => ({ ...p, isAktif: e.target.checked }))} /> Aktif
                </label>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button type="button" className="btn-secondary" onClick={resetForm}>Batal</button>
                <button type="submit" className="btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : editing ? 'Perbarui' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        )}

        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Nonaktifkan Kategori?</h2>
              <p className="text-gray-600 mb-6">Kategori akan dinonaktifkan.</p>
              <div className="flex justify-end gap-2">
                <button className="btn-secondary" onClick={() => setDeleteConfirmId(null)}>Batal</button>
                <button className="btn-danger" onClick={handleDeleteConfirm} disabled={isDeleting}>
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
