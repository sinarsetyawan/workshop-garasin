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
}

interface MenuItem {
  title: string;
  href: string;
  icon: React.ReactNode;
  permission?: string;
  hasSubmenu?: boolean;
  submenu?: SubMenuItem[];
}

const Sidebar = ({ isOpen, onClose, isMinimized, onToggleMinimize }: SidebarProps) => {
  const [openSubmenus, setOpenSubmenus] = useState<string[]>([]);
  const pathname = usePathname();
  const { hasPermission, needsOnboarding, isSuperAdmin } = useAuth();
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
      const res = await cabangApi.admin.getByPerusahaan(perusahaanId);
      const raw: any[] = (res.data as any) ?? [];
      setCabangList(raw.map(c => ({
        id: c.id,
        namaCabang: c.nama_cabang ?? c.namaCabang ?? '',
        kodeCabang: c.kode_cabang ?? c.kodeCabang,
      })));
    } catch { /* silent */ } finally {
      setLoadingCabang(false);
    }
  }, []);

  useEffect(() => {
    if (isSuperAdmin) loadPerusahaan();
  }, [isSuperAdmin, loadPerusahaan]);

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
    if (pathname.startsWith('/barang')) {
      setOpenSubmenus(prev => prev.includes('Barang') ? prev : [...prev, 'Barang']);
    }
    if (pathname.startsWith('/master')) {
      setOpenSubmenus(prev => prev.includes('Master') ? prev : [...prev, 'Master']);
    }
    if (pathname.startsWith('/performa')) {
      setOpenSubmenus(prev => prev.includes('Performa') ? prev : [...prev, 'Performa']);
    }
    if (pathname.startsWith('/layanan')) {
      setOpenSubmenus(prev => prev.includes('Layanan') ? prev : [...prev, 'Layanan']);
    }
    if (pathname.startsWith('/report')) {
      setOpenSubmenus(prev => prev.includes('Report') ? prev : [...prev, 'Report']);
    }
    if (pathname.startsWith('/jadwal')) {
      setOpenSubmenus(prev => prev.includes('Jadwal') ? prev : [...prev, 'Jadwal']);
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
        { title: 'History', href: '/layanan/history', permission: 'MENU_LAYANAN' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    },
    {
      title: 'Mekanik',
      href: '/mekanik',
      permission: 'MENU_MEKANIK',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      )
    },
    {
      title: 'Barang',
      href: '/barang',
      hasSubmenu: true,
      submenu: [
        { title: 'Data Barang', href: '/barang', permission: 'MENU_BARANG_DATA' },
        { title: 'Stok Log', href: '/barang/stok-log', permission: 'MENU_BARANG_STOK_LOG' }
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
        { title: 'Parameter', href: '/master/parameter', permission: 'MENU_MASTER_PARAMETER' },
        { title: 'Loket', href: '/master/loket', permission: 'MENU_MASTER_LOKET' },
        { title: 'Pajak', href: '/master/pajak', permission: 'MENU_MASTER_PAJAK' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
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
        { title: 'Grafik', href: '/report/grafik', permission: 'MENU_REPORT_GRAFIK' }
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
      href: '/Jadwal',
      hasSubmenu: true,
      submenu: [
        { title: 'Operasional', href: '/jadwal/operasional', permission: 'MENU_JADWAL_OPERASIONAL' },
        { title: 'Libur', href: '/jadwal/operasional-khusus', permission: 'MENU_JADWAL_LIBUR' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
        </svg>
      )
    },
    {
      title: 'Supplier',
      href: '/supplier',
      permission: 'MENU_SUPPLIER',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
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
      title: 'Antrian',
      href: '/antrian',
      permission: 'MENU_ANTRIAN',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m0-4l4-4m-4-4l4-4m0 0l-4 4m4-4l4-4m-4 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2-2m0 4l-4 4m0-4l4 4m0-8l-4-4m4 4l-4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0-4l-4 4m0-4l4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0 4l-4 4m0-4l4 4" />
        </svg>
      )
    },
    {
      title: 'Booking',
      href: '/booking',
      permission: 'MENU_BOOKING',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m0-4l4-4m-4-4l4-4m0 0l-4 4m4-4l4-4m-4 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2-2m0 4l-4 4m0-4l4 4m0-8l-4-4m4 4l-4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0-4l-4 4m0-4l4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0 4l-4 4m0-4l4 4" />
        </svg>
      )
    },
    {
      title: 'Kuota Booking',
      href: '/kuota',
      permission: 'MENU_KUOTA_BOOKING',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m0-4l4-4m-4-4l4-4m0 0l-4 4m4-4l4-4m-4 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2-2m0 4l-4 4m0-4l4 4m0-8l-4-4m4 4l-4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0-4l-4 4m0-4l4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0 4l-4 4m0-4l4 4" />
        </svg>
      )
    },
    {
      title: 'Tagihan Platform',
      href: '/tagihan-platform',
      permission: 'MENU_TAGIHAN_PLATFORM',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m0-4l4-4m-4-4l4-4m0 0l-4 4m4-4l4-4m-4 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2-2m0 4l-4 4m0-4l4 4m0-8l-4-4m4 4l-4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0-4l-4 4m0-4l4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0 4l-4 4m0-4l4 4" />
        </svg>
      )
    },
    {
      title: 'Cabang',
      href: '/cabang',
      permission: 'MENU_CABANG',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m0-4l4-4m-4-4l4-4m0 0l-4 4m4-4l4-4m-4 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2-2m0 4l-4 4m0-4l4 4m0-8l-4-4m4 4l-4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0-4l-4 4m0-4l4 4m0 4l-2-2m2 2l-2 2m0-4l-2-2m2 2l-2 2m0 4l-4 4m0-4l4 4" />
        </svg>
      )
    },
    {
      title: 'Perusahaan',
      href: '/perusahaan',
      permission: 'MENU_PERUSAHAAN',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      )
    },
    {
      title: 'User Lintas Perusahaan',
      href: '/user-perusahaan',
      permission: 'USER_LINTAS_PERUSAHAAN',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      )
    },
    {
      title: 'Management User',
      href: '/user',
      hasSubmenu: true,
      submenu: [
        { title: 'Cabang', href: '/user/cabang', permission: 'MENU_USER_CABANG' },
        { title: 'Admin', href: '/user/admin', permission: 'MENU_USER_OWNER' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
        </svg>
      )
    },
    {
      title: 'Role & Akses',
      href: '/role',
      permission: 'MENU_ROLE',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0h-2m9-6a9 9 0 11-18 0 9 9 0 0118 0zM12 7v4" />
        </svg>
      )
    },
    {
      title: 'Profile & Pengaturan',
      href: '/profile',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0h-2m9-6a9 9 0 11-18 0 9 9 0 0118 0zM12 7v4" />
        </svg>
      )
    }
  ];

  const visibleMenu: MenuItem[] = menuItems
    .filter((item: MenuItem) => !item.permission || hasPermission(item.permission))
    .map((item: MenuItem) => {
      if (item.submenu) {
        const filteredSub = item.submenu.filter((s: SubMenuItem) => !s.permission || hasPermission(s.permission));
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
                  if (!id) { clearSelection(); return; }
                  const p = perusahaanList.find(x => x.id === id) ?? null;
                  selectPerusahaan(p ? { id: p.id, namaPerusahaan: p.namaPerusahaan } : null);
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
                    if (!id) { selectCabang(null); return; }
                    const c = cabangList.find(x => x.id === id) ?? null;
                    selectCabang(c ? { id: c.id, namaCabang: c.namaCabang, kodeCabang: c.kodeCabang } : null);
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
                  onClick={clearSelection}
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