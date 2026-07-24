import type { Metadata } from 'next';
import {
  CalendarDaysIcon,
  DevicePhoneMobileIcon,
  MapPinIcon,
  QrCodeIcon,
  SpeakerWaveIcon,
  TicketIcon,
  TvIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';

import MarketingShell from '@/components/landing/MarketingShell';
import MarketingHero from '@/components/landing/MarketingHero';
import FaqSection from '@/components/landing/FaqSection';
import TautanTerkait from '@/components/landing/TautanTerkait';
import Reveal from '@/components/landing/Reveal';
import QueuePreview from '@/components/landing/QueuePreview';
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildWebPageJsonLd,
  jsonLdGraph,
  judulSeo,
  type FaqItem,
} from '@/lib/seo';

const PATH = '/antrian-online-bengkel';
const JUDUL = 'Antrian Online Bengkel';
const DESKRIPSI =
  'Sistem antrian online bengkel: pelanggan booking dari HP, check-in dengan scan QR, dan memantau nomor antrian dari mana saja. Layar ruang tunggu memanggil otomatis dengan suara.';

export const metadata: Metadata = {
  title: judulSeo('Antrian Online Bengkel & Display Layar Ruang Tunggu'),
  description: DESKRIPSI,
  alternates: { canonical: PATH },
  openGraph: { title: judulSeo(JUDUL), description: DESKRIPSI, url: PATH },
};

/** Alur lengkap dari pelanggan memesan sampai dipanggil ke loket. */
const alur = [
  {
    icon: CalendarDaysIcon,
    tahap: 'Sebelum datang',
    judul: 'Pelanggan memesan slot dari rumah',
    desc: 'Lewat aplikasi, pelanggan memilih cabang dan tanggal. Jumlah slot dibatasi kuota harian yang Anda tentukan, dan tanggal libur otomatis tertutup mengikuti jadwal operasional cabang.',
  },
  {
    icon: QrCodeIcon,
    tahap: 'Saat tiba',
    judul: 'Check-in dengan memindai QR di meja depan',
    desc: 'Pelanggan memindai kode QR milik cabang tersebut. Lokasinya diverifikasi lewat GPS, jadi tidak bisa check-in dari rumah lalu datang satu jam kemudian sambil menahan nomor.',
  },
  {
    icon: TicketIcon,
    tahap: 'Dapat nomor',
    judul: 'Tiket antrian terbit dengan nomor urut hari itu',
    desc: 'Nomor dibuat berurutan dan disetel ulang tiap hari per cabang. Pelanggan yang datang langsung tanpa memesan juga dibuatkan tiket oleh kasir, jadi keduanya masuk satu urutan yang sama.',
  },
  {
    icon: DevicePhoneMobileIcon,
    tahap: 'Sambil menunggu',
    judul: 'Antrian dipantau dari ponsel',
    desc: 'Yang terlihat di HP pelanggan: nomor mereka, sisa berapa orang di depan, dan perkiraan menit sampai dipanggil. Mereka bisa menunggu sambil sarapan, tidak harus duduk di bengkel.',
  },
  {
    icon: SpeakerWaveIcon,
    tahap: 'Dipanggil',
    judul: 'Layar berubah dan suara memanggil',
    desc: 'Saat kasir memanggil, layar TV menampilkan nomor di loket yang bersangkutan dan pengumuman suara berbunyi otomatis. Kalau pelanggan tidak muncul, panggilan bisa diulang.',
  },
];

const displayTv = [
  {
    icon: TvIcon,
    judul: 'Cukup TV atau monitor bekas',
    desc: 'Sambungkan mini PC atau laptop lama ke TV, buka halaman display, dan biarkan menyala. Tidak ada perangkat khusus yang perlu dibeli.',
  },
  {
    icon: SpeakerWaveIcon,
    judul: 'Panggilan suara otomatis',
    desc: 'Nomor dieja per digit lalu disebutkan nomor loketnya. Staf tidak perlu berteriak, dan pelanggan tidak perlu terus menatap layar.',
  },
  {
    icon: MapPinIcon,
    judul: 'Satu layar untuk satu cabang',
    desc: 'Layar terkunci pada cabang tempat akunnya terdaftar, sehingga cabang lain tidak pernah tampil salah tempat.',
  },
  {
    icon: UserGroupIcon,
    judul: 'Beberapa loket sekaligus',
    desc: 'Kalau Anda punya lebih dari satu meja layanan, tiap loket punya kartunya sendiri di layar lengkap dengan nomor yang sedang dilayani.',
  },
];

