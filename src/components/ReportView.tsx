'use client';

import { ReactNode } from 'react';
import {
  ChartBarIcon,
  CurrencyDollarIcon,
  PrinterIcon,
  CubeIcon,
  UserGroupIcon,
  DocumentTextIcon,
  CalendarIcon,
} from '@/components/Icons';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ReportData {
  perusahaanId?: number | null;
  cabangId?: number | null;
  pendapatanServis: number | string;
  pendapatanPenjualan: number | string;
  pendapatanTotal: number | string;
  hppBarangServis: number | string;
  hppBarangPenjualan: number | string;
  hppTotal: number | string;
  revenueBarangServis: number | string;
  revenueBarangPenjualan: number | string;
  totalLabaBarang: number | string;
  totalLabaJasa: number | string;
  labaKotor: number | string;
  jumlahTransaksiServis: number;
  jumlahTransaksiPenjualan: number;
  jumlahPelangganUnik: number;
  totalDiskon: number | string;
  totalPajak: number | string;
  totalFeePlatform: number | string;
  totalRefund: number | string;
  totalRetur: number | string;
  totalPembelian: number | string;
  pendapatanBersih: number | string;
  arusKasBersih: number | string;
  rataRataNilaiTransaksi: number | string;
  jumlahPelangganBaru: number;
  jumlahTransaksiPembelian: number;
  totalSisaHutang?: number | string;
  totalHutangJatuhTempo?: number | string;
  jumlahPembelianHutang?: number;
  updatedAt?: string | null;
}

export interface TopItem {
  id: number | null;
  nama: string;
  qty: number;
  nilai: number | string;
}

interface ReportViewProps {
  title: string;
  subtitle: string;
  periodControl: ReactNode;
  cabangControl: ReactNode;
  data: ReportData | null;
  loading: boolean;
  error: string | null;
  topBarang?: TopItem[];
  topLayanan?: TopItem[];
  topLimit?: number;
  onTopLimitChange?: (n: number) => void;
  topLoading?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const n = (v: number | string | null | undefined): number => {
  if (v === null || v === undefined || v === '') return 0;
  const num = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(num) ? num : 0;
};

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v);

const formatNumber = (v: number) => new Intl.NumberFormat('id-ID').format(v);

const formatPercent = (v: number) => `${v.toFixed(1)}%`;

// ─── Sub-components ──────────────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  gradient: string;
}

