import Link from 'next/link';
import Image from 'next/image';
import { ChatBubbleLeftRightIcon, EnvelopeIcon } from '@heroicons/react/24/outline';
import { SITE_NAME, SITE_TAGLINE, WA_LINK, EMAIL_SALES } from '@/lib/site';
import { MARKETING_ROUTES } from '@/lib/marketingRoutes';

/**
 * Footer bersama seluruh halaman marketing. Kolom "Solusi" diisi otomatis dari
 * MARKETING_ROUTES, sehingga tiap halaman baru langsung tertaut dari semua
 * halaman lain — tautan internal begini adalah salah satu sinyal peringkat
 * yang benar-benar berpengaruh.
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
                href={`mailto:${EMAIL_SALES}`}
                className="inline-flex items-center gap-2 hover:text-[#293aa1]"
              >
                <EnvelopeIcon className="h-4 w-4" aria-hidden="true" />
                {EMAIL_SALES}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-100 py-6 text-center text-sm text-gray-500">
        © {tahun} {SITE_NAME} — {SITE_TAGLINE}
      </div>
    </footer>
  );
}
