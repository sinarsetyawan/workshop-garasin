// Transaksi Types
export interface TransaksiLayanan {
  id: number;
  layananId: number;
  namaLayanan: string;
  durasi?: number;
  hargaLayanan: number;
  mekanikId: number;
  namaMekanik: string;
  keterangan: string;
}

export interface TransaksiBarang {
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
  noTelepon: string | null;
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
  feePlatform: number;
  pajakPersen: number;
  nilaiPajak: number;
  totalBiaya: number;
  finalTotalBiaya: number;
  pembulatan: number;
  metodeBayar: string;
  nominalDiterima: number;
  kembalian: number;
  statusServis: string;
  statusPembayaran: string;
  tanggalBayar: string;
  keterangan: string;
  createdAt: string;
  updatedAt: string;
  layanan: TransaksiLayanan[];
  barang: TransaksiBarang[];
}

export interface TransaksiPaginationResponse {
  data: Transaksi[];
  currentPage: number;
  limit: number | null;
  perPage: number;
  total: number | null;
  totalData: number | null;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
  pagination: any | null;
  search_info: any | null;
}

export interface TransaksiApiResponse {
  status: boolean;
  message: string;
  data: TransaksiPaginationResponse;
}

// Refund Types
export interface RefundDetailItem {
  id: number;
  transaksiBarangId: number | null;
  transaksiLayananId: number | null;
  namaItem: string;
  tipeItem: 'barang' | 'layanan';
  qty: number;
  harga: number;
  subtotal: number;
  diskon: number;
  pajak: number;
}

export interface RefundItem {
  id: number;
  transaksiId: number;
  kodeTransaksi: string;
  kodeRefund: string;
  subTotalRefund: number;
  totalRefundPotongan: number;
  totalPajakRefund: number;
  totalDiskonRefund: number;
  totalRefund: number;
  metodePengembalian: string;
  alasan: string;
  status: string;
  createdAt: string;
  createdBy: number;
  perusahaanId: number;
  cabangId: number;
  details: RefundDetailItem[];
}

export interface RefundPaginationResponse {
  data: RefundItem[];
  currentPage: number;
  limit: number | null;
  perPage: number;
  total: number | null;
  totalData: number | null;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
  pagination: any | null;
  search_info: any | null;
}

export interface RefundApiResponse {
  status: boolean;
  message: string;
  data: RefundPaginationResponse;
}

// Form State Types
export interface RefundFormDetail {
  id: number;
  transaksiBarangId: number;
  transaksiLayananId: number;
  tipeItem: 'barang' | 'layanan';
  namaItem: string;
  harga: number;
  maxJumlah: number;
  jumlah: number;
}

export interface TransaksiInfoDisplay {
  kodeTransaksi: string;
  namaPelanggan: string;
  nomorPolisi: string;
  merkKendaraan: string;
  tipeKendaraan: string;
  tanggalServis: string;
  subtotalLayanan: number;
  subtotalBarang: number;
  totalBiaya: number;
  statusServis: string;
  statusPembayaran: string;
  tanggalBayar: string;
  createdAt: string;
  layanan: Array<{
    id: number;
    namaLayanan: string;
    durasi?: number;
    hargaLayanan: number;
    namaMekanik: string;
  }>;
  barang: Array<{
    id: number;
    namaBarang: string;
    kodeBarang: string;
    jumlah: number;
    hargaSatuan: number;
    subtotal: number;
    satuan: string;
  }>;
}
