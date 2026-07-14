'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { akunKasApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import { TIPE_AKUN_KAS_OPTIONS } from '@/lib/constants';
import { PlusIcon, PencilIcon, TrashIcon, MagnifyingGlassIcon } from '@/components/Icons';
import type { AkunKas } from '@/types/kas';

interface PaginationInfo {
  currentPage: number; perPage: number; totalPages: number;
  totalItems: number; hasNext: boolean; hasPrevious: boolean;
}

const emptyForm = {
  kode: '', nama: '', tipe: 'KAS', nomorRekening: '', atasNama: '',
  saldoAwal: 0, isDefault: false, isAktif: true, status: '1',
};

export default function AkunKasPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('AKUN_KAS_CREATE');
  const canUpdate = hasPermission('AKUN_KAS_UPDATE');
  const canDelete = hasPermission('AKUN_KAS_DELETE');

  const [list, setList] = useState<AkunKas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [tipeFilter, setTipeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AkunKas | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await akunKasApi.getAll({
        page, perPage: pagination.perPage,
        search: searchTerm || undefined, tipe: tipeFilter || undefined, status: statusFilter || undefined,
      });
      const d = (res as any)?.data;
      const items: AkunKas[] = d?.data ?? [];
      setList(items);
      setPagination({
        currentPage: d?.currentPage ?? page, perPage: d?.perPage ?? 10,
        totalPages: d?.totalPages ?? 1, totalItems: d?.totalItems ?? items.length,
        hasNext: d?.hasNext ?? false, hasPrevious: d?.hasPrevious ?? false,
      });
    } catch (err: any) {
      showError(err.message || 'Gagal memuat akun kas');
    } finally {
      setIsLoading(false);
    }
  }, [searchTerm, tipeFilter, statusFilter, pagination.perPage]);

  useEffect(() => { load(1); }, [load]);
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(t);
  }, [inputSearch]);

  const resetForm = () => { setForm(emptyForm); setEditing(null); setShowModal(false); };

  const handleEdit = (item: AkunKas) => {
    setEditing(item);
    setForm({
      kode: item.kode || '', nama: item.nama || '', tipe: item.tipe || 'KAS',
      nomorRekening: item.nomorRekening || '', atasNama: item.atasNama || '',
      saldoAwal: item.saldoAwal ?? 0, isDefault: item.isDefault ?? false,
      isAktif: item.isAktif ?? true, status: item.status || '1',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kode.trim()) { showError('Kode wajib diisi'); return; }
    if (!form.nama.trim()) { showError('Nama wajib diisi'); return; }
    setIsSubmitting(true);
    try {
      if (editing) {
        await akunKasApi.update({
          id: editing.id, kode: form.kode.trim(), nama: form.nama.trim(), tipe: form.tipe,
          nomorRekening: form.nomorRekening.trim() || undefined, atasNama: form.atasNama.trim() || undefined,
          // status selalu diselaraskan dengan checkbox Aktif agar tidak konflik dengan isAktif.
          isDefault: form.isDefault, isAktif: form.isAktif, status: form.isAktif ? '1' : '0',
        });
        showSuccess('Akun kas berhasil diperbarui');
      } else {
        await akunKasApi.create({
          kode: form.kode.trim(), nama: form.nama.trim(), tipe: form.tipe,
          nomorRekening: form.nomorRekening.trim() || undefined, atasNama: form.atasNama.trim() || undefined,
          saldoAwal: Number(form.saldoAwal) || 0, isDefault: form.isDefault, isAktif: form.isAktif,
        });
        showSuccess('Akun kas berhasil ditambahkan');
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
      await akunKasApi.delete(deleteConfirmId);
      showSuccess('Akun kas berhasil dinonaktifkan');
      setDeleteConfirmId(null);
      await load(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus akun kas');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const isBank = form.tipe === 'BANK';

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Master Kas &amp; Bank</h1>
              <p className="text-gray-600">Kelola akun kas & rekening bank. Saldo berubah otomatis dari transaksi.</p>
            </div>
            {canCreate && (
              <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" /> Tambah Akun
              </button>
            )}
          </div>

          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input type="text" placeholder="Cari akun..." className="input-field pl-10"
                value={inputSearch} onChange={e => setInputSearch(e.target.value)} />
            </div>
            <select className="input-field" value={tipeFilter} onChange={e => setTipeFilter(e.target.value)}>
              <option value="">Semua Tipe</option>
              {TIPE_AKUN_KAS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="input-field" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">Semua Status</option>
              <option value="1">Aktif</option>
              <option value="0">Non-aktif</option>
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
                      <th className="table-header">Tipe</th>
                      <th className="table-header">Rekening</th>
                      <th className="table-header text-right">Saldo Berjalan</th>
                      <th className="table-header">Status</th>
                      <th className="table-header">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {list.length === 0 ? (
                      <tr><td colSpan={7} className="table-cell text-center py-8 text-gray-500">Belum ada akun kas</td></tr>
                    ) : list.map(item => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="table-cell font-mono text-sm">{item.kode}</td>
                        <td className="table-cell">
                          <div className="font-medium text-gray-900">{item.nama}</div>
                          {item.isDefault && <span className="text-xs text-blue-600">Default</span>}
                        </td>
                        <td className="table-cell">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${item.tipe === 'BANK' ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700'}`}>
                            {item.tipe}
                          </span>
                        </td>
                        <td className="table-cell text-sm">
                          {item.nomorRekening ? (
                            <div>
                              <div>{item.nomorRekening}</div>
                              {item.atasNama && <div className="text-xs text-gray-500">{item.atasNama}</div>}
                            </div>
                          ) : '-'}
                        </td>
                        <td className="table-cell text-right font-semibold">{formatCurrency(item.saldoBerjalan ?? 0)}</td>
                        <td className="table-cell">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${item.status === '1' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                            {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                          </span>
                        </td>
                        <td className="table-cell">
                          <div className="flex space-x-2">
                            {canUpdate && (
                              <button onClick={() => handleEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="Edit">
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            )}
                            {canDelete && (
                              <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg" title="Nonaktifkan">
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            )}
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
                <button className="btn-secondary" disabled={!pagination.hasPrevious}
                  onClick={() => load(pagination.currentPage - 1)}>Sebelumnya</button>
                <button className="btn-secondary" disabled={!pagination.hasNext}
                  onClick={() => load(pagination.currentPage + 1)}>Berikutnya</button>
              </div>
            </div>
          )}
        </div>

        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <form className="modal-content max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
              <h2 className="text-lg font-bold text-gray-900 mb-4">{editing ? 'Edit Akun Kas' : 'Tambah Akun Kas'}</h2>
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tipe <span className="text-red-500">*</span></label>
                  <select className="input-field" value={form.tipe} onChange={e => setForm(p => ({ ...p, tipe: e.target.value }))}>
                    {TIPE_AKUN_KAS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                {isBank && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Nomor Rekening</label>
                      <input className="input-field" value={form.nomorRekening} onChange={e => setForm(p => ({ ...p, nomorRekening: e.target.value }))} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Atas Nama</label>
                      <input className="input-field" value={form.atasNama} onChange={e => setForm(p => ({ ...p, atasNama: e.target.value }))} />
                    </div>
                  </>
                )}
                {!editing && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Saldo Awal</label>
                    <input type="number" min="0" className="input-field text-right" value={form.saldoAwal}
                      onChange={e => setForm(p => ({ ...p, saldoAwal: parseInt(e.target.value) || 0 }))} />
                  </div>
                )}
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.isDefault} onChange={e => setForm(p => ({ ...p, isDefault: e.target.checked }))} /> Default
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.isAktif} onChange={e => setForm(p => ({ ...p, isAktif: e.target.checked }))} /> Aktif
                  </label>
                </div>
                {editing && (
                  <p className="text-xs text-gray-500">Saldo berjalan tidak bisa diubah manual — hanya lewat mutasi/transaksi.</p>
                )}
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
              <h2 className="text-lg font-bold text-gray-900 mb-2">Nonaktifkan Akun?</h2>
              <p className="text-gray-600 mb-6">Akun akan dinonaktifkan. Riwayat mutasi tetap tersimpan.</p>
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
