import Link from 'next/link';
import AuthedRedirect from '@/components/AuthedRedirect';
import { SITE_NAME, SITE_TAGLINE } from '@/lib/site';

const fitur = [
  { judul: 'Antrian Servis', desc: 'Kelola antrian kendaraan masuk dan pantau status pengerjaan mekanik secara real-time.' },
  { judul: 'Transaksi & Kasir', desc: 'Catat jasa servis dan penjualan sparepart, cetak nota, dan kelola pembayaran dalam satu alur.' },
  { judul: 'Stok Sparepart', desc: 'Pantau ketersediaan barang, harga, dan supplier agar stok bengkel selalu terkontrol.' },
  { judul: 'Data Pelanggan', desc: 'Simpan riwayat servis pelanggan dan kendaraan untuk layanan yang lebih personal.' },
  { judul: 'Laporan Keuangan', desc: 'Lihat pemasukan, penjualan, dan performa bengkel lewat laporan yang ringkas.' },
  { judul: 'Multi Cabang', desc: 'Kelola beberapa cabang bengkel dari satu akun dengan hak akses per pengguna.' },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-gray-900">
      {/* Redirect user yang sudah login; pengunjung anonim tetap melihat halaman ini. */}
      <AuthedRedirect />

      <header className="flex items-center justify-between max-w-6xl mx-auto px-6 py-5">
        <span className="text-xl font-bold text-blue-700">{SITE_NAME}</span>
        <Link
          href="/login"
          className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Masuk
        </Link>
      </header>

      <section className="max-w-6xl mx-auto px-6 pt-10 pb-16 text-center">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
          {SITE_NAME} — {SITE_TAGLINE}
        </h1>
        <p className="mt-5 text-lg text-gray-600 max-w-2xl mx-auto text-balance">
          Aplikasi manajemen bengkel untuk mengelola antrian servis, transaksi, stok sparepart,
          data pelanggan, dan laporan keuangan bengkel Anda dalam satu sistem.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/login"
            className="rounded-md bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Mulai Sekarang
          </Link>
          <a
            href="#fitur"
            className="rounded-md border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Lihat Fitur
          </a>
        </div>
      </section>

      <section id="fitur" className="bg-gray-50 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-2xl sm:text-3xl font-bold text-center">
            Fitur {SITE_NAME}
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fitur.map((f) => (
              <div key={f.judul} className="rounded-xl border border-gray-200 bg-white p-6">
                <h3 className="text-lg font-semibold text-blue-700">{f.judul}</h3>
                <p className="mt-2 text-sm text-gray-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 text-center">
        <h2 className="text-2xl sm:text-3xl font-bold">Siap mengelola bengkel lebih rapi?</h2>
        <p className="mt-3 text-gray-600">
          Kelola operasional bengkel Anda bersama {SITE_NAME}.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-md bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Masuk ke {SITE_NAME}
        </Link>
      </section>

      <footer className="border-t border-gray-200 py-8 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} {SITE_NAME} — {SITE_TAGLINE}
      </footer>
    </main>
  );
}
