import type { Metadata } from 'next';
import {
  BanknotesIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  DocumentTextIcon,
  IdentificationIcon,
  PhotoIcon,
  UserGroupIcon,
  WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline';

import MarketingShell from '@/components/landing/MarketingShell';
import MarketingHero from '@/components/landing/MarketingHero';
import FaqSection from '@/components/landing/FaqSection';
import TautanTerkait from '@/components/landing/TautanTerkait';
import Reveal from '@/components/landing/Reveal';
import PhoneMockup from '@/components/landing/PhoneMockup';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildWebPageJsonLd,
  jsonLdGraph,
  judulSeo,
  type FaqItem,
} from '@/lib/seo';

const PATH = '/aplikasi-bengkel-mobil';
const JUDUL = 'Aplikasi Bengkel Mobil';
const DESKRIPSI =
  'Kelola bengkel mobil dengan estimasi biaya yang disetujui pelanggan, riwayat servis per kendaraan, dan status pengerjaan yang bisa dipantau dari HP. Tanpa biaya bulanan.';

export const metadata: Metadata = {
  title: judulSeo('Aplikasi Bengkel Mobil — Estimasi, Riwayat & Work Order'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/** Masalah yang khas di bengkel mobil — bukan keluhan bengkel pada umumnya. */
const masalah = [
  {
    icon: DocumentTextIcon,
    judul: 'Estimasi berubah di tengah jalan',
    desc: 'Mobil dibongkar, ketahuan ada kerusakan lain, biaya membengkak. Pelanggan merasa dijebak karena tidak pernah menyetujui tambahan itu hitam di atas putih.',
  },
  {
    icon: ClockIcon,
    judul: 'Telepon "mobil saya bagaimana?" sepanjang hari',
    desc: 'Perbaikan mobil sering makan dua sampai empat hari. Selama itu pelanggan menelepon berulang kali, dan staf front-desk harus lari ke bengkel belakang untuk mencari tahu.',
  },
  {
    icon: IdentificationIcon,
    judul: 'Riwayat servis hanya ada di kepala mekanik',
    desc: 'Mobil yang sama kembali enam bulan kemudian, tapi tidak ada catatan part apa yang dulu diganti, merek apa, dan berapa kilometernya waktu itu.',
  },
  {
    icon: UserGroupIcon,
    judul: 'Pekerjaan satu mobil dipegang beberapa mekanik',
    desc: 'Ketika satu unit dikerjakan bergantian, tidak jelas siapa mengerjakan bagian mana — menyulitkan saat menghitung insentif maupun saat ada komplain.',
  },
];

const fitur = [
  {
    icon: ClipboardDocumentCheckIcon,
    judul: 'Work order dengan rincian yang bisa ditunjukkan',
    desc: 'Satu transaksi servis memuat jasa, sparepart, mekanik yang mengerjakan, promo, dan pajak sekaligus. Pelanggan bisa melihat rincian sebelum menyetujui, bukan setelah kaget di kasir.',
  },
  {
    icon: IdentificationIcon,
    judul: 'Riwayat melekat pada kendaraan, bukan pada ingatan',
    desc: 'Tiap kendaraan pelanggan punya catatan sendiri: servis apa saja yang pernah dikerjakan, part yang dipasang, tanggal, dan kilometernya. Servis berikutnya tinggal membuka riwayat.',
  },
  {
    icon: PhotoIcon,
    judul: 'Foto kondisi kendaraan tersimpan di transaksi',
    desc: 'Foto sebelum dan sesudah pengerjaan menempel di transaksi dan ikut terlihat di aplikasi pelanggan. Ini yang menyelamatkan Anda saat ada perdebatan soal baret atau part yang diklaim hilang.',
  },
  {
    icon: WrenchScrewdriverIcon,
    judul: 'Beban kerja tiap mekanik terlihat',
    desc: 'Halaman performa menunjukkan berapa unit yang diselesaikan tiap mekanik dan pekerjaan apa saja. Dasar yang jelas untuk menghitung insentif, bukan lagi berdasarkan perasaan.',
  },
  {
    icon: BanknotesIcon,
    judul: 'Sparepart mahal tidak menguap begitu saja',
    desc: 'Part yang dipakai pada servis langsung mengurangi stok dan tercatat di log. Untuk barang bernilai jutaan seperti kompresor AC atau head lamp, jejak ini penting saat stock opname.',
  },
  {
    icon: ClockIcon,
    judul: 'Status pengerjaan sampai ke pelanggan',
    desc: 'Pelanggan melihat sendiri posisi antrian dan status mobilnya dari aplikasi. Telepon "sudah selesai belum?" berkurang drastis tanpa Anda harus menambah staf front-desk.',
  },
];

/** Skenario satu hari di bengkel mobil — spesifik, bukan alur generik. */
const skenario = [
  {
    jam: '08.15',
    judul: 'Mobil masuk, keluhan dicatat',
    desc: 'Pelanggan datang dengan keluhan rem bergetar. Data kendaraan dipanggil dari riwayat — ternyata kampas rem terakhir diganti 18 bulan lalu di kilometer 42.000.',
  },
  {
    jam: '09.00',
    judul: 'Estimasi disusun dan disetujui',
    desc: 'Mekanik memeriksa, hasilnya dituangkan jadi rincian jasa dan part. Pelanggan menyetujui angka itu sebelum pekerjaan dimulai, jadi tidak ada kejutan di akhir.',
  },
  {
    jam: '13.30',
    judul: 'Ada temuan tambahan',
    desc: 'Ternyata cakram perlu dibubut. Tambahan itu dicatat sebagai baris baru pada transaksi yang sama, dikonfirmasi dulu ke pelanggan lewat telepon atau pesan.',
  },
  {
    jam: '16.00',
    judul: 'Selesai, dibayar, tercatat',
    desc: 'Nota dicetak, pembayaran masuk ke akun kas atau rekening yang dipilih, stok part berkurang otomatis, dan angka hari itu langsung muncul di laporan tanpa rekap manual.',
  },
];

const faq: FaqItem[] = [
  {
    q: 'Apakah bisa mencatat estimasi dulu sebelum pekerjaan dimulai?',
    a: 'Bisa. Transaksi servis dibuat lebih dulu berisi rincian jasa dan sparepart beserta harganya, lalu ditunjukkan ke pelanggan. Baris tambahan bisa dimasukkan menyusul kalau ada temuan baru saat pembongkaran, sehingga rincian akhir tetap mencerminkan pekerjaan yang benar-benar dilakukan.',
  },
  {
    q: 'Bagaimana kalau satu mobil dikerjakan lebih dari satu mekanik?',
    a: 'Setiap baris pekerjaan pada transaksi bisa ditugaskan ke mekanik yang berbeda. Jadi kalau tune-up dikerjakan mekanik A dan kaki-kaki oleh mekanik B, keduanya tercatat terpisah dan masing-masing masuk ke laporan performanya sendiri.',
  },
  {
    q: 'Apakah riwayat servis tiap mobil tersimpan?',
    a: 'Ya. Kendaraan didaftarkan di bawah data pelanggan, dan setiap transaksi menempel pada kendaraan tersebut. Saat mobil yang sama kembali, Anda bisa membuka riwayatnya untuk melihat pekerjaan sebelumnya, part yang dipasang, dan kapan terakhir dikerjakan.',
  },
  {
    q: 'Pelanggan bisa memantau progres mobilnya dari rumah?',
    a: 'Bisa, lewat aplikasi Garasin di ponsel mereka. Yang terlihat adalah nomor antrian, status pengerjaan, dan riwayat transaksi lengkap dengan rinciannya. Ini yang paling terasa mengurangi telepon masuk ke bengkel.',
  },
  {
    q: 'Bengkel saya melayani beberapa merek mobil dengan part berbeda-beda. Bisa?',
    a: 'Bisa. Daftar kendaraan dan kategori barang Anda atur sendiri, jadi penamaan part bisa mengikuti kebiasaan bengkel Anda. Tidak ada daftar merek yang dipaksakan dari sistem.',
  },
  {
    q: 'Berapa biayanya untuk bengkel mobil?',
    a: 'Tidak ada biaya langganan bulanan. Garasin mengambil fee kecil dari tiap transaksi yang selesai lewat sistem, jadi bulan yang sepi berarti tagihan yang kecil juga. Besarannya menyesuaikan volume dan jenis transaksi — silakan tanyakan lewat WhatsApp.',
  },
];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, JUDUL),
  buildFaqJsonLd(faq, PATH),
);

