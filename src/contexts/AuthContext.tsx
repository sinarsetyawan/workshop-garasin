'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authApi } from '@/lib/api';
import { signIn, signOut, useSession } from 'next-auth/react';

interface User {
  id: number;
  email: string;
  nama?: string;
  role?: string | number;
  roleNama?: string;
  googleId?: string | null;
  profilePicture?: string | null;
  emailVerified?: boolean | string | null;
  namaPerusahaan?: string;
  namaCabang?: string;
  statusPlatform?: string;
  platformExpiredAt?: string | null;
  platformGraceUntil?: string | null;
  createdAt?: string;
  updatedAt?: string;
  permissions?: string[];
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (data: {
    nama_bengkel: string;
    nama_pemilik: string;
    email: string;
    password: string;
    no_telepon: string;
    alamat: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: any) => Promise<void>;
  hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session, status } = useSession();

  const isAuthenticated = !!user;

  // Inisialisasi satu kali saat mount: cek cookie backend.
  useEffect(() => {
    let cancelled = false;

    const initAuth = async () => {
      try {
        const response = await authApi.profile();
        if (!cancelled && response.status && response.data) {
          setUser(response.data as User);
        }
      } catch {
        // Tidak authenticated — biarkan user = null.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    initAuth();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Hanya menangani Google OAuth exchange — hanya jalan saat status berubah jadi 'authenticated'
  // dan user belum terisi (belum exchange ke backend).
  useEffect(() => {
    if (status !== 'authenticated' || !session?.user || user) return;

    let cancelled = false;
    const idToken = (session as any).idToken;
    if (!idToken) return;

    (async () => {
      try {
        const response = await authApi.googleAuth(idToken);
        if (!cancelled && response.status && response.data) {
          setUser(response.data as User);
        }
      } catch (err) {
        console.error('Google backend auth error:', err);
        await signOut({ redirect: false });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await authApi.login({ email, password });
      if (response.status && response.data) {
        setUser(response.data as User);
      } else {
        throw new Error(response.message || 'Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    try {
      setIsLoading(true);
      const result = await signIn('google');
      if (result?.error) {
        throw new Error(result.error);
      }
      // Halaman akan redirect, callback NextAuth → useEffect initAuth → exchange ke backend.
    } catch (error) {
      console.error('Google login error:', error);
      setIsLoading(false);
      throw error;
    }
  };

  const register = async (data: {
    nama_bengkel: string;
    nama_pemilik: string;
    email: string;
    password: string;
    no_telepon: string;
    alamat: string;
  }) => {
    try {
      setIsLoading(true);
      const response = await authApi.register(data);
      if (!response.status) {
        throw new Error(response.message || 'Registration failed');
      }
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Panggil backend agar cookie ter-clear & token di-blacklist.
      await authApi.logout();
    } catch (err) {
      console.error('Logout error:', err);
    }

    // Bersihkan session NextAuth (Google).
    if (session) {
      await signOut({ redirect: false });
    }

    setUser(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const updateProfile = async (data: any) => {
    try {
      setIsLoading(true);
      const response = await authApi.updateProfile(data);
      if (response.status && response.data) {
        setUser(response.data as User);
      } else {
        throw new Error(response.message || 'Profile update failed');
      }
    } catch (error) {
      console.error('Profile update error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const hasPermission = (code: string) => {
    if (!code) return true;
    return user?.permissions?.includes(code) ?? false;
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    login,
    loginWithGoogle,
    register,
    logout,
    updateProfile,
    hasPermission,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
