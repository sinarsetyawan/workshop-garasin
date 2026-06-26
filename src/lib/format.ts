// Util format bersama — konsolidasi dari implementasi per halaman
// (pelanggan, transaksi, booking, barang). Output harus identik dengan versi lama.

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount || 0);

// Rupiah ringkas untuk sumbu Y chart, mis. "Rp 1,2 jt", "Rp 850 rb"
export const formatCurrencyCompact = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `Rp ${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (abs >= 1_000_000) return `Rp ${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (abs >= 1_000) return `Rp ${(v / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return `Rp ${(v || 0).toLocaleString('id-ID')}`;
};

export const formatNumber = (v: number) => new Intl.NumberFormat('id-ID').format(v || 0);

export const formatDate = (s: string | null | undefined) =>
  s
    ? new Date(s).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '-';

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

export const formatDurasi = (minutes?: number | null) => {
  const m = minutes ?? 0;
  if (m <= 0) return '-';
  const jam = Math.floor(m / 60);
  const menit = m % 60;
  if (jam === 0) return `${menit} menit`;
  if (menit === 0) return `${jam} jam`;
  return `${jam} jam ${menit} menit`;
};

export function toDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
