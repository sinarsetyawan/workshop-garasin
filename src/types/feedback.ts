// Tipe & konstanta feedback pelanggan (admin UI).
import { PaginationInfo } from './promo';

export type { PaginationInfo };

export interface FeedbackRating {
  kategori: string;
  rating: number;
}

export interface Feedback {
  transaksiId: number;
  kodeTransaksi: string;
  pelangganId?: number | null;
  pelangganNama: string;
  cabangId?: number | null;
  namaCabang?: string | null;
  komentar?: string | null;
  balasan?: string | null;
  status: string;
  avgRating: number;
  createdAt?: string;
  ratings: FeedbackRating[];
}

// Ringkasan laporan feedback (mirror FeedbackReportSummary di backend).
export interface FeedbackReportSummary {
  totalFeedback: number;
  avgRating: number;
  distribusi: Record<string, number>; // { "1": n, ... "5": n }
}

export const FEEDBACK_KATEGORI_OPTIONS = [
  { value: 'PELAYANAN_KASIR', label: 'Pelayanan kasir' },
  { value: 'KECEPATAN_SERVIS', label: 'Kecepatan servis' },
  { value: 'KERAMAHAN_MEKANIK', label: 'Keramahan mekanik' },
  { value: 'KEBERSIHAN_BENGKEL', label: 'Kebersihan bengkel' },
];

export const FEEDBACK_STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Baru' },
  { value: 'RESOLVED', label: 'Ditangani' },
  { value: 'CLOSED', label: 'Ditutup' },
];

export const feedbackKategoriLabel = (value: string): string =>
  FEEDBACK_KATEGORI_OPTIONS.find((o) => o.value === value)?.label ?? value;

export const feedbackStatusLabel = (value: string): string =>
  FEEDBACK_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value;
