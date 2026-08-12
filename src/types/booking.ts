// Tipe domain booking — cermin response backend BookingServiceController.

export type ChannelBooking = 'ONLINE' | 'WALK_IN' | 'FRONTDESK';

export interface Booking {
  id: number;
  antrianId: number | null;
  nomorAntrian: string | null;
  tanggalBooking: string | null;
  statusBooking: string;
  channelBooking: ChannelBooking | null;
  // Time-only string dari backend (LocalTime), mis. "08:30:00" atau "08:30"
  waktuMulai: string | null;
  waktuSelesai: string | null;
  createdAt: string;
  updatedAt: string | null;
  namaCabang: string | null;
  kodeCabang: string | null;
  alamatCabang: string | null;
  teleponCabang: string | null;
  kodeBooking?: string | null;
  keluhan?: string | null;
  namaPelanggan?: string | null;
  emailPelanggan?: string | null;
  layananItems?: BookingLayananItem[];
}

export interface BookingLayananItem {
  layananId: number;
  kodeLayanan?: string | null;
  namaLayanan: string;
  hargaLayanan: number;
  durasi?: number | null;
}

export interface BookingLookupResult {
  id: number;
  kodeBooking: string;
  keluhan?: string | null;
  layananItems: BookingLayananItem[];
  pelangganId?: number | null;
  namaPelanggan?: string | null;
  emailPelanggan?: string | null;
  noHpPelanggan?: string | null;
}

export interface DailySummary {
  tanggal: string; // "YYYY-MM-DD"
  online: number;
  walkIn: number;
  frontdesk: number;
  total: number;
}
