'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { promoApi, layananApi, barangApi, cabangApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import {
  Promo,
  PromoTarget,
  PromoRule,
  PromoBenefit,
  PaginationInfo,
  PROMO_KIND_OPTIONS,
  TARGET_TYPE_OPTIONS,
  RULE_TYPE_OPTIONS,
  BENEFIT_TYPE_OPTIONS,
} from '@/types/promo';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
} from '@/components/Icons';
import LayananSearchSelect from '@/components/LayananSearchSelect';
import BarangSearchSelect from '@/components/BarangSearchSelect';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);

const formatDate = (iso?: string | null) => {
  if (!iso) return '-';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(iso));
};

// date input ("YYYY-MM-DD") <-> ISO LocalDateTime
const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');
const startOfDay = (d: string) => (d ? `${d}T00:00:00` : '');
const endOfDay = (d: string) => (d ? `${d}T23:59:59` : '');

/** Tanggal hari ini sebagai "YYYY-MM-DD" waktu lokal (untuk banding dgn tanggalSelesai). */
const todayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Promo sudah lewat tanggal selesainya (banding per tanggal, bukan per detik). */
const isPromoExpired = (p: Promo) =>
  !!p.tanggalSelesai && toDateInput(p.tanggalSelesai) < todayInput();

/**
 * Alasan promo tidak boleh dipublikasikan (null = boleh). Syaratnya kebalikan dari
 * PromoRepository.findAktif di backend — kecuali promo yang belum mulai, itu tetap
 * boleh diumumkan lebih awal.
 */
const publishBlockReason = (p: Promo): string | null => {
  if (isPromoExpired(p)) return `Promo sudah berakhir ${formatDate(p.tanggalSelesai)}`;
  if (p.kuota != null && (p.kuotaTerpakai ?? 0) >= p.kuota) return 'Kuota promo sudah habis';
  if (p.status !== '1') return 'Promo non-aktif';
  return null;
};

interface Option {
  id: number;
  label: string;
  kode?: string;
}

interface FormState {
  nama: string;
  kode: string;
  deskripsi: string;
  promoKind: string;
  cabangId: string; // '' = semua cabang (tenant)
  tanggalMulai: string; // date input
  tanggalSelesai: string;
  kuota: string;
  status: string;
  targets: PromoTarget[];
  rules: PromoRule[];
  benefits: PromoBenefit[];
}

