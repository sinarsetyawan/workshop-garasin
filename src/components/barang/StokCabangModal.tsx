'use client';

import { useState, useEffect, useCallback } from 'react';
import Modal from '@/components/ui/Modal';
import FormField from '@/components/ui/FormField';
import { barangApi, cabangApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import type { Barang } from '@/types/barang';
import { TrashIcon, PencilIcon } from '@/components/Icons';

interface StokCabangRow {
  cabangId: number;
  namaCabang: string;
  kodeCabang?: string;
  namaOverride?: string | null;
  stok: number;
  stokMinimum: number;
  lokasiRak?: string;
  hargaJualOverride?: number | null;
  hargaBeliOverride?: number | null;
  status?: string;
}

interface CabangOption {
  id: number;
  nama: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  barang: Barang | null;
}

const emptyForm = {
  cabangId: '',
  stok: '',
  stokMinimum: '',
  lokasiRak: '',
  namaOverride: '',
  hargaJualOverride: '',
  hargaBeliOverride: '',
};

export default function StokCabangModal({ open, onClose, barang }: Props) {
  const { user, isSuperAdmin } = useAuth();
  const myCabangId = user?.cabangId;
  const canManage = (cid: number) => isSuperAdmin || cid === myCabangId;

  const [rows, setRows] = useState<StokCabangRow[]>([]);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [editingCabangId, setEditingCabangId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!barang) return;
    try {
      setIsLoading(true);
      const [resStok, resCabang] = await Promise.all([
        barangApi.getStokCabang(barang.id),
        cabangApi.getAll({ limit: 100 }).catch(() => null),
      ]);
      const stokData: StokCabangRow[] = ((resStok as any)?.data ?? []).map((r: any) => ({
        cabangId: r.cabangId,
        namaCabang: r.namaCabang,
        kodeCabang: r.kodeCabang,
        namaOverride: r.namaOverride,
        stok: r.stok ?? 0,
        stokMinimum: r.stokMinimum ?? 0,
        lokasiRak: r.lokasiRak,
        hargaJualOverride: r.hargaJualOverride,
        hargaBeliOverride: r.hargaBeliOverride,
        status: r.status,
      }));
      setRows(stokData);

      const cabangRaw = (resCabang as any)?.data?.data ?? (resCabang as any)?.data ?? [];
      const opts: CabangOption[] = (Array.isArray(cabangRaw) ? cabangRaw : []).map((c: any) => ({
        id: c.id,
        nama: c.namaCabang ?? c.nama_cabang ?? c.nama ?? `Cabang ${c.id}`,
      }));
      setCabangList(opts);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat stok per cabang');
    } finally {
      setIsLoading(false);
    }
  }, [barang]);

  useEffect(() => {
    if (open && barang) {
      setForm({ ...emptyForm });
      setEditingCabangId(null);
      load();
    }
  }, [open, barang, load]);

  const startEdit = (r: StokCabangRow) => {
    setEditingCabangId(r.cabangId);
    setForm({
      cabangId: r.cabangId.toString(),
      stok: r.stok.toString(),
      stokMinimum: r.stokMinimum.toString(),
      lokasiRak: r.lokasiRak ?? '',
      namaOverride: r.namaOverride ?? '',
      hargaJualOverride: r.hargaJualOverride != null ? r.hargaJualOverride.toString() : '',
      hargaBeliOverride: r.hargaBeliOverride != null ? r.hargaBeliOverride.toString() : '',
    });
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setEditingCabangId(null);
  };

  const handleSave = async () => {
    if (!barang) return;
    if (!form.cabangId) {
      showError('Pilih cabang terlebih dahulu');
      return;
    }
    try {
      setIsSaving(true);
      await barangApi.upsertStokCabang(barang.id, {
        cabangId: parseInt(form.cabangId),
        stok: form.stok ? parseInt(form.stok) : 0,
        stokMinimum: form.stokMinimum ? parseInt(form.stokMinimum) : 0,
        lokasiRak: form.lokasiRak.trim() || undefined,
        namaOverride: form.namaOverride.trim() || null,
        hargaJualOverride: form.hargaJualOverride ? parseInt(form.hargaJualOverride) : null,
        hargaBeliOverride: form.hargaBeliOverride ? parseInt(form.hargaBeliOverride) : null,
        status: 'AKTIF',
      });
      showSuccess('Stok cabang disimpan');
      resetForm();
      await load();
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan stok cabang');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (cabangId: number) => {
    if (!barang) return;
    try {
      await barangApi.deleteStokCabang(barang.id, cabangId);
      showSuccess('Barang dihapus dari cabang');
      if (editingCabangId === cabangId) resetForm();
      await load();
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus dari cabang');
    }
  };

  // Cabang yang belum punya baris stok (untuk ditambahkan), plus cabang yang sedang diedit.
  const usedIds = new Set(rows.map(r => r.cabangId));
  const selectableCabang = cabangList.filter(
    c => !usedIds.has(c.id) || (editingCabangId != null && c.id === editingCabangId),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={barang ? `Stok per Cabang — ${barang.namaBarang}` : 'Stok per Cabang'}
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
                    <th className="table-header">Nama Cabang</th>
                    <th className="table-header">Stok</th>
                    <th className="table-header">Min</th>
                    <th className="table-header">Rak</th>
                    <th className="table-header">Override Jual/Beli</th>
                    <th className="table-header">Aksi</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="table-cell text-center py-6 text-gray-500">
                        Belum ada stok di cabang manapun.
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
                        <td className="table-cell">{r.stok}</td>
                        <td className="table-cell">{r.stokMinimum}</td>
                        <td className="table-cell">{r.lokasiRak || '-'}</td>
                        <td className="table-cell text-xs">
                          {r.hargaJualOverride != null ? `J: ${formatCurrency(r.hargaJualOverride)}` : 'J: master'}
                          <br />
                          {r.hargaBeliOverride != null ? `B: ${formatCurrency(r.hargaBeliOverride)}` : 'B: master'}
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
                {editingCabangId != null ? 'Ubah stok cabang' : 'Aktifkan / tambah stok di cabang'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Cabang" htmlFor="sc-cabang">
                  <select
                    id="sc-cabang"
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
                <FormField label="Stok" htmlFor="sc-stok">
                  <input type="number" id="sc-stok" min="0" className="input-field" value={form.stok}
                    onChange={e => setForm(prev => ({ ...prev, stok: e.target.value }))} />
                </FormField>
                <FormField label="Stok Minimum" htmlFor="sc-min">
                  <input type="number" id="sc-min" min="0" className="input-field" value={form.stokMinimum}
                    onChange={e => setForm(prev => ({ ...prev, stokMinimum: e.target.value }))} />
                </FormField>
                <FormField label="Lokasi Rak" htmlFor="sc-rak">
                  <input type="text" id="sc-rak" className="input-field" value={form.lokasiRak}
                    onChange={e => setForm(prev => ({ ...prev, lokasiRak: e.target.value }))} />
                </FormField>
                <FormField label="Nama khusus cabang" htmlFor="sc-nama">
                  <input type="text" id="sc-nama" className="input-field" placeholder="kosong = nama master"
                    value={form.namaOverride}
                    onChange={e => setForm(prev => ({ ...prev, namaOverride: e.target.value }))} />
                </FormField>
                <FormField label="Override Harga Jual" htmlFor="sc-jual">
                  <input type="number" id="sc-jual" min="0" className="input-field" placeholder="master"
                    value={form.hargaJualOverride}
                    onChange={e => setForm(prev => ({ ...prev, hargaJualOverride: e.target.value }))} />
                </FormField>
                <FormField label="Override Harga Beli" htmlFor="sc-beli">
                  <input type="number" id="sc-beli" min="0" className="input-field" placeholder="master"
                    value={form.hargaBeliOverride}
                    onChange={e => setForm(prev => ({ ...prev, hargaBeliOverride: e.target.value }))} />
                </FormField>
              </div>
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