/** Ilustrasi hitungan, ditandai jelas sebagai contoh — bukan klaim hasil. */
const hitungan = [
  { label: 'Pelanggan per hari', nilai: '35 unit' },
  { label: 'Waktu terbuang menanyakan giliran', nilai: '±2 menit/orang' },
  { label: 'Total waktu staf per hari', nilai: '±70 menit' },
  { label: 'Sebulan (26 hari kerja)', nilai: '±30 jam' },
];

const faq: FaqItem[] = [
  {
    q: 'Apa bedanya antrian online dengan nomor antrian kertas biasa?',
    a: 'Nomor kertas hanya berguna di dalam ruang tunggu. Dengan antrian online, nomor yang sama juga terlihat di ponsel pelanggan lengkap dengan sisa antrian dan perkiraan waktunya, sehingga mereka tidak harus menunggu di tempat. Bagi bengkel, semua tiket tercatat sehingga bisa ditelusuri kembali.',
  },
  {
    q: 'Kalau pelanggan datang tanpa memesan lebih dulu?',
    a: 'Tetap dilayani. Kasir membuatkan tiket antrian di tempat dan tiket itu masuk ke urutan yang sama dengan pemesan online. Anda bahkan bisa memisahkan kuota harian antara jalur online dan jalur datang langsung, termasuk mengatur agar satu hari khusus melayani yang datang langsung.',
  },
  {
    q: 'Kenapa check-in perlu scan QR dan lokasi GPS?',
    a: 'Supaya nomor antrian hanya terbit ketika pelanggan benar-benar sudah sampai di bengkel. Tanpa itu, orang bisa check-in dari jauh dan menahan slot, sementara pelanggan yang sudah menunggu di tempat harus mengalah.',
  },
  {
    q: 'Apakah layar antrian butuh internet terus-menerus?',
    a: 'Ya, karena layar menerima perubahan status secara langsung dari sistem. Kalau koneksi sempat putus, layar otomatis mencoba menyambung ulang dan menarik kembali data antrian hari itu, jadi tidak ada nomor yang terlewat setelah sambungan pulih.',
  },
  {
    q: 'Bagaimana kalau ada pekerjaan yang belum selesai sampai bengkel tutup?',
    a: 'Tiket yang masih berjalan bisa ditutup pada tanggal aslinya dan diterbitkan ulang untuk hari berikutnya dengan nomor baru. Riwayat hari sebelumnya tetap utuh, jadi laporan harian tidak jadi kacau.',
  },
  {
    q: 'Suara panggilannya memakai bahasa Indonesia?',
    a: 'Ya. Pengumuman dirangkai dari rekaman suara berbahasa Indonesia — nomor antrian dieja per angka lalu disebutkan nomor loketnya. Perlu diingat, suara baru aktif setelah tombol pengaktifan ditekan sekali tiap kali halaman layar dibuka ulang, karena browser melarang pemutaran suara otomatis.',
  },
  {
    q: 'Berapa loket yang bisa ditampilkan sekaligus?',
    a: 'Tidak dibatasi jumlah tertentu. Loket yang muncul di layar adalah loket yang benar-benar dipakai hari itu, sehingga tampilan tidak penuh oleh meja yang sedang kosong.',
  },
];

const jsonLd = jsonLdGraph(
  buildWebPageJsonLd(PATH, JUDUL, DESKRIPSI),
  buildBreadcrumbJsonLd(PATH, JUDUL),
  buildFaqJsonLd(faq, PATH),
);

