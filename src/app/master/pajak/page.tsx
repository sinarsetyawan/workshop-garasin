'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { masterDataApi } from '@/lib/api';
import { CurrencyDollarIcon } from '@/components/Icons';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ───────────────────────────────────────────────────────────────────

interface MasterData {
  id: number;
  key: string;
  value: string;
  description: string | null;
  is_active: number;
  createdAt: string | null;
  updatedAt: string | null;
}

// Setting pajak perusahaan — key master_data yang dikonsumsi modul transaksi.
// 'pajak' dibaca backend via /master-data/tarif-config (servis & penjualan),
// 'pajak_pembelian' dibaca langsung di halaman transaksi pembelian.
const TAX_SETTINGS = [
  {
    key: 'pajak',
    label: 'Pajak Transaksi (PPN)',
    hint: 'Dipakai pada transaksi servis & penjualan',
    description: 'Tarif pajak transaksi servis & penjualan (%)',
  },
  {
    key: 'pajak_penjualan',
    label: 'Pajak Penjualan',
    hint: 'Tarif pajak khusus transaksi penjualan barang',
    description: 'Tarif pajak penjualan (%)',
  },
  {
    key: 'pajak_pembelian',
    label: 'Pajak Pembelian',
    hint: 'Dipakai pada kalkulasi transaksi pembelian',
    description: 'Tarif pajak pembelian (%)',
  },
] as const;

interface TaxItem {
  id: number | null;
  value: string;
  isActive: boolean;
  updatedAt: string | null;
}

const EMPTY_TAX_ITEM: TaxItem = { id: null, value: '', isActive: true, updatedAt: null };

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatDateTime = (s: string | null) =>
  s
    ? new Date(s).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

// ─── Component ────────────────────────────────────────────────────────────────

export default function MasterPajakPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('PAJAK_CREATE');
  const canUpdate = hasPermission('PAJAK_UPDATE');

  const [taxItems, setTaxItems] = useState<Record<string, TaxItem>>({});
  const [taxSnapshot, setTaxSnapshot] = useState<Record<string, TaxItem>>({});
  const [taxLoading, setTaxLoading] = useState(true);
  const [taxSavingKey, setTaxSavingKey] = useState<string | null>(null);

  const loadTaxSettings = useCallback(async () => {
    try {
      const results = await Promise.all(
        TAX_SETTINGS.map(async ({ key }) => {
          // getAll dipakai (bukan getByKey) agar baris nonaktif tetap terbaca
          const res = await masterDataApi.getAll({ key, page: 1, perPage: 1 }).catch(() => null);
          const row: MasterData | undefined = (res as any)?.data?.data?.[0];
          const item: TaxItem = row
            ? {
                id: row.id,
                value: row.value,
                isActive: row.is_active === 1,
                updatedAt: row.updatedAt ?? row.createdAt,
              }
            : { ...EMPTY_TAX_ITEM };
          return [key, item] as const;
        })
      );
      const next = Object.fromEntries(results);
      setTaxItems(next);
      setTaxSnapshot(JSON.parse(JSON.stringify(next)));
    } finally {
      setTaxLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTaxSettings();
  }, [loadTaxSettings]);

  const isTaxDirty = (key: string) => {
    const cur = taxItems[key];
    const snap = taxSnapshot[key];
    if (!cur || !snap) return false;
    return cur.value !== snap.value || cur.isActive !== snap.isActive;
  };

  const updateTaxItem = (key: string, patch: Partial<TaxItem>) =>
    setTaxItems(prev => ({ ...prev, [key]: { ...(prev[key] ?? EMPTY_TAX_ITEM), ...patch } }));

  const handleSaveTax = async (setting: (typeof TAX_SETTINGS)[number]) => {
    const item = taxItems[setting.key] ?? EMPTY_TAX_ITEM;
    const num = Number(item.value);
    if (item.value.trim() === '' || !Number.isFinite(num)) {
      showError(`Nilai ${setting.label} wajib berupa angka`);
      return;
    }
    if (num < 0 || num > 100) {
      showError(`Nilai ${setting.label} harus antara 0 dan 100`);
      return;
    }

    setTaxSavingKey(setting.key);
    try {
      const payload = {
        key: setting.key,
        value: String(num),
        description: setting.description,
        isActive: item.isActive ? 1 : 0,
      };
      if (item.id !== null) {
        await masterDataApi.update({ id: item.id, ...payload });
      } else {
        await masterDataApi.create(payload);
      }
      showSuccess(`${setting.label} berhasil disimpan`);
      await loadTaxSettings();
    } catch (err: any) {
      showError(err.message || `Gagal menyimpan ${setting.label}`);
    } finally {
      setTaxSavingKey(null);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pengaturan Pajak</h1>
            <p className="text-gray-600">
              Atur tarif pajak (%) yang dipakai otomatis pada transaksi servis, penjualan, dan pembelian.
            </p>
          </div>

          {/* Setting Pajak Perusahaan */}
          <div className="card">
            <div className="flex items-center gap-3 mb-5">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-md shrink-0">
                <CurrencyDollarIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">Pengaturan Pajak Perusahaan</h2>
                <p className="text-sm text-gray-500">
                  Tarif pajak (%) yang dipakai otomatis pada transaksi servis, penjualan, dan pembelian.
                </p>
              </div>
            </div>

            {taxLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {TAX_SETTINGS.map(s => (
                  <div key={s.key} className="border border-gray-200 rounded-xl p-4 animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-1/2 mb-3"></div>
                    <div className="h-10 bg-gray-100 rounded mb-3"></div>
                    <div className="h-8 bg-gray-100 rounded"></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {TAX_SETTINGS.map(setting => {
                  const item = taxItems[setting.key] ?? EMPTY_TAX_ITEM;
                  const dirty = isTaxDirty(setting.key);
                  const saving = taxSavingKey === setting.key;
                  return (
                    <div
                      key={setting.key}
                      className={`border rounded-xl p-4 flex flex-col gap-3 transition-colors ${
                        dirty ? 'border-blue-300 bg-blue-50/40' : 'border-gray-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-gray-900">{setting.label}</h3>
                          {item.id === null && (
                            <span className="text-[10px] font-medium uppercase tracking-wide bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full shrink-0">
                              Belum diatur
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded inline-block mt-1">
                          {setting.key}
                        </span>
                        <p className="text-[11px] text-gray-400 mt-1">{setting.hint}</p>
                      </div>

                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.01}
                          placeholder="0"
                          className="input-field pr-10 text-lg font-bold text-gray-900"
                          value={item.value}
                          onChange={e => updateTaxItem(setting.key, { value: e.target.value })}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 font-semibold pointer-events-none">
                          %
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.isActive}
                            onClick={() => updateTaxItem(setting.key, { isActive: !item.isActive })}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                              item.isActive ? 'bg-green-500' : 'bg-gray-300'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                                item.isActive ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                          <span className="text-xs text-gray-600">
                            {item.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        {(item.id !== null ? canUpdate : canCreate) && (
                          <button
                            type="button"
                            onClick={() => handleSaveTax(setting)}
                            disabled={!dirty || saving}
                            className="btn-primary text-sm px-4 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {saving ? 'Menyimpan...' : 'Simpan'}
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-gray-400 border-t border-gray-100 pt-2">
                        {item.id !== null
                          ? `Diperbarui: ${formatDateTime(item.updatedAt)}`
                          : 'Nilai belum tersimpan — isi lalu klik Simpan'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
