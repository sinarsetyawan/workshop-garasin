import { SITE_URL, SITE_NAME } from '@/lib/site';

/**
 * Pembangun structured data (JSON-LD) untuk halaman marketing.
 *
 * Aturan yang tidak boleh dilanggar: setiap data yang dikirim ke Google harus
 * benar-benar tampil di halaman untuk pengunjung. Karena itu semua fungsi di
 * sini menerima array yang SAMA dengan yang dirender komponennya — bukan
 * salinan terpisah yang gampang basi.
 */

export type FaqItem = { q: string; a: string };

export function buildFaqJsonLd(items: FaqItem[], id: string) {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE_URL}${id}#faq`,
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function buildBreadcrumbJsonLd(path: string, judul: string) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${SITE_URL}${path}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beranda', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: judul, item: `${SITE_URL}${path}` },
    ],
  };
}

export function buildWebPageJsonLd(path: string, judul: string, deskripsi: string) {
  return {
    '@type': 'WebPage',
    '@id': `${SITE_URL}${path}#webpage`,
    url: `${SITE_URL}${path}`,
    name: judul,
    description: deskripsi,
    inLanguage: 'id-ID',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#software` },
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

/** Bungkus beberapa node schema.org jadi satu blok @graph. */
export function jsonLdGraph(...nodes: object[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/** Judul halaman standar: frasa target di depan, merek di belakang. */
export function judulSeo(frasa: string): string {
  return `${frasa} | ${SITE_NAME}`;
}
