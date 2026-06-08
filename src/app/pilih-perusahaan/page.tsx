'use client';

import { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { type TenantOption } from '@/lib/api';
import { showError, showSuccess } from '@/lib/toast';
import { Building2, ChevronRight, LogOut, Loader2 } from 'lucide-react';

// Label & warna badge status platform (hanya tampil bila bukan ACTIVE).
function platformBadge(status?: string): { label: string; className: string } | null {
  if (!status || status === 'ACTIVE') return null;
  const map: Record<string, { label: string; className: string }> = {
    TRIAL: { label: 'Masa Uji Coba', className: 'bg-amber-100 text-amber-700' },
    GRACE_PERIOD: { label: 'Masa Tenggang', className: 'bg-amber-100 text-amber-700' },
    EXPIRED_LIMITED: { label: 'Langganan Berakhir', className: 'bg-rose-100 text-rose-700' },
    SUSPENDED: { label: 'Ditangguhkan', className: 'bg-rose-100 text-rose-700' },
    TERMINATED: { label: 'Dihentikan', className: 'bg-rose-100 text-rose-700' },
  };
  return map[status] ?? { label: status, className: 'bg-gray-100 text-gray-700' };
}

export default function PilihPerusahaanPage() {
  const { isLoading, loadMyPerusahaan, selectTenant, logout } = useAuth();
  const router = useRouter();

  const [options, setOptions] = useState<TenantOption[] | null>(null);
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  const goAfterSelect = useCallback(
    (onboardingCompleted?: boolean | null) => {
      router.push(onboardingCompleted === false ? '/onboarding' : '/dashboard');
    },
    [router]
  );

  const handleSelect = useCallback(
    async (perusahaanId: number) => {
      if (submittingId != null) return;
      setSubmittingId(perusahaanId);
      try {
        const user = await selectTenant(perusahaanId);
        showSuccess('Perusahaan aktif berhasil dipilih');
        goAfterSelect(user.onboardingCompleted);
      } catch (err: any) {
        showError(err?.message || 'Gagal memilih perusahaan');
        setSubmittingId(null);
      }
    },
    [selectTenant, submittingId, goAfterSelect]
  );

  // Ambil daftar perusahaan. Robust terhadap refresh: cookie token (tanpa
  // perusahaan) tetap valid memanggil /my-perusahaan.
  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await loadMyPerusahaan();
        if (cancelled) return;
        // Hanya satu perusahaan → langsung pilih agar tidak membingungkan.
        if (list.length === 1) {
          await handleSelect(list[0].perusahaanId);
          return;
        }
        setOptions(list);
      } catch {
        if (!cancelled) router.push('/login');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading || options === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex items-center gap-2 text-gray-600">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Memuat perusahaan…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <Image
            src="/logo.png"
            alt="GARASIN - Garasi Indonesia"
            width={220}
            height={64}
            priority
            className="mx-auto mb-4 h-16 w-auto object-contain"
          />
          <h1 className="text-2xl font-bold text-slate-800">Pilih Perusahaan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Akun Anda terhubung ke beberapa bengkel. Pilih salah satu untuk melanjutkan.
          </p>
        </div>

        <div className="space-y-3">
          {options.map((opt) => {
            const badge = platformBadge(opt.statusPlatform);
            const busy = submittingId === opt.perusahaanId;
            return (
              <button
                key={opt.perusahaanId}
                onClick={() => handleSelect(opt.perusahaanId)}
                disabled={submittingId != null}
                className="group flex w-full items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-all hover:border-blue-400 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-slate-800">{opt.namaPerusahaan}</span>
                    {badge && (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                  {opt.role && (
                    <span className="mt-0.5 block text-xs text-slate-500">
                      Peran Anda: <span className="font-medium text-slate-600">{opt.role}</span>
                    </span>
                  )}
                </div>
                {busy ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-blue-600" />
                ) : (
                  <ChevronRight className="h-5 w-5 shrink-0 text-gray-300 transition-colors group-hover:text-blue-500" />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <button
            onClick={() => logout()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}
