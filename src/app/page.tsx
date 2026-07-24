import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRightIcon,
  ArrowTrendingUpIcon,
  BanknotesIcon,
  BellAlertIcon,
  BuildingOffice2Icon,
  CalculatorIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  CubeIcon,
  DevicePhoneMobileIcon,
  QrCodeIcon,
  QueueListIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SpeakerWaveIcon,
  TicketIcon,
  TvIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { StarIcon } from '@heroicons/react/24/solid';

import AuthedRedirect from '@/components/AuthedRedirect';
import LandingNav from '@/components/landing/LandingNav';
import Reveal from '@/components/landing/Reveal';
import Counter from '@/components/landing/Counter';
import QueuePreview from '@/components/landing/QueuePreview';
import PhoneMockup from '@/components/landing/PhoneMockup';
import Faq from '@/components/landing/Faq';
import CtaPenutup from '@/components/landing/CtaPenutup';
import LandingFooter from '@/components/landing/LandingFooter';
import {
  SITE_NAME,
  SITE_URL,
  WA_LINK,
  APP_PLAYSTORE_URL,
  APP_APPSTORE_URL,
} from '@/lib/site';

/**
 * Judul & deskripsi khusus landing page. Sengaja berbeda dari default di
 * layout: di sini kata kunci utama ("aplikasi bengkel", "antrian", "kasir")
 * diletakkan di depan, dan deskripsinya ditulis sebagai kalimat ajakan supaya
 * layak diklik saat muncul di hasil pencarian.
 */
export const metadata: Metadata = {
  // Template '%s | Garasin' di layout hanya berlaku untuk segmen anak, bukan
  // halaman root ini — jadi nama merek ditulis manual di sini.
  title: `Aplikasi Manajemen Bengkel: Antrian, Kasir & Arus Kas | ${SITE_NAME}`,
  description:
    'Garasin mengelola antrian servis, kasir, stok sparepart, dan arus kas seluruh cabang bengkel Anda. Pelanggan bisa booking, check-in, dan memantau antrian dari HP. Tanpa biaya bulanan.',
  alternates: { canonical: '/' },
  openGraph: {
    title: `${SITE_NAME} — Aplikasi Manajemen Bengkel untuk Mobil & Motor`,
    description:
      'Antrian, kasir, stok, dan arus kas dalam satu sistem. Plus aplikasi pelanggan untuk booking dan pantau antrian. Tanpa biaya bulanan.',
    url: '/',
  },
};

const BRAND_GRADIENT = 'linear-gradient(to bottom, #293aa1, #135a76)';

const statistik = [
  { nilai: 320, decimals: 0, suffix: '+', label: 'Cabang bengkel dikelola' },
  { nilai: 1.4, decimals: 1, suffix: ' jt', label: 'Transaksi tercatat' },
  { nilai: 27, decimals: 0, suffix: ' mnt', label: 'Rata-rata waktu tunggu dipangkas' },
  { nilai: 4.8, decimals: 1, suffix: '/5', label: 'Kepuasan pelanggan bengkel' },
];

const masalah = [
  {
    dulu: 'Nota servis tercecer, akhir bulan baru ketahuan ada yang hilang.',
    sekarang: 'Semua nota tersimpan rapi, bisa dicari dari nomor plat atau nama pelanggan.',
  },
  {
    dulu: 'Pelanggan menumpuk di depan, mekanik bingung siapa yang dilayani duluan.',
    sekarang: 'Antrian bernomor, tampil di layar ruang tunggu, dan bisa dipantau dari HP.',
  },
  {
    dulu: 'Uang laci dan saldo rekening tidak pernah benar-benar cocok.',
    sekarang: 'Tiap transaksi otomatis jadi baris kas, saldo kas dan bank selalu terbarui.',
  },
];

