'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

export default function Home() {
  const { isAuthenticated, isLoading, needsTenantSelection, needsOnboarding, homePath } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (needsTenantSelection) {
      router.push('/pilih-perusahaan');
    } else if (needsOnboarding) {
      router.push('/onboarding');
    } else {
      router.push(homePath);
    }
  }, [isAuthenticated, isLoading, needsTenantSelection, needsOnboarding, homePath, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="loading-spinner mx-auto mb-4"></div>
        <p className="text-gray-600">Loading...</p>
      </div>
    </div>
  );
}
