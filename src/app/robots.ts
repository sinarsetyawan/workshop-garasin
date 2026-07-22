import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Halaman di balik login / area privat tidak perlu di-index.
      disallow: [
        '/api/',
        '/login',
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
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
