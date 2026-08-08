import QRCode from 'qrcode';

export interface CabangQrData {
  kodeCabang: string;
  namaCabang: string;
  namaPerusahaan?: string;
  alamat?: string;
  telepon?: string;
  logoUrl?: string;
}

export const CABANG_QR_COLORS = {
  navy: '#0f3460',
  navyDark: '#0a2540',
  yellow: '#fbbf24',
  textMuted: '#64748b',
  textDark: '#1e293b',
  cardBorder: '#e2e8f0',
  bannerBg: '#f1f5f9',
  white: '#ffffff',
} as const;

export const POSTER_W = 420;
const PAD_X = 24;
const GAP = 12;
const QR_SIZE = 200;
const QR_FRAME_PAD = 8;
const QR_BORDER = 4;
export const QR_BOX_SIZE = QR_SIZE + QR_FRAME_PAD * 2 + QR_BORDER * 2;
const CARD_PAD = 8;
const CARD_HEAD_H = 26;
const CARD_LINE_H = 14;
const GARASIN_LOGO_PATH = '/logo.png';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Skala ekspor PNG — 3× ≈ 1260px lebar, cukup untuk cetak A5. */
const POSTER_EXPORT_SCALE = 3;

/** Generate QR data URL from kode cabang (plain string for Garasin check-in). */
export async function generateCabangQrDataUrl(
  kodeCabang: string,
  pixelSize = 512,
): Promise<string> {
  const code = kodeCabang.trim();
  if (!code) throw new Error('Kode cabang kosong');
  return QRCode.toDataURL(code, {
    width: pixelSize,
    margin: 2,
    errorCorrectionLevel: 'H',
  });
}

/** Composite company logo in center of QR for branded poster. */
export async function generateCabangQrWithLogo(
  kodeCabang: string,
  logoUrl?: string,
  pixelSize = 512,
): Promise<string> {
  const qrDataUrl = await generateCabangQrDataUrl(kodeCabang, pixelSize);
  if (!logoUrl) return qrDataUrl;

  let logoImg: HTMLImageElement | null = null;
  try {
    logoImg = await loadImage(logoUrl);
  } catch {
    return qrDataUrl;
  }

  const qrImg = await loadImage(qrDataUrl);
  const size = pixelSize;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  ctx.drawImage(qrImg, 0, 0, size, size);

  const logoSize = Math.round(size * 0.18);
  const pad = Math.round(logoSize * 0.15);
  const boxSize = logoSize + pad * 2;
  const boxX = (size - boxSize) / 2;
  const boxY = (size - boxSize) / 2;

  ctx.fillStyle = CABANG_QR_COLORS.white;
  roundRect(ctx, boxX, boxY, boxSize, boxSize, 6);
  ctx.fill();

  ctx.drawImage(logoImg, boxX + pad, boxY + pad, logoSize, logoSize);
  return canvas.toDataURL('image/png');
}

function drawWaveHeader(ctx: CanvasRenderingContext2D, headerH: number) {
  ctx.fillStyle = CABANG_QR_COLORS.navy;
  ctx.fillRect(0, 0, POSTER_W, headerH - 8);

  ctx.beginPath();
  ctx.moveTo(0, headerH - 8);
  ctx.bezierCurveTo(POSTER_W * 0.25, headerH + 4, POSTER_W * 0.75, headerH - 20, POSTER_W, headerH - 8);
  ctx.lineTo(POSTER_W, headerH);
  ctx.lineTo(0, headerH);
  ctx.closePath();
  ctx.fillStyle = CABANG_QR_COLORS.navy;
  ctx.fill();

  ctx.strokeStyle = CABANG_QR_COLORS.yellow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, headerH - 1);
  ctx.bezierCurveTo(POSTER_W * 0.25, headerH + 3, POSTER_W * 0.75, headerH - 17, POSTER_W, headerH - 1);
  ctx.stroke();
}

function drawPinIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.fillStyle = CABANG_QR_COLORS.navy;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CABANG_QR_COLORS.white;
  ctx.beginPath();
  ctx.arc(cx, cy - 1, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.3);
  ctx.lineTo(cx - r * 0.25, cy - r * 0.1);
  ctx.lineTo(cx + r * 0.25, cy - r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function estimateCardHeight(
  ctx: CanvasRenderingContext2D,
  text: string | undefined,
  cardW: number,
  hasContent: boolean,
): number {
  if (!hasContent || !text) return 0;
  ctx.font = '10px system-ui, sans-serif';
  const lines = wrapText(ctx, text, cardW - CARD_PAD * 2);
  return CARD_PAD + CARD_HEAD_H + lines.length * CARD_LINE_H + CARD_PAD;
}

interface PosterMetrics {
  headerH: number;
  qrBoxX: number;
  pillX: number;
  pillW: number;
  cardW: number;
  cardH: number;
  bannerH: number;
  footerH: number;
  posterH: number;
}

function computePosterMetrics(
  ctx: CanvasRenderingContext2D,
  data: CabangQrData,
  hasLogo: boolean,
): PosterMetrics {
  const headerH = 16 + (hasLogo ? 56 : 0) + 28 + 8 + 16 + 8;
  const qrBoxX = (POSTER_W - QR_BOX_SIZE) / 2;
  const pillW = QR_BOX_SIZE;
  const pillX = qrBoxX;

  const cardW = (POSTER_W - PAD_X * 2 - GAP) / 2;
  const cardH = Math.max(
    estimateCardHeight(ctx, data.alamat, cardW, !!data.alamat),
    estimateCardHeight(ctx, data.telepon, cardW, !!data.telepon),
  );

  let posterH = headerH;
  posterH += 16; // gap after header
  posterH += 24; // branch row
  posterH += 8 + 14 + 16; // hint + gap
  posterH += QR_BOX_SIZE + 16; // QR + gap
  posterH += 56 + GAP; // kode pill
  if (cardH > 0) posterH += cardH + GAP;
  posterH += 56 + GAP; // banner
  posterH += 76; // footer

  return {
    headerH,
    qrBoxX,
    pillX,
    pillW,
    cardW,
    cardH,
    bannerH: 56,
    footerH: 76,
    posterH,
  };
}

/** Render printable poster to canvas with dynamic height. */
export async function renderCabangQrPosterCanvas(
  data: CabangQrData,
  qrDataUrl: string,
  scale = 1,
): Promise<HTMLCanvasElement> {
  let logoImg: HTMLImageElement | null = null;
  if (data.logoUrl) {
    try {
      logoImg = await loadImage(data.logoUrl);
    } catch {
      logoImg = null;
    }
  }

  let garasinLogo: HTMLImageElement | null = null;
  try {
    garasinLogo = await loadImage(GARASIN_LOGO_PATH);
  } catch {
    garasinLogo = null;
  }

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = POSTER_W;
  measureCanvas.height = 1;
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) throw new Error('Canvas tidak tersedia');

  const metrics = computePosterMetrics(measureCtx, data, !!logoImg);

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_W * scale;
  canvas.height = metrics.posterH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = CABANG_QR_COLORS.white;
  ctx.fillRect(0, 0, POSTER_W, metrics.posterH);

  const { headerH, qrBoxX, pillX, pillW, cardW, cardH, bannerH, footerH } = metrics;
  drawWaveHeader(ctx, headerH);

  let hy = 16;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  if (logoImg) {
    const logoSize = 48;
    ctx.save();
    ctx.beginPath();
    ctx.arc(POSTER_W / 2, hy + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, POSTER_W / 2 - logoSize / 2, hy, logoSize, logoSize);
    ctx.restore();
    hy += logoSize + 8;
  }

  ctx.fillStyle = CABANG_QR_COLORS.white;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('QR CHECK-IN', POSTER_W / 2, hy);
  hy += 28;

  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const cabangLabel = 'CABANG';
  const labelW = ctx.measureText(cabangLabel).width;
  const lineW = 40;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(POSTER_W / 2 - labelW / 2 - lineW - 8, hy + 6);
  ctx.lineTo(POSTER_W / 2 - labelW / 2 - 8, hy + 6);
  ctx.moveTo(POSTER_W / 2 + labelW / 2 + 8, hy + 6);
  ctx.lineTo(POSTER_W / 2 + labelW / 2 + lineW + 8, hy + 6);
  ctx.stroke();
  ctx.fillText(cabangLabel, POSTER_W / 2, hy);
  hy += 16 + 8;

  let y = headerH + 16;

  const branchName = (data.namaCabang || '—').toUpperCase();
  ctx.font = 'bold 16px system-ui, sans-serif';
  const nameW = ctx.measureText(branchName).width;
  const pinR = 10;
  const pinCx = POSTER_W / 2 - nameW / 2 - pinR - 6;
  drawPinIcon(ctx, pinCx, y + 12, pinR);
  ctx.fillStyle = CABANG_QR_COLORS.navy;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(branchName, pinCx + pinR + 6, y + 12);
  ctx.strokeStyle = CABANG_QR_COLORS.cardBorder;
  ctx.beginPath();
  ctx.moveTo(pinCx + pinR + 6 + nameW + 8, y + 12);
  ctx.lineTo(pinCx + pinR + 6 + nameW + 8 + lineW, y + 12);
  ctx.stroke();
  y += 24 + 8;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = CABANG_QR_COLORS.textMuted;
  ctx.fillText('Silakan scan QR untuk check-in kedatangan Anda', POSTER_W / 2, y);
  y += 14 + 16;

  const qrImg = await loadImage(qrDataUrl);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.12)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = CABANG_QR_COLORS.white;
  roundRect(ctx, qrBoxX, y, QR_BOX_SIZE, QR_BOX_SIZE, 12);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = CABANG_QR_COLORS.navy;
  ctx.lineWidth = QR_BORDER;
  roundRect(ctx, qrBoxX, y, QR_BOX_SIZE, QR_BOX_SIZE, 12);
  ctx.stroke();
  ctx.drawImage(
    qrImg,
    qrBoxX + QR_BORDER + QR_FRAME_PAD,
    y + QR_BORDER + QR_FRAME_PAD,
    QR_SIZE,
    QR_SIZE,
  );
  y += QR_BOX_SIZE + 16;

  const kodeText = data.kodeCabang.trim();
  const pillH = 56;

  ctx.fillStyle = CABANG_QR_COLORS.navy;
  roundRect(ctx, pillX, y, pillW, pillH, 10);
  ctx.fill();

  ctx.fillStyle = CABANG_QR_COLORS.white;
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(kodeText, pillX + pillW / 2, y + 10);
  ctx.font = '9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('KODE CABANG', pillX + pillW / 2, y + 36);
  y += pillH + GAP;

  if (cardH > 0) {
    const drawInfoCard = (
      x: number,
      label: string,
      content: string | undefined,
      iconType: 'pin' | 'phone',
    ) => {
      if (!content) return;

      ctx.strokeStyle = CABANG_QR_COLORS.cardBorder;
      ctx.lineWidth = 1;
      roundRect(ctx, x, y, cardW, cardH, 8);
      ctx.stroke();

      const iconCx = x + CARD_PAD + 12;
      const iconCy = y + CARD_PAD + 12;
      ctx.fillStyle = CABANG_QR_COLORS.navy;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, 12, 0, Math.PI * 2);
      ctx.fill();

      if (iconType === 'pin') {
        drawPinIcon(ctx, iconCx, iconCy, 6);
      } else {
        ctx.fillStyle = CABANG_QR_COLORS.white;
        ctx.font = '10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☎', iconCx, iconCy);
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillStyle = CABANG_QR_COLORS.navy;
      ctx.fillText(label, x + CARD_PAD + 28, y + CARD_PAD + 7);

      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = CABANG_QR_COLORS.textDark;
      let ty = y + CARD_PAD + CARD_HEAD_H;
      for (const line of wrapText(ctx, content, cardW - CARD_PAD * 2)) {
        ctx.fillText(line, x + CARD_PAD, ty);
        ty += CARD_LINE_H;
      }
    };

    drawInfoCard(PAD_X, 'ALAMAT', data.alamat, 'pin');
    drawInfoCard(PAD_X + cardW + GAP, 'TELEPON', data.telepon, 'phone');
    y += cardH + GAP;
  }

  ctx.fillStyle = CABANG_QR_COLORS.bannerBg;
  roundRect(ctx, PAD_X, y, POSTER_W - PAD_X * 2, bannerH, 8);
  ctx.fill();

  ctx.fillStyle = CABANG_QR_COLORS.navy;
  roundRect(ctx, PAD_X + 12, y + 14, 28, 28, 6);
  ctx.fill();
  ctx.fillStyle = CABANG_QR_COLORS.white;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✓', PAD_X + 26, y + 28);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = CABANG_QR_COLORS.navy;
  ctx.fillText('SCAN QR INI DI APLIKASI GARASIN', PAD_X + 48, y + 14);
  ctx.font = '9px system-ui, sans-serif';
  ctx.fillStyle = CABANG_QR_COLORS.textMuted;
  ctx.fillText('Untuk check-in kedatangan Anda di cabang ini.', PAD_X + 48, y + 30);
  y += bannerH + GAP;

  ctx.fillStyle = CABANG_QR_COLORS.navyDark;
  ctx.fillRect(0, y, POSTER_W, footerH);

  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('🤝', PAD_X, y + 18);

  ctx.font = '9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Terima kasih atas kepercayaan Anda.', PAD_X + 26, y + 16);
  ctx.fillText('Kami siap memberikan pelayanan terbaik untuk Anda.', PAD_X + 26, y + 30);

  if (garasinLogo) {
    const gW = 72;
    const gH = 28;
    ctx.drawImage(garasinLogo, POSTER_W - PAD_X - gW, y + 24, gW, gH);
  } else {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = CABANG_QR_COLORS.white;
    ctx.fillText('GARASIN', POSTER_W - PAD_X, y + 20);
    ctx.font = '8px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Solusi Bengkel Indonesia', POSTER_W - PAD_X, y + 36);
  }

  return canvas;
}

