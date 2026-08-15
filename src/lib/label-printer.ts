// Label QR/Barcode Barang — cetak ke thermal printer 80mm.
// Dua jalur output:
//   1. buildLabelRasterBytes() → raster ESC/POS (GS v 0) untuk Bluetooth/USB,
//      di-render dulu ke <canvas> agar layout 2 kolom 40×20mm presisi.
//   2. printBarangLabels()     → dialog print browser (PDF), grid 2 kolom via CSS.

import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import { canvasToRasterBytes, feedAndCutBytes } from './thermal-printer';
import { formatCurrency } from './format';

export interface LabelItem {
  kodeBarang: string;
  namaBarang: string;
  hargaJual?: number;
  barcode?: string; // bila diisi, nilai ini yang di-encode & ditampilkan (bukan kodeBarang)
}

/** Nilai yang di-encode ke QR/barcode & ditampilkan: barcode pabrik bila ada, jika tidak kodeBarang. */
function labelCode(it: LabelItem): string {
  return (it.barcode && it.barcode.trim()) ? it.barcode.trim() : it.kodeBarang;
}

export type LabelType = 'qr' | 'barcode';

export interface LabelOptions {
  type: LabelType;
  copiesPerItem: number;
  columns: number;        // jumlah kolom label per baris (default 2)
  labelWidthMm: number;   // lebar tiap label (default 40)
  labelHeightMm: number;  // tinggi tiap label — bisa diatur user (default 20)
  marginTopMm: number;    // jarak/spasi antar label (atas)
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  showKode: boolean;
  showNama: boolean;
  showHarga: boolean;
}

export const DEFAULT_LABEL_OPTIONS: LabelOptions = {
  type: 'qr',
  copiesPerItem: 1,
  columns: 2,
  labelWidthMm: 40,
  labelHeightMm: 20,
  marginTopMm: 0,
  marginRightMm: 0,
  marginBottomMm: 0,
  marginLeftMm: 0,
  showKode: true,
  showNama: true,
  showHarga: true,
};

export const LABEL_MARGIN_STORAGE_KEY = 'label_print_margin_config';

// Lebar cetak printer thermal 80mm ~ 576 dot @ 203dpi (8 dot/mm). Sebagian printer
// hanya 512 dot — sesuaikan bila hasil cetak terpotong.
export const PRINTER_DOTS_80MM = 576;
const DOTS_PER_MM = 8;

function mmToDots(mm: number): number {
  return Math.max(0, Math.round(mm * DOTS_PER_MM));
}

/** Render kode menjadi data URL barcode (CODE128) lewat canvas browser. */
function barcodeDataUrl(kode: string): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, kode, {
    format: 'CODE128',
    width: 2,
    height: 60,
    margin: 4,
    displayValue: false,
  });
  return canvas.toDataURL('image/png');
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Bangun daftar data-URL kode visual (QR/barcode) per kode unik. */
async function buildImageMap(
  items: LabelItem[],
  type: LabelType,
): Promise<Map<string, string>> {
  const imgByKode = new Map<string, string>();
  for (const it of items) {
    const code = labelCode(it);
    if (!imgByKode.has(code)) {
      const url = type === 'barcode'
        ? barcodeDataUrl(code)
        : await QRCode.toDataURL(code, {
            margin: 1,
            width: 240,
            errorCorrectionLevel: 'M',
          });
      imgByKode.set(code, url);
    }
  }
  return imgByKode;
}

/** Muat data-URL menjadi HTMLImageElement. */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Gagal memuat gambar kode'));
    im.src = src;
  });
}

/** Ekspansi item → daftar label sesuai jumlah salinan. */
function expandLabels(items: LabelItem[], copies: number): LabelItem[] {
  const n = Math.max(1, Math.floor(copies || 1));
  const out: LabelItem[] = [];
  for (const it of items) for (let c = 0; c < n; c++) out.push(it);
  return out;
}

/**
 * Bangun byte raster ESC/POS untuk sheet label. Label digambar ke <canvas>
 * selebar printer (576 dot), disusun `columns` kolom; tiap sel berisi kode
 * visual + kode/nama/harga sesuai opsi. Hasil canvas dikonversi ke `GS v 0`.
 */
