'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useSuperAdmin, type PerusahaanOption, type CabangOption } from '@/contexts/SuperAdminContext';
import { perusahaanApi, cabangApi } from '@/lib/api';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isMinimized: boolean;
  onToggleMinimize: () => void;
}

interface SubMenuItem {
  title: string;
  href: string;
  permission?: string;
  /** Jika diisi, submenu tampil bila user punya salah satu permission. */
  permissions?: string[];
  // Menu platform-level: hanya tampil untuk SuperAdmin. Sumber harus konsisten
  // dengan SUPERADMIN_ROUTES di ProtectedRoute.tsx.
  superAdminOnly?: boolean;
}

interface MenuItem {
  title: string;
  href: string;
  icon: React.ReactNode;
  permission?: string;
  hasSubmenu?: boolean;
  submenu?: SubMenuItem[];
  superAdminOnly?: boolean;
}

const Sidebar = ({ isOpen, onClose, isMinimized, onToggleMinimize }: SidebarProps) => {
  const [openSubmenus, setOpenSubmenus] = useState<string[]>([]);
  const pathname = usePathname();
  const { user, hasPermission, needsOnboarding, isSuperAdmin } = useAuth();
  const isOwner = (user?.roleNama ?? '').toLowerCase() === 'owner';
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pendingScrollRef = useRef<string | null>(null);

  const { selectedPerusahaan, selectedCabang, selectPerusahaan, selectCabang, clearSelection } = useSuperAdmin();
  const [perusahaanList, setPerusahaanList] = useState<PerusahaanOption[]>([]);
  const [cabangList, setCabangList] = useState<CabangOption[]>([]);
  const [loadingPerusahaan, setLoadingPerusahaan] = useState(false);
  const [loadingCabang, setLoadingCabang] = useState(false);

  const loadPerusahaan = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingPerusahaan(true);
    try {
      const res = await perusahaanApi.admin.getAll({ perPage: 100 });
      const raw: any[] = (res.data as any)?.data ?? [];
      setPerusahaanList(raw.map(p => ({
        id: p.id,
        namaPerusahaan: p.nama_perusahaan ?? p.namaPerusahaan ?? '',
      })));
    } catch { /* silent */ } finally {
      setLoadingPerusahaan(false);
    }
  }, [isSuperAdmin]);

  const loadCabang = useCallback(async (perusahaanId: number) => {
    setLoadingCabang(true);
    try {
      // SuperAdmin pakai endpoint admin (/cabang/admin); owner pakai /cabang
      // yang sudah ter-scope ke perusahaannya sendiri oleh backend.
      const res = isOwner
        ? await cabangApi.getAll({ limit: 100 })
        : await cabangApi.admin.getByPerusahaan(perusahaanId);
      const payload = (res.data as any);
      const raw: any[] = Array.isArray(payload) ? payload : (payload?.data ?? []);
      setCabangList(raw.map(c => ({
        id: c.id,
        namaCabang: c.nama_cabang ?? c.namaCabang ?? '',
        kodeCabang: c.kode_cabang ?? c.kodeCabang,
      })));
    } catch { /* silent */ } finally {
      setLoadingCabang(false);
    }
  }, [isOwner]);

  useEffect(() => {
    if (isSuperAdmin) loadPerusahaan();
  }, [isSuperAdmin, loadPerusahaan]);

  // Owner: kunci scope ke perusahaannya sendiri. Pre-select perusahaan owner
  // agar override (perusahaanId) aktif & cabang miliknya termuat otomatis.
  useEffect(() => {
    if (isOwner && user?.perusahaanId && !selectedPerusahaan) {
      selectPerusahaan({ id: user.perusahaanId, namaPerusahaan: user.namaPerusahaan ?? '' });
    }
  }, [isOwner, user?.perusahaanId, user?.namaPerusahaan, selectedPerusahaan, selectPerusahaan]);

  useEffect(() => {
    if (selectedPerusahaan) {
      loadCabang(selectedPerusahaan.id);
    } else {
      setCabangList([]);
    }
  }, [selectedPerusahaan, loadCabang]);

  const toggleSubmenu = (title: string) => {
    if (isMinimized) {
      onToggleMinimize(); // expand when clicking submenu while minimized
      setOpenSubmenus([title]);
      pendingScrollRef.current = title;
      return;
    }
    setOpenSubmenus(prev => {
      const isOpening = !prev.includes(title);
      pendingScrollRef.current = isOpening ? title : null;
      return isOpening
        ? [...prev, title]
        : prev.filter(item => item !== title);
    });
  };

  useEffect(() => {
    // Auto-open submenu if current path matches
    if (pathname.startsWith('/barang') || pathname.startsWith('/master-barang')) {
      setOpenSubmenus(prev => prev.includes('Barang') ? prev : [...prev, 'Barang']);
    }
    if (pathname.startsWith('/master/')) {
      setOpenSubmenus(prev => prev.includes('Master') ? prev : [...prev, 'Master']);
    }
    if (pathname.startsWith('/performa')) {
      setOpenSubmenus(prev => prev.includes('Performa') ? prev : [...prev, 'Performa']);
    }
    if (pathname.startsWith('/layanan') || pathname.startsWith('/master-layanan')) {
      setOpenSubmenus(prev => prev.includes('Layanan') ? prev : [...prev, 'Layanan']);
    }
    if (pathname.startsWith('/report')) {
      setOpenSubmenus(prev => prev.includes('Report') ? prev : [...prev, 'Report']);
    }
    if (pathname.startsWith('/jadwal')) {
      setOpenSubmenus(prev => prev.includes('Jadwal') ? prev : [...prev, 'Jadwal']);
    }
    if (pathname.startsWith('/supplier')) {
      setOpenSubmenus(prev => prev.includes('Supplier') ? prev : [...prev, 'Supplier']);
    }
    if (pathname.startsWith('/kas-bank')) {
      setOpenSubmenus(prev => prev.includes('Kas & Bank') ? prev : [...prev, 'Kas & Bank']);
    }
     if (pathname.startsWith('/profile')) {
      setOpenSubmenus(prev => prev.includes('Profile & Pengaturan') ? prev : [...prev, 'Profile & Pengaturan']);
    }
    if (pathname.startsWith('/user')) {
      setOpenSubmenus(prev => prev.includes('Management User') ? prev : [...prev, 'Management User']);
    }
    if (pathname.startsWith('/transaksi')) {
      setOpenSubmenus(prev => prev.includes('Transaksi') ? prev : [...prev, 'Transaksi']);
    }
    if (pathname.startsWith('/daftar-transaksi')) {
      setOpenSubmenus(prev => prev.includes('Daftar Transaksi') ? prev : [...prev, 'Daftar Transaksi']);
    }
    if (pathname.startsWith('/retur') || pathname.startsWith('/refund')) {
      setOpenSubmenus(prev => prev.includes('Pengembalian') ? prev : [...prev, 'Pengembalian']);
    }
  }, [pathname]);

  useEffect(() => {
    if (!scrollContainerRef.current) return;
    const activeEl = scrollContainerRef.current.querySelector<HTMLElement>('[data-menu-active="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [pathname]);

  useEffect(() => {
    const title = pendingScrollRef.current;
    if (!title || !scrollContainerRef.current) return;
    const el = scrollContainerRef.current.querySelector<HTMLElement>(
      `[data-submenu-title="${CSS.escape(title)}"]`
    );
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    pendingScrollRef.current = null;
  }, [openSubmenus]);

  const menuItems: MenuItem[] = [
    {
      title: 'Dashboard',
      href: '/dashboard',
      permission: 'MENU_DASHBOARD',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
        </svg>
      )
    },
    {
      title: 'Pelanggan',
      href: '/pelanggan',
      permission: 'MENU_PELANGGAN',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
        </svg>
      )
    },
    {
      title: 'Layanan',
      href: '/layanan',
      hasSubmenu: true,
      submenu: [
        { title: 'Data Layanan', href: '/layanan', permission: 'MENU_LAYANAN' },
        { title: 'Master Layanan', href: '/master-layanan', permissions: ['MENU_MASTER_LAYANAN', 'MENU_LAYANAN'] },
        { title: 'Transaksi Layanan', href: '/layanan/history', permission: 'MENU_LAYANAN' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
    {
      title: 'Barang',
      href: '/barang',
      hasSubmenu: true,
      submenu: [
        { title: 'Master Barang', href: '/master-barang', permission: 'MENU_MASTER_BARANG' },
        { title: 'Data Barang', href: '/barang', permission: 'MENU_BARANG_DATA' },
        { title: 'Stok Log', href: '/barang/stok-log', permission: 'MENU_BARANG_STOK_LOG' },
        { title: 'Transaksi Barang', href: '/barang/stok-keluar', permission: 'MENU_TRANSAKSI_BARANG' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      )
    },
    {
      title: 'Transaksi',
      href: '/transaksi',
      hasSubmenu: true,
      submenu: [
        { title: 'Service', href: '/transaksi', permission: 'MENU_TRANSAKSI_SERVICE' },
        { title: 'Penjualan', href: '/transaksi/penjualan', permission: 'MENU_TRANSAKSI_PENJUALAN' },
        { title: 'Pembelian', href: '/transaksi/pembelian', permission: 'MENU_TRANSAKSI_PEMBELIAN' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    },
    {
      title: 'Pengembalian',
      href: '/retur',
      hasSubmenu: true,
      submenu: [
        { title: 'Retur Barang', href: '/retur', permission: 'MENU_PENGEMBALIAN_RETUR' },
        { title: 'Refund Service', href: '/refund', permission: 'MENU_PENGEMBALIAN_REFUND' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
        </svg>
      )
    },
    {
      title: 'Master',
      href: '/master',
      hasSubmenu: true,
      submenu: [
        { title: 'Kategori Barang', href: '/master/barang', permission: 'MENU_MASTER_KATEGORI' },
        { title: 'Daftar Kendaraan', href: '/master/kendaraan', permission: 'MENU_MASTER_KENDARAAN' },
        { title: 'Parameter', href: '/master/parameter', permission: 'MENU_MASTER_PARAMETER', superAdminOnly: true },
        { title: 'Loket', href: '/master/loket', permission: 'MENU_MASTER_LOKET' },
        { title: 'Pajak', href: '/master/pajak', permission: 'MENU_MASTER_PAJAK' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
        </svg>
      )
    },
    {
      title: 'Report',
      href: '/report',
      hasSubmenu: true,
      submenu: [
        { title: 'Laporan Harian', href: '/report/daily', permission: 'MENU_REPORT_DAILY' },
        { title: 'Laporan Bulanan', href: '/report/monthly', permission: 'MENU_REPORT_MONTHLY' },
        { title: 'Laporan Tahunan', href: '/report/yearly', permission: 'MENU_REPORT_YEARLY' },
        { title: 'Grafik', href: '/report/grafik', permission: 'MENU_REPORT_GRAFIK' },
        { title: 'Feedback', href: '/report/feedback', permission: 'MENU_REPORT_FEEDBACK' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    },
    {
      title: 'Performa',
      href: '/performa',
      hasSubmenu: true,
      submenu: [
        { title: 'Mekanik', href: '/performa/mekanik', permission: 'MENU_PERFORMA' },
        { title: 'Kasir', href: '/performa/kasir', permission: 'MENU_PERFORMA' },
        { title: 'Gudang', href: '/performa/gudang', permission: 'MENU_PERFORMA' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      )
    },
    {
      title: 'Jadwal',
      href: '/jadwal',
      hasSubmenu: true,
      submenu: [
        { title: 'Operasional', href: '/jadwal/operasional', permission: 'MENU_JADWAL_OPERASIONAL' },
        { title: 'Libur', href: '/jadwal/operasional-khusus', permission: 'MENU_JADWAL_LIBUR' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
      )
    },
    {
      title: 'Supplier',
      href: '/supplier',
      hasSubmenu: true,
       submenu: [
        { title: 'Supplier', href: '/supplier', permission: 'MENU_SUPPLIER' },
        { title: 'Hutang', href: '/supplier/hutang', permission: 'MENU_SUPPLIER' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 ₁7a2 2 0 ₁04 0m-4 0a2 2 0 ₁₁4 0m6 0a2 2 0 ₁₀4 0m-4 0a2 2 0 ₁₁4 0" />
        </svg>
      )
    },
    {
      title: 'Kas & Bank',
      href: '/kas-bank/mutasi',
      hasSubmenu: true,
      submenu: [
        { title: 'Mutasi / Arus Kas', href: '/kas-bank/mutasi', permission: 'MENU_KAS_BANK' },
        { title: 'Kas Masuk', href: '/kas-bank/kas-masuk', permission: 'KAS_MASUK_CREATE' },
        { title: 'Kas Keluar', href: '/kas-bank/kas-keluar', permission: 'KAS_KELUAR_CREATE' },
        { title: 'Master Kas & Bank', href: '/kas-bank/akun', permission: 'MENU_MASTER_KAS_BANK' },
        { title: 'Kategori Kas', href: '/kas-bank/kategori', permission: 'MENU_MASTER_KATEGORI_KAS' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3M3.75 3h16.5a1.5 1.5 0 011.5 1.5v15a1.5 1.5 0 01-1.5 1.5H3.75a1.5 1.5 0 01-1.5-1.5v-15a1.5 1.5 0 011.5-1.5z" />
        </svg>
      )
    },
    {
      title: 'Promo',
      href: '/promo',
      permission: 'MENU_PROMO',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
        </svg>
      )
    },
    {
      title: 'Feedback',
      href: '/feedback',
      permission: 'MENU_FEEDBACK',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
        </svg>
      )
    },
    {
      title: 'Antrian',
      href: '/antrian',
      permission: 'MENU_ANTRIAN',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
        </svg>
      )
    },
    {
      title: 'Booking',
      href: '/booking',
      permission: 'MENU_BOOKING',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
        </svg>
      )
    },
    {
      title: 'Kuota Booking',
      href: '/kuota',
      permission: 'MENU_KUOTA_BOOKING',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6zM13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" />
        </svg>
      )
    },
    {
      title: 'Tagihan Platform',
      href: '/tagihan-platform',
      permission: 'MENU_TAGIHAN_PLATFORM',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
        </svg>
      )
    },
    {
      title: 'Cabang',
      href: '/cabang',
      permission: 'MENU_CABANG',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 003.75-.615A2.993 2.993 0 009.75 9.75c.896 0 1.7-.393 2.25-1.016a2.992 2.992 0 002.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 003.75.614m-16.5 0a3.004 3.004 0 01-.621-4.72l1.189-1.19A1.5 1.5 0 015.378 3h13.243a1.5 1.5 0 011.06.44l1.19 1.189a3 3 0 01-.621 4.72M6.75 18h3.75a.75.75 0 00.75-.75V13.5a.75.75 0 00-.75-.75H6.75a.75.75 0 00-.75.75v3.75c0 .415.336.75.75.75z" />
        </svg>
      )
    },
    {
      title: 'Perusahaan',
      href: '/perusahaan',
      permission: 'MENU_PERUSAHAAN',
      superAdminOnly: true,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
        </svg>
      )
    },
    {
      title: 'User Lintas Perusahaan',
      href: '/user-perusahaan',
      permission: 'USER_LINTAS_PERUSAHAAN',
      superAdminOnly: true,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3M3 12h18" />
        </svg>
      )
    },
    {
      title: 'Management User',
      href: '/user',
      hasSubmenu: true,
      submenu: [
        { title: 'Cabang', href: '/user/cabang', permission: 'MENU_USER_CABANG' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
        </svg>
      )
    },
    {
      title: 'Role & Akses',
      href: '/role',
      permission: 'MENU_ROLE',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
      )
    },
    {
      title: 'Pengaturan Printer',
      href: '/pengaturan-printer',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
        </svg>
      )
    },
    {
      title: 'Profile & Pengaturan',
      href: '/profile',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
        </svg>
      )
    }
  ];

  const visibleMenu: MenuItem[] = menuItems
    .filter((item: MenuItem) => !item.superAdminOnly || isSuperAdmin)
    .filter((item: MenuItem) => !item.permission || hasPermission(item.permission))
    .map((item: MenuItem) => {
      if (item.submenu) {
        const filteredSub = item.submenu
          .filter((s: SubMenuItem) => !s.superAdminOnly || isSuperAdmin)
          .filter((s: SubMenuItem) => {
            if (s.permissions?.length) {
              return s.permissions.some(p => hasPermission(p));
            }
            return !s.permission || hasPermission(s.permission);
          });
        return { ...item, submenu: filteredSub };
      }
      return item;
    })
    .filter((item: MenuItem) => !item.hasSubmenu || (item.submenu && item.submenu.length > 0));

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
        ></div>
      )}

      {/* Sidebar Content */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-white text-slate-600 transition-all duration-300 ease-in-out border-r border-slate-200 ${isOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:static lg:translate-x-0 ${isMinimized ? 'w-20' : 'w-64'
          }`}
      >
        {/* Logo Area */}
        <div className={`flex h-20 px-4 bg-white shrink-0 ${isMinimized ? 'flex-col items-center justify-center gap-1' : 'flex-row items-center justify-between'}`}>
          <Link href="/" className="flex items-center overflow-hidden whitespace-nowrap">
            <Image
              src="/logo.png"
              alt="GARASIN - Garasi Indonesia"
              width={400}
              height={266}
              priority
              className={`object-contain object-left ${isMinimized ? 'h-10 w-10' : 'h-16 w-auto'}`}
            />
            {!isMinimized && <span className="ml-2 text-xl font-bold text-slate-800">Garasin</span>}
          </Link>

          {/* Toggle minimize (desktop) */}
          <button
            onClick={onToggleMinimize}
            className="hidden lg:flex items-center justify-center rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-blue-600 transition-colors border border-slate-200"
            aria-label={isMinimized ? 'Perbesar sidebar' : 'Perkecil sidebar'}
          >
            {isMinimized ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            )}
          </button>

          {/* Close button mobile */}
          <button className="lg:hidden text-slate-400 hover:text-slate-600" onClick={onClose}>
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Owner Cabang Switcher — scope terkunci ke tenant sendiri */}
        {isOwner && !isSuperAdmin && !isMinimized && (
          <div className="shrink-0 bg-gradient-to-br from-blue-600 to-blue-700 px-4 py-3">
            <div className="flex items-center gap-1.5 mb-2.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20">
                <svg className="h-2.5 w-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v14l-4-2-4 2-4-2V4z" clipRule="evenodd" />
                </svg>
              </span>
              <p className="text-[10px] font-bold uppercase tracking-widest text-blue-100">Tampilan Cabang</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-white truncate" title={selectedPerusahaan?.namaPerusahaan ?? user?.namaPerusahaan ?? ''}>
                {selectedPerusahaan?.namaPerusahaan ?? user?.namaPerusahaan ?? '—'}
              </p>
              <select
                value={selectedCabang?.id ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (!id) { selectCabang(null); window.location.reload(); return; }
                  const c = cabangList.find(x => x.id === id) ?? null;
                  selectCabang(c ? { id: c.id, namaCabang: c.namaCabang, kodeCabang: c.kodeCabang } : null);
                  window.location.reload();
                }}
                disabled={loadingCabang}
                className="w-full text-xs rounded-lg border border-blue-400/40 bg-white/10 px-2.5 py-1.5 text-white focus:border-white/60 focus:outline-none focus:ring-1 focus:ring-white/40 disabled:opacity-50 [&>option]:text-slate-800 [&>option]:bg-white"
              >
                <option value="">— Semua Cabang —</option>
                {cabangList.map(c => (
                  <option key={c.id} value={c.id}>{c.namaCabang}</option>
                ))}
              </select>

              {selectedCabang && (
                <button
                  onClick={() => { selectCabang(null); window.location.reload(); }}
                  className="w-full text-[10px] text-blue-200 hover:text-white transition-colors text-right pr-0.5"
                >
                  Reset Cabang ×
                </button>
              )}
            </div>
          </div>
        )}

        {/* SuperAdmin Tenant Switcher */}
        {isSuperAdmin && !isMinimized && (
          <div className="shrink-0 bg-gradient-to-br from-blue-600 to-blue-700 px-4 py-3">
            <div className="flex items-center gap-1.5 mb-2.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20">
                <svg className="h-2.5 w-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                </svg>
              </span>
              <p className="text-[10px] font-bold uppercase tracking-widest text-blue-100">SuperAdmin View</p>
            </div>
            <div className="space-y-1.5">
              <select
                value={selectedPerusahaan?.id ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (!id) { clearSelection(); window.location.reload(); return; }
                  const p = perusahaanList.find(x => x.id === id) ?? null;
                  selectPerusahaan(p ? { id: p.id, namaPerusahaan: p.namaPerusahaan } : null);
                  window.location.reload();
                }}
                disabled={loadingPerusahaan}
                className="w-full text-xs rounded-lg border border-blue-400/40 bg-white/10 px-2.5 py-1.5 text-white placeholder-blue-200 focus:border-white/60 focus:outline-none focus:ring-1 focus:ring-white/40 disabled:opacity-50 [&>option]:text-slate-800 [&>option]:bg-white"
              >
                <option value="">— Semua Perusahaan —</option>
                {perusahaanList.map(p => (
                  <option key={p.id} value={p.id}>{p.namaPerusahaan}</option>
                ))}
              </select>

              {selectedPerusahaan && (
                <select
                  value={selectedCabang?.id ?? ''}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    if (!id) { selectCabang(null); window.location.reload(); return; }
                    const c = cabangList.find(x => x.id === id) ?? null;
                    selectCabang(c ? { id: c.id, namaCabang: c.namaCabang, kodeCabang: c.kodeCabang } : null);
                    window.location.reload();
                  }}
                  disabled={loadingCabang}
                  className="w-full text-xs rounded-lg border border-blue-400/40 bg-white/10 px-2.5 py-1.5 text-white focus:border-white/60 focus:outline-none focus:ring-1 focus:ring-white/40 disabled:opacity-50 [&>option]:text-slate-800 [&>option]:bg-white"
                >
                  <option value="">— Semua Cabang —</option>
                  {cabangList.map(c => (
                    <option key={c.id} value={c.id}>{c.namaCabang}</option>
                  ))}
                </select>
              )}

              {selectedPerusahaan && (
                <button
                  onClick={() => { clearSelection(); window.location.reload(); }}
                  className="w-full text-[10px] text-blue-200 hover:text-white transition-colors text-right pr-0.5"
                >
                  Reset ke Semua ×
                </button>
              )}
            </div>
          </div>
        )}

        {/* Scrollable Nav Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden py-6 custom-scrollbar">
          <nav className="space-y-1 px-4">
            {needsOnboarding ? (
              <div className="px-3 py-6 text-center text-sm text-slate-400 space-y-2">
                <p className="font-medium">Setup belum selesai</p>
                {!isMinimized && <p>Selesaikan onboarding untuk mengakses menu</p>}
              </div>
            ) : (
              <>
                {!isMinimized && (
                  <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Overview</p>
                )}
                {visibleMenu.map((item) => {
              const isActive = pathname === item.href || (item.submenu && item.submenu.some(sub => pathname === sub.href || pathname.startsWith(sub.href + '/')));
              const isSubmenuOpen = openSubmenus.includes(item.title);

              if (item.hasSubmenu) {
                return (
                  <div key={item.title} className="flex flex-col mb-1">
                    <button
                      onClick={() => toggleSubmenu(item.title)}
                      data-menu-active={isActive || undefined}
                      data-submenu-title={item.title}
                      className={`group flex items-center justify-between rounded-xl px-3 py-2.5 scroll-mt-4 transition-all duration-200 ${isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'
                        }`}
                      title={isMinimized ? item.title : ''}
                    >
                      <div className="flex items-center">
                        <span className={`shrink-0 transition-colors ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-500'}`}>{item.icon}</span>
                        {!isMinimized && <span className="ml-3 font-medium truncate">{item.title}</span>}
                      </div>
                      {!isMinimized && (
                        <svg className={`h-4 w-4 shrink-0 transition-transform ${isSubmenuOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      )}
                    </button>
                    {!isMinimized && isSubmenuOpen && (
                      <div className="mt-1 space-y-1 pl-10 pr-2">
                        {item.submenu?.map(subItem => {
                          const isSubActive = pathname === subItem.href;
                          return (
                            <Link
                              key={subItem.href}
                              href={subItem.href}
                              onClick={() => { if (window.innerWidth < 1024) onClose(); }}
                              className={`block rounded-lg py-2 pl-3 text-sm transition-colors ${isSubActive ? 'text-blue-600 font-semibold' : 'text-slate-500 hover:text-blue-600 hover:bg-slate-50'
                                }`}
                            >
                              {subItem.title}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.title}
                  href={item.href}
                  onClick={() => { if (window.innerWidth < 1024) onClose(); }}
                  title={isMinimized ? item.title : ''}
                  data-menu-active={isActive || undefined}
                  className={`group flex items-center rounded-xl px-3 py-2.5 mb-1 transition-all duration-200 ${isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'
                    }`}
                >
                  <span className={`shrink-0 transition-colors ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-500'}`}>{item.icon}</span>
                  {!isMinimized && <span className="ml-3 font-medium truncate">{item.title}</span>}
                </Link>
              );
            })}
              </>
            )}
          </nav>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;