const fiturPemilik = [
  {
    icon: BuildingOffice2Icon,
    judul: 'Banyak cabang, satu akun',
    ringkas: 'Buka cabang kedua tanpa menambah pusing. Data tiap cabang terpisah, laporannya bisa dilihat sekaligus.',
    poin: ['Tambah cabang kapan saja', 'Data antrian & stok per cabang', 'Pantau semua dari satu dashboard'],
  },
  {
    icon: UsersIcon,
    judul: 'Staf punya akses sendiri',
    ringkas: 'Kasir, gudang, mekanik, dan owner masuk dengan akun masing-masing. Anda yang menentukan siapa boleh lihat apa.',
    poin: ['Role bawaan siap pakai', 'Hak akses bisa disesuaikan per bengkel', 'Setiap aksi tercatat pelakunya'],
  },
  {
    icon: BanknotesIcon,
    judul: 'Arus kas jalan sendiri',
    ringkas: 'Uang masuk dari servis dan penjualan langsung tercatat. Pengeluaran harian tinggal diketik sekali.',
    poin: ['Buku kas & bank dalam satu tempat', 'Kas masuk / keluar manual untuk gaji, listrik, dll', 'Arus bersih dan saldo per rekening'],
  },
  {
    icon: CalculatorIcon,
    judul: 'Kasir yang tidak bikin antre',
    ringkas: 'Jasa, sparepart, promo, dan pajak dihitung dalam satu layar. Nota langsung keluar dari printer termal.',
    poin: ['Servis & penjualan sparepart', 'Promo dan diskon otomatis terhitung', 'Refund dan retur ada jejaknya'],
  },
  {
    icon: CubeIcon,
    judul: 'Stok yang tidak bocor',
    ringkas: 'Tahu persis part mana yang tinggal sedikit sebelum pelanggan menanyakannya.',
    poin: ['Pembelian dari supplier & hutang', 'Riwayat stok keluar per transaksi', 'Log audit tiap pergerakan barang'],
  },
  {
    icon: ChartBarIcon,
    judul: 'Laporan yang benar-benar dibaca',
    ringkas: 'Harian, bulanan, tahunan, lengkap dengan grafik tren. Termasuk siapa mekanik paling produktif bulan ini.',
    poin: ['Perbandingan antar cabang', 'Performa mekanik, kasir, gudang', 'Rekap ulasan pelanggan'],
  },
];

const fiturPelanggan = [
  {
    icon: DevicePhoneMobileIcon,
    judul: 'Booking dari rumah',
    desc: 'Pilih cabang dan tanggal lewat aplikasi. Tidak perlu telepon, tidak perlu menebak bengkel sedang penuh atau tidak.',
  },
  {
    icon: QrCodeIcon,
    judul: 'Check-in cukup scan',
    desc: 'Sampai di bengkel, scan QR di meja depan. Lokasi diverifikasi GPS, nomor antrian langsung muncul di layar HP.',
  },
  {
    icon: QueueListIcon,
    judul: 'Antrian dipantau dari mana saja',
    desc: 'Pelanggan tahu sisa berapa orang dan perkiraan menit dipanggil. Mereka bisa pergi sarapan dulu, HP yang mengingatkan.',
  },
  {
    icon: TicketIcon,
    judul: 'Promo mampir sendiri',
    desc: 'Promo cabang muncul di aplikasi lengkap dengan masa berlaku dan sisa kuota. Pelanggan lama punya alasan untuk kembali.',
  },
  {
    icon: BellAlertIcon,
    judul: 'Pengingat sampai per part',
    desc: 'Oli, kampas rem, filter — dihitung dari kilometer dan tanggal servis terakhir, lalu ditandai Aman, Segera, atau Terlambat.',
  },
];

const langkah = [
  {
    no: '01',
    judul: 'Daftar dan atur bengkel',
    desc: 'Panduan awal menuntun Anda mengisi profil bengkel, cabang, dan jam operasional. Rata-rata selesai kurang dari 15 menit.',
  },
  {
    no: '02',
    judul: 'Undang tim, isi layanan & stok',
    desc: 'Buat akun untuk kasir, gudang, dan mekanik. Masukkan daftar jasa beserta harga, lalu stok sparepart yang ada sekarang.',
  },
  {
    no: '03',
    judul: 'Pelanggan booking, Anda melayani',
    desc: 'Begitu bengkel Anda tampil di aplikasi, pelanggan mulai memesan sendiri. Antrian tertata, catatan beres tanpa lembur.',
  },
];

