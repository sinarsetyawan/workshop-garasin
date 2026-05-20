'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { operasionalApi } from '@/lib/api';
import { PencilIcon, XMarkIcon } from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Operasional {
  id: number;
  hari: number;
  namaHari: string | null;
  isLibur: boolean;
  jamBuka: string | null;
  jamTutup: string | null;
  cabangId: number | null;
  namaCabang: string | null;
}

const HARI_LABELS: Record<number, string> = {
  1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis',
  5: 'Jumat', 6: 'Sabtu', 7: 'Minggu',
};

const ALL_HARI = [1, 2, 3, 4, 5, 6, 7];

function formatTime(t: string | null) {
  if (!t) return '-';
  return t.substring(0, 5);
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function OperasionalPage() {
  const [list, setList] = useState<Operasional[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Operasional | null>(null);
  const [formData, setFormData] = useState({
    hari: 1,
    isLibur: false,
    jamBuka: '',
    jamTutup: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await operasionalApi.getAll();
      const items = ((res as any)?.data ?? []) as Operasional[];
      setList(items);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data operasional');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(t);
  }, [success]);

  // Map hari → data (undefined jika belum di-setup)
  const dataByHari: Record<number, Operasional | undefined> = {};
  list.forEach(o => { dataByHari[o.hari] = o; });

  const openEdit = (o: Operasional) => {
    setEditingItem(o);
    setFormData({
      hari: o.hari,
      isLibur: o.isLibur,
      jamBuka: o.jamBuka ? o.jamBuka.substring(0, 5) : '',
      jamTutup: o.jamTutup ? o.jamTutup.substring(0, 5) : '',
    });
    setShowModal(true);
    setError('');
  };

  const openCreate = (hari: number) => {
    setEditingItem(null);
    setFormData({ hari, isLibur: false, jamBuka: '', jamTutup: '' });
    setShowModal(true);
    setError('');
  };

  const resetForm = () => {
    setShowModal(false);
    setEditingItem(null);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');
    try {
      const payload = {
        hari: formData.hari,
        namaHari: HARI_LABELS[formData.hari],
        isLibur: formData.isLibur,
        jamBuka: formData.isLibur ? undefined : (formData.jamBuka || undefined),
        jamTutup: formData.isLibur ? undefined : (formData.jamTutup || undefined),
      };
      if (editingItem) {
        await operasionalApi.update({ id: editingItem.id, ...payload });
        setSuccess('Jadwal berhasil diperbarui');
      } else {
        await operasionalApi.create(payload);
        setSuccess('Jadwal berhasil ditambahkan');
      }
      resetForm();
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Jadwal Operasional</h1>
            <p className="text-gray-600">Atur jam operasional dan hari libur rutin cabang per minggu.</p>
          </div>

          {/* Alerts */}
          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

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
                <div className="hidden md:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header w-32">Hari</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Jam Buka</th>
                        <th className="table-header">Jam Tutup</th>
                        <th className="table-header w-24">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {ALL_HARI.map(hari => {
                        const item = dataByHari[hari];
                        return (
                          <tr key={hari} className="hover:bg-gray-50">
                            <td className="table-cell">
                              <span className="font-semibold text-gray-900">{HARI_LABELS[hari]}</span>
                            </td>
                            <td className="table-cell">
                              {item ? (
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  item.isLibur
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-green-100 text-green-700'
                                }`}>
                                  {item.isLibur ? '● Libur' : '● Buka'}
                                </span>
                              ) : (
                                <span className="text-xs text-gray-400 italic">Belum diatur</span>
                              )}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item && !item.isLibur ? formatTime(item.jamBuka) : '-'}
                            </td>
                            <td className="table-cell text-sm text-gray-600">
                              {item && !item.isLibur ? formatTime(item.jamTutup) : '-'}
                            </td>
                            <td className="table-cell">
                              {item ? (
                                <button
                                  onClick={() => openEdit(item)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <PencilIcon className="h-4 w-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => openCreate(hari)}
                                  className="px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors"
                                >
                                  Atur
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <div className="md:hidden space-y-3">
                  {ALL_HARI.map(hari => {
                    const item = dataByHari[hari];
                    return (
                      <div key={hari} className="border border-gray-200 rounded-lg p-4 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-gray-900">{HARI_LABELS[hari]}</div>
                          {item ? (
                            <div className="flex items-center gap-2 mt-1">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                item.isLibur ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                              }`}>
                                {item.isLibur ? '● Libur' : '● Buka'}
                              </span>
                              {!item.isLibur && (
                                <span className="text-xs text-gray-500">
                                  {formatTime(item.jamBuka)} – {formatTime(item.jamTutup)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 italic">Belum diatur</span>
                          )}
                        </div>
                        {item ? (
                          <button onClick={() => openEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg">
                            <PencilIcon className="h-4 w-4" />
                          </button>
                        ) : (
                          <button onClick={() => openCreate(hari)} className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg">
                            Atur
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── Modal Edit / Tambah ── */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="bg-gradient-to-br from-indigo-600 to-violet-600 text-white px-6 pt-5 pb-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">
                    Jadwal Operasional
                  </span>
                  <button onClick={resetForm} className="p-1.5 hover:bg-white/20 rounded-full transition-colors">
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <h2 className="text-xl font-bold mt-2">
                  {editingItem ? 'Edit' : 'Atur'} — {HARI_LABELS[formData.hari]}
                </h2>
              </div>

              {/* Body */}
              <div className="px-6 py-5">
                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {error}
                  </div>
                )}
                <form id="op-form" onSubmit={handleSubmit} className="space-y-4">
                  {/* Status libur toggle */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Status Hari</label>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { val: false, label: 'Buka', cls: 'bg-green-100 text-green-700' },
                        { val: true, label: 'Libur', cls: 'bg-red-100 text-red-700' },
                      ].map(opt => (
                        <button
                          key={String(opt.val)}
                          type="button"
                          onClick={() => setFormData(p => ({ ...p, isLibur: opt.val }))}
                          className={`py-2.5 rounded-xl border-2 text-sm font-bold transition-all ${
                            formData.isLibur === opt.val
                              ? `${opt.cls} border-current ring-2 ring-offset-1 ring-current/30`
                              : 'border-gray-200 text-gray-500 hover:border-gray-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Jam buka/tutup — hanya tampil kalau buka */}
                  {!formData.isLibur && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Jam Buka</label>
                        <input
                          type="time"
                          className="input-field"
                          value={formData.jamBuka}
                          onChange={e => setFormData(p => ({ ...p, jamBuka: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Jam Tutup</label>
                        <input
                          type="time"
                          className="input-field"
                          value={formData.jamTutup}
                          onChange={e => setFormData(p => ({ ...p, jamTutup: e.target.value }))}
                        />
                      </div>
                    </div>
                  )}
                </form>
              </div>

              {/* Footer */}
              <div className="border-t border-gray-200 bg-gray-50 px-6 py-4 flex justify-end gap-3">
                <button type="button" onClick={resetForm} className="btn-secondary" disabled={isSubmitting}>
                  Batal
                </button>
                <button type="submit" form="op-form" className="btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
