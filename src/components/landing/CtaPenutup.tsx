import Link from 'next/link';
import { ArrowRightIcon, ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline';
import Reveal from '@/components/landing/Reveal';
import { WA_LINK } from '@/lib/site';

const BRAND_GRADIENT = 'linear-gradient(to bottom, #293aa1, #135a76)';

type Props = {
  judul?: string;
  deskripsi?: string;
  /** Teks tombol utama; disesuaikan per halaman agar ajakannya tidak seragam. */
  tombolUtama?: string;
};

/**
 * Pita ajakan di akhir halaman marketing. Judul & deskripsi sengaja bisa
 * diganti per halaman supaya tiap halaman punya penutup yang nyambung dengan
 * isinya, bukan kalimat yang sama di mana-mana.
 */
export default function CtaPenutup({
  judul = 'Besok pagi bengkel Anda bisa mulai lebih rapi',
  deskripsi = 'Buat akun sekarang, isi data bengkel, dan lihat sendiri bedanya di hari pertama. Tidak ada biaya di muka.',
  tombolUtama = 'Buat Akun Gratis',
}: Props) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0" style={{ background: BRAND_GRADIENT }} />
      <div
        className="pointer-events-none absolute -left-16 bottom-0 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl animate-blob"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-3xl px-5 py-20 text-center sm:px-6 lg:py-24">
        <Reveal>
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white text-balance sm:text-4xl">
            {judul}
          </h2>
          <p className="mt-4 text-blue-50/90">{deskripsi}</p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              href="/login"
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-7 py-4 text-base font-bold text-[#1b2461] shadow-lg transition-all hover:bg-amber-300"
            >
              {tombolUtama}
              <ArrowRightIcon
                className="h-5 w-5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <a
              href={WA_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-7 py-4 text-base font-semibold text-white transition-colors hover:bg-white/10"
            >
              <ChatBubbleLeftRightIcon className="h-5 w-5" aria-hidden="true" />
              Bicara dengan tim kami
            </a>
          </div>
          <p className="mt-5 text-sm text-blue-100/80">
            Gratis dicoba · Tanpa kartu kredit · Bisa berhenti kapan saja
          </p>
        </Reveal>
      </div>
    </section>
  );
}
