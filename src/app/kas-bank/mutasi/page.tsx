'use client';

import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { akunKasApi, mutasiKasApi } from '@/lib/api';
import { showError } from '@/lib/toast';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { ARAH_KAS_OPTIONS, ARAH_KAS_BADGE_CONFIG, MUTASI_STATUS_BADGE_CONFIG } from '@/lib/constants';
import DateRangePicker from '@/components/DateRangePicker';
import type { AkunKas, MutasiKas, ArusKasSummary } from '@/types/kas';

interface PaginationInfo {
  currentPage: number; perPage: number; totalPages: number;
  totalItems: number; hasNext: boolean; hasPrevious: boolean;
}

export default function MutasiKasPage() {
  const [list, setList] = useState<MutasiKas[]>([]);
  const [summary, setSummary] = useState<ArusKasSummary | null>(null);
  const [akunList, setAkunList] = useState<AkunKas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [akunFilter, setAkunFilter] = useState('');
  const [arahFilter, setArahFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 15, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });
  const loadAkun = useCallback(async () => {
    try {
      const res = await akunKasApi.getAktif();
      setAkunList(((res as any)?.data ?? []) as AkunKas[]);
    } catch { /* ignore */ }
  }, []);

  const loadSummary = useCallback(async () => {
    try {
      const res = await mutasiKasApi.getSummary({ startDate: startDate || undefined, endDate: endDate || undefined });
      setSummary(((res as any)?.data ?? null) as ArusKasSummary | null);
    } catch { /* ignore */ }
  }, [startDate, endDate]);

  const load = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await mutasiKasApi.getAll({
        page, perPage: pagination.perPage,
        akunKasId: akunFilter ? Number(akunFilter) : undefined,
        arah: arahFilter || undefined,
        startDate: startDate || undefined, endDate: endDate || undefined,
      });
      const d = (res as any)?.data;
      const items: MutasiKas[] = d?.data ?? [];
      setList(items);
      setPagination({
        currentPage: d?.currentPage ?? page, perPage: d?.perPage ?? 15,
        totalPages: d?.totalPages ?? 1, totalItems: d?.totalItems ?? items.length,
        hasNext: d?.hasNext ?? false, hasPrevious: d?.hasPrevious ?? false,
      });
    } catch (err: any) {
      showError(err.message || 'Gagal memuat mutasi');
    } finally {
      setIsLoading(false);
    }
  }, [akunFilter, arahFilter, startDate, endDate, pagination.perPage]);

  useEffect(() => { loadAkun(); }, [loadAkun]);
  useEffect(() => { load(1); loadSummary(); }, [load, loadSummary]);

  const arahBadge = (a: string) => ARAH_KAS_BADGE_CONFIG[a] ?? { label: a, className: 'bg-gray-100 text-gray-700' };
  const statusBadge = (s: string) => MUTASI_STATUS_BADGE_CONFIG[s] ?? { label: s, className: 'bg-gray-100 text-gray-700' };

  const handleExportExcel = useCallback(async () => {
    try {
      setIsExporting(true);
      const all: MutasiKas[] = [];
      let page = 1;
      let hasNext = true;
      while (hasNext) {
        const res = await mutasiKasApi.getAll({
          page, perPage: 500,
          akunKasId: akunFilter ? Number(akunFilter) : undefined,
          arah: arahFilter || undefined,
          startDate: startDate || undefined, endDate: endDate || undefined,
        });
        const d = (res as any)?.data;
        const items: MutasiKas[] = d?.data ?? [];
        all.push(...items);
        hasNext = d?.hasNext ?? false;
        page += 1;
      }

      const rows = all.map(m => ({
        Tanggal: formatDateTime(m.tanggal),
        Akun: m.akunKasNama || '-',
        Kategori: m.kategoriKasNama || '-',
        Referensi: m.referensiTipe || '-',
        Keterangan: m.keterangan || '-',
        Arah: arahBadge(m.arah).label,
        Nominal: m.arah === 'KELUAR' ? -m.nominal : m.nominal,
        'Saldo Sesudah': m.saldoSesudah,
        Oleh: m.createdByNama || (m.createdBy ? `User #${m.createdBy}` : '-'),
        Status: statusBadge(m.status).label,
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Mutasi Kas');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      const period = startDate || endDate ? `${startDate || 'awal'}_${endDate || 'akhir'}` : 'semua';
      saveAs(blob, `mutasi-kas_${period}.xlsx`);
    } catch (err: any) {
      showError(err.message || 'Gagal mengekspor data');
    } finally {
      setIsExporting(false);
    }
  }, [akunFilter, arahFilter, startDate, endDate]);

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Mutasi &amp; Arus Kas</h1>
              <p className="text-gray-600">Ledger seluruh perubahan saldo kas & bank.</p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              disabled={isExporting || isLoading}
              onClick={handleExportExcel}
            >
              {isExporting ? 'Mengekspor...' : 'Export Excel'}
            </button>
          </div>

          {/* Summary cards */}
          {summary && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="card">
                <p className="text-sm text-gray-500">Total Masuk</p>
                <p className="text-xl font-bold text-green-600">{formatCurrency(summary.totalMasuk)}</p>
              </div>
              <div className="card">
                <p className="text-sm text-gray-500">Total Keluar</p>
                <p className="text-xl font-bold text-red-600">{formatCurrency(summary.totalKeluar)}</p>
              </div>
              <div className="card">
                <p className="text-sm text-gray-500">Arus Bersih</p>
                <p className={`text-xl font-bold ${summary.arusBersih >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(summary.arusBersih)}</p>
              </div>
              <div className="card">
                <p className="text-sm text-gray-500">Total Saldo (Kas + Bank)</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency((summary.totalSaldoKas ?? 0) + (summary.totalSaldoBank ?? 0))}</p>
                <p className="text-xs text-gray-400 mt-1">Kas {formatCurrency(summary.totalSaldoKas ?? 0)} · Bank {formatCurrency(summary.totalSaldoBank ?? 0)}</p>
              </div>
            </div>
          )}

          {/* Saldo per akun */}
          {summary && summary.saldoPerAkun?.length > 0 && (
            <div className="card">
              <h2 className="text-sm font-semibold text-gray-700 mb-3">Saldo per Akun</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {summary.saldoPerAkun.map(a => (
                  <div key={a.id} className="border border-gray-100 rounded-lg p-3">
                    <p className="text-xs text-gray-500">{a.nama} <span className="text-gray-400">({a.tipe})</span></p>
                    <p className="text-lg font-semibold text-gray-900">{formatCurrency(a.saldoBerjalan ?? 0)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <select className="input-field" value={akunFilter} onChange={e => setAkunFilter(e.target.value)}>
              <option value="">Semua Akun</option>
              {akunList.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
            </select>
            <select className="input-field" value={arahFilter} onChange={e => setArahFilter(e.target.value)}>
              <option value="">Semua Arah</option>
              {ARAH_KAS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <div className="md:col-span-2">
              <DateRangePicker startDate={startDate} endDate={endDate}
                onChange={(s, e) => { setStartDate(s); setEndDate(e); }} />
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
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="table-header">Tanggal</th>
                      <th className="table-header">Akun</th>
                      <th className="table-header">Kategori</th>
                      <th className="table-header">Referensi</th>
                      <th className="table-header">Keterangan</th>
                      <th className="table-header">Arah</th>
                      <th className="table-header text-right">Nominal</th>
                      <th className="table-header text-right">Saldo Sesudah</th>
                      <th className="table-header">Oleh</th>
                      <th className="table-header">Status</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {list.length === 0 ? (
                      <tr><td colSpan={10} className="table-cell text-center py-8 text-gray-500">Belum ada mutasi</td></tr>
                    ) : list.map(m => (
                      <tr key={m.id} className="hover:bg-gray-50">
                        <td className="table-cell text-sm">{formatDateTime(m.tanggal)}</td>
                        <td className="table-cell text-sm">{m.akunKasNama || '-'}</td>
                        <td className="table-cell text-sm">{m.kategoriKasNama || '-'}</td>
                        <td className="table-cell text-xs text-gray-500">{m.referensiTipe || '-'}</td>
                        <td className="table-cell text-sm text-gray-600 max-w-xs truncate" title={m.keterangan || undefined}>{m.keterangan || '-'}</td>
                        <td className="table-cell">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${arahBadge(m.arah).className}`}>{arahBadge(m.arah).label}</span>
                        </td>
                        <td className={`table-cell text-right font-semibold ${m.arah === 'MASUK' ? 'text-green-600' : 'text-red-600'}`}>
                          {m.arah === 'MASUK' ? '+' : '-'}{formatCurrency(m.nominal)}
                        </td>
                        <td className="table-cell text-right text-sm">{formatCurrency(m.saldoSesudah)}</td>
                        <td className="table-cell text-sm text-gray-600">{m.createdByNama || (m.createdBy ? `User #${m.createdBy}` : '-')}</td>
                        <td className="table-cell">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusBadge(m.status).className}`}>{statusBadge(m.status).label}</span>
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
      </Layout>
    </ProtectedRoute>
  );
}
