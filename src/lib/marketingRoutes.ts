/**
 * Daftar halaman marketing yang boleh diakses publik (tanpa login).
 *
 * Satu-satunya sumber kebenaran untuk tiga hal sekaligus:
 *   1. Penjaga 401 di `lib/api.ts` — menentukan siapa yang TIDAK dilempar ke /login.
 *   2. `app/sitemap.ts` — daftar URL yang dikirim ke Google.
 *   3. Menu "Solusi" di nav dan kolom Produk di footer.
 *
 * Menambah halaman marketing baru cukup dengan menambah satu baris di sini —
 * jangan menaruh daftar path publik di tempat lain lagi.
 */

export type MarketingRoute = {
  path: string;
  /** Label pendek untuk menu navigasi & footer. */
  judul: string;
  /** Satu baris penjelas, dipakai di dropdown menu. */
  ringkas: string;
  priority: number;
};

export const MARKETING_ROUTES: MarketingRoute[] = [
  {
    path: '/aplikasi-bengkel-mobil',
    judul: 'Bengkel Mobil',
    ringkas: 'Estimasi biaya, riwayat kendaraan, pekerjaan berhari-hari',
    priority: 0.9,
  },
  {
    path: '/aplikasi-bengkel-motor',
    judul: 'Bengkel Motor',
    ringkas: 'Antrian padat, servis cepat, sparepart laris',
    priority: 0.9,
  },
  {
    path: '/antrian-online-bengkel',
    judul: 'Antrian Online',
    ringkas: 'Booking, check-in QR, layar antrian di ruang tunggu',
    priority: 0.9,
  },
  {
    path: '/aplikasi-kasir-bengkel',
    judul: 'Kasir Bengkel',
    ringkas: 'Nota jasa + sparepart, promo, pajak, tutup kasir',
    priority: 0.8,
  },
  {
    path: '/laporan-keuangan-bengkel',
    judul: 'Laporan & Arus Kas',
    ringkas: 'Kas dan bank tercatat sendiri dari tiap transaksi',
    priority: 0.8,
  },
  {
    path: '/aplikasi-bengkel-multi-cabang',
    judul: 'Multi Cabang',
    ringkas: 'Data terpisah per cabang, laporan tetap menyatu',
    priority: 0.8,
  },
];

/** Prefix halaman auth yang juga boleh diakses tanpa sesi login. */
const PUBLIC_PREFIXES = ['/login', '/reset-password', '/verify-email', '/blog', '/sorry'];

/**
 * Apakah path ini boleh dibaca pengunjung anonim?
 *
 * Landing page '/' dicocokkan PERSIS — memakai `startsWith('/')` akan membuat
 * seluruh aplikasi dianggap publik.
 */
export function isPublicPath(path: string): boolean {
  if (path === '/') return true;
  if (MARKETING_ROUTES.some((r) => r.path === path)) return true;
  return PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
