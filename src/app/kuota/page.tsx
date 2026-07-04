'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { kuotaApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { showSuccess, showError } from '@/lib/toast';
import { PencilIcon, XMarkIcon, PlusIcon } from '@/components/Icons';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Kuota {
  id: number;
  cabangId: number;
  namaCabang: string;
  kodeCabang: string;
  kuotaOnline: number;
  kuotaWalkin: number;
  forceWalkin: boolean;
  usageOnline: number;
  usageWalkin: number;
  createdAt: string;
  updatedAt: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function UsageBar({ usage, quota, color }: { usage: number; quota: number; color: string }) {
  if (quota === 0) {
    return (
      <div className="text-xs text-gray-400 italic">Kuota 0 — booking diblokir</div>
    );
  }
  const pct = Math.min(Math.round((usage / quota) * 100), 100);
  const isAlmost = pct >= 80 && pct < 100;
  const isFull = pct >= 100;
  const barColor = isFull ? 'bg-red-500' : isAlmost ? 'bg-amber-500' : color;
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className={isFull ? 'text-red-600 font-semibold' : 'text-gray-600'}>
          {usage} / {quota} terpakai
        </span>
        <span className={isFull ? 'text-red-600 font-bold' : isAlmost ? 'text-amber-600 font-semibold' : 'text-gray-500'}>
          {pct}%
        </span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function KuotaPage() {
  const { user, hasPermission } = useAuth();
  const canCreate = hasPermission('KUOTA_BOOKING_CREATE');
  const canUpdate = hasPermission('KUOTA_BOOKING_UPDATE');
  const [kuotaList, setKuotaList] = useState<Kuota[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingKuota, setEditingKuota] = useState<Kuota | null>(null);
  const [activeCabang, setActiveCabang] = useState<{ id: number; nama: string; kode: string | null } | null>(null);
  const [formData, setFormData] = useState({ kuotaOnline: '0', kuotaWalkin: '0', forceWalkin: false });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ─── Load data ──────────────────────────────────────────────────────────────

  const loadKuota = useCallback(async () => {
    try {
      setLoading(true);
      const res = await kuotaApi.getAll();
      const items: Kuota[] = (res as any)?.data ?? [];
      setKuotaList(Array.isArray(items) ? items : []);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat data kuota');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKuota();
  }, [loadKuota]);

  // ─── Modal helpers ──────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditingKuota(null);
    setActiveCabang({
      id: user?.cabangId ?? 0,
      nama: user?.namaCabang ?? `Cabang #${user?.cabangId}`,
      kode: null,
    });
    setFormData({ kuotaOnline: '0', kuotaWalkin: '0', forceWalkin: false });
    setShowModal(true);
  };

  const openEdit = (item: Kuota) => {
    setEditingKuota(item);
    setActiveCabang({ id: item.cabangId, nama: item.namaCabang, kode: item.kodeCabang });
    setFormData({ kuotaOnline: String(item.kuotaOnline), kuotaWalkin: String(item.kuotaWalkin), forceWalkin: item.forceWalkin ?? false });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingKuota(null);
    setActiveCabang(null);
  };

  // ─── Submit ─────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCabang) return;
    setIsSubmitting(true);
    try {
      if (editingKuota) {
        await kuotaApi.update({
          id: editingKuota.id,
          kuotaOnline: Number(formData.kuotaOnline),
          kuotaWalkin: Number(formData.kuotaWalkin),
          forceWalkin: formData.forceWalkin,
        });
        showSuccess('Kuota berhasil diperbarui');
      } else {
        await kuotaApi.create({
          cabangId: activeCabang.id,
          kuotaOnline: Number(formData.kuotaOnline),
          kuotaWalkin: Number(formData.kuotaWalkin),
          forceWalkin: formData.forceWalkin,
        });
        showSuccess('Kuota berhasil dibuat');
      }
      closeModal();
      await loadKuota();
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Derived ────────────────────────────────────────────────────────────────

  const kuota = kuotaList[0] ?? null;
  const onlineFull = kuota ? kuota.kuotaOnline > 0 && kuota.usageOnline >= kuota.kuotaOnline : false;
  const walkinFull = kuota ? kuota.kuotaWalkin > 0 && kuota.usageWalkin >= kuota.kuotaWalkin : false;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Kuota Booking</h1>
              <p className="text-gray-600 text-sm">
                Konfigurasi batas maksimum booking — Online &amp; Walk-in/Frontdesk
              </p>
            </div>
            <button
              onClick={loadKuota}
              disabled={loading}
              className="px-3 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 flex items-center gap-2 self-start md:self-auto"
            >
              <svg className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Refresh</span>
            </button>
          </div>

          {/* Info Banner */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-800">
            <p className="font-semibold mb-1">Cara kerja kuota booking:</p>
            <ul className="list-disc list-inside space-y-0.5 text-blue-700">
              <li><b>Kuota Online</b> — batas maksimum booking channel <b>ONLINE</b> per hari.</li>
              <li><b>Kuota Walk-in</b> — batas gabungan channel <b>WALK_IN</b> dan <b>FRONTDESK</b> per hari.</li>
              <li>Jika kuota = 0, booking pada channel tersebut akan <b>diblokir</b> sepenuhnya.</li>
              <li>Pemakaian dihitung berdasarkan booking aktif hari ini (kecuali CANCEL &amp; NO_SHOW).</li>
            </ul>
          </div>

          {/* Content */}
          {loading ? (
            <div className="card text-center py-16">
              <div className="loading-spinner mx-auto mb-4"></div>
              <p className="text-gray-600">Memuat data kuota...</p>
            </div>
          ) : (
            <div className="max-w-lg">
              <div
                className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col gap-4 ${
                  onlineFull || walkinFull ? 'border-red-300' : 'border-gray-200'
                }`}
              >
                {/* Card header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base leading-tight">
                      {kuota?.namaCabang ?? user?.namaCabang ?? 'Cabang Saya'}
                    </h3>
                    {kuota?.kodeCabang && (
                      <span className="inline-block mt-0.5 text-[11px] font-mono bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                        {kuota.kodeCabang}
                      </span>
                    )}
                  </div>
                  {kuota ? (
                    canUpdate && (
                      <button
                        onClick={() => openEdit(kuota)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex-shrink-0"
                        title="Edit Kuota"
                      >
                        <PencilIcon className="h-4 w-4" />
                      </button>
                    )
                  ) : (
                    canCreate && (
                      <button
                        onClick={openCreate}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors flex-shrink-0"
                        title="Set Kuota"
                      >
                        <PlusIcon className="h-4 w-4" />
                      </button>
                    )
                  )}
                </div>

                {kuota ? (
                  <>
                    {/* Online quota */}
                    <div className="bg-indigo-50 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
                        <span className="text-xs font-bold text-indigo-700 uppercase tracking-wide">Online</span>
                        {kuota.kuotaOnline === 0 && (
                          <span className="ml-auto text-[10px] bg-red-100 text-red-600 font-semibold px-1.5 py-0.5 rounded-full">Diblokir</span>
                        )}
                        {onlineFull && (
                          <span className="ml-auto text-[10px] bg-red-100 text-red-600 font-semibold px-1.5 py-0.5 rounded-full">Penuh</span>
                        )}
                      </div>
                      <UsageBar usage={kuota.usageOnline} quota={kuota.kuotaOnline} color="bg-indigo-500" />
                    </div>

                    {/* Walk-in quota */}
                    <div className="bg-emerald-50 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                        <span className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Walk-in / Frontdesk</span>
                        {kuota.forceWalkin ? (
                          <span className="text-[10px] bg-green-100 text-green-700 font-semibold px-1.5 py-0.5 rounded-full">Mode Melebihi Batas</span>
                        ) : (
                          <span className="text-[10px] bg-orange-100 text-orange-700 font-semibold px-1.5 py-0.5 rounded-full">Mode Ketat</span>
                        )}
                        {kuota.kuotaWalkin === 0 && (
                          <span className="ml-auto text-[10px] bg-red-100 text-red-600 font-semibold px-1.5 py-0.5 rounded-full">Diblokir</span>
                        )}
                        {walkinFull && !kuota.forceWalkin && (
                          <span className="ml-auto text-[10px] bg-red-100 text-red-600 font-semibold px-1.5 py-0.5 rounded-full">Penuh</span>
                        )}
                        {walkinFull && kuota.forceWalkin && (
                          <span className="ml-auto text-[10px] bg-amber-100 text-amber-700 font-semibold px-1.5 py-0.5 rounded-full">Penuh (Melebihi Batas)</span>
                        )}
                      </div>
                      <UsageBar usage={kuota.usageWalkin} quota={kuota.kuotaWalkin} color="bg-emerald-500" />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-4 gap-3 text-center">
                    <p className="text-sm text-gray-400">Belum ada kuota yang dikonfigurasi</p>
                    {canCreate && (
                      <button
                        onClick={openCreate}
                        className="btn-primary inline-flex items-center gap-1.5 text-sm py-2 px-4"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Set Kuota
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Modal Tambah / Edit ── */}
        {showModal && activeCabang && (
          <div className="modal-overlay" onClick={closeModal}>
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-indigo-600 px-6 pt-5 pb-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">
                    {editingKuota ? 'Edit Kuota' : 'Set Kuota'}
                  </h2>
                  <button
                    onClick={closeModal}
                    className="p-1.5 bg-indigo-500/50 hover:bg-indigo-500/80 text-white rounded-full transition-colors"
                  >
                    <XMarkIcon className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-indigo-200 text-sm mt-1">
                  {activeCabang.nama}
                  {activeCabang.kode ? ` · ${activeCabang.kode}` : ''}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4">

                {/* Kuota Online */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">
                    Kuota Online
                  </label>
                  <input
                    type="number"
                    className="input-field"
                    value={formData.kuotaOnline}
                    onChange={e => setFormData(prev => ({ ...prev, kuotaOnline: e.target.value }))}
                    required
                    min={0}
                    placeholder="0 = diblokir"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Maksimum booking channel <b>ONLINE</b> per hari. Isi 0 untuk memblokir.
                  </p>
                </div>

                {/* Kuota Walk-in */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">
                    Kuota Walk-in / Frontdesk
                  </label>
                  <input
                    type="number"
                    className="input-field"
                    value={formData.kuotaWalkin}
                    onChange={e => setFormData(prev => ({ ...prev, kuotaWalkin: e.target.value }))}
                    required
                    min={0}
                    placeholder="0 = diblokir"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Maksimum gabungan booking <b>WALK_IN</b> + <b>FRONTDESK</b> per hari. Isi 0 untuk memblokir.
                  </p>
                </div>

                {/* Mode Walk-in */}
                <div className="bg-gray-50 rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-700 uppercase tracking-widest mb-0.5">
                        Mode Walk-in
                      </p>
                      <p className="text-[11px] text-gray-500 leading-relaxed">
                        {formData.forceWalkin
                          ? <><span className="text-green-600 font-semibold">Mode melebihi batas</span> — walk-in tetap bisa masuk meskipun kuota penuh.</>
                          : <><span className="text-orange-600 font-semibold">Mode Ketat</span> — walk-in diblokir ketika kuota sudah penuh.</>
                        }
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.forceWalkin}
                      onClick={() => setFormData(prev => ({ ...prev, forceWalkin: !prev.forceWalkin }))}
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                        formData.forceWalkin ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                          formData.forceWalkin ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors disabled:opacity-40"
                  >
                    {isSubmitting ? 'Menyimpan...' : editingKuota ? 'Perbarui' : 'Simpan'}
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
