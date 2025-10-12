'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import {
  UserCircleIcon,
  PencilIcon,
  EyeIcon,
  EyeSlashIcon,
  BuildingStorefrontIcon,
} from '@/components/Icons';

export default function ProfilPage() {
  const { user, updateProfile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [profileData, setProfileData] = useState({
    nama_bengkel: '',
    nama_pemilik: '',
    email: '',
    no_telepon: '',
    alamat: '',
  });
  
  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileData({
        nama_bengkel: user.nama_bengkel || '',
        nama_pemilik: user.nama_pemilik || '',
        email: user.email || '',
        no_telepon: user.no_telepon || '',
        alamat: user.alamat || '',
      });
    }
  }, [user]);

  const handleProfileChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Update profile via context
      await updateProfile(profileData);
      
      setSuccess('Profil berhasil diperbarui');
      setIsEditing(false);
    } catch (error: any) {
      setError(error.message || 'Gagal memperbarui profil');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (passwordData.new_password !== passwordData.confirm_password) {
      setError('Konfirmasi password tidak cocok');
      return;
    }

    if (passwordData.new_password.length < 6) {
      setError('Password baru minimal 6 karakter');
      return;
    }

    setIsLoading(true);

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setSuccess('Password berhasil diubah');
      setIsChangingPassword(false);
      setPasswordData({
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
    } catch (error: any) {
      setError(error.message || 'Gagal mengubah password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelEdit = () => {
    if (user) {
      setProfileData({
        nama_bengkel: user.nama_bengkel || '',
        nama_pemilik: user.nama_pemilik || '',
        email: user.email || '',
        no_telepon: user.no_telepon || '',
        alamat: user.alamat || '',
      });
    }
    setIsEditing(false);
    setError('');
  };

  const handleCancelPasswordChange = () => {
    setPasswordData({
      current_password: '',
      new_password: '',
      confirm_password: '',
    });
    setIsChangingPassword(false);
    setError('');
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Profil</h1>
            <p className="text-gray-600">Kelola informasi profil dan keamanan akun Anda</p>
          </div>

          {/* Alerts */}
          {error && (
            <div className="alert-error">
              {error}
            </div>
          )}
          {success && (
            <div className="alert-success">
              {success}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Card */}
            <div className="lg:col-span-1">
              <div className="card text-center">
                <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <BuildingStorefrontIcon className="h-12 w-12 text-blue-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-1">
                  {user?.nama_bengkel || 'Nama Bengkel'}
                </h3>
                <p className="text-gray-600 mb-2">{user?.nama_pemilik || 'Nama Pemilik'}</p>
                <p className="text-sm text-gray-500">{user?.email || 'email@example.com'}</p>
                
                <div className="mt-6 space-y-2">
                  <button
                    onClick={() => setIsEditing(true)}
                    disabled={isEditing}
                    className="w-full btn-primary flex items-center justify-center disabled:opacity-50"
                  >
                    <PencilIcon className="h-4 w-4 mr-2" />
                    Edit Profil
                  </button>
                  
                  <button
                    onClick={() => setIsChangingPassword(true)}
                    disabled={isChangingPassword}
                    className="w-full btn-secondary flex items-center justify-center disabled:opacity-50"
                  >
                    <UserCircleIcon className="h-4 w-4 mr-2" />
                    Ubah Password
                  </button>
                </div>
              </div>
            </div>

            {/* Profile Form */}
            <div className="lg:col-span-2 space-y-6">
              {/* Profile Information */}
              <div className="card">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-semibold text-gray-900">Informasi Profil</h3>
                  {!isEditing && (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="btn-secondary flex items-center text-sm"
                    >
                      <PencilIcon className="h-4 w-4 mr-2" />
                      Edit
                    </button>
                  )}
                </div>
                
                <form onSubmit={handleProfileSubmit}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="nama_bengkel" className="block text-sm font-medium text-gray-700 mb-1">
                        Nama Bengkel *
                      </label>
                      <input
                        type="text"
                        id="nama_bengkel"
                        name="nama_bengkel"
                        required
                        disabled={!isEditing}
                        className="input-field disabled:bg-gray-50 disabled:text-gray-500"
                        value={profileData.nama_bengkel}
                        onChange={handleProfileChange}
                      />
                    </div>
                    
                    <div>
                      <label htmlFor="nama_pemilik" className="block text-sm font-medium text-gray-700 mb-1">
                        Nama Pemilik *
                      </label>
                      <input
                        type="text"
                        id="nama_pemilik"
                        name="nama_pemilik"
                        required
                        disabled={!isEditing}
                        className="input-field disabled:bg-gray-50 disabled:text-gray-500"
                        value={profileData.nama_pemilik}
                        onChange={handleProfileChange}
                      />
                    </div>
                  </div>
                  
                  <div className="mt-6">
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      required
                      disabled={!isEditing}
                      className="input-field disabled:bg-gray-50 disabled:text-gray-500"
                      value={profileData.email}
                      onChange={handleProfileChange}
                    />
                  </div>
                  
                  <div className="mt-6">
                    <label htmlFor="no_telepon" className="block text-sm font-medium text-gray-700 mb-1">
                      No. Telepon *
                    </label>
                    <input
                      type="tel"
                      id="no_telepon"
                      name="no_telepon"
                      required
                      disabled={!isEditing}
                      className="input-field disabled:bg-gray-50 disabled:text-gray-500"
                      value={profileData.no_telepon}
                      onChange={handleProfileChange}
                    />
                  </div>
                  
                  <div className="mt-6">
                    <label htmlFor="alamat" className="block text-sm font-medium text-gray-700 mb-1">
                      Alamat *
                    </label>
                    <textarea
                      id="alamat"
                      name="alamat"
                      rows={3}
                      required
                      disabled={!isEditing}
                      className="input-field resize-none disabled:bg-gray-50 disabled:text-gray-500"
                      value={profileData.alamat}
                      onChange={handleProfileChange}
                    />
                  </div>
                  
                  {isEditing && (
                    <div className="flex justify-end space-x-3 mt-6">
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="btn-secondary"
                        disabled={isLoading}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="btn-primary flex items-center"
                        disabled={isLoading}
                      >
                        {isLoading && <div className="loading-spinner mr-2"></div>}
                        {isLoading ? 'Menyimpan...' : 'Simpan Perubahan'}
                      </button>
                    </div>
                  )}
                </form>
              </div>

              {/* Change Password */}
              {isChangingPassword && (
                <div className="card">
                  <h3 className="text-lg font-semibold text-gray-900 mb-6">Ubah Password</h3>
                  
                  <form onSubmit={handlePasswordSubmit}>
                    <div className="space-y-6">
                      <div>
                        <label htmlFor="current_password" className="block text-sm font-medium text-gray-700 mb-1">
                          Password Saat Ini *
                        </label>
                        <div className="relative">
                          <input
                            type={showCurrentPassword ? 'text' : 'password'}
                            id="current_password"
                            name="current_password"
                            required
                            className="input-field pr-10"
                            value={passwordData.current_password}
                            onChange={handlePasswordChange}
                          />
                          <button
                            type="button"
                            className="absolute inset-y-0 right-0 pr-3 flex items-center"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          >
                            {showCurrentPassword ? (
                              <EyeSlashIcon className="h-5 w-5 text-gray-400" />
                            ) : (
                              <EyeIcon className="h-5 w-5 text-gray-400" />
                            )}
                          </button>
                        </div>
                      </div>
                      
                      <div>
                        <label htmlFor="new_password" className="block text-sm font-medium text-gray-700 mb-1">
                          Password Baru *
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            id="new_password"
                            name="new_password"
                            required
                            minLength={6}
                            className="input-field pr-10"
                            value={passwordData.new_password}
                            onChange={handlePasswordChange}
                          />
                          <button
                            type="button"
                            className="absolute inset-y-0 right-0 pr-3 flex items-center"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                          >
                            {showNewPassword ? (
                              <EyeSlashIcon className="h-5 w-5 text-gray-400" />
                            ) : (
                              <EyeIcon className="h-5 w-5 text-gray-400" />
                            )}
                          </button>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">Minimal 6 karakter</p>
                      </div>
                      
                      <div>
                        <label htmlFor="confirm_password" className="block text-sm font-medium text-gray-700 mb-1">
                          Konfirmasi Password Baru *
                        </label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            id="confirm_password"
                            name="confirm_password"
                            required
                            minLength={6}
                            className="input-field pr-10"
                            value={passwordData.confirm_password}
                            onChange={handlePasswordChange}
                          />
                          <button
                            type="button"
                            className="absolute inset-y-0 right-0 pr-3 flex items-center"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          >
                            {showConfirmPassword ? (
                              <EyeSlashIcon className="h-5 w-5 text-gray-400" />
                            ) : (
                              <EyeIcon className="h-5 w-5 text-gray-400" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex justify-end space-x-3 mt-6">
                      <button
                        type="button"
                        onClick={handleCancelPasswordChange}
                        className="btn-secondary"
                        disabled={isLoading}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="btn-primary flex items-center"
                        disabled={isLoading}
                      >
                        {isLoading && <div className="loading-spinner mr-2"></div>}
                        {isLoading ? 'Mengubah...' : 'Ubah Password'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}