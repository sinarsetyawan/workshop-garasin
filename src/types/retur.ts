// Interface untuk data retur
export interface Retur {
  id: number;
  id_merchant: number;
  id_transaksi: number;
  kode_retur: string;
  jenis_retur: 'barang' | 'uang' | 'barang_uang';
  total_retur_barang: number;
  total_retur_uang: number;
  metode_pengembalian: string;
  alasan_retur: string;
  catatan_retur?: string;
  status_retur: 'pending' | 'approved' | 'completed' | 'rejected';
  tanggal_retur: string;
  tanggal_approved?: string;
  tanggal_completed?: string;
  approved_by?: string;
  alasan_reject?: string;
  created_at: string;
  updated_at: string;
}

// Interface untuk detail barang retur
export interface ReturBarang {
  id: number;
  id_retur: number;
  id_barang: number;
  nama_barang: string;
  jumlah_retur: number;
  harga_satuan: number;
  subtotal_retur: number;
  kondisi_barang: 'baik' | 'rusak' | 'cacat' | 'tidak_sesuai';
  keterangan?: string;
  satuan?: string;
  stok_saat_ini?: string;
  created_at: string;
  updated_at: string;
}

// Interface untuk retur dengan detail barang
export interface ReturWithDetails extends Retur {
  barang: ReturBarang[];
  kode_transaksi?: string;
  nama_pelanggan?: string;
  no_telepon?: string;
  transaksi?: {
    id: number;
    kode_transaksi: string;
    nama_pelanggan: string;
    total_biaya: number;
    status_transaksi: string;
  };
}

// Interface untuk form create retur
export interface CreateReturRequest {
  id_transaksi: number;
  jenis_retur: 'barang' | 'uang' | 'barang_uang';
  alasan_retur: string;
  catatan_retur?: string;
  metode_retur: string;
  metode_pengembalian: string;
  total_retur_uang?: number;
  barang_retur?: {
    id_barang: number;
    jumlah_retur: number;
    kondisi_barang: 'baik' | 'rusak' | 'cacat' | 'tidak_sesuai';
    keterangan?: string;
  }[];
}

// Interface untuk filter retur
export interface ReturFilter {
  page?: number;
  limit?: number;
  status?: 'pending' | 'approved' | 'completed' | 'rejected';
  jenis_retur?: 'barang' | 'uang' | 'barang_uang';
  tanggal_dari?: string;
  tanggal_sampai?: string;
  search?: string;
}

// Interface untuk laporan retur
export interface LaporanRetur {
  total_retur: number;
  total_retur_barang: number;
  total_retur_uang: number;
  retur_per_status: {
    pending: number;
    approved: number;
    completed: number;
    rejected: number;
  };
  retur_per_jenis: {
    barang: number;
    uang: number;
    barang_uang: number;
  };
  trend_bulanan: {
    bulan: string;
    total_retur: number;
    total_nilai: number;
  }[];
}

// Interface untuk response API
export interface ReturResponse {
  status: boolean;
  message: string;
  data: Retur[];
  pagination?: {
    current_page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface ReturDetailResponse {
  status: boolean;
  message: string;
  data: ReturWithDetails;
}

export interface LaporanReturResponse {
  status: boolean;
  message: string;
  data: LaporanRetur;
}

// Interface untuk reject retur
export interface RejectReturRequest {
  alasan_reject: string;
}

// Enum untuk status retur
export enum StatusRetur {
  PENDING = 'pending',
  APPROVED = 'approved',
  COMPLETED = 'completed',
  REJECTED = 'rejected'
}

// Enum untuk jenis retur
export enum JenisRetur {
  BARANG = 'barang',
  UANG = 'uang',
  BARANG_UANG = 'barang_uang'
}

// Enum untuk kondisi barang
export enum KondisiBarang {
  BAIK = 'baik',
  RUSAK = 'rusak',
  CACAT = 'cacat',
  TIDAK_SESUAI = 'tidak_sesuai'
}

// Helper function untuk format status
export const getStatusReturLabel = (status: StatusRetur): string => {
  const labels = {
    [StatusRetur.PENDING]: 'Menunggu Persetujuan',
    [StatusRetur.APPROVED]: 'Disetujui',
    [StatusRetur.COMPLETED]: 'Selesai',
    [StatusRetur.REJECTED]: 'Ditolak'
  };
  return labels[status] || status;
};

// Helper function untuk format jenis retur
export const getJenisReturLabel = (jenis: JenisRetur): string => {
  const labels = {
    [JenisRetur.BARANG]: 'Retur Barang',
    [JenisRetur.UANG]: 'Refund Uang',
    [JenisRetur.BARANG_UANG]: 'Retur Barang + Uang'
  };
  return labels[jenis] || jenis;
};

// Helper function untuk format kondisi barang
export const getKondisiBarangLabel = (kondisi: KondisiBarang): string => {
  const labels = {
    [KondisiBarang.BAIK]: 'Baik',
    [KondisiBarang.RUSAK]: 'Rusak',
    [KondisiBarang.CACAT]: 'Cacat',
    [KondisiBarang.TIDAK_SESUAI]: 'Tidak Sesuai'
  };
  return labels[kondisi] || kondisi;
};

// Helper function untuk warna kondisi barang
export const getKondisiBarangColor = (kondisi: KondisiBarang): string => {
  const colors = {
    [KondisiBarang.BAIK]: 'bg-green-100 text-green-800',
    [KondisiBarang.RUSAK]: 'bg-red-100 text-red-800',
    [KondisiBarang.CACAT]: 'bg-orange-100 text-orange-800',
    [KondisiBarang.TIDAK_SESUAI]: 'bg-yellow-100 text-yellow-800'
  };
  return colors[kondisi] || 'bg-gray-100 text-gray-800';
};

// Helper function untuk warna status
export const getStatusReturColor = (status: StatusRetur): string => {
  const colors = {
    [StatusRetur.PENDING]: 'bg-yellow-100 text-yellow-800',
    [StatusRetur.APPROVED]: 'bg-blue-100 text-blue-800',
    [StatusRetur.COMPLETED]: 'bg-green-100 text-green-800',
    [StatusRetur.REJECTED]: 'bg-red-100 text-red-800'
  };
  return colors[status] || 'bg-gray-100 text-gray-800';
};