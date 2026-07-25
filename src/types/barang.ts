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
