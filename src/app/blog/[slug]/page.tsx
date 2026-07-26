import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftIcon, CalendarDaysIcon, ClockIcon } from '@heroicons/react/24/outline';

import MarketingShell from '@/components/landing/MarketingShell';
import { getAllPosts, getPostBySlug, getRelatedPosts, formatTanggal } from '@/lib/blog';
import { SITE_URL } from '@/lib/site';
import { jsonLdGraph } from '@/lib/seo';

type Params = { params: Promise<{ slug: string }> };

/** Semua artikel dirender statis saat build — tidak ada parsing markdown saat diakses. */
export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: 'Artikel tidak ditemukan' };

  const url = `/blog/${post.slug}`;
  return {
    // Polos tanpa merek — `title.template` di app/layout.tsx yang menempelkan
    // '| Garasin'. Menambahkannya di sini membuat merek tertulis dua kali.
    title: post.judul,
    description: post.deskripsi,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title: post.judul,
      description: post.deskripsi,
      url,
      publishedTime: post.tanggal,
      modifiedTime: post.diperbarui,
      authors: [post.penulis],
      tags: post.tags,
    },
  };
}

export default async function ArtikelBlog({ params }: Params) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const terkait = getRelatedPosts(slug);
  const url = `${SITE_URL}/blog/${post.slug}`;

  const jsonLd = jsonLdGraph(
    {
      '@type': 'BlogPosting',
      '@id': `${url}#artikel`,
      headline: post.judul,
      description: post.deskripsi,
      datePublished: post.tanggal,
      dateModified: post.diperbarui,
      author: { '@type': 'Organization', name: post.penulis, url: SITE_URL },
      publisher: { '@id': `${SITE_URL}/#organization` },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      inLanguage: 'id-ID',
      keywords: post.tags.join(', '),
      wordCount: post.menitBaca * 200,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Beranda', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
        { '@type': 'ListItem', position: 3, name: post.judul, item: url },
      ],
    },
  );

  return (
    <MarketingShell
      navSolid
      ctaJudul="Praktikkan di bengkel Anda"
      ctaDeskripsi="Garasin mengurus antrian, kasir, stok, dan arus kas bengkel Anda. Tanpa biaya bulanan, bisa dicoba hari ini."
      ctaTombol="Coba Gratis"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="mx-auto max-w-3xl px-5 pb-16 pt-28 sm:px-6 sm:pt-32 lg:pt-36">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[#293aa1]"
        >
          <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
          Semua artikel
        </Link>

        <header className="mt-6 border-b border-gray-200 pb-8">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-gray-900 text-balance sm:text-4xl">
            {post.judul}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-gray-600">{post.deskripsi}</p>

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
              <time dateTime={post.tanggal}>{formatTanggal(post.tanggal)}</time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon className="h-4 w-4" aria-hidden="true" />
              {post.menitBaca} menit baca
            </span>
            <span>·</span>
            <span>{post.penulis}</span>
          </div>
        </header>

        {/* Isi artikel hasil konversi Markdown; gayanya diatur .prose-artikel di globals.css */}
        <div
          className="prose-artikel mt-10"
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
      </article>

      {terkait.length > 0 && (
        <section className="border-t border-gray-100 bg-slate-50 py-16">
          <div className="mx-auto max-w-3xl px-5 sm:px-6">
            <h2 className="text-xl font-bold text-gray-900">Baca juga</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {terkait.map((t) => (
                <Link
                  key={t.slug}
                  href={`/blog/${t.slug}`}
                  className="rounded-xl border border-gray-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#293aa1]/30 hover:shadow-md"
                >
                  <h3 className="font-semibold leading-snug text-gray-900">{t.judul}</h3>
                  <p className="mt-2 text-sm text-gray-600">{t.deskripsi}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </MarketingShell>
  );
}
