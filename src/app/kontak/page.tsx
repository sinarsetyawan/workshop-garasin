import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BuildingOffice2Icon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  EnvelopeIcon,
  MapPinIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';

import MarketingShell from '@/components/landing/MarketingShell';
import Reveal from '@/components/landing/Reveal';
import { buildBreadcrumbJsonLd, jsonLdGraph, judulSeo } from '@/lib/seo';
import {
  SITE_NAME,
  SITE_URL,
  WA_LINK,
  WA_SALES,
  BUSINESS_LEGAL_NAME,
  BUSINESS_ADDRESS,
  BUSINESS_CITY,
  BUSINESS_PROVINCE,
  BUSINESS_POSTAL_CODE,
  BUSINESS_PHONE,
  BUSINESS_PHONE_TEL,
  BUSINESS_EMAIL,
  BUSINESS_HOURS,
} from '@/lib/site';

const PATH = '/kontak';
const JUDUL = 'Kontak Kami';
const DESKRIPSI = `Alamat usaha, nomor telepon, dan email resmi ${SITE_NAME}. Hubungi kami untuk pertanyaan tentang layanan, tagihan, atau pengembalian dana.`;

export const metadata: Metadata = {
  title: judulSeo('Kontak — Alamat, Telepon, dan Email Resmi'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/**
 * Alamat pos dipakai dua kali: dirender untuk pengunjung dan dikirim sebagai
 * JSON-LD. Keduanya membaca konstanta yang sama supaya tidak pernah berbeda —
 * penyedia pembayaran mencocokkan alamat di halaman ini dengan berkas
 * pendaftaran merchant, jadi selisih satu baris pun bisa menggagalkan verifikasi.
 */
const postalAddress = {
  '@type': 'PostalAddress',
  streetAddress: BUSINESS_ADDRESS,
  addressLocality: BUSINESS_CITY,
  addressRegion: BUSINESS_PROVINCE,
  postalCode: BUSINESS_POSTAL_CODE,
  addressCountry: 'ID',
};

const jsonLd = jsonLdGraph(
  {
    '@type': 'ContactPage',
    '@id': `${SITE_URL}${PATH}#webpage`,
    url: `${SITE_URL}${PATH}`,
    name: JUDUL,
    description: DESKRIPSI,
    inLanguage: 'id-ID',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    publisher: { '@id': `${SITE_URL}/#organization` },
  },
  buildBreadcrumbJsonLd(PATH, JUDUL),
  {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    legalName: BUSINESS_LEGAL_NAME,
    url: SITE_URL,
    email: BUSINESS_EMAIL,
    telephone: BUSINESS_PHONE_TEL,
    address: postalAddress,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        telephone: BUSINESS_PHONE_TEL,
        email: BUSINESS_EMAIL,
        availableLanguage: ['id'],
        areaServed: 'ID',
      },
    ],
  },
);

const kanal = [
  {
    icon: PhoneIcon,
    judul: 'Telepon',
    isi: BUSINESS_PHONE,
    href: `tel:${BUSINESS_PHONE_TEL}`,
    catatan: BUSINESS_HOURS,
  },
  {
    icon: EnvelopeIcon,
    judul: 'Email',
    isi: BUSINESS_EMAIL,
    href: `mailto:${BUSINESS_EMAIL}`,
    catatan: 'Dibalas maksimal 1x24 jam pada hari kerja',
  },
  {
    icon: ChatBubbleLeftRightIcon,
    judul: 'WhatsApp',
    isi: `+${WA_SALES}`,
    href: WA_LINK,
    catatan: 'Paling cepat untuk pertanyaan singkat',
    eksternal: true,
  },
];