/** Download poster as PNG (high-res 3× untuk cetak). */
export async function downloadCabangQrPoster(data: CabangQrData): Promise<void> {
  const qrPixelSize = QR_SIZE * POSTER_EXPORT_SCALE;
  const qrDataUrl = await generateCabangQrWithLogo(
    data.kodeCabang,
    data.logoUrl,
    qrPixelSize,
  );
  const canvas = await renderCabangQrPosterCanvas(data, qrDataUrl, POSTER_EXPORT_SCALE);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!blob) throw new Error('Gagal membuat file PNG');

  const slug = data.kodeCabang.trim().replace(/[^a-zA-Z0-9-_]/g, '-');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `qr-checkin-${slug}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Shared poster CSS for print template. */
function getPosterStyles(): string {
  return `
    @page { size: A5 portrait; margin: 8mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #f3f4f6;
      padding: 12px;
      color: ${CABANG_QR_COLORS.textDark};
    }
    .poster {
      max-width: ${POSTER_W}px;
      margin: 0 auto;
      background: ${CABANG_QR_COLORS.white};
      overflow: hidden;
      box-shadow: 0 4px 24px rgba(0,0,0,0.08);
    }
    .header {
      background: ${CABANG_QR_COLORS.navy};
      color: #fff;
      text-align: center;
      padding: 16px 20px 0;
      position: relative;
    }
    .header .logo {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      object-fit: cover;
      margin: 0 auto 8px;
      display: block;
    }
    .header .title { font-size: 22px; font-weight: 800; letter-spacing: 0.5px; }
    .header .subtitle-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-top: 4px;
      padding-bottom: 12px;
    }
    .header .subtitle-row .line { width: 40px; height: 1px; background: rgba(255,255,255,0.5); }
    .header .subtitle { font-size: 11px; opacity: 0.85; letter-spacing: 2px; }
    .wave {
      display: block;
      width: 100%;
      height: 16px;
      margin-top: -1px;
    }
    .wave-accent {
      display: block;
      width: 100%;
      height: 3px;
      background: ${CABANG_QR_COLORS.yellow};
      margin-top: -2px;
    }
    .body { padding: 16px ${PAD_X}px 12px; }
    .branch-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .branch-row .pin {
      width: 20px;
      height: 20px;
      background: ${CABANG_QR_COLORS.navy};
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 10px;
    }
    .branch-row .name {
      font-size: 16px;
      font-weight: 700;
      color: ${CABANG_QR_COLORS.navy};
      text-transform: uppercase;
    }
    .branch-row .deco-line { width: 40px; height: 1px; background: ${CABANG_QR_COLORS.cardBorder}; }
    .hint {
      text-align: center;
      font-size: 11px;
      color: ${CABANG_QR_COLORS.textMuted};
      margin-bottom: 16px;
    }
    .qr-wrap {
      display: flex;
      justify-content: center;
      margin-bottom: 16px;
    }
    .qr-frame {
      width: ${QR_BOX_SIZE}px;
      padding: ${QR_FRAME_PAD}px;
      border: ${QR_BORDER}px solid ${CABANG_QR_COLORS.navy};
      border-radius: 12px;
      box-shadow: 0 3px 10px rgba(0,0,0,0.12);
      background: #fff;
    }
    .qr-frame img { width: ${QR_SIZE}px; height: ${QR_SIZE}px; display: block; }
    .kode-pill {
      width: ${QR_BOX_SIZE}px;
      margin-left: auto;
      margin-right: auto;
      background: ${CABANG_QR_COLORS.navy};
      color: #fff;
      text-align: center;
      padding: 10px 12px;
      border-radius: 10px;
      margin-bottom: 12px;
    }
    .kode-pill .code {
      font-family: 'Courier New', monospace;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 1px;
    }
    .kode-pill .label {
      font-size: 9px;
      opacity: 0.8;
      letter-spacing: 1px;
      margin-top: 2px;
    }
    .cards {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: ${GAP}px;
      margin-bottom: 12px;
    }
    .card {
      border: 1px solid ${CABANG_QR_COLORS.cardBorder};
      border-radius: 8px;
      padding: 10px 8px;
      min-height: 72px;
    }
    .card .card-head {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
    }
    .card .icon {
      width: 24px;
      height: 24px;
      background: ${CABANG_QR_COLORS.navy};
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 10px;
      flex-shrink: 0;
    }
    .card .card-label {
      font-size: 9px;
      font-weight: 700;
      color: ${CABANG_QR_COLORS.navy};
      letter-spacing: 0.5px;
    }
    .card .card-text {
      font-size: 10px;
      color: ${CABANG_QR_COLORS.textDark};
      line-height: 1.45;
      word-break: break-word;
      padding-top: 4px;
    }
    .banner {
      background: ${CABANG_QR_COLORS.bannerBg};
      border-radius: 8px;
      padding: 12px;
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }
    .banner .banner-icon {
      width: 28px;
      height: 28px;
      background: ${CABANG_QR_COLORS.navy};
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 700;
      flex-shrink: 0;
    }
    .banner .banner-title {
      font-size: 10px;
      font-weight: 700;
      color: ${CABANG_QR_COLORS.navy};
    }
    .banner .banner-sub {
      font-size: 9px;
      color: ${CABANG_QR_COLORS.textMuted};
      margin-top: 2px;
    }
    .footer {
      background: ${CABANG_QR_COLORS.navyDark};
      color: #fff;
      padding: 16px ${PAD_X}px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .footer .thanks {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      flex: 1;
    }
    .footer .thanks-text { font-size: 9px; line-height: 1.5; opacity: 0.9; }
    .footer .garasin { text-align: right; flex-shrink: 0; }
    .footer .garasin img { height: 32px; object-fit: contain; }
    .footer .garasin .brand { font-size: 14px; font-weight: 800; }
    .footer .garasin .tagline { font-size: 8px; opacity: 0.7; }
    @media print {
      body { background: #fff; padding: 0; }
      .poster { box-shadow: none; max-width: 100%; }
    }
  `;
}

/** Open print dialog with styled HTML poster. */
export function printCabangQrPoster(data: CabangQrData, qrDataUrl: string): void {
  const win = window.open('', '_blank', 'width=480,height=720');
  if (!win) {
    alert('Popup diblokir browser. Izinkan popup untuk mencetak.');
    return;
  }

  const branchName = escapeHtml((data.namaCabang || '—').toUpperCase());
  const kode = escapeHtml(data.kodeCabang.trim());
  const hasCards = !!(data.alamat || data.telepon);

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>QR Check-in ${kode}</title>
  <style>${getPosterStyles()}</style>
</head>
<body>
  <div class="poster">
    <div class="header">
      ${data.logoUrl ? `<img class="logo" src="${escapeHtml(data.logoUrl)}" alt="Logo" />` : ''}
      <div class="title">QR CHECK-IN</div>
      <div class="subtitle-row">
        <span class="line"></span>
        <span class="subtitle">CABANG</span>
        <span class="line"></span>
      </div>
      <svg class="wave" viewBox="0 0 420 16" preserveAspectRatio="none">
        <path d="M0,8 C105,16 315,0 420,8 L420,16 L0,16 Z" fill="${CABANG_QR_COLORS.navy}"/>
      </svg>
      <div class="wave-accent"></div>
    </div>
    <div class="body">
      <div class="branch-row">
        <span class="pin">📍</span>
        <span class="name">${branchName}</span>
        <span class="deco-line"></span>
      </div>
      <p class="hint">Silakan scan QR untuk check-in kedatangan Anda</p>
      <div class="qr-wrap">
        <div class="qr-frame">
          <img src="${qrDataUrl}" alt="QR ${kode}" />
        </div>
      </div>
      <div class="kode-pill">
        <div class="code">${kode}</div>
        <div class="label">KODE CABANG</div>
      </div>
      ${hasCards ? `<div class="cards">
        ${data.alamat ? `<div class="card">
          <div class="card-head"><span class="icon">📍</span><span class="card-label">ALAMAT</span></div>
          <div class="card-text">${escapeHtml(data.alamat)}</div>
        </div>` : '<div></div>'}
        ${data.telepon ? `<div class="card">
          <div class="card-head"><span class="icon">☎</span><span class="card-label">TELEPON</span></div>
          <div class="card-text">${escapeHtml(data.telepon)}</div>
        </div>` : '<div></div>'}
      </div>` : ''}
      <div class="banner">
        <div class="banner-icon">✓</div>
        <div>
          <div class="banner-title">SCAN QR INI DI APLIKASI GARASIN</div>
          <div class="banner-sub">Untuk check-in kedatangan Anda di cabang ini.</div>
        </div>
      </div>
    </div>
    <div class="footer">
      <div class="thanks">
        <span>🤝</span>
        <div class="thanks-text">
          Terima kasih atas kepercayaan Anda.<br/>
          Kami siap memberikan pelayanan terbaik untuk Anda.
        </div>
      </div>
      <div class="garasin">
        <img src="${GARASIN_LOGO_PATH}" alt="GARASIN" onerror="this.style.display='none';this.nextElementSibling.style.display='block'" />
        <div style="display:none">
          <div class="brand">GARASIN</div>
          <div class="tagline">Solusi Bengkel Indonesia</div>
        </div>
      </div>
    </div>
  </div>
  <script>
    window.onload = function() {
      window.focus();
      window.print();
      setTimeout(function() { window.close(); }, 500);
    };
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
