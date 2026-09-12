// Tipe domain layanan — cermin response backend LayananController.

export interface Layanan {
  id: number;
  kodeLayanan: string;
  // Nama efektif di cabang aktif (override cabang bila ada, jika tidak nama master).
  namaLayanan: string;
  namaLayananMaster?: string | null;
  namaOverride?: string | null;
  durasi: number;
  durasiMaster?: number | null;
  durasiOverride?: number | null;
  hargaLayanan: number;
  hargaLayananMaster?: number | null;
  hargaLayananOverride?: number | null;
  statusLayanan: string; // master "0" / "1"
  statusCabang?: string | null; // AKTIF / NON_AKTIF
  aktifDiCabangIni?: boolean;
  isPublish?: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface LayananCabangRow {
  cabangId: number;
  namaCabang: string;
  kodeCabang?: string;
  namaOverride?: string | null;
  hargaLayananOverride?: number | null;
  durasiOverride?: number | null;
  status?: string;
  isPublish?: boolean;
}

// ─── Impor massal layanan (POST /layanan/bulk) ──────────────────────────────

/**
 * Satu baris payload impor. Tidak ada kodeLayanan — kode selalu dibuat otomatis
 * oleh backend, sama seperti kodeBarang.
 */
export interface ImportLayananItem {
  rowNumber: number;
  namaLayanan: string;
  durasi: number;
  hargaLayanan: number;
  statusLayanan?: string;
  namaOverride?: string;
  hargaLayananOverride?: number;
  durasiOverride?: number;
}

/** Hasil satu baris impor. kodeLayanan kosong bila baris gagal. */
export interface ImportLayananRowResult {
  rowNumber: number;
  success: boolean;
  kodeLayanan?: string | null;
  namaLayanan: string;
  message: string;
}

export interface ImportLayananResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  results: ImportLayananRowResult[];
}
