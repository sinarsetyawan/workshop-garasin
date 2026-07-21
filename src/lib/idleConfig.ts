// Konfigurasi idle auto-logout.
//
// Default: idle 60 menit, toleransi peringatan 60 detik.
// Override lewat .env.local (lihat README) — nilai tidak valid otomatis
// jatuh ke default, supaya salah ketik tidak membuat popup muncul beruntun.

const DEFAULT_IDLE_MINUTES = 60;
const DEFAULT_WARNING_SECONDS = 60;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// PENTING: process.env.NEXT_PUBLIC_* harus ditulis sebagai literal utuh —
// Next.js meng-inline-nya saat build, tidak bisa diakses secara dinamis.
// Konsekuensinya: mengubah nilai di .env.local wajib restart dev server
// (di production: rebuild, bukan sekadar restart).
export const IDLE_TIMEOUT_MS =
  parsePositiveInt(process.env.NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES, DEFAULT_IDLE_MINUTES) * 60_000;

export const WARNING_DURATION_MS =
  parsePositiveInt(process.env.NEXT_PUBLIC_IDLE_WARNING_SECONDS, DEFAULT_WARNING_SECONDS) * 1_000;