export default function AplikasiBengkelMobil() {
  return (
    <MarketingShell
      ctaJudul="Coba di satu unit dulu, besok pagi"
      ctaDeskripsi="Daftarkan bengkel Anda, masukkan satu mobil yang masuk hari ini, dan lihat bedanya saat pelanggan menanyakan progres."
      ctaTombol="Mulai Gratis"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHero
        badge="Untuk bengkel mobil umum, spesialis, dan body repair"
        judul={
          <>
            Aplikasi bengkel mobil untuk pekerjaan yang{' '}
            <span className="text-amber-300">nilainya besar</span> dan makan waktu
          </>
        }
        deskripsi="Servis mobil jarang selesai dalam sejam. Ada estimasi yang harus disetujui, temuan tambahan di tengah jalan, dan pelanggan yang menunggu kabar. Garasin merapikan ketiganya dalam satu alur kerja."
        poin={[
          'Rincian jasa dan part bisa ditunjukkan sebelum dikerjakan',
          'Riwayat servis melekat pada tiap kendaraan',
          'Pelanggan memantau progres dari ponselnya',
        ]}
        visual={<PhoneMockup variant="antrian" className="animate-float" />}
      />

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Empat hal yang bikin bengkel mobil repot
          </h2>
          <p className="mt-4 text-gray-600">
            Bukan soal kurang pelanggan — tapi soal pekerjaan bernilai besar yang catatannya
            tertinggal.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {masalah.map((m, i) => (
            <Reveal key={m.judul} delay={(i % 2) * 90}>
              <div className="flex h-full gap-4 rounded-2xl border border-gray-200 bg-white p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50">
                  <m.icon className="h-5 w-5 text-rose-600" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-bold text-gray-900">{m.judul}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{m.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Yang Garasin kerjakan untuk bengkel mobil
            </h2>
            <p className="mt-4 text-gray-600">
              Fokusnya pada pekerjaan bernilai besar: kejelasan biaya, jejak part, dan kabar untuk
              pelanggan yang menunggu.
            </p>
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

      <section className="mx-auto max-w-5xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Satu hari di bengkel mobil, dari mobil masuk sampai nota
          </h2>
        </Reveal>

        <ol className="mt-12 space-y-4">
          {skenario.map((s, i) => (
            <Reveal as="li" key={s.jam} delay={i * 80}>
              <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 sm:flex-row sm:items-start">
                <span className="inline-flex w-fit shrink-0 rounded-lg bg-[#293aa1]/5 px-3 py-1.5 text-sm font-bold tabular-nums text-[#293aa1]">
                  {s.jam}
                </span>
                <div>
                  <h3 className="font-bold text-gray-900">{s.judul}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{s.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>

      <FaqSection
        items={faq}
        judul="Pertanyaan pemilik bengkel mobil"
        deskripsi="Belum terjawab? Kirim pesan lewat WhatsApp, biasanya dibalas di hari yang sama."
      />

      <TautanTerkait
        paths={['/antrian-online-bengkel', '/aplikasi-kasir-bengkel', '/laporan-keuangan-bengkel']}
        judul="Halaman lain yang mungkin Anda butuhkan"
      />
    </MarketingShell>
  );
}
