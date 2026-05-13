'use client';

// NOTE: Auth token sekarang disimpan di HttpOnly cookie dan tidak bisa dibaca via JS.
// Hook ini sekarang hanya return default headers + CSRF header untuk non-GET.
// `Authorization: Bearer ...` tidak lagi dipakai — request harus selalu pakai
// `credentials: 'include'` agar cookie ikut terkirim.

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(
    new RegExp('(?:^|;\\s*)' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)')
  );
  return match ? decodeURIComponent(match[1]) : null;
}

export const useAuthHeaders = () => {
  const getAuthHeaders = (method: string = 'GET'): HeadersInit => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (method.toUpperCase() !== 'GET') {
      const csrf = getCookie('XSRF-TOKEN');
      if (csrf) headers['X-XSRF-TOKEN'] = csrf;
    }
    return headers;
  };

  return { getAuthHeaders };
};
