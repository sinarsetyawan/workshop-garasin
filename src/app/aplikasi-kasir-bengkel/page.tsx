import type { Metadata } from 'next';
import {
  ArrowUturnLeftIcon,
  CalculatorIcon,
  CreditCardIcon,
  PrinterIcon,
  ReceiptPercentIcon,
  ScaleIcon,
  ShoppingCartIcon,
  WrenchIcon,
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

const PATH = '/aplikasi-kasir-bengkel';
const JUDUL = 'Aplikasi Kasir Bengkel';
const DESKRIPSI =
  'Aplikasi kasir bengkel yang menggabungkan jasa servis dan penjualan sparepart dalam satu nota, lengkap dengan promo, pajak, refund, retur, dan cetak nota termal.';

export const metadata: Metadata = {
  title: judulSeo('Aplikasi Kasir Bengkel — Nota Jasa & Sparepart Jadi Satu'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/**
 * Sudut halaman ini: kasir bengkel berbeda dari kasir toko biasa karena satu
 * nota mencampur jasa (tanpa stok) dan barang (mengurangi stok).
 */
const bedaKasirBengkel = [
  {
    icon: WrenchIcon,
    judul: 'Satu nota, dua jenis barang jualan',
    desc: 'Jasa servis tidak punya stok, sparepart punya. Kasir toko biasa hanya paham yang kedua, sehingga jasa akhirnya diketik manual sebagai item bebas — dan hilang dari laporan sebagai kategori tersendiri.',
  },
  {
    icon: ScaleIcon,
    judul: 'Pajak dan diskon berlaku berbeda',
    desc: 'Tarif untuk jasa, penjualan barang, dan pembelian dari supplier bisa disetel terpisah. Promo pun bisa dibatasi hanya untuk layanan tertentu atau barang tertentu saja.',
  },
  {
    icon: ArrowUturnLeftIcon,
    judul: 'Pengembalian ada dua bentuk',
    desc: 'Uang kembali karena pekerjaan tidak sesuai adalah refund; barang kembali karena salah beli adalah retur. Keduanya butuh perlakuan berbeda, terutama pada stok dan perhitungan promo yang sudah terpakai.',
  },
];

const fitur = [
  {
    icon: CalculatorIcon,
    judul: 'Hitung total tanpa kalkulator terpisah',
    desc: 'Jasa, sparepart, diskon, promo, dan pajak dijumlahkan di layar yang sama. Kasir tidak perlu menghitung ulang lalu takut salah ketik saat memasukkan totalnya.',
  },
  {
    icon: PrinterIcon,
    judul: 'Cetak nota termal langsung dari kasir',
    desc: 'Nota dicetak ke printer termal yang biasa dipakai bengkel. Pengaturan printernya ada di dalam aplikasi, jadi tidak perlu aplikasi pihak ketiga.',
  },
  {
    icon: ShoppingCartIcon,
    judul: 'Penjualan sparepart tanpa jasa',
    desc: 'Pelanggan yang cuma beli oli atau kampas rem dicatat lewat menu penjualan tersendiri. Stok tetap berkurang, tapi pendapatannya terpisah dari pendapatan jasa di laporan.',
  },
  {
    icon: ReceiptPercentIcon,
    judul: 'Promo yang tidak perlu diingat kasir',
    desc: 'Promo aktif otomatis diperhitungkan saat transaksi dibuat, termasuk saat ada refund sebagian — nilai promonya ikut dihitung ulang secara proporsional.',
  },
  {
    icon: CreditCardIcon,
    judul: 'Tunai, transfer, atau QRIS',
    desc: 'Metode pembayaran dipilih saat transaksi, dan uangnya masuk ke akun kas atau rekening bank yang sesuai. Saldo tiap akun ikut bergerak, bukan cuma tercatat sebagai angka penjualan.',
  },
  {
    icon: ArrowUturnLeftIcon,
    judul: 'Refund dan retur meninggalkan jejak',
    desc: 'Pembatalan tidak menghapus catatan lama. Sistem membuat baris pembalik, sehingga riwayatnya tetap utuh dan bisa ditelusuri saat ada pemeriksaan.',
  },
];

const tutupKasir = [
  'Total penjualan jasa dan barang hari itu',
  'Rincian per metode pembayaran: tunai, transfer, QRIS',
  'Transaksi yang dibatalkan atau dikembalikan',
  'Kas masuk dan keluar manual, misalnya beli konsumsi atau bayar parkir',
  'Saldo akhir tiap akun kas dan rekening bank',
];

const kebiasaanKeliru = [
  {
    judul: 'Menunda mencatat sampai bengkel sepi',
    akibat: 'Saat ramai, transaksi ditulis dulu di kertas dan baru dimasukkan sore hari. Yang terjadi berikutnya sudah bisa ditebak: satu-dua kertas hilang, dan angka setoran tidak pernah pas.',
    saran: 'Catat saat pelanggan membayar, bukan nanti. Karena harga sudah tersimpan di katalog, memasukkannya justru lebih cepat daripada menulis tangan.',
  },
  {
    judul: 'Memakai satu akun bersama untuk semua kasir',
    akibat: 'Kalau tiga orang memakai akun yang sama, tidak ada cara mengetahui siapa yang membuat transaksi bermasalah saat setoran selisih.',
    saran: 'Buat akun terpisah tiap kasir. Setiap transaksi mencatat pembuatnya, dan penelusuran selisih jadi soal lima menit, bukan saling menuduh.',
  },
  {
    judul: 'Mengetik jasa sebagai item bebas',
    akibat: 'Menu layanan ada, tapi kasir terbiasa mengetik manual karena merasa lebih cepat. Akibatnya laporan tidak bisa menjawab layanan mana yang paling laku.',
    saran: 'Lengkapi katalog layanan sejak awal, termasuk jasa yang jarang. Sekali dimasukkan, seterusnya tinggal dipilih.',
  },
  {
    judul: 'Mencampur uang pribadi dengan kas bengkel',
    akibat: 'Uang bengkel dipakai lebih dulu untuk keperluan pribadi dengan niat diganti nanti. Karena tidak tercatat, saldo kas selamanya tidak pernah cocok.',
    saran: 'Catat sebagai kas keluar dengan keterangan jelas, lalu catat lagi sebagai kas masuk saat dikembalikan. Butuh sepuluh detik, dan pembukuan tetap bisa dipercaya.',
  },
];

const faq: FaqItem[] = [
  {
    q: 'Apakah bisa memakai printer termal yang sudah saya punya?',
    a: 'Umumnya bisa. Aplikasi punya halaman pengaturan printer sendiri untuk mencetak nota. Kalau printer Anda merek yang tidak umum, kirimkan tipenya lewat WhatsApp supaya kami cek lebih dulu sebelum Anda mulai memakai.',
  },
  {
    q: 'Satu nota bisa memuat jasa servis sekaligus sparepart?',
    a: 'Bisa, dan memang itu cara kerjanya. Satu transaksi servis berisi baris jasa beserta mekaniknya, ditambah baris sparepart yang dipakai. Sparepart mengurangi stok, jasa tidak, tapi keduanya masuk dalam satu total yang sama.',
  },
  {
    q: 'Kalau kasir salah input, transaksinya bisa dihapus?',
    a: 'Koreksi dilakukan lewat refund atau retur, bukan penghapusan. Ini disengaja: catatan yang bisa dihapus diam-diam membuat laporan tidak bisa dipercaya. Dengan cara ini, koreksi tetap terjadi tapi jejaknya terlihat, termasuk siapa yang melakukannya.',
  },
  {
    q: 'Apakah kasir bisa melihat laporan keuangan bengkel?',
    a: 'Tergantung Anda. Secara bawaan, peran Kasir hanya mendapat menu operasional seperti transaksi, pelanggan, dan antrian — bukan laporan keuangan. Hak akses ini bisa Anda ubah sendiri lewat menu Role & Akses sesuai kepercayaan Anda pada tiap staf.',
  },
  {
    q: 'Bagaimana menghitung setoran di akhir hari?',
    a: 'Laporan harian menampilkan total transaksi beserta rinciannya per metode pembayaran, sementara halaman kas dan bank menunjukkan saldo berjalan tiap akun. Anda tinggal mencocokkan uang di laci dengan angka pada akun kas tunai.',
  },
  {
    q: 'Bisa dipakai di beberapa komputer kasir sekaligus?',
    a: 'Bisa. Setiap kasir memakai akunnya sendiri dan datanya sama karena tersimpan terpusat. Tiap transaksi mencatat siapa kasir yang membuatnya, yang berguna saat menelusuri selisih setoran.',
  },
];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, JUDUL),
  buildFaqJsonLd(faq, PATH),
);

export default function AplikasiKasirBengkel() {
  return (
    <MarketingShell
      ctaJudul="Tutup kasir nanti sore sudah bisa lebih cepat"
      ctaDeskripsi="Masukkan daftar layanan dan harga sparepart Anda, lalu catat transaksi pertama hari ini juga."
      ctaTombol="Coba Kasirnya"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHero
        badge="Kasir yang paham bedanya jasa dan sparepart"
        judul={
          <>
            Aplikasi kasir bengkel: satu nota untuk{' '}
            <span className="text-amber-300">jasa dan sparepart</span>
          </>
        }
        deskripsi="Kasir toko biasa tidak mengerti pekerjaan bengkel. Di sini jasa, sparepart, mekanik yang mengerjakan, promo, dan pajak berada dalam satu transaksi — dan uangnya langsung masuk ke akun kas yang benar."
        poin={[
          'Nota termal langsung tercetak dari aplikasi',
          'Refund dan retur ditangani terpisah',
          'Pembayaran tunai, transfer, dan QRIS',
        ]}
      />

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Kenapa kasir bengkel tidak bisa disamakan dengan kasir toko
          </h2>
          <p className="mt-4 text-gray-600">
            Banyak bengkel memaksakan aplikasi kasir minimarket, lalu bingung sendiri saat menutup
            buku.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {bedaKasirBengkel.map((b, i) => (
            <Reveal key={b.judul} delay={i * 90}>
              <div className="h-full rounded-2xl border border-gray-200 bg-white p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
                  <b.icon className="h-5 w-5 text-[#293aa1]" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-bold text-gray-900">{b.judul}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{b.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Yang dikerjakan kasir Garasin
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

      <section className="mx-auto max-w-4xl px-5 py-20 sm:px-6 lg:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Tutup kasir tanpa menghitung dua kali
            </h2>
            <p className="mt-4 leading-relaxed text-gray-600">
              Yang selama ini dikerjakan dengan kertas coretan sebelum pulang, sudah tersusun
              sendiri begitu transaksi terakhir masuk.
            </p>
          </Reveal>

          <Reveal delay={100}>
            <ul className="space-y-3 rounded-2xl border border-gray-200 bg-white p-6">
              {tutupKasir.map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-gray-700">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#293aa1]" />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-4xl px-5 sm:px-6">
          <Reveal className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Empat kebiasaan kasir yang bikin laporan meleset
            </h2>
            <p className="mt-4 text-gray-600">
              Sistemnya rapi pun tidak menolong kalau kebiasaan lamanya terbawa. Ini yang paling
              sering kami temui di bengkel yang baru pindah dari catatan tangan.
            </p>
          </Reveal>

          <div className="mt-10 space-y-4">
            {kebiasaanKeliru.map((k, i) => (
              <Reveal key={k.judul} delay={i * 80}>
                <div className="rounded-2xl border border-gray-200 bg-white p-6">
                  <h3 className="font-bold text-gray-900">{k.judul}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{k.akibat}</p>
                  <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-[#135a76]">
                    <span className="mt-0.5 font-bold">→</span>
                    <span>{k.saran}</span>
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <FaqSection
        items={faq}
        judul="Pertanyaan seputar kasir bengkel"
        deskripsi="Punya alur kasir yang tidak biasa? Ceritakan lewat WhatsApp."
      />

      <TautanTerkait
        paths={['/laporan-keuangan-bengkel', '/aplikasi-bengkel-motor', '/antrian-online-bengkel']}
        judul="Halaman lain yang mungkin Anda butuhkan"
      />
    </MarketingShell>
  );
}
