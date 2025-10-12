'use client';

import { useAuth } from '@/contexts/AuthContext';
import TopNav from './Sidebar';
import {
  ArrowRightOnRectangleIcon,
} from './Icons';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation */}
      <TopNav />
      
      {/* User Info Bar */}
      <div className="bg-white border-b border-gray-200 px-4 py-2">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="text-sm text-gray-600">
            <span className="font-medium">{user?.nama_bengkel}</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-700">Selamat datang, {user?.nama_pemilik}</span>
            <button
              onClick={handleLogout}
              className="flex items-center space-x-1 text-sm text-red-600 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50"
            >
              <ArrowRightOnRectangleIcon className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Page content */}
      <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
};

export default Layout;