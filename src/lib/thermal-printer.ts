// Thermal Printer Utility for 80mm thermal printers via Bluetooth LE
// ESC/POS compatible - 48 chars per line for 80mm paper

export interface PrintItem {
  nama_barang: string;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
}

export interface PrintLayanan {
  nama_layanan: string;
  mekanik?: string;
  mekanikList?: string[];
  harga: number;
}

export interface PrintData {
  kode_transaksi: string;
  tanggal_transaksi: string;
  // Label opsional — default ke konteks servis bila tidak diisi.
  judul_struk?: string;   // default 'STRUK SERVIS'
  label_pihak?: string;   // default 'Pelanggan'
  label_items?: string;   // default 'SPAREPART'
  footer_lines?: string[]; // default footer servis
  merchant?: {
    nama: string;
    alamat?: string;
    telepon?: string;
    cabang?: string;
    logo?: string; // base64 data URL — dipakai untuk cetak HTML & dikonversi ke raster ESC/POS
  };
  // Logo yang sudah dikonversi ke perintah raster ESC/POS (diisi sebelum buildReceiptBytes).
  logoRaster?: Uint8Array;
  pelanggan: {
    nama: string;
    no_hp?: string;
    alamat?: string;
  };
  kendaraan?: {
    nomor_polisi?: string;
    merk?: string;
    tipe?: string;
    km?: number;
  };
  keluhan?: string;
  nominal_promo?: number;
  promo_kode?: string;
  promo_nama?: string;
  layanan_items?: PrintLayanan[];
  items: PrintItem[];
  total_harga: number;
  status_transaksi: string;
  subtotal_barang?: number;
  diskon?: number;
  diskon_persen?: number;
  nilai_tarif_layanan?: number;
  nilai_pajak?: number;
  total_sebelum_bulat?: number;
  selisih_pembulatan?: number;
  metode_bayar?: string;
  nominal_diterima?: number;
  kembalian?: number;
  // Info cicilan/tempo — dirender hanya bila status_transaksi === 'cicil'.
  total_dibayar?: number;
  sisa_hutang?: number;
  jatuh_tempo?: string;
  cicilan_items?: {
    cicilan_ke?: number;
    tanggal: string;
    nominal: number;
    metode?: string;
    cancelled?: boolean;
  }[];
}

// ─── ESC/POS byte helpers ─────────────────────────────────────────────────────

const ESC = 0x1b;
const GS = 0x1d;

function bytes(...args: number[]): Uint8Array {
  return new Uint8Array(args);
}

function textBytes(text: string): Uint8Array {
  // Latin-1 per-byte encoding for thermal printer compatibility
  const arr = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) arr[i] = text.charCodeAt(i) & 0xff;
  return arr;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

/**
 * ESC/POS character size via GS ! n
 *   Bits 0-2: width  multiplier (0=1x, 1=2x ... 7=8x)
 *   Bits 4-6: height multiplier (0=1x, 1=2x ... 7=8x)
 *
 *   SIZE_NORMAL    0x00 = 1x1  → 32 chars/line  (58mm Font A)
 *   SIZE_DOUBLE_H  0x10 = 1x2  → 32 chars/line  (taller rows)
 *   SIZE_DOUBLE_W  0x01 = 2x1  → 16 chars/line  (wider chars)
 *   SIZE_DOUBLE    0x11 = 2x2  → 16 chars/line  (large, prominent)
 */
const CMD = {
  INIT: () => bytes(ESC, 0x40),
  ALIGN_LEFT: () => bytes(ESC, 0x61, 0x00),
  ALIGN_CENTER: () => bytes(ESC, 0x61, 0x01),
  ALIGN_RIGHT: () => bytes(ESC, 0x61, 0x02),
  BOLD_ON: () => bytes(ESC, 0x45, 0x01),
  BOLD_OFF: () => bytes(ESC, 0x45, 0x00),
  SIZE_NORMAL: () => bytes(GS, 0x21, 0x00),   // 1x1
  SIZE_DOUBLE_H: () => bytes(GS, 0x21, 0x10),   // 2x height, same width
  SIZE_DOUBLE_W: () => bytes(GS, 0x21, 0x01),   // 2x width  (16 chars/line)
  SIZE_DOUBLE: () => bytes(GS, 0x21, 0x11),   // 2x both   (16 chars/line)
  LINE_FEED: (n = 1) => new Uint8Array(n).fill(0x0a),
  CUT: () => bytes(GS, 0x56, 0x42, 0x00), // partial cut
};

// ─── Formatting helpers ───────────────────────────────────────────────────────

const WIDTH = 48;      // chars per line at SIZE_NORMAL (80mm, Font A)
const WIDTH_WIDE = 24; // chars per line at SIZE_DOUBLE or SIZE_DOUBLE_W

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', minimumFractionDigits: 0,
  }).format(amount || 0).replace('Rp\u00a0', 'Rp');
}

function formatDate(dateString: string): string {
  try {
    return new Date(dateString).toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return dateString; }
}

function padLine(left: string, right: string, width = WIDTH): string {
  const total = left.length + right.length;
  if (total >= width) return left.substring(0, width - right.length) + right;
  return left + ' '.repeat(width - total) + right;
}

function separator(char = '-', width = WIDTH): string {
  return char.repeat(width);
}

function wrapText(text: string, width = WIDTH): string[] {
  if (text.length <= width) return [text];
  const lines: string[] = [];
  for (let i = 0; i < text.length; i += width) lines.push(text.substring(i, i + width));
  return lines;
}

// ─── Logo → raster ESC/POS (GS v 0) ───────────────────────────────────────────
//
// Memuat logo (base64 data URL) ke canvas, skala ≤ maxWidth dot, ubah ke bitmap
// monochrome 1-bit, lalu kemas jadi perintah raster `GS v 0`. Dipanggil sebelum
// buildReceiptBytes; hasilnya disuntik ke data.logoRaster.
export async function rasterizeLogo(dataUrl: string, maxWidth = 384): Promise<Uint8Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Gagal memuat logo'));
    im.src = dataUrl;
  });

  // Skala turun bila perlu, lebar dibulatkan ke kelipatan 8 (1 byte = 8 dot).
  let w = img.width;
  let h = img.height;
  if (w > maxWidth) {
    h = Math.round((h * maxWidth) / w);
    w = maxWidth;
  }
  w = Math.max(8, w - (w % 8)); // kelipatan 8
  h = Math.max(1, h);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context tidak tersedia');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return concat(canvasToRasterBytes(canvas, ctx), CMD.LINE_FEED(1));
}

