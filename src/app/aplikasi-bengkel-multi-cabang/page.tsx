import type { Metadata } from 'next';
import {
  AdjustmentsHorizontalIcon,
  ArrowsPointingInIcon,
  BuildingStorefrontIcon,
  ClipboardDocumentCheckIcon,
  KeyIcon,
  MapIcon,
  Squares2X2Icon,
  UserPlusIcon,
} from '@heroicons/react/24/outline';

import MarketingShell from '@/components/landing/MarketingShell';
import MarketingHero from '@/components/landing/MarketingHero';
import FaqSection from '@/components/landing/FaqSection';
import TautanTerkait from '@/components/landing/TautanTerkait';
import Reveal from '@/components/landing/Reveal';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildWebPageJsonLd,
  jsonLdGraph,
  judulSeo,
  type FaqItem,
} from '@/lib/seo';

const PATH = '/aplikasi-bengkel-multi-cabang';
const JUDUL = 'Aplikasi Bengkel Multi Cabang';
const DESKRIPSI =
  'Kelola banyak cabang bengkel dari satu akun: stok dan antrian terpisah per cabang, hak akses per peran, serta laporan gabungan untuk membandingkan performa antar cabang.';

export const metadata: Metadata = {
  title: judulSeo('Aplikasi Bengkel Multi Cabang & Jaringan Waralaba'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/** Sudut halaman ini: kendali dari jauh dan standar yang seragam. */
const pertanyaanPemilik = [
  {
    tanya: 'Cabang mana yang sebenarnya paling untung?',
    jawab: 'Laporan bisa dilihat per cabang maupun dibandingkan berdampingan dalam satu grafik. Yang dibandingkan bukan cuma omzet, tapi juga jumlah transaksi dan komposisi jasa dibanding penjualan sparepart.',
  },
  {
    tanya: 'Stok di cabang seberang masih ada tidak?',
    jawab: 'Stok dicatat per cabang, jadi angka yang Anda lihat adalah isi rak cabang tersebut — bukan gabungan yang menyesatkan saat pelanggan menanyakan ketersediaan barang.',
  },
  {
    tanya: 'Kepala cabang boleh melihat sampai mana?',
    jawab: 'Anda yang menentukan. Hak akses diatur per peran, dan bisa berbeda antar perusahaan. Kepala cabang bisa diberi laporan cabangnya sendiri tanpa bisa membuka data cabang lain.',
  },
  {
    tanya: 'Harga layanan di tiap cabang harus sama?',
    jawab: 'Tidak harus. Daftar layanan dan harga bisa disesuaikan, karena biaya operasional tiap lokasi memang berbeda. Yang penting standarnya Anda yang tentukan, bukan berjalan sendiri-sendiri.',
  },
];

const fitur = [
  {
    icon: BuildingStorefrontIcon,
    judul: 'Tambah cabang tanpa akun baru',
    desc: 'Cabang baru cukup didaftarkan dari menu cabang. Tidak ada langganan tambahan per lokasi, dan Anda tetap masuk lewat satu akun yang sama.',
  },
  {
    icon: ArrowsPointingInIcon,
    judul: 'Data operasional terpisah rapi',
    desc: 'Antrian, stok, kuota booking, jadwal operasional, dan akun kas dimiliki masing-masing cabang. Kasir cabang satu tidak akan sengaja membuat transaksi atas nama cabang lain.',
  },
  {
    icon: KeyIcon,
    judul: 'Hak akses yang bisa dibedakan per perusahaan',
    desc: 'Peran bawaan seperti Kasir, Gudang, dan Mekanik bisa Anda ubah isinya. Kalau kebijakan bengkel Anda berbeda dari kebiasaan umum, sistem mengikuti Anda, bukan sebaliknya.',
  },
  {
    icon: UserPlusIcon,
    judul: 'Staf ditugaskan ke cabang tertentu',
    desc: 'Tiap akun staf terikat pada cabang tempat ia bekerja. Kalau ada yang dipindahkan, penugasannya tinggal diubah tanpa perlu membuat akun baru.',
  },
  {
    icon: Squares2X2Icon,
    judul: 'Laporan gabungan maupun per cabang',
    desc: 'Untuk keputusan harian, lihat per cabang. Untuk melihat arah bisnis, lihat gabungannya. Keduanya diambil dari data yang sama, jadi tidak akan berselisih.',
  },
  {
    icon: ClipboardDocumentCheckIcon,
    judul: 'Performa staf terlihat lintas cabang',
    desc: 'Anda bisa melihat produktivitas mekanik, kasir, dan staf gudang di tiap lokasi — berguna saat menentukan cabang mana yang kekurangan orang.',
  },
];

const tahapan = [
  {
    no: '1',
    judul: 'Rapikan satu cabang dulu',
    desc: 'Jangan langsung semua. Pilih satu cabang, susun daftar layanan, harga, dan stoknya sampai benar-benar rapi selama satu sampai dua minggu.',
  },
  {
    no: '2',
    judul: 'Salin standarnya ke cabang berikutnya',
    desc: 'Setelah pola kerjanya terbukti jalan, tambahkan cabang kedua dengan daftar layanan yang sama sebagai titik awal, lalu sesuaikan harga bila perlu.',
  },
  {
    no: '3',
    judul: 'Bandingkan dan perbaiki yang tertinggal',
    desc: 'Begitu dua cabang berjalan, laporan perbandingan mulai berguna. Dari situ Anda tahu cabang mana yang perlu tambahan mekanik atau perbaikan alur antrian.',
  },
];

const faq: FaqItem[] = [
  {
    q: 'Berapa maksimal cabang yang bisa dikelola?',
    a: 'Tidak ada batas jumlah cabang, dan menambah cabang tidak menambah biaya tetap karena Garasin memang tidak menagih langganan. Yang bertambah hanya jumlah transaksi, dan itu berarti bengkel Anda memang sedang tumbuh.',
  },
  {
    q: 'Apakah stok bisa dipindahkan antar cabang?',
    a: 'Pergerakan stok dicatat lewat pembelian, penjualan, dan penyesuaian dengan log yang bisa ditelusuri. Untuk perpindahan barang antar cabang, ceritakan alur yang biasa Anda pakai lewat WhatsApp supaya kami bantu petakan ke menu yang paling pas.',
  },
  {
    q: 'Saya punya beberapa bengkel dengan nama usaha berbeda. Bisa dalam satu akun?',
    a: 'Bisa. Satu orang dapat menjadi anggota di lebih dari satu perusahaan, dan saat masuk Anda tinggal memilih perusahaan mana yang ingin dibuka. Datanya terpisah penuh antar perusahaan, jadi tidak ada risiko tercampur.',
  },
  {
    q: 'Kepala cabang bisa dibatasi hanya melihat cabangnya sendiri?',
    a: 'Ya. Akun staf terikat pada cabang penugasannya, dan hampir semua data operasional memang tersaring mengikuti cabang tersebut. Kombinasikan dengan pengaturan peran untuk menentukan menu apa saja yang boleh mereka buka.',
  },
  {
    q: 'Bagaimana kalau tiap cabang punya jam buka yang berbeda?',
    a: 'Jadwal operasional diatur per cabang, termasuk hari libur khususnya. Ini juga yang membatasi kapan pelanggan boleh memesan slot, sehingga tidak ada booking yang masuk di hari cabang itu tutup.',
  },
  {
    q: 'Apakah cocok untuk jaringan waralaba?',
    a: 'Cocok, terutama karena Anda bisa menetapkan standar layanan dan hak akses yang seragam, sambil tetap memberi tiap cabang keleluasaan pada harga dan jam operasional. Untuk kebutuhan waralaba yang lebih rumit, sebaiknya dibicarakan langsung lewat WhatsApp.',
  },
];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, JUDUL),
  buildFaqJsonLd(faq, PATH),
);

