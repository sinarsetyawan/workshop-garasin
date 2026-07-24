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

/**
 * Kontak & tautan yang dipakai landing page. Semua bisa ditimpa lewat
 * environment saat deploy tanpa mengubah kode.
 */

/** Nomor WhatsApp sales, format internasional tanpa tanda plus. */
export const WA_SALES = process.env.NEXT_PUBLIC_WA_SALES || '6283842112621';

/** Link wa.me lengkap dengan pesan pembuka yang sudah terisi. */
export const WA_LINK = `https://wa.me/${WA_SALES}?text=${encodeURIComponent(
  `Halo ${SITE_NAME}, saya ingin tahu lebih lanjut tentang aplikasi bengkelnya.`,
)}`;

export const EMAIL_SALES = process.env.NEXT_PUBLIC_EMAIL_SALES || 'halo@garasin.com';

export const APP_PLAYSTORE_URL = process.env.NEXT_PUBLIC_APP_PLAYSTORE_URL || '#';

export const APP_APPSTORE_URL = process.env.NEXT_PUBLIC_APP_APPSTORE_URL || '#';
