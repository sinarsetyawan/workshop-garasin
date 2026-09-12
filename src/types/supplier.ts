// Tipe impor massal supplier — cermin response backend SupplierController.

export interface ImportSupplierItem {
  rowNumber: number;
  namaSupplier: string;
  noHp?: string;
  email?: string;
  alamat: string;
  namaKontak?: string;
}

/** Hasil satu baris impor. kodeSupplier kosong bila baris gagal. */
export interface ImportSupplierRowResult {
  rowNumber: number;
  success: boolean;
  kodeSupplier?: string | null;
  namaSupplier: string;
  message: string;
}

export interface ImportSupplierResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  results: ImportSupplierRowResult[];
}
