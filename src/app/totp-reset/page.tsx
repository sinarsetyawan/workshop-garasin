'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  ShieldCheckIcon,
  BuildingStorefrontIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

function TotpResetContent() {
  const search = useSearchParams();
  const token = search.get('token');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Token tidak ditemukan di URL. Pastikan Anda mengklik link dari email.');
    }
  }, [token]);

  const handleConfirm = async () => {
    setError('');
    if (!token) return;
    setIsLoading(true);
    try {
      await authApi.totp.resetConfirm(token);
      showSuccess('2FA berhasil dinonaktifkan. Silakan login kembali.');
      setDone(true);
    } catch (err: any) {
      const msg = err?.message || 'Gagal menonaktifkan 2FA. Token mungkin sudah dipakai atau kadaluarsa.';
      setError(msg);
      showError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
            <BuildingStorefrontIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Mitra Bengkel</h1>
          <p className="text-gray-600 text-sm">Reset Autentikasi Dua Langkah</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-6">
            {done ? (
              <div className="text-center py-6">
                <CheckCircleIcon className="h-14 w-14 text-green-500 mx-auto mb-3" />
                <h2 className="text-lg font-bold text-gray-900 mb-1">2FA Dinonaktifkan</h2>
                <p className="text-sm text-gray-500 mb-6">
                  Silakan login kembali. Anda bisa mengaktifkan ulang 2FA dari halaman Profile dengan perangkat baru.
                </p>
                <Link
                  href="/login"
                  className="inline-block w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 px-4 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 transition-all"
                >
                  Login Sekarang
                </Link>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-1">
                  <ShieldCheckIcon className="h-6 w-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">Nonaktifkan 2FA</h2>
                </div>
                <p className="text-sm text-gray-500 mb-5">
                  Konfirmasi untuk menonaktifkan Google Authenticator pada akun Anda. Gunakan ini jika perangkat authenticator hilang atau diganti.
                </p>

                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg" role="alert">
                    <p className="text-sm text-red-800">{error}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={isLoading || !token}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 px-4 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl"
                >
                  {isLoading ? 'Memproses…' : 'Nonaktifkan 2FA'}
                </button>

                <div className="text-center pt-4">
                  <Link href="/login" className="text-sm text-blue-600 hover:underline">
                    Kembali ke login
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="text-center mt-6">
          <p className="text-sm text-gray-500">© 2024 Mitra Bengkel. Semua hak dilindungi.</p>
        </div>
      </div>
    </div>
  );
}

export default function TotpResetPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="loading-spinner"></div>
        </div>
      }
    >
      <TotpResetContent />
    </Suspense>
  );
}
