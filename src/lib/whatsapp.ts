// Util WhatsApp (wa.me) — bangun pesan "detail tagihan" / info antrian dari
// struktur cetak yang sudah ada (PrintData / AntrianTicketData), lalu buka wa.me.
//
// Pesan sengaja teks polos (bukan ESC/POS) supaya rapi di chat WhatsApp. Urutan &
// label meniru buildReceiptBytes()/buildAntrianTicketBytes() di thermal-printer.ts.

import { formatCurrency, formatDateTime } from '@/lib/format';
import type { PrintData, AntrianTicketData } from '@/lib/thermal-printer';

// Normalisasi nomor ke format internasional tanpa "+" (siap dipakai wa.me).
//  - ambil digit saja
//  - awalan "0" (nomor lokal) → "62"
//  - awalan "620..." (mis. dari "+620..") → "62.."
//  - kembalikan '' bila kosong/tidak ada digit
export function normalizePhone(raw?: string | null): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  // "620812.." (0 nyasar setelah kode negara) → "62812.."
  if (digits.startsWith('620')) digits = '62' + digits.slice(3);
  return digits;
}

// URL wa.me. Bila nomor kosong, tetap kirim ?text supaya user bisa memilih kontak.
export function buildWaLink(phone: string | null | undefined, message: string): string {
  const num = normalizePhone(phone);
  const text = encodeURIComponent(message);
  return num ? `https://wa.me/${num}?text=${text}` : `https://wa.me/?text=${text}`;
}

// Buka WhatsApp di tab baru.
export function openWhatsApp(phone: string | null | undefined, message: string): void {
  window.open(buildWaLink(phone, message), '_blank');
}

// ─── Pesan detail tagihan (dari PrintData) ────────────────────────────────────

const SEP = '--------------------------------';

// Baris "Label: nilai".
function row(label: string, value: string): string {
  return `${label}: ${value}`;
}

