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
  hargaBeli: number;
  hargaJual: number;
  supplierId: number | null;
  supplierNama: string | null;
  deskripsi: string;
  lokasiRak?: string;
  status: string; // "1" / "aktif"
  createdAt: string;
  updatedAt: string | null;
}