function KpiCard({ label, value, sub, icon, gradient }: KpiCardProps) {
  return (
    <div className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-lg print:break-inside-avoid ${gradient}`}>
      <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-white/10" />
      <div className="absolute -bottom-6 -right-6 h-20 w-20 rounded-full bg-white/5" />
      <div className="relative">
        <div className="flex items-start justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-white/85">{label}</span>
          <div className="rounded-lg bg-white/15 p-2 backdrop-blur-sm">{icon}</div>
        </div>
        <p className="mt-4 text-2xl font-bold leading-tight sm:text-3xl">{value}</p>
        {sub && <p className="mt-1.5 text-xs text-white/80">{sub}</p>}
      </div>
    </div>
  );
}

interface MiniMetricProps {
  label: string;
  value: string;
  helper?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  icon?: ReactNode;
}

function MiniMetric({ label, value, helper, tone = 'default', icon }: MiniMetricProps) {
  const toneText =
    tone === 'success'
      ? 'text-emerald-600'
      : tone === 'warning'
      ? 'text-amber-600'
      : tone === 'danger'
      ? 'text-rose-600'
      : 'text-slate-900';
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-4 transition hover:border-slate-200 hover:shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <p className={`mt-2 text-xl font-semibold ${toneText}`}>{value}</p>
      {helper && <p className="mt-0.5 text-xs text-slate-400">{helper}</p>}
    </div>
  );
}

interface SectionProps {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  children: ReactNode;
  accent?: string;
}

function Section({ title, subtitle, icon, children, accent = 'bg-indigo-50 text-indigo-600' }: SectionProps) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm print:break-inside-avoid">
      <div className="mb-5 flex items-start gap-3">
        <div className={`rounded-lg p-2 ${accent}`}>{icon}</div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

interface DeductionRowProps {
  label: string;
  value: number;
  icon: ReactNode;
  tone?: 'neutral' | 'negative';
}

function DeductionRow({ label, value, icon, tone = 'neutral' }: DeductionRowProps) {
  const sign = tone === 'negative' ? '-' : '';
  return (
    <div className="flex items-center justify-between border-b border-slate-100 py-3 last:border-b-0">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-slate-50 p-2 text-slate-500">{icon}</div>
        <span className="text-sm font-medium text-slate-700">{label}</span>
      </div>
      <span className={`text-sm font-semibold tabular-nums ${tone === 'negative' ? 'text-rose-600' : 'text-slate-900'}`}>
        {sign}
        {formatCurrency(value)}
      </span>
    </div>
  );
}

interface TopTableProps {
  items: TopItem[];
  qtyLabel: string;
  loading?: boolean;
  emptyText: string;
}

function TopTable({ items, qtyLabel, loading, emptyText }: TopTableProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
        ))}
      </div>
    );
  }
  if (!items || items.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-xs text-slate-400">{emptyText}</p>;
  }
  return (
    <div className="overflow-hidden rounded-xl border border-slate-100">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2 text-left font-medium">#</th>
            <th className="px-3 py-2 text-left font-medium">Nama</th>
            <th className="px-3 py-2 text-right font-medium">{qtyLabel}</th>
            <th className="px-3 py-2 text-right font-medium">Nilai</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((it, idx) => (
            <tr key={`${it.id ?? 'x'}-${idx}`} className="hover:bg-slate-50/60">
              <td className="px-3 py-2 text-slate-400 tabular-nums">{idx + 1}</td>
              <td className="px-3 py-2 font-medium text-slate-700">{it.nama}</td>
              <td className="px-3 py-2 text-right font-semibold text-slate-900 tabular-nums">{formatNumber(n(it.qty))}</td>
              <td className="px-3 py-2 text-right text-slate-500 tabular-nums">{formatCurrency(n(it.nilai))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopLimitSelector({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200"
    >
      {[5, 10, 20, 50].map((opt) => (
        <option key={opt} value={opt}>
          Top {opt}
        </option>
      ))}
    </select>
  );
}

// ─── Skeleton ────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
      <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}

// ─── Empty banner (data semua nol) ───────────────────────────────────────────

function EmptyBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-sm text-slate-600">
      <div className="rounded-lg bg-slate-100 p-2 text-slate-500">
        <CalendarIcon className="h-5 w-5" />
      </div>
      <div>
        <p className="font-medium text-slate-700">Belum ada data tercatat</p>
        <p className="mt-0.5 text-xs text-slate-500">{message}</p>
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function ReportView({
  title,
  subtitle,
  periodControl,
  cabangControl,
  data,
  loading,
  error,
  topBarang,
  topLayanan,
  topLimit = 10,
  onTopLimitChange,
  topLoading,
}: ReportViewProps) {
  const handlePrint = () => {
    if (typeof window !== 'undefined') window.print();
  };

  // Derived metrics
  const pendapatanServis = data ? n(data.pendapatanServis) : 0;
  const pendapatanPenjualan = data ? n(data.pendapatanPenjualan) : 0;
  const pendapatanTotal = data ? n(data.pendapatanTotal) : 0;
  const hppBarangServis = data ? n(data.hppBarangServis) : 0;
  const hppBarangPenjualan = data ? n(data.hppBarangPenjualan) : 0;
  const hppTotal = data ? n(data.hppTotal) : 0;
  const revenueBarangServis = data ? n(data.revenueBarangServis) : 0;
  const revenueBarangPenjualan = data ? n(data.revenueBarangPenjualan) : 0;
  const totalLabaBarang = data ? n(data.totalLabaBarang) : 0;
  const totalLabaJasa = data ? n(data.totalLabaJasa) : 0;
  const labaKotor = data ? n(data.labaKotor) : 0;
  const totalDiskon = data ? n(data.totalDiskon) : 0;
  const totalPajak = data ? n(data.totalPajak) : 0;
  const totalFeePlatform = data ? n(data.totalFeePlatform) : 0;
  const totalRefund = data ? n(data.totalRefund) : 0;
  const totalRetur = data ? n(data.totalRetur) : 0;
  const totalPembelian = data ? n(data.totalPembelian) : 0;
  const pendapatanBersih = data ? n(data.pendapatanBersih) : 0;
  const arusKasBersih = data ? n(data.arusKasBersih) : 0;
  const rataRataNilaiTransaksi = data ? n(data.rataRataNilaiTransaksi) : 0;
  const jumlahTransaksiServis = data?.jumlahTransaksiServis ?? 0;
  const jumlahTransaksiPenjualan = data?.jumlahTransaksiPenjualan ?? 0;
  const jumlahPelangganUnik = data?.jumlahPelangganUnik ?? 0;
  const jumlahPelangganBaru = data?.jumlahPelangganBaru ?? 0;
  const jumlahTransaksiPembelian = data?.jumlahTransaksiPembelian ?? 0;

  // Hutang supplier (snapshot saldo berjalan)
  const totalSisaHutang = data ? n(data.totalSisaHutang) : 0;
  const totalHutangJatuhTempo = data ? n(data.totalHutangJatuhTempo) : 0;
  const hutangBelumJatuhTempo = Math.max(totalSisaHutang - totalHutangJatuhTempo, 0);
  const jumlahPembelianHutang = data?.jumlahPembelianHutang ?? 0;
  const shareHutangJatuhTempo = totalSisaHutang > 0 ? (totalHutangJatuhTempo / totalSisaHutang) * 100 : 0;
  const shareHutangBelumJatuhTempo = totalSisaHutang > 0 ? (hutangBelumJatuhTempo / totalSisaHutang) * 100 : 0;

  const shareServis = pendapatanTotal > 0 ? (pendapatanServis / pendapatanTotal) * 100 : 0;
  const sharePenjualan = pendapatanTotal > 0 ? (pendapatanPenjualan / pendapatanTotal) * 100 : 0;

  const marginLabaKotor = pendapatanTotal > 0 ? (labaKotor / pendapatanTotal) * 100 : 0;
  const isEmpty =
    !loading && data !== null && pendapatanTotal === 0 && totalPembelian === 0 && jumlahTransaksiPembelian === 0;

  return (
    <div className="space-y-8 pb-12">
      {/* ── Header ── */}
      <header className="print:hidden sticky top-0 z-10 -mx-4 -mt-4 border-b border-slate-100 bg-white/80 px-4 py-4 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
            <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cabangControl}
            {periodControl}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <PrinterIcon className="h-4 w-4" />
              Cetak
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      {loading ? (
        <Skeleton />
      ) : (
        <>
          {isEmpty && <EmptyBanner message="Pilih periode lain atau pastikan transaksi sudah dicatat dengan status lunas." />}

          {/* ── KPI utama ── */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Pendapatan Total"
              value={formatCurrency(pendapatanTotal)}
              sub={`Servis ${formatCurrency(pendapatanServis)} · Penjualan ${formatCurrency(pendapatanPenjualan)}`}
              gradient="bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600"
              icon={<CurrencyDollarIcon className="h-5 w-5" />}
            />
            <KpiCard
              label="Laba Kotor"
              value={formatCurrency(labaKotor)}
              sub={`Margin ${formatPercent(marginLabaKotor)}`}
              gradient="bg-gradient-to-br from-emerald-500 via-teal-500 to-teal-600"
              icon={<ChartBarIcon className="h-5 w-5" />}
            />
            <KpiCard
              label="HPP Total"
              value={formatCurrency(hppTotal)}
              sub={`Modal barang yang terjual`}
              gradient="bg-gradient-to-br from-orange-500 via-rose-500 to-rose-600"
              icon={<CubeIcon className="h-5 w-5" />}
            />
            <KpiCard
              label="Arus Kas Bersih"
              value={formatCurrency(arusKasBersih)}
              sub={`Setelah refund, retur & pembelian`}
              gradient="bg-gradient-to-br from-sky-500 via-blue-500 to-blue-600"
              icon={<DocumentTextIcon className="h-5 w-5" />}
            />
          </div>

          {/* ── Komposisi pendapatan ── */}
          <Section
            title="Komposisi Pendapatan"
            subtitle="Perbandingan kontribusi servis vs penjualan barang"
            icon={<ChartBarIcon className="h-5 w-5" />}
            accent="bg-indigo-50 text-indigo-600"
          >
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                style={{ width: `${shareServis}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                style={{ width: `${sharePenjualan}%` }}
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
                  <div>
                    <p className="text-xs text-slate-500">Pendapatan Servis</p>
                    <p className="text-sm font-semibold text-slate-900">{formatCurrency(pendapatanServis)}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-indigo-600">{formatPercent(shareServis)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" />
                  <div>
                    <p className="text-xs text-slate-500">Pendapatan Penjualan</p>
                    <p className="text-sm font-semibold text-slate-900">{formatCurrency(pendapatanPenjualan)}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-emerald-600">{formatPercent(sharePenjualan)}</span>
              </div>
            </div>
          </Section>

          {/* ── Breakdown Laba ── */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Section
              title="Laba Barang"
              subtitle="Revenue barang dikurangi HPP"
              icon={<CubeIcon className="h-5 w-5" />}
              accent="bg-emerald-50 text-emerald-600"
            >
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Revenue Barang Servis</span>
                  <span className="font-medium text-slate-700 tabular-nums">{formatCurrency(revenueBarangServis)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Revenue Barang Penjualan</span>
                  <span className="font-medium text-slate-700 tabular-nums">{formatCurrency(revenueBarangPenjualan)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">HPP Barang Servis</span>
                  <span className="font-medium text-rose-600 tabular-nums">-{formatCurrency(hppBarangServis)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">HPP Barang Penjualan</span>
                  <span className="font-medium text-rose-600 tabular-nums">-{formatCurrency(hppBarangPenjualan)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5">
                  <span className="text-sm font-medium text-emerald-700">Total Laba Barang</span>
                  <span className="text-base font-bold text-emerald-700 tabular-nums">{formatCurrency(totalLabaBarang)}</span>
                </div>
              </div>
            </Section>

            <Section
              title="Laba Jasa"
              subtitle="Pendapatan jasa servis (tanpa HPP)"
              icon={<DocumentTextIcon className="h-5 w-5" />}
              accent="bg-violet-50 text-violet-600"
            >
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Pendapatan Jasa Servis</span>
                  <span className="font-medium text-slate-700 tabular-nums">{formatCurrency(totalLabaJasa)}</span>
                </div>
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-500">
                  Jasa servis tidak memiliki HPP, sehingga seluruh pendapatannya menjadi laba.
                </div>
                <div className="mt-2 flex items-center justify-between rounded-xl bg-violet-50 px-3 py-2.5">
                  <span className="text-sm font-medium text-violet-700">Total Laba Jasa</span>
                  <span className="text-base font-bold text-violet-700 tabular-nums">{formatCurrency(totalLabaJasa)}</span>
                </div>
              </div>
            </Section>
          </div>

          {/* ── Volume & Pelanggan ── */}
          <Section
            title="Volume & Pelanggan"
            subtitle="Aktivitas transaksi dan basis pelanggan pada periode ini"
            icon={<UserGroupIcon className="h-5 w-5" />}
            accent="bg-sky-50 text-sky-600"
          >
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MiniMetric
                label="Transaksi Servis"
                value={formatNumber(jumlahTransaksiServis)}
                helper="Jumlah order servis"
              />
              <MiniMetric
                label="Transaksi Penjualan"
                value={formatNumber(jumlahTransaksiPenjualan)}
                helper="Jumlah faktur penjualan"
              />
              <MiniMetric
                label="Pelanggan Unik"
                value={formatNumber(jumlahPelangganUnik)}
                helper="Pelanggan yang bertransaksi"
              />
              <MiniMetric
                label="Pelanggan Baru"
                value={formatNumber(jumlahPelangganBaru)}
                helper="Pendaftaran baru"
              />
              <MiniMetric
                label="Rata-rata Nilai Transaksi"
                value={formatCurrency(rataRataNilaiTransaksi)}
                helper="Pendapatan / total transaksi"
              />
            </div>
          </Section>

          {/* ── Pengurangan ── */}
          <Section
            title="Pengurangan Pendapatan"
            subtitle="Komponen yang mengurangi nilai bersih"
            icon={<ChartBarIcon className="h-5 w-5" />}
            accent="bg-rose-50 text-rose-600"
          >
            <div>
              <DeductionRow label="Total Diskon" value={totalDiskon} icon={<CurrencyDollarIcon className="h-4 w-4" />} />
              <DeductionRow label="Total Pajak" value={totalPajak} icon={<DocumentTextIcon className="h-4 w-4" />} />
              <DeductionRow label="Total Fee Platform" value={totalFeePlatform} icon={<ChartBarIcon className="h-4 w-4" />} />
              <DeductionRow
                label="Total Refund"
                value={totalRefund}
                icon={<DocumentTextIcon className="h-4 w-4" />}
                tone="negative"
              />
              <DeductionRow
                label="Total Retur"
                value={totalRetur}
                icon={<CubeIcon className="h-4 w-4" />}
                tone="negative"
              />
            </div>
          </Section>

          {/* ── Cashflow & Pembelian ── */}
          <Section
            title="Cashflow & Pembelian"
            subtitle="Posisi arus kas setelah pembelian stok"
            icon={<CurrencyDollarIcon className="h-5 w-5" />}
            accent="bg-amber-50 text-amber-600"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MiniMetric
                label="Total Pembelian"
                value={formatCurrency(totalPembelian)}
                helper={`${formatNumber(jumlahTransaksiPembelian)} transaksi pembelian`}
                tone="warning"
              />
              <MiniMetric
                label="Pendapatan Bersih"
                value={formatCurrency(pendapatanBersih)}
                helper="Setelah refund & retur"
                tone="success"
              />
              <MiniMetric
                label="Arus Kas Bersih"
                value={formatCurrency(arusKasBersih)}
                helper="Pendapatan bersih − pembelian"
                tone={arusKasBersih >= 0 ? 'success' : 'danger'}
              />
              <MiniMetric
                label="Margin Laba Kotor"
                value={formatPercent(marginLabaKotor)}
                helper="Laba kotor / pendapatan"
                tone={marginLabaKotor >= 0 ? 'success' : 'danger'}
              />
            </div>
          </Section>

          {/* ── Hutang Supplier ── */}
          <Section
            title="Hutang Supplier"
            subtitle="Posisi utang ke supplier yang belum lunas (saldo terkini)"
            icon={<CurrencyDollarIcon className="h-5 w-5" />}
            accent="bg-rose-50 text-rose-600"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MiniMetric
                label="Total Sisa Hutang"
                value={formatCurrency(totalSisaHutang)}
                helper="Belum dibayar ke supplier"
                tone={totalSisaHutang > 0 ? 'danger' : 'default'}
              />
              <MiniMetric
                label="Jatuh Tempo / Terlambat"
                value={formatCurrency(totalHutangJatuhTempo)}
                helper="Sudah melewati tanggal tempo"
                tone={totalHutangJatuhTempo > 0 ? 'warning' : 'default'}
              />
              <MiniMetric
                label="Pembelian Belum Lunas"
                value={formatNumber(jumlahPembelianHutang)}
                helper="Jumlah nota cicilan aktif"
              />
            </div>

            {totalSisaHutang > 0 && (
              <div className="mt-5">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-red-500 transition-all"
                    style={{ width: `${shareHutangJatuhTempo}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-slate-300 to-slate-400 transition-all"
                    style={{ width: `${shareHutangBelumJatuhTempo}%` }}
                  />
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-gradient-to-r from-rose-500 to-red-500" />
                      <div>
                        <p className="text-xs text-slate-500">Terlambat / Jatuh Tempo</p>
                        <p className="text-sm font-semibold text-slate-900">{formatCurrency(totalHutangJatuhTempo)}</p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-rose-600">{formatPercent(shareHutangJatuhTempo)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-gradient-to-r from-slate-300 to-slate-400" />
                      <div>
                        <p className="text-xs text-slate-500">Belum Jatuh Tempo</p>
                        <p className="text-sm font-semibold text-slate-900">{formatCurrency(hutangBelumJatuhTempo)}</p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-slate-500">{formatPercent(shareHutangBelumJatuhTempo)}</span>
                  </div>
                </div>
              </div>
            )}
          </Section>

          {/* ── Top Barang & Top Layanan ── */}
          {onTopLimitChange && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Section
                title="Top Barang Terjual"
                subtitle="Servis + penjualan, urut kuantitas terbanyak"
                icon={<CubeIcon className="h-5 w-5" />}
                accent="bg-emerald-50 text-emerald-600"
              >
                <div className="mb-3 flex justify-end">
                  <TopLimitSelector value={topLimit} onChange={onTopLimitChange} />
                </div>
                <TopTable
                  items={topBarang ?? []}
                  qtyLabel="Qty"
                  loading={topLoading}
                  emptyText="Belum ada barang terjual pada periode ini."
                />
              </Section>

              <Section
                title="Top Layanan Tersering"
                subtitle="Layanan yang paling sering dikerjakan"
                icon={<DocumentTextIcon className="h-5 w-5" />}
                accent="bg-violet-50 text-violet-600"
              >
                <div className="mb-3 flex justify-end">
                  <TopLimitSelector value={topLimit} onChange={onTopLimitChange} />
                </div>
                <TopTable
                  items={topLayanan ?? []}
                  qtyLabel="Frekuensi"
                  loading={topLoading}
                  emptyText="Belum ada layanan dikerjakan pada periode ini."
                />
              </Section>
            </div>
          )}

          {data?.updatedAt && (
            <p className="text-center text-xs text-slate-400 print:hidden">
              Terakhir diperbarui: {new Date(data.updatedAt).toLocaleString('id-ID')}
            </p>
          )}
        </>
      )}
    </div>
  );
}
