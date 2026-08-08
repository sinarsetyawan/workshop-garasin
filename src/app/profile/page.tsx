'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { userApi, perusahaanApi, authApi, cabangApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { validatePassword, PASSWORD_HINT } from '@/lib/passwordPolicy';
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

// Leaflet butuh `window`, jadi map picker dimuat client-only (tanpa SSR).
const CabangMapPicker = dynamic(() => import('@/components/CabangMapPicker'), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center text-sm text-gray-400">
      Memuat peta…
    </div>
  ),
});

// react-easy-crop butuh `window` → client-only.
const LogoCropModal = dynamic(() => import('@/components/LogoCropModal'), { ssr: false });
const CabangQrModal = dynamic(() => import('@/components/CabangQrModal'), { ssr: false });

type Tab = 'akun' | 'perusahaan' | 'cabang';

export default function ProfilPage() {
  const { user, updateUser, isSuperAdmin, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('akun');

  // ── Hak edit berdasarkan role ────────────────────────────────────────
  // Perusahaan: hanya Owner. Cabang: Admin & Owner. (SuperAdmin bypass.)
  const role = (user?.roleNama ?? '').toLowerCase();
  const canEditPerusahaan = role === 'owner' || isSuperAdmin;
  const canEditCabang = role === 'owner' || role === 'admin' || isSuperAdmin;

  // ── Akun state ──────────────────────────────────────────────────────
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // ── 2FA Google Authenticator (TOTP) — SuperAdmin ────────────────────
  const totpEnabled = !!user?.totpEnabled;
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpSetup, setTotpSetup] = useState<{ qrDataUri: string; secret: string } | null>(null);
  const [totpDisabling, setTotpDisabling] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState<string | null>(null);

  const resetTotpFlow = () => {
    setTotpSetup(null);
    setTotpDisabling(false);
    setTotpCode('');
    setTotpError(null);
  };

  const handleStartEnroll = async () => {
    setTotpBusy(true);
    setTotpError(null);
    try {
      const res = await authApi.totp.setup();
      const d: any = res.data;
      if (res.status && d?.qrDataUri) {
        setTotpSetup({ qrDataUri: d.qrDataUri, secret: d.secret });
      } else {
        showError(res.message || 'Gagal memulai aktivasi 2FA');
      }
    } catch (e: any) {
      showError(e?.message || 'Gagal memulai aktivasi 2FA');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleActivateTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    setTotpError(null);
    try {
      const res = await authApi.totp.activate(totpCode.trim());
      if (res.status) {
        await refreshUser();
        resetTotpFlow();
        showSuccess('2FA berhasil diaktifkan');
      } else {
        setTotpError(res.message || 'Kode tidak valid');
      }
    } catch (err: any) {
      setTotpError(err?.message || 'Kode tidak valid');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    setTotpError(null);
    try {
      const res = await authApi.totp.disable(totpCode.trim());
      if (res.status) {
        await refreshUser();
        resetTotpFlow();
        showSuccess('2FA berhasil dinonaktifkan');
      } else {
        setTotpError(res.message || 'Kode tidak valid');
      }
    } catch (err: any) {
      setTotpError(err?.message || 'Kode tidak valid');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleToggleTotp = () => {
    if (totpBusy) return;
    if (totpEnabled) {
      // Mulai alur nonaktifkan (minta kode).
      setTotpSetup(null);
      setTotpDisabling(true);
      setTotpCode('');
      setTotpError(null);
    } else if (totpSetup) {
      resetTotpFlow();
    } else {
      void handleStartEnroll();
    }
  };

  const [profileForm, setProfileForm] = useState({
    nama: '',
    noTelepon: '',
    alamat: '',
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // ── Perusahaan state ─────────────────────────────────────────────────
  const [perusahaanLoading, setPerusahaanLoading] = useState(false);
  const [perusahaanSaving, setPerusahaanSaving] = useState(false);
  const [generatingKode, setGeneratingKode] = useState(false);
  const [perusahaanForm, setPerusahaanForm] = useState({
    namaPerusahaan: '',
    alamat: '',
    telepon: '',
    emailOwner: '',
    logo: '',
  });
  const [perusahaanDetail, setPerusahaanDetail] = useState<any>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null); // gambar mentah utk modal crop

  // ── Cabang state ─────────────────────────────────────────────────────
  const [cabangLoading, setCabangLoading] = useState(false);
  const [cabangSaving, setCabangSaving] = useState(false);
  const [isEditingCabang, setIsEditingCabang] = useState(false);
  const [cabangDetail, setCabangDetail] = useState<any>(null);
  const [cabangForm, setCabangForm] = useState<{
    namaCabang: string;
    alamat: string;
    telepon: string;
    latitude: number | null;
    longitude: number | null;
    radiusMeter: number | null;
  }>({ namaCabang: '', alamat: '', telepon: '', latitude: null, longitude: null, radiusMeter: 100 });
  const [showCabangQrModal, setShowCabangQrModal] = useState(false);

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
          logo: d.logo || '',
        });
      }
    } catch {
      // silent — mungkin belum ada
    } finally {
      setPerusahaanLoading(false);
    }
  };

  useEffect(() => {
    if (user?.cabangId) {
      loadCabang(user.cabangId);
    }
  }, [user?.cabangId]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCabang = async (id: number) => {
    setCabangLoading(true);
    try {
      const res = await cabangApi.getById(id);
      if (res.status && res.data) {
        const d = res.data as any;
        setCabangDetail(d);
        setCabangForm({
          namaCabang: d.nama_cabang || '',
          alamat: d.alamat || '',
          telepon: d.telepon || '',
          latitude: d.latitude != null ? Number(d.latitude) : null,
          longitude: d.longitude != null ? Number(d.longitude) : null,
          radiusMeter: d.radius_meter != null ? Number(d.radius_meter) : 100,
        });
      }
    } catch {
      // silent
    } finally {
      setCabangLoading(false);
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
    if (!passwordForm.currentPassword) {
      showError('Password lama wajib diisi');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showError('Konfirmasi password tidak cocok');
      return;
    }
    const pwError = validatePassword(passwordForm.newPassword);
    if (pwError) {
      showError(pwError);
      return;
    }
    setPasswordLoading(true);
    try {
      await userApi.updateSelf({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      showSuccess('Password berhasil diubah');
      setIsChangingPassword(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      showError(err.message || 'Gagal mengubah password');
    } finally {
      setPasswordLoading(false);
    }
  };

  // ── Handler perusahaan ───────────────────────────────────────────────
  const handleSavePerusahaan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditPerusahaan) {
      showError('Hanya Owner yang dapat mengubah data perusahaan');
      return;
    }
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
        logo: perusahaanForm.logo,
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

  // ── Handler logo perusahaan ──────────────────────────────────────────
  // Pilih file → buka modal crop. Hasil crop (PNG base64) disimpan ke form,
  // backend yang mengonversi ke WebP & menyimpan sebagai file.
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // izinkan pilih file yang sama lagi
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('File harus berupa gambar (PNG / JPG)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showError('Ukuran file terlalu besar (maks 5 MB). Logo akan dikompres otomatis ≤25 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCropSrc(reader.result as string);
    reader.onerror = () => showError('Gagal membaca file');
    reader.readAsDataURL(file);
  };

  const handleGenerateKodeLangganan = async () => {
    if (!user?.perusahaanId || !canEditPerusahaan) return;
    setGeneratingKode(true);
    try {
      await perusahaanApi.generateKodeLangganan(user.perusahaanId);
      showSuccess('Kode perusahaan berhasil dibuat');
      loadPerusahaan(user.perusahaanId);
    } catch (err: any) {
      showError(err.message || 'Gagal membuat kode perusahaan');
    } finally {
      setGeneratingKode(false);
    }
  };

  // ── Handler cabang ───────────────────────────────────────────────────
  const handleSaveCabang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCabang) {
      showError('Hanya Admin atau Owner yang dapat mengubah data cabang');
      return;
    }
    if (!user?.cabangId) return;
    if (!cabangForm.namaCabang.trim()) {
      showError('Nama cabang wajib diisi');
      return;
    }
    setCabangSaving(true);
    try {
      await cabangApi.update(user.cabangId, {
        nama_cabang: cabangForm.namaCabang,
        alamat: cabangForm.alamat,
        telepon: cabangForm.telepon,
        latitude: cabangForm.latitude,
        longitude: cabangForm.longitude,
        radius_meter: cabangForm.radiusMeter,
      });
      showSuccess('Data cabang berhasil diperbarui');
      setIsEditingCabang(false);
      loadCabang(user.cabangId);
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan data cabang');
    } finally {
      setCabangSaving(false);
    }
  };

  // ── Helpers ──────────────────────────────────────────────────────────
  const statusColor = (status?: string) => {
    switch (status) {
      case 'ACTIVE':         return 'bg-green-100 text-green-700 border-green-200';
      case 'TRIAL':          return 'bg-cyan-100 text-cyan-700 border-cyan-200';
      case 'GRACE_PERIOD':   return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'EXPIRED_LIMITED':return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'SUSPENDED':      return 'bg-red-100 text-red-700 border-red-200';
      case 'TERMINATED':     return 'bg-gray-200 text-gray-500 border-gray-300';
      default:               return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  const statusLabel = (status?: string) => {
    switch (status) {
      case 'ACTIVE':          return 'Aktif';
      case 'TRIAL':           return 'Masa Coba';
      case 'GRACE_PERIOD':    return 'Masa Toleransi';
      case 'EXPIRED_LIMITED': return 'Terbatas';
      case 'SUSPENDED':       return 'Ditangguhkan';
      case 'TERMINATED':      return 'Dihentikan';
      default:                return status || '-';
    }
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
                  {statusLabel(user.statusPlatform)}
                </span>
              )}
            </div>
          </div>

          {/* ── Tabs ────────────────────────────────────────────────── */}
          <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
            {(['akun', 'perusahaan', 'cabang'] as Tab[]).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab === 'akun' ? 'Akun Saya' : tab === 'perusahaan' ? 'Perusahaan' : 'Cabang'}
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
                      { label: 'Password Lama', key: 'currentPassword', show: showCurrentPw, setShow: setShowCurrentPw, hint: false },
                      { label: 'Password Baru', key: 'newPassword', show: showNewPw, setShow: setShowNewPw, hint: true },
                      { label: 'Konfirmasi Password Baru', key: 'confirmPassword', show: showConfirmPw, setShow: setShowConfirmPw, hint: false },
                    ].map(({ label, key, show, setShow, hint }) => (
                      <div key={key}>
                        <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">{label}</label>
                        <div className="relative">
                          <LockClosedIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type={show ? 'text' : 'password'}
                            required
                            value={passwordForm[key as keyof typeof passwordForm]}
                            onChange={e => setPasswordForm(p => ({ ...p, [key]: e.target.value }))}
                            className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                          />
                          <button type="button" onClick={() => setShow(!show)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            {show ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                          </button>
                        </div>
                        {hint && <p className="text-xs text-gray-400 mt-1">{PASSWORD_HINT}</p>}
                      </div>
                    ))}
                    <div className="flex justify-end gap-3 pt-2">
                      <button type="button"
                        onClick={() => { setIsChangingPassword(false); setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' }); }}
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

              {/* Google Authenticator (2FA) — semua role */}
              {(
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                    <div className="flex-1 min-w-0 pr-3">
                      <h2 className="font-semibold text-gray-900">Google Authenticator (2FA)</h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {totpEnabled
                          ? <><span className="text-green-600 font-semibold">Diaktifkan</span> — kode wajib dimasukkan setiap login.</>
                          : <><span className="text-orange-600 font-semibold">Dinonaktifkan</span> — login tanpa kode tambahan.</>}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={totpEnabled}
                      disabled={totpBusy}
                      onClick={handleToggleTotp}
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${totpEnabled ? 'bg-green-500' : 'bg-gray-300'}`}
                    >
                      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${totpEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {/* Alur aktivasi: tampilkan QR + input kode */}
                  {totpSetup && !totpEnabled && (
                    <form onSubmit={handleActivateTotp} className="p-6 space-y-4">
                      <p className="text-sm text-gray-600">
                        Scan QR berikut dengan aplikasi Google Authenticator, lalu masukkan kode 6 digit untuk mengaktifkan.
                      </p>
                      <div className="flex justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={totpSetup.qrDataUri} alt="QR Google Authenticator" className="h-44 w-44 rounded-lg border border-gray-200" />
                      </div>
                      <p className="text-center text-xs text-gray-500">
                        Atau masukkan kode manual: <span className="font-mono font-medium text-gray-700 break-all">{totpSetup.secret}</span>
                      </p>
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        value={totpCode}
                        onChange={e => { setTotpCode(e.target.value.replace(/\D/g, '')); setTotpError(null); }}
                        placeholder="000000"
                        className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-center text-xl font-semibold tracking-[0.4em] focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      />
                      {totpError && <p className="text-center text-sm text-red-600">{totpError}</p>}
                      <div className="flex justify-end gap-3">
                        <button type="button" onClick={resetTotpFlow} disabled={totpBusy}
                          className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                          Batal
                        </button>
                        <button type="submit" disabled={totpBusy || totpCode.length < 6}
                          className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2">
                          {totpBusy && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                          Aktifkan
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Alur nonaktifkan: minta kode konfirmasi */}
                  {totpDisabling && totpEnabled && (
                    <form onSubmit={handleDisableTotp} className="p-6 space-y-4">
                      <p className="text-sm text-gray-600">Masukkan kode 6 digit dari Google Authenticator untuk menonaktifkan 2FA.</p>
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        value={totpCode}
                        onChange={e => { setTotpCode(e.target.value.replace(/\D/g, '')); setTotpError(null); }}
                        placeholder="000000"
                        className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-center text-xl font-semibold tracking-[0.4em] focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      />
                      {totpError && <p className="text-center text-sm text-red-600">{totpError}</p>}
                      <div className="flex justify-end gap-3">
                        <button type="button" onClick={resetTotpFlow} disabled={totpBusy}
                          className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">
                          Batal
                        </button>
                        <button type="submit" disabled={totpBusy || totpCode.length < 6}
                          className="px-5 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2">
                          {totpBusy && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                          Nonaktifkan
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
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
                    {statusLabel(perusahaanDetail.statusPlatform)}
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

              {user?.perusahaanId && !perusahaanLoading && (
                <div className="px-6 pt-4">
                  {(() => {
                    const kodeLangganan = perusahaanDetail?.kode_langganan ?? perusahaanDetail?.kodeLangganan;
                    return kodeLangganan ? (
                    <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/50">
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                        Kode Perusahaan
                      </p>
                      <span className="inline-block font-mono font-bold text-lg text-indigo-700 bg-white px-4 py-2 rounded-lg border border-indigo-200 tracking-wider">
                        {kodeLangganan}
                      </span>
                      <p className="text-xs text-gray-500 mt-2">
                        Pelanggan memakai kode ini saat registrasi di aplikasi Garasin.
                      </p>
                    </div>
                  ) : canEditPerusahaan ? (
                    <div className="p-4 rounded-xl border-2 border-dashed border-amber-200 bg-amber-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-amber-900">Kode Perusahaan belum dibuat</p>
                        <p className="text-xs text-amber-700 mt-0.5">
                          Generate kode agar pelanggan dapat registrasi di aplikasi Garasin.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleGenerateKodeLangganan}
                        disabled={generatingKode}
                        className="shrink-0 px-4 py-2 text-sm font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {generatingKode && (
                          <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        )}
                        Generate Kode Perusahaan
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 text-xs text-gray-500">
                      Kode perusahaan belum dibuat. Hubungi Owner untuk generate kode.
                    </div>
                  );
                  })()}
                </div>
              )}

              {perusahaanLoading ? (
                <div className="flex items-center justify-center py-12">
                  <span className="w-6 h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                </div>
              ) : (
                <form onSubmit={handleSavePerusahaan} className="p-6 space-y-5">
                  {!canEditPerusahaan && (
                    <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2 text-xs text-gray-500">
                      <LockClosedIcon className="w-4 h-4 shrink-0" />
                      Hanya Owner yang dapat mengubah data perusahaan. Anda hanya dapat melihat.
                    </div>
                  )}
                  {/* Logo Perusahaan */}
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                      Logo Perusahaan
                    </label>
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden shrink-0">
                        {perusahaanForm.logo ? (
                          <img src={perusahaanForm.logo} alt="Logo" className="w-full h-full object-contain" />
                        ) : (
                          <BuildingStorefrontIcon className="w-8 h-8 text-gray-300" />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {canEditPerusahaan && (
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer px-3 py-1.5 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50">
                              {perusahaanForm.logo ? 'Ganti Logo' : 'Unggah Logo'}
                              <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                            </label>
                            {perusahaanForm.logo && (
                              <button
                                type="button"
                                onClick={() => setPerusahaanForm(p => ({ ...p, logo: '' }))}
                                className="px-3 py-1.5 text-sm font-medium text-red-500 border border-red-200 rounded-lg hover:bg-red-50"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-gray-400">PNG / JPG (maks 5 MB), dikompres otomatis ≤25 KB. Tampil di kop struk cetakan.</p>
                      </div>
                    </div>
                  </div>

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
                          disabled={!canEditPerusahaan}
                          value={perusahaanForm.namaPerusahaan}
                          onChange={e => setPerusahaanForm(p => ({ ...p, namaPerusahaan: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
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
                          disabled={!canEditPerusahaan}
                          value={perusahaanForm.telepon}
                          onChange={e => setPerusahaanForm(p => ({ ...p, telepon: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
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
                          disabled={!canEditPerusahaan}
                          value={perusahaanForm.emailOwner}
                          onChange={e => setPerusahaanForm(p => ({ ...p, emailOwner: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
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
                          disabled={!canEditPerusahaan}
                          value={perusahaanForm.alamat}
                          onChange={e => setPerusahaanForm(p => ({ ...p, alamat: e.target.value }))}
                          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
                          placeholder="Alamat lengkap perusahaan"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Info / peringatan status langganan platform */}
                  {(() => {
                    const s = perusahaanDetail?.statusPlatform;
                    const fmt = (d: string | null | undefined) =>
                      d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
                    // Tenant yang belum lunas tetap bisa membayar sendiri untuk memulihkan akses.
                    const bayarCta = (
                      <Link
                        href="/tagihan-platform"
                        className="inline-block mt-3 px-4 py-2 text-xs font-medium bg-white border border-current rounded-lg hover:bg-black/5 transition-colors"
                      >
                        Bayar Sekarang
                      </Link>
                    );
                    if (s === 'ACTIVE') return (
                      <div className="p-4 bg-green-50 border border-green-100 rounded-xl text-sm text-green-700">
                        <p className="font-medium mb-0.5">Langganan Aktif</p>
                        <p className="text-xs text-green-600">Platform Anda sedang aktif. Tagihan diproses tiap awal bulan.</p>
                      </div>
                    );
                    if (s === 'TRIAL') return (
                      <div className="p-4 bg-cyan-50 border border-cyan-100 rounded-xl text-sm text-cyan-700">
                        <p className="font-medium mb-0.5">Masa Coba (Trial)</p>
                        <p className="text-xs text-cyan-600">
                          Masa coba Anda berakhir pada{' '}
                          <span className="font-semibold">{fmt(perusahaanDetail?.trialEndedAt ?? perusahaanDetail?.trial_ended_at)}</span>.
                          Lakukan pembayaran untuk melanjutkan akses penuh.
                        </p>
                      </div>
                    );
                    if (s === 'GRACE_PERIOD') return (
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
                        <p className="font-medium mb-0.5">⚠ Masa Toleransi Berlaku</p>
                        <p className="text-xs text-amber-600">
                          Tagihan belum dilunasi. Masa toleransi berakhir{' '}
                          <span className="font-semibold">{fmt(perusahaanDetail?.platformGraceUntil ?? perusahaanDetail?.platform_grace_until)}</span>.
                          Segera lunasi tagihan untuk menghindari pembatasan akses.
                        </p>
                        {bayarCta}
                      </div>
                    );
                    if (s === 'EXPIRED_LIMITED') return (
                      <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl text-sm text-orange-700">
                        <p className="font-medium mb-0.5">⚠ Akses Terbatas</p>
                        <p className="text-xs text-orange-600">
                          Langganan kedaluwarsa. Fitur dibatasi hingga{' '}
                          <span className="font-semibold">{fmt(perusahaanDetail?.platformLimitedUntil ?? perusahaanDetail?.platform_limited_until)}</span>.
                          Lunasi tagihan sekarang untuk memulihkan akses penuh.
                        </p>
                        {bayarCta}
                      </div>
                    );
                    if (s === 'SUSPENDED') return (
                      <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                        <p className="font-medium mb-0.5">✕ Akun Ditangguhkan</p>
                        <p className="text-xs text-red-600">
                          Platform Anda ditangguhkan karena tagihan belum dilunasi. Penangguhan berlaku hingga{' '}
                          <span className="font-semibold">{fmt(perusahaanDetail?.platformSuspendedUntil ?? perusahaanDetail?.platform_suspended_until)}</span>.
                          Hubungi admin atau lunasi tagihan untuk reaktivasi.
                        </p>
                        {bayarCta}
                      </div>
                    );
                    if (s === 'TERMINATED') return (
                      <div className="p-4 bg-gray-100 border border-gray-300 rounded-xl text-sm text-gray-600">
                        <p className="font-medium mb-0.5">✕ Akun Dihentikan</p>
                        <p className="text-xs text-gray-500">
                          Akun perusahaan ini telah dihentikan secara permanen. Hubungi admin untuk informasi lebih lanjut.
                        </p>
                      </div>
                    );
                    return null;
                  })()}

                  {canEditPerusahaan && (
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
                  )}
                </form>
              )}
            </div>
          )}

          {/* ══════════════ TAB CABANG ══════════════ */}
          {activeTab === 'cabang' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              {!user?.cabangId ? (
                /* Belum tergabung di cabang */
                <div className="px-6 py-10 flex flex-col items-center text-center">
                  <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                    <BuildingStorefrontIcon className="w-7 h-7 text-gray-400" />
                  </div>
                  <h2 className="font-semibold text-gray-900">Belum tergabung di cabang</h2>
                  <p className="text-sm text-gray-500 mt-1 max-w-sm">
                    Akun Anda belum terhubung ke cabang mana pun. Kelola cabang melalui halaman cabang.
                  </p>
                  <a
                    href="/cabang"
                    className="mt-5 px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Kelola Cabang
                  </a>
                </div>
              ) : (
                <>
                  {/* Header */}
                  <div className="flex items-center justify-between px-6 py-4 border-b border-gray-50">
                    <div>
                      <h2 className="font-semibold text-gray-900">Data Cabang</h2>
                      <p className="text-xs text-gray-500 mt-0.5">Informasi cabang tempat Anda bertugas</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {cabangDetail?.status != null && (
                        <span className={`text-xs px-3 py-1 rounded-full border font-medium ${
                          cabangDetail.status === '1'
                            ? 'bg-green-100 text-green-700 border-green-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}>
                          {cabangDetail.status === '1' ? 'Aktif' : cabangDetail.status === '0' ? 'Non-aktif' : '-'}
                        </span>
                      )}
                      {canEditCabang && !isEditingCabang && (
                        <button
                          onClick={() => setIsEditingCabang(true)}
                          className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
                        >
                          <PencilIcon className="w-4 h-4" />
                          Edit
                        </button>
                      )}
                    </div>
                  </div>

                  {!cabangLoading && cabangDetail?.kode_cabang && (
                    <div className="px-6 pt-4">
                      <button
                        type="button"
                        onClick={() => setShowCabangQrModal(true)}
                        className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 hover:border-indigo-300 hover:shadow-sm transition-all text-left group"
                      >
                        <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-200 transition-colors">
                          <svg className="w-6 h-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5zM13.5 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5z" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 text-sm">QR Code Check-in Cabang</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Kode: <span className="font-mono font-medium text-indigo-700">{cabangDetail.kode_cabang}</span>
                            {' · '}Klik untuk lihat & cetak
                          </p>
                        </div>
                        <svg className="w-5 h-5 text-indigo-400 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  )}

                  {cabangLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <span className="w-6 h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                    </div>
                  ) : (
                    <form onSubmit={handleSaveCabang} className="p-6 space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Kode Cabang (readonly) */}
                        <div>
                          <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                            Kode Cabang
                          </label>
                          <p className="text-sm text-gray-900 font-medium">{cabangDetail?.kode_cabang || '—'}</p>
                        </div>

                        {/* Perusahaan (readonly) */}
                        <div>
                          <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                            Perusahaan
                          </label>
                          <p className="text-sm text-gray-900 font-medium">{cabangDetail?.nama_perusahaan || '—'}</p>
                        </div>

                        {/* Nama Cabang */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                            Nama Cabang <span className="text-red-400">*</span>
                          </label>
                          {isEditingCabang ? (
                            <div className="relative">
                              <BuildingStorefrontIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                              <input
                                type="text"
                                required
                                value={cabangForm.namaCabang}
                                onChange={e => setCabangForm(p => ({ ...p, namaCabang: e.target.value }))}
                                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="Cabang Pusat"
                              />
                            </div>
                          ) : (
                            <p className="text-sm text-gray-900 font-medium">{cabangDetail?.nama_cabang || '—'}</p>
                          )}
                        </div>

                        {/* No. Telepon */}
                        <div>
                          <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                            No. Telepon
                          </label>
                          {isEditingCabang ? (
                            <div className="relative">
                              <PhoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                              <input
                                type="tel"
                                value={cabangForm.telepon}
                                onChange={e => setCabangForm(p => ({ ...p, telepon: e.target.value }))}
                                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                placeholder="021xxxxxxxx"
                              />
                            </div>
                          ) : (
                            <p className="text-sm text-gray-900 font-medium">{cabangDetail?.telepon || '—'}</p>
                          )}
                        </div>

                        {/* Alamat */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                            Alamat
                          </label>
                          {isEditingCabang ? (
                            <div className="relative">
                              <MapPinIcon className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                              <textarea
                                rows={3}
                                value={cabangForm.alamat}
                                onChange={e => setCabangForm(p => ({ ...p, alamat: e.target.value }))}
                                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                                placeholder="Alamat lengkap cabang"
                              />
                            </div>
                          ) : (
                            <p className="text-sm text-gray-900 font-medium">{cabangDetail?.alamat || '—'}</p>
                          )}
                        </div>

                        {/* Lokasi (Peta OpenStreetMap) */}
                        <div className="md:col-span-2">
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide">
                              Lokasi di Peta
                            </label>
                            {isEditingCabang && (cabangForm.latitude != null || cabangForm.longitude != null) && (
                              <button
                                type="button"
                                onClick={() => setCabangForm(p => ({ ...p, latitude: null, longitude: null }))}
                                className="text-xs text-red-500 hover:text-red-600 font-medium"
                              >
                                Hapus titik
                              </button>
                            )}
                          </div>
                          <CabangMapPicker
                            lat={cabangForm.latitude}
                            lng={cabangForm.longitude}
                            radius={cabangForm.radiusMeter ?? 0}
                            editable={isEditingCabang}
                            onChange={(la, ln) => setCabangForm(p => ({ ...p, latitude: la, longitude: ln }))}
                          />
                        </div>

                        {/* Radius Check-in */}
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium text-gray-500 mb-1.5 uppercase tracking-wide">
                            Radius Check-in (meter)
                          </label>
                          {isEditingCabang ? (
                            <>
                              <div className="relative">
                                <MapPinIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <input
                                  type="number"
                                  min={0}
                                  step={10}
                                  value={cabangForm.radiusMeter ?? ''}
                                  onChange={e => setCabangForm(p => ({
                                    ...p,
                                    radiusMeter: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                                  }))}
                                  className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                                  placeholder="100"
                                />
                              </div>
                              <p className="text-xs text-gray-400 mt-1">
                                Pelanggan hanya bisa check-in dalam jarak ini dari titik lokasi. Kosong / 0 = tanpa batas lokasi.
                              </p>
                            </>
                          ) : (
                            <p className="text-sm text-gray-900 font-medium">
                              {cabangDetail?.radius_meter != null && Number(cabangDetail.radius_meter) > 0
                                ? `${cabangDetail.radius_meter} m`
                                : 'Tanpa batas lokasi'}
                            </p>
                          )}
                        </div>
                      </div>

                      {isEditingCabang && (
                        <div className="flex justify-end gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingCabang(false);
                              setCabangForm({
                                namaCabang: cabangDetail?.nama_cabang || '',
                                alamat: cabangDetail?.alamat || '',
                                telepon: cabangDetail?.telepon || '',
                                latitude: cabangDetail?.latitude != null ? Number(cabangDetail.latitude) : null,
                                longitude: cabangDetail?.longitude != null ? Number(cabangDetail.longitude) : null,
                                radiusMeter: cabangDetail?.radius_meter != null ? Number(cabangDetail.radius_meter) : 100,
                              });
                            }}
                            className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
                            disabled={cabangSaving}
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={cabangSaving}
                            className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                          >
                            {cabangSaving && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
                            Simpan Perubahan
                          </button>
                        </div>
                      )}
                    </form>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {cropSrc && (
          <LogoCropModal
            imageSrc={cropSrc}
            onCancel={() => setCropSrc(null)}
            onCropped={(png) => {
              setPerusahaanForm(p => ({ ...p, logo: png }));
              setCropSrc(null);
            }}
          />
        )}

        <CabangQrModal
          open={showCabangQrModal}
          onClose={() => setShowCabangQrModal(false)}
          data={{
            kodeCabang: cabangDetail?.kode_cabang ?? '',
            namaCabang: cabangDetail?.nama_cabang ?? '',
            namaPerusahaan: cabangDetail?.nama_perusahaan ?? perusahaanDetail?.nama_perusahaan ?? perusahaanDetail?.namaPerusahaan,
            alamat: cabangDetail?.alamat,
            telepon: cabangDetail?.telepon,
            logoUrl: perusahaanDetail?.logo ?? perusahaanForm.logo,
          }}
        />
      </Layout>
    </ProtectedRoute>
  );
}
