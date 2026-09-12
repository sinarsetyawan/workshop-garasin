// Tipe domain barang/inventori — cermin response backend BarangController.

export interface Satuan {
  id: number;
  kodeSatuan: string;
  namaSatuan: string;
}

export interface Kategori {
  id: number;
  nama: string;
}

export interface SupplierRef {
  id: number;
  namaSupplier: string;
  // Kode unik per perusahaan: 2 digit nomor cabang + 3 digit sequence (mis. "01001").
  kodeSupplier?: string | null;
}

export interface Barang {
  id: number;
  // Nama efektif di cabang aktif (override cabang bila ada, jika tidak nama master).
  namaBarang: string;
  namaBarangMaster?: string | null;
  namaOverride?: string | null;
  kodeBarang: string;
  kategoriId: number | null;
  kategoriNama: string | null;
  satuanId: number;
  satuanNama: string;
  stok: number;
  stokMinimum: number;
  // Harga efektif di cabang aktif (override cabang bila ada, jika tidak harga master).
  hargaBeli: number;
  hargaJual: number;
  // Harga default master + nilai override cabang (untuk form).
  hargaBeliMaster?: number | null;
  hargaJualMaster?: number | null;
  hargaBeliOverride?: number | null;
  hargaJualOverride?: number | null;
  supplierId: number | null;
  supplierNama: string | null;
  deskripsi: string;
  lokasiRak?: string;
  status: string; // status master "AKTIF" / "NON_AKTIF"
  statusCabang?: string | null; // status barang_stok cabang aktif "AKTIF"/"NON_AKTIF" (null bila belum ada baris)
  isReminder?: boolean;
  intervalKm?: number | null;
  intervalBulan?: number | null;
  barcodes?: string[]; // barcode pabrik; elemen pertama = barcode utama
  // True bila master ini punya baris barang_stok AKTIF di cabang aktif (halaman Master Barang).
  aktifDiCabangIni?: boolean;
  createdAt: string;
  updatedAt: string | null;
}

// ─── Impor massal barang (POST /barang/bulk) ────────────────────────────────

/**
 * Satu baris payload impor. Kategori/Satuan/Supplier sudah di-resolve jadi ID di
 * sisi klien; stok selalu 0 dan kodeBarang dibuat backend.
 */
export interface ImportBarangItem {
  rowNumber: number;
  namaBarang: string;
  kategoriId: number;
  satuanId: number;
  hargaBeli: number;
  hargaJual: number;
  supplierId?: number;
  deskripsi?: string;
  intervalKm?: number;
  intervalBulan?: number;
  isReminder?: boolean;
  barcodes?: string[];
  stok?: number;
  stokMinimum?: number;
  lokasiRak?: string;
}

/** Hasil satu baris impor. kodeBarang kosong bila baris gagal. */
export interface ImportBarangRowResult {
  rowNumber: number;
  success: boolean;
  kodeBarang?: string | null;
  namaBarang: string;
  message: string;
}

export interface ImportBarangResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  results: ImportBarangRowResult[];
}
