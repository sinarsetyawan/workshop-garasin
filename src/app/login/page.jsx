'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/lib/api';
import { showSuccess } from '@/lib/toast';
import { validatePassword, PASSWORD_HINT } from '@/lib/passwordPolicy';
import { EyeIcon, EyeSlashIcon, UserIcon, EnvelopeIcon, LockClosedIcon, PhoneIcon, MapPinIcon, BuildingStorefrontIcon, ArrowLeftIcon, BuildingOffice2Icon, ChartBarIcon, WrenchScrewdriverIcon, HomeIcon } from '@heroicons/react/24/outline';

export default function AuthPage() {
  const [activeTab, setActiveTab] = useState('login');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [loginData, setLoginData] = useState({
    email: '',
    password: '',
  });
  const [registerData, setRegisterData] = useState({
    namaBengkel: '',
    nama: '',
    email: '',
    password: '',
    confirmPassword: '',
    noTelepon: '',
    alamat: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login, loginWithGoogle, register, isAuthenticated, needsTenantSelection, needsOnboarding, homePath, googleAuthError, clearGoogleAuthError } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) {
      if (needsTenantSelection) {
        router.push('/pilih-perusahaan');
      } else if (needsOnboarding) {
        router.push('/onboarding');
      } else {
        router.push(homePath);
      }
    }
  }, [isAuthenticated, needsTenantSelection, needsOnboarding, homePath, router]);

  useEffect(() => {
    if (googleAuthError) {
      setError(googleAuthError);
      clearGoogleAuthError();
    }
  }, [googleAuthError]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLoginChange = (e) => {
    const { name, value } = e.target;
    setLoginData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRegisterChange = (e) => {
    const { name, value } = e.target;
    setRegisterData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const { requiresTenantSelection } = await login(loginData.email, loginData.password);
      // Untuk kasus non-tenant, arahkan ke home ('/') agar precedence (onboarding/peran)
      // dihitung ulang oleh page.tsx dengan data user terbaru.
      router.push(requiresTenantSelection ? '/pilih-perusahaan' : '/');
    } catch (err) {
      setError(err?.message || 'Login gagal. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    if (registerData.password !== registerData.confirmPassword) {
      setError('Password dan konfirmasi password tidak cocok');
      setIsLoading(false);
      return;
    }

    const pwError = validatePassword(registerData.password);
    if (pwError) {
      setError(pwError);
      setIsLoading(false);
      return;
    }

    try {
      const { confirmPassword, ...dataToSubmit } = registerData;
      await register(dataToSubmit);
      setSuccess('Registrasi berhasil! Silakan login dengan akun Anda.');
      setActiveTab('login');
      setRegisterData({
        namaBengkel: '',
        nama: '',
        email: '',
        password: '',
        confirmPassword: '',
        noTelepon: '',
        alamat: '',
      });
    } catch (err) {
      setError(err?.message || 'Registrasi gagal. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!forgotEmail.trim()) {
      setError('Email wajib diisi');
      return;
    }
    setIsLoading(true);
    try {
      await authApi.forgotPassword(forgotEmail.trim());
      const msg = 'Jika email terdaftar, link reset password telah dikirim ke email Anda. Silakan cek inbox.';
      showSuccess(msg);
      setSuccess(msg);
      setForgotEmail('');
      setForgotMode(false);
    } catch (err) {
      // Tetap tampilkan pesan generic supaya tidak leak info. Hanya rate-limit yang
      // benar-benar 4xx — pesannya tetap aman ditampilkan.
      setError(err?.message || 'Gagal memproses permintaan. Coba lagi sebentar.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setIsLoading(true);

    try {
      await loginWithGoogle();
      // We do not push to dashboard or set isLoading to false 
      // because loginWithGoogle pushes navigation outside to Google.
    } catch (err) {
      setError(err?.message || 'Google login gagal. Silakan coba lagi.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left: Branding panel */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-800 text-white lg:w-1/2">
        {/* Dekorasi glow lembut (aksen emas) */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl animate-blob" />
        <div className="pointer-events-none absolute -bottom-20 right-0 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl animate-blob" style={{ animationDelay: '4s' }} />
        <div className="pointer-events-none absolute top-1/3 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-amber-300/10 blur-2xl" />

        <div className="relative flex h-full flex-col justify-center px-8 py-10 sm:px-12 lg:px-16 lg:py-16" style={{ background: 'linear-gradient(to bottom, #293aa1, #135a76)' }}>
          <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
            <Link href="/" aria-label="Kembali ke beranda" className="transition-transform hover:scale-105">
              <Image
                src="/logo.png"
                alt="GARASIN - Garasi Indonesia"
                width={259}
                height={200}
                priority
                className="h-24 w-auto object-contain drop-shadow-xl lg:h-32"
              />
            </Link>

          <h1 className="mt-6 text-3xl font-bold leading-tight lg:mt-8 lg:text-4xl">
            Kelola Bengkel Anda<br />
            <span className="text-amber-300">Lebih Mudah &amp; Rapi</span>
          </h1>
          <p className="mt-4 text-blue-100/90">
            Satu platform untuk mengelola servis, stok, transaksi, dan laporan
            bengkel Anda — kapan saja, di mana saja.
          </p>

          {/* Highlight — disembunyikan di layar kecil agar mobile tetap ringkas */}
          <ul className="mt-10 hidden w-full max-w-xs space-y-4 text-left lg:block">
            {[
              { icon: BuildingOffice2Icon, text: 'Kelola banyak cabang dalam satu akun' },
              { icon: WrenchScrewdriverIcon, text: 'Manajemen servis & antrian pelanggan' },
              { icon: ChartBarIcon, text: 'Laporan penjualan real-time' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur-sm">
                  <Icon className="h-5 w-5 text-amber-300" />
                </span>
                <span className="text-sm text-blue-50">{text}</span>
              </li>
            ))}
          </ul>
          </div>
        </div>
      </div>

      {/* Right: Form panel */}
      <div className="flex flex-1 items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50/40 px-4 py-10 sm:px-6 lg:py-12">
        <div className="w-full max-w-md animate-fade-in-up">
          {/* Tombol kembali ke halaman utama (landing '/') */}
          <div className="mb-4 flex justify-end">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 ring-1 ring-gray-200 bg-white/60 hover:bg-white hover:text-blue-700 hover:ring-blue-300 transition-all duration-200"
            >
              <HomeIcon className="h-4 w-4" />
              Kembali ke Beranda
            </Link>
          </div>

          {/* Tagline ringkas untuk mobile */}
          <p className="mb-6 text-center text-sm text-gray-500 lg:hidden">
            Kelola bengkel Anda dengan mudah
          </p>

          {/* Card Container */}
          <div className="rounded-2xl bg-white p-6 shadow-xl shadow-blue-900/5 ring-1 ring-gray-100 sm:p-8">
            {/* Tab Navigation (pill toggle) */}
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
              <button
                onClick={() => {
                  setActiveTab('login');
                  setError('');
                  setSuccess('');
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-all ${activeTab === 'login'
                  ? 'bg-white text-blue-700 shadow-sm ring-1 ring-black/5'
                  : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                Masuk
              </button>
              <button
                onClick={() => {
                  setActiveTab('register');
                  setError('');
                  setSuccess('');
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-all ${activeTab === 'register'
                  ? 'bg-white text-blue-700 shadow-sm ring-1 ring-black/5'
                  : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                Daftar
              </button>
            </div>

            {/* Form Content */}
            <div>
            {/* Error/Success Messages */}
            {error && (
              <div className="mb-4 p-4 bg-red-50 border border-red-100 rounded-xl" role="alert">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-800">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {success && (
              <div className="mb-4 p-4 bg-green-50 border border-green-100 rounded-xl" role="alert">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-green-800">{success}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Forgot Password Form (overrides login tab) */}
            {activeTab === 'login' && forgotMode && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="mb-2">
                  <button
                    type="button"
                    onClick={() => { setForgotMode(false); setError(''); setSuccess(''); }}
                    className="inline-flex items-center text-sm text-gray-500 hover:text-blue-600"
                  >
                    <ArrowLeftIcon className="h-4 w-4 mr-1" />
                    Kembali ke login
                  </button>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-1">Lupa Password?</h2>
                  <p className="text-sm text-gray-500">
                    Masukkan email akun Anda. Kami akan kirim link reset ke email tersebut.
                  </p>
                </div>

                <div>
                  <label htmlFor="forgot-email" className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="forgot-email"
                      type="email"
                      name="email"
                      required
                      autoComplete="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                      placeholder="nama@email.com"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 px-4 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-200 shadow-lg shadow-blue-600/20 hover:shadow-xl hover:shadow-amber-500/20 hover:-translate-y-0.5 ring-1 ring-inset ring-white/10"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Mengirim...
                    </div>
                  ) : (
                    'Kirim Link Reset'
                  )}
                </button>
              </form>
            )}

            {/* Login Form */}
            {activeTab === 'login' && !forgotMode && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="login-email"
                      type="email"
                      name="email"
                      required
                      autoComplete="email"
                      value={loginData.email}
                      onChange={handleLoginChange}
                      className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                      placeholder="nama@email.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium text-gray-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <LockClosedIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      required
                      autoComplete="current-password"
                      value={loginData.password}
                      onChange={handleLoginChange}
                      className="block w-full pl-10 pr-10 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                      placeholder="Masukkan password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? (
                        <EyeSlashIcon className="h-5 w-5" />
                      ) : (
                        <EyeIcon className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end -mt-2">
                  <button
                    type="button"
                    onClick={() => { setForgotMode(true); setError(''); setSuccess(''); setForgotEmail(loginData.email); }}
                    className="text-sm text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    Lupa password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 px-4 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-200 shadow-lg shadow-blue-600/20 hover:shadow-xl hover:shadow-amber-500/20 hover:-translate-y-0.5 ring-1 ring-inset ring-white/10"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Masuk...
                    </div>
                  ) : (
                    'Masuk'
                  )}
                </button>

                {/* Divider */}
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-300" />
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="px-2 bg-white text-gray-500">atau</span>
                  </div>
                </div>

                {/* Google Login Button */}
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                  className="w-full bg-white border border-gray-300 text-gray-700 py-3 px-4 rounded-lg font-medium hover:bg-gray-50 focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-gray-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Menghubungkan...
                    </div>
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                      Masuk dengan Google
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Register Form */}
            {activeTab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="namaBengkel" className="block text-sm font-medium text-gray-700 mb-2">
                      Nama Bengkel
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <BuildingStorefrontIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="namaBengkel"
                        type="text"
                        name="namaBengkel"
                        required
                        value={registerData.namaBengkel}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                        placeholder="Bengkel Jaya Motor"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="nama" className="block text-sm font-medium text-gray-700 mb-2">
                      Nama Pemilik
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <UserIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="nama"
                        type="text"
                        name="nama"
                        required
                        value={registerData.nama}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                        placeholder="John Doe"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="register-email" className="block text-sm font-medium text-gray-700 mb-2">
                      Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="register-email"
                        type="email"
                        name="email"
                        required
                        value={registerData.email}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                        placeholder="nama@email.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="noTelepon" className="block text-sm font-medium text-gray-700 mb-2">
                      No. whatsapp/Telepon
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <PhoneIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="noTelepon"
                        type="tel"
                        name="noTelepon"
                        required
                        value={registerData.noTelepon}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                        placeholder="08123456789"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="alamat" className="block text-sm font-medium text-gray-700 mb-2">
                      Alamat
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <MapPinIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <textarea
                        id="alamat"
                        name="alamat"
                        required
                        rows={3}
                        value={registerData.alamat}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-3 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200 resize-none"
                        placeholder="Alamat lengkap bengkel"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="register-password" className="block text-sm font-medium text-gray-700 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <LockClosedIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="register-password"
                        type={showPassword ? "text" : "password"}
                        name="password"
                        required
                        value={registerData.password}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-10 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                        placeholder="10–15 karakter"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      >
                        {showPassword ? (
                          <EyeSlashIcon className="h-5 w-5" />
                        ) : (
                          <EyeIcon className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{PASSWORD_HINT}</p>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                      Konfirmasi Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <LockClosedIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        name="confirmPassword"
                        required
                        value={registerData.confirmPassword}
                        onChange={handleRegisterChange}
                        className="block w-full pl-10 pr-10 py-3 bg-white text-gray-900 border border-gray-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 hover:border-blue-300 transition-all duration-200"
                        placeholder="Ulangi password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      >
                        {showConfirmPassword ? (
                          <EyeSlashIcon className="h-5 w-5" />
                        ) : (
                          <EyeIcon className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 px-4 rounded-xl font-semibold hover:from-blue-700 hover:to-blue-800 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-all duration-200 shadow-lg shadow-blue-600/20 hover:shadow-xl hover:shadow-amber-500/20 hover:-translate-y-0.5 ring-1 ring-inset ring-white/10"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Mendaftar...
                    </div>
                  ) : (
                    'Daftar Sekarang'
                  )}
                </button>
              </form>
            )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              © 2026 GARASIN. Semua hak dilindungi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}