// Konversi canvas (lebar kelipatan 8) menjadi perintah raster ESC/POS `GS v 0`.
// Threshold monokrom 1-bit: piksel gelap & tidak transparan → dot hitam. Dipakai
// oleh rasterizeLogo() (logo struk) dan label-printer (sheet label 2 kolom).
export function canvasToRasterBytes(
  canvas: HTMLCanvasElement,
  ctx?: CanvasRenderingContext2D,
): Uint8Array {
  const context = ctx || canvas.getContext('2d');
  if (!context) throw new Error('Canvas context tidak tersedia');
  const w = canvas.width;
  const h = canvas.height;
  const { data: px } = context.getImageData(0, 0, w, h);

  const bytesPerRow = Math.ceil(w / 8);
  const raster = new Uint8Array(bytesPerRow * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const alpha = px[i + 3];
      const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      // Piksel gelap & tidak transparan → dot hitam (bit 1).
      const black = alpha > 128 && lum < 160;
      if (black) raster[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }

  // GS v 0: 0x1D 0x76 0x30 m xL xH yL yH [data]
  const xL = bytesPerRow & 0xff;
  const xH = (bytesPerRow >> 8) & 0xff;
  const yL = h & 0xff;
  const yH = (h >> 8) & 0xff;
  const header = bytes(GS, 0x76, 0x30, 0x00, xL, xH, yL, yH);
  return concat(header, raster);
}

// Perintah feed + potong kertas — dipakai label-printer setelah raster label.
export function feedAndCutBytes(feedLines = 4): Uint8Array {
  return concat(CMD.LINE_FEED(feedLines), CMD.CUT());
}

// Lengkapi data.logoRaster dari merchant.logo bila ada. Gagal render logo tidak
// boleh membatalkan cetak struk — kembalikan data apa adanya.
async function withLogoRaster(data: PrintData): Promise<PrintData> {
  if (!data.merchant?.logo || data.logoRaster) return data;
  try {
    const logoRaster = await rasterizeLogo(data.merchant.logo);
    return { ...data, logoRaster };
  } catch {
    return data;
  }
}

// ─── Build receipt as raw ESC/POS bytes ──────────────────────────────────────
//
// Typography hierarchy used:
//   Store name    → BOLD_ON + SIZE_DOUBLE_H  (tall, readable, 32 chars)
//   Section heads → BOLD_ON + SIZE_NORMAL    (bold, normal size)
//   Item names    → BOLD_ON + SIZE_NORMAL    (bold)
//   Pelanggan     → BOLD_ON + SIZE_NORMAL    (bold)
//   TOTAL row     → BOLD_ON + SIZE_DOUBLE_H  (largest, most prominent)
//   Metode/Kembalian → BOLD_ON + SIZE_NORMAL
//   Everything else → BOLD_OFF + SIZE_NORMAL (normal)

export function buildReceiptBytes(data: PrintData): Uint8Array {
  const parts: Uint8Array[] = [];
  const add = (...c: Uint8Array[]) => { for (const x of c) parts.push(x); };
  const text = (s: string) => add(textBytes(s + '\n'));
  const line = () => text(separator('-'));
  const dline = () => text(separator('='));

  add(CMD.INIT());

  // ── Header ─────────────────────────────────────────────────────────────────
  if (data.logoRaster && data.logoRaster.length > 0) {
    add(CMD.ALIGN_CENTER(), data.logoRaster);
  }
  add(CMD.ALIGN_CENTER(), CMD.BOLD_ON(), CMD.SIZE_DOUBLE_H());
  text(data.merchant?.nama || 'BENGKEL MOTOR');
  add(CMD.SIZE_NORMAL(), CMD.BOLD_OFF());
  if (data.merchant) {
    if (data.merchant.cabang) text(data.merchant.cabang);
    if (data.merchant.alamat) for (const l of wrapText(data.merchant.alamat)) text(l);
    if (data.merchant.telepon) text(`Telp: ${data.merchant.telepon}`);
  } else {
    text('Jl. Contoh No. 123');
    text('Telp: (021) 1234567');
  }
  add(CMD.ALIGN_LEFT());
  dline();

  // ── Transaction info ────────────────────────────────────────────────────────
  add(CMD.BOLD_ON());
  text(data.judul_struk || 'STRUK SERVIS');
  add(CMD.BOLD_OFF());
  line();
  text(padLine('Kode Trx:', data.kode_transaksi.substring(0, 36)));
  text(padLine('Tanggal :', formatDate(data.tanggal_transaksi).substring(0, 36)));
  add(CMD.BOLD_ON());
  text(padLine(`${data.label_pihak || 'Pelanggan'}:`, data.pelanggan.nama.substring(0, 36)));
  add(CMD.BOLD_OFF());
  if (data.pelanggan.no_hp) text(padLine('HP:', data.pelanggan.no_hp));
  line();

  // ── Kendaraan ─────────────────────────────────────────────────────────────
  if (data.kendaraan && (data.kendaraan.nomor_polisi || data.kendaraan.merk || data.kendaraan.tipe || data.kendaraan.km)) {
    add(CMD.BOLD_ON());
    text('KENDARAAN');
    add(CMD.BOLD_OFF());
    line();
    if (data.kendaraan.nomor_polisi) text(padLine('No. Polisi:', data.kendaraan.nomor_polisi));
    const merkTipe = [data.kendaraan.merk, data.kendaraan.tipe].filter(Boolean).join(' / ');
    if (merkTipe) text(padLine('Kendaraan:', merkTipe.substring(0, 36)));
    if (data.kendaraan.km != null && data.kendaraan.km > 0)
      text(padLine('KM Servis:', `${data.kendaraan.km.toLocaleString('id-ID')} km`));
    line();
  }

  // ── Keluhan ───────────────────────────────────────────────────────────────
  if (data.keluhan && data.keluhan.trim()) {
    add(CMD.BOLD_ON());
    text('KELUHAN');
    add(CMD.BOLD_OFF());
    for (const l of wrapText(data.keluhan)) text(l);
    line();
  }

  // ── Layanan / Jasa ──────────────────────────────────────────────────────────
  if (data.layanan_items && data.layanan_items.length > 0) {
    add(CMD.BOLD_ON());
    text('LAYANAN');
    add(CMD.BOLD_OFF());
    line();
    for (const l of data.layanan_items) {
      add(CMD.BOLD_ON());
      for (const ln of wrapText(l.nama_layanan.toUpperCase())) text(ln);
      add(CMD.BOLD_OFF());
      const mekanikLabel = (l.mekanikList && l.mekanikList.length > 0)
        ? l.mekanikList.join(', ')
        : (l.mekanik ?? '');
      if (mekanikLabel) {
        for (const ln of wrapText(`  Mekanik: ${mekanikLabel}`)) text(ln);
      }
      text(padLine('', formatCurrency(l.harga)));
    }
    line();
  }

  // ── Sparepart / Barang ──────────────────────────────────────────────────────
  if (data.items && data.items.length > 0) {
    add(CMD.BOLD_ON());
    text(data.label_items || 'SPAREPART');
    add(CMD.BOLD_OFF());
    line();
    for (const item of data.items) {
      add(CMD.BOLD_ON());
      for (const l of wrapText(item.nama_barang.toUpperCase())) text(l);
      add(CMD.BOLD_OFF());
      const qtyText = `  ${item.jumlah} x ${formatCurrency(item.harga_satuan)}`;
      text(padLine(qtyText, formatCurrency(item.subtotal)));
    }
    line();
  }

  // ── Payment breakdown ───────────────────────────────────────────────────────
  if (data.subtotal_barang != null && data.subtotal_barang > 0)
    text(padLine('Subtotal:', formatCurrency(data.subtotal_barang)));

  if (data.diskon != null && data.diskon > 0) {
    const lb = data.diskon_persen ? `Diskon(${data.diskon_persen}%):` : 'Diskon:';
    text(padLine(lb, `-${formatCurrency(data.diskon)}`));
  }

  if (data.nominal_promo != null && data.nominal_promo > 0) {
    const lb = data.promo_kode ? `Promo(${data.promo_kode}):` : 'Promo:';
    text(padLine(lb, `-${formatCurrency(data.nominal_promo)}`));
  }

  if (data.nilai_pajak != null && data.nilai_pajak > 0)
    text(padLine('Pajak:', formatCurrency(data.nilai_pajak)));

  if (data.nilai_tarif_layanan != null && data.nilai_tarif_layanan > 0)
    text(padLine('Fee:', formatCurrency(data.nilai_tarif_layanan)));

  if (data.selisih_pembulatan != null && data.selisih_pembulatan !== 0)
    text(padLine('Pembulatan:', formatCurrency(data.selisih_pembulatan)));

  dline();

  // ── Grand Total: bold + double-height ───────────────────────────────────────
  add(CMD.BOLD_ON(), CMD.SIZE_DOUBLE_H());
  text(padLine('TOTAL:', formatCurrency(data.total_harga)));
  add(CMD.SIZE_NORMAL(), CMD.BOLD_OFF());

  dline();

  // ── Payment info ────────────────────────────────────────────────────────────
  if (data.metode_bayar) {
    add(CMD.BOLD_ON());
    text(padLine('Metode:', data.metode_bayar.toUpperCase()));
    add(CMD.BOLD_OFF());
  }
  if (data.nominal_diterima != null && data.nominal_diterima > 0)
    text(padLine('Diterima:', formatCurrency(data.nominal_diterima)));

  if (data.kembalian != null && data.kembalian >= 0) {
    add(CMD.BOLD_ON());
    text(padLine('Kembalian:', formatCurrency(data.kembalian)));
    add(CMD.BOLD_OFF());
  }
  text(padLine('Status:', data.status_transaksi.replace('_', ' ').toUpperCase()));
  dline();

  // ── Pembayaran tempo / cicilan ──────────────────────────────────────────────
  if (data.status_transaksi === 'cicil') {
    add(CMD.BOLD_ON());
    text('PEMBAYARAN TEMPO');
    add(CMD.BOLD_OFF());
    line();
    text(padLine('Total Dibayar:', formatCurrency(data.total_dibayar ?? 0)));
    add(CMD.BOLD_ON());
    text(padLine('Sisa Hutang:', formatCurrency(data.sisa_hutang ?? 0)));
    add(CMD.BOLD_OFF());
    if (data.jatuh_tempo) text(padLine('Jatuh Tempo:', formatDate(data.jatuh_tempo).substring(0, 36)));

    if (data.cicilan_items && data.cicilan_items.length > 0) {
      line();
      add(CMD.BOLD_ON());
      text('Riwayat Angsuran');
      add(CMD.BOLD_OFF());
      data.cicilan_items.forEach((c, idx) => {
        const label = `#${c.cicilan_ke ?? idx + 1} ${formatDate(c.tanggal)}${c.metode ? ' ' + c.metode : ''}${c.cancelled ? ' (BATAL)' : ''}`;
        for (const l of wrapText(label)) text(l);
        text(padLine('', formatCurrency(c.nominal)));
      });
    }
    dline();
  }

  // ── Footer ──────────────────────────────────────────────────────────────────
  add(CMD.ALIGN_CENTER());
  const footerLines = data.footer_lines && data.footer_lines.length > 0
    ? data.footer_lines
    : ['Terima kasih atas kepercayaan Anda', 'Barang yang sudah dibeli', 'tidak dapat dikembalikan'];
  for (const fl of footerLines) text(fl);

  add(CMD.LINE_FEED(4));
  add(CMD.CUT());

  return concat(...parts);
}

// Bangun byte struk + logo raster (bila ada). Dipakai hook useThermalPrinter
// agar tidak perlu akses withLogoRaster internal.
export async function buildReceiptBytesWithLogo(data: PrintData): Promise<Uint8Array> {
  return buildReceiptBytes(await withLogoRaster(data));
}

// ─── Tiket Antrian (queue ticket) ─────────────────────────────────────────────

export interface AntrianTicketData {
  nomorAntrian: string;
  merchant?: PrintData['merchant']; // header cabang/perusahaan
  namaPelanggan?: string;
  noHpPelanggan?: string;
  tanggal?: string;       // ISO string
  statusLabel?: string;   // label status siap-tampil
  extraRows?: { label: string; value: string }[];
  footer_lines?: string[];
}

// Bangun tiket antrian ESC/POS: header cabang, "NOMOR ANTRIAN", nomor besar
// (double size), lalu detail pelanggan/tanggal/status + footer.
export function buildAntrianTicketBytes(data: AntrianTicketData): Uint8Array {
  const parts: Uint8Array[] = [];
  const add = (...c: Uint8Array[]) => { for (const x of c) parts.push(x); };
  const text = (s: string) => add(textBytes(s + '\n'));
  const line = () => text(separator('-'));

  add(CMD.INIT());

  // Header
  add(CMD.ALIGN_CENTER(), CMD.BOLD_ON(), CMD.SIZE_DOUBLE_H());
  text(data.merchant?.nama || 'BENGKEL');
  add(CMD.SIZE_NORMAL(), CMD.BOLD_OFF());
  if (data.merchant?.cabang) text(data.merchant.cabang);
  if (data.merchant?.alamat) for (const l of wrapText(data.merchant.alamat)) text(l);
  if (data.merchant?.telepon) text(`Telp: ${data.merchant.telepon}`);
  line();

  // Nomor antrian besar
  text('NOMOR ANTRIAN');
  add(CMD.BOLD_ON(), CMD.SIZE_DOUBLE());
  text(data.nomorAntrian);
  add(CMD.SIZE_NORMAL(), CMD.BOLD_OFF());
  line();

  // Detail
  add(CMD.ALIGN_LEFT());
  if (data.namaPelanggan) {
    add(CMD.BOLD_ON());
    text(padLine('Pelanggan:', data.namaPelanggan.substring(0, 36)));
    add(CMD.BOLD_OFF());
  }
  if (data.noHpPelanggan) text(padLine('No. HP:', data.noHpPelanggan));
  if (data.tanggal) text(padLine('Tanggal:', formatDate(data.tanggal).substring(0, 36)));
  if (data.statusLabel) text(padLine('Status:', data.statusLabel));
  if (data.extraRows) {
    for (const row of data.extraRows) {
      text(padLine(row.label, row.value.substring(0, 36)));
    }
  }
  line();

  // Footer
  add(CMD.ALIGN_CENTER());
  const footerLines = data.footer_lines && data.footer_lines.length > 0
    ? data.footer_lines
    : ['Mohon menunggu hingga', 'nomor antrian Anda dipanggil.', 'Terima kasih'];
  for (const fl of footerLines) text(fl);

  add(CMD.LINE_FEED(4));
  add(CMD.CUT());

  return concat(...parts);
}

// ─── Send raw bytes via BLE in chunks ─────────────────────────────────────────

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

async function sendBytesViaBle(
  characteristic: BluetoothRemoteGATTCharacteristic,
  data: Uint8Array,
  chunkSize = 100,
): Promise<void> {
  // Prefer writeWithResponse when both are available — more reliable on cold BLE connect.
  const useWithResponse = characteristic.properties.write;
  const useWithoutResponse = !useWithResponse && characteristic.properties.writeWithoutResponse;
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    if (useWithResponse) {
      await characteristic.writeValueWithResponse(chunk);
    } else if (useWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else {
      throw new Error('Characteristic tidak mendukung write.');
    }
    if (i === 0) await sleep(150);
    await sleep(40);
  }
}

/**
 * Returns a list of Bluetooth devices that the user has already granted permission to.
 * Supported in Chrome 105+.
 */
export async function getAuthorizedBluetoothDevices(): Promise<BluetoothDevice[]> {
  if (!('bluetooth' in navigator) || !((navigator as any).bluetooth.getDevices)) return [];
  try {
    return await (navigator as any).bluetooth.getDevices();
  } catch (e) {
    console.warn('Gagal mengambil daftar perangkat Bluetooth:', e);
    return [];
  }
}

/**
 * Returns a list of Serial ports that the user has already granted permission to.
 */
export async function getAuthorizedSerialPorts(): Promise<SerialPort[]> {
  if (!('serial' in navigator) || !(navigator.serial.getPorts)) return [];
  try {
    return await navigator.serial.getPorts();
  } catch (e) {
    console.warn('Gagal mengambil daftar port Serial:', e);
    return [];
  }
}

// ─── Sesi koneksi BLE ─────────────────────────────────────────────────────────
//
// Koneksi GATT SENGAJA dipertahankan setelah cetak (tidak di-disconnect). Alasannya:
// Chrome hanya bisa gatt.connect() ke perangkat yang masih ada di cache scan-nya.
// Kalau kita putus tiap selesai cetak, beberapa menit kemudian handle-nya basi dan
// connect() gagal dengan "Bluetooth Device is no longer in range" — tanpa cara untuk
// scan ulang di Chrome stabil (getDevices()/watchAdvertisements() masih di balik flag
// chrome://flags/#enable-experimental-web-platform-features). Dengan koneksi tetap
// hidup, cetak berikutnya langsung jalan.

interface BleSession {
  device: BluetoothDevice;
  writeChar: BluetoothRemoteGATTCharacteristic;
}

let bleSession: BleSession | null = null;

// Perangkat Bluetooth terakhir yang berhasil dipakai — disimpan selama sesi
// (tab belum di-reload) supaya cetak berikutnya tidak memunculkan popup pair.
let cachedBleDevice: BluetoothDevice | null = null;

// Device yang listener 'gattserverdisconnected'-nya sudah dipasang (jangan dobel).
const disconnectWatched = new WeakSet<BluetoothDevice>();

type BleStatusListener = () => void;
const bleStatusListeners = new Set<BleStatusListener>();

function notifyBleStatus(): void {
  bleStatusListeners.forEach(cb => { try { cb(); } catch { /* ignore */ } });
}

/** Berlangganan perubahan status koneksi BLE (untuk render status di UI). */
export function subscribeBleStatus(cb: BleStatusListener): () => void {
  bleStatusListeners.add(cb);
  return () => { bleStatusListeners.delete(cb); };
}

/** True bila sesi BLE masih terhubung ke printer. */
export function isBleConnected(): boolean {
  return !!bleSession?.device.gatt?.connected;
}

/** Nama printer BLE yang sedang terhubung (untuk ditampilkan di UI). */
export function connectedBleName(): string | null {
  return isBleConnected() ? (bleSession!.device.name || 'Bluetooth Printer') : null;
}

/**
 * Simpan handle perangkat hasil picker supaya cetak berikutnya tidak memunculkan
 * popup lagi. Handle BluetoothDevice tidak bisa di-serialize ke localStorage, jadi
 * ini satu-satunya cara mempertahankannya selama tab hidup.
 */
export function rememberBleDevice(device: BluetoothDevice): void {
  cachedBleDevice = device;
}

export function getRememberedBleDevice(): BluetoothDevice | null {
  return cachedBleDevice;
}

/** Putuskan koneksi BLE secara manual (mis. saat printer default dihapus). */
export function disconnectBlePrinter(): void {
  try { bleSession?.device.gatt?.disconnect(); } catch { /* ignore */ }
  bleSession = null;
  notifyBleStatus();
}

const BLE_OPTIONAL_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '00001101-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

const BLE_NAME_FILTERS = [
  { namePrefix: 'RPP' }, { namePrefix: 'MTP' }, { namePrefix: 'POS' },
  { namePrefix: 'Printer' }, { namePrefix: 'Thermal' }, { namePrefix: 'Receipt' },
  { namePrefix: 'BT' }, { namePrefix: 'ZJ' }, { namePrefix: 'MP' },
  { namePrefix: 'PT' }, { namePrefix: 'ESC' }, { namePrefix: 'SPP' },
  { namePrefix: 'Goojprt' }, { namePrefix: 'ITPP' }, { namePrefix: 'InnerPrint' },
  { namePrefix: 'iDPRT' }, { namePrefix: 'DP' }, { namePrefix: 'Star' },
  { namePrefix: 'TSP' }, { namePrefix: 'SM' },
];

/** Munculkan picker Bluetooth Chrome. WAJIB dipanggil dari gesture user (klik). */
export async function requestBlePrinter(): Promise<BluetoothDevice> {
  const device: BluetoothDevice = await (navigator as any).bluetooth.requestDevice({
    filters: BLE_NAME_FILTERS,
    optionalServices: BLE_OPTIONAL_SERVICES,
  });
  rememberBleDevice(device);
  return device;
}

/** Error saat printer tidak bisa dijangkau — dipakai UI untuk pesan yang ramah. */
export class BlePrinterUnreachableError extends Error {
  constructor(deviceName?: string | null) {
    super(
      `Printer ${deviceName ? `"${deviceName}" ` : ''}tidak terjangkau. ` +
      'Pastikan printer menyala & dekat, lalu klik "Hubungkan" di Pengaturan Printer.'
    );
    this.name = 'BlePrinterUnreachableError';
  }
}

/** Deteksi error khas "perangkat tidak ada di jangkauan/cache scan Chrome". */
function isOutOfRangeError(err: any): boolean {
  const msg = String(err?.message || '');
  return err?.name === 'NetworkError'
    || /no longer in range|not in range|GATT Server is disconnected|Connection failed/i.test(msg);
}

/** Tunggu satu paket advertisement dari device (butuh flag eksperimental Chrome). */
async function waitForAdvertisement(device: any, timeoutMs = 8000): Promise<void> {
  const abort = new AbortController();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      abort.abort();
      reject(new Error('timeout menunggu advertisement'));
    }, timeoutMs);
    device.addEventListener('advertisementreceived', () => {
      clearTimeout(timer);
      abort.abort();
      resolve();
    }, { once: true });
    device.watchAdvertisements({ signal: abort.signal }).catch((e: any) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

/**
 * Connect ke GATT dengan pemulihan bertingkat: pakai koneksi hidup → connect biasa →
 * tunggu advertisement (bila didukung) → retry beberapa kali.
 */
async function connectGatt(device: BluetoothDevice): Promise<BluetoothRemoteGATTServer> {
  if (!device.gatt) throw new Error('Perangkat tidak mendukung GATT');
  if (device.gatt.connected) return device.gatt;

  try {
    return await device.gatt.connect();
  } catch (err) {
    if (!isOutOfRangeError(err)) throw err;

    // Jalur resmi Web Bluetooth: tunggu perangkat mengirim advertisement dulu,
    // baru connect. Hanya tersedia bila flag eksperimental Chrome aktif.
    if (typeof (device as any).watchAdvertisements === 'function') {
      try {
        await waitForAdvertisement(device);
        return await device.gatt.connect();
      } catch { /* lanjut ke retry biasa */ }
    }

    // Fallback: printer kadang butuh beberapa detik untuk bangun dari idle.
    for (let attempt = 0; attempt < 2; attempt++) {
      await sleep(700);
      try { return await device.gatt.connect(); } catch { /* coba lagi */ }
    }
    throw new BlePrinterUnreachableError(device.name);
  }
}

/** Cari characteristic writable pertama pada server GATT yang sudah terhubung. */
async function findWriteCharacteristic(
  server: BluetoothRemoteGATTServer,
): Promise<BluetoothRemoteGATTCharacteristic | null> {
  const services = await server.getPrimaryServices();
  for (const svc of services) {
    try {
      const chars = await svc.getCharacteristics();
      for (const ch of chars) {
        if (ch.properties.write || ch.properties.writeWithoutResponse) return ch;
      }
    } catch { /* service may not have readable chars */ }
  }
  return null;
}

/** Cari perangkat yang sudah diizinkan berdasarkan id (prioritas) lalu nama. */
async function findAuthorizedBleDevice(match?: { id?: string; name?: string }): Promise<BluetoothDevice | undefined> {
  const authorized = await getAuthorizedBluetoothDevices();
  if (!authorized.length) return undefined;
  if (match?.id) {
    const byId = authorized.find(d => (d as any).id === match.id);
    if (byId) return byId;
  }
  if (match?.name) {
    const byName = authorized.find(d => d.name === match.name);
    if (byName) return byName;
  }
  return authorized.length === 1 ? authorized[0] : undefined;
}

/**
 * Pastikan ada sesi BLE siap pakai. `device` opsional; bila tidak diberikan akan
 * memakai sesi/cache yang ada, lalu getDevices(), dan terakhir picker (butuh gesture).
 * Mengembalikan sesi + apakah koneksinya baru saja dibuka (untuk warm-up).
 */
async function ensureBleSession(
  device?: BluetoothDevice,
  match?: { id?: string; name?: string },
): Promise<{ session: BleSession; freshConnect: boolean }> {
  if (!('bluetooth' in navigator)) {
    throw new Error(
      'Web Bluetooth tidak didukung. Gunakan Chrome/Edge terbaru dan pastikan HTTPS atau localhost.'
    );
  }

  // Sesi hidup untuk perangkat yang sama → pakai ulang, tanpa discovery ulang.
  if (bleSession?.device.gatt?.connected && (!device || device === bleSession.device)) {
    return { session: bleSession, freshConnect: false };
  }

  const targetDevice = device
    ?? bleSession?.device
    ?? cachedBleDevice
    ?? await findAuthorizedBleDevice(match)
    ?? await requestBlePrinter();

  if (!targetDevice) throw new Error('Perangkat tidak ditemukan');

  const server = await connectGatt(targetDevice);
  rememberBleDevice(targetDevice);

  // Bersihkan sesi begitu printer/OS memutus koneksi supaya UI tahu & cetak
  // berikutnya menempuh jalur connect ulang.
  if (!disconnectWatched.has(targetDevice)) {
    disconnectWatched.add(targetDevice);
    targetDevice.addEventListener('gattserverdisconnected', () => {
      if (bleSession?.device === targetDevice) bleSession = null;
      notifyBleStatus();
    });
  }

  let writeChar: BluetoothRemoteGATTCharacteristic | null;
  try {
    writeChar = await findWriteCharacteristic(server);
  } catch (e) {
    targetDevice.gatt?.disconnect();
    throw new Error(`Gagal membaca layanan GATT: ${(e as Error).message}`);
  }

  if (!writeChar) {
    targetDevice.gatt?.disconnect();
    throw new Error(
      `Printer ditemukan (${targetDevice.name || 'Unknown'}) tapi tidak ada channel write yang tersedia.`
    );
  }

  bleSession = { device: targetDevice, writeChar };
  notifyBleStatus();
  return { session: bleSession, freshConnect: true };
}

/**
 * Hubungkan (atau pastikan terhubung) ke printer BLE tanpa mencetak apa pun.
 * Dipakai tombol "Hubungkan" — aman memunculkan picker karena dipicu klik user.
 */
export async function connectBlePrinter(
  device?: BluetoothDevice,
  match?: { id?: string; name?: string },
): Promise<void> {
  await ensureBleSession(device, match);
}

// ─── connectAndPrint: Can take an existing device or trigger a picker ────────
export async function connectAndPrint(
  data: PrintData,
  device?: BluetoothDevice,
  match?: { id?: string; name?: string },
): Promise<void> {
  const receiptBytes = buildReceiptBytes(await withLogoRaster(data));
  await printRawBluetooth(receiptBytes, device, match);
}

/**
 * Kirim byte ESC/POS mentah (struk ATAU label) ke printer Bluetooth LE.
 * Memakai sesi BLE yang dipertahankan antar cetak; koneksi TIDAK diputus setelah
 * selesai (lihat catatan di atas soal "no longer in range").
 */
export async function printRawBluetooth(
  receiptBytes: Uint8Array,
  device?: BluetoothDevice,
  match?: { id?: string; name?: string },
): Promise<void> {
  // Ditandai tepat sebelum byte struk/label mulai dikirim, supaya kegagalan di
  // tengah cetak tidak diulang (menghindari cetakan dobel).
  let payloadStarted = false;

  const send = async (): Promise<void> => {
    const { session, freshConnect } = await ensureBleSession(device, match);
    // Koneksi baru perlu jeda agar radio/printer bangun dari idle; sesi yang sudah
    // hidup tidak perlu menunggu selama itu.
    await sleep(freshConnect ? 800 : 120);
    await sendBytesViaBle(session.writeChar, CMD.INIT());
    await sleep(200);
    payloadStarted = true;
    await sendBytesViaBle(session.writeChar, receiptBytes);
    // Beri waktu footer + perintah cut selesai sebelum kembali.
    await sleep(600);
  };

  const reusedSession = !!bleSession?.device.gatt?.connected;
  try {
    await send();
  } catch (err) {
    // Hanya ulangi bila tadi memakai sesi lama yang ternyata sudah mati (printer
    // sempat off) DAN belum ada byte struk yang terkirim. Selain itu lempar apa adanya.
    if (!reusedSession || payloadStarted) throw err;
    bleSession = null;
    notifyBleStatus();
    await send();
  }
}

// ─── Legacy printUtils stub (kept so existing imports don't break) ────────────
export const printUtils = {
  isSupported: () => 'bluetooth' in navigator,
  isBluetoothSupported: () =>
    'bluetooth' in navigator &&
    typeof (navigator as any).bluetooth?.requestDevice === 'function',
  isSerialSupported: () => 'serial' in navigator,
  isConnected: () => false,
  connect: async () => ({ success: true, message: '' }),
  disconnect: async () => { },
  printReceipt: async () => ({ success: false, message: 'Use connectAndPrint()' }),
};

// ─── Window/PDF Print (browser print dialog) ──────────────────────────────────

export function printReceiptHTML(data: PrintData): void {
  const fmt = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })
      .format(n || 0);

  const fmtDate = (s: string) => {
    try {
      return new Date(s).toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
      });
    } catch { return s; }
  };

  const row = (lbl: string, val: string, bold = false) =>
    `<tr><td style="padding:1px 0">${lbl}</td><td style="text-align:right;${bold ? 'font-weight:700' : ''}">${val}</td></tr>`;

  const layananHTML = (data.layanan_items || []).map(l => `
    <tr>
      <td colspan="2" style="font-weight:700;padding-top:6px">${l.nama_layanan.toUpperCase()}</td>
    </tr>
    <tr>
      <td style="padding-left:8px;color:#555">${(() => {
        const label = (l.mekanikList && l.mekanikList.length > 0) ? l.mekanikList.join(', ') : (l.mekanik ?? '');
        return label ? `Mekanik: ${label}` : '';
      })()}</td>
      <td style="text-align:right">${fmt(l.harga)}</td>
    </tr>
  `).join('');

  const itemsHTML = data.items.map(item => `
    <tr>
      <td colspan="2" style="font-weight:700;padding-top:6px">${item.nama_barang.toUpperCase()}</td>
    </tr>
    <tr>
      <td style="padding-left:8px;color:#555">${item.jumlah} x ${fmt(item.harga_satuan)}</td>
      <td style="text-align:right">${fmt(item.subtotal)}</td>
    </tr>
  `).join('');

  const kendaraan = data.kendaraan;
  const merkTipe = kendaraan ? [kendaraan.merk, kendaraan.tipe].filter(Boolean).join(' / ') : '';
  const kendaraanHTML = kendaraan && (kendaraan.nomor_polisi || merkTipe || kendaraan.km)
    ? `<hr class="divider">
    <div class="section-title">KENDARAAN</div>
    <hr class="divider">
    <table>
      ${kendaraan.nomor_polisi ? row('No. Polisi', kendaraan.nomor_polisi, true) : ''}
      ${merkTipe ? row('Kendaraan', merkTipe) : ''}
      ${kendaraan.km && kendaraan.km > 0 ? row('KM Servis', `${kendaraan.km.toLocaleString('id-ID')} km`) : ''}
    </table>`
    : '';

  const keluhanHTML = data.keluhan && data.keluhan.trim()
    ? `<hr class="divider">
    <div class="section-title">KELUHAN</div>
    <hr class="divider">
    <p style="font-size:11.5px;white-space:pre-wrap">${data.keluhan}</p>`
    : '';

  const breakdownHTML = [
    data.subtotal_barang && data.subtotal_barang > 0
      ? row('Subtotal', fmt(data.subtotal_barang)) : '',
    data.diskon && data.diskon > 0
      ? row(data.diskon_persen ? `Diskon (${data.diskon_persen}%)` : 'Diskon', `-${fmt(data.diskon)}`) : '',
    data.nominal_promo && data.nominal_promo > 0
      ? row(data.promo_kode ? `Promo (${data.promo_kode})` : 'Promo', `-${fmt(data.nominal_promo)}`) : '',
    data.nilai_pajak && data.nilai_pajak > 0
      ? row('Pajak', fmt(data.nilai_pajak)) : '',
    data.nilai_tarif_layanan && data.nilai_tarif_layanan > 0
      ? row('Fee', fmt(data.nilai_tarif_layanan)) : '',
    data.selisih_pembulatan && data.selisih_pembulatan !== 0
      ? row('Pembulatan', fmt(data.selisih_pembulatan)) : '',
  ].join('');

  const judulStruk = data.judul_struk || 'STRUK SERVIS';
  const labelPihak = data.label_pihak || 'Pelanggan';
  const labelItems = data.label_items || 'SPAREPART';
  const footerLines = data.footer_lines && data.footer_lines.length > 0
    ? data.footer_lines
    : ['Terima kasih atas kepercayaan Anda', 'Barang yang sudah dibeli', 'tidak dapat dikembalikan'];

  const paymentHTML = [
    data.metode_bayar ? row('Metode Bayar', data.metode_bayar.toUpperCase(), true) : '',
    data.nominal_diterima && data.nominal_diterima > 0
      ? row('Diterima', fmt(data.nominal_diterima)) : '',
    data.kembalian != null && data.kembalian >= 0
      ? row('Kembalian', fmt(data.kembalian), true) : '',
    row('Status', data.status_transaksi.replace('_', ' ').toUpperCase()),
  ].join('');

  const cicilanListHTML = (data.cicilan_items || []).map((c, idx) => `
    <tr>
      <td style="${c.cancelled ? 'text-decoration:line-through;color:#999' : ''}">
        #${c.cicilan_ke ?? idx + 1} ${fmtDate(c.tanggal)}${c.metode ? ' · ' + c.metode : ''}${c.cancelled ? ' (Batal)' : ''}
      </td>
      <td style="text-align:right;${c.cancelled ? 'text-decoration:line-through;color:#999' : ''}">${fmt(c.nominal)}</td>
    </tr>
  `).join('');

  const cicilanHTML = data.status_transaksi === 'cicil'
    ? `<hr class="divider">
    <div class="section-title">PEMBAYARAN TEMPO</div>
    <hr class="divider">
    <table>
      ${row('Total Dibayar', fmt(data.total_dibayar ?? 0))}
      ${row('Sisa Hutang', fmt(data.sisa_hutang ?? 0), true)}
      ${data.jatuh_tempo ? row('Jatuh Tempo', fmtDate(data.jatuh_tempo)) : ''}
    </table>
    ${cicilanListHTML ? `<p style="font-weight:700;font-size:11px;margin-top:6px">Riwayat Angsuran</p><table>${cicilanListHTML}</table>` : ''}`
    : '';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${judulStruk} ${data.kode_transaksi}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Share Tech Mono', 'Courier New', monospace;
      font-size: 12px;
      background: #f0f0f0;
      display: flex;
      justify-content: center;
      padding: 20px;
    }
    .receipt {
      background: #fff;
      width: 88mm;
      padding: 12px 10px;
      border-radius: 2px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    }
    .header { text-align: center; margin-bottom: 8px; }
    .store-name { font-size: 18px; font-weight: 900; letter-spacing: 1px; }
    .divider { border: none; border-top: 1px dashed #333; margin: 6px 0; }
    .divider-solid { border: none; border-top: 2px solid #333; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { vertical-align: top; font-size: 11.5px; }
    .section-title { font-weight: 900; font-size: 12px; margin: 6px 0 2px; text-decoration: underline; }
    .total-row td { font-size: 15px; font-weight: 900; padding: 4px 0; }
    .footer { text-align: center; margin-top: 10px; font-size: 11px; color: #555; }
    @media print {
      body { background: transparent; padding: 0; }
      .receipt { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      ${data.merchant?.logo ? `<img src="${data.merchant.logo}" alt="" style="max-width:48mm;max-height:24mm;object-fit:contain;margin:0 auto 6px;display:block" />` : ''}
      <div class="store-name">${data.merchant?.nama || 'BENGKEL MOTOR'}</div>
      ${data.merchant
        ? `${data.merchant.cabang ? `<div>${data.merchant.cabang}</div>` : ''}
           ${data.merchant.alamat ? `<div>${data.merchant.alamat}</div>` : ''}
           ${data.merchant.telepon ? `<div>Telp: ${data.merchant.telepon}</div>` : ''}`
        : `<div>Jl. Contoh No. 123</div><div>Telp: (021) 1234567</div>`}
    </div>
    <hr class="divider-solid">
    <div class="section-title">${judulStruk}</div>
    <hr class="divider">
    <table>
      <tr><td>Kode Trx</td><td style="text-align:right">${data.kode_transaksi}</td></tr>
      <tr><td>Tanggal</td><td style="text-align:right">${fmtDate(data.tanggal_transaksi)}</td></tr>
      <tr><td>${labelPihak}</td><td style="text-align:right;font-weight:700">${data.pelanggan.nama}</td></tr>
      ${data.pelanggan.no_hp ? `<tr><td>HP</td><td style="text-align:right">${data.pelanggan.no_hp}</td></tr>` : ''}
    </table>
    ${kendaraanHTML}
    ${keluhanHTML}
    ${layananHTML ? `<hr class="divider">
    <div class="section-title">LAYANAN</div>
    <hr class="divider">
    <table>${layananHTML}</table>` : ''}
    ${itemsHTML ? `<hr class="divider">
    <div class="section-title">${labelItems}</div>
    <hr class="divider">
    <table>${itemsHTML}</table>` : ''}
    <hr class="divider">
    <table>${breakdownHTML}</table>
    <hr class="divider-solid">
    <table class="total-row">
      <tr><td>TOTAL</td><td style="text-align:right">${fmt(data.total_harga)}</td></tr>
    </table>
    <hr class="divider-solid">
    <table>${paymentHTML}</table>
    ${cicilanHTML}
    <hr class="divider">
    <div class="footer">
      ${footerLines.map(fl => `<p>${fl}</p>`).join('')}
    </div>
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

// ─── USB / Serial Print ────────────────────────────────────────────────────────
//
// IMPORTANT: serial.requestPort() MUST be the very first await from the click
// handler (same rule as bluetooth.requestDevice). Call requestSerialPort() from
// the button onClick, then pass the port to printToSerialPort().

/** Step 1 – call this as the FIRST await in the onClick handler */
export async function requestSerialPort(): Promise<SerialPort> {
  if (!('serial' in navigator)) {
    throw new Error('Web Serial API tidak didukung. Gunakan Chrome/Edge terbaru.');
  }
  return (navigator as any).serial.requestPort();
}

/** Step 2 – open & write receipt; pass the port from requestSerialPort() or getPorts() */
export async function printToSerialPort(port: SerialPort, data: PrintData, baudRate = 115200): Promise<void> {
  const receiptBytes = buildReceiptBytes(await withLogoRaster(data));
  await printRawSerial(port, receiptBytes, baudRate);
}

/**
 * Kirim byte ESC/POS mentah (struk ATAU label) ke port serial/USB.
 * Menangani buka port (dengan retry), tunggu stabilisasi, write per-chunk, tutup.
 */
export async function printRawSerial(port: SerialPort, receiptBytes: Uint8Array, baudRate = 115200): Promise<void> {
  if (!('serial' in navigator)) {
    throw new Error('Web Serial API tidak didukung. Gunakan Chrome/Edge terbaru.');
  }

  // If the port is already open from a previous incomplete session, close it first
  try {
    // readable/writable being non-null means the port is still open
    if ((port as any).readable || (port as any).writable) {
      console.warn('[PrintToSerial] Port masih terbuka dari sesi sebelumnya, menutup dulu...');
      try { await port.close(); } catch (_) { /* ignore */ }
      await new Promise(r => setTimeout(r, 500));
    }
  } catch (_) { /* ignore state check errors */ }

  // Open the port with retry logic
  const openPort = async (baud: number) => {
    try {
      console.log(`[PrintToSerial] Membuka port dengan baudRate: ${baud}...`);
      await port.open({ baudRate: baud, dataBits: 8, stopBits: 1, parity: 'none' });
      return true;
    } catch (openErr: any) {
      const msg = openErr.message || '';
      const isBusy = openErr.name === 'InvalidStateError' || msg.includes('already open');
      const isFailed = msg.includes('Failed to open serial port');

      if (isBusy || isFailed) {
        console.warn(`[PrintToSerial] Port sibuk/gagal (${openErr.name}), mencoba tutup dan ulangi...`);
        try { await port.close(); } catch (_) { /* ignore */ }
        await new Promise(r => setTimeout(r, 1000));

        // Final attempt
        await port.open({ baudRate: baud, dataBits: 8, stopBits: 1, parity: 'none' });
        return true;
      }
      throw openErr;
    }
  };

  try {
    await openPort(baudRate);
  } catch (err: any) {
    let extra = 'Pastikan Bluetooth printer sudah "Connected" di menu sistem macOS.';
    if (err.name === 'NetworkError' || err.message?.includes('denied')) {
      extra = 'Akses ditolak. Jika Anda pernah menginstall DRIVER printer (pkg/dmg) untuk Mac ini, driver tersebut mungkin memblokir akses browser. Gunakan printer hanya via Bluetooth pairing standar.';
    }
    throw new Error(`Gagal membuka port: ${err.message || err}. ${extra}`);
  }

  if (!port.writable) {
    try { await port.close(); } catch (_) { /* ignore */ }
    throw new Error('Port berhasil dibuka tapi tidak bisa ditulisi (No writable stream).');
  }

  // Wait for Bluetooth SPP connection to fully stabilize
  // macOS cu.* ports need time for the underlying radio to sync
  await new Promise(r => setTimeout(r, 2000));

  const writer = port.writable.getWriter();
  try {
    const CHUNK = 64;
    console.log(`[PrintToSerial] Mengirim ${receiptBytes.length} bytes ke printer (${Math.ceil(receiptBytes.length / CHUNK)} chunks)...`);

    for (let i = 0; i < receiptBytes.length; i += CHUNK) {
      const chunk = receiptBytes.slice(i, i + CHUNK);
      try {
        await writer.write(chunk);
      } catch (writeErr) {
        await new Promise(r => setTimeout(r, 150));
        await writer.write(chunk); // retry once
      }
      await new Promise(r => setTimeout(r, 40));
    }

    // Final flush
    await new Promise(r => setTimeout(r, 600));
    console.log('[PrintToSerial] Selesai mengirim data.');

  } catch (err: any) {
    throw new Error(`Gagal mengirim data ke printer: ${err.message || err}`);
  } finally {
    try { writer.releaseLock(); } catch (_) { /* ignore */ }
    try { await port.close(); } catch (_) { /* ignore close errors */ }
  }
}

/** @deprecated Use requestSerialPort() + printToSerialPort() instead */
export async function connectAndPrintSerial(data: PrintData): Promise<void> {
  const port = await requestSerialPort();
  await printToSerialPort(port, data);
}

// ─── WebUSB Print (USB printer-class devices, e.g. EPSON POS-80) ────────────────
//
// Printer USB "printer-class" (classCode 7) TIDAK terlihat oleh Web Serial API —
// hanya bisa dijangkau via WebUSB (navigator.usb). Aturan gesture sama: panggil
// requestUsbPrinter() sebagai await PERTAMA di onClick, lalu printToUsbPrinter().

const USB_PRINTER_CLASS = 7; // USB device class untuk printer

/** Step 1 – call this as the FIRST await in the onClick handler */
export async function requestUsbPrinter(): Promise<any> {
  if (!('usb' in navigator)) {
    throw new Error('WebUSB tidak didukung. Gunakan Chrome/Edge terbaru pada HTTPS atau localhost.');
  }
  return (navigator as any).usb.requestDevice({ filters: [{ classCode: USB_PRINTER_CLASS }] });
}

/** Perangkat USB yang sudah pernah diizinkan user (izin persisten). */
export async function getAuthorizedUsbDevices(): Promise<any[]> {
  if (!('usb' in navigator) || !((navigator as any).usb.getDevices)) return [];
  try {
    return await (navigator as any).usb.getDevices();
  } catch (e) {
    console.warn('Gagal mengambil daftar perangkat USB:', e);
    return [];
  }
}

/** Step 2 – open & write receipt to a USB printer-class device. */
export async function printToUsbPrinter(device: any, data: PrintData): Promise<void> {
  const receiptBytes = buildReceiptBytes(await withLogoRaster(data));
  await printRawUsb(device, receiptBytes);
}

/**
 * Kirim byte ESC/POS mentah ke printer USB printer-class via WebUSB.
 * Buka device, pilih konfigurasi, cari interface printer (class 7) + bulk OUT
 * endpoint, claim interface, kirim byte per-chunk, lalu release & close.
 */
export async function printRawUsb(device: any, receiptBytes: Uint8Array): Promise<void> {
  if (!('usb' in navigator)) {
    throw new Error('WebUSB tidak didukung. Gunakan Chrome/Edge terbaru pada HTTPS atau localhost.');
  }

  if (!device.opened) await device.open();
  if (device.configuration == null) await device.selectConfiguration(1);

  // Cari interface printer (class 7) dengan bulk OUT endpoint.
  let ifaceNum = -1;
  let epOut = -1;
  for (const cfg of device.configurations || []) {
    for (const iface of cfg.interfaces || []) {
      for (const alt of iface.alternates || []) {
        if (alt.interfaceClass === USB_PRINTER_CLASS) {
          const ep = (alt.endpoints || []).find(
            (e: any) => e.direction === 'out' && e.type === 'bulk',
          );
          if (ep) { ifaceNum = iface.interfaceNumber; epOut = ep.endpointNumber; break; }
        }
      }
      if (ifaceNum >= 0) break;
    }
    if (ifaceNum >= 0) break;
  }

  if (ifaceNum < 0 || epOut < 0) {
    throw new Error('Endpoint printer USB tidak ditemukan. Pastikan perangkat adalah printer USB (ESC/POS).');
  }

  try {
    await device.claimInterface(ifaceNum);
  } catch (err: any) {
    throw new Error(
      `Gagal mengambil akses printer USB (${err?.message || err}). ` +
      'macOS: hapus printer dari System Settings > Printers & Scanners, cabut-colok ulang, coba lagi. ' +
      'Windows: ganti driver printer ke WinUSB via Zadig. ' +
      'Bila tetap gagal, gunakan opsi PDF/Browser.',
    );
  }

  try {
    const CHUNK = 8000; // WebUSB bulk transfer — tak butuh baud/delay seperti serial
    for (let i = 0; i < receiptBytes.length; i += CHUNK) {
      await device.transferOut(epOut, receiptBytes.slice(i, i + CHUNK));
    }
  } catch (err: any) {
    throw new Error(`Gagal mengirim data ke printer USB: ${err?.message || err}`);
  } finally {
    try { await device.releaseInterface(ifaceNum); } catch (_) { /* ignore */ }
    try { await device.close(); } catch (_) { /* ignore */ }
  }
}
