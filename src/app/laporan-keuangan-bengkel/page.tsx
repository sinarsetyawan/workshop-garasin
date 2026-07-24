import type { Metadata } from 'next';
import {
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  ChartBarSquareIcon,
  ClipboardDocumentListIcon,
  DocumentMagnifyingGlassIcon,
  LockClosedIcon,
  PresentationChartLineIcon,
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

const PATH = '/laporan-keuangan-bengkel';
const JUDUL = 'Laporan Keuangan & Arus Kas Bengkel';
const DESKRIPSI =
  'Laporan keuangan bengkel yang tersusun sendiri dari tiap transaksi: arus kas masuk dan keluar, saldo kas dan bank, laporan harian sampai tahunan, serta hutang ke supplier.';

export const metadata: Metadata = {
  title: judulSeo('Laporan Keuangan Bengkel & Pencatatan Arus Kas'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/** Sudut halaman ini: uang, bukan operasional. */
const gejala = [
  'Uang di laci tidak pernah pas dengan catatan penjualan',
  'Tahu omzet, tapi tidak tahu untung bersihnya berapa',
  'Pengeluaran kecil seperti konsumsi dan parkir tidak pernah tercatat',
  'Hutang ke supplier baru teringat saat ditagih',
  'Saldo rekening bergerak tanpa tahu persis dari transaksi mana',
  'Laporan baru bisa dibuat berhari-hari setelah bulan berganti',
];

const konsep = [
  {
    icon: ArrowsRightLeftIcon,
    judul: 'Setiap perubahan uang jadi satu baris mutasi',
    desc: 'Servis, penjualan sparepart, pembelian ke supplier, refund, retur — semuanya menulis baris di buku kas begitu pembayaran tercatat. Anda tidak menyalin ulang apa pun.',
  },
  {
    icon: BanknotesIcon,
    judul: 'Pengeluaran harian dicatat manual seperlunya',
    desc: 'Gaji, listrik, sewa, konsumsi mekanik, atau setor modal dicatat lewat menu kas keluar dan kas masuk. Inilah bagian yang biasanya hilang kalau hanya mengandalkan catatan penjualan.',
  },
  {
    icon: BuildingLibraryIcon,
    judul: 'Kas tunai dan rekening bank dipisah',
    desc: 'Anda bisa punya beberapa akun: laci kasir, rekening BCA, rekening lain. Tiap pembayaran masuk ke akun yang dipilih, jadi saldo tiap akun mencerminkan keadaan sebenarnya.',
  },
  {
    icon: LockClosedIcon,
    judul: 'Saldo tidak bisa diketik manual',
    desc: 'Saldo adalah hasil penjumlahan mutasi, bukan angka yang bisa diubah sendiri. Ini yang membuat pembukuan bisa dipercaya — kalau angkanya berubah, pasti ada barisnya.',
  },
];

const laporan = [
  {
    icon: ClipboardDocumentListIcon,
    judul: 'Harian',
    desc: 'Untuk mencocokkan setoran sore hari: berapa transaksi, berapa masuk lewat tunai, transfer, dan QRIS.',
  },
  {
    icon: PresentationChartLineIcon,
    judul: 'Bulanan & tahunan',
    desc: 'Untuk melihat arah bengkel: bulan mana yang ramai, tren pendapatan jasa dibanding penjualan sparepart.',
  },
  {
    icon: ChartBarSquareIcon,
    judul: 'Grafik & perbandingan cabang',
    desc: 'Untuk pemilik dengan lebih dari satu cabang: cabang mana yang tumbuh, cabang mana yang perlu perhatian.',
  },
  {
    icon: DocumentMagnifyingGlassIcon,
    judul: 'Hutang supplier',
    desc: 'Daftar tagihan yang belum dibayar dari pembelian sparepart, supaya tidak kaget saat supplier menagih.',
  },
];

/** Ilustrasi isi buku kas sehari, memperlihatkan mana yang otomatis dan mana manual. */
const contohMutasi = [
  { waktu: '08.40', arah: 'masuk', ket: 'Servis berkala + ganti oli', akun: 'Kas tunai', asal: 'Otomatis dari transaksi servis' },
  { waktu: '09.15', arah: 'keluar', ket: 'Konsumsi mekanik', akun: 'Kas tunai', asal: 'Dicatat manual' },
  { waktu: '10.30', arah: 'masuk', ket: 'Penjualan kampas rem', akun: 'Rekening BCA', asal: 'Otomatis, bayar via transfer' },
  { waktu: '11.50', arah: 'keluar', ket: 'Pembelian oli dari supplier', akun: 'Kas tunai', asal: 'Otomatis dari pembelian' },
  { waktu: '14.20', arah: 'masuk', ket: 'Servis AC mobil', akun: 'Rekening BCA', asal: 'Otomatis, bayar via QRIS' },
  { waktu: '16.00', arah: 'keluar', ket: 'Bayar listrik bulanan', akun: 'Rekening BCA', asal: 'Dicatat manual' },
  { waktu: '17.30', arah: 'keluar', ket: 'Setor tunai ke bank', akun: 'Kas tunai', asal: 'Dicatat manual' },
] as const;

const faq: FaqItem[] = [
  {
    q: 'Apakah saya perlu mengerti akuntansi untuk memakainya?',
    a: 'Tidak. Anda tidak akan bertemu istilah debit-kredit atau jurnal. Yang ada hanya dua hal yang mudah dimengerti: uang masuk dan uang keluar, beserta akun mana yang bertambah atau berkurang. Sisanya dihitung sistem.',
  },
  {
    q: 'Apa bedanya laporan penjualan dengan arus kas?',
    a: 'Laporan penjualan hanya menghitung uang yang masuk dari pelanggan. Arus kas menghitung semua pergerakan uang, termasuk yang keluar untuk membeli sparepart, membayar gaji, atau listrik. Bengkel yang penjualannya bagus bisa saja arus kasnya negatif — dan itu baru kelihatan kalau pengeluarannya ikut dicatat.',
  },
  {
    q: 'Kalau ada transaksi yang salah, saldonya bagaimana?',
    a: 'Baris yang salah tidak dihapus, melainkan dibuatkan baris pembalik. Saldo kembali seperti seharusnya, tapi riwayatnya tetap terlihat lengkap dengan siapa yang melakukan dan kapan. Ini yang membedakan catatan yang bisa diaudit dari sekadar coretan.',
  },
  {
    q: 'Bisa dipisah laporannya per cabang?',
    a: 'Bisa. Setiap laporan punya penyaring cabang, dan Anda juga bisa melihat perbandingan antar cabang dalam satu grafik. Akun kas pun terpisah per cabang, sehingga laci kasir cabang A tidak tercampur dengan cabang B.',
  },
  {
    q: 'Apakah semua staf bisa melihat laporan keuangan?',
    a: 'Tidak secara bawaan. Peran Kasir dan Gudang tidak mendapat menu laporan keuangan; yang memegang akses penuh adalah Admin dan Owner. Anda bisa menyesuaikan sendiri lewat menu Role & Akses kalau ada staf tertentu yang perlu diberi akses.',
  },
  {
    q: 'Bisakah datanya diekspor untuk diserahkan ke akuntan?',
    a: 'Laporan bisa dicetak atau disimpan sebagai PDF langsung dari halamannya, lengkap dengan warna dan grafiknya. Kalau akuntan Anda butuh bentuk lain, sampaikan kebutuhannya lewat WhatsApp supaya kami bantu carikan jalan.',
  },
];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, JUDUL),
  buildFaqJsonLd(faq, PATH),
);

export default function LaporanKeuanganBengkel() {
  return (
    <MarketingShell
      ctaJudul="Akhir bulan ini tidak perlu lembur menghitung"
      ctaDeskripsi="Mulai catat transaksi lewat Garasin sekarang, dan lihat laporan bulan ini tersusun sendiri saat tanggal tutup buku tiba."
      ctaTombol="Mulai Mencatat"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHero
        badge="Kas, bank, dan laporan dalam satu buku besar"
        judul={
          <>
            Laporan keuangan bengkel yang{' '}
            <span className="text-amber-300">tersusun sendiri</span>
          </>
        }
        deskripsi="Selama uang masuk dan keluar dicatat di tempat berbeda-beda, laporan selalu telat dan selalu meleset. Garasin menyatukan keduanya di satu buku besar yang bergerak otomatis mengikuti transaksi."
        poin={[
          'Arus kas terbentuk dari transaksi, bukan diketik ulang',
          'Saldo tiap kas dan rekening bank selalu terbarui',
          'Laporan harian, bulanan, tahunan, dan grafik tren',
        ]}
      />

      <section className="mx-auto max-w-4xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Kenali dulu gejalanya
          </h2>
          <p className="mt-4 text-gray-600">
            Kalau tiga saja dari daftar ini terasa familiar, masalahnya bukan pada ketelitian Anda —
            melainkan pada catatan yang tersebar di banyak tempat.
          </p>
        </Reveal>

        <Reveal delay={100} className="mt-10">
          <ul className="grid gap-3 sm:grid-cols-2">
            {gejala.map((g) => (
              <li
                key={g}
                className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3.5 text-sm text-gray-700"
              >
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-rose-400" />
                {g}
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Cara Garasin mencatat uang bengkel
            </h2>
            <p className="mt-4 text-gray-600">
              Empat aturan sederhana yang membuat angkanya bisa dipercaya.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            {konsep.map((k, i) => (
              <Reveal key={k.judul} delay={(i % 2) * 90}>
                <div className="flex h-full gap-4 rounded-2xl border border-gray-200 bg-white p-6">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: 'linear-gradient(to bottom, #293aa1, #135a76)' }}
                  >
                    <k.icon className="h-6 w-6 text-amber-300" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-bold text-gray-900">{k.judul}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{k.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Laporan yang tersedia
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {laporan.map((l, i) => (
            <Reveal key={l.judul} delay={(i % 4) * 80}>
              <div className="h-full rounded-2xl border border-gray-200 bg-white p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
                  <l.icon className="h-5 w-5 text-[#293aa1]" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-bold text-gray-900">{l.judul}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{l.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-4xl px-5 sm:px-6">
          <Reveal className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Contoh satu hari dalam buku kas bengkel
            </h2>
            <p className="mt-4 text-gray-600">
              Begini bentuk catatan yang terbentuk sendiri dari kegiatan biasa. Perhatikan bahwa
              baris pengeluaran kecil pun ikut masuk — justru itu yang biasanya hilang dari
              pembukuan bengkel.
            </p>
          </Reveal>

          <Reveal delay={100} className="mt-10">
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Waktu</th>
                    <th className="px-5 py-3.5 font-semibold">Keterangan</th>
                    <th className="px-5 py-3.5 font-semibold">Akun</th>
                    <th className="px-5 py-3.5 font-semibold">Asal baris</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {contohMutasi.map((m) => (
                    <tr key={m.waktu + m.ket}>
                      <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-gray-500">
                        {m.waktu}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            m.arah === 'masuk'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {m.arah === 'masuk' ? 'MASUK' : 'KELUAR'}
                        </span>
                        <span className="text-gray-800">{m.ket}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-gray-600">{m.akun}</td>
                      <td className="px-5 py-3.5 text-gray-500">{m.asal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>

          <Reveal delay={150} className="mt-6">
            <p className="text-sm leading-relaxed text-gray-600">
              Empat dari tujuh baris di atas terbentuk sendiri dari transaksi yang memang sudah
              Anda kerjakan. Tiga sisanya — konsumsi mekanik, bayar listrik, dan setor ke bank —
              dicatat manual dalam hitungan detik. Di akhir hari, saldo tiap akun sudah bergerak
              tanpa Anda menjumlahkan apa pun, dan angkanya tinggal dicocokkan dengan uang di
              laci.
            </p>
          </Reveal>
        </div>
      </section>

      <FaqSection
        items={faq}
        judul="Pertanyaan seputar keuangan bengkel"
        deskripsi="Punya cara pembukuan sendiri yang sudah berjalan? Ceritakan lewat WhatsApp, kami bantu sesuaikan."
      />

      <TautanTerkait
        paths={['/aplikasi-kasir-bengkel', '/aplikasi-bengkel-multi-cabang', '/aplikasi-bengkel-mobil']}
        judul="Halaman lain yang mungkin Anda butuhkan"
      />
    </MarketingShell>
  );
}
