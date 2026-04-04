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

}

interface AuthContextType {
  user: User | null;
  token: string | null;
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
  logout: () => void;
  updateProfile: (data: any) => Promise<void>;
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
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session, status } = useSession();

  const isAuthenticated = !!user && !!token;

  useEffect(() => {
    const initAuth = async () => {
      try {
        // Check for Google session first
        if (session?.user && status === 'authenticated') {
          const storedToken = localStorage.getItem('access_token');
          if (!storedToken) {
            try {
              const idToken = (session as any).idToken;
              if (idToken) {
                const response = await authApi.googleAuth(idToken);
                if (response.status && response.data) {
                  const { access_token, refresh_token, data: userData } = response.data;
                  localStorage.setItem('access_token', access_token);
                  localStorage.setItem('refresh_token', refresh_token);
                  setToken(access_token);
                  setUser(userData);
                  setIsLoading(false);
                  return;
                }
              }
              await signOut({ redirect: false });
            } catch (err) {
              console.error('Google backend auth error:', err);
              await signOut({ redirect: false });
            }
          }
        }

        const storedToken = localStorage.getItem('access_token');
        const storedRefresh = localStorage.getItem('refresh_token');

        if (storedToken) {
          setToken(storedToken);
          // Jika user sudah ada di state, skip pemanggilan profile API
          if (user) {
            setIsLoading(false);
            return;
          }
          try {
            const response = await authApi.profile();
            if (response.status && response.data) {
              setUser(response.data);
              setIsLoading(false);
              return;
            }
          } catch (e) {
            // kemungkinan 401 -> coba refresh jika ada refresh token
          }
        }

        if (storedRefresh) {
          try {
            const refreshRes = await authApi.refresh(storedRefresh);
            if (refreshRes.status && refreshRes.data?.access_token) {
              const newAccess = refreshRes.data.access_token;
              localStorage.setItem('access_token', newAccess);
              setToken(newAccess);
              // setelah refresh sukses, ambil profile
              const profileRes = await authApi.profile();
              if (profileRes.status && profileRes.data) {
                setUser(profileRes.data);
              }
            } else {
              localStorage.removeItem('access_token');
              localStorage.removeItem('refresh_token');
            }
          } catch (e) {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
          }
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        setToken(null);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [session, status]);

  const login = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await authApi.login({ email, password });
      if (response.status && response.data) {
        // the user data might be in `response.data.data` based on the new standardized response format
        const { access_token, refresh_token, data: userData } = response.data;
        console.log(response.data);
        localStorage.setItem('access_token', access_token);
        localStorage.setItem('refresh_token', refresh_token);
        setToken(access_token);
        setUser(userData);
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

      // Trigger Google sign-in and let it redirect
      const result = await signIn('google');

      if (result?.error) {
        throw new Error(result.error);
      }
      // Do not set isLoading(false) here because page will navigate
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
    // Handle Google logout
    if (session) {
      await signOut({ callbackUrl: '/login' });
    }

    // Handle regular logout
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setToken(null);
    setUser(null);
  };

  const updateProfile = async (data: any) => {
    try {
      setIsLoading(true);
      const response = await authApi.updateProfile(data);

      if (response.status && response.data) {
        setUser(response.data);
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

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    isAuthenticated,
    login,
    loginWithGoogle,
    register,
    logout,
    updateProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;