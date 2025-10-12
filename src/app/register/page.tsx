'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { EyeIcon, EyeSlashIcon, BuildingStorefrontIcon } from '@/components/Icons';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    nama_bengkel: '',
    nama_pemilik: '',
    email: '',
    password: '',
    confirmPassword: '',
    no_telepon: '',
    alamat: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const { register, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError('Password dan konfirmasi password tidak cocok');
      return;
    }
    
    if (formData.password.length < 6) {
      setError('Password minimal 6 karakter');
      return;
    }

    setIsLoading(true);

    try {
      const { confirmPassword, ...registerData } = formData;
      await register(registerData);
      setSuccess('Registrasi berhasil! Silakan login dengan akun Anda.');
      
      // Redirect to login after 2 seconds
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Registrasi gagal. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row overflow-hidden">
      {/* Left side - Registration form with purple gradient */}
      <div className="w-full md:w-1/2 flex items-center justify-center bg-gradient-to-br from-purple-600 to-purple-900 p-6 md:p-12 overflow-y-auto max-h-screen">
        <div className="max-w-md w-full space-y-6">
          <div className="text-center">
            <div className="flex justify-center mb-6">
              <div className="bg-white/10 p-4 rounded-full">
                <BuildingStorefrontIcon className="h-16 w-16 text-white" />
              </div>
            </div>
            <h2 className="text-3xl font-extrabold text-white mb-2">
              Daftar Akun Bengkel Baru
            </h2>
            <p className="text-purple-200 mb-6">
              Lengkapi data bengkel Anda untuk memulai
            </p>
          </div>
          
          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-400/20 border border-red-400/50 text-white px-4 py-3 mb-4 rounded-lg">
                {error}
              </div>
            )}
            
            {success && (
              <div className="bg-green-400/20 border border-green-400/50 text-white px-4 py-3 mb-4 rounded-lg">
                {success}
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label htmlFor="nama_bengkel" className="block text-sm font-medium text-purple-100 mb-1">
                  Nama Bengkel
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4zm3 1h6v4H7V5zm8 8v-4H5v4h10z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    id="nama_bengkel"
                    name="nama_bengkel"
                    type="text"
                    required
                    className="w-full px-3 py-3 pl-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="Nama bengkel Anda"
                    value={formData.nama_bengkel}
                    onChange={handleChange}
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="nama_pemilik" className="block text-sm font-medium text-purple-100 mb-1">
                  Nama Pemilik
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    id="nama_pemilik"
                    name="nama_pemilik"
                    type="text"
                    required
                    className="w-full px-3 py-3 pl-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="Nama pemilik bengkel"
                    value={formData.nama_pemilik}
                    onChange={handleChange}
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-purple-100 mb-1">
                  Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                      <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                    </svg>
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="w-full px-3 py-3 pl-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="nama@bengkel.com"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="no_telepon" className="block text-sm font-medium text-purple-100 mb-1">
                  Nomor Telepon
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                    </svg>
                  </div>
                  <input
                    id="no_telepon"
                    name="no_telepon"
                    type="tel"
                    required
                    className="w-full px-3 py-3 pl-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="08xxxxxxxxxx"
                    value={formData.no_telepon}
                    onChange={handleChange}
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="alamat" className="block text-sm font-medium text-purple-100 mb-1">
                  Alamat
                </label>
                <div className="relative">
                  <div className="absolute top-3 left-0 pl-3 flex items-start pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <textarea
                    id="alamat"
                    name="alamat"
                    rows={3}
                    required
                    className="w-full px-3 py-3 pl-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="Alamat lengkap bengkel"
                    value={formData.alamat}
                    onChange={handleChange}
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-purple-100 mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    className="w-full px-3 py-3 pl-10 pr-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeSlashIcon className="h-5 w-5 text-purple-300" />
                    ) : (
                      <EyeIcon className="h-5 w-5 text-purple-300" />
                    )}
                  </button>
                </div>
              </div>
              
              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-purple-100 mb-1">
                  Konfirmasi Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-purple-300" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    className="w-full px-3 py-3 pl-10 pr-10 bg-white/10 border border-purple-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent text-white placeholder-purple-200"
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? (
                      <EyeSlashIcon className="h-5 w-5 text-purple-300" />
                    ) : (
                      <EyeIcon className="h-5 w-5 text-purple-300" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-purple-900 bg-white hover:bg-purple-50 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-purple-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <div className="animate-spin mr-2 h-4 w-4 border-2 border-purple-600 border-t-transparent rounded-full"></div>
                    Memproses...
                  </div>
                ) : (
                  'Daftar Sekarang'
                )}
              </button>
            </div>
            
            <div className="text-center text-sm mt-4">
              <p className="text-purple-200">
                Sudah memiliki akun?{' '}
                <Link href="/login" className="font-medium text-white hover:text-purple-100 hover:underline transition-colors duration-200">
                  Masuk sekarang
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>

      {/* Right side - Decorative */}
      <div className="hidden md:flex md:w-1/2 bg-white p-12 flex-col justify-center items-center">
        <div className="max-w-md mx-auto text-center">
          <h1 className="text-4xl font-bold mb-6 text-gray-900">Sistem Manajemen Bengkel</h1>
          <p className="text-xl mb-8 text-gray-600">Bergabunglah dengan kami dan kelola bengkel Anda dengan mudah</p>
          <div className="mb-8">
            <img 
              src="https://img.freepik.com/free-vector/car-service-abstract-concept-illustration_335657-3789.jpg" 
              alt="Bengkel Illustration" 
              className="w-full h-auto rounded-lg shadow-lg"
            />
          </div>
          <div className="space-y-4 text-left bg-gray-50 p-6 rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="bg-purple-500 rounded-full p-1 mr-3">
                <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-gray-700">Manajemen pelanggan dan transaksi</p>
            </div>
            <div className="flex items-center">
              <div className="bg-purple-500 rounded-full p-1 mr-3">
                <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-gray-700">Inventaris barang dan layanan</p>
            </div>
            <div className="flex items-center">
              <div className="bg-purple-500 rounded-full p-1 mr-3">
                <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-gray-700">Laporan keuangan dan aktivitas</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}