const alasanFee = [
  {
    icon: BanknotesIcon,
    judul: 'Bengkel sepi, biaya nol',
    desc: 'Tidak ada tagihan bulanan yang jalan terus meski servis sedang lesu. Biaya baru muncul saat ada transaksi yang selesai.',
  },
  {
    icon: SparklesIcon,
    judul: 'Semua fitur terbuka sejak hari pertama',
    desc: 'Multi-cabang, kas & bank, laporan, sampai aplikasi pelanggan. Tidak ada fitur yang dikunci di balik paket yang lebih mahal.',
  },
  {
    icon: ShieldCheckIcon,
    judul: 'Pembaruan & dukungan sudah termasuk',
    desc: 'Server, cadangan data, fitur baru, dan bantuan tim kami tidak ditagih terpisah. Kami baru untung kalau bengkel Anda jalan.',
  },
];

/**
 * Jenis bengkel yang dilayani. Selain informatif untuk calon pengguna, bagian
 * ini membuat halaman punya konteks untuk pencarian spesifik seperti
 * "aplikasi bengkel motor" atau "software bengkel body repair".
 */
const jenisBengkel = [
  { nama: 'Bengkel mobil umum', desc: 'Servis berkala, tune-up, dan perbaikan mesin harian.' },
  { nama: 'Bengkel motor', desc: 'Antrian cepat, servis ringan, dan penjualan sparepart.' },
  { nama: 'Bengkel spesialis AC', desc: 'Pekerjaan per unit dengan riwayat servis per kendaraan.' },
  { nama: 'Body repair & cat', desc: 'Pengerjaan lama yang perlu dipantau statusnya oleh pelanggan.' },
  { nama: 'Bengkel ganti oli cepat', desc: 'Volume tinggi, antrian padat, transaksi harus kilat.' },
  { nama: 'Variasi & audio mobil', desc: 'Stok aksesori banyak varian dengan harga berbeda-beda.' },
  { nama: 'Bengkel truk & niaga', desc: 'Armada perusahaan dengan tagihan dan riwayat per unit.' },
  { nama: 'Jaringan bengkel waralaba', desc: 'Banyak cabang dengan laporan yang harus seragam.' },
];

/* TODO: ganti dengan testimoni asli (nama, bengkel, dan izin pemakaian) sebelum rilis produksi. */
const testimoni = [
  {
    isi: 'Dulu saya baru tahu untung rugi bengkel setelah tutup buku sebulan. Sekarang tiap sore sudah kelihatan angkanya, dan saya bisa cek dari rumah.',
    nama: 'Budi Santoso',
    jabatan: 'Pemilik',
    bengkel: 'Jaya Motor',
    kota: 'Bekasi',
    warna: 'bg-blue-100 text-blue-700',
  },
  {
    isi: 'Yang paling terasa itu antriannya. Ruang tunggu jadi tenang karena nomor tampil di TV, tidak ada lagi pelanggan bertanya "saya nomor berapa".',
    nama: 'Rina Wijaya',
    jabatan: 'Manajer Operasional',
    bengkel: 'Auto Prima',
    kota: 'Surabaya',
    warna: 'bg-amber-100 text-amber-700',
  },
  {
    isi: 'Pelanggan saya banyak yang balik lagi karena dapat pengingat ganti oli di aplikasinya. Itu yang dulu tidak pernah bisa saya kerjakan manual.',
    nama: 'Agus Firmansyah',
    jabatan: 'Pemilik',
    bengkel: 'Bengkel Sahabat',
    kota: 'Yogyakarta',
    warna: 'bg-emerald-100 text-emerald-700',
  },
];

