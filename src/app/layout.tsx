import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from '@/contexts/AuthContext';
import { SuperAdminProvider } from '@/contexts/SuperAdminContext';
import { AppToaster } from '@/components/Toast';
import SessionProvider from '@/components/SessionProvider';
import AuthGate from '@/components/AuthGate';
import {
  SITE_URL,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_DESCRIPTION,
  WA_SALES,
  EMAIL_SALES,
} from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE} | Aplikasi Manajemen Bengkel`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // Sengaja tanpa `keywords`. Google berhenti memakai <meta name="keywords">
  // sejak 2009 dan mengabaikannya sepenuhnya, jadi tag itu nol manfaat —
  // sementara isinya memamerkan daftar kata kunci yang kita incar ke siapa pun
  // yang membuka view-source. Kata kunci diperjuangkan lewat judul, deskripsi,
  // dan isi halaman, bukan lewat tag ini.
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    // Gambar OG dibangkitkan oleh app/opengraph-image.tsx (1200×630).
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  // Izinkan Google menampilkan pratinjau gambar besar & cuplikan teks panjang —
  // syarat agar hasil pencarian tampil kaya (rich result).
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  // Sengaja TIDAK ada field `icons`. Mendeklarasikannya di sini menimpa
  // konvensi file Next (app/favicon.ico + app/icon.png) — dan '/logo.png'
  // berukuran 800×590 alias tidak persegi, sementara Google mensyaratkan
  // favicon berbentuk persegi. Akibatnya hasil pencarian jatuh ke ikon bola
  // dunia generik. Biarkan Next yang mendeklarasikan icon.png (512×512).
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#293aa1',
  width: 'device-width',
  initialScale: 1,
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: SITE_TAGLINE,
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
      description: SITE_DESCRIPTION,
      areaServed: { '@type': 'Country', name: 'Indonesia' },
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'sales',
          telephone: `+${WA_SALES}`,
          email: EMAIL_SALES,
          availableLanguage: ['id'],
          areaServed: 'ID',
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: 'id-ID',
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#software`,
      name: SITE_NAME,
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Aplikasi Manajemen Bengkel',
      operatingSystem: 'Web, Android, iOS',
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: 'id-ID',
      publisher: { '@id': `${SITE_URL}/#organization` },
      featureList: [
        'Antrian servis & display layar ruang tunggu',
        'Booking dan check-in online lewat aplikasi pelanggan',
        'Kasir servis, penjualan sparepart, dan cetak nota',
        'Kas & bank: arus kas otomatis dan pencatatan manual',
        'Stok sparepart, pembelian supplier, dan retur',
        'Laporan harian, bulanan, tahunan serta performa staf',
        'Multi cabang dengan hak akses per peran',
        'Pengingat servis berkala berbasis kilometer',
      ],
      // Tanpa biaya langganan; pendapatan platform berasal dari fee per transaksi.
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'IDR',
        description:
          'Tanpa biaya langganan bulanan. Platform hanya mengambil fee dari tiap transaksi yang berhasil.',
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased">
        <SessionProvider>
          <AuthProvider>
            <SuperAdminProvider>
              {children}
              {/* Gate verifikasi email global — memblokir semua route bila email belum terverifikasi. */}
              <AuthGate />
            </SuperAdminProvider>
          </AuthProvider>
        </SessionProvider>
        <AppToaster />
      </body>
    </html>
  );
}
