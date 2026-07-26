import Link from 'next/link';
import Image from 'next/image';
import {
  ChatBubbleLeftRightIcon,
  EnvelopeIcon,
  MapPinIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';
import {
  SITE_NAME,
  SITE_TAGLINE,
  WA_LINK,
  BUSINESS_LEGAL_NAME,
  BUSINESS_ADDRESS_FULL,
  BUSINESS_EMAIL,
  BUSINESS_PHONE,
  BUSINESS_PHONE_TEL,
} from '@/lib/site';
import { MARKETING_ROUTES, LEGAL_ROUTES } from '@/lib/marketingRoutes';

/**
 * Footer bersama seluruh halaman marketing. Kolom "Solusi" diisi otomatis dari
 * MARKETING_ROUTES, sehingga tiap halaman baru langsung tertaut dari semua
 * halaman lain — tautan internal begini adalah salah satu sinyal peringkat
 * yang benar-benar berpengaruh.
 *
 * Blok kontak menampilkan email, telepon, dan alamat usaha secara lengkap
 * karena penyedia pembayaran (iPaymu) mensyaratkan ketiganya tercantum di
 * footer dan sama dengan data pendaftaran merchant. Jangan diringkas.
 */
export default function LandingFooter() {
  const tahun = new Date().getFullYear();

  return (
    <footer className="border-t border-gray-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Image
            src="/logo.png"
            alt={SITE_NAME}
            width={259}
            height={200}
            className="h-11 w-auto object-contain"
          />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-gray-600">
            {SITE_NAME} — {SITE_TAGLINE}. Sistem bengkel yang mengurus antrian, transaksi, stok,
            dan kas, sekaligus menghubungkan bengkel dengan pelanggannya.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-gray-900">Solusi</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            {MARKETING_ROUTES.map((r) => (
              <li key={r.path}>
                <Link href={r.path} className="hover:text-[#293aa1]">
                  {r.judul}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-gray-900">Jelajahi</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            <li>
              <Link href="/#fitur" className="hover:text-[#293aa1]">
                Fitur bengkel
              </Link>
            </li>
            <li>
              <Link href="/#pelanggan" className="hover:text-[#293aa1]">
                Aplikasi pelanggan
              </Link>
            </li>
            <li>
              <Link href="/#biaya" className="hover:text-[#293aa1]">
                Biaya
              </Link>
            </li>
            <li>
              <Link href="/blog" className="hover:text-[#293aa1]">
                Blog
              </Link>
            </li>
            <li>
              <Link href="/faq" className="hover:text-[#293aa1]">
                FAQ
              </Link>
            </li>
            <li>
              <Link href="/kontak" className="hover:text-[#293aa1]">
                Kontak
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-[#293aa1]">
                Masuk / Daftar
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-gray-900">Hubungi kami</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-gray-600">
            <li>
              <a
                href={WA_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#293aa1]"
              >
                <ChatBubbleLeftRightIcon className="h-4 w-4" aria-hidden="true" />
                WhatsApp
              </a>
            </li>
            <li>
              <a
                href={`tel:${BUSINESS_PHONE_TEL}`}
                className="inline-flex items-center gap-2 hover:text-[#293aa1]"
              >
                <PhoneIcon className="h-4 w-4" aria-hidden="true" />
                {BUSINESS_PHONE}
              </a>
            </li>
            <li>
              <a
                href={`mailto:${BUSINESS_EMAIL}`}
                className="inline-flex items-center gap-2 break-all hover:text-[#293aa1]"
              >
                <EnvelopeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {BUSINESS_EMAIL}
              </a>
            </li>
            <li className="flex items-start gap-2">
              <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <address className="leading-relaxed not-italic">
                <span className="block font-medium text-gray-700">{BUSINESS_LEGAL_NAME}</span>
                {BUSINESS_ADDRESS_FULL}
              </address>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-100 py-6">
        <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-5 text-sm text-gray-500">
          {LEGAL_ROUTES.map((r) => (
            <li key={r.path}>
              <Link href={r.path} className="hover:text-[#293aa1]">
                {r.judul}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 px-5 text-center text-sm text-gray-500">
          © {tahun} {SITE_NAME} — {SITE_TAGLINE}
        </p>
      </div>
    </footer>
  );
}
