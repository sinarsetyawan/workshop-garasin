'use client';

import { useSession } from 'next-auth/react';
import { useAuth } from '@/contexts/AuthContext';

export const useAuthHeaders = () => {
  const { data: session, status } = useSession();
  const { token } = useAuth();

  const getAuthHeaders = (): HeadersInit => {
    const baseHeaders: HeadersInit = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    // If user is authenticated with Google
    if (session?.user && status === 'authenticated') {
      // For Google users, we'll create a mock JWT token for demo purposes
      // In production, you would exchange the Google token with your backend
      const mockJwtToken = `google-mock-jwt-${session.user.email}`;
      return {
        ...baseHeaders,
        Authorization: `Bearer ${mockJwtToken}`,
      };
    }

    // If user is authenticated with regular login
    const storedToken = localStorage.getItem('access_token');
    if (storedToken) {
      return {
        ...baseHeaders,
        Authorization: `Bearer ${storedToken}`,
      };
    }

    return baseHeaders;
  };

  return { getAuthHeaders };
};