const emptyForm: FormState = {
  nama: '',
  kode: '',
  deskripsi: '',
  promoKind: 'PROMOTION',
  cabangId: '',
  tanggalMulai: '',
  tanggalSelesai: '',
  kuota: '',
  status: '1',
  targets: [{ targetType: 'ALL_TRANSACTION', targetId: null }],
  rules: [],
  benefits: [{ benefitType: 'PERCENTAGE_DISCOUNT', benefitValue: null }],
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function PromoPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('PROMO_CREATE');
  const canUpdate = hasPermission('PROMO_UPDATE');
  const canDelete = hasPermission('PROMO_DELETE');
  const canPublish = hasPermission('PROMO_PUBLISH');

  const [promoList, setPromoList] = useState<Promo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputSearch, setInputSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | '0' | '1'>('');
  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    perPage: 10,
    totalPages: 1,
    totalItems: 0,
    hasNext: false,
    hasPrevious: false,
  });

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [layananOptions, setLayananOptions] = useState<Option[]>([]);
  const [barangOptions, setBarangOptions] = useState<Option[]>([]);
  const [cabangOptions, setCabangOptions] = useState<Option[]>([]);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [publishTarget, setPublishTarget] = useState<Promo | null>(null);
  const [publishTitle, setPublishTitle] = useState('');
  const [publishMessage, setPublishMessage] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

  // ─── Load Data ─────────────────────────────────────────────────────────────

  const loadPromo = useCallback(async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await promoApi.getAll({
        page,
        perPage: pagination.perPage,
        search: searchTerm,
        status: statusFilter,
      });
      const resData = (res as any)?.data;
      const items: Promo[] = resData?.data ?? [];
      setPromoList(items);
      setPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 10,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
    } catch (err: any) {
      console.error('Error loading promo:', err);
      showError(err.message || 'Gagal memuat data promo');
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, pagination.perPage]);

  useEffect(() => {
    loadPromo(1);
  }, [loadPromo]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(inputSearch), 500);
    return () => clearTimeout(timer);
  }, [inputSearch]);

  // Load opsi layanan & barang sekali (untuk dropdown target)
  const loadOptions = useCallback(async () => {
    try {
      const [layRes, brgRes, cabRes] = await Promise.all([
        layananApi.getAll({ page: 1, perPage: 1000, status: '1' }),
        barangApi.getAll({ page: 1, perPage: 1000, status: 'AKTIF' }),
        cabangApi.getAll({ limit: 100, status: '1' }),
      ]);
      const layItems = (layRes as any)?.data?.data ?? [];
      const brgItems = (brgRes as any)?.data?.data ?? [];
      const cabItems = (cabRes as any)?.data?.data ?? [];
      setLayananOptions(layItems.map((l: any) => ({ id: l.id, label: l.namaLayanan, kode: l.kodeLayanan })));
      setBarangOptions(brgItems.map((b: any) => ({ id: b.id, label: b.namaBarang, kode: b.kodeBarang })));
      setCabangOptions(cabItems.map((c: any) => ({ id: c.id, label: c.nama_cabang })));
    } catch (err: any) {
      console.error('Error loading options:', err);
    }
  }, []);

  // ─── Form ───────────────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    loadOptions();
    setShowModal(true);
  };

  const openEdit = async (id: number) => {
    try {
      loadOptions();
      const res = await promoApi.getById(id);
      const p: Promo = (res as any)?.data;
      setEditingId(p.id);
      setForm({
        nama: p.nama ?? '',
        kode: p.kode ?? '',
        deskripsi: p.deskripsi ?? '',
        promoKind: p.promoKind ?? 'PROMOTION',
        cabangId: p.cabangId != null ? String(p.cabangId) : '',
        tanggalMulai: toDateInput(p.tanggalMulai),
        tanggalSelesai: toDateInput(p.tanggalSelesai),
        kuota: p.kuota != null ? String(p.kuota) : '',
        status: p.status ?? '1',
        targets: p.targets?.length ? p.targets : [{ targetType: 'ALL_TRANSACTION', targetId: null }],
        rules: p.rules ?? [],
        benefits: p.benefits?.length ? p.benefits : [{ benefitType: 'PERCENTAGE_DISCOUNT', benefitValue: null }],
      });
      setShowModal(true);
    } catch (err: any) {
      showError(err.message || 'Gagal memuat detail promo');
    }
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowModal(false);
  };

  // Target rows
  const addTarget = () =>
    setForm(f => ({ ...f, targets: [...f.targets, { targetType: 'ALL_TRANSACTION', targetId: null }] }));
  const removeTarget = (i: number) =>
    setForm(f => ({ ...f, targets: f.targets.filter((_, idx) => idx !== i) }));
  const updateTarget = (i: number, patch: Partial<PromoTarget>) =>
    setForm(f => ({ ...f, targets: f.targets.map((t, idx) => (idx === i ? { ...t, ...patch } : t)) }));

  // Rule rows
  const addRule = () =>
    setForm(f => ({ ...f, rules: [...f.rules, { ruleType: 'MIN_AMOUNT', operator: '>=', ruleValue: '' }] }));
  const removeRule = (i: number) =>
    setForm(f => ({ ...f, rules: f.rules.filter((_, idx) => idx !== i) }));
  const updateRule = (i: number, patch: Partial<PromoRule>) =>
    setForm(f => ({ ...f, rules: f.rules.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));

  // Benefit rows
  const addBenefit = () =>
    setForm(f => ({ ...f, benefits: [...f.benefits, { benefitType: 'PERCENTAGE_DISCOUNT', benefitValue: null }] }));
  const removeBenefit = (i: number) =>
    setForm(f => ({ ...f, benefits: f.benefits.filter((_, idx) => idx !== i) }));
  const updateBenefit = (i: number, patch: Partial<PromoBenefit>) =>
    setForm(f => ({ ...f, benefits: f.benefits.map((b, idx) => (idx === i ? { ...b, ...patch } : b)) }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) {
      showError('Nama promo wajib diisi');
      return;
    }
    if (!form.tanggalMulai || !form.tanggalSelesai) {
      showError('Periode promo wajib diisi');
      return;
    }
    if (form.tanggalSelesai < form.tanggalMulai) {
      showError('Tanggal selesai tidak boleh sebelum tanggal mulai');
      return;
    }
    if (form.benefits.length === 0) {
      showError('Promo harus memiliki minimal satu benefit');
      return;
    }
    // Target SERVICE/PRODUCT wajib pilih item
    for (const t of form.targets) {
      if ((t.targetType === 'SERVICE' || t.targetType === 'PRODUCT') && !t.targetId) {
        showError('Pilih layanan/barang untuk target SERVICE/PRODUCT, atau gunakan Semua Transaksi');
        return;
      }
    }

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      kode: form.kode.trim() ? form.kode.trim() : null,
      nama: form.nama.trim(),
      deskripsi: form.deskripsi.trim() ? form.deskripsi.trim() : null,
      promoKind: form.promoKind,
      cabangId: form.cabangId ? parseInt(form.cabangId, 10) : null,
      tanggalMulai: startOfDay(form.tanggalMulai),
      tanggalSelesai: endOfDay(form.tanggalSelesai),
      kuota: form.kuota.trim() ? parseInt(form.kuota, 10) : null,
      status: form.status,
      targets: form.targets.map(t => ({
        targetType: t.targetType,
        targetId: t.targetType === 'ALL_TRANSACTION' ? null : t.targetId ?? null,
      })),
      rules: form.rules.map(r => ({
        ruleType: r.ruleType,
        operator: r.operator ?? '>=',
        ruleValue: r.ruleValue != null ? String(r.ruleValue) : '',
      })),
      benefits: form.benefits.map(b => ({
        benefitType: b.benefitType,
        benefitValue: b.benefitValue != null ? Number(b.benefitValue) : null,
      })),
    };

    setIsSubmitting(true);
    try {
      if (editingId) {
        await promoApi.update(payload);
        showSuccess('Promo berhasil diperbarui');
      } else {
        await promoApi.create(payload);
        showSuccess('Promo berhasil ditambahkan');
      }
      resetForm();
      await loadPromo(editingId ? pagination.currentPage : 1);
    } catch (err: any) {
      showError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (deleteConfirmId === null) return;
    setIsDeleting(true);
    try {
      await promoApi.delete(deleteConfirmId);
      showSuccess('Promo berhasil dihapus');
      setDeleteConfirmId(null);
      const newPage =
        promoList.length === 1 && pagination.currentPage > 1
          ? pagination.currentPage - 1
          : pagination.currentPage;
      await loadPromo(newPage);
    } catch (err: any) {
      showError(err.message || 'Gagal menghapus promo');
      setDeleteConfirmId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  // ─── Publish (kirim notifikasi FCM) ──────────────────────────────────────────

  const openPublish = (promo: Promo) => {
    const blocked = publishBlockReason(promo);
    if (blocked) {
      showError(`${blocked} — tidak dapat dipublikasikan`);
      return;
    }
    setPublishTarget(promo);
    setPublishTitle(promo.nama ?? '');
    setPublishMessage(promo.deskripsi ?? '');
  };

  const handlePublish = async () => {
    if (!publishTarget) return;
    // Cek ulang sebelum kirim — data di layar bisa basi bila promo diubah dari tab/user lain.
    const blocked = publishBlockReason(publishTarget);
    if (blocked) {
      showError(`${blocked} — tidak dapat dipublikasikan`);
      setPublishTarget(null);
      await loadPromo(pagination.currentPage);
      return;
    }
    if (!publishTitle.trim()) {
      showError('Judul notifikasi wajib diisi');
      return;
    }
    setIsPublishing(true);
    try {
      const res = await promoApi.publish(publishTarget.id, {
        title: publishTitle.trim(),
        message: publishMessage.trim(),
      });
      showSuccess((res as any)?.message || 'Promo berhasil dipublikasikan');
      setPublishTarget(null);
    } catch (err: any) {
      showError(err.message || 'Gagal mempublikasikan promo');
    } finally {
      setIsPublishing(false);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Promo</h1>
              <p className="text-gray-600">Kelola promo, voucher, dan diskon bengkel Anda</p>
            </div>
            {canCreate && (
              <button onClick={openCreate} className="btn-primary flex items-center">
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Promo
              </button>
            )}
          </div>

          {/* Filter & Search */}
          <div className="card grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Cari promo (nama / kode)..."
                className="input-field pl-10"
                value={inputSearch}
                onChange={e => setInputSearch(e.target.value)}
              />
            </div>
            <div>
              <select
                className="input-field"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as '' | '0' | '1')}
              >
                <option value="">Semua Status</option>
                <option value="1">Aktif</option>
                <option value="0">Non-aktif</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="card">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="loading-spinner mx-auto mb-4"></div>
                <p className="text-gray-600">Memuat data promo...</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr>
                        <th className="table-header">No</th>
                        <th className="table-header">Nama</th>
                        <th className="table-header">Kode</th>
                        <th className="table-header">Cabang</th>
                        <th className="table-header">Periode</th>
                        <th className="table-header">Kuota</th>
                        <th className="table-header">Status</th>
                        <th className="table-header">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {promoList.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="table-cell text-center py-8 text-gray-500">
                            {searchTerm ? 'Tidak ada promo yang ditemukan' : 'Belum ada promo'}
                          </td>
                        </tr>
                      ) : (
                        promoList.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">
                              {(pagination.currentPage - 1) * pagination.perPage + idx + 1}
                            </td>
                            <td className="table-cell font-medium">{item.nama}</td>
                            <td className="table-cell text-gray-600">{item.kode || '-'}</td>
                            <td className="table-cell text-gray-600">{item.namaCabang || 'Semua Cabang'}</td>
                            <td className="table-cell text-gray-600 whitespace-nowrap">
                              {formatDate(item.tanggalMulai)} – {formatDate(item.tanggalSelesai)}
                              {isPromoExpired(item) && (
                                <span className="ml-2 px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[10px] font-semibold">
                                  Berakhir
                                </span>
                              )}
                            </td>
                            <td className="table-cell text-gray-600">
                              {item.kuota != null
                                ? `${item.kuotaTerpakai ?? 0} / ${item.kuota}`
                                : `${item.kuotaTerpakai ?? 0} / ∞`}
                            </td>
                            <td className="table-cell">
                              <span
                                className={`px-2 py-1 rounded-full text-xs font-medium ${item.status === '1'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                                  }`}
                              >
                                {item.status === '1' ? 'Aktif' : 'Non-aktif'}
                              </span>
                            </td>
                            <td className="table-cell">
                              <div className="flex space-x-2">
                                {canPublish && (() => {
                                  // Promo kedaluwarsa / kuota habis / non-aktif tidak boleh
                                  // dikirim ke pelanggan — alasannya ditaruh di tooltip.
                                  const blocked = publishBlockReason(item);
                                  return (
                                    <button
                                      onClick={() => openPublish(item)}
                                      disabled={!!blocked}
                                      className={`p-2 rounded-lg transition-colors ${blocked
                                        ? 'text-gray-300 cursor-not-allowed'
                                        : 'text-green-600 hover:bg-green-50'
                                        }`}
                                      title={blocked ? `${blocked} — tidak dapat dipublikasikan` : 'Publikasi & kirim notifikasi'}
                                    >
                                      <MegaphoneIcon className="h-4 w-4" />
                                    </button>
                                  );
                                })()}
                                {canUpdate && (
                                  <button
                                    onClick={() => openEdit(item.id)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit"
                                  >
                                    <PencilIcon className="h-4 w-4" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => setDeleteConfirmId(item.id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Hapus"
                                  >
                                    <TrashIcon className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Halaman {pagination.currentPage} dari {pagination.totalPages}
                      {' '}({pagination.totalItems} item)
                    </p>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadPromo(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrevious}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => loadPromo(pagination.currentPage + 1)}
                        disabled={!pagination.hasNext}
                        className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ── Modal Tambah / Edit ── */}
        {showModal && (
          <div className="modal-overlay" onClick={resetForm}>
            <div className="modal-content max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              {/* Sticky Header */}
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingId ? 'Edit Promo' : 'Tambah Promo'}
                  </h2>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-1">
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Data dasar */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Nama Promo <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        className="input-field"
                        placeholder="Contoh: Diskon Lebaran 10%"
                        value={form.nama}
                        onChange={e => setForm(f => ({ ...f, nama: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Kode Voucher</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Opsional, mis. LEBARAN2026"
                        value={form.kode}
                        onChange={e => setForm(f => ({ ...f, kode: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi</label>
                    <textarea
                      className="input-field"
                      rows={2}
                      placeholder="Keterangan promo (opsional)"
                      value={form.deskripsi}
                      onChange={e => setForm(f => ({ ...f, deskripsi: e.target.value }))}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Jenis Promo</label>
                      <select
                        className="input-field"
                        value={form.promoKind}
                        onChange={e => setForm(f => ({ ...f, promoKind: e.target.value }))}
                      >
                        {PROMO_KIND_OPTIONS.map(o => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Cabang</label>
                      <select
                        className="input-field"
                        value={form.cabangId}
                        onChange={e => setForm(f => ({ ...f, cabangId: e.target.value }))}
                      >
                        <option value="">Semua Cabang (Tenant)</option>
                        {cabangOptions.map(o => (
                          <option key={o.id} value={o.id}>{o.label}</option>
                        ))}
                      </select>
                      <p className="text-xs text-gray-400 mt-1">Kosongkan untuk berlaku di semua cabang.</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Kuota</label>
                      <input
                        type="number"
                        min="0"
                        className="input-field"
                        placeholder="Kosongkan = tak terbatas"
                        value={form.kuota}
                        onChange={e => setForm(f => ({ ...f, kuota: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Tanggal Mulai <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        className="input-field"
                        value={form.tanggalMulai}
                        onChange={e => setForm(f => ({ ...f, tanggalMulai: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Tanggal Selesai <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        className="input-field"
                        value={form.tanggalSelesai}
                        onChange={e => setForm(f => ({ ...f, tanggalSelesai: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                      <select
                        className="input-field"
                        value={form.status}
                        onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                      >
                        <option value="1">Aktif</option>
                        <option value="0">Non-aktif</option>
                      </select>
                    </div>
                  </div>

                  {/* ── Target ── */}
                  <div className="border-t border-gray-200 pt-4">
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-sm font-semibold text-gray-800">Target (berlaku untuk)</h3>
                      <button type="button" onClick={addTarget} className="text-xs text-blue-600 hover:underline">
                        + Tambah target
                      </button>
                    </div>
                    {form.targets.length === 0 && (
                      <p className="text-xs text-gray-400">Belum ada target — tanpa target dianggap semua transaksi.</p>
                    )}
                    <div className="space-y-2">
                      {form.targets.map((t, i) => (
                        <div key={i} className="flex gap-2 items-center">
                          <select
                            className="input-field flex-1"
                            value={t.targetType}
                            onChange={e => updateTarget(i, { targetType: e.target.value, targetId: null })}
                          >
                            {TARGET_TYPE_OPTIONS.map(o => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                          {t.targetType === 'SERVICE' && (
                            <div className="flex-1 min-w-0">
                              <LayananSearchSelect
                                value={t.targetId ? String(t.targetId) : ''}
                                onChange={(id) => updateTarget(i, { targetId: id ? Number(id) : null })}
                                selectedLabel={(() => {
                                  const opt = layananOptions.find(o => o.id === t.targetId);
                                  return opt ? `${opt.label}${opt.kode ? ` · ${opt.kode}` : ''}` : undefined;
                                })()}
                              />
                            </div>
                          )}
                          {t.targetType === 'PRODUCT' && (
                            <div className="flex-1 min-w-0">
                              <BarangSearchSelect
                                value={t.targetId ? String(t.targetId) : ''}
                                onChange={(id) => updateTarget(i, { targetId: id ? Number(id) : null })}
                                selectedLabel={(() => {
                                  const opt = barangOptions.find(o => o.id === t.targetId);
                                  return opt ? `${opt.label}${opt.kode ? ` · ${opt.kode}` : ''}` : undefined;
                                })()}
                              />
                            </div>
                          )}
                          {t.targetType === 'ALL_TRANSACTION' && <div className="flex-1" />}
                          <button
                            type="button"
                            onClick={() => removeTarget(i)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            title="Hapus"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Rule ── */}
                  <div className="border-t border-gray-200 pt-4">
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-sm font-semibold text-gray-800">Syarat (opsional)</h3>
                      <button type="button" onClick={addRule} className="text-xs text-blue-600 hover:underline">
                        + Tambah syarat
                      </button>
                    </div>
                    <div className="space-y-2">
                      {form.rules.map((r, i) => (
                        <div key={i} className="flex gap-2 items-center">
                          <select
                            className="input-field flex-1"
                            value={r.ruleType}
                            onChange={e => updateRule(i, { ruleType: e.target.value })}
                          >
                            {RULE_TYPE_OPTIONS.map(o => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                          <span className="text-gray-500 text-sm px-1">&ge;</span>
                          <input
                            type="number"
                            min="0"
                            className="input-field flex-1"
                            placeholder={r.ruleType === 'MIN_AMOUNT' ? 'mis. 300000' : 'mis. 2'}
                            value={r.ruleValue ?? ''}
                            onChange={e => updateRule(i, { operator: '>=', ruleValue: e.target.value })}
                          />
                          <button
                            type="button"
                            onClick={() => removeRule(i)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            title="Hapus"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* ── Benefit ── */}
                  <div className="border-t border-gray-200 pt-4">
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-sm font-semibold text-gray-800">
                        Manfaat <span className="text-red-500">*</span>
                      </h3>
                      <button type="button" onClick={addBenefit} className="text-xs text-blue-600 hover:underline">
                        + Tambah manfaat
                      </button>
                    </div>
                    <div className="space-y-2">
                      {form.benefits.map((b, i) => (
                        <div key={i} className="flex gap-2 items-center">
                          <select
                            className="input-field flex-1"
                            value={b.benefitType}
                            onChange={e => updateBenefit(i, { benefitType: e.target.value })}
                          >
                            {BENEFIT_TYPE_OPTIONS.map(o => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="0"
                            className="input-field flex-1"
                            placeholder={b.benefitType === 'PERCENTAGE_DISCOUNT' ? 'mis. 10 (%)' : 'mis. 50000 (Rp)'}
                            value={b.benefitValue ?? ''}
                            onChange={e => updateBenefit(i, { benefitValue: e.target.value ? Number(e.target.value) : null })}
                          />
                          <button
                            type="button"
                            onClick={() => removeBenefit(i)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            title="Hapus"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                    <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                      <button type="button" onClick={resetForm} className="btn-secondary w-full sm:w-auto" disabled={isSubmitting}>
                        Batal
                      </button>
                      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={isSubmitting}>
                        {isSubmitting ? 'Menyimpan...' : editingId ? 'Perbarui' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Publish / Kirim Notifikasi ── */}
        {publishTarget !== null && (
          <div className="modal-overlay" onClick={() => !isPublishing && setPublishTarget(null)}>
            <div className="modal-content max-w-lg" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-2 mb-1">
                <MegaphoneIcon className="h-5 w-5 text-green-600" />
                <h2 className="text-lg font-bold text-gray-900">Publikasi Promo</h2>
              </div>
              <p className="text-sm text-gray-500 mb-4">
                Kirim notifikasi ke pelanggan{' '}
                {publishTarget.cabangId
                  ? `cabang ${publishTarget.namaCabang ?? 'terkait'}`
                  : 'di semua cabang'}
                . Judul & pesan bisa diubah sebelum dikirim.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Judul Notifikasi <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    value={publishTitle}
                    onChange={e => setPublishTitle(e.target.value)}
                    placeholder="Judul yang tampil di notifikasi"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pesan</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={publishMessage}
                    onChange={e => setPublishMessage(e.target.value)}
                    placeholder="Isi pesan notifikasi"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => setPublishTarget(null)}
                  className="btn-secondary"
                  disabled={isPublishing}
                >
                  Batal
                </button>
                <button
                  onClick={handlePublish}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                  disabled={isPublishing}
                >
                  {isPublishing ? 'Mengirim...' : 'Kirim Notifikasi'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Modal Konfirmasi Hapus ── */}
        {deleteConfirmId !== null && (
          <div className="modal-overlay" onClick={() => setDeleteConfirmId(null)}>
            <div className="modal-content max-w-sm" onClick={e => e.stopPropagation()}>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus</h2>
              <p className="text-gray-600 mb-6">
                Apakah Anda yakin ingin menghapus promo ini? Promo yang sudah pernah dipakai akan dinonaktifkan.
              </p>
              <div className="flex justify-end space-x-3">
                <button onClick={() => setDeleteConfirmId(null)} className="btn-secondary" disabled={isDeleting}>
                  Batal
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Menghapus...' : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
