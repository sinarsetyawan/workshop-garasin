'use client';

import { useState, useEffect, useRef } from 'react';


import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { pelangganApi, daftarKendaraanApi, kendaraanApi } from '@/lib/api';
import { isKendaraanNonaktif } from '@/lib/kendaraan-utils';
import { showSuccess, showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import Modal from '@/components/ui/Modal';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  DocumentTextIcon,
} from '@/components/Icons';

interface Pelanggan {
  id: string;
  nama_pelanggan: string;
  no_hp: string;
  alamat: string;
  email: string;
  jenis_kendaraan: string;
  no_polisi: string;
  tanggal_lahir?: string | null;
  jenis_kelamin?: string | null;
  membership_status?: string | null;
  email_verified?: boolean;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
  riwayat_transaksi?: any[];
}

interface DaftarKendaraan {
  id: number;
  merk: string;
  tipe: string;
}

interface PelangganLookup {
  ditemukan: boolean;
  pelanggan_id?: number;
  nama_pelanggan?: string;
  email?: string;
  no_hp?: string;
  alamat?: string;
  sudah_terdaftar_di_perusahaan_ini?: boolean;
}

interface Kendaraan {
  id: number;
  tahun: number;
  warna: string;
  nomor_polisi: string;
  nomor_rangka: string;
  nomor_mesin: string;
  kilometer_terakhir: number;
  daftar_kendaraan_id: number;
  merk?: string;
  tipe?: string;
  status?: string;
  counter_servis?: number;
}

interface MasterData {
  id: number;
  key: string;
  value: string;
  description: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

interface PaginationInfo {
  current_page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_more: boolean;
}

interface SearchInfo {
  search_term: string;
  search_type: string;
  is_search: boolean;
}

interface RiwayatTransaksi {
  id: number;
  kode_transaksi: string;
  tanggal_transaksi: string;
  jenis_transaksi: string;
  nomor_polisi: string | null;
  total_biaya: number;
  status_servis: string;
  status_pembayaran: string | null;
  keluhan: string | null;
  metode_bayar: string | null;
}

interface RiwayatPagination {
  currentPage: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

interface TransaksiLayananDetail {
  id: number;
  nama_layanan: string | null;
  harga_layanan: number | null;
  nama_mekanik: string | null;
  keterangan: string | null;
}

interface TransaksiBarangDetail {
  id: number;
  nama_barang: string | null;
  kode_barang: string | null;
  satuan: string | null;
  jumlah: number;
  harga_satuan: number | null;
  subtotal: number | null;
}

interface HistoriServiceDetail {
  id: number;
  kode_transaksi: string;
  tanggal_servis: string | null;
  nomor_polisi: string | null;
  merk_kendaraan: string | null;
  tipe_kendaraan: string | null;
  km_servis: number | null;
  keluhan: string | null;
  keterangan: string | null;
  subtotal_layanan: number | null;
  subtotal_barang: number | null;
  diskon: number | null;
  diskon_persen: number | null;
  promo_id: number | null;
  promo_kode: string | null;
  promo_nama: string | null;
  nominal_promo: number | null;
  fee_platform: number | null;
  pajak_persen: number | null;
  nilai_pajak: number | null;
  total_biaya: number | null;
  final_total_biaya: number | null;
  pembulatan: number | null;
  metode_bayar: string | null;
  nominal_diterima: number | null;
  kembalian: number | null;
  status_servis: string | null;
  status_pembayaran: string | null;
  transaksi_layanan: TransaksiLayananDetail[];
  transaksi_barang: TransaksiBarangDetail[];
}

export default function PelangganPage() {
  const { hasPermission, isSuperAdmin } = useAuth();
  const canCreate = hasPermission('PELANGGAN_CREATE');
  const canUpdate = hasPermission('PELANGGAN_UPDATE');
  const canDelete = hasPermission('PELANGGAN_DELETE');
  const [pelanggan, setPelanggan] = useState<Pelanggan[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  // Filter status keanggotaan: '1' aktif (default), '0' nonaktif, '' semua
  const [membershipFilter, setMembershipFilter] = useState('1');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [searchInfo, setSearchInfo] = useState<SearchInfo | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingPelanggan, setEditingPelanggan] = useState<Pelanggan | null>(null);
  // const [showAlert, setShowAlert] = useState(false);
  const [formData, setFormData] = useState({
    nama_pelanggan: '',
    no_hp: '',
    alamat: '',
    email: '',
    tanggal_lahir: '',
    jenis_kelamin: '',
    // Vehicle fields
    tahun: 2024,
    warna: '',
    daftar_kendaraan_id: '',
    nomor_polisi: '',
    nomor_rangka: '',
    nomor_mesin: '',
    kilometer_terakhir: 0,
  });
  const [daftarKendaraan, setDaftarKendaraan] = useState<DaftarKendaraan[]>([]);
  // Password sementara hasil create (ditampilkan sekali ke admin mitra)
  const [tempPwInfo, setTempPwInfo] = useState<{
    nama: string;
    email: string;
    password: string;
    expiredAt: string | null;
  } | null>(null);
  const [tempPwCopied, setTempPwCopied] = useState(false);
  // Deteksi pelanggan global (lintas perusahaan) saat input email/no_hp
  const [lookupResult, setLookupResult] = useState<PelangganLookup | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const [showRiwayatModal, setShowRiwayatModal] = useState(false);
  const [selectedPelangganRiwayat, setSelectedPelangganRiwayat] = useState<Pelanggan | null>(null);
  const [riwayatTransaksi, setRiwayatTransaksi] = useState<RiwayatTransaksi[]>([]);
  const [isLoadingRiwayat, setIsLoadingRiwayat] = useState(false);
  const [riwayatPage, setRiwayatPage] = useState(1);
  const [riwayatPagination, setRiwayatPagination] = useState<RiwayatPagination>({
    currentPage: 1, perPage: 5, totalPages: 1, totalItems: 0, hasNext: false, hasPrevious: false,
  });
  const [riwayatSearchInput, setRiwayatSearchInput] = useState('');
  const [riwayatSearch, setRiwayatSearch] = useState('');
  const [riwayatStartDate, setRiwayatStartDate] = useState('');
  const [riwayatEndDate, setRiwayatEndDate] = useState('');

  // State Detail Pelanggan (biodata)
  const [showBiodataModal, setShowBiodataModal] = useState(false);
  const [selectedPelangganBiodata, setSelectedPelangganBiodata] = useState<Pelanggan | null>(null);

  // State Detail Histori Service
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailData, setDetailData] = useState<HistoriServiceDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  // State untuk Kelola Kendaraan Modal
  const [showKendaraanModal, setShowKendaraanModal] = useState(false);
  const [selectedPelangganKendaraan, setSelectedPelangganKendaraan] = useState<Pelanggan | null>(null);
  const [kendaraanList, setKendaraanList] = useState<Kendaraan[]>([]);
  const [showKendaraanForm, setShowKendaraanForm] = useState(false);
  const [editingKendaraan, setEditingKendaraan] = useState<Kendaraan | null>(null);
  const [isLoadingKendaraan, setIsLoadingKendaraan] = useState(false);
  const [kendaraanError, setKendaraanError] = useState('');
  const [kendaraanSuccess, setKendaraanSuccess] = useState('');
  const [kendaraanFormData, setKendaraanFormData] = useState({
    tahun: new Date().getFullYear(),
    warna: '',
    daftar_kendaraan_id: '',
    nomor_polisi: '',
    nomor_rangka: '',
    nomor_mesin: '',
    kilometer_terakhir: 0,
  });



  useEffect(() => {
    loadPelanggan();
    fetchDaftarKendaraan();
  }, []);

  const fetchDaftarKendaraan = async () => {
    try {
      const response = await daftarKendaraanApi.getAll({ page: 1, perPage: 100, status: '1' });
      if (response.status && response.data) {
        setDaftarKendaraan(((response.data as any)?.data ?? []) as DaftarKendaraan[]);
      }
    } catch (err) {
      console.error('Gagal memuat daftar kendaraan:', err);
    }
  };


  const previousSearchTerm = useRef(searchTerm);

