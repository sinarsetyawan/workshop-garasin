// Tipe impor massal kategori barang — cermin response backend KategoriBarangController.

export interface ImportKategoriBarangItem {
  rowNumber: number;
  nama: string;
  status?: string;
}

/** Hasil satu baris impor. */
export interface ImportKategoriBarangRowResult {
  rowNumber: number;
  success: boolean;
  nama: string;
  message: string;
}

export interface ImportKategoriBarangResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  results: ImportKategoriBarangRowResult[];
}
