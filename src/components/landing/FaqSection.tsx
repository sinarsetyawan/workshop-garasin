import Reveal from '@/components/landing/Reveal';
import Faq from '@/components/landing/Faq';
import type { FaqItem } from '@/lib/seo';

/**
 * Bagian FAQ pada halaman marketing. Isi `items` yang sama juga dipakai untuk
 * membangun JSON-LD FAQPage di halaman pemanggil — jangan pernah membuat
 * salinan pertanyaan terpisah untuk structured data.
 */
export default function FaqSection({
  items,
  judul = 'Pertanyaan yang sering masuk',
  deskripsi,
  id = 'faq',
}: {
  items: FaqItem[];
  judul?: string;
  deskripsi?: string;
  /** Wajib diganti bila satu halaman memuat lebih dari satu FaqSection —
   *  id ganda membuat tautan #faq menunjuk ke bagian yang salah. */
  id?: string;
}) {
  return (
    <section id={id} className="scroll-mt-20 py-20 lg:py-24">
      <div className="mx-auto max-w-3xl px-5 sm:px-6">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{judul}</h2>
          {deskripsi && <p className="mt-4 text-gray-600">{deskripsi}</p>}
        </Reveal>
        <Reveal delay={100} className="mt-10">
          <Faq items={items} />
        </Reveal>
      </div>
    </section>
  );
}
