'use client';

import { useState, useEffect, useCallback } from 'react';
import Modal from '@/components/ui/Modal';
import FormField from '@/components/ui/FormField';
import { layananApi, cabangApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import type { Layanan, LayananCabangRow } from '@/types/layanan';
import { TrashIcon, PencilIcon } from '@/components/Icons';

interface CabangOption {
  id: number;
  nama: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  layanan: Layanan | null;
}

const emptyForm = {
  cabangId: '',
  namaOverride: '',
  hargaLayananOverride: '',
  durasiOverride: '',
  isPublish: false,
};

export default function LayananCabangModal({ open, onClose, layanan }: Props) {
  const { user, isSuperAdmin } = useAuth();
  const myCabangId = user?.cabangId;
  const canManage = (cid: number) => isSuperAdmin || cid === myCabangId;

  const [rows, setRows] = useState<LayananCabangRow[]>([]);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [editingCabangId, setEditingCabangId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!layanan) return;
    try {
      setIsLoading(true);
      const [resCabangRows, resCabang] = await Promise.all([
        layananApi.getLayananCabang(layanan.id),
        cabangApi.getAll({ limit: 100 }).catch(() => null),
      ]);
      const rowData: LayananCabangRow[] = ((resCabangRows as any)?.data ?? []).map((r: any) => ({
        cabangId: r.cabangId,
        namaCabang: r.namaCabang,
        kodeCabang: r.kodeCabang,
        namaOverride: r.namaOverride,
        hargaLayananOverride: r.hargaLayananOverride,
        durasiOverride: r.durasiOverride,
        status: r.status,
        isPublish: r.isPublish,
      }));
      setRows(rowData);

      const cabangRaw = (resCabang as any)?.data?.data ?? (resCabang as any)?.data ?? [];
      const opts: CabangOption[] = (Array.isArray(cabangRaw) ? cabangRaw : []).map((c: any) => ({
        id: c.id,
        nama: c.namaCabang ?? c.nama_cabang ?? c.nama ?? `Cabang ${c.id}`,
      }));
      setCabangList(opts);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat layanan per cabang');
    } finally {
      setIsLoading(false);
    }
  }, [layanan]);

  useEffect(() => {
    if (open && layanan) {
      setForm({ ...emptyForm });
      setEditingCabangId(null);
      load();
    }
  }, [open, layanan, load]);

  const startEdit = (r: LayananCabangRow) => {
    setEditingCabangId(r.cabangId);
    setForm({
      cabangId: r.cabangId.toString(),
      namaOverride: r.namaOverride ?? '',
      hargaLayananOverride: r.hargaLayananOverride != null ? r.hargaLayananOverride.toString() : '',
      durasiOverride: r.durasiOverride != null ? r.durasiOverride.toString() : '',
      isPublish: r.isPublish ?? false,
    });
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setEditingCabangId(null);
  };

  const handleSave = async () => {
    if (!layanan) return;
    if (!form.cabangId) {
      showError('Pilih cabang terlebih dahulu');
      return;
    }
    try {
      setIsSaving(true);
      await layananApi.upsertLayananCabang(layanan.id, {
        cabangId: parseInt(form.cabangId, 10),
        namaOverride: form.namaOverride.trim() || null,
        hargaLayananOverride: form.hargaLayananOverride ? parseFloat(form.hargaLayananOverride) : null,
        durasiOverride: form.durasiOverride ? parseInt(form.durasiOverride, 10) : null,
        status: 'AKTIF',
        isPublish: form.isPublish,
      });
      showSuccess('Layanan cabang disimpan');
      resetForm();
      await load();
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan layanan cabang');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (cabangId: number) => {
    if (!layanan) return;
    try {
      await layananApi.deleteLayananCabang(layanan.id, cabangId);
      showSuccess('Layanan dinonaktifkan di cabang');
      if (editingCabangId === cabangId) resetForm();
      await load();
    } catch (err: any) {
      showError(err.message || 'Gagal menonaktifkan di cabang');
    }
  };

  const usedIds = new Set(rows.map(r => r.cabangId));
  const selectableCabang = cabangList.filter(
    c => !usedIds.has(c.id) || (editingCabangId != null && c.id === editingCabangId),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={layanan ? `Layanan per Cabang — ${layanan.namaLayananMaster ?? layanan.namaLayanan}` : 'Layanan per Cabang'}
      contentClassName="max-w-3xl max-h-[90vh] overflow-y-auto"
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-8">
            <div className="loading-spinner mx-auto mb-3"></div>
            <p className="text-gray-500 text-sm">Memuat...</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="table-header">Cabang</th>
                    <th className="table-header">Nama Override</th>
                    <th className="table-header">Harga Override</th>
                    <th className="table-header">Durasi Override</th>
                    <th className="table-header">Status</th>
                    <th className="table-header">Booking</th>
                    <th className="table-header">Aksi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="table-cell text-center py-6 text-gray-500">
                        Belum ada layanan di cabang manapun.
                      </td>
                    </tr>
                  ) : (
                    rows.map(r => (
                      <tr key={r.cabangId} className="hover:bg-gray-50">
                        <td className="table-cell font-medium text-gray-900">
                          {r.namaCabang}
                          {r.kodeCabang && <span className="ml-1 text-xs text-gray-400 font-mono">{r.kodeCabang}</span>}
                        </td>
                        <td className="table-cell text-xs">{r.namaOverride || <span className="text-gray-400">master</span>}</td>
                        <td className="table-cell text-xs">
                          {r.hargaLayananOverride != null ? formatCurrency(r.hargaLayananOverride) : 'master'}
                        </td>
                        <td className="table-cell text-xs">
                          {r.durasiOverride != null ? `${r.durasiOverride} menit` : 'master'}
                        </td>
                        <td className="table-cell">
                          <span className={`px-2 py-0.5 rounded-full text-xs ${r.status === 'AKTIF' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                            {r.status === 'AKTIF' ? 'Aktif' : 'Non-aktif'}
                          </span>
                        </td>
                        <td className="table-cell">
                          <span className={`px-2 py-0.5 rounded-full text-xs ${r.isPublish ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                            {r.isPublish ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td className="table-cell">
                          {canManage(r.cabangId) ? (
                            <div className="flex gap-1">
                              <button onClick={() => startEdit(r)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Atur">
                                <PencilIcon className="h-4 w-4" />
                              </button>
                              <button onClick={() => handleDelete(r.cabangId)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Nonaktifkan di cabang">
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">cabang lain</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {(isSuperAdmin || editingCabangId != null) && (
              <div className="rounded-xl border border-gray-200 p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700">
                  {editingCabangId != null ? 'Ubah layanan cabang' : 'Aktifkan / tambah layanan di cabang'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Cabang" htmlFor="lc-cabang">
                    <select
                      id="lc-cabang"
                      className="input-field"
                      value={form.cabangId}
                      disabled={editingCabangId != null}
                      onChange={e => setForm(prev => ({ ...prev, cabangId: e.target.value }))}
                    >
                      <option value="">Pilih Cabang</option>
                      {selectableCabang.map(c => (
                        <option key={c.id} value={c.id}>{c.nama}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Nama khusus cabang" htmlFor="lc-nama">
                    <input type="text" id="lc-nama" className="input-field" placeholder="kosong = nama master"
                      value={form.namaOverride}
                      onChange={e => setForm(prev => ({ ...prev, namaOverride: e.target.value }))} />
                  </FormField>
                  <FormField label="Override Harga (Rp)" htmlFor="lc-harga">
                    <input type="number" id="lc-harga" min="0" className="input-field" placeholder="master"
                      value={form.hargaLayananOverride}
                      onChange={e => setForm(prev => ({ ...prev, hargaLayananOverride: e.target.value }))} />
                  </FormField>
                  <FormField label="Override Durasi (menit)" htmlFor="lc-durasi">
                    <input type="number" id="lc-durasi" min="0" className="input-field" placeholder="master"
                      value={form.durasiOverride}
                      onChange={e => setForm(prev => ({ ...prev, durasiOverride: e.target.value }))} />
                  </FormField>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.isPublish}
                    onChange={e => setForm(prev => ({ ...prev, isPublish: e.target.checked }))}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                  <span className="text-sm text-gray-700">Tampilkan di Booking</span>
                </label>
                <div className="flex justify-end gap-2">
                  {editingCabangId != null && (
                    <button onClick={resetForm} className="btn-secondary" disabled={isSaving}>Batal</button>
                  )}
                  <button onClick={handleSave} className="btn-primary" disabled={isSaving}>
                    {isSaving ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
