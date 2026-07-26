import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { MARKETING_ROUTES, LEGAL_ROUTES } from '@/lib/marketingRoutes';

/**
 * Aturan robots.txt dicocokkan sebagai AWALAN, bukan path utuh.
 *
 * Karena itu tiap aturan ditulis dua bentuk:
 *   '/antrian$'  → memblokir persis halaman aplikasi /antrian
 *   '/antrian/'  → memblokir seluruh sub-halamannya
 *
 * Kalau ditulis '/antrian' saja, halaman marketing /antrian-online-bengkel
 * ikut terblokir dan tidak akan pernah muncul di hasil pencarian.
 */
const AREA_PRIVAT = [
  '/dashboard',
  '/onboarding',
  '/pilih-perusahaan',
  '/perusahaan',
  '/user',
  '/user-perusahaan',
  '/master',
  '/pelanggan',
  '/booking',
  '/antrian',
  '/role',
  '/login',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      // Halaman marketing ditulis eksplisit sebagai pengaman berlapis: aturan
      // Allow yang lebih panjang menang atas Disallow yang lebih pendek.
      allow: [
        '/',
        ...MARKETING_ROUTES.map((r) => r.path),
        ...LEGAL_ROUTES.map((r) => r.path),
        '/blog',
      ],
      disallow: ['/api/', ...AREA_PRIVAT.flatMap((p) => [`${p}$`, `${p}/`])],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
