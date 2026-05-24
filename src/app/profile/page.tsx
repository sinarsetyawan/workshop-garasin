'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { userApi, perusahaanApi, authApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  UserCircleIcon,
  BuildingStorefrontIcon,
  PencilIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
  CheckCircleIcon,
  PhoneIcon,
  MapPinIcon,
  EnvelopeIcon,
} from '@/components/Icons';

type Tab = 'akun' | 'perusahaan';

export default function ProfilPage() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('akun');

  // ── Akun state ──────────────────────────────────────────────────────
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [profileForm, setProfileForm] = useState({
    nama: '',
    noTelepon: '',
    alamat: '',
  });

  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });

  // ── Perusahaan state ─────────────────────────────────────────────────
  const [perusahaanLoading, setPerusahaanLoading] = useState(false);
  const [perusahaanSaving, setPerusahaanSaving] = useState(false);
  const [perusahaanForm, setPerusahaanForm] = useState({
    namaPerusahaan: '',
    alamat: '',
    telepon: '',
    emailOwner: '',
  });
  const [perusahaanDetail, setPerusahaanDetail] = useState<any>(null);

  // ── Init profil ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    // Jika perusahaanId ada, ambil data lengkap user (noTelepon, alamat) dari UserController
    if (user.perusahaanId) {
      userApi.getById(user.id).then(res => {
        if (res.status && res.data) {
          const d = res.data as any;
          updateUser({ noTelepon: d.noTelepon, alamat: d.alamat, nama: d.nama });
          setProfileForm({
            nama: d.nama || '',
            noTelepon: d.noTelepon || '',
            alamat: d.alamat || '',
          });
        }
      }).catch(() => {
        // fallback ke data login
        setProfileForm({
          nama: user.nama || '',
          noTelepon: user.noTelepon || '',
          alamat: user.alamat || '',
        });
      });
    } else {
      setProfileForm({
        nama: user.nama || '',
        noTelepon: user.noTelepon || '',
        alamat: user.alamat || '',
      });
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (user?.perusahaanId) {
      loadPerusahaan(user.perusahaanId);
    }
  }, [user?.perusahaanId]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadPerusahaan = async (id: number) => {
    setPerusahaanLoading(true);
    try {
      const res = await perusahaanApi.getById(id);
      if (res.status && res.data) {
        const d = res.data as any;
        setPerusahaanDetail(d);
        setPerusahaanForm({
          namaPerusahaan: d.nama_perusahaan || d.namaPerusahaan || '',
          alamat: d.alamat || '',
          telepon: d.telepon || '',
          emailOwner: d.email_owner || d.emailOwner || '',
        });
      }
    } catch {
      // silent — mungkin belum ada
    } finally {
      setPerusahaanLoading(false);
    }
  };

  // ── Handlers akun ────────────────────────────────────────────────────
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    try {
      const res = await userApi.updateSelf({
        nama: profileForm.nama,
        noTelepon: profileForm.noTelepon,
        alamat: profileForm.alamat,
      });
      if (res.status && res.data) {
        const d = res.data as any;
        updateUser({ nama: d.nama, noTelepon: d.noTelepon, alamat: d.alamat });
      }
      showSuccess('Profil berhasil diperbarui');
      setIsEditingProfile(false);
    } catch (err: any) {
      showError(err.message || 'Gagal memperbarui profil');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showError('Konfirmasi password tidak cocok');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      showError('Password baru minimal 6 karakter');
      return;
    }
    setPasswordLoading(true);
    try {
      await userApi.updateSelf({ newPassword: passwordForm.newPassword });
      showSuccess('Password berhasil diubah');
      setIsChangingPassword(false);
      setPasswordForm({ newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      showError(err.message || 'Gagal mengubah password');
    } finally {
      setPasswordLoading(false);
    }
  };

  // ── Handler perusahaan ───────────────────────────────────────────────
  const handleSavePerusahaan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!perusahaanForm.namaPerusahaan.trim()) {
      showError('Nama perusahaan wajib diisi');
      return;
    }
    setPerusahaanSaving(true);
    try {
      const payload = {
        nama_perusahaan: perusahaanForm.namaPerusahaan,
        alamat: perusahaanForm.alamat,
        telepon: perusahaanForm.telepon,
        email_owner: perusahaanForm.emailOwner,
      };

      if (user?.perusahaanId) {
        await perusahaanApi.admin.update(user.perusahaanId, payload);
        showSuccess('Data perusahaan berhasil diperbarui');
        loadPerusahaan(user.perusahaanId);
      } else {
        const res = await perusahaanApi.admin.create(payload);
        const newId = (res.data as any)?.id;
        showSuccess('Perusahaan berhasil dibuat');
        // Refresh JWT agar perusahaanId masuk ke token baru
        await authApi.refresh();
        // Perbarui state user dengan perusahaanId baru
        updateUser({ perusahaanId: newId, namaPerusahaan: perusahaanForm.namaPerusahaan });
        if (newId) loadPerusahaan(newId);
      }
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan data perusahaan');
    } finally {
      setPerusahaanSaving(false);
    }
  };

  // ── Helpers ──────────────────────────────────────────────────────────
  const statusColor = (status?: string) => {
    if (status === 'ACTIVE') return 'bg-green-100 text-green-700 border-green-200';
    if (status === 'INACTIVE') return 'bg-red-100 text-red-700 border-red-200';
    return 'bg-gray-100 text-gray-600 border-gray-200';
  };

  const initials = (nama?: string) => {
    if (!nama) return '?';
    return nama.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="max-w-4xl mx-auto space-y-6">
          {/* ── Header card ─────────────────────────────────────────── */}
          <div className="bg-gradient-to-r from-blue-600 to-cyan-500 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold shrink-0">
                {user?.profilePicture
                  ? <img src={user.profilePicture} alt="" className="w-full h-full rounded-2xl object-cover" />
                  : initials(user?.nama)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-xl font-bold truncate">{user?.nama || 'Pengguna'}</h1>
                  {user?.roleNama && (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-white/20">
                      {user.roleNama}
                    </span>
                  )}
                </div>
                <p className="text-sm text-blue-100 truncate">{user?.email}</p>
                {user?.namaPerusahaan && (
                  <p className="text-xs text-blue-200 mt-0.5 flex items-center gap-1">
                    <BuildingStorefrontIcon className="w-3.5 h-3.5" />
                    {user.namaPerusahaan}
                  </p>
                )}
              </div>
              {user?.statusPlatform && (
                <span className={`shrink-0 text-xs px-3 py-1 rounded-full border font-medium ${statusColor(user.statusPlatform)} bg-white`}>
                  {user.statusPlatform}
                </span>
              )}
            </div>
          </div>

          {/* ── Tabs ────────────────────────────────────────────────── */}
          <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
            {(['akun', 'perusahaan'] as Tab[]).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab === 'akun' ? 'Akun Saya' : 'Perusahaan'}
              </button>
            ))}
          </div>

          {/* ══════════════ TAB AKUN ══════════════ */}
          {activeTab === 'akun' && (
            <div className="space-y-5">
              {/* Informasi Pribadi */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                  <div>
                    <h2 className="font-semibold text-gray-900">Informasi Pribadi</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Data diri yang terdaftar di akun Anda</p>
                  </div>
                  {!isEditingProfile && (
                    <button
                      onClick={() => setIsEditingProfile(true)}
                      className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <PencilIcon className="w-4 h-4" />
                      Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
                  {/* Nama */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                      Nama Lengkap
                    </label>
                    {isEditingProfile ? (
                      <div className="relative">
                        <UserCircleIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          required
                          value={profileForm.nama}
                          onChange={e => setProfileForm(p => ({ ...p, nama: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          placeholder="Nama lengkap"
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-gray-900 font-medium">{user?.nama || '—'}</p>
                    )}
                  </div>

                  {/* Email (readonly) */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                      Email
                    </label>
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-gray-900 font-medium">{user?.email}</p>
                      {user?.emailVerified && (
                        <CheckCircleIcon className="w-4 h-4 text-blue-500" />
                      )}
                    </div>
                    {isEditingProfile && (
                      <p className="text-xs text-gray-400 mt-1">Email tidak dapat diubah</p>
                    )}
                  </div>

                  {/* No. Telepon */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                      No. Telepon / WhatsApp
                    </label>
                    {isEditingProfile ? (
                      <div className="relative">
                        <PhoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="tel"
                          value={profileForm.noTelepon}
                          onChange={e => setProfileForm(p => ({ ...p, noTelepon: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          placeholder="08xxxxxxxxxx"
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-gray-900 font-medium">{user?.noTelepon || '—'}</p>
                    )}
                  </div>

                  {/* Alamat */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                      Alamat
                    </label>
                    {isEditingProfile ? (
                      <div className="relative">
                        <MapPinIcon className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                        <textarea
                          rows={3}
                          value={profileForm.alamat}
                          onChange={e => setProfileForm(p => ({ ...p, alamat: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                          placeholder="Alamat lengkap"
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-gray-900 font-medium">{user?.alamat || '—'}</p>
                    )}
                  </div>

                  {isEditingProfile && (
                    <div className="flex justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingProfile(false);
                          setProfileForm({
                            nama: user?.nama || '',
                            noTelepon: user?.noTelepon || '',
                            alamat: user?.alamat || '',
                          });
                        }}
                        className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                        disabled={profileLoading}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={profileLoading}
                        className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                      >
                        {profileLoading && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                        Simpan
                      </button>
                    </div>
                  )}
                </form>
              </div>

              {/* Keamanan / Ubah Password */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                  <div>
                    <h2 className="font-semibold text-gray-900">Keamanan</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Kelola password akun Anda</p>
                  </div>
                  {!isChangingPassword && (
                    <button
                      onClick={() => setIsChangingPassword(true)}
                      className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <LockClosedIcon className="w-4 h-4" />
                      Ubah Password
                    </button>
                  )}
                </div>

                {isChangingPassword ? (
                  <form onSubmit={handleSavePassword} className="p-6 space-y-4">
                    {[
                      { label: 'Password Baru', key: 'newPassword', show: showNewPw, setShow: setShowNewPw },
                      { label: 'Konfirmasi Password Baru', key: 'confirmPassword', show: showConfirmPw, setShow: setShowConfirmPw },
                    ].map(({ label, key, show, setShow }) => (
                      <div key={key}>
                        <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">{label}</label>
                        <div className="relative">
                          <LockClosedIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type={show ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={passwordForm[key as keyof typeof passwordForm]}
                            onChange={e => setPasswordForm(p => ({ ...p, [key]: e.target.value }))}
                            className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          />
                          <button type="button" onClick={() => setShow(!show)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            {show ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end gap-3 pt-2">
                      <button type="button"
                        onClick={() => { setIsChangingPassword(false); setPasswordForm({ newPassword: '', confirmPassword: '' }); }}
                        className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                        disabled={passwordLoading}>
                        Batal
                      </button>
                      <button type="submit" disabled={passwordLoading}
                        className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
                        {passwordLoading && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                        Simpan Password
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="px-6 py-4">
                    <p className="text-sm text-gray-500">Password terakhir diperbarui: <span className="text-gray-700 font-medium">—</span></p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════ TAB PERUSAHAAN ══════════════ */}
          {activeTab === 'perusahaan' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                <div>
                  <h2 className="font-semibold text-gray-900">
                    {user?.perusahaanId ? 'Data Perusahaan' : 'Buat Perusahaan'}
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {user?.perusahaanId
                      ? 'Informasi bengkel / perusahaan Anda'
                      : 'Lengkapi data perusahaan untuk mulai menggunakan sistem'}
                  </p>
                </div>
                {perusahaanDetail?.statusPlatform && (
                  <span className={`text-xs px-3 py-1 rounded-full border font-medium ${statusColor(perusahaanDetail.statusPlatform)}`}>
                    {perusahaanDetail.statusPlatform}
                  </span>
                )}
              </div>

              {/* Banner jika belum ada perusahaan */}
              {!user?.perusahaanId && (
                <div className="mx-6 mt-5 p-4 bg-amber-50 border border-amber-200 rounded-xl flex gap-3">
                  <BuildingStorefrontIcon className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-amber-800">Perusahaan belum dikonfigurasi</p>
                    <p className="text-xs text-amber-600 mt-0.5">Isi form di bawah untuk mendaftarkan perusahaan Anda dan mulai menggunakan semua fitur.</p>
                  </div>
                </div>
              )}

              {perusahaanLoading ? (
                <div className="flex items-center justify-center py-12">
                  <span className="w-6 h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                </div>
              ) : (
                <form onSubmit={handleSavePerusahaan} className="p-6 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Nama Perusahaan */}
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                        Nama Perusahaan / Bengkel <span className="text-red-400">*</span>
                      </label>
                      <div className="relative">
                        <BuildingStorefrontIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          required
                          value={perusahaanForm.namaPerusahaan}
                          onChange={e => setPerusahaanForm(p => ({ ...p, namaPerusahaan: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          placeholder="Bengkel Maju Jaya"
                        />
                      </div>
                    </div>

                    {/* No. Telepon Perusahaan */}
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                        No. Telepon Perusahaan
                      </label>
                      <div className="relative">
                        <PhoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="tel"
                          value={perusahaanForm.telepon}
                          onChange={e => setPerusahaanForm(p => ({ ...p, telepon: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          placeholder="021xxxxxxxx"
                        />
                      </div>
                    </div>

                    {/* Email Owner */}
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                        Email Owner
                      </label>
                      <div className="relative">
                        <EnvelopeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="email"
                          value={perusahaanForm.emailOwner}
                          onChange={e => setPerusahaanForm(p => ({ ...p, emailOwner: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          placeholder="owner@bengkel.com"
                        />
                      </div>
                    </div>

                    {/* Alamat */}
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                        Alamat Perusahaan
                      </label>
                      <div className="relative">
                        <MapPinIcon className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                        <textarea
                          rows={3}
                          value={perusahaanForm.alamat}
                          onChange={e => setPerusahaanForm(p => ({ ...p, alamat: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                          placeholder="Alamat lengkap perusahaan"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Info platform jika sudah ada */}
                  {perusahaanDetail?.platform_expired_at && (
                    <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-700">
                      <p className="font-medium mb-0.5">Info Langganan Platform</p>
                      <p className="text-xs text-blue-500">
                        Aktif hingga: {new Date(perusahaanDetail.platform_expired_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={perusahaanSaving}
                      className="px-6 py-2.5 text-sm font-medium bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg hover:from-blue-700 hover:to-cyan-700 disabled:opacity-50 flex items-center gap-2 shadow-sm"
                    >
                      {perusahaanSaving && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                      {user?.perusahaanId ? 'Simpan Perubahan' : 'Buat Perusahaan'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
