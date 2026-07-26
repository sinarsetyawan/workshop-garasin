import type { Metadata } from 'next';
import Link from 'next/link';

import MarketingShell from '@/components/landing/MarketingShell';
import FaqSection from '@/components/landing/FaqSection';
import Reveal from '@/components/landing/Reveal';
import { FAQ_UMUM, FAQ_PEMBAYARAN } from '@/lib/faq';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildWebPageJsonLd,
  jsonLdGraph,
  judulSeo,
} from '@/lib/seo';

const PATH = '/faq';
const JUDUL = 'Pertanyaan yang Sering Ditanyakan';
const DESKRIPSI =
  'Jawaban atas pertanyaan yang paling sering masuk tentang Garasin: cara pemakaian, keamanan data, perhitungan biaya, cara pembayaran tagihan platform, dan pengembalian dana.';

export const metadata: Metadata = {
  title: judulSeo('FAQ — Pertanyaan yang Sering Ditanyakan'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo('FAQ'), description: DESKRIPSI, url: PATH },
};

/** Satu daftar gabungan untuk JSON-LD, isinya persis yang dirender di bawah. */
const SEMUA_FAQ = [...FAQ_UMUM, ...FAQ_PEMBAYARAN];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, 'FAQ'),
  buildFaqJsonLd(SEMUA_FAQ, PATH),
);

export default function FaqPage() {
  return (
    <MarketingShell
      navSolid
      ctaJudul="Pertanyaan Anda belum terjawab di atas?"
      ctaDeskripsi="Buat akun dan coba langsung, atau tanyakan dulu ke tim kami lewat WhatsApp — dijawab orang, bukan bot."
      ctaTombol="Buat Akun Gratis"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-gray-200 bg-gray-50 pt-28 pb-12">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
            <Link href="/" className="hover:text-[#293aa1]">
              Beranda
            </Link>
            <span className="mx-2">/</span>
            <span className="text-gray-700">FAQ</span>
          </nav>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {JUDUL}
          </h1>
          <p className="mt-4 leading-relaxed text-gray-600">{DESKRIPSI}</p>
        </div>
      </header>

      <FaqSection
        items={FAQ_UMUM}
        judul="Seputar pemakaian Garasin"
        deskripsi="Hal-hal yang biasanya ditanyakan pemilik bengkel sebelum mulai memakai sistem."
      />

      <div className="border-t border-gray-100">
        <FaqSection
          id="pembayaran"
          items={FAQ_PEMBAYARAN}
          judul="Biaya, tagihan, dan pembayaran"
          deskripsi="Bagaimana fee platform dihitung, bagaimana cara membayarnya, dan apa yang bisa dilakukan bila ada yang tidak beres."
        />
      </div>

      <section className="pb-20">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <Reveal className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm leading-relaxed text-gray-700">
            Butuh keterangan lebih rinci? Baca{' '}
            <Link href="/syarat-ketentuan" className="font-medium text-[#293aa1] hover:underline">
              Syarat &amp; Ketentuan
            </Link>
            ,{' '}
            <Link href="/kebijakan-refund" className="font-medium text-[#293aa1] hover:underline">
              Kebijakan Refund
            </Link>
            , dan{' '}
            <Link href="/kebijakan-privasi" className="font-medium text-[#293aa1] hover:underline">
              Kebijakan Privasi
            </Link>
            . Kalau pertanyaannya belum ada di sini, hubungi kami lewat halaman{' '}
            <Link href="/kontak" className="font-medium text-[#293aa1] hover:underline">
              Kontak
            </Link>
            .
          </Reveal>
        </div>
      </section>
    </MarketingShell>
  );
}