export default function KontakPage() {
  return (
    <MarketingShell
      navSolid
      ctaJudul="Siap mencoba tanpa perlu janji temu?"
      ctaDeskripsi="Buat akun dan atur data bengkel Anda sendiri. Kalau tersendat, tim kami ada di nomor dan email di atas."
      ctaTombol="Buat Akun Gratis"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="border-b border-gray-200 bg-gray-50 pt-28 pb-12">
        <div className="mx-auto max-w-4xl px-5 sm:px-6">
          <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
            <Link href="/" className="hover:text-[#293aa1]">
              Beranda
            </Link>
            <span className="mx-2">/</span>
            <span className="text-gray-700">Kontak</span>
          </nav>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {JUDUL}
          </h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-gray-600">
            Pertanyaan tentang layanan, tagihan platform, atau pengembalian dana bisa disampaikan
            lewat salah satu kanal di bawah. Semuanya kami jawab langsung, bukan mesin penjawab.
          </p>
        </div>
      </header>

      <section className="py-14 lg:py-20">
        <div className="mx-auto max-w-4xl px-5 sm:px-6">
          <div className="grid gap-5 sm:grid-cols-3">
            {kanal.map((k, i) => (
              <Reveal
                key={k.judul}
                delay={i * 80}
                className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <k.icon className="h-6 w-6 text-[#293aa1]" aria-hidden="true" />
                <h2 className="mt-4 text-sm font-semibold text-gray-900">{k.judul}</h2>
                <a
                  href={k.href}
                  {...(k.eksternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="mt-1 block text-base font-medium break-words text-[#293aa1] hover:underline"
                >
                  {k.isi}
                </a>
                <p className="mt-2 text-sm text-gray-500">{k.catatan}</p>
              </Reveal>
            ))}
          </div>

          <Reveal delay={120} className="mt-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <BuildingOffice2Icon
                className="mt-0.5 h-6 w-6 shrink-0 text-[#293aa1]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Alamat usaha</h2>
                <address className="mt-2 text-base leading-relaxed text-gray-700 not-italic">
                  <span className="block font-medium text-gray-900">{BUSINESS_LEGAL_NAME}</span>
                  <span className="block">{BUSINESS_ADDRESS}</span>
                  <span className="block">
                    {BUSINESS_CITY}, {BUSINESS_PROVINCE} {BUSINESS_POSTAL_CODE}
                  </span>
                  <span className="block">Indonesia</span>
                </address>
                <p className="mt-4 flex items-center gap-2 text-sm text-gray-500">
                  <MapPinIcon className="h-4 w-4" aria-hidden="true" />
                  Kunjungan ke kantor mohon dijadwalkan lebih dulu lewat WhatsApp atau telepon.
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={160} className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
              <ClockIcon className="h-5 w-5 text-[#293aa1]" aria-hidden="true" />
              Jam operasional
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-700">
              {BUSINESS_HOURS}. Di luar jam tersebut, pesan yang masuk lewat WhatsApp dan email
              tetap kami terima dan dibalas pada hari kerja berikutnya.
            </p>
          </Reveal>

          <Reveal
            delay={200}
            className="mt-6 rounded-xl border border-gray-200 bg-white p-6 text-sm leading-relaxed text-gray-700 shadow-sm"
          >
            <h2 className="text-sm font-semibold text-gray-900">Menghubungi kami soal apa?</h2>
            <ul className="mt-3 space-y-2">
              <li>
                <span className="font-medium text-gray-900">Tagihan &amp; pembayaran</span> — sebutkan
                nomor invoice Anda supaya bisa langsung kami cek. Lihat juga{' '}
                <Link href="/faq#pembayaran" className="text-[#293aa1] hover:underline">
                  FAQ pembayaran
                </Link>
                .
              </li>
              <li>
                <span className="font-medium text-gray-900">Pengajuan pengembalian dana</span> —
                ikuti langkah di{' '}
                <Link href="/kebijakan-refund" className="text-[#293aa1] hover:underline">
                  Kebijakan Refund
                </Link>
                .
              </li>
              <li>
                <span className="font-medium text-gray-900">Data pribadi</span> — permintaan akses,
                koreksi, atau penghapusan data mengikuti{' '}
                <Link href="/kebijakan-privasi" className="text-[#293aa1] hover:underline">
                  Kebijakan Privasi
                </Link>
                .
              </li>
            </ul>
          </Reveal>
        </div>
      </section>
    </MarketingShell>
  );
}
