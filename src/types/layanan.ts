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
