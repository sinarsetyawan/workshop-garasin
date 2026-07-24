import { ImageResponse } from 'next/og';
import { SITE_NAME, SITE_TAGLINE } from '@/lib/site';

/**
 * Gambar pratinjau saat link dibagikan di WhatsApp, Facebook, X, dan LinkedIn.
 * Dibangkitkan saat build sehingga tidak perlu menyiapkan file gambar manual.
 * Next.js otomatis memakai file ini untuk og:image dan twitter:image.
 */

export const alt = `${SITE_NAME} — ${SITE_TAGLINE} · Aplikasi Manajemen Bengkel`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: 'linear-gradient(135deg, #293aa1 0%, #135a76 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignSelf: 'flex-start',
            padding: '10px 22px',
            borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.3)',
            fontSize: 24,
            color: '#fcd34d',
          }}
        >
          {SITE_NAME} · {SITE_TAGLINE}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 36,
            fontSize: 76,
            fontWeight: 800,
            lineHeight: 1.1,
          }}
        >
          <span>Bengkel rapi dari meja kasir</span>
          <span style={{ color: '#fcd34d' }}>sampai buku kas</span>
        </div>

        <div style={{ marginTop: 32, fontSize: 30, color: 'rgba(219,234,254,0.9)', display: 'flex' }}>
          Antrian · Kasir · Stok · Arus Kas · Aplikasi Pelanggan
        </div>

        <div
          style={{
            marginTop: 48,
            display: 'flex',
            gap: 16,
            fontSize: 24,
            color: 'rgba(219,234,254,0.75)',
          }}
        >
          <span>Tanpa biaya bulanan</span>
          <span>·</span>
          <span>Multi cabang</span>
          <span>·</span>
          <span>Booking &amp; antrian online</span>
        </div>
      </div>
    ),
    size,
  );
}
