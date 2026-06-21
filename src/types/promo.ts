// Tipe untuk modul Promo (selaras DTO backend PromoController / constant Promo*)

export interface PromoTarget {
  id?: number;
  targetType: string;
  targetId?: number | null;
}

export interface PromoRule {
  id?: number;
  ruleType: string;
  operator?: string | null;
  ruleValue?: string | null;
}

export interface PromoBenefit {
  id?: number;
  benefitType: string;
  benefitValue?: number | null;
  targetType?: string | null;
  targetId?: number | null;
}

export interface Promo {
  id: number;
  kode?: string | null;
  nama: string;
  deskripsi?: string | null;
  promoKind: string;
  cabangId?: number | null;
  namaCabang?: string | null;
  tanggalMulai: string;
  tanggalSelesai: string;
  kuota?: number | null;
  kuotaTerpakai?: number | null;
  status: string;
  createdAt?: string;
  updatedAt?: string | null;
  targets: PromoTarget[];
  rules: PromoRule[];
  benefits: PromoBenefit[];
}

export interface PromoValid {
  promoId: number;
  kode?: string | null;
  nama: string;
  benefitType: string;
  benefitValue?: number | null;
  discountAmount: number;
}

export interface PaginationInfo {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// ─── Opsi MVP (selaras constant backend) ─────────────────────────────────────

export const PROMO_KIND_OPTIONS = [
  { value: 'PROMOTION', label: 'Promosi' },
  { value: 'VOUCHER', label: 'Voucher' },
];

export const TARGET_TYPE_OPTIONS = [
  { value: 'ALL_TRANSACTION', label: 'Semua Transaksi' },
  { value: 'SERVICE', label: 'Layanan' },
  { value: 'PRODUCT', label: 'Barang' },
];

export const RULE_TYPE_OPTIONS = [
  { value: 'MIN_AMOUNT', label: 'Minimum Nominal' },
  { value: 'MIN_QTY', label: 'Minimum Qty' },
];

export const BENEFIT_TYPE_OPTIONS = [
  { value: 'PERCENTAGE_DISCOUNT', label: 'Diskon Persentase (%)' },
  { value: 'FIXED_DISCOUNT', label: 'Diskon Nominal (Rp)' },
];
