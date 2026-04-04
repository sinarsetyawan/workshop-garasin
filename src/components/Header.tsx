'use client';

import { useAuth } from '@/contexts/AuthContext';
import { ArrowRightOnRectangleIcon } from './Icons';
import { usePathname } from 'next/navigation';

interface HeaderProps {
  onMenuClick?: () => void;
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
          {user?.namaPerusahaan && (
            <span className="text-xs font-medium text-blue-600 mt-0.5">
              {user.namaPerusahaan}
            </span>
          )}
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