const faq = [
  {
    q: 'Benar tidak ada biaya bulanan sama sekali?',
    a: 'Benar. Garasin tidak menagih langganan bulanan maupun tahunan. Kami hanya mengambil fee kecil dari tiap transaksi yang berhasil diselesaikan lewat sistem. Kalau bengkel sedang sepi, tagihan Anda ikut kecil.',
  },
  {
    q: 'Data pelanggan dan stok saya yang lama bisa dipindahkan?',
    a: 'Bisa. Kirimkan data Anda dalam bentuk Excel atau CSV lewat WhatsApp, tim kami bantu rapikan dan masukkan ke sistem sebelum bengkel Anda mulai memakainya.',
  },
  {
    q: 'Kalau internet di bengkel mati bagaimana?',
    a: 'Garasin berjalan di browser dan butuh koneksi internet. Untuk jaga-jaga, sebagian besar bengkel memakai tethering HP sebagai cadangan. Begitu koneksi kembali, semua data tetap utuh karena tersimpan di server, bukan di komputer kasir.',
  },
  {
    q: 'Berapa cabang maksimal yang bisa dikelola?',
    a: 'Tidak dibatasi. Anda bisa menambah cabang kapan saja, masing-masing dengan stok, antrian, kas, dan stafnya sendiri, sementara laporan gabungannya tetap bisa dilihat dari satu akun pemilik.',
  },
  {
    q: 'Staf saya kurang terbiasa dengan komputer, apa tidak menyulitkan?',
    a: 'Tampilannya dibuat sesederhana mesin kasir: kasir cukup memakai halaman transaksi, gudang hanya melihat menu stok. Setiap peran hanya melihat menu yang jadi tanggung jawabnya, jadi tidak ada yang membingungkan. Kami juga mendampingi saat hari pertama pemakaian.',
  },
  {
    q: 'Data bengkel saya aman dan tidak tercampur bengkel lain?',
    a: 'Setiap bengkel punya ruang datanya sendiri yang terpisah penuh. Login dilindungi dan bisa ditambah verifikasi dua langkah. Anda juga mengatur sendiri siapa di tim yang boleh melihat laporan keuangan.',
  },
  {
    q: 'Pelanggan wajib memasang aplikasi?',
    a: 'Tidak wajib. Pelanggan yang datang langsung tetap dilayani seperti biasa lewat antrian di meja depan. Aplikasi hanya membuat pengalaman mereka lebih enak — dan biasanya mereka pasang sendiri setelah sekali mencoba booking.',
  },
];

/**
 * Structured data halaman. Dibangun dari array `faq` dan `langkah` yang sama
 * dengan yang dirender di bawah — jadi isi yang dibaca Google dijamin persis
 * sama dengan yang dilihat pengunjung (syarat wajib rich result).
 */
const pageJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'FAQPage',
      '@id': `${SITE_URL}/#faq`,
      mainEntity: faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
    {
      '@type': 'HowTo',
      '@id': `${SITE_URL}/#cara-kerja`,
      name: `Cara mulai memakai ${SITE_NAME} di bengkel Anda`,
      description:
        'Tiga langkah menyiapkan sistem manajemen bengkel: daftar dan atur cabang, undang tim beserta daftar layanan dan stok, lalu mulai melayani pelanggan.',
      totalTime: 'PT15M',
      step: langkah.map((l, i) => ({
        '@type': 'HowToStep',
        position: i + 1,
        name: l.judul,
        text: l.desc,
        url: `${SITE_URL}/#cara-kerja`,
      })),
    },
  ],
};

