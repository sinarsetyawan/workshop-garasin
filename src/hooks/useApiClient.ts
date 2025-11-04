'use client';

import { useSession } from 'next-auth/react';
import { useCallback } from 'react';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080/api';

interface ApiResponse<T = any> {
  status: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[]>;
}

export const useApiClient = () => {
  const { data: session, status } = useSession();

  const getAuthHeaders = useCallback((): HeadersInit => {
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
  }, [session, status]);

  const apiGet = useCallback(async <T>(endpoint: string): Promise<ApiResponse<T>> => {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API GET error:', error);
      throw error;
    }
  }, [getAuthHeaders]);

  const apiPost = useCallback(async <T>(endpoint: string, body: any): Promise<ApiResponse<T>> => {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API POST error:', error);
      throw error;
    }
  }, [getAuthHeaders]);

  return {
    get: apiGet,
    post: apiPost,
    getAuthHeaders,
  };
};