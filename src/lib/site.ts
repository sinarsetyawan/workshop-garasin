/**
 * Konfigurasi identitas situs untuk SEO (metadata, sitemap, robots, JSON-LD).
 * Ganti NEXT_PUBLIC_SITE_URL di environment produksi ke domain asli Garasin.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://garasin.com'
).replace(/\/$/, '');

export const SITE_NAME = 'Garasin';

export const SITE_TAGLINE = 'Garasi Indonesia';

export const SITE_DESCRIPTION =
  'Garasin adalah aplikasi manajemen bengkel untuk mengelola antrian servis, transaksi, penjualan sparepart, pelanggan, dan laporan keuangan bengkel dalam satu sistem.';
