'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { operasionalKhususApi, operasionalApi } from '@/lib/api';
import { PlusIcon, PencilIcon, TrashIcon, XMarkIcon } from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface OperasionalKhusus {
  id: number;
  tanggal: string; // "YYYY-MM-DD"
  keterangan: string | null;
  cabangId: number | null;
  namaCabang: string | null;
}

interface Operasional {
  hari: number; // 1=Senin..7=Minggu
  isLibur: boolean;
}

const HARI_LABELS = ['', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTH_NAMES = ['Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember'];

function toDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function OperasionalKhususPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('JADWAL_CREATE');
  const canUpdate = hasPermission('JADWAL_UPDATE');
  const canDelete = hasPermission('JADWAL_DELETE');

  const [list, setList] = useState<OperasionalKhusus[]>([]);
  const [operasionalList, setOperasionalList] = useState<Operasional[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Calendar nav
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0-indexed

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<OperasionalKhusus | null>(null);
  const [formData, setFormData] = useState({ tanggal: '', keterangan: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [khususRes, opRes] = await Promise.all([
        operasionalKhususApi.getAll(),
        operasionalApi.getAll(),
      ]);
      setList(((khususRes as any)?.data ?? []) as OperasionalKhusus[]);
      setOperasionalList(((opRes as any)?.data ?? []) as Operasional[]);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Build lookup maps
  const khususByDate: Record<string, OperasionalKhusus> = {};
  list.forEach(k => { khususByDate[k.tanggal] = k; });

  const liburHari = new Set<number>(); // set of hari (1-7) yang is_libur
  operasionalList.forEach(o => { if (o.isLibur) liburHari.add(o.hari); });

  // Calendar data
  const firstDay = new Date(calYear, calMonth, 1);
  const lastDay = new Date(calYear, calMonth + 1, 0);
  const startDow = firstDay.getDay(); // 0=Sun..6=Sat → map to ISO: Sun=7, Mon=1..Sat=6
  const isoStart = startDow === 0 ? 7 : startDow; // Mon=1..Sun=7

  // Month list of khusus for the table
  const monthStr = `${calYear}-${String(calMonth + 1).padStart(2,'0')}`;
  const thisMonthKhusus = list
    .filter(k => k.tanggal.startsWith(monthStr))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  const openCreate = (dateStr?: string) => {
    setEditingItem(null);
    setFormData({ tanggal: dateStr || '', keterangan: '' });
    setShowModal(true);
  };

  const openEdit = (item: OperasionalKhusus) => {
    setEditingItem(item);
    setFormData({ tanggal: item.tanggal, keterangan: item.keterangan || '' });
    setShowModal(true);
  };

  const resetForm = () => {
    setShowModal(false);
    setEditingItem(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tanggal) { showError('Tanggal wajib diisi'); return; }
    setIsSubmitting(true);
    try {
      if (editingItem) {
        await operasionalKhususApi.update({ id: editingItem.id, tanggal: formData.tanggal, keterangan: formData.keterangan || undefined });
        showSuccess('Libur khusus berhasil diperbarui');
      } else {
        await operasionalKhususApi.create({ tanggal: formData.tanggal, keterangan: formData.keterangan || undefined });
        showSuccess('Libur khusus berhasil ditambahkan');
      }
      resetForm();
      await loadData();
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await operasionalKhususApi.delete(deleteConfirmId);
      showSuccess('Libur khusus berhasil dihapus');
      setDeleteConfirmId(null);
      await loadData();
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Calendar rendering ───────────────────────────────────────────────────

  const renderCalendar = () => {
    const cells: React.ReactNode[] = [];
    // padding before first day (Mon=1)
    const padCount = isoStart - 1;
    for (let i = 0; i < padCount; i++) {
      cells.push(<div key={`pad-${i}`} />);
    }
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const dateStr = toDateStr(calYear, calMonth, d);
      const dow = new Date(calYear, calMonth, d).getDay();
      const isoDow = dow === 0 ? 7 : dow; // ISO 1=Mon..7=Sun
      const isKhusus = !!khususByDate[dateStr];
      const isLiburMingguan = liburHari.has(isoDow);
      const isToday = dateStr === toDateStr(now.getFullYear(), now.getMonth(), now.getDate());
      const khusus = khususByDate[dateStr];

      cells.push(
        <div
          key={dateStr}
          className={`relative aspect-square rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all select-none border
            ${isKhusus
              ? 'bg-red-50 border-red-200 hover:bg-red-100'
              : isLiburMingguan
                ? 'bg-gray-100 border-gray-200 hover:bg-gray-150'
                : 'bg-white border-gray-100 hover:bg-indigo-50 hover:border-indigo-200'}
            ${isToday ? 'ring-2 ring-indigo-500' : ''}
          `}
          onClick={() => {
            if (isKhusus) {
              if (canUpdate) openEdit(khususByDate[dateStr]);
            } else {
              if (canCreate) openCreate(dateStr);
            }
          }}
          onMouseEnter={() => setHoveredDate(dateStr)}
          onMouseLeave={() => setHoveredDate(null)}
          title={isKhusus ? (khusus.keterangan || 'Libur Khusus') : isLiburMingguan ? 'Libur Mingguan' : ''}
        >
          <span className={`text-sm font-semibold ${isKhusus ? 'text-red-700' : isLiburMingguan ? 'text-gray-500' : 'text-gray-800'}`}>
            {d}
          </span>
          {isKhusus && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />
          )}
          {isLiburMingguan && !isKhusus && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-gray-400" />
          )}
          {/* Tooltip */}
          {hoveredDate === dateStr && (isKhusus || isLiburMingguan) && (
            <div className="absolute z-20 bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 bg-gray-800 text-white text-[10px] rounded whitespace-nowrap pointer-events-none">
              {isKhusus ? (khusus.keterangan || 'Libur Khusus') : 'Libur Mingguan'}
            </div>
          )}
        </div>
      );
    }
    return cells;
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Libur Khusus</h1>
              <p className="text-gray-600">Kelola tanggal libur khusus cabang di luar jadwal mingguan.</p>
            </div>
            {canCreate && (
              <button onClick={() => openCreate()} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Libur
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="card text-center py-12">
              <div className="loading-spinner mx-auto mb-4"></div>
              <p className="text-gray-600">Memuat data...</p>
            </div>
          ) : (
            <>
              {/* Calendar */}
              <div className="card">
                {/* Nav */}
                <div className="flex items-center justify-between mb-4">
                  <button
                    onClick={() => {
                      if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                      else setCalMonth(m => m - 1);
                    }}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    ←
                  </button>
                  <h2 className="text-base font-bold text-gray-900">
                    {MONTH_NAMES[calMonth]} {calYear}
                  </h2>
                  <button
                    onClick={() => {
                      if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                      else setCalMonth(m => m + 1);
                    }}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    →
                  </button>
                </div>

                {/* Day headers */}
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {HARI_LABELS.slice(1).map(d => (
                    <div key={d} className="text-center text-[11px] font-semibold text-gray-400 uppercase py-1">{d}</div>
                  ))}
                </div>

                {/* Calendar cells */}
                <div className="grid grid-cols-7 gap-1">
                  {renderCalendar()}
                </div>

                {/* Legend */}
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-gray-500">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span> Libur khusus (klik untuk edit)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-gray-400 inline-block"></span> Libur mingguan (dari jadwal operasional)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-indigo-500 inline-block ring-2 ring-indigo-500 ring-offset-1"></span> Hari ini
                  </div>
                </div>
              </div>

              {/* List bulan berjalan */}
              <div className="card">
                <h3 className="text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">
                  Daftar Libur Khusus — {MONTH_NAMES[calMonth]} {calYear}
                </h3>
                {thisMonthKhusus.length === 0 ? (
                  <p className="text-sm text-gray-400 italic text-center py-6">
                    Tidak ada libur khusus bulan ini
                  </p>
                ) : (
                  <div className="hidden md:block overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="table-header">Tanggal</th>
                          <th className="table-header">Hari</th>
                          <th className="table-header">Keterangan</th>
                          <th className="table-header">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {thisMonthKhusus.map(item => {
                          const d = new Date(item.tanggal);
                          const dow = d.getDay();
                          const isoDow = dow === 0 ? 7 : dow;
                          return (
                            <tr key={item.id} className="hover:bg-gray-50">
                              <td className="table-cell font-medium text-gray-900">{item.tanggal}</td>
                              <td className="table-cell text-sm text-gray-600">{HARI_LABELS[isoDow]}</td>
                              <td className="table-cell text-sm text-gray-600">{item.keterangan || '-'}</td>
                              <td className="table-cell">
                                <div className="flex space-x-2">
                                  {canUpdate && (
                                    <button onClick={() => openEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                      <PencilIcon className="h-4 w-4" />
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button onClick={() => setDeleteConfirmId(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                      <TrashIcon className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Mobile list */}
                {thisMonthKhusus.length > 0 && (
                  <div className="md:hidden space-y-3 mt-3">
                    {thisMonthKhusus.map(item => {
                      const d = new Date(item.tanggal);
                      const dow = d.getDay();
                      const isoDow = dow === 0 ? 7 : dow;
                      return (
                        <div key={item.id} className="flex items-center justify-between flex-wrap gap-2 border border-red-100 bg-red-50 rounded-lg px-3 py-2">
                          <div>
                            <span className="text-sm font-semibold text-red-800">{item.tanggal}</span>
                            <span className="text-xs text-red-600 ml-2">{HARI_LABELS[isoDow]}</span>
                            {item.keterangan && <p className="text-xs text-gray-600 mt-0.5">{item.keterangan}</p>}
                          </div>
                          <div className="flex gap-1 shrink-0">
                            {canUpdate && (
                              <button onClick={() => openEdit(item)} className="p-1.5 text-blue-600 hover:bg-white rounded-lg">
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            )}
                            {canDelete && (
                              <button onClick={() => setDeleteConfirmId(item.id)} className="p-1.5 text-red-600 hover:bg-white rounded-lg">
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* ── Modal Tambah/Edit ── */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-gradient-to-br from-red-600 to-rose-600 text-white px-6 pt-5 pb-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">Libur Khusus</span>
                  <button onClick={resetForm} className="p-1.5 hover:bg-white/20 rounded-full transition-colors">
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
                <h2 className="text-xl font-bold mt-2">{editingItem ? 'Edit' : 'Tambah'} Libur Khusus</h2>
              </div>

              <div className="px-6 py-5">
                <form id="khusus-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Tanggal <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      className="input-field"
                      value={formData.tanggal}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={e => setFormData(p => ({ ...p, tanggal: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Keterangan</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Contoh: Hari Natal, Libur Nasional..."
                      value={formData.keterangan}
                      onChange={e => setFormData(p => ({ ...p, keterangan: e.target.value }))}
                    />
                  </div>
                </form>
              </div>

              <div className="border-t border-gray-200 bg-gray-50 px-6 py-4 flex justify-end gap-3">
                <button type="button" onClick={resetForm} className="btn-secondary" disabled={isSubmitting}>Batal</button>
                <button type="submit" form="khusus-form" className="btn-primary bg-red-600 hover:bg-red-700" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : editingItem ? 'Perbarui' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">Apakah Anda yakin ingin menghapus libur khusus ini?</p>
              <div className="flex justify-end space-x-3">
                <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>Batal</button>
                <button
                  onClick={handleDelete}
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