export function buildTagihanMessage(data: PrintData): string {
  const lines: string[] = [];

  // Header cabang / merchant
  if (data.merchant?.nama) lines.push(`*${data.merchant.nama.toUpperCase()}*`);
  if (data.merchant?.cabang) lines.push(data.merchant.cabang);
  if (data.merchant?.alamat) lines.push(data.merchant.alamat);
  if (data.merchant?.telepon) lines.push(`Telp: ${data.merchant.telepon}`);
  if (lines.length) lines.push(SEP);

  // Info transaksi
  lines.push(`*${data.judul_struk || 'DETAIL TAGIHAN'}*`);
  lines.push(row('Kode', data.kode_transaksi));
  lines.push(row('Tanggal', formatDateTime(data.tanggal_transaksi)));
  lines.push(row(data.label_pihak || 'Pelanggan', data.pelanggan.nama));
  if (data.pelanggan.no_hp) lines.push(row('HP', data.pelanggan.no_hp));

  // Kendaraan (servis)
  const k = data.kendaraan;
  if (k && (k.nomor_polisi || k.merk || k.tipe || k.km)) {
    lines.push(SEP);
    lines.push('*KENDARAAN*');
    if (k.nomor_polisi) lines.push(row('No. Polisi', k.nomor_polisi));
    const merkTipe = [k.merk, k.tipe].filter(Boolean).join(' / ');
    if (merkTipe) lines.push(row('Kendaraan', merkTipe));
    if (k.km != null && k.km > 0) lines.push(row('KM Servis', `${k.km.toLocaleString('id-ID')} km`));
  }

  // Keluhan
  if (data.keluhan && data.keluhan.trim()) {
    lines.push(SEP);
    lines.push('*KELUHAN*');
    lines.push(data.keluhan.trim());
  }

  // Layanan / jasa
  if (data.layanan_items && data.layanan_items.length > 0) {
    lines.push(SEP);
    lines.push('*LAYANAN*');
    for (const l of data.layanan_items) {
      lines.push(`• ${l.nama_layanan.toUpperCase()}${l.mekanik ? ` (${l.mekanik})` : ''}`);
      lines.push(`  ${formatCurrency(l.harga)}`);
    }
  }

  // Barang / sparepart
  if (data.items && data.items.length > 0) {
    lines.push(SEP);
    lines.push(`*${data.label_items || 'SPAREPART'}*`);
    for (const it of data.items) {
      lines.push(`• ${it.nama_barang.toUpperCase()}`);
      lines.push(`  ${it.jumlah} x ${formatCurrency(it.harga_satuan)} = ${formatCurrency(it.subtotal)}`);
    }
  }

  // Rincian biaya
  lines.push(SEP);
  if (data.subtotal_barang != null && data.subtotal_barang > 0)
    lines.push(row('Subtotal', formatCurrency(data.subtotal_barang)));
  if (data.diskon != null && data.diskon > 0)
    lines.push(row(data.diskon_persen ? `Diskon (${data.diskon_persen}%)` : 'Diskon', `-${formatCurrency(data.diskon)}`));
  if (data.nominal_promo != null && data.nominal_promo > 0)
    lines.push(row(data.promo_kode ? `Promo (${data.promo_kode})` : 'Promo', `-${formatCurrency(data.nominal_promo)}`));
  if (data.nilai_pajak != null && data.nilai_pajak > 0)
    lines.push(row('Pajak', formatCurrency(data.nilai_pajak)));
  if (data.nilai_tarif_layanan != null && data.nilai_tarif_layanan > 0)
    lines.push(row('Fee', formatCurrency(data.nilai_tarif_layanan)));
  if (data.selisih_pembulatan != null && data.selisih_pembulatan !== 0)
    lines.push(row('Pembulatan', formatCurrency(data.selisih_pembulatan)));

  // Total
  lines.push(SEP);
  lines.push(`*TOTAL: ${formatCurrency(data.total_harga)}*`);
  lines.push(SEP);

  // Pembayaran
  if (data.metode_bayar) lines.push(row('Metode', data.metode_bayar.toUpperCase()));
  if (data.nominal_diterima != null && data.nominal_diterima > 0)
    lines.push(row('Diterima', formatCurrency(data.nominal_diterima)));
  if (data.kembalian != null && data.kembalian >= 0)
    lines.push(row('Kembalian', formatCurrency(data.kembalian)));
  lines.push(row('Status', data.status_transaksi.replace('_', ' ').toUpperCase()));

  // Tempo / cicilan
  if (data.status_transaksi === 'cicil') {
    lines.push(SEP);
    lines.push('*PEMBAYARAN TEMPO*');
    lines.push(row('Total Dibayar', formatCurrency(data.total_dibayar ?? 0)));
    lines.push(row('Sisa Hutang', formatCurrency(data.sisa_hutang ?? 0)));
    if (data.jatuh_tempo) lines.push(row('Jatuh Tempo', formatDateTime(data.jatuh_tempo)));
  }

  return lines.join('\n');
}

// ─── Pesan info antrian (dari AntrianTicketData) ──────────────────────────────

export function buildAntrianMessage(data: AntrianTicketData): string {
  const lines: string[] = [];
  if (data.merchant?.nama) lines.push(`*${data.merchant.nama.toUpperCase()}*`);
  if (data.merchant?.cabang) lines.push(data.merchant.cabang);
  if (data.merchant?.alamat) lines.push(data.merchant.alamat);
  if (data.merchant?.telepon) lines.push(`Telp: ${data.merchant.telepon}`);
  if (lines.length) lines.push(SEP);

  lines.push('NOMOR ANTRIAN');
  lines.push(`*${data.nomorAntrian}*`);
  lines.push(SEP);

  if (data.namaPelanggan) lines.push(row('Pelanggan', data.namaPelanggan));
  if (data.noHpPelanggan) lines.push(row('No. HP', data.noHpPelanggan));
  if (data.tanggal) lines.push(row('Tanggal', formatDateTime(data.tanggal)));
  if (data.statusLabel) lines.push(row('Status', data.statusLabel));

  lines.push(SEP);
  lines.push('Mohon menunggu hingga nomor antrian Anda dipanggil. Terima kasih.');

  return lines.join('\n');
}
