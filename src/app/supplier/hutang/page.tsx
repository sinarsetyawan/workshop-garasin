'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { pembelianApi, akunKasApi } from '@/lib/api';
import type { AkunKas } from '@/types/kas';
import { showSuccess, showError } from '@/lib/toast';
import { formatNumber } from '@/lib/format';
import { MagnifyingGlassIcon, EyeIcon, PlusIcon } from '@/components/Icons';
import DateRangePicker from '@/components/DateRangePicker';
import AppSelect from '@/components/ui/AppSelect';

const METODE_PEMBAYARAN_OPTIONS = [
  { value: 'TUNAI', label: '💵 Tunai' },
  { value: 'TRANSFER', label: '🏦 Transfer' },
  { value: 'QRIS', label: '📱 QRIS' },
];

// ─── Types ───────────────────────────────────────────────────────────────────

interface CicilanItem {
  id?: number;
  tanggalCicil: string;
  nominal: number;
  metodePembayaran?: string;
  cicilanKe?: number;
  keterangan?: string;
  status?: string;
  cancelledAt?: string;
  cancelReason?: string;
}

interface PembelianHutang {
  id: number;
  kodePembelian: string;
  supplierNama: string;
  tanggalPembelian: string;
  finalTotal: number;
  totalDibayar?: number;
  sisaHutang?: number;
  statusPembelian: string;
  jatuhTempo?: string;
  keterangan?: string;
  cancelledAt?: string;
  cancelReason?: string;
  cicilan?: CicilanItem[];
}

interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// ─── Jatuh tempo helper ────────────────────────────────────────────────────────

type JatuhTempoState = 'terlambat' | 'jatuh_tempo' | 'mendekati' | 'normal' | 'none';

/** Selisih hari (jatuh tempo − hari ini), pembulatan ke tanggal. */
function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const due = new Date(dateStr);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  const d0 = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d0.getTime() - t0.getTime()) / 86_400_000);
}

function jatuhTempoState(dateStr?: string): JatuhTempoState {
  const diff = daysUntil(dateStr);
  if (diff === null) return 'none';
  if (diff < 0) return 'terlambat';
  if (diff === 0) return 'jatuh_tempo';
  if (diff <= 7) return 'mendekati';
  return 'normal';
}

