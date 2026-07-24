import type { Metadata } from 'next';
import {
  ArrowPathIcon,
  BellAlertIcon,
  BoltIcon,
  CubeIcon,
  QueueListIcon,
  TagIcon,
  UsersIcon,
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

const PATH = '/aplikasi-bengkel-motor';
const JUDUL = 'Aplikasi Bengkel Motor';
const DESKRIPSI =
  'Aplikasi bengkel motor untuk servis cepat dan antrian padat: transaksi hitungan detik, stok sparepart terkontrol, dan pengingat servis berkala yang membuat pelanggan kembali.';

export const metadata: Metadata = {
  title: judulSeo('Aplikasi Bengkel Motor — Antrian Padat & Servis Cepat'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/**
 * Sudut pandang halaman ini sengaja berbeda dari halaman bengkel mobil:
 * di sini masalahnya volume tinggi dan margin tipis, bukan nilai transaksi besar.
 */
const masalah = [
  {
    angka: '40+',
    judul: 'unit per hari di jam sibuk',
    desc: 'Sabtu pagi motor datang bersamaan. Tanpa nomor antrian, yang datang belakangan sering dilayani duluan dan pelanggan lama merasa dianggap tidak penting.',
  },
  {
    angka: '20 mnt',
    judul: 'rata-rata satu servis ringan',
    desc: 'Kalau mencatat nota saja butuh lima menit, seperempat waktu kerja habis di administrasi. Pencatatan harus lebih cepat dari pengerjaannya.',
  },
  {
    angka: 'Rp 5rb',
    judul: 'margin tiap busi atau oli',
    desc: 'Margin sparepart motor tipis. Satu item yang hilang tak tercatat menghapus untung dari belasan penjualan lain.',
  },
  {
    angka: '3 bln',
    judul: 'jarak servis rutin',
    desc: 'Pelanggan motor seharusnya kembali tiap tiga bulan. Tanpa pengingat, mereka lupa — lalu pindah ke bengkel yang kebetulan lebih dekat.',
  },
];

const fitur = [
  {
    icon: BoltIcon,
    judul: 'Transaksi selesai secepat servisnya',
    desc: 'Pilih layanan dari katalog yang harganya sudah tersimpan, tambahkan oli atau busi, cetak nota. Tidak perlu mengetik ulang harga tiap kali motor masuk.',
  },
  {
    icon: QueueListIcon,
    judul: 'Nomor antrian menggantikan urutan sesuai teriakan',
    desc: 'Tiap motor masuk mendapat nomor. Nomor tampil di layar ruang tunggu dan berlaku sesuai urutan datang, jadi tidak ada lagi salah paham siapa duluan.',
  },
  {
    icon: CubeIcon,
    judul: 'Oli dan sparepart cepat habis, jadi harus terpantau',
    desc: 'Tiap penjualan langsung mengurangi stok. Anda tahu kapan oli merek tertentu perlu dipesan lagi sebelum kehabisan di tengah akhir pekan yang ramai.',
  },
  {
    icon: BellAlertIcon,
    judul: 'Pengingat servis yang menarik pelanggan balik',
    desc: 'Sistem menghitung dari kilometer dan tanggal servis terakhir, lalu mengirim pengingat ke aplikasi pelanggan. Ini yang mengubah pelanggan sekali datang jadi pelanggan rutin.',
  },
  {
    icon: TagIcon,
    judul: 'Promo untuk mengisi hari sepi',
    desc: 'Buat promo ganti oli untuk hari Selasa-Rabu yang biasanya lengang. Promo muncul di aplikasi pelanggan lengkap dengan masa berlaku dan sisa kuotanya.',
  },
  {
    icon: UsersIcon,
    judul: 'Mekanik cukup diberi akses seperlunya',
    desc: 'Mekanik hanya melihat dashboard dan performanya sendiri, tidak bisa membuka laporan keuangan. Kasir tidak bisa mengubah harga master. Semua diatur per peran.',
  },
];

const perbandingan = [
  { aspek: 'Mencatat servis masuk', manual: 'Tulis di buku, sering terlewat saat ramai', garasin: 'Nomor antrian otomatis, urutan jelas' },
  { aspek: 'Menghitung nota', manual: 'Kalkulator, harga diingat-ingat', garasin: 'Harga dari katalog, total otomatis' },
  { aspek: 'Cek stok oli', manual: 'Cek rak satu per satu', garasin: 'Angka stok terbarui tiap penjualan' },
  { aspek: 'Setoran akhir hari', manual: 'Hitung uang, cocokkan dengan ingatan', garasin: 'Laporan harian sudah tersusun' },
  { aspek: 'Pelanggan kembali', manual: 'Berharap mereka ingat sendiri', garasin: 'Pengingat servis masuk ke HP mereka' },
];

const faq: FaqItem[] = [
  {
    q: 'Bengkel motor saya ramai sekali pagi hari. Sistemnya tidak memperlambat?',
    a: 'Justru sebaliknya, karena harga layanan dan sparepart sudah tersimpan sebagai master data. Kasir tinggal memilih, bukan mengetik ulang. Untuk servis ringan yang itu-itu saja, satu transaksi biasanya selesai dalam hitungan belasan detik.',
  },
  {
    q: 'Kalau pelanggan datang tanpa booking, tetap bisa dilayani?',
    a: 'Bisa. Pelanggan yang datang langsung dibuatkan tiket antrian di tempat oleh kasir. Booking online hanya salah satu jalur masuk, bukan syarat. Anda bahkan bisa mengatur kuota terpisah antara pemesan online dan yang datang langsung.',
  },
  {
    q: 'Bagaimana cara kerja pengingat servis berkala?',
    a: 'Berdasarkan kilometer dan tanggal servis terakhir yang tercatat pada kendaraan, sistem menandai tiap item — misalnya oli mesin atau kampas rem — sebagai Aman, Segera Servis, atau Terlambat. Pelanggan melihatnya di aplikasi dan bisa langsung memesan ulang dari situ.',
  },
  {
    q: 'Saya jual sparepart eceran juga, bukan cuma servis. Terpisah?',
    a: 'Ada menu penjualan tersendiri untuk pembelian sparepart tanpa jasa servis. Stok tetap berkurang dan pendapatannya masuk laporan, tapi tercatat terpisah dari pendapatan jasa sehingga Anda tahu mana yang lebih menguntungkan.',
  },
  {
    q: 'Mekanik saya tidak terbiasa dengan aplikasi. Apa perlu dilatih lama?',
    a: 'Mekanik sebenarnya tidak wajib memegang aplikasi. Yang memakai sistem sehari-hari adalah kasir. Kalau mekanik dibuatkan akun, yang mereka lihat hanya dashboard dan catatan performanya sendiri — tidak ada menu rumit yang perlu dipelajari.',
  },
  {
    q: 'Bengkel kecil dengan dua mekanik, apa tidak kebesaran?',
    a: 'Tidak, karena Anda hanya memakai menu yang dibutuhkan dan tidak membayar langganan. Tanpa transaksi berarti tanpa biaya, sehingga bengkel kecil tidak menanggung ongkos tetap seperti pada software berlangganan.',
  },
];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, JUDUL),
  buildFaqJsonLd(faq, PATH),
);

export default function AplikasiBengkelMotor() {
  return (
    <MarketingShell
      ctaJudul="Sabtu depan antrian bengkel Anda bisa tertib"
      ctaDeskripsi="Daftar hari ini, masukkan daftar layanan dan harga oli Anda, lalu pakai langsung saat jam sibuk berikutnya."
      ctaTombol="Daftar Gratis"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHero
        badge="Untuk bengkel motor harian, ganti oli cepat, dan servis rutin"
        judul={
          <>
            Aplikasi bengkel motor untuk yang{' '}
            <span className="text-amber-300">ramai dan serba cepat</span>
          </>
        }
        deskripsi="Bengkel motor hidup dari volume. Puluhan unit sehari, margin tipis per sparepart, dan pelanggan yang harus diingatkan supaya kembali tiga bulan lagi. Garasin dibuat mengikuti ritme itu."
        poin={[
          'Satu transaksi selesai dalam hitungan detik',
          'Nomor antrian tampil di layar ruang tunggu',
          'Pengingat servis dikirim ke HP pelanggan',
        ]}
        visual={<PhoneMockup variant="reminder" className="animate-float" />}
      />

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Angka-angka yang menentukan untung bengkel motor
          </h2>
          <p className="mt-4 text-gray-600">
            Di bengkel motor, yang menggerus untung biasanya bukan satu masalah besar — tapi
            kebocoran kecil yang terjadi berulang kali setiap hari.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {masalah.map((m, i) => (
            <Reveal key={m.judul} delay={(i % 4) * 80}>
              <div className="h-full rounded-2xl border border-gray-200 bg-white p-6">
                <p className="text-3xl font-extrabold text-[#293aa1]">{m.angka}</p>
                <h3 className="mt-1 text-sm font-bold text-gray-900">{m.judul}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{m.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Dibuat untuk ritme bengkel motor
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

      <section className="mx-auto max-w-5xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Buku tulis vs Garasin, pekerjaan yang sama
          </h2>
          <p className="mt-4 text-gray-600">
            Bukan soal canggih-canggihan. Soal berapa menit yang kembali ke tangan Anda tiap hari.
          </p>
        </Reveal>

        <Reveal delay={100} className="mt-10">
          <div className="overflow-x-auto rounded-2xl border border-gray-200">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Pekerjaan</th>
                  <th className="px-5 py-3.5 font-semibold">Cara manual</th>
                  <th className="px-5 py-3.5 font-semibold text-[#293aa1]">Dengan Garasin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {perbandingan.map((p) => (
                  <tr key={p.aspek}>
                    <td className="px-5 py-4 font-medium text-gray-900">{p.aspek}</td>
                    <td className="px-5 py-4 text-gray-500">{p.manual}</td>
                    <td className="px-5 py-4 font-medium text-gray-800">{p.garasin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>

        <Reveal delay={150} className="mt-6">
          <p className="flex items-start gap-2 text-sm text-gray-500">
            <ArrowPathIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Data lama Anda tidak hilang — kirim daftar sparepart dan pelanggan dalam bentuk Excel,
            tim kami bantu masukkan sebelum bengkel Anda mulai memakainya.
          </p>
        </Reveal>
      </section>

      <FaqSection
        items={faq}
        judul="Pertanyaan pemilik bengkel motor"
        deskripsi="Masih ragu? Tanyakan langsung lewat WhatsApp, tidak perlu janji temu."
      />

      <TautanTerkait
        paths={['/antrian-online-bengkel', '/aplikasi-kasir-bengkel', '/aplikasi-bengkel-mobil']}
        judul="Halaman lain yang mungkin Anda butuhkan"
      />
    </MarketingShell>
  );
}
