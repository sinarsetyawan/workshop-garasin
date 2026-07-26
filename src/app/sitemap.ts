import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { MARKETING_ROUTES, LEGAL_ROUTES } from '@/lib/marketingRoutes';
import { getAllPosts } from '@/lib/blog';

/**
 * Sitemap dibangun dari registry route marketing dan daftar artikel blog,
 * jadi halaman baru otomatis terdaftar tanpa perlu diingat-ingat.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const posts = getAllPosts();

  return [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    ...MARKETING_ROUTES.map((r) => ({
      url: `${SITE_URL}${r.path}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: r.priority,
    })),
    ...LEGAL_ROUTES.map((r) => ({
      url: `${SITE_URL}${r.path}`,
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: r.priority,
    })),
    {
      url: `${SITE_URL}/blog`,
      lastModified: posts[0] ? new Date(posts[0].diperbarui) : now,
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
