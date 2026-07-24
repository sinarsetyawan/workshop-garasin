import Link from 'next/link';
import { ArrowRightIcon, ChatBubbleLeftRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import { WA_LINK } from '@/lib/site';

const BRAND_GRADIENT = 'linear-gradient(to bottom, #293aa1, #135a76)';

type Props = {
  badge: string;
  /** Judul H1 — satu-satunya H1 di halaman, memuat frasa pencarian target. */
  judul: React.ReactNode;
  deskripsi: string;
  /** 3 poin singkat di bawah deskripsi. */
  poin: string[];
  /** Visual pendamping di kolom kanan (mockup HP, layar antrian, dll). */
  visual?: React.ReactNode;
};

/**
 * Hero halaman marketing. Kerangkanya sengaja seragam untuk konsistensi merek;
 * yang WAJIB berbeda tiap halaman adalah isinya — judul, deskripsi, dan poin.
 */
export default function MarketingHero({ badge, judul, deskripsi, poin, visual }: Props) {
  return (
    <section className="relative overflow-hidden pb-20 pt-28 sm:pt-32 lg:pb-28 lg:pt-36">
      <div className="absolute inset-0" style={{ background: BRAND_GRADIENT }} />
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-amber-400/25 blur-3xl animate-blob"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-blue-400/25 blur-3xl animate-blob"
        style={{ animationDelay: '4s' }}
        aria-hidden="true"
      />

      <div
        className={`relative mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-6 ${
          visual ? 'lg:grid-cols-[1.05fr_0.95fr]' : 'max-w-4xl text-center'
        }`}
      >
        <div className={`animate-fade-in-up ${visual ? 'text-center lg:text-left' : ''}`}>
          <span className="inline-flex items-center rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-blue-50 ring-1 ring-white/20 backdrop-blur-sm">
            {badge}
          </span>

          <h1 className="mt-6 text-3xl font-extrabold leading-[1.15] tracking-tight text-white text-balance sm:text-4xl lg:text-5xl">
            {judul}
          </h1>

          <p className="mt-5 text-base leading-relaxed text-blue-50/90 sm:text-lg lg:max-w-xl">
            {deskripsi}
          </p>

          <ul
            className={`mt-6 grid gap-2.5 ${visual ? '' : 'sm:grid-cols-3 sm:justify-items-center'}`}
          >
            {poin.map((p) => (
              <li
                key={p}
                className={`flex items-start gap-2 text-sm text-blue-50/90 ${
                  visual ? 'justify-center lg:justify-start' : ''
                }`}
              >
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>

          <div
            className={`mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center ${
              visual ? 'sm:justify-center lg:justify-start' : 'sm:justify-center'
            }`}
          >
            <Link
              href="/login"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-7 py-4 text-base font-bold text-[#1b2461] shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-300"
            >
              Coba Gratis Sekarang
              <ArrowRightIcon
                className="h-5 w-5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <a
              href={WA_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-7 py-4 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/10"
            >
              <ChatBubbleLeftRightIcon className="h-5 w-5" aria-hidden="true" />
              Tanya lewat WhatsApp
            </a>
          </div>
        </div>

        {visual && <div className="flex justify-center lg:justify-end">{visual}</div>}
      </div>
    </section>
  );
}
