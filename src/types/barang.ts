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
  namaBarang: string;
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
  status: string; // "AKTIF" / "NON_AKTIF"
  isReminder?: boolean;
  intervalKm?: number | null;
  intervalBulan?: number | null;
  barcodes?: string[]; // barcode pabrik; elemen pertama = barcode utama
  createdAt: string;
  updatedAt: string | null;
}
