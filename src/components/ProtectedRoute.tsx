'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { showError } from '@/lib/toast';
import OtpGateModal from '@/components/OtpGateModal';
import EmailOtpGateModal from '@/components/EmailOtpGateModal';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: string;
  superAdminOnly?: boolean;
}

// Map prefix path -> permission. Halaman yang tidak ada di map ini hanya butuh auth.
// Sumber harus konsisten dengan Sidebar.tsx.
const ROUTE_PERMISSIONS: Record<string, string> = {
  '/pelanggan': 'MENU_PELANGGAN',
  '/master-layanan': 'MENU_MASTER_LAYANAN',
  '/layanan': 'MENU_LAYANAN',
  '/layanan/history': 'MENU_LAYANAN',
  // Barang (per-submenu)
  '/barang': 'MENU_BARANG_DATA',
  '/master-barang': 'MENU_MASTER_BARANG',
  '/barang/stok-log': 'MENU_BARANG_STOK_LOG',
  '/barang/stok-keluar': 'MENU_TRANSAKSI_BARANG',
  // Transaksi (per-submenu)
  '/transaksi': 'MENU_TRANSAKSI_SERVICE',
  '/transaksi/penjualan': 'MENU_TRANSAKSI_PENJUALAN',
  '/transaksi/pembelian': 'MENU_TRANSAKSI_PEMBELIAN',
  // Pengembalian (per-submenu)
  '/retur': 'MENU_PENGEMBALIAN_RETUR',
  '/refund': 'MENU_PENGEMBALIAN_REFUND',
  // Master (per-submenu)
  '/master/barang': 'MENU_MASTER_KATEGORI',
  '/master/kendaraan': 'MENU_MASTER_KENDARAAN',
  '/master/parameter': 'MENU_MASTER_PARAMETER',
  '/master/loket': 'MENU_MASTER_LOKET',
  '/master/pajak': 'MENU_MASTER_PAJAK',
  // Report (per-submenu)
  '/report/daily': 'MENU_REPORT_DAILY',
  '/report/monthly': 'MENU_REPORT_MONTHLY',
  '/report/yearly': 'MENU_REPORT_YEARLY',
  '/report/grafik': 'MENU_REPORT_GRAFIK',
  '/report/feedback': 'MENU_REPORT_FEEDBACK',
  // Performa per role
  '/performa': 'MENU_PERFORMA',
  // Jadwal (per-submenu)
  '/jadwal/operasional': 'MENU_JADWAL_OPERASIONAL',
  '/jadwal/operasional-khusus': 'MENU_JADWAL_LIBUR',
  '/supplier': 'MENU_SUPPLIER',
  '/supplier/hutang': 'MENU_SUPPLIER_HUTANG',
  // Kas & Bank (per-submenu)
  '/kas-bank/mutasi': 'MENU_KAS_BANK',
  '/kas-bank/kas-masuk': 'KAS_MASUK_CREATE',
  '/kas-bank/kas-keluar': 'KAS_KELUAR_CREATE',
  '/kas-bank/akun': 'MENU_MASTER_KAS_BANK',
  '/kas-bank/kategori': 'MENU_MASTER_KATEGORI_KAS',
  '/promo': 'MENU_PROMO',
  '/feedback': 'MENU_FEEDBACK',
  '/antrian': 'MENU_ANTRIAN',
  '/booking': 'MENU_BOOKING',
  '/tagihan-platform': 'MENU_TAGIHAN_PLATFORM',
  '/cabang': 'MENU_CABANG',
  '/perusahaan': 'MENU_PERUSAHAAN',
  '/user-perusahaan': 'USER_LINTAS_PERUSAHAAN',
  // Management User (per-submenu)
  '/user/cabang': 'MENU_USER_CABANG',
  '/role': 'MENU_ROLE',
  '/kuota': 'MENU_KUOTA_BOOKING',
  // Catatan: '/profile' sengaja tidak digate — menu selalu tampil & bersifat
  // self-service, sementara role staf (mis. Mekanik) tidak memegang MENU_PROFILE.
};

/** Route yang boleh diakses jika user punya salah satu permission (OR). */
const ROUTE_ANY_PERMISSIONS: Record<string, string[]> = {
  '/master-layanan': ['MENU_MASTER_LAYANAN', 'MENU_LAYANAN'],
};

// Halaman platform-level: hanya SuperAdmin, berapapun permission yang dipegang.
// Permission code saja tidak cukup karena Owner bisa memberikannya lewat override
// role per-tenant. Sumber harus konsisten dengan Sidebar.tsx (flag superAdminOnly).
const SUPERADMIN_ROUTES: string[] = [
  '/perusahaan',
  '/user-perusahaan',
  '/master/parameter',
];

function isSuperAdminRoute(pathname: string): boolean {
  if (!pathname) return false;
  return SUPERADMIN_ROUTES.some(
    prefix => pathname === prefix || pathname.startsWith(prefix + '/')
  );
}

function resolveAnyPermissionsFromPath(pathname: string): string[] | null {
  if (!pathname) return null;
  let bestPrefix: string | null = null;
  for (const prefix of Object.keys(ROUTE_ANY_PERMISSIONS)) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) {
      if (bestPrefix === null || prefix.length > bestPrefix.length) {
        bestPrefix = prefix;
      }
    }
  }
  return bestPrefix ? ROUTE_ANY_PERMISSIONS[bestPrefix] : null;
}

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

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredPermission, superAdminOnly }) => {
  const { isAuthenticated, isLoading, hasPermission, isSuperAdmin, user, needsTenantSelection, needsOnboarding, needsOtpVerification, needsEmailVerification } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const pathPermission = resolvePermissionFromPath(pathname ?? '');
  const pathAnyPermissions = resolveAnyPermissionsFromPath(pathname ?? '');
  const explicitOk = !requiredPermission || hasPermission(requiredPermission);
  const pathOk = pathAnyPermissions
    ? pathAnyPermissions.some(p => hasPermission(p))
    : !pathPermission || hasPermission(pathPermission);
  // hasPermission selalu true untuk SuperAdmin, jadi gate ini murni menambah
  // pembatasan bagi non-superadmin dan tak akan pernah mengunci SuperAdmin.
  const needsSuperAdmin = superAdminOnly || isSuperAdminRoute(pathname ?? '');
  const allowed = explicitOk && pathOk && (!needsSuperAdmin || isSuperAdmin);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (needsTenantSelection) {
      router.push('/pilih-perusahaan');
      return;
    }
    if (needsOnboarding) {
      router.push('/onboarding');
      return;
    }
    if (!allowed) {
      showError('Anda tidak memiliki akses ke halaman ini');
      router.push('/');
    }
  }, [isAuthenticated, isLoading, allowed, isSuperAdmin, user, needsTenantSelection, needsOnboarding, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="loading-spinner"></div>
        <span className="ml-2">Loading...</span>
      </div>
    );
  }

  if (!isAuthenticated || needsTenantSelection || needsOnboarding) {
    return null;
  }

  // Gate verifikasi email: blokir seluruh aplikasi sampai OTP email diverifikasi.
  if (needsEmailVerification) {
    return <EmailOtpGateModal />;
  }

  // Gate 2FA: blokir seluruh aplikasi (termasuk menu/Layout) sampai kode diverifikasi.
  if (needsOtpVerification) {
    return <OtpGateModal />;
  }

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
