'use client';

import { MapPinIcon, PhoneIcon } from '@/components/Icons';
import { type CabangQrData, CABANG_QR_COLORS, QR_BOX_SIZE } from '@/lib/cabang-qr';

interface CabangQrPosterProps {
  data: CabangQrData;
  qrDataUrl: string;
}

function WaveSvg() {
  return (
    <>
      <svg
        className="block w-full h-4 -mt-px"
        viewBox="0 0 420 16"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d="M0,8 C105,16 315,0 420,8 L420,16 L0,16 Z" fill={CABANG_QR_COLORS.navy} />
      </svg>
      <div className="h-0.5 w-full" style={{ backgroundColor: CABANG_QR_COLORS.yellow }} />
    </>
  );
}

export default function CabangQrPoster({ data, qrDataUrl }: CabangQrPosterProps) {
  const branchName = (data.namaCabang || '—').toUpperCase();
  const kode = data.kodeCabang.trim();

  return (
    <div className="overflow-hidden bg-white shadow-sm">
      {/* Header */}
      <div className="text-center text-white px-5 pt-4 pb-0" style={{ backgroundColor: CABANG_QR_COLORS.navy }}>
        {data.logoUrl && (
          <img
            src={data.logoUrl}
            alt="Logo"
            className="w-12 h-12 rounded-full object-cover mx-auto mb-2 border-2 border-white/30"
          />
        )}
        <h2 className="text-[22px] font-extrabold tracking-wide">QR CHECK-IN</h2>
        <div className="flex items-center justify-center gap-2 mt-1 pb-3">
          <span className="w-10 h-px bg-white/50" />
          <span className="text-[11px] tracking-[0.2em] opacity-85 uppercase">Cabang</span>
          <span className="w-10 h-px bg-white/50" />
        </div>
        <WaveSvg />
      </div>

      {/* Body */}
      <div className="px-6 py-4">
        {/* Branch name */}
        <div className="flex items-center justify-center gap-2 mb-2">
          <span
            className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: CABANG_QR_COLORS.navy }}
          >
            <MapPinIcon className="w-3 h-3 text-white" />
          </span>
          <span className="font-bold text-base uppercase" style={{ color: CABANG_QR_COLORS.navy }}>
            {branchName}
          </span>
          <span className="w-10 h-px bg-slate-200" />
        </div>

        <p className="text-center text-[11px] mb-4" style={{ color: CABANG_QR_COLORS.textMuted }}>
          Silakan scan QR untuk check-in kedatangan Anda
        </p>

        {/* QR frame + kode pill — same width */}
        <div className="flex flex-col items-center mb-4">
          <div
            className="rounded-xl shadow-md bg-white mb-4"
            style={{
              border: `4px solid ${CABANG_QR_COLORS.navy}`,
              padding: '8px',
              width: `${QR_BOX_SIZE}px`,
            }}
          >
            <img
              src={qrDataUrl}
              alt={`QR ${kode}`}
              className="w-[200px] h-[200px] block mx-auto"
            />
          </div>

          <div
            className="rounded-[10px] text-center text-white py-2.5 px-3"
            style={{ backgroundColor: CABANG_QR_COLORS.navy, width: `${QR_BOX_SIZE}px` }}
          >
            <p className="font-mono font-bold text-xl tracking-wide leading-tight">{kode}</p>
            <p className="text-[9px] tracking-widest opacity-85 mt-1 uppercase">Kode Cabang</p>
          </div>
        </div>

        {/* Info cards */}
        {(data.alamat || data.telepon) && (
          <div className={`grid gap-3 mb-3 ${data.alamat && data.telepon ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {data.alamat && (
              <div className="border border-slate-200 rounded-lg p-2.5 min-h-[72px]">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: CABANG_QR_COLORS.navy }}
                  >
                    <MapPinIcon className="w-3 h-3 text-white" />
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: CABANG_QR_COLORS.navy }}>
                    Alamat
                  </span>
                </div>
                <p className="text-[10px] leading-snug text-slate-700 line-clamp-4">{data.alamat}</p>
              </div>
            )}
            {data.telepon && (
              <div className="border border-slate-200 rounded-lg p-2.5 min-h-[72px]">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: CABANG_QR_COLORS.navy }}
                  >
                    <PhoneIcon className="w-3 h-3 text-white" />
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: CABANG_QR_COLORS.navy }}>
                    Telepon
                  </span>
                </div>
                <p className="text-[10px] leading-snug text-slate-700">{data.telepon}</p>
              </div>
            )}
          </div>
        )}

        {/* Garasin banner */}
        <div
          className="rounded-lg px-3 py-3 flex items-center gap-3"
          style={{ backgroundColor: CABANG_QR_COLORS.bannerBg }}
        >
          <span
            className="w-7 h-7 rounded-md flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
            style={{ backgroundColor: CABANG_QR_COLORS.navy }}
          >
            ✓
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase" style={{ color: CABANG_QR_COLORS.navy }}>
              Scan QR ini di aplikasi Garasin
            </p>
            <p className="text-[9px] mt-0.5" style={{ color: CABANG_QR_COLORS.textMuted }}>
              Untuk check-in kedatangan Anda di cabang ini.
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        className="px-6 py-4 flex items-center justify-between gap-3"
        style={{ backgroundColor: CABANG_QR_COLORS.navyDark }}
      >
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <span className="text-base flex-shrink-0">🤝</span>
          <p className="text-[9px] text-white/90 leading-relaxed">
            Terima kasih atas kepercayaan Anda.
            <br />
            Kami siap memberikan pelayanan terbaik untuk Anda.
          </p>
        </div>
        <div className="flex-shrink-0 text-right">
          <img
            src="/logo.png"
            alt="GARASIN"
            className="h-8 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
              if (fallback) fallback.style.display = 'block';
            }}
          />
          <div className="hidden text-white">
            <p className="text-sm font-extrabold">GARASIN</p>
            <p className="text-[8px] opacity-70">Solusi Bengkel Indonesia</p>
          </div>
        </div>
      </div>
    </div>
  );
}