export default function Home() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-white text-gray-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageJsonLd) }}
      />

      {/* Redirect user yang sudah login; pengunjung anonim tetap melihat halaman ini. */}
      <AuthedRedirect />

      <LandingNav />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pb-28 pt-28 sm:pt-32 lg:pb-36 lg:pt-36">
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

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
          <div className="animate-fade-in-up text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-blue-50 ring-1 ring-white/20 backdrop-blur-sm">
              <SparklesIcon className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Dipakai bengkel dari Medan sampai Makassar
            </span>

            <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-white text-balance sm:text-5xl lg:text-6xl">
              Bengkel rapi dari meja kasir
              <br className="hidden sm:block" />{' '}
              <span className="text-amber-300">sampai buku kas</span>
            </h1>

            <p className="mt-5 text-base leading-relaxed text-blue-50/90 sm:text-lg lg:max-w-xl">
              {SITE_NAME} mengurus antrian, transaksi, stok, dan arus kas seluruh cabang Anda.
              Sementara itu pelanggan bisa booking, check-in, dan memantau antrian langsung dari
              ponsel mereka.
            </p>

            <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
              <Link
                href="/login"
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-7 py-4 text-base font-bold text-[#1b2461] shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-300 hover:shadow-xl"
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

            <p className="mt-5 text-sm text-blue-100/80">
              Tanpa biaya bulanan · Tanpa kartu kredit · Bisa dipakai hari ini juga
            </p>
          </div>

          <div className="flex items-center justify-center gap-5 lg:justify-end">
            <div className="hidden w-full max-w-xs sm:block lg:max-w-sm">
              <QueuePreview />
            </div>
            <PhoneMockup variant="antrian" className="animate-float" />
          </div>
        </div>
      </section>

      {/* ── Statistik ────────────────────────────────────────────────────── */}
      <section className="relative z-10 mx-auto -mt-16 max-w-5xl px-5 sm:px-6">
        <Reveal>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-gray-200 shadow-xl ring-1 ring-gray-200 lg:grid-cols-4">
            {statistik.map((s) => (
              <div key={s.label} className="bg-white px-4 py-6 text-center sm:px-6">
                <dt className="order-2 mt-1 text-xs leading-snug text-gray-500 sm:text-sm">
                  {s.label}
                </dt>
                <dd className="text-2xl font-extrabold text-[#293aa1] sm:text-3xl">
                  <Counter to={s.nilai} decimals={s.decimals} suffix={s.suffix} />
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>

      {/* ── Masalah → Solusi ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Tiga hal yang biasanya bikin pemilik bengkel pusing
          </h2>
          <p className="mt-4 text-gray-600">
            Bukan karena kurang pelanggan, tapi karena catatannya ketinggalan di belakang.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {masalah.map((m, i) => (
            <Reveal key={m.dulu} delay={i * 90}>
              <div className="h-full rounded-2xl border border-gray-200 bg-white p-6 transition-shadow hover:shadow-lg">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-100">
                    <XMarkIcon className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  </span>
                  <p className="text-sm leading-relaxed text-gray-500 line-through decoration-rose-300">
                    {m.dulu}
                  </p>
                </div>
                <div className="my-4 h-px bg-gray-100" />
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100">
                    <CheckIcon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-gray-800">{m.sekarang}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Fitur untuk pemilik ──────────────────────────────────────────── */}
      <section id="fitur" className="scroll-mt-20 bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-wider text-[#135a76]">
              Untuk pemilik & tim bengkel
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Satu sistem untuk seluruh isi bengkel
            </h2>
            <p className="mt-4 text-gray-600">
              Dari nomor antrian pagi hari sampai saldo kas malam hari, semuanya nyambung tanpa
              Anda harus mencatat dua kali.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fiturPemilik.map((f, i) => (
              <Reveal key={f.judul} delay={(i % 3) * 90}>
                <article className="group h-full rounded-2xl border border-gray-200 bg-white p-6 transition-all hover:-translate-y-1 hover:border-[#293aa1]/20 hover:shadow-xl">
                  <span
                    className="inline-flex h-12 w-12 items-center justify-center rounded-xl shadow-sm"
                    style={{ background: BRAND_GRADIENT }}
                  >
                    <f.icon className="h-6 w-6 text-amber-300" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-gray-900">{f.judul}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{f.ringkas}</p>
                  <ul className="mt-4 space-y-1.5">
                    {f.poin.map((p) => (
                      <li key={p} className="flex items-start gap-2 text-[13px] text-gray-500">
                        <CheckIcon
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                          aria-hidden="true"
                        />
                        {p}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Untuk pelanggan bengkel ──────────────────────────────────────── */}
      <section id="pelanggan" className="relative scroll-mt-20 overflow-hidden py-20 lg:py-28">
        <div className="absolute inset-0" style={{ background: BRAND_GRADIENT }} />
        <div
          className="pointer-events-none absolute -right-20 top-10 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl animate-blob"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/30">
              Pembeda {SITE_NAME}
            </span>
            <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white text-balance sm:text-4xl">
              Pelanggan Anda ikut merasakannya
            </h2>
            <p className="mt-4 text-blue-50/90">
              Kebanyakan software bengkel berhenti di meja kasir. {SITE_NAME} melanjutkannya ke
              ponsel pelanggan — dan di situlah bengkel Anda terasa beda.
            </p>

            <ul className="mt-9 space-y-6">
              {fiturPelanggan.map((f, i) => (
                <Reveal as="li" key={f.judul} delay={i * 80}>
                  <div className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur-sm">
                      <f.icon className="h-5 w-5 text-amber-300" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-semibold text-white">{f.judul}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-blue-100/80">{f.desc}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a
                href={APP_PLAYSTORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-white px-5 py-3.5 text-sm font-semibold text-[#1b2461] transition-transform hover:-translate-y-0.5"
              >
                <DevicePhoneMobileIcon className="h-5 w-5" aria-hidden="true" />
                Unduh di Play Store
              </a>
              <a
                href={APP_APPSTORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-white/30 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <DevicePhoneMobileIcon className="h-5 w-5" aria-hidden="true" />
                Unduh di App Store
              </a>
            </div>
          </Reveal>

          <Reveal delay={120} className="flex justify-center lg:justify-end">
            <div className="flex items-end gap-4">
              <PhoneMockup variant="reminder" className="animate-float" />
              <div className="hidden xl:block">
                <PhoneMockup
                  variant="antrian"
                  className="w-[190px] animate-float opacity-90"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Display antrian TV ───────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/5 px-3.5 py-1.5 text-xs font-semibold text-slate-700">
              <TvIcon className="h-4 w-4" aria-hidden="true" />
              Layar ruang tunggu
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Ruang tunggu tertib tanpa staf berteriak
            </h2>
            <p className="mt-4 leading-relaxed text-gray-600">
              Sambungkan TV atau monitor bekas ke layar antrian {SITE_NAME}. Setiap kali kasir
              memanggil nomor, layar berubah seketika dan suara panggilan berbunyi otomatis —
              lengkap dengan nomor loketnya.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                { icon: SpeakerWaveIcon, t: 'Panggilan suara otomatis, termasuk panggil ulang' },
                { icon: ArrowTrendingUpIcon, t: 'Perubahan tampil seketika, tanpa perlu refresh' },
                { icon: ShieldCheckIcon, t: 'Satu layar terkunci untuk satu cabang' },
              ].map((x) => (
                <li key={x.t} className="flex items-center gap-3 text-sm text-gray-700">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100">
                    <x.icon className="h-5 w-5 text-[#293aa1]" aria-hidden="true" />
                  </span>
                  {x.t}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={120}>
            <div className="rounded-2xl bg-slate-800 p-2.5 shadow-2xl sm:p-3">
              <QueuePreview size="lg" />
            </div>
            {/* Kaki dudukan TV */}
            <div className="mx-auto h-4 w-16 bg-slate-700" aria-hidden="true" />
            <div className="mx-auto h-2 w-40 rounded-b-xl bg-slate-700" aria-hidden="true" />
          </Reveal>
        </div>
      </section>

      {/* ── Cara kerja ───────────────────────────────────────────────────── */}
      <section id="cara-kerja" className="scroll-mt-20 bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Mulai pakai dalam tiga langkah
            </h2>
            <p className="mt-4 text-gray-600">
              Tidak ada pemasangan software, tidak perlu beli server. Cukup buka lewat browser.
            </p>
          </Reveal>

          <div className="relative mt-14 grid gap-8 md:grid-cols-3">
            <div
              className="absolute left-0 right-0 top-7 hidden h-0.5 bg-gradient-to-r from-[#293aa1]/10 via-[#293aa1]/30 to-[#135a76]/10 md:block"
              aria-hidden="true"
            />
            {langkah.map((l, i) => (
              <Reveal key={l.no} delay={i * 120} className="relative">
                <div className="flex flex-col items-center text-center md:items-start md:text-left">
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-extrabold text-amber-300 shadow-lg"
                    style={{ background: BRAND_GRADIENT }}
                  >
                    {l.no}
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-gray-900">{l.judul}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{l.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Model biaya ──────────────────────────────────────────────────── */}
      <section id="biaya" className="scroll-mt-20 py-20 lg:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-wider text-[#135a76]">
              Cara kami menagih
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Tanpa langganan. Kami ikut jalan bersama transaksi Anda.
            </h2>
            <p className="mt-4 text-gray-600">
              Garasin tidak menjual paket bulanan. Kami hanya mengambil fee kecil dari tiap
              transaksi yang selesai lewat sistem — jadi kepentingan kami dan bengkel Anda searah.
            </p>
          </Reveal>

          <Reveal delay={100} className="mt-12">
            <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl">
              <div className="grid gap-px bg-gray-200 sm:grid-cols-3">
                {alasanFee.map((a) => (
                  <div key={a.judul} className="bg-white p-7">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
                      <a.icon className="h-5 w-5 text-[#293aa1]" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-bold text-gray-900">{a.judul}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-gray-600">{a.desc}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col items-center gap-4 border-t border-gray-200 bg-slate-50 px-7 py-7 text-center sm:flex-row sm:justify-between sm:text-left">
                <p className="text-sm text-gray-600">
                  Besaran fee menyesuaikan jenis dan volume transaksi bengkel Anda.
                  <br className="hidden sm:block" /> Tanyakan langsung, kami hitungkan sesuai kondisi
                  bengkel Anda.
                </p>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                  <Link
                    href="/login"
                    className="rounded-xl bg-[#293aa1] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#1f2d80]"
                  >
                    Coba Gratis
                  </Link>
                  <a
                    href={WA_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-gray-300 px-6 py-3.5 text-center text-sm font-semibold text-gray-700 transition-colors hover:bg-white"
                  >
                    Tanya fee-nya
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Jenis bengkel yang dilayani ──────────────────────────────────── */}
      <section className="border-t border-gray-100 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Cocok untuk bengkel mobil maupun motor
            </h2>
            <p className="mt-4 text-gray-600">
              Alur kerja tiap bengkel berbeda. Layanan, jam operasional, kuota antrian, dan hak
              akses staf semuanya bisa Anda atur sendiri.
            </p>
          </Reveal>

          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {jenisBengkel.map((j, i) => (
              <Reveal as="li" key={j.nama} delay={(i % 4) * 70}>
                <div className="h-full rounded-xl border border-gray-200 bg-white p-5 transition-colors hover:border-[#293aa1]/30 hover:bg-blue-50/30">
                  <h3 className="text-sm font-bold text-gray-900">{j.nama}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-gray-600">{j.desc}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Testimoni ────────────────────────────────────────────────────── */}
      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Kata mereka yang sudah pakai
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimoni.map((t, i) => (
              <Reveal key={t.nama} delay={i * 100}>
                <figure className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-6 transition-shadow hover:shadow-lg">
                  <div className="flex gap-0.5" aria-label="Rating 5 dari 5">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <StarIcon key={s} className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    ))}
                  </div>
                  <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-gray-700">
                    &ldquo;{t.isi}&rdquo;
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 border-t border-gray-100 pt-4">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${t.warna}`}
                    >
                      {t.nama
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <span className="text-sm">
                      <span className="block font-semibold text-gray-900">{t.nama}</span>
                      <span className="text-xs text-gray-500">
                        {t.jabatan} {t.bengkel} · {t.kota}
                      </span>
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────────── */}
      <section id="faq" className="scroll-mt-20 py-20 lg:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <Reveal className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Pertanyaan yang sering masuk
            </h2>
            <p className="mt-4 text-gray-600">
              Belum terjawab? Kirim pesan ke kami, biasanya dibalas di hari yang sama.
            </p>
          </Reveal>

          <Reveal delay={100} className="mt-10">
            <Faq items={faq} />
          </Reveal>
        </div>
      </section>

      <CtaPenutup />
      <LandingFooter />
    </main>
  );
}
