'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowRightOnRectangleIcon } from './Icons';
import { usePathname } from 'next/navigation';
import { type TenantOption } from '@/lib/api';
import { showError } from '@/lib/toast';
import { Building2, ChevronDown, Check, Loader2 } from 'lucide-react';

interface HeaderProps {
  onMenuClick?: () => void;
}

// Dropdown untuk berpindah perusahaan tanpa logout (multi-tenant).
function CompanySwitcher() {
  const { user, loadMyPerusahaan, selectTenant } = useAuth();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<TenantOption[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [switchingId, setSwitchingId] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Tutup saat klik di luar.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  // Lazy-load daftar perusahaan saat pertama dibuka.
  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && options === null && !loading) {
      setLoading(true);
      try {
        setOptions(await loadMyPerusahaan());
      } catch {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSwitch = async (perusahaanId: number) => {
    if (perusahaanId === user?.perusahaanId) {
      setOpen(false);
      return;
    }
    setSwitchingId(perusahaanId);
    try {
      await selectTenant(perusahaanId);
      // Reload penuh agar sidebar/permission & data ikut ter-refresh untuk tenant baru.
      window.location.href = '/dashboard';
    } catch (err: any) {
      showError(err?.message || 'Gagal berpindah perusahaan');
      setSwitchingId(null);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors"
        title="Ganti perusahaan"
      >
        <Building2 className="h-3.5 w-3.5" />
        <span className="max-w-[160px] truncate">{user?.namaPerusahaan || 'Perusahaan'}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="border-b border-gray-100 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            Perusahaan Anda
          </div>
          {loading ? (
            <div className="flex items-center gap-2 px-3 py-4 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
            </div>
          ) : options && options.length > 0 ? (
            <ul className="max-h-72 overflow-y-auto py-1">
              {options.map((opt) => {
                const active = opt.perusahaanId === user?.perusahaanId;
                const busy = switchingId === opt.perusahaanId;
                return (
                  <li key={opt.perusahaanId}>
                    <button
                      onClick={() => handleSwitch(opt.perusahaanId)}
                      disabled={switchingId != null}
                      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:opacity-60 ${
                        active ? 'bg-blue-50/60' : ''
                      }`}
                    >
                      <Building2 className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-gray-400'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-800">{opt.namaPerusahaan}</span>
                        {opt.role && <span className="block truncate text-xs text-slate-400">{opt.role}</span>}
                      </span>
                      {busy ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
                      ) : active ? (
                        <Check className="h-4 w-4 shrink-0 text-blue-600" />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-3 py-4 text-sm text-gray-500">Tidak ada perusahaan lain.</div>
          )}
        </div>
      )}
    </div>
  );
}

const Header = ({ onMenuClick }: HeaderProps) => {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  // Simple breadcrumb logic
  const getPageTitle = () => {
    if (pathname === '/') return 'Dashboard';
    const pathParts = pathname.split('/').filter(Boolean);
    if (pathParts.length > 0) {
      return pathParts[0].charAt(0).toUpperCase() + pathParts[0].slice(1).replace('-', ' ');
    }
    return '';
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between bg-white px-4 shadow-sm sm:px-6 lg:px-8 border-b border-gray-200">
      <div className="flex items-center">
        {/* Mobile menu button */}
        <button
          onClick={onMenuClick}
          className="mr-4 text-slate-500 hover:text-slate-700 lg:hidden"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {/* Page Title */}
        <h1 className="text-xl font-semibold text-slate-800">{getPageTitle()}</h1>
      </div>

      <div className="flex items-center space-x-4">
        {/* User Info */}
        <div className="hidden md:flex flex-col items-end mr-2">
          <span className="text-sm text-slate-600">
            Selamat datang, <span className="font-semibold text-slate-900">{user?.nama || 'User'}</span>
          </span>
          {user?.namaPerusahaan && <CompanySwitcher />}
        </div>

        {/* User Actions */}
        <div className="flex items-center space-x-2 border-l border-slate-200 pl-4">
          <div className="h-9 w-9 overflow-hidden rounded-full bg-blue-100 flex items-center justify-center border border-blue-200 shadow-sm">
             <span className="text-blue-700 font-bold text-sm">
               {(user?.nama?.[0] || 'U').toUpperCase()}
             </span>
          </div>

          <button
            onClick={() => logout()}
            className="flex items-center space-x-2 rounded-lg p-2 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors ml-2"
            title="Logout"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
