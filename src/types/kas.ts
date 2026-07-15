// Cermin DTO backend modul Kas & Bank / Payment Engine.

export interface AkunKas {
  id: number;
  kode: string;
  nama: string;
  tipe: 'KAS' | 'BANK';
  nomorRekening?: string | null;
  atasNama?: string | null;
  saldoAwal?: number;
  saldoBerjalan?: number;
  isDefault?: boolean;
  isAktif?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface KategoriKas {
  id: number;
  kode: string;
  nama: string;
  arah: 'MASUK' | 'KELUAR';
  sumber: 'OTOMATIS' | 'MANUAL';
  isSistem?: boolean;
  isAktif?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MutasiKas {
  id: number;
  akunKasId: number;
  akunKasNama?: string;
  tanggal: string;
  arah: 'MASUK' | 'KELUAR';
  nominal: number;
  saldoSebelum: number;
  saldoSesudah: number;
  kategoriKasId?: number | null;
  kategoriKasNama?: string | null;
  pembayaranDetailId?: number | null;
  referensiTipe?: string | null;
  referensiId?: number | null;
  keterangan?: string | null;
  status: 'ACTIVE' | 'REVERSED';
  reversalOfId?: number | null;
  createdBy?: number | null;
  createdByNama?: string | null;
  createdAt?: string;
}

export interface ArusKasSummary {
  totalMasuk: number;
  totalKeluar: number;
  arusBersih: number;
  totalSaldoKas: number;
  totalSaldoBank: number;
  saldoPerAkun: AkunKas[];
}

export interface PembayaranDetail {
  id: number;
  metode: string;
  akunKasId: number;
  nominal: number;
  nominalDiterima?: number | null;
  kembalian?: number | null;
  referensiEksternal?: string | null;
}

export interface Pembayaran {
  id: number;
  kode: string;
  referensiTipe: string;
  referensiId?: number | null;
  arah: 'MASUK' | 'KELUAR';
  totalTagihan: number;
  totalDibayar: number;
  status: 'DRAFT' | 'POSTED' | 'VOID';
  tanggalBayar?: string | null;
  keterangan?: string | null;
  createdAt?: string;
  details?: PembayaranDetail[];
}
