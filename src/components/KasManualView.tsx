'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { akunKasApi, kategoriKasApi, kasApi, mutasiKasApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { PAYMENT_METHOD_OPTIONS } from '@/lib/constants';
import { PlusIcon } from '@/components/Icons';
import type { AkunKas, KategoriKas, MutasiKas } from '@/types/kas';

interface Props {
  arah: 'MASUK' | 'KELUAR';
}

interface PaginationInfo {
  currentPage: number; perPage: number; totalPages: number;
  totalItems: number; hasNext: boolean; hasPrevious: boolean;
}

const REF_TIPE = { MASUK: 'KAS_MASUK', KELUAR: 'KAS_KELUAR' } as const;

export default function KasManualView({ arah }: Props) {
  const { hasPermission } = useAuth();
  const permission = arah === 'MASUK' ? 'KAS_MASUK_CREATE' : 'KAS_KELUAR_CREATE';
  const canCreate = hasPermission(permission);
  const judul = arah === 'MASUK' ? 'Kas Masuk' : 'Kas Keluar';

  const [akunList, setAkunList] = useState<AkunKas[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriKas[]>([]);
  const [riwayat, setRiwayat] = useState<MutasiKas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });
  const [form, setForm] = useState({ akunKasId: '', kategoriKasId: '', metode: 'TUNAI', nominal: 0, keterangan: '', referensiEksternal: '' });

  const loadMaster = useCallback(async () => {
    try {
      const [akunRes, katRes] = await Promise.all([
        akunKasApi.getAktif(),
        kategoriKasApi.getAktif({ arah, sumber: 'MANUAL' }),
      ]);
      setAkunList(((akunRes as any)?.data ?? []) as AkunKas[]);
      setKategoriList(((katRes as any)?.data ?? []) as KategoriKas[]);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat master');
    }
  }, [arah]);

  const loadRiwayat = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await mutasiKasApi.getAll({
        page, perPage: pagination.perPage, arah, referensiTipe: REF_TIPE[arah],
        startDate: startDate || undefined, endDate: endDate || undefined,
      });
      const d = (res as any)?.data;
      const items = (d?.data ?? []) as MutasiKas[];
      setRiwayat(items);
      setPagination({
        currentPage: d?.currentPage ?? page, perPage: d?.perPage ?? 10,
        totalPages: d?.totalPages ?? 1, totalItems: d?.totalItems ?? items.length,
        hasNext: d?.hasNext ?? false, hasPrevious: d?.hasPrevious ?? false,
      });
    } catch (err: any) {
      showError(err.message || 'Gagal memuat riwayat');
    } finally {
      setIsLoading(false);
    }
  }, [arah, startDate, endDate, pagination.perPage]);

  useEffect(() => { loadMaster(); }, [loadMaster]);
  useEffect(() => { loadRiwayat(1); }, [loadRiwayat]);

  const resetForm = () => {
    setForm({ akunKasId: '', kategoriKasId: '', metode: 'TUNAI', nominal: 0, keterangan: '', referensiEksternal: '' });
    setShowModal(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.akunKasId) { showError('Akun kas wajib dipilih'); return; }
    if (!form.kategoriKasId) { showError('Kategori wajib dipilih'); return; }
    if (!form.nominal || form.nominal <= 0) { showError('Nominal harus lebih dari 0'); return; }
    if (arah === 'KELUAR') {
      const akun = akunList.find(a => a.id === Number(form.akunKasId));
      const saldo = akun?.saldoBerjalan ?? 0;
      if (form.nominal > saldo) {
        showError(`Nominal melebihi saldo akun (${formatCurrency(saldo)})`);
        return;
      }
    }
    setIsSubmitting(true);
    try {
      const payload = {
        akunKasId: Number(form.akunKasId), kategoriKasId: Number(form.kategoriKasId),
        nominal: Number(form.nominal), metode: form.metode,
        keterangan: form.keterangan.trim() || undefined,
        referensiEksternal: form.referensiEksternal.trim() || undefined,
      };
      if (arah === 'MASUK') await kasApi.kasMasuk(payload);
      else await kasApi.kasKeluar(payload);
      showSuccess(`${judul} berhasil dicatat`);
      resetForm();
      await loadRiwayat(1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{judul}</h1>
              <p className="text-gray-600">
                {arah === 'MASUK'
                  ? 'Catat pemasukan non-transaksi (tambah modal, pendapatan lain).'
                  : 'Catat pengeluaran operasional (gaji, listrik, dll.).'}
              </p>
            </div>
            {canCreate && (
              <button onClick={() => setShowModal(true)} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" /> Catat {judul}
              </button>
            )}
          </div>

          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Dari Tanggal</label>
              <input type="date" className="input-field" value={startDate}
                onChange={e => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sampai Tanggal</label>
              <input type="date" className="input-field" value={endDate}
                onChange={e => setEndDate(e.target.value)} />
            </div>
            <div className="flex items-end">
              <button type="button" className="btn-secondary w-full md:w-auto"
                disabled={!startDate && !endDate}
                onClick={() => { setStartDate(''); setEndDate(''); }}>Reset Tanggal</button>
            </div>
          </div>

          <div className="card">
            <h2 className="text-sm font-semibold text-gray-700 mb-3">Riwayat {judul}</h2>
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
                      <th className="table-header">Tanggal</th>
                      <th className="table-header">Akun</th>
                      <th className="table-header">Kategori</th>
                      <th className="table-header">Keterangan</th>
                      <th className="table-header text-right">Nominal</th>
                      <th className="table-header text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {riwayat.length === 0 ? (
                      <tr><td colSpan={6} className="table-cell text-center py-8 text-gray-500">Belum ada data</td></tr>
                    ) : riwayat.map(m => (
                      <tr key={m.id} className="hover:bg-gray-50">
                        <td className="table-cell text-sm">{formatDateTime(m.tanggal)}</td>
                        <td className="table-cell text-sm">{m.akunKasNama || '-'}</td>
                        <td className="table-cell text-sm">{m.kategoriKasNama || '-'}</td>
                        <td className="table-cell text-sm text-gray-600">{m.keterangan || '-'}</td>
                        <td className={`table-cell text-right font-semibold ${arah === 'MASUK' ? 'text-green-600' : 'text-red-600'}`}>
                          {arah === 'MASUK' ? '+' : '-'}{formatCurrency(m.nominal)}
                        </td>
                        <td className="table-cell text-right text-sm">{formatCurrency(m.saldoSesudah)}</td>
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
                  onClick={() => loadRiwayat(pagination.currentPage - 1)}>Sebelumnya</button>
                <button className="btn-secondary" disabled={!pagination.hasNext}
                  onClick={() => loadRiwayat(pagination.currentPage + 1)}>Berikutnya</button>
              </div>
            </div>
          )}
        </div>

        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <form className="modal-content max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
              <h2 className="text-lg font-bold text-gray-900 mb-4">Catat {judul}</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Akun Kas/Bank <span className="text-red-500">*</span></label>
                  <select className="input-field" value={form.akunKasId} onChange={e => setForm(p => ({ ...p, akunKasId: e.target.value }))}>
                    <option value="">-- Pilih Akun --</option>
                    {akunList.map(a => <option key={a.id} value={a.id}>{a.nama} ({a.tipe}) — {formatCurrency(a.saldoBerjalan ?? 0)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kategori <span className="text-red-500">*</span></label>
                  <select className="input-field" value={form.kategoriKasId} onChange={e => setForm(p => ({ ...p, kategoriKasId: e.target.value }))}>
                    <option value="">-- Pilih Kategori --</option>
                    {kategoriList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Metode</label>
                  <select className="input-field" value={form.metode} onChange={e => setForm(p => ({ ...p, metode: e.target.value }))}>
                    {PAYMENT_METHOD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nominal <span className="text-red-500">*</span></label>
                  <input type="number" min="0" className="input-field text-right" value={form.nominal}
                    onChange={e => setForm(p => ({ ...p, nominal: parseInt(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">No. Referensi (opsional)</label>
                  <input className="input-field" value={form.referensiEksternal} onChange={e => setForm(p => ({ ...p, referensiEksternal: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Keterangan</label>
                  <textarea className="input-field" rows={2} value={form.keterangan} onChange={e => setForm(p => ({ ...p, keterangan: e.target.value }))} />
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button type="button" className="btn-secondary" onClick={resetForm}>Batal</button>
                <button type="submit" className="btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
