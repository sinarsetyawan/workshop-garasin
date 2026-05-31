'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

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
  const { hasPermission, user } = useAuth();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const toggleSubmenu = (title: string) => {
    if (isMinimized) {
      onToggleMinimize(); // expand when clicking submenu while minimized
      setOpenSubmenus([title]);
      return;
    }
    setOpenSubmenus(prev =>
      prev.includes(title)
        ? prev.filter(item => item !== title)
        : [...prev, title]
    );
  };

  useEffect(() => {
    // Auto-open submenu if current path matches
    if (pathname.startsWith('/barang')) {
      setOpenSubmenus(prev => prev.includes('Barang') ? prev : [...prev, 'Barang']);
    }
    if (pathname.startsWith('/master')) {
      setOpenSubmenus(prev => prev.includes('Master') ? prev : [...prev, 'Master']);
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
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [pathname]);

  const menuItems: MenuItem[] = [
    {
      title: 'Dashboard',
      href: '/',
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
      permission: 'MENU_LAYANAN',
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
      permission: 'MENU_BARANG',
      hasSubmenu: true,
      submenu: [
        { title: 'Data Barang', href: '/barang', permission: 'MENU_BARANG' },
        { title: 'Stok Log', href: '/barang/stok-log', permission: 'MENU_BARANG' }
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
      permission: 'MENU_TRANSAKSI',
      hasSubmenu: true,
      submenu: [
        { title: 'Service', href: '/transaksi', permission: 'MENU_TRANSAKSI' },
        { title: 'Penjualan', href: '/transaksi/penjualan', permission: 'MENU_TRANSAKSI' },
        { title: 'Pembelian', href: '/transaksi/pembelian', permission: 'MENU_TRANSAKSI' }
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
      permission: 'MENU_PENGEMBALIAN',
      hasSubmenu: true,
      submenu: [
        { title: 'Retur Barang', href: '/retur', permission: 'MENU_PENGEMBALIAN' },
        { title: 'Refund Service', href: '/refund', permission: 'MENU_PENGEMBALIAN' }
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
      permission: 'MENU_MASTER',
      hasSubmenu: true,
      submenu: [
        { title: 'Kategori Barang', href: '/master/barang', permission: 'MENU_MASTER' },
        { title: 'Daftar Kendaraan', href: '/master/kendaraan', permission: 'MENU_MASTER' },
        { title: 'Parameter', href: '/master/parameter', permission: 'MENU_MASTER' }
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
      permission: 'MENU_REPORT',
      hasSubmenu: true,
      submenu: [
        { title: 'Laporan Harian', href: '/report/daily', permission: 'MENU_REPORT' },
        { title: 'Laporan Bulanan', href: '/report/monthly', permission: 'MENU_REPORT' },
        { title: 'Laporan Tahunan', href: '/report/yearly', permission: 'MENU_REPORT' }
      ],
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )        
    },
    {
      title: 'Jadwal',
      href: '/Jadwal',
      permission: 'MENU_JADWAL',
      hasSubmenu: true,
      submenu: [
        { title: 'Operasional', href: '/jadwal/operasional', permission: 'MENU_JADWAL' },
        { title: 'Libur', href: '/jadwal/operasional-khusus', permission: 'MENU_JADWAL' }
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
      title: 'Management User',
      href: '/user',
      permission: 'MENU_USER',
      hasSubmenu: true,
      submenu: [
        { title: 'Cabang', href: '/user/cabang', permission: 'MENU_USER' },
        { title: 'Admin', href: '/user/admin', permission: 'MENU_USER' }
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
        <div className="flex h-16 items-center justify-between px-6 bg-white shrink-0">
          <Link href="/" className="flex items-center space-x-3 overflow-hidden overflow-ellipsis whitespace-nowrap">
            <div className="flex w-8 h-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white font-bold shadow-md">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>
            </div>
            {!isMinimized && <span className="text-xl font-bold truncate text-slate-800 tracking-tight">Bengkel App</span>}
          </Link>

          {/* Close button mobile */}
          <button className="lg:hidden text-slate-400 hover:text-slate-600" onClick={onClose}>
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Scrollable Nav Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden py-6 custom-scrollbar">
          <nav className="space-y-1 px-4">
            {user?.onboardingCompleted === false ? (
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
                      className={`group flex items-center justify-between rounded-xl px-3 py-2.5 transition-all duration-200 ${isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'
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

        {/* Minimize Toggle (Desktop only) */}
        <div className="hidden lg:flex items-center justify-center border-t border-slate-100 p-4 bg-white">
          <button
            onClick={onToggleMinimize}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-blue-600 transition-colors border border-slate-200"
          >
            {isMinimized ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;