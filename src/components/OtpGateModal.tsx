'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/lib/api';

/**
 * Gate 2FA full-screen yang memblokir seluruh aplikasi (termasuk menu) sampai
 * SuperAdmin memasukkan kode Google Authenticator. Tidak bisa di-dismiss —
 * satu-satunya jalan keluar adalah verifikasi atau logout.
 */
export default function OtpGateModal() {
  const { user, refreshUser, logout } = useAuth();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetState, setResetState] = useState<'idle' | 'sending' | 'sent'>('idle');

  const handleResetRequest = async () => {
    if (resetState === 'sending') return;
    setResetState('sending');
    try {
      await authApi.totp.resetRequest();
      setResetState('sent');
    } catch {
      // Tetap tampilkan "terkirim" untuk hindari kebocoran info; user cek email.
      setResetState('sent');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.totp.verify(code.trim());
      if (res.status) {
        await refreshUser();
      } else {
        setError(res.message || 'Kode tidak valid.');
      }
    } catch (err: any) {
      setError(err?.message || 'Kode tidak valid. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Verifikasi dua langkah"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50">
            <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-gray-900">Verifikasi Dua Langkah</h2>
          <p className="mt-1 text-sm text-gray-500">
            Masukkan kode 6 digit dari aplikasi <span className="font-medium">Google Authenticator</span> untuk melanjutkan.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError(null); }}
            placeholder="000000"
            className="w-full rounded-xl border border-gray-300 px-4 py-3 text-center text-2xl font-semibold tracking-[0.5em] text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />

          {error && <p className="text-center text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting || code.length < 6}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Memverifikasi…' : 'Verifikasi'}
          </button>
        </form>

        <div className="mt-4 text-center">
          {resetState === 'sent' ? (
            <p className="text-xs text-green-600">
              Link reset 2FA dikirim ke email Anda. Buka email, klik link untuk menonaktifkan 2FA, lalu login ulang.
            </p>
          ) : (
            <button
              type="button"
              onClick={handleResetRequest}
              disabled={resetState === 'sending'}
              className="text-xs text-blue-600 transition-colors hover:text-blue-700 disabled:opacity-50"
            >
              {resetState === 'sending' ? 'Mengirim…' : 'Tidak bisa akses authenticator? Reset via email'}
            </button>
          )}
        </div>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => { void logout(); }}
            className="text-xs text-gray-400 transition-colors hover:text-gray-600"
          >
            Keluar dari akun {user?.email ? `(${user.email})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