const jatuhTempoBadge: Record<JatuhTempoState, { label: string; cls: string }> = {
  terlambat: { label: 'Terlambat', cls: 'bg-red-100 text-red-700 border border-red-200' },
  jatuh_tempo: { label: 'Jatuh Tempo', cls: 'bg-orange-100 text-orange-700 border border-orange-200' },
  mendekati: { label: 'Mendekati', cls: 'bg-yellow-100 text-yellow-700 border border-yellow-200' },
  normal: { label: 'Aman', cls: 'bg-gray-100 text-gray-600 border border-gray-200' },
  none: { label: 'Tanpa Tempo', cls: 'bg-gray-50 text-gray-400 border border-gray-200' },
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function HutangSupplierPage() {
  const { hasPermission } = useAuth();
  const canBayar = hasPermission('TRANSAKSI_UPDATE');
  const canCancel = hasPermission('SUPPLIER_HUTANG_CANCEL');
  const canVoid = hasPermission('TRANSAKSI_DELETE');

  const [list, setList] = useState<PembelianHutang[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1, perPage: 10, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });

  // Detail modal
  const [detail, setDetail] = useState<PembelianHutang | null>(null);

  // Angsuran modal
  const [bayarTarget, setBayarTarget] = useState<PembelianHutang | null>(null);
  const [angsuranForm, setAngsuranForm] = useState({
    tanggalCicil: new Date().toISOString().slice(0, 10),
    nominal: 0,
    metodePembayaran: 'TUNAI',
    akunKasId: null as number | null,
    keterangan: '',
  });
  const [akunBankList, setAkunBankList] = useState<AkunKas[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Batal cicilan modal
  const [cancelTarget, setCancelTarget] = useState<{ pembelian: PembelianHutang; cicilan: CicilanItem } | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  // Batal pembelian (void) modal
  const [voidTarget, setVoidTarget] = useState<PembelianHutang | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  // ─── Load ──────────────────────────────────────────────────────────────────

  const loadHutang = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await pembelianApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm || undefined,
        status: 'cicil',
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: PembelianHutang[] = resData?.data ?? [];
      setList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading hutang supplier:', err);
      showError(err.message || 'Gagal memuat data hutang supplier');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, startDate, endDate, pagination.perPage]);

  useEffect(() => { loadHutang(1); }, [loadHutang]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // Daftar rekening (akun kas tipe BANK) untuk pilihan tujuan transfer/QRIS.
  useEffect(() => {
    akunKasApi.getAktif()
      .then(res => {
        const list = ((res as any)?.data ?? []) as AkunKas[];
        setAkunBankList(list.filter(a => a.tipe === 'BANK'));
      })
      .catch(() => { /* fallback: dropdown rekening kosong */ });
  }, []);

  const rekeningOptions = useMemo(
    () => [
      { value: '', label: '— Pilih rekening —' },
      ...akunBankList.map(a => ({
        value: String(a.id),
        label: `${a.nama}${a.nomorRekening ? ` — ${a.nomorRekening}` : ''}${a.atasNama ? ` (a.n. ${a.atasNama})` : ''}`,
      })),
    ],
    [akunBankList],
  );

  // ─── Angsuran ────────────────────────────────────────────────────────────────

  const openBayar = (item: PembelianHutang) => {
    setBayarTarget(item);
    setAngsuranForm({
      tanggalCicil: new Date().toISOString().slice(0, 10),
      nominal: 0,
      metodePembayaran: 'TUNAI',
      akunKasId: null,
      keterangan: '',
    });
  };

  const handleBayar = async () => {
    if (!bayarTarget) return;
    if (!angsuranForm.tanggalCicil) { showError('Tanggal angsuran wajib diisi'); return; }
    if (!angsuranForm.nominal || angsuranForm.nominal <= 0) { showError('Nominal angsuran harus lebih dari 0'); return; }
    if (!angsuranForm.metodePembayaran) { showError('Metode pembayaran wajib dipilih'); return; }
    if ((angsuranForm.metodePembayaran === 'TRANSFER' || angsuranForm.metodePembayaran === 'QRIS') && !angsuranForm.akunKasId) {
      showError('Pilih rekening sumber untuk metode transfer/QRIS'); return;
    }

    setIsSubmitting(true);
    try {
      await pembelianApi.tambahCicilan(bayarTarget.id, {
        tanggalCicil: `${angsuranForm.tanggalCicil}T00:00:00`,
        nominal: angsuranForm.nominal,
        metodePembayaran: angsuranForm.metodePembayaran,
        akunKasId: angsuranForm.metodePembayaran === 'TUNAI' ? undefined : (angsuranForm.akunKasId ?? undefined),
        keterangan: angsuranForm.keterangan || undefined,
      });
      showSuccess('Angsuran tersimpan — mutasi kas tercatat');
      setBayarTarget(null);
      await loadHutang(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menambah angsuran');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Batal cicilan ───────────────────────────────────────────────────────────

  const openCancel = (pembelian: PembelianHutang, cicilan: CicilanItem) => {
    setCancelTarget({ pembelian, cicilan });
    setCancelReason('');
  };

  const handleCancel = async () => {
    if (!cancelTarget || !cancelTarget.cicilan.id) return;
    if (!cancelReason.trim()) { showError('Alasan pembatalan wajib diisi'); return; }

    setIsCancelling(true);
    try {
      const res: any = await pembelianApi.batalCicilan(
        cancelTarget.pembelian.id,
        cancelTarget.cicilan.id,
        { alasan: cancelReason.trim() },
      );
      showSuccess('Angsuran berhasil dibatalkan');
      // Refresh detail modal bila sedang terbuka pada pembelian yang sama.
      const updated: PembelianHutang | undefined = res?.data;
      if (updated && detail && detail.id === updated.id) setDetail(updated);
      setCancelTarget(null);
      await loadHutang(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal membatalkan angsuran');
    } finally {
      setIsCancelling(false);
    }
  };

  // ─── Batal pembelian (void) ────────────────────────────────────────────────

  const openVoid = (pembelian: PembelianHutang) => {
    setVoidTarget(pembelian);
    setVoidReason('');
  };

  const handleVoid = async () => {
    if (!voidTarget) return;
    if (!voidReason.trim()) { showError('Alasan pembatalan wajib diisi'); return; }

    setIsVoiding(true);
    try {
      await pembelianApi.batalPembelian(voidTarget.id, { alasan: voidReason.trim() });
      showSuccess('Pembelian berhasil dibatalkan');
      // Pembelian batal keluar dari daftar hutang (list difilter status cicil).
      if (detail && detail.id === voidTarget.id) setDetail(null);
      setVoidTarget(null);
      await loadHutang(pagination.currentPage);
    } catch (err: any) {
      showError(err.message || 'Gagal membatalkan pembelian');
    } finally {
      setIsVoiding(false);
    }
  };

  // ─── Format ────────────────────────────────────────────────────────────────

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  const formatDate = (s?: string) =>
    s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Hutang Supplier</h1>
              <p className="text-gray-600">Daftar pembelian cicilan yang belum lunas & jadwal angsurannya</p>
            </div>
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari kode / supplier..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={(start, end) => { setStartDate(start); setEndDate(end); }}
                className="w-full"
              />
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
              <>
                {/* Desktop view */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header">Kode</th>
                        <th className="table-header">Supplier</th>
                        <th className="table-header text-right">Total</th>
                        <th className="table-header text-right">Dibayar</th>
                        <th className="table-header text-right">Sisa Hutang</th>
                        <th className="table-header">Jatuh Tempo</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {list.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="table-cell text-center py-8 text-gray-500">
                            Tidak ada hutang supplier yang belum lunas
                          </td>
                        </tr>
                      ) : (
                        list.map((item) => {
                          const state = jatuhTempoState(item.jatuhTempo);
                          const badge = jatuhTempoBadge[state];
                          return (
                            <tr key={item.id} className="hover:bg-gray-50">
                              <td className="table-cell font-mono text-xs text-gray-700">{item.kodePembelian}</td>
                              <td className="table-cell">
                                <div className="text-sm font-medium text-gray-900">{item.supplierNama}</div>
                                <div className="text-xs text-gray-500">{formatDate(item.tanggalPembelian)}</div>
                              </td>
                              <td className="table-cell text-right text-sm">{formatCurrency(item.finalTotal)}</td>
                              <td className="table-cell text-right text-sm text-gray-600">{formatCurrency(item.totalDibayar ?? 0)}</td>
                              <td className="table-cell text-right text-sm font-bold text-red-600">{formatCurrency(item.sisaHutang ?? item.finalTotal)}</td>
                              <td className="table-cell">
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs text-gray-700">{formatDate(item.jatuhTempo)}</span>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold w-fit ${badge.cls}`}>
                                    {badge.label}
                                  </span>
                                </div>
                              </td>
                              <td className="table-cell">
                                <div className="flex space-x-2">
                                  <button
                                    onClick={() => setDetail(item)}
                                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                    title="Detail"
                                  >
                                    <EyeIcon className="h-4 w-4" />
                                  </button>
                                  {canBayar && (
                                    <button
                                      onClick={() => openBayar(item)}
                                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                                      title="Tambah Angsuran"
                                    >
                                      <PlusIcon className="h-3.5 w-3.5" /> Bayar
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile view */}
                <div className="lg:hidden space-y-4">
                  {list.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                      Tidak ada hutang supplier yang belum lunas
                    </div>
                  ) : (
                    list.map((item) => {
                      const badge = jatuhTempoBadge[jatuhTempoState(item.jatuhTempo)];
                      return (
                        <div key={item.id} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h4 className="text-sm font-medium text-gray-900">{item.supplierNama}</h4>
                              <p className="text-xs text-gray-500 font-mono">{item.kodePembelian}</p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between"><span className="text-gray-500">Total</span><span className="font-medium">{formatCurrency(item.finalTotal)}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">Dibayar</span><span className="font-medium text-gray-700">{formatCurrency(item.totalDibayar ?? 0)}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">Sisa Hutang</span><span className="font-bold text-red-600">{formatCurrency(item.sisaHutang ?? item.finalTotal)}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">Jatuh Tempo</span><span className="font-medium">{formatDate(item.jatuhTempo)}</span></div>
                          </div>
                          <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                            <button onClick={() => setDetail(item)} className="flex-1 py-2 text-xs font-semibold text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg">Detail</button>
                            {canBayar && (
                              <button onClick={() => openBayar(item)} className="flex-1 py-2 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg">Bayar</button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Halaman {pagination.currentPage} dari {pagination.totalPages} ({pagination.totalItems} item)
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadHutang(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >← Prev</button>
                      <button
                        onClick={() => loadHutang(pagination.currentPage + 1)}
                        disabled={!pagination.hasNext}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >Next →</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ── Modal Detail Angsuran ── */}
        {detail && (
          <div className="modal-overlay" onClick={() => setDetail(null)}>
            <div className="modal-content max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Detail Hutang</h2>
                  <p className="text-xs text-gray-500 font-mono">{detail.kodePembelian}</p>
                </div>
                <button onClick={() => setDetail(null)} className="p-2 text-gray-400 hover:text-gray-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Supplier</p>
                  <p className="font-semibold text-gray-800">{detail.supplierNama}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Jatuh Tempo</p>
                  <p className="font-semibold text-gray-800">{formatDate(detail.jatuhTempo)}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Total</p>
                  <p className="font-semibold text-gray-800">{formatCurrency(detail.finalTotal)}</p>
                </div>
                <div className="bg-red-50 rounded-lg p-3">
                  <p className="text-[10px] text-red-500 uppercase font-bold">Sisa Hutang</p>
                  <p className="font-bold text-red-600">{formatCurrency(detail.sisaHutang ?? detail.finalTotal)}</p>
                </div>
              </div>

              <p className="text-[10px] font-bold text-amber-700 uppercase tracking-widest mb-2">Riwayat Angsuran</p>
              {(detail.cicilan?.length ?? 0) === 0 ? (
                <p className="text-xs text-gray-500 italic py-2">Belum ada angsuran.</p>
              ) : (
                <div className="space-y-2">
                  {detail.cicilan!.map((c, idx) => {
                    const isCancelled = c.status === 'CANCELLED';
                    return (
                      <div
                        key={c.id ?? idx}
                        className={`flex justify-between items-start text-xs border rounded-lg px-3 py-2 ${isCancelled ? 'bg-red-50 border-red-100' : 'bg-white border-amber-100'}`}
                      >
                        <div className="min-w-0">
                          <div className={isCancelled ? 'line-through text-slate-400' : ''}>
                            <span className={`font-black mr-2 ${isCancelled ? 'text-slate-400' : 'text-amber-700'}`}>#{c.cicilanKe ?? idx + 1}</span>
                            <span className="font-bold text-slate-700">{formatDate(c.tanggalCicil)}</span>
                            {c.metodePembayaran && <span className="text-indigo-500 ml-2 font-bold uppercase text-[10px]">{c.metodePembayaran}</span>}
                            {c.keterangan && <span className="text-slate-400 ml-2 italic">{c.keterangan}</span>}
                          </div>
                          {isCancelled && (
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 text-[9px] font-bold uppercase">Dibatalkan</span>
                              {c.cancelReason && <span className="text-red-500 italic">{c.cancelReason}</span>}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                          <span className={`font-black ${isCancelled ? 'text-slate-400 line-through' : 'text-green-600'}`}>{formatCurrency(c.nominal)}</span>
                          {!isCancelled && canCancel && c.id && (
                            <button
                              onClick={() => openCancel(detail, c)}
                              className="text-[10px] font-semibold text-red-600 hover:text-red-700 hover:underline"
                            >
                              Batalkan
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6">
                {canVoid && (
                  <button
                    onClick={() => { const t = detail; setDetail(null); openVoid(t); }}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-semibold mr-auto"
                  >
                    Batal Pembelian
                  </button>
                )}
                {canBayar && (
                  <button
                    onClick={() => { const t = detail; setDetail(null); openBayar(t); }}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-semibold"
                  >
                    Tambah Angsuran
                  </button>
                )}
                <button onClick={() => setDetail(null)} className="btn-secondary">Tutup</button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Tambah Angsuran ── */}
        {bayarTarget && (
          <div className="modal-overlay" onClick={() => setBayarTarget(null)}>
            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Tambah Angsuran</h2>
                  <p className="text-xs text-gray-500">{bayarTarget.supplierNama} · {bayarTarget.kodePembelian}</p>
                </div>
                <button onClick={() => setBayarTarget(null)} className="p-2 text-gray-400 hover:text-gray-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="bg-red-50 rounded-lg p-3 mb-4 flex justify-between items-center">
                <span className="text-xs font-bold text-red-500 uppercase">Sisa Hutang</span>
                <span className="font-bold text-red-600">{formatCurrency(bayarTarget.sisaHutang ?? bayarTarget.finalTotal)}</span>
              </div>

              <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 mb-4 text-xs text-amber-800">
                Pembayaran angsuran akan dicatat sebagai mutasi kas <span className="font-bold">KELUAR</span> di menu Kas &amp; Bank.
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Angsuran <span className="text-red-500">*</span></label>
                  <input
                    type="date"
                    className="input-field"
                    value={angsuranForm.tanggalCicil}
                    onChange={e => setAngsuranForm(prev => ({ ...prev, tanggalCicil: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nominal <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="input-field text-right tabular-nums font-bold"
                    placeholder="Nominal (fleksibel)"
                    value={angsuranForm.nominal ? formatNumber(angsuranForm.nominal) : ''}
                    onChange={e => {
                      const digits = e.target.value.replace(/\D/g, '');
                      setAngsuranForm(prev => ({ ...prev, nominal: digits ? parseInt(digits, 10) : 0 }));
                    }}
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Nominal bebas — tidak harus sama dengan sisa hutang.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Metode Pembayaran <span className="text-red-500">*</span></label>
                  <AppSelect
                    value={angsuranForm.metodePembayaran}
                    onChange={(v) => setAngsuranForm(prev => ({ ...prev, metodePembayaran: v, akunKasId: v === 'TUNAI' ? null : prev.akunKasId }))}
                    options={METODE_PEMBAYARAN_OPTIONS}
                    aria-label="Metode pembayaran"
                  />
                </div>
                {(angsuranForm.metodePembayaran === 'TRANSFER' || angsuranForm.metodePembayaran === 'QRIS') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Rekening Sumber <span className="text-red-500">*</span></label>
                    <AppSelect
                      value={angsuranForm.akunKasId != null ? String(angsuranForm.akunKasId) : ''}
                      onChange={(v) => setAngsuranForm(prev => ({ ...prev, akunKasId: v ? Number(v) : null }))}
                      options={rekeningOptions}
                      aria-label="Rekening sumber"
                    />
                    {akunBankList.length === 0 && (
                      <p className="text-[11px] text-red-500 mt-1 font-semibold">Belum ada rekening (akun BANK) aktif. Tambahkan di menu Kas &amp; Bank.</p>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Keterangan</label>
                  <textarea
                    rows={2}
                    className="input-field resize-none"
                    placeholder="Opsional"
                    value={angsuranForm.keterangan}
                    onChange={e => setAngsuranForm(prev => ({ ...prev, keterangan: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setBayarTarget(null)} className="btn-secondary" disabled={isSubmitting}>Batal</button>
                <button
                  onClick={handleBayar}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm font-semibold"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Angsuran'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Batalkan Angsuran ── */}
        {cancelTarget && (
          <div className="modal-overlay" onClick={() => !isCancelling && setCancelTarget(null)}>
            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Batalkan Angsuran</h2>
                  <p className="text-xs text-gray-500">
                    #{cancelTarget.cicilan.cicilanKe ?? '-'} · {formatDate(cancelTarget.cicilan.tanggalCicil)} · {formatCurrency(cancelTarget.cicilan.nominal)}
                  </p>
                </div>
                <button onClick={() => setCancelTarget(null)} className="p-2 text-gray-400 hover:text-gray-600" disabled={isCancelling}>
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="bg-red-50 border border-red-100 rounded-lg p-3 mb-4 text-xs text-red-700">
                Angsuran akan ditandai <span className="font-bold">DIBATALKAN</span> dan tidak lagi dihitung ke total dibayar.
                Riwayatnya tetap tersimpan. Bila hutang menjadi belum lunas, status pembelian kembali ke <span className="font-bold">cicil</span>.
                Mutasi kas angsuran ini akan <span className="font-bold">dibalik</span> (reversal) dan saldo rekening dikembalikan.
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Alasan Pembatalan <span className="text-red-500">*</span></label>
                <textarea
                  rows={3}
                  className="input-field resize-none"
                  placeholder="Mis. transfer batal / salah input nominal"
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setCancelTarget(null)} className="btn-secondary" disabled={isCancelling}>Batal</button>
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm font-semibold"
                  disabled={isCancelling}
                >
                  {isCancelling ? 'Memproses...' : 'Batalkan Angsuran'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Batal Pembelian (void) ── */}
        {voidTarget && (
          <div className="modal-overlay" onClick={() => !isVoiding && setVoidTarget(null)}>
            <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Batal Pembelian</h2>
                  <p className="text-xs text-gray-500 font-mono">{voidTarget.kodePembelian} · {voidTarget.supplierNama}</p>
                </div>
                <button onClick={() => setVoidTarget(null)} className="p-2 text-gray-400 hover:text-gray-600" disabled={isVoiding}>
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="bg-red-50 border border-red-100 rounded-lg p-3 mb-4 text-xs text-red-700 space-y-1">
                <p>Pembelian akan ditandai <span className="font-bold">BATAL</span>: stok yang sempat masuk <span className="font-bold">dibalik</span>, seluruh angsuran dibatalkan, dan hutang dinolkan.</p>
                <p className="italic">Bila barang sudah terjual/diretur sehingga stok tak cukup dibalik, pembatalan akan ditolak — gunakan menu Retur.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Alasan Pembatalan <span className="text-red-500">*</span></label>
                <textarea
                  rows={3}
                  className="input-field resize-none"
                  placeholder="Mis. salah input supplier / batal beli"
                  value={voidReason}
                  onChange={e => setVoidReason(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setVoidTarget(null)} className="btn-secondary" disabled={isVoiding}>Kembali</button>
                <button
                  onClick={handleVoid}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm font-semibold"
                  disabled={isVoiding}
                >
                  {isVoiding ? 'Memproses...' : 'Batalkan Pembelian'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