export default function AntrianOnlineBengkel() {
  return (
    <MarketingShell
      ctaJudul="Ruang tunggu Anda bisa tenang mulai minggu ini"
      ctaDeskripsi="Daftarkan bengkel, atur kuota harian dan loket Anda, lalu sambungkan satu layar ke TV ruang tunggu."
      ctaTombol="Coba Antriannya"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MarketingHero
        badge="Booking · Check-in QR · Layar ruang tunggu"
        judul={
          <>
            Antrian online bengkel yang bisa{' '}
            <span className="text-amber-300">ditinggal menunggu</span>
          </>
        }
        deskripsi="Pelanggan memesan slot dari rumah, memindai QR saat tiba, lalu memantau gilirannya dari ponsel. Di ruang tunggu, layar dan pengumuman suara mengambil alih tugas memanggil."
        poin={[
          'Nomor antrian terlihat di HP pelanggan',
          'Layar TV memanggil otomatis dengan suara',
          'Kuota harian dan jam operasional Anda yang tentukan',
        ]}
        visual={
          <div className="w-full max-w-sm">
            <QueuePreview />
          </div>
        }
      />

      <section className="mx-auto max-w-5xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Dari pelanggan memesan sampai dipanggil ke loket
          </h2>
          <p className="mt-4 text-gray-600">
            Lima tahap, semuanya tercatat, tanpa satu pun buku antrian.
          </p>
        </Reveal>

        <ol className="mt-12 space-y-4">
          {alur.map((a, i) => (
            <Reveal as="li" key={a.judul} delay={i * 70}>
              <div className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-6">
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: 'linear-gradient(to bottom, #293aa1, #135a76)' }}
                >
                  <a.icon className="h-6 w-6 text-amber-300" aria-hidden="true" />
                </span>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#135a76]">
                    {a.tahap}
                  </span>
                  <h3 className="mt-0.5 font-bold text-gray-900">{a.judul}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{a.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Layar antrian untuk ruang tunggu
            </h2>
            <p className="mt-4 leading-relaxed text-gray-600">
              Halaman layar berdiri sendiri dan hanya membaca data — tidak bisa mengubah antrian.
              Jadi aman dibiarkan menyala berhari-hari di ruang tunggu tanpa risiko ada yang
              tersenggol dan berubah.
            </p>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {displayTv.map((d, i) => (
                <Reveal key={d.judul} delay={i * 70}>
                  <div>
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white shadow-sm">
                      <d.icon className="h-5 w-5 text-[#293aa1]" aria-hidden="true" />
                    </span>
                    <h3 className="mt-3 text-sm font-bold text-gray-900">{d.judul}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-gray-600">{d.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="rounded-2xl bg-slate-800 p-2.5 shadow-2xl sm:p-3">
              <QueuePreview size="lg" />
            </div>
            <div className="mx-auto h-4 w-16 bg-slate-700" aria-hidden="true" />
            <div className="mx-auto h-2 w-40 rounded-b-xl bg-slate-700" aria-hidden="true" />
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-20 sm:px-6 lg:py-24">
        <Reveal className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Berapa waktu yang habis untuk menjawab &ldquo;saya nomor berapa?&rdquo;
          </h2>
          <p className="mt-4 text-gray-600">
            Contoh hitungan untuk bengkel dengan 35 pelanggan sehari. Silakan ganti dengan angka
            bengkel Anda sendiri.
          </p>
        </Reveal>

        <Reveal delay={100} className="mt-10">
          <dl className="grid gap-px overflow-hidden rounded-2xl bg-gray-200 ring-1 ring-gray-200 sm:grid-cols-2 lg:grid-cols-4">
            {hitungan.map((h) => (
              <div key={h.label} className="bg-white px-5 py-6 text-center">
                <dd className="text-xl font-extrabold text-[#293aa1]">{h.nilai}</dd>
                <dt className="mt-1 text-xs leading-snug text-gray-500">{h.label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-center text-xs text-gray-400">
            Ilustrasi, bukan janji hasil. Angka nyata tiap bengkel berbeda.
          </p>
        </Reveal>
      </section>

      <FaqSection
        items={faq}
        judul="Pertanyaan seputar antrian online"
        deskripsi="Ingin melihat langsung layarnya bekerja? Minta demo lewat WhatsApp."
      />

      <TautanTerkait
        paths={['/aplikasi-bengkel-motor', '/aplikasi-bengkel-mobil', '/aplikasi-bengkel-multi-cabang']}
        judul="Halaman lain yang mungkin Anda butuhkan"
      />
    </MarketingShell>
  );
}
