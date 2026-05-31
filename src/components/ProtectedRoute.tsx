'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { showError } from '@/lib/toast';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: string;
}

// Map prefix path -> permission. Halaman yang tidak ada di map ini hanya butuh auth.
// Sumber harus konsisten dengan Sidebar.tsx.
const ROUTE_PERMISSIONS: Record<string, string> = {
  '/pelanggan': 'MENU_PELANGGAN',
  '/layanan': 'MENU_LAYANAN',
  '/mekanik': 'MENU_MEKANIK',
  '/barang': 'MENU_BARANG',
  '/transaksi': 'MENU_TRANSAKSI',
  '/retur': 'MENU_PENGEMBALIAN',
  '/refund': 'MENU_PENGEMBALIAN',
  '/master': 'MENU_MASTER',
  '/jadwal': 'MENU_JADWAL',
  '/supplier': 'MENU_SUPPLIER',
  '/antrian': 'MENU_ANTRIAN',
  '/booking': 'MENU_BOOKING',
  '/tagihan-platform': 'MENU_TAGIHAN_PLATFORM',
  '/cabang': 'MENU_CABANG',
  '/perusahaan': 'MENU_PERUSAHAAN',
  '/user': 'MENU_USER',
  '/role': 'MENU_ROLE',
  '/profile': 'MENU_PROFILE',
  '/kuota': 'MENU_KUOTA_BOOKING',
};

function resolvePermissionFromPath(pathname: string): string | null {
  if (!pathname || pathname === '/') return null; // dashboard tidak digate path-based untuk hindari loop
  let bestPrefix: string | null = null;
  for (const prefix of Object.keys(ROUTE_PERMISSIONS)) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) {
      if (bestPrefix === null || prefix.length > bestPrefix.length) {
        bestPrefix = prefix;
      }
    }
  }
  return bestPrefix ? ROUTE_PERMISSIONS[bestPrefix] : null;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredPermission }) => {
  const { isAuthenticated, isLoading, hasPermission, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const pathPermission = resolvePermissionFromPath(pathname ?? '');
  const explicitOk = !requiredPermission || hasPermission(requiredPermission);
  const pathOk = !pathPermission || hasPermission(pathPermission);
  const allowed = explicitOk && pathOk;

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (user?.onboardingCompleted === false) {
      router.push('/onboarding');
      return;
    }
    if (!allowed) {
      showError('Anda tidak memiliki akses ke halaman ini');
      router.push('/');
    }
  }, [isAuthenticated, isLoading, allowed, user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="loading-spinner"></div>
        <span className="ml-2">Loading...</span>
      </div>
    );
  }

  if (!isAuthenticated || user?.onboardingCompleted === false || !allowed) {
    return null;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
