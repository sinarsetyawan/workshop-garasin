'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authApi } from '@/lib/api';
import { signIn, signOut, useSession } from 'next-auth/react';

interface User {
  id: number;
  nama_bengkel: string;
  nama_pemilik: string;
  email: string;
  no_telepon: string;
  alamat: string;
  created_at: string;
  updated_at: string;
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
          // User logged in with Google
          const googleUser: User = {
            id: parseInt(session.user.id || '0'),
            nama_bengkel: session.user.name || '',
            nama_pemilik: session.user.name || '',
            email: session.user.email || '',
            no_telepon: '',
            alamat: '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setUser(googleUser);
          // For Google users, we'll use a special token identifier
          setToken('google-session-token');
          setIsLoading(false);
          return;
        }

        const storedToken = localStorage.getItem('access_token');
        const storedRefresh = localStorage.getItem('refresh_token');

        if (storedToken) {
          setToken(storedToken);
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
        const { access_token, refresh_token, merchant } = response.data;
      
        localStorage.setItem('access_token', access_token);
        localStorage.setItem('refresh_token', refresh_token);
        setToken(access_token);
        setUser(merchant);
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
      
      // Trigger Google sign-in
      const result = await signIn('google', { 
        redirect: false 
      });
      
      if (result?.error) {
        throw new Error(result.error);
      }
      
      // Wait for session to be available
       const maxAttempts = 10;
       let attempts = 0;
       let currentSession = null;
       
       while (attempts < maxAttempts && !currentSession) {
         await new Promise(resolve => setTimeout(resolve, 500));
         const { getSession } = await import('next-auth/react');
         const sessionData = await getSession();
         if (sessionData?.user?.email && sessionData?.idToken) {
           currentSession = sessionData;
           break;
         }
         attempts++;
       }
      
      if (!currentSession?.idToken) {
         throw new Error('Failed to get Google ID token');
       }
       
       // Send Google ID token to backend
       const response = await authApi.googleAuth(currentSession.idToken);
      
      if (response.status && response.data) {
        const { access_token, refresh_token, user, merchant } = response.data;
        
        // Store tokens
        localStorage.setItem('access_token', access_token);
        localStorage.setItem('refresh_token', refresh_token);
        setToken(access_token);
        
        // Set user data from backend response
        setUser(merchant || user);
        
        return response.data;
      } else {
        throw new Error(response.message || 'Google authentication failed');
      }
    } catch (error) {
      console.error('Google login error:', error);
      // Clean up on error
      await signOut({ redirect: false });
      throw error;
    } finally {
      setIsLoading(false);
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