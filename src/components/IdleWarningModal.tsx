'use client';

import React, { useEffect, useRef } from 'react';

interface IdleWarningModalProps {
  open: boolean;
  countdownSec: number;
  onStay: () => void;
  onLogout: () => void;
}

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, totalSec);
  const mm = Math.floor(safe / 60).toString().padStart(2, '0');
  const ss = (safe % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function IdleWarningModal({
  open,
  countdownSec,
  onStay,
  onLogout,
}: IdleWarningModalProps) {
  const stayBtnRef = useRef<HTMLButtonElement | null>(null);

  // Auto-focus tombol "Tetap Login" saat modal muncul (a11y).
  useEffect(() => {
    if (open) {
      stayBtnRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="idle-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-md mx-4 rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-br from-amber-500 to-orange-600 text-white px-6 py-5">
          <h2 id="idle-title" className="text-xl font-bold">
            Sesi Anda akan berakhir
          </h2>
          <p className="text-sm text-amber-50/90 mt-1">
            Tidak ada aktivitas terdeteksi.
          </p>
        </div>

        <div className="px-6 py-6 text-center">
          <p className="text-sm text-gray-600 mb-3">
            Anda akan otomatis logout dalam:
          </p>
          <div className="text-5xl font-bold tabular-nums text-orange-600 mb-3">
            {formatMmSs(countdownSec)}
          </div>
          <p className="text-xs text-gray-500">
            Klik <span className="font-semibold">Tetap di halaman ini</span> untuk melanjutkan sesi.
          </p>
        </div>

        <div className="border-t border-gray-200 bg-gray-50 px-6 py-4">
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-end">
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Logout
            </button>
            <button
              ref={stayBtnRef}
              type="button"
              onClick={onStay}
              className="px-4 py-2 rounded-lg bg-orange-600 text-white font-medium hover:bg-orange-700 transition-colors whitespace-nowrap"
            >
              Tetap di halaman ini
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
