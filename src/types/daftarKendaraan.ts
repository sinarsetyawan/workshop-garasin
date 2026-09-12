// Tipe impor massal daftar kendaraan — cermin response backend DaftarKendaraanController.

export interface ImportDaftarKendaraanItem {
  rowNumber: number;
  merk: string;
  tipe: string;
}

/** Hasil satu baris impor. */
export interface ImportDaftarKendaraanRowResult {
  rowNumber: number;
  success: boolean;
  merk: string;
  tipe: string;
  message: string;
}

export interface ImportDaftarKendaraanResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  results: ImportDaftarKendaraanRowResult[];
}
