// Tipe domain transaksi servis — cermin response backend TransaksiController.

export interface TransaksiLayananItem {
  id: number;
  layananId: number;
  namaLayanan: string;
  durasi?: number;
  hargaLayanan: number;
  mekanikId?: number;
  namaMekanik?: string;
  mekanikIds?: number[];
  namaMekanikList?: string[];
  keterangan: string;
}

export interface TransaksiBarangItem {
  id: number;
  barangId: number;
  namaBarang: string;
  kodeBarang: string;
  jumlah: number;
  hargaSatuan: number;
  subtotal: number;
  satuan: string;
}

export interface Transaksi {
  id: number;
  kodeTransaksi: string;
  pelangganId: number;
  namaPelanggan: string;
  kendaraanId: number;
  nomorPolisi: string;
  merkKendaraan: string;
  tipeKendaraan: string;
  tanggalServis: string;
  kmServis: number;
  keluhan: string;
  estimasiPengerjaan?: number;
  subtotalLayanan: number;
  subtotalBarang: number;
  diskon: number;
  diskonPersen: number;
  promoId?: number | null;
  promoKode?: string | null;
  promoNama?: string | null;
  nominalPromo?: number;
  feePlatform: number;
  pajakPersen: number;
  nilaiPajak: number;
  totalBiaya: number;
  pembulatan: number;
  finalTotalBiaya: number;
  metodeBayar: string;
  nominalDiterima: number;
  kembalian: number;
  statusServis: string;
  statusPembayaran: string;
  keterangan: string;
  createdAt: string;
  layanan: TransaksiLayananItem[];
  barang: TransaksiBarangItem[];
}

export interface LayananData {
  id: number;
  kodeLayanan?: string;
  namaLayanan: string;
  durasi?: number;
  hargaLayanan: number;
  statusLayanan: string;
  namaLayananMaster?: string | null;
  hargaLayananMaster?: number | null;
  durasiMaster?: number | null;
}

export interface MekanikData {
  id: number;
  nama: string;
  spesialisasi: string;
  status: string;
}
