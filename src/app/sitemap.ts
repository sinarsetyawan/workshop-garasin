import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { MARKETING_ROUTES, LEGAL_ROUTES, BERANDA_DIPERBARUI } from '@/lib/marketingRoutes';
import { getAllPosts } from '@/lib/blog';

/**
 * Sitemap dibangun dari registry route marketing dan daftar artikel blog,
 * jadi halaman baru otomatis terdaftar tanpa perlu diingat-ingat.
 *
 * Catatan penting soal <lastmod>: nilainya SELALU berasal dari tanggal yang
 * ditulis tangan (`diperbarui` di registry route, front matter di artikel),
 * tidak pernah dari `new Date()`. Lastmod yang berubah tiap deploy padahal
 * isinya sama membuat Google berhenti mempercayai lastmod di seluruh sitemap.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();

  return [
    {
      url: SITE_URL,
      lastModified: new Date(BERANDA_DIPERBARUI),
      changeFrequency: 'weekly',
      priority: 1,
    },
    ...MARKETING_ROUTES.map((r) => ({
      url: `${SITE_URL}${r.path}`,
      lastModified: new Date(r.diperbarui),
      changeFrequency: 'monthly' as const,
      priority: r.priority,
    })),
    ...LEGAL_ROUTES.map((r) => ({
      url: `${SITE_URL}${r.path}`,
      lastModified: new Date(r.diperbarui),
      changeFrequency: 'yearly' as const,
      priority: r.priority,
    })),
    {
      url: `${SITE_URL}/blog`,
      lastModified: new Date(posts[0]?.diperbarui ?? BERANDA_DIPERBARUI),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    },
    ...posts.map((p) => ({
      url: `${SITE_URL}/blog/${p.slug}`,
      lastModified: new Date(p.diperbarui),
      changeFrequency: 'yearly' as const,
      priority: 0.6,
    })),
  ];
}
