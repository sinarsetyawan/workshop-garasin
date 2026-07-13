// Konstanta bersama — konsolidasi dari nilai hardcoded per halaman.

export const BOOKING_STATUS_OPTIONS = ['BOOKED', 'CHECKIN', 'CANCEL', 'NO_SHOW', 'DONE'] as const;
export type BookingStatus = (typeof BOOKING_STATUS_OPTIONS)[number];

export const CHANNEL_OPTIONS = [
  { value: 'ONLINE', label: 'Online', description: 'Booking dari aplikasi customer' },
  { value: 'FRONTDESK', label: 'Frontdesk', description: 'Dibuatkan staff untuk hari lain' },
  { value: 'WALK_IN', label: 'Walk-in', description: 'Datang langsung; bila hari ini → antrian otomatis' },
] as const;

export const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const HARI_LABELS_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

// ─── Badge status ────────────────────────────────────────────────────────────
// Config per konteks agar warna identik dengan implementasi lama
// (mis. 'proses' kuning di histori pelanggan, biru di list transaksi).

export type StatusBadgeConfig = Record<string, { label?: string; className: string }>;

export const STATUS_BADGE_FALLBACK_CLASS = 'bg-gray-100 text-gray-800';

// Dari pelanggan/page.tsx getStatusBadge (histori servis & pembayaran)
export const STATUS_BADGE_CONFIG: StatusBadgeConfig = {
  proses: { className: 'bg-yellow-100 text-yellow-800' },
  selesai: { className: 'bg-green-100 text-green-800' },
  batal: { className: 'bg-red-100 text-red-800' },
  draft: { className: 'bg-gray-100 text-gray-800' },
  in_progress: { className: 'bg-blue-100 text-blue-800' },
  waiting_approval: { className: 'bg-orange-100 text-orange-800' },
  done: { className: 'bg-green-100 text-green-800' },
  paid: { className: 'bg-emerald-100 text-emerald-800' },
};

// Dari transaksi/page.tsx statusServisColor
export const TRANSAKSI_STATUS_SERVIS_CONFIG: StatusBadgeConfig = {
  proses: { className: 'bg-blue-100 text-blue-700' },
  selesai: { className: 'bg-green-100 text-green-700' },
  batal: { className: 'bg-red-100 text-red-700' },
  draft: { className: 'bg-gray-100 text-gray-600' },
};

// Dari transaksi/page.tsx statusPembayaranColor
export const TRANSAKSI_STATUS_PEMBAYARAN_CONFIG: StatusBadgeConfig = {
  lunas: { className: 'bg-green-100 text-green-700' },
  belum_lunas: { className: 'bg-red-100 text-red-700' },
  batal: { className: 'bg-red-100 text-red-700' },
};

// Dari booking/page.tsx channelBadgeClass
export const CHANNEL_BADGE_CONFIG: StatusBadgeConfig = {
  ONLINE: { className: 'bg-sky-100 text-sky-700' },
  WALK_IN: { className: 'bg-amber-100 text-amber-700' },
  FRONTDESK: { className: 'bg-purple-100 text-purple-700' },
};

// ─── Kas & Bank / Payment Engine ─────────────────────────────────────────────
// Satu sumber kebenaran metode pembayaran (uppercase, selaras backend
// constant/MetodePembayaran.java). Mengganti nilai lowercase cash/transfer/qris.
export const PAYMENT_METHOD_OPTIONS = [
  { value: 'TUNAI', label: '💵 Tunai' },
  { value: 'TRANSFER', label: '🏦 Transfer' },
  { value: 'QRIS', label: '📱 QRIS' },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHOD_OPTIONS)[number]['value'];

export const TIPE_AKUN_KAS_OPTIONS = [
  { value: 'KAS', label: 'Kas (Tunai)' },
  { value: 'BANK', label: 'Bank' },
] as const;

export const ARAH_KAS_OPTIONS = [
  { value: 'MASUK', label: 'Masuk' },
  { value: 'KELUAR', label: 'Keluar' },
] as const;

export const ARAH_KAS_BADGE_CONFIG: StatusBadgeConfig = {
  MASUK: { label: 'Masuk', className: 'bg-green-100 text-green-700' },
  KELUAR: { label: 'Keluar', className: 'bg-red-100 text-red-700' },
};

export const MUTASI_STATUS_BADGE_CONFIG: StatusBadgeConfig = {
  ACTIVE: { label: 'Aktif', className: 'bg-green-100 text-green-700' },
  REVERSED: { label: 'Dibatalkan', className: 'bg-gray-100 text-gray-600' },
};

export const PEMBAYARAN_STATUS_BADGE_CONFIG: StatusBadgeConfig = {
  DRAFT: { label: 'Draft', className: 'bg-gray-100 text-gray-600' },
  POSTED: { label: 'Posted', className: 'bg-green-100 text-green-700' },
  VOID: { label: 'Void', className: 'bg-red-100 text-red-700' },
};
