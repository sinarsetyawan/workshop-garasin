import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRightIcon, CalendarDaysIcon, ClockIcon } from '@heroicons/react/24/outline';

import MarketingShell from '@/components/landing/MarketingShell';
import Reveal from '@/components/landing/Reveal';
import { getAllPosts, formatTanggal } from '@/lib/blog';
import { SITE_URL, SITE_NAME } from '@/lib/site';
import { buildBreadcrumbJsonLd, jsonLdGraph, judulSeo } from '@/lib/seo';

const PATH = '/blog';
const DESKRIPSI =
  'Panduan praktis mengelola bengkel: menghitung harga jasa, mengurai antrian, menata stok sparepart, dan merapikan pembukuan. Ditulis untuk pemilik bengkel, bukan untuk akuntan.';

export const metadata: Metadata = {
  title: judulSeo('Blog Manajemen Bengkel — Panduan Praktis'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo('Blog Manajemen Bengkel'), description: DESKRIPSI, url: PATH },
};

export default function BlogIndex() {
  const posts = getAllPosts();

  const jsonLd = jsonLdGraph(
    {
      '@type': 'Blog',
      '@id': `${SITE_URL}${PATH}#blog`,
      name: `Blog ${SITE_NAME}`,
      description: DESKRIPSI,
      url: `${SITE_URL}${PATH}`,
      inLanguage: 'id-ID',
      publisher: { '@id': `${SITE_URL}/#organization` },
      blogPost: posts.map((p) => ({
        '@type': 'BlogPosting',
        headline: p.judul,
        description: p.deskripsi,
        datePublished: p.tanggal,
        dateModified: p.diperbarui,
        author: { '@type': 'Organization', name: p.penulis },
        url: `${SITE_URL}${PATH}/${p.slug}`,
      })),
    },
    buildBreadcrumbJsonLd(PATH, 'Blog'),
  );

  return (
    <MarketingShell
      ctaJudul="Baca boleh, coba lebih baik"
      ctaDeskripsi="Semua yang dibahas di sini bisa langsung Anda praktikkan lewat Garasin. Tanpa biaya di muka."
      ctaTombol="Coba Gratis"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="relative overflow-hidden pb-16 pt-28 sm:pt-32 lg:pb-20 lg:pt-36">
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to bottom, #293aa1, #135a76)' }}
        />
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-amber-400/25 blur-3xl animate-blob"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-3xl px-5 text-center sm:px-6">
          <h1 className="text-4xl font-extrabold tracking-tight text-white text-balance sm:text-5xl">
            Blog Manajemen Bengkel
          </h1>
          <p className="mt-5 text-base leading-relaxed text-blue-50/90 sm:text-lg">
            Cara menghitung harga jasa, mengurai antrian, dan merapikan pembukuan bengkel. Ditulis
            dengan bahasa yang biasa dipakai di bengkel, bukan bahasa buku teks.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-16 sm:px-6 lg:py-20">
        {posts.length === 0 ? (
          <p className="text-center text-gray-500">Belum ada artikel.</p>
        ) : (
          <div className="space-y-6">
            {posts.map((p, i) => (
              <Reveal key={p.slug} delay={i * 80}>
                <article className="rounded-2xl border border-gray-200 bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-[#293aa1]/30 hover:shadow-lg sm:p-8">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
                      <time dateTime={p.tanggal}>{formatTanggal(p.tanggal)}</time>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ClockIcon className="h-4 w-4" aria-hidden="true" />
                      {p.menitBaca} menit baca
                    </span>
                    {p.tags.slice(0, 2).map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-[#293aa1]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <h2 className="mt-3 text-xl font-bold leading-snug text-gray-900 sm:text-2xl">
                    <Link href={`${PATH}/${p.slug}`} className="hover:text-[#293aa1]">
                      {p.judul}
                    </Link>
                  </h2>

                  <p className="mt-3 text-sm leading-relaxed text-gray-600">{p.deskripsi}</p>

                  <Link
                    href={`${PATH}/${p.slug}`}
                    className="group mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#293aa1]"
                  >
                    Baca selengkapnya
                    <ArrowRightIcon
                      className="h-4 w-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </MarketingShell>
  );
}
