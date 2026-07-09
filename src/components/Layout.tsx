'use client';

import { useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import IdleWarningModal from './IdleWarningModal';
import { useAuth } from '@/contexts/AuthContext';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarMinimized, setIsSidebarMinimized] = useState(false);

  const { isAuthenticated, logout } = useAuth();

  const { showWarning, countdownSec, resetIdle, forceLogout } = useIdleTimeout({
    enabled: isAuthenticated,
    onTimeout: () => {
      void logout();
    },
  });

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans print:block print:h-auto print:overflow-visible">
      <div className="contents print:hidden">
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          isMinimized={isSidebarMinimized}
          onToggleMinimize={() => setIsSidebarMinimized(!isSidebarMinimized)}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible">
        <div className="contents print:hidden">
          <Header
            onMenuClick={() => setIsSidebarOpen(true)}
          />
        </div>

        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-4 sm:p-6 lg:p-8 print:overflow-visible print:p-0">
          <div className="mx-auto max-w-screen-2xl">
            {children}
          </div>
        </main>
      </div>

      <IdleWarningModal
        open={showWarning}
        countdownSec={countdownSec}
        onStay={resetIdle}
        onLogout={forceLogout}
      />
    </div>
  );
};

export default Layout;