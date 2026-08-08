export function isKendaraanNonaktif(k: { status?: string; counter_servis?: number }) {
  return k.status === '0' && (k.counter_servis ?? 0) > 0;
}

export function isKendaraanAktif(k: { status?: string; counter_servis?: number }) {
  return !isKendaraanNonaktif(k);
}