  // Handle search dengan debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchTerm !== previousSearchTerm.current) {
        previousSearchTerm.current = searchTerm;
        handleSearch();
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  // Reload saat filter status keanggotaan berubah
  const isFirstFilterRun = useRef(true);
  useEffect(() => {
    if (isFirstFilterRun.current) {
      isFirstFilterRun.current = false;
      return;
    }
    setCurrentPage(1);
    loadPelanggan(1, searchTerm, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membershipFilter]);

  const handleSearch = () => {
    setCurrentPage(1);
    loadPelanggan(1, searchTerm, true);
  };

  const handleLoadMore = () => {
    if (pagination && pagination.has_more && !isLoading) {
      const nextPage = currentPage + 1;
      loadPelanggan(nextPage, searchTerm, false);
    }
  };

  const loadPelanggan = async (page = 1, search = '', resetData = true) => {
    try {
      setIsLoading(true);

      // Build query parameters
      const params: any = {
        page: page.toString(),
        limit: '20', // Default 20 untuk optimasi performa
      };

      if (search.trim()) {
        params.search = search.trim();
      }

      if (membershipFilter) {
        params.status = membershipFilter;
      }

      const response = await pelangganApi.getAll(params);

      if (response.status) {
        if (resetData || page === 1) {
          setPelanggan(response.data.data);
        } else {
          // Append data untuk load more
          setPelanggan(prev => [...prev, ...response.data]);
        }
        setPagination(response.pagination);
        setSearchInfo(response.search_info);
        setCurrentPage(page);
      } else {
        // Token di cookie — apiClient yang menangani refresh + redirect saat expired.
        showError(response.message || 'Gagal memuat data pelanggan');
      }
    } catch (error) {
      console.error('Error loading pelanggan:', error);
      showError('Gagal memuat data pelanggan');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingPelanggan) {
        // Update existing pelanggan
        const updateData = {
          nama_pelanggan: formData.nama_pelanggan,
          no_hp: formData.no_hp,
          alamat: formData.alamat,
          // Email hanya dikirim bila boleh diubah (SuperAdmin). Backend tetap penjaga utama.
          ...(isSuperAdmin ? { email: formData.email } : {}),
          tanggal_lahir: formData.tanggal_lahir || null,
          jenis_kelamin: formData.jenis_kelamin || null,
        };
        const response = await pelangganApi.update(editingPelanggan.id, updateData);
        if (response.status) {
          showSuccess('Data pelanggan berhasil diperbarui');
          loadPelanggan(); // Reload data
          resetForm();
        } else {
          showError(response.message || 'Gagal memperbarui data pelanggan');
          return;
        }
      } else {
        // Create new pelanggan with vehicle nested
        const createData = {
          nama_pelanggan: formData.nama_pelanggan,
          no_hp: formData.no_hp,
          alamat: formData.alamat,
          email: formData.email,
          tanggal_lahir: formData.tanggal_lahir || null,
          jenis_kelamin: formData.jenis_kelamin || null,
          kendaraan: [
            {
              tahun: Number(formData.tahun),
              warna: formData.warna,
              daftar_kendaraan_id: Number(formData.daftar_kendaraan_id),
              nomor_polisi: formData.nomor_polisi,
              nomor_rangka: formData.nomor_rangka,
              nomor_mesin: formData.nomor_mesin,
              kilometer_terakhir: Number(formData.kilometer_terakhir),
            }
          ]
        };
        const response = await pelangganApi.create(createData);
        if (response.status) {
          showSuccess('Pelanggan berhasil ditambahkan');
          const tempPassword = (response.data as any)?.temporary_password as string | undefined;
          if (tempPassword) {
            setTempPwInfo({
              nama: formData.nama_pelanggan,
              email: formData.email,
              password: tempPassword,
              expiredAt: (response.data as any)?.password_expired_at ?? null,
            });
            setTempPwCopied(false);
          }
          loadPelanggan(); // Reload data
          resetForm();
        } else {
          showError(response.message || 'Gagal menambahkan pelanggan');
          return;
        }
      }
    } catch (error: any) {
      showError(error.message || 'Terjadi kesalahan');
    }
  };