export default function AplikasiBengkelMultiCabang() {
  return (
    <MarketingShell
      ctaJudul="Mulai dari satu cabang, siapkan untuk yang berikutnya"
      ctaDeskripsi="Rapikan satu lokasi lebih dulu. Saat cabang kedua dibuka, standarnya tinggal disalin."
      ctaTombol="Daftarkan Bengkel"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHero
        badge="Untuk pemilik dua cabang sampai jaringan waralaba"
        judul={
          <>
            Aplikasi bengkel multi cabang:{' '}
            <span className="text-amber-300">data terpisah, kendali menyatu</span>
          </>
        }
        deskripsi="Begitu cabang kedua dibuka, masalahnya berubah. Bukan lagi soal mencatat transaksi, tapi soal tahu apa yang terjadi di lokasi yang tidak Anda tunggui setiap hari."
        poin={[
          'Stok, antrian, dan kas terpisah tiap cabang',
          'Hak akses staf ditentukan per peran',
          'Laporan per cabang maupun gabungan',
        ]}
      />

      <section className="mx-auto max-w-5xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Empat pertanyaan pemilik yang punya lebih dari satu bengkel
          </h2>
        </Reveal>

        <div className="mt-12 space-y-4">
          {pertanyaanPemilik.map((p, i) => (
            <Reveal key={p.tanya} delay={i * 80}>
              <div className="rounded-2xl border border-gray-200 bg-white p-6">
                <h3 className="flex items-start gap-2.5 font-bold text-gray-900">
                  <MapIcon className="mt-0.5 h-5 w-5 shrink-0 text-[#293aa1]" aria-hidden="true" />
                  {p.tanya}
                </h3>
                <p className="mt-2 pl-7.5 text-sm leading-relaxed text-gray-600">{p.jawab}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Yang membuat banyak cabang tetap terkendali
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fitur.map((f, i) => (
              <Reveal key={f.judul} delay={(i % 3) * 90}>
                <article className="h-full rounded-2xl border border-gray-200 bg-white p-6 transition-all hover:-translate-y-1 hover:shadow-xl">
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-xl"
                    style={{ background: 'linear-gradient(to bottom, #293aa1, #135a76)' }}
                  >
                    <f.icon className="h-6 w-6 text-amber-300" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-gray-900">{f.judul}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{f.desc}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Cara memulai yang paling kecil risikonya
          </h2>
          <p className="mt-4 text-gray-600">
            Kesalahan paling umum adalah memindahkan semua cabang sekaligus. Bertahap jauh lebih
            aman.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {tahapan.map((t, i) => (
            <Reveal key={t.no} delay={i * 110}>
              <div className="flex flex-col items-center text-center md:items-start md:text-left">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-extrabold text-amber-300"
                  style={{ background: 'linear-gradient(to bottom, #293aa1, #135a76)' }}
                >
                  {t.no}
                </span>
                <h3 className="mt-4 font-bold text-gray-900">{t.judul}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{t.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={150} className="mt-10">
          <p className="flex items-start gap-2 rounded-xl bg-blue-50 p-5 text-sm text-[#293aa1]">
            <AdjustmentsHorizontalIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            Kalau tiap cabang Anda sudah punya kebiasaan kerja sendiri, mulailah dari cabang yang
            paling tertib. Cabang itu jadi contoh saat Anda menyusun standar untuk yang lain.
          </p>
        </Reveal>
      </section>

      <FaqSection
        items={faq}
        judul="Pertanyaan pemilik bengkel multi cabang"
        deskripsi="Punya struktur cabang yang tidak biasa? Ceritakan lewat WhatsApp."
      />

      <TautanTerkait
        paths={['/laporan-keuangan-bengkel', '/antrian-online-bengkel', '/aplikasi-kasir-bengkel']}
        judul="Halaman lain yang mungkin Anda butuhkan"
      />
    </MarketingShell>
  );
}