export async function buildLabelRasterBytes(
  items: LabelItem[],
  opts: LabelOptions,
): Promise<Uint8Array> {
  const valid = items.filter(it => it.kodeBarang);
  if (valid.length === 0) throw new Error('Tidak ada barang dengan kode untuk dicetak.');

  const imgByKode = await buildImageMap(valid, opts.type);
  const imgEl = new Map<string, HTMLImageElement>();
  for (const [kode, url] of imgByKode) imgEl.set(kode, await loadImage(url));

  const labels = expandLabels(valid, opts.copiesPerItem);
  const columns = Math.max(1, opts.columns);
  const rows = Math.ceil(labels.length / columns);

  const marginTopDots = mmToDots(opts.marginTopMm);
  const marginRightDots = mmToDots(opts.marginRightMm);
  const marginBottomDots = mmToDots(opts.marginBottomMm);
  const marginLeftDots = mmToDots(opts.marginLeftMm);
  const maxPitchWdots = Math.floor(PRINTER_DOTS_80MM / columns);
  let labelWdots = mmToDots(opts.labelWidthMm);
  let pitchWdots = labelWdots + marginLeftDots + marginRightDots;
  if (pitchWdots > maxPitchWdots) {
    labelWdots = Math.max(8, maxPitchWdots - marginLeftDots - marginRightDots);
    pitchWdots = labelWdots + marginLeftDots + marginRightDots;
  }
  const labelHdots = Math.max(8, mmToDots(opts.labelHeightMm));
  const pitchHdots = labelHdots + marginTopDots + marginBottomDots;

  if (pitchWdots <= 0 || pitchHdots <= 0 || labelWdots <= 0) {
    throw new Error('Pitch label tidak valid. Periksa lebar/tinggi dan margin label.');
  }

  const totalW = columns * pitchWdots;

  const totalH = rows * pitchHdots;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context tidak tersedia');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, totalW, totalH);
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const pad = 2;
  labels.forEach((it, idx) => {
    const col = idx % columns;
    const row = Math.floor(idx / columns);
    const x0 = col * pitchWdots;
    const y0 = row * pitchHdots;
    const contentX = x0 + marginLeftDots;
    const contentY = y0 + marginTopDots;
    const cx = contentX + labelWdots / 2;

    const img = imgEl.get(labelCode(it))!;
    // Baris teks (kode/nama/harga) diletakkan di bawah kode visual.
    const lines: { text: string; font: string }[] = [];
    if (opts.showKode) lines.push({ text: labelCode(it), font: 'bold 20px monospace' });
    if (opts.showNama) lines.push({ text: it.namaBarang || '', font: '18px sans-serif' });
    if (opts.showHarga && it.hargaJual != null)
      lines.push({ text: formatCurrency(it.hargaJual), font: 'bold 18px sans-serif' });

    const textH = lines.length * 22;
    const availImgH = labelHdots - textH - pad * 2;

    // QR = kotak; barcode = lebar mengikuti sel.
    let iw: number, ih: number;
    if (opts.type === 'qr') {
      ih = Math.max(8, Math.min(availImgH, labelWdots - pad * 2));
      iw = ih;
    } else {
      iw = labelWdots - pad * 2;
      ih = Math.max(8, availImgH);
    }
    const ix = cx - iw / 2;
    const iy = contentY + pad;
    ctx.drawImage(img, ix, iy, iw, ih);

    let ty = iy + ih + 2;
    for (const ln of lines) {
      ctx.font = ln.font;
      // Potong teks agar muat lebar sel.
      let t = ln.text;
      while (t.length > 0 && ctx.measureText(t).width > labelWdots - pad * 2) t = t.slice(0, -1);
      ctx.fillText(t, cx, ty);
      ty += 22;
    }
  });

  return concatBytes(canvasToRasterBytes(canvas, ctx), feedAndCutBytes(4));
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

/**
 * Cetak label lewat dialog print browser (jalur PDF). Grid `columns` kolom,
 * tiap label `labelWidthMm × labelHeightMm`, dengan page/CSS 80mm.
 */
export async function printBarangLabels(
  items: LabelItem[],
  opts: LabelOptions,
): Promise<void> {
  const valid = items.filter(it => it.kodeBarang);
  if (valid.length === 0) throw new Error('Tidak ada barang dengan kode untuk dicetak.');

  const imgByKode = await buildImageMap(valid, opts.type);
  const imgClass = opts.type === 'barcode' ? 'barcode' : 'qr';
  const labels = expandLabels(valid, opts.copiesPerItem).map(it => {
    const code = labelCode(it);
    const img = imgByKode.get(code)!;
    return `
      <div class="label">
        <div class="label-body">
          <img class="${imgClass}" src="${img}" alt="${escapeHtml(code)}" />
          ${opts.showKode ? `<div class="kode">${escapeHtml(code)}</div>` : ''}
          ${opts.showNama ? `<div class="nama">${escapeHtml(it.namaBarang || '')}</div>` : ''}
          ${opts.showHarga && it.hargaJual != null ? `<div class="harga">${escapeHtml(formatCurrency(it.hargaJual))}</div>` : ''}
        </div>
      </div>`;
  });

  const pitchW = opts.labelWidthMm + opts.marginLeftMm + opts.marginRightMm;
  const pitchH = opts.labelHeightMm + opts.marginTopMm + opts.marginBottomMm;
  const sheetW = pitchW * opts.columns;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Label Barang</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Share Tech Mono', 'Courier New', monospace;
      background: #f0f0f0;
      padding: 0;
    }
    .sheet {
      width: ${sheetW}mm;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(${opts.columns}, ${pitchW}mm);
      grid-auto-rows: ${pitchH}mm;
    }
    .label {
      box-sizing: border-box;
      width: ${pitchW}mm;
      height: ${pitchH}mm;
      padding: ${opts.marginTopMm}mm ${opts.marginRightMm}mm ${opts.marginBottomMm}mm ${opts.marginLeftMm}mm;
      background: transparent;
    }
    .label-body {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      background: #fff;
      padding: 1mm;
      text-align: center;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      box-shadow: inset 0 0 0 0.2mm #eee;
    }
    .qr { height: 55%; width: auto; object-fit: contain; }
    .barcode { width: 95%; height: 45%; object-fit: contain; }
    .kode { font-size: 9px; font-weight: 700; letter-spacing: 0.5px; line-height: 1.1; }
    .nama { font-size: 7px; line-height: 1.05; word-break: break-word; max-height: 2.2em; overflow: hidden; }
    .harga { font-size: 8px; font-weight: 700; line-height: 1.1; }
    @page { size: ${sheetW}mm auto; margin: 0; }
    @media print {
      body { background: transparent; padding: 0; }
      .label-body { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    ${labels.join('\n')}
  </div>
  <script>
    window.onload = () => { window.print(); };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=400,height=700');
  if (!win) {
    alert('Popup diblokir browser. Izinkan popup untuk halaman ini agar bisa mencetak.');
    return;
  }
  win.document.write(html);
  win.document.close();
}