  const handleEdit = (pelanggan: Pelanggan) => {
    setEditingPelanggan(pelanggan);
    setFormData({
      nama_pelanggan: pelanggan.nama_pelanggan || '',
      no_hp: pelanggan.no_hp || '',
      alamat: pelanggan.alamat || '',
      email: pelanggan.email || '',
      tanggal_lahir: pelanggan.tanggal_lahir ?? '',
      jenis_kelamin: pelanggan.jenis_kelamin ?? '',
      // Note: Vehicles are usually separate, but for the form we reset or pick first
      tahun: 2024,
      warna: '',
      daftar_kendaraan_id: '',
      nomor_polisi: '',
      nomor_rangka: '',
      nomor_mesin: '',
      kilometer_terakhir: 0,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string | number, nama?: string) => {
    if (confirm(`Nonaktifkan pelanggan${nama ? ` "${nama}"` : ''}? Pelanggan nonaktif tidak muncul saat transaksi baru, tetapi dapat diaktifkan kembali.`)) {
      try {
        const response = await pelangganApi.delete(id);
        if (response.status) {
          showSuccess('Pelanggan berhasil dinonaktifkan');
          loadPelanggan(); // Reload data
        } else {
          showError(response.message || 'Gagal menonaktifkan pelanggan');
        }
      } catch (error: any) {
        showError(error.message || 'Gagal menonaktifkan pelanggan');
      }
    }
  };

  const handleActivatePelanggan = async (item: Pelanggan) => {
    if (!confirm(`Aktifkan kembali pelanggan "${item.nama_pelanggan}"?`)) return;
    try {
      const response = await pelangganApi.activate(item.id);
      if (response.status) {
        showSuccess('Pelanggan berhasil diaktifkan');
        loadPelanggan();
      } else {
        showError(response.message || 'Gagal mengaktifkan pelanggan');
      }
    } catch (error: any) {
      showError(error.message || 'Gagal mengaktifkan pelanggan');
    }
  };

  const resetForm = () => {
    setFormData({
      nama_pelanggan: '',
      no_hp: '',
      alamat: '',
      email: '',
      tanggal_lahir: '',
      jenis_kelamin: '',
      tahun: 2024,
      warna: '',
      daftar_kendaraan_id: '',
      nomor_polisi: '',
      nomor_rangka: '',
      nomor_mesin: '',
      kilometer_terakhir: 0,
    });
    setEditingPelanggan(null);
    setLookupResult(null);
    setShowModal(false);
  };

  // Deteksi pelanggan global (lintas perusahaan) saat mengetik email / no_hp.
  // Hanya saat menambah pelanggan baru (bukan edit).
  useEffect(() => {
    if (!showModal || editingPelanggan) {
      setLookupResult(null);
      return;
    }
    const email = formData.email.trim();
    const noHp = formData.no_hp.trim();
    if (!email && !noHp) {
      setLookupResult(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await pelangganApi.lookup({ email, noHp });
        const data = (res as any)?.data as PelangganLookup | undefined;
        setLookupResult(data && data.ditemukan ? data : null);
      } catch {
        setLookupResult(null);
      }
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.email, formData.no_hp, showModal, editingPelanggan]);

  const handleLink = async () => {
    if (!lookupResult?.pelanggan_id) return;
    setIsLinking(true);
    try {
      const response = await pelangganApi.link(lookupResult.pelanggan_id);
      if (response.status) {
        showSuccess('Pelanggan berhasil dihubungkan ke perusahaan ini');
        loadPelanggan();
        resetForm();
      } else {
        showError(response.message || 'Gagal menghubungkan pelanggan');
      }
    } catch (error: any) {
      showError(error.message || 'Gagal menghubungkan pelanggan');
    } finally {
      setIsLinking(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;


    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

  };

  // ===== HANDLERS KENDARAAN =====
  const handleShowKendaraan = (pelanggan: Pelanggan) => {
    setSelectedPelangganKendaraan(pelanggan);
    setShowKendaraanModal(true);
    setKendaraanError('');
    setKendaraanSuccess('');
    setShowKendaraanForm(false);
    setEditingKendaraan(null);

    // Ambil kendaraan dari data pelanggan (dari riwayat_transaksi atau field terpisah)
    // Jika API mengembalikan list kendaraan dalam pelanggan response, gunakan itu
    const kendaraanFromPelanggan = (pelanggan as any).kendaraan as Kendaraan[] | undefined;
    setKendaraanList(kendaraanFromPelanggan || []);
  };

  const resetKendaraanForm = () => {
    setKendaraanFormData({
      tahun: new Date().getFullYear(),
      warna: '',
      daftar_kendaraan_id: '',
      nomor_polisi: '',
      nomor_rangka: '',
      nomor_mesin: '',
      kilometer_terakhir: 0,
    });
    setEditingKendaraan(null);
    setShowKendaraanForm(false);
    setKendaraanError('');
  };

  const reloadKendaraanList = async (pelangganId: string | number) => {
    const response = await pelangganApi.getById(Number(pelangganId));
    if (response.status && response.data) {
      setKendaraanList((response.data as any).kendaraan || []);
    }
  };

  const handleEditKendaraan = (kendaraan: Kendaraan) => {
    setEditingKendaraan(kendaraan);
    setKendaraanFormData({
      tahun: kendaraan.tahun,
      warna: kendaraan.warna || '',
      daftar_kendaraan_id: String(kendaraan.daftar_kendaraan_id || ''),
      nomor_polisi: kendaraan.nomor_polisi || '',
      nomor_rangka: kendaraan.nomor_rangka || '',
      nomor_mesin: kendaraan.nomor_mesin || '',
      kilometer_terakhir: kendaraan.kilometer_terakhir || 0,
    });
    setShowKendaraanForm(true);
    setKendaraanError('');
  };

  const handleSubmitKendaraan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPelangganKendaraan) return;
    setIsLoadingKendaraan(true);
    setKendaraanError('');
    setKendaraanSuccess('');

    const payload = {
      tahun: Number(kendaraanFormData.tahun),
      warna: kendaraanFormData.warna,
      daftar_kendaraan_id: Number(kendaraanFormData.daftar_kendaraan_id),
      nomor_polisi: kendaraanFormData.nomor_polisi,
      nomor_rangka: kendaraanFormData.nomor_rangka,
      nomor_mesin: kendaraanFormData.nomor_mesin,
      kilometer_terakhir: Number(kendaraanFormData.kilometer_terakhir),
    };

    try {
      if (editingKendaraan) {
        const response = await kendaraanApi.update(selectedPelangganKendaraan.id, editingKendaraan.id, payload);
        if (response.status) {
          setKendaraanSuccess('Kendaraan berhasil diperbarui');
          setKendaraanList(prev =>
            prev.map(k => k.id === editingKendaraan.id
              ? { ...k, ...payload, id: editingKendaraan.id }
              : k
            )
          );
          resetKendaraanForm();
          loadPelanggan();
        } else {
          setKendaraanError((response as any).message || 'Gagal memperbarui kendaraan');
        }
      } else {
        const response = await kendaraanApi.add(selectedPelangganKendaraan.id, payload);
        if (response.status) {
          setKendaraanSuccess('Kendaraan berhasil ditambahkan');
          const newKendaraan: Kendaraan = {
            id: (response.data as any)?.id || Date.now(),
            ...payload,
          };
          setKendaraanList(prev => [...prev, newKendaraan]);
          resetKendaraanForm();
          loadPelanggan();
        } else {
          setKendaraanError((response as any).message || 'Gagal menambahkan kendaraan');
        }
      }
    } catch (err: any) {
      setKendaraanError(err.message || 'Terjadi kesalahan');
    } finally {
      setIsLoadingKendaraan(false);
    }
  };

  const handleDeleteKendaraan = async (kendaraan: Kendaraan) => {
    if (!selectedPelangganKendaraan) return;

    const hasRiwayatServis = (kendaraan.counter_servis ?? 0) > 0;
    const confirmMessage = hasRiwayatServis
      ? `Nonaktifkan kendaraan ${kendaraan.nomor_polisi}? Kendaraan dengan riwayat servis akan dinonaktifkan, bukan dihapus permanen.`
      : `Hapus kendaraan ${kendaraan.nomor_polisi}? Tindakan ini tidak dapat dibatalkan.`;
    if (!confirm(confirmMessage)) return;

    setIsLoadingKendaraan(true);
    setKendaraanError('');
    try {
      const response = await kendaraanApi.delete(selectedPelangganKendaraan.id, kendaraan.id);
      if (response.status) {
        setKendaraanSuccess((response as any).message || 'Kendaraan berhasil dihapus');
        await reloadKendaraanList(selectedPelangganKendaraan.id);
        loadPelanggan();
      } else {
        setKendaraanError((response as any).message || 'Gagal menghapus kendaraan');
      }
    } catch (err: any) {
      setKendaraanError(err.message || 'Gagal menghapus kendaraan');
    } finally {
      setIsLoadingKendaraan(false);
    }
  };

  const handleActivateKendaraan = async (kendaraan: Kendaraan) => {
    if (!selectedPelangganKendaraan) return;
    if (!confirm(`Aktifkan kembali kendaraan ${kendaraan.nomor_polisi}?`)) return;

    setIsLoadingKendaraan(true);
    setKendaraanError('');
    try {
      const response = await kendaraanApi.activate(selectedPelangganKendaraan.id, kendaraan.id);
      if (response.status) {
        setKendaraanSuccess((response as any).message || 'Kendaraan berhasil diaktifkan');
        await reloadKendaraanList(selectedPelangganKendaraan.id);
        loadPelanggan();
      } else {
        setKendaraanError((response as any).message || 'Gagal mengaktifkan kendaraan');
      }
    } catch (err: any) {
      setKendaraanError(err.message || 'Gagal mengaktifkan kendaraan');
    } finally {
      setIsLoadingKendaraan(false);
    }
  };

  const closeKendaraanModal = () => {
    setShowKendaraanModal(false);
    setSelectedPelangganKendaraan(null);
    setKendaraanList([]);
    setShowKendaraanForm(false);
    setEditingKendaraan(null);
    setKendaraanError('');
    setKendaraanSuccess('');
  };

  // ===== HANDLERS BIODATA =====
  const handleShowBiodata = (pelanggan: Pelanggan) => {
    setSelectedPelangganBiodata(pelanggan);
    setShowBiodataModal(true);
  };

  const closeBiodataModal = () => {
    setShowBiodataModal(false);
    setSelectedPelangganBiodata(null);
  };

  // ===== HANDLERS RIWAYAT =====
  const loadRiwayat = async (pelangganId: string, page: number) => {
    setIsLoadingRiwayat(true);
    try {
      const res = await pelangganApi.getHistoriService(pelangganId, {
        page,
        perPage: riwayatPagination.perPage,
        search: riwayatSearch || undefined,
        startDate: riwayatStartDate || undefined,
        endDate: riwayatEndDate || undefined,
      });
      const resData = (res as any)?.data;
      const items: RiwayatTransaksi[] = resData?.data ?? [];
      setRiwayatTransaksi(items);
      setRiwayatPagination({
        currentPage: resData?.currentPage ?? page,
        perPage: resData?.perPage ?? 5,
        totalPages: resData?.totalPages ?? 1,
        totalItems: resData?.totalItems ?? items.length,
        hasNext: resData?.hasNext ?? false,
        hasPrevious: resData?.hasPrevious ?? false,
      });
      setRiwayatPage(page);
    } catch (err) {
      console.error('Gagal memuat riwayat transaksi:', err);
    } finally {
      setIsLoadingRiwayat(false);
    }
  };

  const handleShowRiwayat = (pelanggan: Pelanggan) => {
    setSelectedPelangganRiwayat(pelanggan);
    setShowRiwayatModal(true);
    setRiwayatTransaksi([]);
    setRiwayatSearchInput('');
    setRiwayatSearch('');
    setRiwayatStartDate('');
    setRiwayatEndDate('');
    setRiwayatPage(1);
    loadRiwayat(pelanggan.id, 1);
  };

  // Debounce search di modal riwayat
  useEffect(() => {
    if (!showRiwayatModal) return;
    const t = setTimeout(() => setRiwayatSearch(riwayatSearchInput), 500);
    return () => clearTimeout(t);
  }, [riwayatSearchInput, showRiwayatModal]);

  // Re-fetch saat filter berubah
  useEffect(() => {
    if (!showRiwayatModal || !selectedPelangganRiwayat) return;
    loadRiwayat(selectedPelangganRiwayat.id, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [riwayatSearch, riwayatStartDate, riwayatEndDate]);

  const closeRiwayatModal = () => {
    setShowRiwayatModal(false);
    setSelectedPelangganRiwayat(null);
    setRiwayatTransaksi([]);
  };

  const handleShowDetail = async (transaksiId: number) => {
    setShowDetailModal(true);
    setDetailData(null);
    setDetailError('');
    setIsLoadingDetail(true);
    try {
      const res = await pelangganApi.getHistoriServiceDetail(transaksiId);
      const data = (res as any)?.data as HistoriServiceDetail | undefined;
      if (data) {
        setDetailData(data);
      } else {
        setDetailError((res as any)?.message || 'Gagal memuat detail');
      }
    } catch (err: any) {
      setDetailError(err.message || 'Gagal memuat detail');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const closeDetailModal = () => {
    setShowDetailModal(false);
    setDetailData(null);
    setDetailError('');
  };

  // Email pelanggan terkunci saat edit kecuali user SuperAdmin.
  const emailLocked = !!editingPelanggan && !isSuperAdmin;

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Pelanggan</h1>
              <p className="text-gray-600">Kelola data pelanggan bengkel Anda</p>
            </div>
            {canCreate && (
              <button
                onClick={() => setShowModal(true)}
                className="btn-primary flex items-center"
              >
                <PlusIcon className="h-5 w-5 mr-2" />
                Tambah Pelanggan
              </button>
            )}
          </div>

          {/* Search */}
          <div className="card">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Cari pelanggan..."
                  className="input-field pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Filter status keanggotaan */}
              <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 self-start">
                {[
                  { value: '1', label: 'Aktif' },
                  { value: '0', label: 'Nonaktif' },
                  { value: '', label: 'Semua' },
                ].map((opt) => (
                  <button
                    key={opt.value || 'all'}
                    type="button"
                    onClick={() => setMembershipFilter(opt.value)}
                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                      membershipFilter === opt.value
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {membershipFilter === '0' && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Pelanggan nonaktif tidak muncul saat membuat transaksi atau booking baru, tetapi dapat diaktifkan kembali.
              </div>
            )}

            {/* Search Info */}
            {searchInfo?.is_search && (
              <div className="mt-3 text-sm text-gray-600">
                Menampilkan hasil pencarian untuk &quot;{searchInfo.search_term}&quot;
                {searchInfo.search_type !== 'all' && (
                  <span> di kolom {searchInfo.search_type.replace('_', ' ')}</span>
                )}
                {pagination && (
                  <span> - {pagination.total} data ditemukan</span>
                )}
              </div>
            )}
          </div>

          {/* Pelanggan Cards */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {isLoading && currentPage === 1 ? (
                <div className="col-span-full text-center py-8">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-600">Memuat data pelanggan...</p>
                </div>
              ) : pelanggan.length === 0 ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  {searchInfo?.is_search ? 'Tidak ada pelanggan yang ditemukan' : 'Belum ada pelanggan'}
                </div>
              ) : (
                pelanggan.map((item) => (
                  <div key={item.id} className="card hover:shadow-lg transition-shadow">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                          <UserCircleIcon className="h-6 w-6 text-blue-600" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-900">{item.nama_pelanggan}</h3>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              item.membership_status === '0'
                                ? 'bg-gray-200 text-gray-600'
                                : 'bg-green-100 text-green-700'
                            }`}>
                              {item.membership_status === '0' ? 'Nonaktif' : 'Aktif'}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600">{item.no_hp}</p>
                        </div>
                      </div>
                      <div className="flex space-x-1">
                        <button
                          onClick={() => handleShowBiodata(item)}
                          className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Detail Pelanggan"
                        >
                          <UserCircleIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleShowRiwayat(item)}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Riwayat Service"
                        >
                          <DocumentTextIcon className="h-4 w-4" />
                        </button>
                        {canUpdate && item.membership_status !== '0' && (
                          <button
                            onClick={() => handleEdit(item)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                        )}
                        {canUpdate && item.membership_status === '0' && (
                          <button
                            onClick={() => handleActivatePelanggan(item)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 rounded-lg transition-colors"
                            title="Aktifkan Kembali"
                          >
                            Aktifkan
                          </button>
                        )}
                        {canDelete && item.membership_status !== '0' && (
                          <button
                            onClick={() => handleDelete(item.id, item.nama_pelanggan)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Nonaktifkan"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 text-sm">
                      {item.email && (
                        <div>
                          <span className="font-medium text-gray-700">Email:</span>
                          <p className="text-gray-600">{item.email}</p>
                        </div>
                      )}
                      <div>
                        <span className="font-medium text-gray-700">Alamat:</span>
                        <p className="text-gray-600 text-xs">{item.alamat}</p>
                      </div>

                      {/* Kendaraan Summary */}
                      {(() => {
                        const kList = (item as any).kendaraan as Kendaraan[] | undefined;
                        return kList && kList.length > 0 ? (
                          <div className="mt-3 pt-3 border-t border-gray-100">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium text-gray-700 flex items-center gap-1">
                                <svg className="w-3.5 h-3.5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                </svg>
                                Kendaraan ({kList.length})
                              </span>
                            </div>
                            <div className="space-y-1">
                              {kList.slice(0, 2).map((k) => (
                                <div key={k.id} className="flex items-center gap-2 bg-blue-50 rounded px-2 py-1">
                                  <span className="font-mono text-xs font-semibold text-blue-700">{k.nomor_polisi}</span>
                                  <span className="text-xs text-gray-500">{k.merk} {k.tipe} {k.tahun}</span>
                                </div>
                              ))}
                              {kList.length > 2 && (
                                <p className="text-xs text-gray-400 italic">+{kList.length - 2} lainnya...</p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 pt-3 border-t border-gray-100">
                            <p className="text-xs text-gray-400 italic">Belum ada kendaraan terdaftar</p>
                          </div>
                        );
                      })()}

                      {/* Tombol Kelola Kendaraan */}
                      <button
                        onClick={() => handleShowKendaraan(item)}
                        className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-medium transition-colors border border-indigo-200"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                        Kelola Kendaraan
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Load More Button */}
            {pagination && pagination.has_more && (
              <div className="text-center">
                <button
                  onClick={handleLoadMore}
                  disabled={isLoading}
                  className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <div className="loading-spinner w-4 h-4 mr-2"></div>
                      Memuat...
                    </>
                  ) : (
                    `Muat Lebih Banyak (${pagination.total - pelanggan.length} tersisa)`
                  )}
                </button>
              </div>
            )}

            {/* Pagination Info */}
            {pagination && (
              <div className="text-center text-sm text-gray-600">
                Menampilkan {pelanggan.length} dari {pagination.total} pelanggan
                {pagination.total_pages > 1 && (
                  <span> - Halaman {pagination.current_page} dari {pagination.total_pages}</span>
                )}
              </div>
            )}
          </div>
        </div>





        {/* Modal */}
        {showModal && (
          <Modal
            open
            onClose={resetForm}
            ariaLabel={editingPelanggan ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
            contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto"
          >
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingPelanggan ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
                </h2>

              </div>

              <div className="px-1">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="nama_pelanggan" className="block text-sm font-medium text-gray-700 mb-1">
                        Nama Pelanggan *
                      </label>
                      <input
                        type="text"
                        id="nama_pelanggan"
                        name="nama_pelanggan"
                        required
                        className="input-field"
                        placeholder="Agus Prasetyo"
                        value={formData.nama_pelanggan || ''}
                        onChange={handleChange}
                      />
                    </div>

                    <div>
                      <label htmlFor="no_hp" className="block text-sm font-medium text-gray-700 mb-1">
                        No. Handphone *
                      </label>
                      <input
                        type="tel"
                        id="no_hp"
                        name="no_hp"
                        required
                        className="input-field"
                        placeholder="081234567890"
                        value={formData.no_hp || ''}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      disabled={emailLocked}
                      className={`input-field ${emailLocked ? 'bg-gray-100 cursor-not-allowed text-gray-500' : ''}`}
                      placeholder="agus@email.com"
                      value={formData.email || ''}
                      onChange={handleChange}
                    />
                    {emailLocked && (
                      <p className="mt-1 text-xs text-gray-500">
                        Hanya SuperAdmin yang dapat mengubah email pelanggan.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="tanggal_lahir" className="block text-sm font-medium text-gray-700 mb-1">
                        Tanggal Lahir
                      </label>
                      <input
                        type="date"
                        id="tanggal_lahir"
                        name="tanggal_lahir"
                        className="input-field"
                        value={formData.tanggal_lahir || ''}
                        onChange={handleChange}
                      />
                    </div>

                    <div>
                      <label htmlFor="jenis_kelamin" className="block text-sm font-medium text-gray-700 mb-1">
                        Jenis Kelamin
                      </label>
                      <select
                        id="jenis_kelamin"
                        name="jenis_kelamin"
                        className="input-field"
                        value={formData.jenis_kelamin || ''}
                        onChange={handleChange}
                      >
                        <option value="">Pilih Jenis Kelamin</option>
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </div>
                  </div>

                  {/* Info sistem (read-only) saat edit */}
                  {editingPelanggan && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-[11px] text-gray-500 uppercase font-semibold">Email Terverifikasi</p>
                        <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${editingPelanggan.email_verified ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
                          {editingPelanggan.email_verified ? 'Terverifikasi' : 'Belum'}
                        </span>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-[11px] text-gray-500 uppercase font-semibold">Login Terakhir</p>
                        <p className="text-sm font-semibold text-gray-900 mt-1">
                          {editingPelanggan.last_login_at ? formatDateTime(editingPelanggan.last_login_at) : '-'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Banner deteksi pelanggan global (lintas perusahaan) */}
                  {!editingPelanggan && lookupResult && (
                    lookupResult.sudah_terdaftar_di_perusahaan_ini ? (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 flex items-start gap-2">
                        <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <div>
                          <p className="font-semibold">Pelanggan sudah terdaftar di perusahaan ini</p>
                          <p className="text-xs mt-0.5">
                            <span className="font-medium">{lookupResult.nama_pelanggan}</span> sudah menjadi pelanggan di perusahaan Anda. Tidak perlu didaftarkan lagi.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-start gap-2">
                          <svg className="w-5 h-5 flex-shrink-0 mt-0.5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-blue-800">Pelanggan sudah terdaftar di sistem</p>
                            <p className="text-xs text-blue-700 mt-0.5">
                              <span className="font-medium">{lookupResult.nama_pelanggan}</span>
                              {lookupResult.no_hp ? ` • ${lookupResult.no_hp}` : ''}
                              {lookupResult.email ? ` • ${lookupResult.email}` : ''}
                            </p>
                            <p className="text-xs text-blue-600 mt-1">
                              Pelanggan ini sudah pernah terdaftar di perusahaan lain. Hubungkan ke perusahaan Anda tanpa membuat data baru (data tidak akan duplikat).
                            </p>
                            <button
                              type="button"
                              onClick={handleLink}
                              disabled={isLinking}
                              className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                              </svg>
                              {isLinking ? 'Menghubungkan...' : 'Hubungkan ke Perusahaan Ini'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  <div>
                    <label htmlFor="alamat" className="block text-sm font-medium text-gray-700 mb-1">
                      Alamat *
                    </label>
                    <textarea
                      id="alamat"
                      name="alamat"
                      rows={3}
                      required
                      className="input-field resize-none"
                      placeholder="Jl. Merdeka No. 123, Jakarta"
                      value={formData.alamat || ''}
                      onChange={handleChange}
                    />
                  </div>

                  {!editingPelanggan && !lookupResult && (
                    <div className="mt-8 border-t border-gray-200 pt-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                        <svg className="w-5 h-5 mr-2 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                        Detail Kendaraan
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                          <label htmlFor="daftar_kendaraan_id" className="block text-sm font-medium text-gray-700 mb-1">
                            Merk & Tipe Kendaraan *
                          </label>
                          <select
                            id="daftar_kendaraan_id"
                            name="daftar_kendaraan_id"
                            required
                            className="input-field"
                            value={formData.daftar_kendaraan_id}
                            onChange={handleChange}
                          >
                            <option value="">Pilih Kendaraan</option>
                            {daftarKendaraan.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.merk} - {v.tipe}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="nomor_polisi" className="block text-sm font-medium text-gray-700 mb-1">
                            Nomor Polisi (Plat) *
                          </label>
                          <input
                            type="text"
                            id="nomor_polisi"
                            name="nomor_polisi"
                            required
                            className="input-field font-mono uppercase"
                            placeholder="B 1234 ABC"
                            value={formData.nomor_polisi}
                            onChange={handleChange}
                          />
                        </div>

                        <div>
                          <label htmlFor="warna" className="block text-sm font-medium text-gray-700 mb-1">
                            Warna
                          </label>
                          <input
                            type="text"
                            id="warna"
                            name="warna"
                            className="input-field"
                            placeholder="Hitam"
                            value={formData.warna}
                            onChange={handleChange}
                          />
                        </div>

                        <div>
                          <label htmlFor="tahun" className="block text-sm font-medium text-gray-700 mb-1">
                            Tahun
                          </label>
                          <input
                            type="number"
                            id="tahun"
                            name="tahun"
                            className="input-field"
                            placeholder="2022"
                            value={formData.tahun}
                            onChange={handleChange}
                          />
                        </div>

                        <div>
                          <label htmlFor="kilometer_terakhir" className="block text-sm font-medium text-gray-700 mb-1">
                            Kilometer Terakhir
                          </label>
                          <input
                            type="number"
                            id="kilometer_terakhir"
                            name="kilometer_terakhir"
                            className="input-field"
                            placeholder="15000"
                            value={formData.kilometer_terakhir}
                            onChange={handleChange}
                          />
                        </div>

                        <div>
                          <label htmlFor="nomor_rangka" className="block text-sm font-medium text-gray-700 mb-1">
                            Nomor Rangka
                          </label>
                          <input
                            type="text"
                            id="nomor_rangka"
                            name="nomor_rangka"
                            className="input-field"
                            placeholder="MH1..."
                            value={formData.nomor_rangka}
                            onChange={handleChange}
                          />
                        </div>

                        <div>
                          <label htmlFor="nomor_mesin" className="block text-sm font-medium text-gray-700 mb-1">
                            Nomor Mesin
                          </label>
                          <input
                            type="text"
                            id="nomor_mesin"
                            name="nomor_mesin"
                            className="input-field"
                            placeholder="JFB1..."
                            value={formData.nomor_mesin}
                            onChange={handleChange}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                    <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3">
                      <button
                        type="button"
                        onClick={resetForm}
                        className="btn-secondary w-full sm:w-auto"
                      >
                        Batal
                      </button>
                      {!(!editingPelanggan && lookupResult) && (
                        <button
                          type="submit"
                          className="btn-primary w-full sm:w-auto"
                        >
                          {editingPelanggan ? 'Perbarui' : 'Simpan'}
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>
          </Modal>
        )}

        {/* Modal Password Sementara (tampil sekali setelah create) */}
        {tempPwInfo && (
          <Modal
            open
            onClose={() => setTempPwInfo(null)}
            ariaLabel="Password Sementara"
            contentClassName="max-w-md"
          >
            <div className="text-center">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-gray-900">Pelanggan Berhasil Dibuat</h2>
              <p className="text-sm text-gray-500 mt-1">
                Password sementara untuk <span className="font-semibold text-gray-700">{tempPwInfo.nama}</span>
              </p>
            </div>

            <div className="mt-5">
              <label className="block text-[11px] uppercase font-semibold text-gray-500 mb-1">Password Sementara</label>
              <div className="flex items-stretch gap-2">
                <div className="flex-1 bg-gray-50 border border-dashed border-gray-300 rounded-lg px-4 py-3 font-mono text-lg font-bold tracking-widest text-gray-900 text-center select-all">
                  {tempPwInfo.password}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(tempPwInfo.password);
                    setTempPwCopied(true);
                  }}
                  className="btn-secondary px-4 whitespace-nowrap"
                >
                  {tempPwCopied ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            </div>

            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
              <p>
                Password berlaku sampai{' '}
                <span className="font-semibold">
                  {tempPwInfo.expiredAt ? formatDateTime(tempPwInfo.expiredAt) : '1 hari'}
                </span>
                . Catat sekarang — tidak akan ditampilkan lagi.
              </p>
              {tempPwInfo.email ? (
                <p className="mt-1">Password juga telah dikirim ke email <span className="font-semibold">{tempPwInfo.email}</span>.</p>
              ) : (
                <p className="mt-1">Pelanggan tidak punya email — sampaikan password ini secara manual.</p>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button onClick={() => setTempPwInfo(null)} className="btn-primary">
                Selesai
              </button>
            </div>
          </Modal>
        )}

        {/* Modal Detail Pelanggan (Biodata) */}
        {showBiodataModal && selectedPelangganBiodata && (
          <Modal
            open
            onClose={closeBiodataModal}
            ariaLabel="Detail Pelanggan"
            contentClassName="max-w-2xl max-h-[90vh] overflow-y-auto"
          >
              {/* Header Modal */}
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4 z-10">
                <div className="flex justify-between items-start">
                  <div className="flex items-center">
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                      <UserCircleIcon className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">{selectedPelangganBiodata.nama_pelanggan}</h2>
                      <p className="text-sm text-gray-500">Detail Pelanggan</p>
                    </div>
                  </div>
                  <button
                    onClick={closeBiodataModal}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-1 space-y-5">
                {/* Biodata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">No. Handphone</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">{selectedPelangganBiodata.no_hp || '-'}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Email</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1 break-all">{selectedPelangganBiodata.email || '-'}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3 sm:col-span-2">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Alamat</p>
                    <p className="text-sm text-gray-900 mt-1">{selectedPelangganBiodata.alamat || '-'}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Tanggal Lahir</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      {selectedPelangganBiodata.tanggal_lahir ? formatDate(selectedPelangganBiodata.tanggal_lahir) : '-'}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Jenis Kelamin</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      {selectedPelangganBiodata.jenis_kelamin === 'L'
                        ? 'Laki-laki'
                        : selectedPelangganBiodata.jenis_kelamin === 'P'
                          ? 'Perempuan'
                          : selectedPelangganBiodata.jenis_kelamin || '-'}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Email Terverifikasi</p>
                    <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${selectedPelangganBiodata.email_verified ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
                      {selectedPelangganBiodata.email_verified ? 'Terverifikasi' : 'Belum'}
                    </span>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Login Terakhir</p>
                    <p className="text-sm font-semibold text-gray-900 mt-1">
                      {selectedPelangganBiodata.last_login_at ? formatDateTime(selectedPelangganBiodata.last_login_at) : '-'}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Terdaftar Sejak</p>
                    <p className="text-sm text-gray-900 mt-1">
                      {selectedPelangganBiodata.created_at
                        ? new Date(selectedPelangganBiodata.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric', month: 'long', year: 'numeric',
                          })
                        : '-'}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-[11px] text-gray-500 uppercase font-semibold">Terakhir Diperbarui</p>
                    <p className="text-sm text-gray-900 mt-1">
                      {selectedPelangganBiodata.updated_at
                        ? new Date(selectedPelangganBiodata.updated_at).toLocaleDateString('id-ID', {
                            day: 'numeric', month: 'long', year: 'numeric',
                          })
                        : '-'}
                    </p>
                  </div>
                </div>

                {/* Daftar Kendaraan */}
                {(() => {
                  const kList = (selectedPelangganBiodata as any).kendaraan as Kendaraan[] | undefined;
                  return (
                    <div>
                      <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-2">
                        <span className="w-1 h-4 bg-blue-600 rounded"></span>
                        Kendaraan ({kList?.length ?? 0})
                      </h3>
                      {!kList || kList.length === 0 ? (
                        <p className="text-xs text-gray-400 italic py-2">Belum ada kendaraan terdaftar</p>
                      ) : (
                        <div className="space-y-3">
                          {kList.map((kendaraan) => (
                            <div key={kendaraan.id} className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                              <div className="flex items-center gap-3 mb-2">
                                <span className="inline-block bg-blue-600 text-white font-mono text-sm font-bold px-3 py-1 rounded-lg tracking-wide">
                                  {kendaraan.nomor_polisi || '-'}
                                </span>
                                <span className="text-gray-700 font-semibold">
                                  {kendaraan.merk || ''} {kendaraan.tipe || ''} {kendaraan.tahun}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1 text-xs text-gray-600">
                                {kendaraan.warna && (
                                  <div><span className="text-gray-400">Warna:</span> {kendaraan.warna}</div>
                                )}
                                <div><span className="text-gray-400">KM:</span> {kendaraan.kilometer_terakhir?.toLocaleString('id-ID') || '0'} km</div>
                                {kendaraan.nomor_rangka && (
                                  <div className="md:col-span-2"><span className="text-gray-400">No. Rangka:</span> <span className="font-mono">{kendaraan.nomor_rangka}</span></div>
                                )}
                                {kendaraan.nomor_mesin && (
                                  <div className="md:col-span-2"><span className="text-gray-400">No. Mesin:</span> <span className="font-mono">{kendaraan.nomor_mesin}</span></div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                <div className="flex justify-end">
                  <button onClick={closeBiodataModal} className="btn-secondary">
                    Tutup
                  </button>
                </div>
              </div>
          </Modal>
        )}

        {/* Modal Kelola Kendaraan */}
        {showKendaraanModal && selectedPelangganKendaraan && (
          <Modal
            open
            onClose={closeKendaraanModal}
            ariaLabel="Kelola Kendaraan"
            contentClassName="max-w-3xl max-h-[90vh] overflow-y-auto"
          >

              {/* Header Modal */}
              <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4 z-10">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Kelola Kendaraan</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {selectedPelangganKendaraan.nama_pelanggan} &bull; {selectedPelangganKendaraan.no_hp}
                    </p>
                  </div>
                  <button
                    onClick={closeKendaraanModal}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Alert sukses/error dalam modal */}
                {kendaraanSuccess && (
                  <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-center gap-2">
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {kendaraanSuccess}
                  </div>
                )}
                {kendaraanError && (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      {kendaraanError}
                    </div>
                    <button onClick={() => setKendaraanError('')} className="text-red-400 hover:text-red-600">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              <div className="px-1 space-y-4">

                {/* Daftar Kendaraan */}
                {kendaraanList.length === 0 && !showKendaraanForm ? (
                  <div className="text-center py-10 text-gray-400">
                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                    <p className="text-sm">Belum ada kendaraan terdaftar</p>
                    <p className="text-xs mt-1">Tambahkan kendaraan pertama pelanggan ini</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {kendaraanList.map((kendaraan) => {
                      const nonaktif = isKendaraanNonaktif(kendaraan);
                      return (
                      <div key={kendaraan.id} className={`border rounded-xl p-4 transition-colors ${nonaktif ? 'border-amber-200 bg-amber-50/50 opacity-80' : 'border-gray-200 bg-gray-50 hover:bg-gray-100'}`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2 flex-wrap">
                              <span className={`inline-block font-mono text-sm font-bold px-3 py-1 rounded-lg tracking-wide ${nonaktif ? 'bg-gray-400 text-white' : 'bg-blue-600 text-white'}`}>
                                {kendaraan.nomor_polisi || '-'}
                              </span>
                              {nonaktif && (
                                <span className="inline-block bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-0.5 rounded-full border border-amber-200">
                                  Nonaktif
                                </span>
                              )}
                              <span className={`font-semibold ${nonaktif ? 'text-gray-500' : 'text-gray-700'}`}>
                                {kendaraan.merk || ''} {kendaraan.tipe || ''} {kendaraan.tahun}
                              </span>
                            </div>
                            {nonaktif && (
                              <p className="text-xs text-amber-700 mb-2">
                                Kendaraan dinonaktifkan karena memiliki riwayat servis ({kendaraan.counter_servis}x).
                              </p>
                            )}
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1 text-xs text-gray-600">
                              {kendaraan.warna && (
                                <div><span className="text-gray-400">Warna:</span> {kendaraan.warna}</div>
                              )}
                              <div><span className="text-gray-400">KM:</span> {kendaraan.kilometer_terakhir?.toLocaleString('id-ID') || '0'} km</div>
                              {kendaraan.nomor_rangka && (
                                <div className="md:col-span-2"><span className="text-gray-400">No. Rangka:</span> <span className="font-mono">{kendaraan.nomor_rangka}</span></div>
                              )}
                              {kendaraan.nomor_mesin && (
                                <div className="md:col-span-2"><span className="text-gray-400">No. Mesin:</span> <span className="font-mono">{kendaraan.nomor_mesin}</span></div>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-1 ml-3">
                            {nonaktif ? (
                              canUpdate && (
                                <button
                                  onClick={() => handleActivateKendaraan(kendaraan)}
                                  disabled={isLoadingKendaraan}
                                  className="px-3 py-1.5 text-xs font-semibold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 rounded-lg transition-colors disabled:opacity-50"
                                  title="Aktifkan Kembali"
                                >
                                  Aktifkan Kembali
                                </button>
                              )
                            ) : (
                              <>
                                {canUpdate && (
                                  <button
                                    onClick={() => handleEditKendaraan(kendaraan)}
                                    className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                                    title="Edit Kendaraan"
                                  >
                                    <PencilIcon className="w-4 h-4" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    onClick={() => handleDeleteKendaraan(kendaraan)}
                                    disabled={isLoadingKendaraan}
                                    className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50"
                                    title={((kendaraan.counter_servis ?? 0) > 0) ? 'Nonaktifkan Kendaraan' : 'Hapus Kendaraan'}
                                  >
                                    <TrashIcon className="w-4 h-4" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );})}
                  </div>
                )}

                {kendaraanList.some(isKendaraanNonaktif) && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 flex items-start gap-2">
                    <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>
                      {kendaraanList.filter(isKendaraanNonaktif).length} kendaraan dinonaktifkan karena memiliki riwayat servis.
                      Kendaraan nonaktif tidak muncul saat membuat transaksi, tetapi dapat diaktifkan kembali.
                    </span>
                  </div>
                )}

                {/* Form Tambah / Edit Kendaraan */}
                {showKendaraanForm && (
                  <div className="border border-indigo-200 rounded-xl p-5 bg-indigo-50">
                    <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                      <svg className="w-4 h-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                      {editingKendaraan ? 'Edit Kendaraan' : 'Tambah Kendaraan Baru'}
                    </h3>

                    <form onSubmit={handleSubmitKendaraan} className="space-y-4">
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Merk &amp; Tipe Kendaraan *</label>
                        <select
                          required
                          className="input-field w-full"
                          value={kendaraanFormData.daftar_kendaraan_id}
                          onChange={(e) => setKendaraanFormData(p => ({ ...p, daftar_kendaraan_id: e.target.value }))}
                        >
                          <option value="">Pilih Kendaraan</option>
                          {daftarKendaraan.map((v) => (
                            <option key={v.id} value={v.id}>{v.merk} - {v.tipe}</option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Nomor Polisi (Plat) *</label>
                          <input
                            type="text"
                            required
                            className="input-field font-mono uppercase"
                            placeholder="B 1234 ABC"
                            value={kendaraanFormData.nomor_polisi}
                            onChange={(e) => setKendaraanFormData(p => ({ ...p, nomor_polisi: e.target.value.toUpperCase() }))}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Warna</label>
                          <input
                            type="text"
                            className="input-field"
                            placeholder="Hitam"
                            value={kendaraanFormData.warna}
                            onChange={(e) => setKendaraanFormData(p => ({ ...p, warna: e.target.value }))}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Tahun</label>
                          <input
                            type="number"
                            className="input-field"
                            placeholder="2022"
                            min={1990}
                            max={new Date().getFullYear() + 1}
                            value={kendaraanFormData.tahun}
                            onChange={(e) => setKendaraanFormData(p => ({ ...p, tahun: Number(e.target.value) }))}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Kilometer Terakhir</label>
                          <input
                            type="number"
                            className="input-field"
                            placeholder="15000"
                            min={0}
                            value={kendaraanFormData.kilometer_terakhir}
                            onChange={(e) => setKendaraanFormData(p => ({ ...p, kilometer_terakhir: Number(e.target.value) }))}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Nomor Rangka</label>
                          <input
                            type="text"
                            className="input-field font-mono"
                            placeholder="MH1..."
                            value={kendaraanFormData.nomor_rangka}
                            onChange={(e) => setKendaraanFormData(p => ({ ...p, nomor_rangka: e.target.value }))}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Nomor Mesin</label>
                          <input
                            type="text"
                            className="input-field font-mono"
                            placeholder="JFB1..."
                            value={kendaraanFormData.nomor_mesin}
                            onChange={(e) => setKendaraanFormData(p => ({ ...p, nomor_mesin: e.target.value }))}
                          />
                        </div>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <button
                          type="button"
                          onClick={resetKendaraanForm}
                          className="btn-secondary flex-1"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={isLoadingKendaraan}
                          className="btn-primary flex-1 disabled:opacity-50"
                        >
                          {isLoadingKendaraan ? 'Menyimpan...' : editingKendaraan ? 'Perbarui' : 'Simpan Kendaraan'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Tombol Tambah Kendaraan */}
                {!showKendaraanForm && canUpdate && (
                  <button
                    onClick={() => { setShowKendaraanForm(true); setEditingKendaraan(null); resetKendaraanForm(); setShowKendaraanForm(true); }}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50 rounded-xl text-sm font-medium transition-colors"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Tambah Kendaraan Baru
                  </button>
                )}
              </div>

              <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
                <div className="flex justify-end">
                  <button onClick={closeKendaraanModal} className="btn-secondary">
                    Tutup
                  </button>
                </div>
              </div>
          </Modal>
        )}

        {/* ── Modal Riwayat Service (Fresh & Modern) ── */}
        {showRiwayatModal && selectedPelangganRiwayat && (
          <Modal
            open
            onClose={closeRiwayatModal}
            bare
            ariaLabel="Riwayat Service"
            contentClassName="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col"
          >
              {/* Header */}
              <div className="bg-gradient-to-br from-emerald-600 to-teal-600 text-white px-6 pt-5 pb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">
                      Riwayat Service
                    </span>
                    <h2 className="text-2xl font-bold mt-1">{selectedPelangganRiwayat.nama_pelanggan}</h2>
                    <p className="text-sm text-emerald-100/90 mt-0.5">
                      {selectedPelangganRiwayat.no_hp}
                    </p>
                  </div>
                  <button
                    onClick={closeRiwayatModal}
                    className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Filter Bar */}
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-6 relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Cari kode transaksi / keluhan..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg text-sm bg-white text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white/60"
                      value={riwayatSearchInput}
                      onChange={(e) => setRiwayatSearchInput(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="date"
                      className="w-full px-3 py-2 rounded-lg text-sm bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-white/60"
                      value={riwayatStartDate}
                      onChange={(e) => setRiwayatStartDate(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="date"
                      className="w-full px-3 py-2 rounded-lg text-sm bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-white/60"
                      value={riwayatEndDate}
                      onChange={(e) => setRiwayatEndDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 bg-gray-50">
                {isLoadingRiwayat ? (
                  <div className="text-center py-12">
                    <div className="loading-spinner mx-auto mb-4"></div>
                    <p className="text-gray-600 text-sm">Memuat riwayat transaksi...</p>
                  </div>
                ) : riwayatTransaksi.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">
                    <DocumentTextIcon className="h-14 w-14 mx-auto mb-3 text-gray-300" />
                    <p className="text-sm">
                      {riwayatSearch || riwayatStartDate || riwayatEndDate
                        ? 'Tidak ada riwayat yang cocok dengan filter'
                        : 'Belum ada riwayat service untuk pelanggan ini'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {riwayatTransaksi.map((transaksi) => (
                      <div
                        key={transaksi.id}
                        className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-gray-900 font-mono text-sm">{transaksi.kode_transaksi}</h3>
                              {transaksi.nomor_polisi && (
                                <span className="inline-flex items-center bg-blue-50 text-blue-700 text-[11px] font-mono font-semibold px-2 py-0.5 rounded">
                                  {transaksi.nomor_polisi}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-500 mt-1">
                              {transaksi.tanggal_transaksi
                                ? new Date(transaksi.tanggal_transaksi).toLocaleDateString('id-ID', {
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                  })
                                : '-'}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <div className="flex gap-1 flex-wrap justify-end">
                              {transaksi.status_servis && <StatusBadge status={transaksi.status_servis} />}
                              {transaksi.status_pembayaran && <StatusBadge status={transaksi.status_pembayaran} />}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-3 border-t border-gray-100">
                          <div>
                            <p className="text-gray-400 mb-0.5">Jenis</p>
                            <p className="text-gray-700 font-medium">{transaksi.jenis_transaksi}</p>
                          </div>
                          <div>
                            <p className="text-gray-400 mb-0.5">Total Biaya</p>
                            <p className="text-gray-900 font-bold">{formatCurrency(transaksi.total_biaya)}</p>
                          </div>
                          {transaksi.metode_bayar && (
                            <div>
                              <p className="text-gray-400 mb-0.5">Metode Bayar</p>
                              <p className="text-gray-700">{transaksi.metode_bayar}</p>
                            </div>
                          )}
                        </div>

                        {transaksi.keluhan && (
                          <div className="mt-3 p-2.5 bg-amber-50 border border-amber-100 rounded-lg">
                            <p className="text-[11px] font-semibold text-amber-700 mb-0.5">Keluhan</p>
                            <p className="text-xs text-amber-900">{transaksi.keluhan}</p>
                          </div>
                        )}

                        <div className="mt-3 flex justify-end">
                          <button
                            onClick={() => handleShowDetail(transaksi.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                          >
                            <DocumentTextIcon className="h-3.5 w-3.5" />
                            Lihat Detail
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer / Pagination */}
              <div className="border-t border-gray-200 bg-white px-6 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-500">
                    Halaman {riwayatPagination.currentPage} dari {riwayatPagination.totalPages}
                    {' '}({riwayatPagination.totalItems} transaksi)
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => selectedPelangganRiwayat && loadRiwayat(selectedPelangganRiwayat.id, riwayatPagination.currentPage - 1)}
                      disabled={!riwayatPagination.hasPrevious || isLoadingRiwayat}
                      className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                      ← Prev
                    </button>
                    <button
                      onClick={() => selectedPelangganRiwayat && loadRiwayat(selectedPelangganRiwayat.id, riwayatPagination.currentPage + 1)}
                      disabled={!riwayatPagination.hasNext || isLoadingRiwayat}
                      className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                      Next →
                    </button>
                    <button onClick={closeRiwayatModal} className="btn-secondary text-xs px-4 py-1.5">
                      Tutup
                    </button>
                  </div>
                </div>
              </div>
          </Modal>
        )}

        {/* ── Modal Detail Histori Service ── */}
        {showDetailModal && (
          <Modal
            open
            onClose={closeDetailModal}
            bare
            ariaLabel="Detail Histori Service"
            contentClassName="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col"
          >
              {/* Header */}
              <div className="bg-gradient-to-br from-indigo-600 to-purple-600 text-white px-6 pt-5 pb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-widest font-semibold opacity-80">
                      Detail Riwayat Service
                    </span>
                    <h2 className="text-2xl font-bold mt-1 font-mono">
                      {detailData?.kode_transaksi ?? '...'}
                    </h2>
                    {detailData?.tanggal_servis && (
                      <p className="text-sm text-indigo-100/90 mt-0.5">
                        {new Date(detailData.tanggal_servis).toLocaleString('id-ID', {
                          day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
                        })}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={closeDetailModal}
                    className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {isLoadingDetail ? (
                  <div className="text-center py-12">
                    <div className="loading-spinner mx-auto mb-4"></div>
                    <p className="text-gray-600 text-sm">Memuat detail transaksi...</p>
                  </div>
                ) : detailError ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {detailError}
                  </div>
                ) : detailData ? (
                  <div className="space-y-5">
                    {/* Info Kendaraan */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-[11px] text-gray-500 uppercase font-semibold">No. Polisi</p>
                        <p className="text-sm font-mono font-bold text-gray-900 mt-1">{detailData.nomor_polisi || '-'}</p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-[11px] text-gray-500 uppercase font-semibold">Kendaraan</p>
                        <p className="text-sm font-semibold text-gray-900 mt-1">
                          {[detailData.merk_kendaraan, detailData.tipe_kendaraan].filter(Boolean).join(' ') || '-'}
                        </p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-[11px] text-gray-500 uppercase font-semibold">KM Servis</p>
                        <p className="text-sm font-semibold text-gray-900 mt-1">
                          {detailData.km_servis?.toLocaleString('id-ID') ?? '-'}
                        </p>
                      </div>
                      <div className="bg-gray-50 rounded-lg p-3">
                        <p className="text-[11px] text-gray-500 uppercase font-semibold">Status</p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {detailData.status_servis && <StatusBadge status={detailData.status_servis} />}
                          {detailData.status_pembayaran && <StatusBadge status={detailData.status_pembayaran} />}
                        </div>
                      </div>
                    </div>

                    {/* Keluhan */}
                    {detailData.keluhan && (
                      <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg">
                        <p className="text-xs font-semibold text-amber-700 mb-1">Keluhan</p>
                        <p className="text-sm text-amber-900">{detailData.keluhan}</p>
                      </div>
                    )}

                    {/* Layanan */}
                    <div>
                      <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-2">
                        <span className="w-1 h-4 bg-indigo-600 rounded"></span>
                        Layanan ({detailData.transaksi_layanan.length})
                      </h3>
                      {detailData.transaksi_layanan.length === 0 ? (
                        <p className="text-xs text-gray-400 italic py-2">Tidak ada layanan</p>
                      ) : (
                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                          <table className="min-w-full text-sm">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-600 uppercase">Layanan</th>
                                <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-600 uppercase">Mekanik</th>
                                <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-600 uppercase">Harga</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {detailData.transaksi_layanan.map((l) => (
                                <tr key={l.id} className="hover:bg-gray-50">
                                  <td className="px-3 py-2 text-gray-800">
                                    {l.nama_layanan || '-'}
                                    {l.keterangan && (
                                      <p className="text-[11px] text-gray-400 italic">{l.keterangan}</p>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-gray-600">{l.nama_mekanik || '-'}</td>
                                  <td className="px-3 py-2 text-right font-mono text-gray-900">
                                    {formatCurrency(Number(l.harga_layanan ?? 0))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Barang */}
                    <div>
                      <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-2">
                        <span className="w-1 h-4 bg-purple-600 rounded"></span>
                        Barang ({detailData.transaksi_barang.length})
                      </h3>
                      {detailData.transaksi_barang.length === 0 ? (
                        <p className="text-xs text-gray-400 italic py-2">Tidak ada barang</p>
                      ) : (
                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                          <table className="min-w-full text-sm">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-600 uppercase">Barang</th>
                                <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-600 uppercase">Qty</th>
                                <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-600 uppercase">Harga</th>
                                <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-600 uppercase">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {detailData.transaksi_barang.map((b) => (
                                <tr key={b.id} className="hover:bg-gray-50">
                                  <td className="px-3 py-2 text-gray-800">
                                    {b.nama_barang || '-'}
                                    {b.kode_barang && (
                                      <p className="text-[11px] text-gray-400 font-mono">{b.kode_barang}</p>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-center text-gray-700">
                                    {b.jumlah} {b.satuan || ''}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-gray-600">
                                    {formatCurrency(Number(b.harga_satuan ?? 0))}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-gray-900 font-semibold">
                                    {formatCurrency(Number(b.subtotal ?? 0))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Summary */}
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-4 space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal Layanan</span>
                        <span className="font-mono text-gray-800">{formatCurrency(Number(detailData.subtotal_layanan ?? 0))}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal Barang</span>
                        <span className="font-mono text-gray-800">{formatCurrency(Number(detailData.subtotal_barang ?? 0))}</span>
                      </div>
                      {(Number(detailData.diskon ?? 0) > 0 || Number(detailData.diskon_persen ?? 0) > 0) && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Diskon ({detailData.diskon_persen ?? 0}%)</span>
                          <span className="font-mono text-red-600">- {formatCurrency(Number(detailData.diskon ?? 0))}</span>
                        </div>
                      )}
                      {Number(detailData.nominal_promo ?? 0) > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600 flex flex-col">
                            <span>Promo</span>
                            {detailData.promo_nama && (
                              <span className="text-[11px] text-emerald-600">
                                {detailData.promo_nama}{detailData.promo_kode ? ` · ${detailData.promo_kode}` : ''}
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-emerald-600">- {formatCurrency(Number(detailData.nominal_promo ?? 0))}</span>
                        </div>
                      )}
                      {(Number(detailData.nilai_pajak ?? 0) > 0 || Number(detailData.pajak_persen ?? 0) > 0) && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Pajak ({detailData.pajak_persen ?? 0}%)</span>
                          <span className="font-mono text-gray-800">{formatCurrency(Number(detailData.nilai_pajak ?? 0))}</span>
                        </div>
                      )}
                      {Number(detailData.fee_platform ?? 0) > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Fee Platform</span>
                          <span className="font-mono text-gray-800">{formatCurrency(Number(detailData.fee_platform ?? 0))}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Total Biaya</span>
                        <span className="font-mono text-gray-800">{formatCurrency(Number(detailData.total_biaya ?? 0))}</span>
                      </div>
                      {Number(detailData.pembulatan ?? 0) !== 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500 italic">Pembulatan</span>
                          <span className="font-mono text-gray-500 italic">{formatCurrency(Number(detailData.pembulatan ?? 0))}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 mt-1 border-t border-gray-300">
                        <span className="text-gray-900 font-semibold">Grand Total</span>
                        <span className="font-mono text-gray-900 font-bold">{formatCurrency(Number(detailData.final_total_biaya ?? detailData.total_biaya ?? 0))}</span>
                      </div>
                      {(detailData.metode_bayar || Number(detailData.nominal_diterima ?? 0) > 0 || Number(detailData.kembalian ?? 0) > 0) && (
                        <div className="pt-2 mt-1 border-t border-gray-200 space-y-1">
                          {detailData.metode_bayar && (
                            <div className="flex justify-between text-[11px]">
                              <span className="text-gray-500">Metode Bayar</span>
                              <span className="font-semibold text-gray-700 uppercase">{detailData.metode_bayar}</span>
                            </div>
                          )}
                          {Number(detailData.nominal_diterima ?? 0) > 0 && (
                            <div className="flex justify-between text-[11px]">
                              <span className="text-gray-500">Nominal Diterima</span>
                              <span className="font-mono font-semibold text-gray-700">{formatCurrency(Number(detailData.nominal_diterima ?? 0))}</span>
                            </div>
                          )}
                          {Number(detailData.kembalian ?? 0) > 0 && (
                            <div className="flex justify-between text-[11px]">
                              <span className="text-gray-500">Kembalian</span>
                              <span className="font-mono font-semibold text-gray-700">{formatCurrency(Number(detailData.kembalian ?? 0))}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Footer */}
              <div className="border-t border-gray-200 bg-gray-50 px-6 py-3">
                <div className="flex justify-end">
                  <button onClick={closeDetailModal} className="btn-secondary text-sm">
                    Tutup
                  </button>
                </div>
              </div>
          </Modal>
        )}
      </Layout>
    </ProtectedRoute>
  );
}