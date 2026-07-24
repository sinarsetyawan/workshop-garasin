import Link from 'next/link';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import Reveal from '@/components/landing/Reveal';
import { MARKETING_ROUTES } from '@/lib/marketingRoutes';

/**
 * Tautan silang antar halaman marketing. Selain membantu pembaca menemukan
 * halaman yang lebih pas untuk kebutuhannya, tautan internal begini membantu
 * mesin pencari memahami hubungan antar halaman.
 */
export default function TautanTerkait({
  paths,
  judul = 'Baca juga',
}: {
  paths: string[];
  judul?: string;
}) {
  const items = paths
    .map((p) => MARKETING_ROUTES.find((r) => r.path === p))
    .filter((r): r is (typeof MARKETING_ROUTES)[number] => Boolean(r));

  if (items.length === 0) return null;

  return (
    <section className="border-t border-gray-100 bg-slate-50 py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <Reveal>
          <h2 className="text-xl font-bold text-gray-900">{judul}</h2>
        </Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r, i) => (
            <Reveal key={r.path} delay={i * 80}>
              <Link
                href={r.path}
                className="group flex h-full flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#293aa1]/30 hover:shadow-md"
              >
                <div>
                  <h3 className="font-semibold text-gray-900">{r.judul}</h3>
                  <p className="mt-1.5 text-sm text-gray-600">{r.ringkas}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#293aa1]">
                  Lihat halaman
                  <ArrowRightIcon
                    className="h-4 w-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
