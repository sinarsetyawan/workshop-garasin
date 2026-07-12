'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { onboardingApi, userApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';

// ─── Types ─────────────────────────────────────────────────────────────────────

type ProfilForm = { namaPerusahaan: string; telepon: string; alamat: string };
type CabangForm = { namaCabang: string; alamat: string; telepon: string };
type MemberItem = { nama: string; email: string; roleLabel: string; spesialisasi?: string };
type LayananItem = { namaLayanan: string; hargaLayanan: number; durasi: number };

// ─── Icons ───────────────────────────────────────────────────────────────────

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function BuildingIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  );
}

function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex-1 py-3 border border-gray-300 text-gray-600 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
    >
      ← Kembali
    </button>
  );
}

// ─── Step definitions ─────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: 'Verifikasi Email' },
  { id: 2, label: 'Profil Bengkel' },
  { id: 3, label: 'Setup Cabang' },
  { id: 4, label: 'Tim & Mekanik' },
  { id: 5, label: 'Layanan' },
  { id: 6, label: 'Selesai' },
];

// ─── Progress Bar ─────────────────────────────────────────────────────────────

function ProgressBar({ current }: { current: number }) {
  return (
    <div className="w-full mb-8">
      <div className="flex justify-between mb-2">
        {STEPS.map((step) => (
          <div key={step.id} className="flex flex-col items-center flex-1">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all
                ${current > step.id
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : current === step.id
                  ? 'bg-white border-blue-600 text-blue-600'
                  : 'bg-white border-gray-300 text-gray-400'}`}
            >
              {current > step.id ? <CheckIcon className="w-4 h-4" /> : step.id}
            </div>
            <span className={`text-xs mt-1 hidden sm:block text-center leading-tight
              ${current === step.id ? 'text-blue-600 font-semibold' : 'text-gray-400'}`}>
              {step.label}
            </span>
          </div>
        ))}
      </div>
      <div className="relative mt-2">
        <div className="h-1 bg-gray-200 rounded-full" />
        <div
          className="absolute top-0 left-0 h-1 bg-blue-600 rounded-full transition-all duration-500"
          style={{ width: `${((current - 1) / (STEPS.length - 1)) * 100}%` }}
        />
      </div>
    </div>
  );
}

// ─── Step 1 — Email Verification ─────────────────────────────────────────────

function Step1Email({
  userEmail, emailVerified, onResend, onNext,
}: {
  userEmail?: string;
  emailVerified: boolean;
  onResend: () => Promise<void>;
  onNext: () => void;
}) {
  const [resending, setResending] = useState(false);

  const handleResend = async () => {
    setResending(true);
    try {
      await onResend();
    } finally {
      setResending(false);
    }
  };

  if (emailVerified) {
    return (
      <div className="text-center space-y-6">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
          <CheckIcon className="w-10 h-10 text-green-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Email Terverifikasi</h2>
          <p className="text-gray-500 mt-2">
            Email <strong>{userEmail}</strong> sudah terverifikasi.
          </p>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-700">
          Akun Anda siap. Lanjutkan untuk melengkapi setup bengkel.
        </div>
        <button
          onClick={onNext}
          className="w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
        >
          Lanjutkan Setup Bengkel →
        </button>
      </div>
    );
  }

  return (
    <div className="text-center space-y-6">
      <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
        <svg className="w-10 h-10 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
        </svg>
      </div>
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Aktivasi Email</h2>
        <p className="text-gray-500 mt-2">
          Aktifkan email <strong>{userEmail}</strong> Anda.
        </p>
        <p className="text-sm text-gray-400 mt-1">
          Klik tombol di bawah untuk mengirim link aktivasi. Verifikasi email diperlukan untuk mengaktifkan transaksi.
        </p>
      </div>
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-700">
        Tekan tombol di bawah untuk mengirim link aktivasi ke email Anda. Anda juga bisa lanjutkan setup bengkel sekarang.
      </div>
      <button
        onClick={handleResend}
        disabled={resending}
        className="w-full py-3 border border-blue-300 text-blue-700 rounded-lg font-medium hover:bg-blue-50 disabled:opacity-50 transition-colors"
      >
        {resending ? 'Mengirim...' : 'Kirim Link Aktivasi'}
      </button>
      <button
        onClick={onNext}
        className="w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
      >
        Lanjutkan Setup Bengkel →
      </button>
    </div>
  );
}

// ─── Step 2 — Profil Perusahaan ───────────────────────────────────────────────

function Step2Profil({
  value, onChange, onNext, onBack,
}: {
  value: ProfilForm;
  onChange: (v: ProfilForm) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onboardingApi.saveProfil(value);
      showSuccess('Profil bengkel berhasil disimpan');
      onNext();
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan profil');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Profil Bengkel</h2>
        <p className="text-gray-500 mt-1">Lengkapi identitas bengkel Anda</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nama Bengkel *</label>
          <input
            type="text"
            required
            value={value.namaPerusahaan}
            onChange={e => onChange({ ...value, namaPerusahaan: e.target.value })}
            placeholder="Bengkel Auto Maju"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nomor WhatsApp / Telepon *</label>
          <input
            type="tel"
            required
            value={value.telepon}
            onChange={e => onChange({ ...value, telepon: e.target.value })}
            placeholder="08xxxxxxxxxx"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Alamat Bengkel *</label>
          <textarea
            required
            rows={3}
            value={value.alamat}
            onChange={e => onChange({ ...value, alamat: e.target.value })}
            placeholder="Jl. Raya No. 1, Kota..."
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>
        <div className="flex gap-3">
          <BackButton onClick={onBack} disabled={loading} />
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Menyimpan...' : 'Simpan & Lanjutkan →'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Step 3 — Setup Cabang ────────────────────────────────────────────────────

function Step3Cabang({
  value, onChange, onNext, onBack,
}: {
  value: CabangForm;
  onChange: (v: CabangForm) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onboardingApi.saveCabang(value);
      showSuccess('Data cabang berhasil disimpan');
      onNext();
    } catch (err: any) {
      showError(err.message || 'Gagal menyimpan cabang');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Setup Cabang</h2>
        <p className="text-gray-500 mt-1">Buat cabang utama bengkel Anda. Kode cabang dibuat otomatis.</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nama Cabang *</label>
          <input
            type="text"
            required
            value={value.namaCabang}
            onChange={e => onChange({ ...value, namaCabang: e.target.value })}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Telepon Cabang</label>
          <input
            type="tel"
            value={value.telepon}
            onChange={e => onChange({ ...value, telepon: e.target.value })}
            placeholder="08xxxxxxxxxx"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Alamat Cabang</label>
          <textarea
            rows={2}
            value={value.alamat}
            onChange={e => onChange({ ...value, alamat: e.target.value })}
            placeholder="Alamat cabang (opsional, bisa sama dengan bengkel)"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
        </div>
        <div className="flex gap-3">
          <BackButton onClick={onBack} disabled={loading} />
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Menyimpan...' : 'Simpan & Lanjutkan →'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Step 4 — Tambah User & Mekanik ──────────────────────────────────────────

const ROLE_OPTIONS: { value: string; label: string; roleId: number | null }[] = [
  { value: 'mekanik', label: 'Mekanik', roleId: null },
  { value: 'admin', label: 'Admin', roleId: 2 },
  { value: 'kasir', label: 'Kasir', roleId: 3 },
  { value: 'gudang', label: 'Gudang', roleId: 4 },
];

type MemberForm = { nama: string; email: string; password: string; noTelepon: string; role: string; spesialisasi: string };

function Step4Team({
  teamList, setTeamList, onNext, onBack, onSkip,
}: {
  teamList: MemberItem[];
  setTeamList: React.Dispatch<React.SetStateAction<MemberItem[]>>;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const emptyForm: MemberForm = { nama: '', email: '', password: '', noTelepon: '', role: 'mekanik', spesialisasi: '' };
  const [form, setForm] = useState<MemberForm>(emptyForm);
  const [loading, setLoading] = useState(false);

  // Pengecekan email terdaftar (mode tambah keanggotaan)
  const [emailCheck, setEmailCheck] = useState<{
    exists: boolean;
    nama: string | null;
    alreadyMember: boolean;
  } | null>(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const isMembershipMode = !!emailCheck?.exists;

  const isMekanik = form.role === 'mekanik';

  // Cek email terdaftar saat menambah anggota (debounced) — bila sudah ada,
  // user ditautkan sebagai keanggotaan (UserPerusahaan) tanpa perlu password.
  useEffect(() => {
    const email = form.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailCheck(null);
      setIsCheckingEmail(false);
      return;
    }
    setIsCheckingEmail(true);
    const t = setTimeout(async () => {
      try {
        const res = await userApi.cabang.lookup(email);
        const data = (res as any)?.data;
        setEmailCheck({
          exists: !!data?.exists,
          nama: data?.nama ?? null,
          alreadyMember: !!data?.alreadyMember,
        });
        if (data?.exists && data?.nama) {
          setForm(prev => (prev.nama ? prev : { ...prev, nama: data.nama }));
        }
      } catch {
        setEmailCheck(null);
      } finally {
        setIsCheckingEmail(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [form.email]);

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama || !form.email) return;
    if (!isMembershipMode && !form.password) return;
    if (emailCheck?.alreadyMember) {
      showError('Email ini sudah menjadi anggota bengkel ini');
      return;
    }
    const option = ROLE_OPTIONS.find(r => r.value === form.role);
    if (!option) return;
    // Mode keanggotaan: identitas sudah ada, password di-ignore backend.
    // Kirim placeholder acak ≥6 char agar lolos validasi DTO.
    const password = isMembershipMode ? crypto.randomUUID().slice(0, 12) : form.password;
    setLoading(true);
    try {
      if (isMekanik) {
        await onboardingApi.addMekanik({
          nama: form.nama,
          email: form.email,
          password,
          noHp: form.noTelepon,
          spesialisasi: form.spesialisasi,
        });
      } else {
        await onboardingApi.addUser({
          nama: form.nama,
          email: form.email,
          password,
          noTelepon: form.noTelepon,
          roleId: option.roleId as number,
        });
      }
      setTeamList(l => [...l, {
        nama: form.nama,
        email: form.email,
        roleLabel: option.label,
        spesialisasi: isMekanik ? form.spesialisasi : undefined,
      }]);
      const wasMembership = isMembershipMode;
      setForm(emptyForm);
      setEmailCheck(null);
      showSuccess(wasMembership
        ? `${option.label} "${form.nama}" ditambahkan sebagai anggota`
        : `${option.label} "${form.nama}" berhasil ditambahkan`);
    } catch (err: any) {
      showError(err.message || 'Gagal menambahkan anggota');
    } finally {
      setLoading(false);
    }
  };

  const removeMember = (index: number) => {
    const removed = teamList[index];
    setTeamList(l => l.filter((_, i) => i !== index));
    if (removed) showSuccess(`${removed.roleLabel} "${removed.nama}" dihapus`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Tambah Tim & Mekanik</h2>
        <p className="text-gray-500 mt-1">Opsional — bisa dilakukan nanti dari menu User & Mekanik</p>
      </div>

      <form onSubmit={addMember} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Nama *</label>
            <input
              type="text"
              required
              readOnly={isMembershipMode}
              value={form.nama}
              onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
              placeholder="Nama lengkap"
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isMembershipMode ? 'bg-gray-50 text-gray-500' : ''}`}
            />
            {isMembershipMode && (
              <p className="text-[11px] text-gray-400 mt-1">Nama mengikuti data user terdaftar.</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Role *</label>
            <select
              value={form.role}
              onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {ROLE_OPTIONS.map(r => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="email@bengkel.com"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {isCheckingEmail && (
              <p className="text-[11px] text-gray-400 mt-1">Mengecek email…</p>
            )}
            {!isCheckingEmail && emailCheck?.exists && emailCheck.alreadyMember && (
              <p className="text-[11px] text-yellow-700 bg-yellow-50 border border-yellow-200 rounded px-2 py-1 mt-1">
                Email ini sudah menjadi anggota bengkel ini.
              </p>
            )}
            {!isCheckingEmail && emailCheck?.exists && !emailCheck.alreadyMember && (
              <p className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200 rounded px-2 py-1 mt-1">
                Email terdaftar atas nama <strong>{emailCheck.nama}</strong>. Akan ditambahkan sebagai anggota — password tidak diperlukan.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">No HP</label>
            <input
              type="tel"
              value={form.noTelepon}
              onChange={e => setForm(f => ({ ...f, noTelepon: e.target.value }))}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          {isMekanik && (
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Spesialisasi</label>
              <input
                type="text"
                value={form.spesialisasi}
                onChange={e => setForm(f => ({ ...f, spesialisasi: e.target.value }))}
                placeholder="Mesin, AC, dll."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
          {!isMembershipMode && (
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Min. 6 karakter"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
        </div>
        <button
          type="submit"
          disabled={loading || emailCheck?.alreadyMember}
          className="w-full py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-sm font-medium hover:bg-blue-100 disabled:opacity-50 transition-colors"
        >
          {loading
            ? 'Menambahkan...'
            : isMembershipMode
            ? '+ Tambah sebagai Anggota'
            : '+ Tambah Anggota'}
        </button>
      </form>

      {teamList.length > 0 && (
        <div className="space-y-2">
          {teamList.map((m, i) => (
            <div key={i} className="flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded-lg text-sm">
              <CheckIcon className="w-4 h-4 text-green-600 flex-shrink-0" />
              <span className="font-medium">{m.nama}</span>
              <span className="text-gray-500">— {m.roleLabel}{m.spesialisasi ? ` · ${m.spesialisasi}` : ''}</span>
              <button
                type="button"
                onClick={() => removeMember(i)}
                aria-label={`Hapus ${m.roleLabel} ${m.nama}`}
                className="ml-auto p-1 text-gray-400 hover:text-red-600 rounded transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <BackButton onClick={onBack} />
        <button
          onClick={onSkip}
          className="flex-1 py-3 border border-gray-300 text-gray-600 rounded-lg font-medium hover:bg-gray-50 transition-colors"
        >
          Skip
        </button>
        <button
          onClick={onNext}
          className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
        >
          Lanjutkan →
        </button>
      </div>
    </div>
  );
}

// ─── Step 5 — Setup Layanan ───────────────────────────────────────────────────

const TEMPLATE_LAYANAN: LayananItem[] = [
  { namaLayanan: 'Ganti Oli', hargaLayanan: 75000, durasi: 30 },
  { namaLayanan: 'Tune Up', hargaLayanan: 250000, durasi: 90 },
  { namaLayanan: 'Servis Ringan', hargaLayanan: 150000, durasi: 60 },
  { namaLayanan: 'Ganti Ban', hargaLayanan: 50000, durasi: 30 },
];

function Step5Layanan({
  layananList, setLayananList, onNext, onBack, onSkip,
}: {
  layananList: LayananItem[];
  setLayananList: React.Dispatch<React.SetStateAction<LayananItem[]>>;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const [form, setForm] = useState<LayananItem>({ namaLayanan: '', hargaLayanan: 0, durasi: 30 });
  const [loading, setLoading] = useState(false);

  const addLayanan = async (data: LayananItem) => {
    if (!data.namaLayanan || data.hargaLayanan <= 0) {
      showError('Nama layanan dan harga harus diisi');
      return;
    }
    setLoading(true);
    try {
      await onboardingApi.addLayanan(data);
      setLayananList(l => [...l, data]);
      setForm({ namaLayanan: '', hargaLayanan: 0, durasi: 30 });
      showSuccess(`Layanan "${data.namaLayanan}" berhasil ditambahkan`);
    } catch (err: any) {
      showError(err.message || 'Gagal menambahkan layanan');
    } finally {
      setLoading(false);
    }
  };

  const addFromTemplate = (t: LayananItem) => {
    if (!layananList.find(l => l.namaLayanan === t.namaLayanan)) {
      addLayanan(t);
    }
  };

  const removeLayanan = (index: number) => {
    const removed = layananList[index];
    setLayananList(l => l.filter((_, i) => i !== index));
    if (removed) showSuccess(`Layanan "${removed.namaLayanan}" dihapus`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Setup Layanan</h2>
        <p className="text-gray-500 mt-1">Tambahkan layanan bengkel Anda. Opsional — bisa dilakukan nanti.</p>
      </div>

      {/* Template */}
      <div>
        <p className="text-sm font-medium text-gray-600 mb-2">Template Layanan Umum</p>
        <div className="grid grid-cols-2 gap-2">
          {TEMPLATE_LAYANAN.map(t => {
            const added = layananList.some(l => l.namaLayanan === t.namaLayanan);
            return (
              <button
                key={t.namaLayanan}
                onClick={() => addFromTemplate(t)}
                disabled={added || loading}
                className={`flex items-center gap-2 p-3 text-left rounded-lg border text-sm transition-colors ${
                  added
                    ? 'bg-green-50 border-green-200 text-green-700 cursor-default'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'
                }`}
              >
                {added && <CheckIcon className="w-4 h-4 text-green-600 flex-shrink-0" />}
                <div>
                  <div className="font-medium">{t.namaLayanan}</div>
                  <div className="text-xs text-gray-500">Rp {t.hargaLayanan.toLocaleString('id')} • {t.durasi} mnt</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Manual Form */}
      <div className="border-t pt-4">
        <p className="text-sm font-medium text-gray-600 mb-3">Tambah Manual</p>
        <div className="space-y-3">
          <input
            type="text"
            value={form.namaLayanan}
            onChange={e => setForm(f => ({ ...f, namaLayanan: e.target.value }))}
            placeholder="Nama layanan"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Harga (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.hargaLayanan || ''}
                onChange={e => setForm(f => ({ ...f, hargaLayanan: Number(e.target.value) }))}
                placeholder="150000"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Durasi (menit)</label>
              <input
                type="number"
                min={1}
                value={form.durasi}
                onChange={e => setForm(f => ({ ...f, durasi: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <button
            onClick={() => addLayanan(form)}
            disabled={loading}
            className="w-full py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-sm font-medium hover:bg-blue-100 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Menambahkan...' : '+ Tambah Layanan'}
          </button>
        </div>
      </div>

      {layananList.length > 0 && (
        <div className="space-y-2">
          {layananList.map((l, i) => (
            <div key={i} className="flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded-lg text-sm">
              <CheckIcon className="w-4 h-4 text-green-600 flex-shrink-0" />
              <span className="font-medium">{l.namaLayanan}</span>
              <span className="text-gray-500">— Rp {l.hargaLayanan.toLocaleString('id')}</span>
              <button
                type="button"
                onClick={() => removeLayanan(i)}
                aria-label={`Hapus layanan ${l.namaLayanan}`}
                className="ml-auto p-1 text-gray-400 hover:text-red-600 rounded transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <BackButton onClick={onBack} />
        <button
          onClick={onSkip}
          className="flex-1 py-3 border border-gray-300 text-gray-600 rounded-lg font-medium hover:bg-gray-50 transition-colors"
        >
          Skip
        </button>
        <button
          onClick={onNext}
          className="flex-1 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
        >
          Lanjutkan →
        </button>
      </div>
    </div>
  );
}

// ─── Step 6 — Selesai ─────────────────────────────────────────────────────────

function Step6Selesai({
  namaPerusahaan = 'Bengkel Anda', onComplete, onBack,
}: {
  namaPerusahaan?: string;
  onComplete: () => void;
  onBack: () => void;
}) {
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    setLoading(true);
    try {
      await onboardingApi.complete();
      showSuccess('Onboarding selesai! Selamat datang di dashboard.');
      onComplete();
    } catch (err: any) {
      showError(err.message || 'Gagal menyelesaikan onboarding');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="text-center space-y-6">
      <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto">
        <CheckIcon className="w-12 h-12 text-green-600" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Setup Selesai! 🎉</h2>
        <p className="text-gray-500 mt-2">
          <strong>{namaPerusahaan}</strong> sudah siap beroperasi.
        </p>
      </div>
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-left space-y-2 text-blue-800">
        <p className="font-semibold">Yang sudah disiapkan:</p>
        <ul className="space-y-1 list-none">
          {[
            'Akun Owner aktif',
            'Profil bengkel tersimpan',
            'Cabang utama terdaftar',
            'Masa trial 14 hari dimulai',
          ].map(item => (
            <li key={item} className="flex items-center gap-2">
              <CheckIcon className="w-4 h-4 text-blue-600 flex-shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex gap-3">
        <BackButton onClick={onBack} disabled={loading} />
        <button
          onClick={handleComplete}
          disabled={loading}
          className="flex-[2] py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 transition-colors text-lg"
        >
          {loading ? 'Memproses...' : 'Masuk ke Dashboard →'}
        </button>
      </div>
    </div>
  );
}

// ─── Main Onboarding Page ─────────────────────────────────────────────────────

export default function OnboardingPage() {
  const { user, isAuthenticated, isLoading, updateUser, isSuperAdmin, homePath } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);

  // Form state diangkat ke parent agar tetap tersimpan saat navigasi antar langkah
  const [profil, setProfil] = useState<ProfilForm>({ namaPerusahaan: '', telepon: '', alamat: '' });
  const [cabang, setCabang] = useState<CabangForm>({ namaCabang: 'Cabang Utama', alamat: '', telepon: '' });
  const [teamList, setTeamList] = useState<MemberItem[]>([]);
  const [layananList, setLayananList] = useState<LayananItem[]>([]);
  const [emailVerified, setEmailVerified] = useState(false);

  const prefilledRef = useRef(false);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    // SuperAdmin (pemilik aplikasi) tidak punya bengkel untuk di-onboarding.
    if (isSuperAdmin) {
      router.push(homePath);
      return;
    }
    if (user?.onboardingCompleted === true) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, isLoading, user, isSuperAdmin, homePath, router]);

  // Inisialisasi status verifikasi email dari data user (boolean/string "true")
  useEffect(() => {
    const v = user?.emailVerified;
    if (v === true || v === 'true') setEmailVerified(true);
  }, [user]);

  // Prefill data dari backend (sekali) agar form bisa dikoreksi jika sudah pernah diisi
  useEffect(() => {
    if (isLoading || !isAuthenticated || prefilledRef.current) return;
    prefilledRef.current = true;
    (async () => {
      try {
        const res = await onboardingApi.getStatus();
        const d: any = res?.data;
        if (!d) return;
        if (d.emailVerified === true) setEmailVerified(true);
        setProfil(p => ({
          namaPerusahaan: d.namaPerusahaan ?? user?.namaPerusahaan ?? p.namaPerusahaan,
          telepon: d.telepon ?? p.telepon,
          alamat: d.alamat ?? p.alamat,
        }));
        setCabang(c => ({
          namaCabang: d.namaCabang ?? c.namaCabang,
          alamat: d.alamatCabang ?? c.alamat,
          telepon: d.teleponCabang ?? c.telepon,
        }));
      } catch {
        // abaikan — form tetap memakai nilai default
      }
    })();
  }, [isLoading, isAuthenticated, user]);

  // Verifikasi terjadi di tab/halaman lain (link email). Saat tab kembali fokus,
  // segarkan status verifikasi agar Step 1 ikut berubah tanpa reload manual.
  useEffect(() => {
    if (!isAuthenticated) return;
    const refreshVerified = async () => {
      if (emailVerified) return;
      try {
        const res = await onboardingApi.getStatus();
        if ((res?.data as any)?.emailVerified === true) {
          setEmailVerified(true);
          updateUser({ emailVerified: true });
        }
      } catch {
        // abaikan
      }
    };
    const onFocus = () => refreshVerified();
    const onVisible = () => { if (document.visibilityState === 'visible') refreshVerified(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, emailVerified, updateUser]);

  const handleResendVerification = async () => {
    try {
      await onboardingApi.resendVerification();
      showSuccess('Link aktivasi telah dikirim ke email Anda. Cek inbox/spam Anda.');
    } catch (err: any) {
      showError(err.message || 'Gagal mengirim link aktivasi');
    }
  };

  const next = () => setStep(s => Math.min(s + 1, 6));
  const skip = () => setStep(s => Math.min(s + 1, 6));
  const back = () => setStep(s => Math.max(s - 1, 1));

  const handleComplete = () => {
    updateUser({ onboardingCompleted: true });
    router.push('/dashboard');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">Memuat...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 mb-2">
            <BuildingIcon className="w-7 h-7 text-blue-600" />
            <span className="text-xl font-bold text-blue-700">Mitra Bengkel</span>
          </div>
          <p className="text-sm text-gray-500">Setup Bengkel Baru — Langkah {step} dari {STEPS.length}</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8">
          <ProgressBar current={step} />

          {step === 1 && (
            <Step1Email
              userEmail={user?.email}
              emailVerified={emailVerified}
              onResend={handleResendVerification}
              onNext={next}
            />
          )}
          {step === 2 && <Step2Profil value={profil} onChange={setProfil} onNext={next} onBack={back} />}
          {step === 3 && <Step3Cabang value={cabang} onChange={setCabang} onNext={next} onBack={back} />}
          {step === 4 && (
            <Step4Team
              teamList={teamList}
              setTeamList={setTeamList}
              onNext={next}
              onBack={back}
              onSkip={skip}
            />
          )}
          {step === 5 && (
            <Step5Layanan
              layananList={layananList}
              setLayananList={setLayananList}
              onNext={next}
              onBack={back}
              onSkip={skip}
            />
          )}
          {step === 6 && <Step6Selesai namaPerusahaan={profil.namaPerusahaan || user?.namaPerusahaan} onComplete={handleComplete} onBack={back} />}
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 mt-4">
          Masa trial 14 hari • Tidak perlu kartu kredit
        </p>
      </div>
    </div>
  );
}
