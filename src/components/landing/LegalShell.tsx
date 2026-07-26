import Link from 'next/link';
import MarketingShell from '@/components/landing/MarketingShell';
import { buildBreadcrumbJsonLd, buildWebPageJsonLd, jsonLdGraph } from '@/lib/seo';
import { LEGAL_EFFECTIVE_DATE } from '@/lib/site';

/**
 * Satu paragraf (string) atau satu daftar berbutir (array of string).
 * Cukup untuk semua dokumen legal kita — kalau suatu saat butuh tabel,
 * tambahkan varian baru di sini, jangan menyisipkan JSX mentah dari halaman.
 */
export type BlokLegal = string | string[];

export type BagianLegal = {
  judul: string;
  isi: BlokLegal[];
};

type Props = {
  path: string;
  judul: string;
  deskripsi: string;
  bagian: BagianLegal[];
  /** Ditampilkan di bawah daftar pasal, mis. tautan ke halaman legal lain. */
  penutup?: React.ReactNode;
};

/**
 * Kerangka halaman dokumen legal (S&K, kebijakan privasi, kebijakan refund).
 *
 * Ketiganya berbentuk sama — judul, tanggal berlaku, lalu pasal bernomor —
 * sehingga isinya ditulis sebagai data di masing-masing halaman dan markup-nya
 * hanya hidup di sini.
 *
 * Header halaman ini berlatar terang, jadi MarketingShell dipanggil dengan
 * `navSolid` supaya tulisan nav tidak jadi putih di atas latar putih.
 */
export default function LegalShell({ path, judul, deskripsi, bagian, penutup }: Props) {
  const jsonLd = jsonLdGraph(
    buildWebPageJsonLd(path, judul, deskripsi),
    buildBreadcrumbJsonLd(path, judul),
  );

  return (
    <MarketingShell
      navSolid
      ctaJudul="Sudah jelas? Bengkel Anda bisa mulai hari ini"
      ctaDeskripsi="Ada poin di halaman ini yang ingin ditanyakan lebih dulu? Tim kami siap menjelaskannya lewat WhatsApp."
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
            <span className="text-gray-700">{judul}</span>
          </nav>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {judul}
          </h1>
          <p className="mt-4 leading-relaxed text-gray-600">{deskripsi}</p>
          <p className="mt-6 text-sm text-gray-500">Berlaku sejak {LEGAL_EFFECTIVE_DATE}</p>
        </div>
      </header>

      <article className="mx-auto max-w-3xl px-5 py-14 sm:px-6 lg:py-20">
        <ol className="space-y-10">
          {bagian.map((b, i) => (
            <li key={b.judul} className="scroll-mt-24" id={`pasal-${i + 1}`}>
              <h2 className="text-xl font-semibold text-gray-900">
                <span className="mr-2 text-[#293aa1]">{i + 1}.</span>
                {b.judul}
              </h2>
              <div className="mt-4 space-y-4 leading-relaxed text-gray-700">
                {b.isi.map((blok, j) =>
                  Array.isArray(blok) ? (
                    <ul key={j} className="list-disc space-y-2 pl-5 marker:text-[#293aa1]">
                      {blok.map((baris) => (
                        <li key={baris}>{baris}</li>
                      ))}
                    </ul>
                  ) : (
                    <p key={j}>{blok}</p>
                  ),
                )}
              </div>
            </li>
          ))}
        </ol>

        {penutup && (
          <div className="mt-12 rounded-xl border border-gray-200 bg-gray-50 p-6 text-sm leading-relaxed text-gray-700">
            {penutup}
          </div>
        )}
      </article>
    </MarketingShell>
  );
}
