'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import {
  BuildingStorefrontIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

type Status = 'loading' | 'success' | 'error';

function VerifyEmailContent() {
  const search = useSearchParams();
  const token = search.get('token');
  const { isAuthenticated, updateUser } = useAuth();

  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    if (!token) {
      setStatus('error');
      setMessage('Token tidak ditemukan di URL. Pastikan Anda mengklik link dari email.');
      return;
    }

    (async () => {
      try {
        await authApi.verifyEmail(token);
        setStatus('success');
        setMessage('Email Anda berhasil diverifikasi.');
        if (isAuthenticated) {
          updateUser({ emailVerified: true });
        }
      } catch (err: any) {
        setStatus('error');
        setMessage(err?.message || 'Gagal memverifikasi email. Token mungkin tidak valid atau sudah kadaluarsa.');
      }
    })();
  }, [token, isAuthenticated, updateUser]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
            <BuildingStorefrontIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Mitra Bengkel</h1>
          <p className="text-gray-600 text-sm">Verifikasi alamat email Anda</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-6 text-center">
            {status === 'loading' && (
              <div className="py-8">
                <svg
                  className="animate-spin h-12 w-12 text-blue-600 mx-auto mb-4"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <p className="text-sm text-gray-500">Memverifikasi email Anda...</p>
              </div>
            )}

            {status === 'success' && (
              <div className="py-6">
                <CheckCircleIcon className="h-14 w-14 text-green-500 mx-auto mb-3" />
                <h2 className="text-lg font-bold text-gray-900 mb-1">Email Terverifikasi</h2>
                <p className="text-sm text-gray-500 mb-6">{message}</p>
                <Link
                  href="/onboarding"
                  className="inline-block w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 px-4 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 transition-all"
                >
                  Lanjutkan Setup Bengkel
                </Link>
              </div>
            )}

            {status === 'error' && (
              <div className="py-6">
                <XCircleIcon className="h-14 w-14 text-red-500 mx-auto mb-3" />
                <h2 className="text-lg font-bold text-gray-900 mb-1">Verifikasi Gagal</h2>
                <p className="text-sm text-gray-500 mb-6">{message}</p>
                <Link
                  href="/onboarding"
                  className="inline-block w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 px-4 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 transition-all mb-3"
                >
                  Kembali ke Onboarding
                </Link>
                <Link href="/login" className="text-sm text-blue-600 hover:underline">
                  Kembali ke login
                </Link>
              </div>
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

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="loading-spinner"></div>
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
