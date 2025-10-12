'use client';

import { useState, useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { returApi, transaksiApi, transaksiBarangApi, barangApi } from '@/lib/api';
import { 
  Retur, 
  ReturFilter, 
  StatusRetur, 
  JenisRetur,
  CreateReturRequest,
  KondisiBarang,
  ReturWithDetails,
  getStatusReturLabel,
  getJenisReturLabel,
  getStatusReturColor,
  getKondisiBarangLabel,
  getKondisiBarangColor
} from '@/types/retur';
import { Transaksi, TransaksiBarang } from '@/types/transaksi';
import Link from 'next/link';

interface ReturResponse {
  status: boolean;
  message: string;
  data: Retur[];
  pagination?: {
    current_page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

interface TransaksiResponse {
  status: boolean;
  message: string;
  data: Transaksi & {
    transaksi_barang: TransaksiBarang[];
  };
}

interface BarangResponse {
  status: boolean;
  message: string;
  data: any[];
}

interface TransaksiBarangData {
  id: number;
  kode_transaksi_barang: string;
  id_merchant: number;
  id_pelanggan: number;
  nama_pelanggan: string;
  tanggal_transaksi: string;
  subtotal_barang: number;
  diskon: number;
  diskon_persen: number;
  tarif_layanan: number;
  nilai_tarif_layanan: number;
  pajak: number;
  nilai_pajak: number;
  total_sebelum_bulat: number;
  total_bayar: number;
  selisih_pembulatan: number;
  metode_bayar: string;
  nominal_diterima: number;
  kembalian: number;
  status_transaksi: string;
  keterangan: string;
  created_at: string;
  updated_at: string;
  transaksi_barang: TransaksiBarang[];
}

interface TransaksiBarangResponse {
  status: boolean;
  message: string;
  data: TransaksiBarangData;
}

interface ReturDetailResponse {
  status: boolean;
  message: string;
  data: ReturWithDetails;
}

// Enum untuk metode retur
enum MetodeRetur {
  MANUAL = 'manual',
  TRANSAKSI_SERVICE = 'transaksi_service', 
  TRANSAKSI_BARANG = 'transaksi_barang'
}

export default function ReturPage() {
  const [retur, setRetur] = useState<Retur[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    current_page: 1,
    per_page: 10,
    total: 0,
    total_pages: 0
  });
  
  const [filter, setFilter] = useState<ReturFilter>({
    page: 1,
    limit: 10,
    status: '',
    jenis_retur: '',
    tanggal_dari: '',
    tanggal_sampai: '',
    search: ''
  });

  // State untuk form popup retur
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [metodeRetur, setMetodeRetur] = useState<MetodeRetur>(MetodeRetur.TRANSAKSI_SERVICE);
  const [transaksi, setTransaksi] = useState<(Transaksi & { transaksi_barang: TransaksiBarang[] }) | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [transaksiId, setTransaksiId] = useState<string>('');
  const [searchingTransaksi, setSearchingTransaksi] = useState(false);
  
  // State untuk retur manual
  const [barangList, setBarangList] = useState<any[]>([]);
  const [loadingBarang, setLoadingBarang] = useState(false);
  const [manualBarangRetur, setManualBarangRetur] = useState<any[]>([]);
  
  // State untuk search barang
  const [searchBarang, setSearchBarang] = useState<{[key: number]: string}>({});
  const [showDropdown, setShowDropdown] = useState<{[key: number]: boolean}>({});
  const [filteredBarangList, setFilteredBarangList] = useState<{[key: number]: any[]}>({});
  
  const [formData, setFormData] = useState<CreateReturRequest>({
    id_transaksi: 0,
    jenis_retur: JenisRetur.BARANG,
    alasan_retur: '',
    metode_retur: '',
    catatan_retur: '',
    metode_pengembalian: 'tunai',
    total_retur_uang: 0,
    barang_retur: []
  });

  // State untuk laporan retur
  const [showLaporanModal, setShowLaporanModal] = useState(false);
  const [laporanData, setLaporanData] = useState<any>(null);
  const [loadingLaporan, setLoadingLaporan] = useState(false);
  const [laporanFilter, setLaporanFilter] = useState({
    tanggal_dari: '',
    tanggal_sampai: ''
  });

  // State untuk modal detail retur
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedReturDetail, setSelectedReturDetail] = useState<ReturWithDetails | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const fetchRetur = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        ...filter,
        status: filter.status || undefined,
        jenis_retur: filter.jenis_retur || undefined,
        tanggal_dari: filter.tanggal_dari || undefined,
        tanggal_sampai: filter.tanggal_sampai || undefined,
        search: filter.search || undefined
      };
      
      const response = await returApi.getAll(params) as ReturResponse;
      
      if (response.status) {
        setRetur(response.data || []);
        if (response.pagination) {
          setPagination(response.pagination);
        }
      } else {
        setError(response.message || 'Gagal memuat data retur');
      }
    } catch (err) {
      console.error('Error fetching retur:', err);
      setError('Terjadi kesalahan saat memuat data retur');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRetur();
  }, [filter]);

  // Fungsi untuk fetch detail retur
  const fetchReturDetail = async (id: number) => {
    try {
      setLoadingDetail(true);
      setDetailError(null);
      
      const response = await returApi.getById(id) as ReturDetailResponse;
      
      if (response.status) {
        setSelectedReturDetail(response.data);
        setShowDetailModal(true);
      } else {
        setDetailError(response.message || 'Gagal memuat detail retur');
      }
    } catch (err) {
      console.error('Error fetching retur detail:', err);
      setDetailError('Terjadi kesalahan saat memuat detail retur');
    } finally {
      setLoadingDetail(false);
    }
  };

  // Fungsi untuk menutup modal detail
  const closeDetailModal = () => {
    setShowDetailModal(false);
    setSelectedReturDetail(null);
    setDetailError(null);
  };



  // Fungsi untuk mengambil data barang untuk retur manual
   const fetchBarang = async () => {
     try {
       setLoadingBarang(true);
       const response = await barangApi.getAll() as BarangResponse;
       
       if (response.status) {
         setBarangList(response.data || []);
       } else {
         setFormError('Gagal memuat data barang');
       }
     } catch (err) {
       console.error('Error fetching barang:', err);
       setFormError('Terjadi kesalahan saat memuat data barang');
     } finally {
       setLoadingBarang(false);
     }
   };

   // Fungsi untuk pencarian transaksi service
   const fetchTransaksiService = async (kode?: string) => {
     const targetKode = kode || transaksiId;
     if (!targetKode || targetKode.trim() === '') {
       setFormError('Masukkan Kode Transaksi terlebih dahulu');
       return;
     }

     try {
       setSearchingTransaksi(true);
       setFormError(null);
       setTransaksi(null);
       
       const response = await transaksiApi.searchByKode(targetKode.trim()) as TransaksiResponse;
       
       if (response.status) {
         const validStatuses = ['paid', 'selesai', 'completed'];
         if (!validStatuses.includes(response.data.status_transaksi)) {
           setFormError(`Hanya transaksi dengan status selesai/dibayar yang dapat diretur. Status saat ini: ${response.data.status_transaksi}`);
           return;
         }
         
         setTransaksi(response.data);
         setFormData(prev => ({
           ...prev,
           id_transaksi: response.data.id,
           barang_retur: response.data.transaksi_barang.map(item => ({
             id_barang: item.id_barang,
             jumlah_retur: 0,
             kondisi_barang: KondisiBarang.BAIK,
             keterangan: ''
           }))
         }));
       } else {
         setFormError(response.message || 'Transaksi tidak ditemukan');
       }
     } catch (err) {
       console.error('Error fetching transaksi:', err);
       setFormError('Terjadi kesalahan saat mencari transaksi');
     } finally {
       setSearchingTransaksi(false);
     }
   };

   // Fungsi untuk pencarian transaksi barang
    const fetchTransaksiBarang = async (kode?: string) => {
      const targetKode = kode || transaksiId;
      if (!targetKode || targetKode.trim() === '') {
        setFormError('Masukkan Kode Transaksi Barang terlebih dahulu');
        return;
      }

      try {
        setSearchingTransaksi(true);
        setFormError(null);
        setTransaksi(null);
        
        const response = await transaksiBarangApi.searchByKode(targetKode.trim()) as TransaksiBarangResponse;
        
        if (response.status) {
          const validStatuses = ['paid', 'selesai', 'completed'];
          if (!validStatuses.includes(response.data.status_transaksi)) {
            setFormError(`Hanya transaksi dengan status selesai/dibayar yang dapat diretur. Status saat ini: ${response.data.status_transaksi}`);
            return;
          }
          
          // Convert TransaksiBarangData to format compatible with UI
          const convertedTransaksi = {
            id: response.data.id,
            id_merchant: response.data.id_merchant,
            kode_transaksi_barang: response.data.kode_transaksi_barang,
            nama_pelanggan: response.data.nama_pelanggan,
            total_harga: response.data.total_bayar, // Map total_bayar to total_harga for compatibility
            total_bayar: response.data.total_bayar,
            status_transaksi: response.data.status_transaksi,
            tanggal_transaksi: response.data.tanggal_transaksi,
            transaksi_barang: response.data.transaksi_barang || []
          };
          
          setTransaksi(convertedTransaksi);
          setFormData(prev => ({
            ...prev,
            id_transaksi: response.data.id,
            barang_retur: response.data.transaksi_barang?.map(item => ({
              id_barang: item.id_barang,
              jumlah_retur: 0,
              kondisi_barang: KondisiBarang.BAIK,
              keterangan: ''
            })) || []
          }));
        } else {
          setFormError(response.message || 'Transaksi tidak ditemukan');
        }
      } catch (err) {
        console.error('Error fetching transaksi barang:', err);
        setFormError('Terjadi kesalahan saat mencari transaksi');
      } finally {
        setSearchingTransaksi(false);
      }
    };

    const handleSearchTransaksi = () => {
      if (metodeRetur === MetodeRetur.TRANSAKSI_SERVICE) {
        fetchTransaksiService();
      } else if (metodeRetur === MetodeRetur.TRANSAKSI_BARANG) {
        fetchTransaksiBarang();
      }
    };

  // Fungsi untuk menambah barang manual
   const handleAddManualBarang = () => {
     const newIndex = manualBarangRetur.length;
     setManualBarangRetur(prev => [...prev, {
       id_barang: 0,
       nama_barang: '',
       jumlah_retur: 1,
       harga_satuan: 0,
       kondisi_barang: KondisiBarang.BAIK,
       keterangan: ''
     }]);
     
     // Initialize search states for new item
     setSearchBarang(prev => ({ ...prev, [newIndex]: '' }));
     setShowDropdown(prev => ({ ...prev, [newIndex]: false }));
     setFilteredBarangList(prev => ({ ...prev, [newIndex]: barangList }));
   };

   // Fungsi untuk menghapus barang manual
   const handleRemoveManualBarang = (index: number) => {
     setManualBarangRetur(prev => prev.filter((_, i) => i !== index));
     
     // Clean up search states
     setSearchBarang(prev => {
       const newState = { ...prev };
       delete newState[index];
       // Reindex remaining items
       const reindexed: {[key: number]: string} = {};
       Object.keys(newState).forEach(key => {
         const keyNum = Number(key);
         if (keyNum > index) {
           reindexed[keyNum - 1] = newState[keyNum];
         } else {
           reindexed[keyNum] = newState[keyNum];
         }
       });
       return reindexed;
     });
     
     setShowDropdown(prev => {
       const newState = { ...prev };
       delete newState[index];
       const reindexed: {[key: number]: boolean} = {};
       Object.keys(newState).forEach(key => {
         const keyNum = Number(key);
         if (keyNum > index) {
           reindexed[keyNum - 1] = newState[keyNum];
         } else {
           reindexed[keyNum] = newState[keyNum];
         }
       });
       return reindexed;
     });
     
     setFilteredBarangList(prev => {
       const newState = { ...prev };
       delete newState[index];
       const reindexed: {[key: number]: any[]} = {};
       Object.keys(newState).forEach(key => {
         const keyNum = Number(key);
         if (keyNum > index) {
           reindexed[keyNum - 1] = newState[keyNum];
         } else {
           reindexed[keyNum] = newState[keyNum];
         }
       });
       return reindexed;
     });
   };

   // Fungsi untuk mengubah data barang manual
   const handleManualBarangChange = (index: number, field: string, value: any) => {
     setManualBarangRetur(prev => prev.map((item, i) => 
       i === index ? { ...item, [field]: value } : item
     ));
   };

   // Fungsi untuk handle search barang
   const handleSearchBarang = (index: number, searchTerm: string) => {
     setSearchBarang(prev => ({ ...prev, [index]: searchTerm }));
     
     if (searchTerm.trim() === '') {
       setFilteredBarangList(prev => ({ ...prev, [index]: barangList }));
     } else {
       const filtered = barangList.filter(barang => 
         barang.nama_barang.toLowerCase().includes(searchTerm.toLowerCase()) ||
         barang.kode_barang?.toLowerCase().includes(searchTerm.toLowerCase())
       );
       setFilteredBarangList(prev => ({ ...prev, [index]: filtered }));
     }
     setShowDropdown(prev => ({ ...prev, [index]: true }));
   };

   // Fungsi untuk select barang dari dropdown
   const handleSelectBarang = (index: number, barang: any) => {
     handleManualBarangChange(index, 'id_barang', barang.id);
     handleManualBarangChange(index, 'nama_barang', barang.nama_barang);
     handleManualBarangChange(index, 'harga_satuan', barang.harga_jual);
     setSearchBarang(prev => ({ ...prev, [index]: barang.nama_barang }));
     setShowDropdown(prev => ({ ...prev, [index]: false }));
   };

   // Fungsi untuk initialize filtered list saat barang list berubah
   useEffect(() => {
     if (barangList.length > 0) {
       const initialFiltered: {[key: number]: any[]} = {};
       manualBarangRetur.forEach((_, index) => {
         initialFiltered[index] = barangList;
       });
       setFilteredBarangList(initialFiltered);
     }
   }, [barangList, manualBarangRetur.length]);

   // Handle click outside to close dropdown
   useEffect(() => {
     const handleClickOutside = (event: MouseEvent) => {
       const target = event.target as HTMLElement;
       if (!target.closest('.search-dropdown-container')) {
         setShowDropdown({});
       }
     };

     document.addEventListener('mousedown', handleClickOutside);
     return () => {
       document.removeEventListener('mousedown', handleClickOutside);
     };
   }, []);

   // Fungsi untuk mengubah metode retur
   const handleMetodeReturChange = (metode: MetodeRetur) => {
     setMetodeRetur(metode);
     setTransaksi(null);
     setTransaksiId('');
     setFormError(null);
     setFormData({
       jenis_retur: JenisRetur.BARANG,
       alasan_retur: '',
       catatan_retur: '',
       metode_retur: '',
       metode_pengembalian: '',
       id_transaksi: 0,
       total_retur_uang: 0,
       barang_retur: []
     });
     setManualBarangRetur([]);

     // Load barang data for manual returns
     if (metode === MetodeRetur.MANUAL) {
       fetchBarang();
     }
   };

   // Fungsi untuk mengubah metode retur (using the enhanced version)
   const handleMetodeReturChangeEnhanced = (metode: MetodeRetur) => {
     setMetodeRetur(metode);
     setTransaksi(null);
     setTransaksiId('');
     setFormError(null);
     setFormData({
       jenis_retur: JenisRetur.BARANG,
       alasan_retur: '',
       catatan_retur: '',
       metode_retur: metode,
       metode_pengembalian: '',
       id_transaksi: 0,
       total_retur_uang: 0,
       barang_retur: []
     });
     setManualBarangRetur([]);

     // Load barang data for manual returns
     if (metode === MetodeRetur.MANUAL) {
       fetchBarang();
     }
   };

  const handleInputChange = (field: keyof CreateReturRequest, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleBarangChange = (index: number, field: string, value: any) => {
    // Validasi khusus untuk jumlah_retur
    if (field === 'jumlah_retur' && transaksi && transaksi.transaksi_barang) {
      const maxJumlah = transaksi.transaksi_barang[index]?.jumlah || 0;
      const numericValue = Number(value);
      
      // Jika nilai melebihi maksimal, set ke maksimal
      if (numericValue > maxJumlah) {
        value = maxJumlah;
        // Tampilkan peringatan
        alert(`Jumlah retur tidak boleh melebihi jumlah beli (${maxJumlah})`);
      }
      
      // Jika nilai negatif, set ke 0
      if (numericValue < 0) {
        value = 0;
      }
    }
    
    setFormData(prev => ({
      ...prev,
      barang_retur: prev.barang_retur.map((item, i) => 
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  // Update validateForm untuk mendukung retur manual
  const validateFormEnhanced = (): string | null => {
    if (metodeRetur === MetodeRetur.MANUAL) {
      if (!formData.alasan_retur.trim()) {
        return 'Alasan retur harus diisi';
      }

      if (formData.alasan_retur.trim().length < 10) {
        return 'Alasan retur minimal 10 karakter';
      }

      if (!formData.jenis_retur) {
        return 'Jenis retur harus dipilih';
      }

      if (!formData.metode_pengembalian.trim()) {
        return 'Metode pengembalian harus diisi';
      }

      if (formData.jenis_retur === JenisRetur.BARANG || formData.jenis_retur === JenisRetur.BARANG_UANG) {
        const hasBarangRetur = manualBarangRetur.some(item => item.jumlah_retur > 0);
        if (!hasBarangRetur) {
          return 'Minimal harus ada satu barang yang diretur';
        }

        for (let i = 0; i < manualBarangRetur.length; i++) {
          const returBarang = manualBarangRetur[i];
          
          if (returBarang.jumlah_retur > 0) {
            if (!returBarang.id_barang) {
              return 'Barang harus dipilih';
            }
            
            if (returBarang.jumlah_retur <= 0) {
              return 'Jumlah retur harus lebih dari 0';
            }
            
            if (returBarang.harga_satuan <= 0) {
              return 'Harga satuan harus lebih dari 0';
            }
            
            if (!returBarang.kondisi_barang) {
              return 'Kondisi barang harus dipilih';
            }
          }
        }
      }

      if (formData.jenis_retur === JenisRetur.UANG || formData.jenis_retur === JenisRetur.BARANG_UANG) {
        if (formData.total_retur_uang <= 0) {
          return 'Total retur uang harus lebih dari 0';
        }
      }

      return null;
    } else {
      // Validasi untuk retur berdasarkan transaksi (existing logic)
      if (!transaksi) {
        return 'Transaksi harus dipilih terlebih dahulu';
      }

      if (!formData.alasan_retur.trim()) {
        return 'Alasan retur harus diisi';
      }

      if (formData.alasan_retur.trim().length < 10) {
        return 'Alasan retur minimal 10 karakter';
      }

      if (!formData.jenis_retur) {
        return 'Jenis retur harus dipilih';
      }

      if (!formData.metode_pengembalian.trim()) {
        return 'Metode pengembalian harus diisi';
      }

      if (formData.jenis_retur === JenisRetur.BARANG || formData.jenis_retur === JenisRetur.BARANG_UANG) {
        const hasBarangRetur = formData.barang_retur.some(item => item.jumlah_retur > 0);
        if (!hasBarangRetur) {
          return 'Minimal harus ada satu barang yang diretur';
        }

        for (let i = 0; i < formData.barang_retur.length; i++) {
          const returBarang = formData.barang_retur[i];
          const transaksiBarang = transaksi?.transaksi_barang[i];
          
          if (returBarang.jumlah_retur > 0 && transaksiBarang) {
            if (returBarang.jumlah_retur > transaksiBarang.jumlah) {
              return `Jumlah retur ${transaksiBarang.nama_barang} tidak boleh melebihi jumlah transaksi (${transaksiBarang.jumlah})`;
            }
            
            if (!returBarang.kondisi_barang) {
              return `Kondisi barang ${transaksiBarang.nama_barang} harus dipilih`;
            }
          }
        }
      }

      if (formData.jenis_retur === JenisRetur.UANG || formData.jenis_retur === JenisRetur.BARANG_UANG) {
        if (formData.total_retur_uang <= 0) {
          return 'Total retur uang harus lebih dari 0';
        }

        if (transaksi && formData.total_retur_uang > transaksi.total_bayar) {
          return 'Total retur uang tidak boleh melebihi total pembayaran';
        }
      }

      return null;
    }
  };

  const handleSubmitRetur = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const validationError = validateFormEnhanced();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError('');

    try {
      setSubmitting(true);
      
      let response;
      
      if (metodeRetur === MetodeRetur.MANUAL) {
        // Submit retur manual
        const filteredReturBarang = manualBarangRetur.filter(item => item.jumlah_retur > 0);
        const processedReturBarang = filteredReturBarang.map(item => ({
          id_barang: item.id_barang,
          nama_barang: item.nama_barang,
          jumlah_retur: item.jumlah_retur,
          harga_satuan: item.harga_satuan,
          kondisi_barang: item.kondisi_barang,
          keterangan: item.keterangan || ''
        }));
        
        const submitData = {
          jenis_retur: formData.jenis_retur,
          alasan_retur: formData.alasan_retur,
          catatan_retur: formData.catatan_retur,
          metode_pengembalian: formData.metode_pengembalian,
          total_retur_uang: formData.total_retur_uang,
          barang_retur: processedReturBarang
        };
        
        response = await returApi.createManual(submitData);
      } else {
        // Submit retur berdasarkan transaksi
        const filteredReturBarang = formData.barang_retur.filter(item => item.jumlah_retur > 0);
        const processedReturBarang = filteredReturBarang.map(item => ({
          ...item,
          keterangan: item.keterangan || ''
        }));
        
        const submitData = {
          ...formData,
          metode_retur : metodeRetur,
          barang_retur: processedReturBarang
        };
        
        response = await returApi.create(submitData);
      }
      
      if (response.status) {
        alert('Retur berhasil dibuat!');
        setShowCreateModal(false);
        resetForm();
        fetchRetur(); // Refresh data
      } else {
        setFormError(response.message || 'Gagal membuat retur. Silakan coba lagi.');
      }
    } catch (err: any) {
      console.error('Error creating retur:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Terjadi kesalahan saat membuat retur';
      setFormError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setTransaksi(null);
    setTransaksiId('');
    setFormError(null);
    setManualBarangRetur([]);
    setFormData({
      id_transaksi: 0,
      jenis_retur: JenisRetur.BARANG,
      alasan_retur: '',
      catatan_retur: '',
      metode_retur: '',
      metode_pengembalian: 'tunai',
      total_retur_uang: 0,
      barang_retur: []
    });
  };

  // Fungsi untuk laporan retur
  const fetchLaporan = async () => {
    if (!laporanFilter.tanggal_dari || !laporanFilter.tanggal_sampai) {
      alert('Tanggal dari dan tanggal sampai harus diisi');
      return;
    }

    try {
      setLoadingLaporan(true);
      const response = await returApi.getLaporan(laporanFilter);
      
      if (response.status) {
        setLaporanData(response.data);
      } else {
        alert(response.message || 'Gagal memuat laporan');
      }
    } catch (err) {
      console.error('Error fetching laporan:', err);
      alert('Terjadi kesalahan saat memuat laporan');
    } finally {
      setLoadingLaporan(false);
    }
  };

  const calculateTotalReturBarang = () => {
    if (!transaksi) return 0;
    
    return formData.barang_retur.reduce((total, returBarang, index) => {
      const transaksiBarang = transaksi.transaksi_barang[index];
      if (transaksiBarang && returBarang.jumlah_retur > 0) {
        return total + (returBarang.jumlah_retur * transaksiBarang.harga_jual);
      }
      return total;
    }, 0);
  };

  const handleFilterChange = (key: keyof ReturFilter, value: any) => {
    setFilter(prev => ({
      ...prev,
      [key]: value,
      page: key !== 'page' ? 1 : value // Reset ke halaman 1 jika bukan perubahan halaman
    }));
  };

  const handlePageChange = (page: number) => {
    handleFilterChange('page', page);
  };

  const handleApprove = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menyetujui retur ini?')) return;
    
    try {
      const response = await returApi.approve(id);
      if (response.status) {
        alert('Retur berhasil disetujui');
        fetchRetur();
      } else {
        alert(response.message || 'Gagal menyetujui retur');
      }
    } catch (err) {
      console.error('Error approving retur:', err);
      alert('Terjadi kesalahan saat menyetujui retur');
    }
  };

  const handleComplete = async (id: number) => {
    if (!confirm('Apakah Anda yakin ingin menyelesaikan retur ini? Stok barang akan dikembalikan.')) return;
    
    try {
      const response = await returApi.complete(id);
      if (response.status) {
        alert('Retur berhasil diselesaikan dan stok dikembalikan');
        fetchRetur();
      } else {
        alert(response.message || 'Gagal menyelesaikan retur');
      }
    } catch (err) {
      console.error('Error completing retur:', err);
      alert('Terjadi kesalahan saat menyelesaikan retur');
    }
  };

  const handleReject = async (id: number) => {
    const alasan = prompt('Masukkan alasan penolakan:');
    if (!alasan) return;
    
    try {
      const response = await returApi.reject(id, { alasan_reject: alasan });
      if (response.status) {
        alert('Retur berhasil ditolak');
        fetchRetur();
      } else {
        alert(response.message || 'Gagal menolak retur');
      }
    } catch (err) {
      console.error('Error rejecting retur:', err);
      alert('Terjadi kesalahan saat menolak retur');
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR'
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="p-6 max-w-7xl mx-auto">
          {/* Header Section */}
          <div className="bg-white p-6 rounded-lg shadow-sm mb-6 border border-gray-200">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">Manajemen Retur</h1>
                <p className="text-gray-600 text-sm">Kelola data retur barang dan refund uang</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                <button
                  onClick={() => setShowLaporanModal(true)}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2.5 rounded-lg font-medium transition-all duration-200 flex items-center justify-center shadow-sm hover:shadow-md"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Laporan
                </button>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg font-medium transition-all duration-200 flex items-center justify-center shadow-sm hover:shadow-md"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Tambah Retur
                </button>
              </div>
            </div>
          </div>

          {/* Filter Section */}
          <div className="bg-white p-6 rounded-lg shadow-sm mb-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center">
                <svg className="w-5 h-5 mr-2 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                Filter Data
              </h2>
              <button
                onClick={() => {
                  setFilter({
                    status: '',
                    jenis_retur: '',
                    tanggal_dari: '',
                    tanggal_sampai: '',
                    search: ''
                  });
                }}
                className="text-sm text-gray-500 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded-md transition-colors"
              >
                Reset Filter
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Status
                </label>
                <select
                  value={filter.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                >
                  <option value="">Semua Status</option>
                  <option value={StatusRetur.PENDING}>Menunggu Persetujuan</option>
                  <option value={StatusRetur.APPROVED}>Disetujui</option>
                  <option value={StatusRetur.COMPLETED}>Selesai</option>
                  <option value={StatusRetur.REJECTED}>Ditolak</option>
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Jenis Retur
                </label>
                <select
                  value={filter.jenis_retur}
                  onChange={(e) => handleFilterChange('jenis_retur', e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                >
                  <option value="">Semua Jenis</option>
                  <option value={JenisRetur.BARANG}>Retur Barang</option>
                  <option value={JenisRetur.UANG}>Refund Uang</option>
                  <option value={JenisRetur.BARANG_UANG}>Retur Barang + Uang</option>
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Tanggal Dari
                </label>
                <input
                  type="date"
                  value={filter.tanggal_dari}
                  onChange={(e) => handleFilterChange('tanggal_dari', e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                />
              </div>
              
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Tanggal Sampai
                </label>
                <input
                  type="date"
                  value={filter.tanggal_sampai}
                  onChange={(e) => handleFilterChange('tanggal_sampai', e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Pencarian (Kode Retur/Transaksi)
              </label>
              <div className="relative search-dropdown-container">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={filter.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  placeholder="Masukkan kode retur atau kode transaksi..."
                  className="w-full pl-10 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                />
              </div>
            </div>
          </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
          <button 
            onClick={fetchRetur}
            className="mt-2 text-red-600 hover:text-red-800 underline"
          >
            Coba Lagi
          </button>
        </div>
      ) : (
        <>
          {/* Table */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                      Kode Retur
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                      Transaksi
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                      Jenis
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-40">
                      Total Retur
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-36">
                      Tanggal
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-40">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {retur.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                        <div className="flex flex-col items-center">
                          <svg className="w-12 h-12 text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <p>Tidak ada data retur</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    retur.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {item.kode_retur}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            ID: {item.id_transaksi}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {getJenisReturLabel(item.jenis_retur as JenisRetur)}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {item.jenis_retur === 'barang' && (
                              <span className="text-green-600 font-medium">Barang: {formatCurrency(item.total_retur_barang)}</span>
                            )}
                            {item.jenis_retur === 'uang' && (
                              <span className="text-blue-600 font-medium">Uang: {formatCurrency(item.total_retur_uang)}</span>
                            )}
                            {item.jenis_retur === 'barang_uang' && (
                              <div className="space-y-1">
                                <div className="text-green-600 font-medium">Barang: {formatCurrency(item.total_retur_barang)}</div>
                                <div className="text-blue-600 font-medium">Uang: {formatCurrency(item.total_retur_uang)}</div>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            getStatusReturColor(item.status_retur as StatusRetur)
                          }`}>
                            {getStatusReturLabel(item.status_retur as StatusRetur)}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(item.tanggal_retur)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => fetchReturDetail(item.id)}
                              disabled={loadingDetail}
                              className="text-blue-600 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded text-xs transition-colors disabled:opacity-50"
                            >
                              {loadingDetail ? 'Loading...' : 'Detail'}
                            </button>
                            
                            {item.status_retur === StatusRetur.PENDING && (
                              <>
                                <button
                                  onClick={() => handleApprove(item.id)}
                                  className="text-green-600 hover:text-green-900 bg-green-50 hover:bg-green-100 px-2 py-1 rounded text-xs transition-colors"
                                >
                                  Setujui
                                </button>
                                <button
                                  onClick={() => handleReject(item.id)}
                                  className="text-red-600 hover:text-red-900 bg-red-50 hover:bg-red-100 px-2 py-1 rounded text-xs transition-colors"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                            
                            {item.status_retur === StatusRetur.APPROVED && (
                              <button
                                onClick={() => handleComplete(item.id)}
                                className="text-purple-600 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 px-2 py-1 rounded text-xs transition-colors"
                              >
                                Selesaikan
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
          </div>

          {/* Pagination */}
          {pagination.total_pages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 mt-4 rounded-lg shadow-sm">
              <div className="flex-1 flex justify-between sm:hidden">
                <button
                  onClick={() => handlePageChange(pagination.current_page - 1)}
                  disabled={pagination.current_page <= 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Sebelumnya
                </button>
                <button
                  onClick={() => handlePageChange(pagination.current_page + 1)}
                  disabled={pagination.current_page >= pagination.total_pages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Selanjutnya
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Menampilkan{' '}
                    <span className="font-medium">
                      {((pagination.current_page - 1) * pagination.per_page) + 1}
                    </span>{' '}
                    sampai{' '}
                    <span className="font-medium">
                      {Math.min(pagination.current_page * pagination.per_page, pagination.total)}
                    </span>{' '}
                    dari{' '}
                    <span className="font-medium">{pagination.total}</span>{' '}
                    data
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => handlePageChange(pagination.current_page - 1)}
                      disabled={pagination.current_page <= 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </button>
                    
                    {Array.from({ length: pagination.total_pages }, (_, i) => i + 1)
                      .filter(page => {
                        const current = pagination.current_page;
                        return page === 1 || page === pagination.total_pages || 
                               (page >= current - 1 && page <= current + 1);
                      })
                      .map((page, index, array) => {
                        const showEllipsis = index > 0 && array[index - 1] < page - 1;
                        return (
                          <div key={page} className="inline-flex">
                            {showEllipsis && (
                              <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                                ...
                              </span>
                            )}
                            <button
                              onClick={() => handlePageChange(page)}
                              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium transition-colors ${
                                page === pagination.current_page
                                  ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                  : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          </div>
                        );
                      })}
                    
                    <button
                      onClick={() => handlePageChange(pagination.current_page + 1)}
                      disabled={pagination.current_page >= pagination.total_pages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </nav>
                </div>
              </div>
            </div>
          )}
        </>
      )}
        </div>

        {/* Modal Popup Form Retur */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">Buat Retur Baru</h2>
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      resetForm();
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmitRetur} className="p-6">
                {formError && (
                  <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-600 text-sm">{formError}</p>
                  </div>
                )}

                {/* Pilihan Metode Retur */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Metode Retur
                  </label>
                  <div className="grid grid-cols-3 gap-4">
                    <button
                      type="button"
                      onClick={() => handleMetodeReturChangeEnhanced(MetodeRetur.MANUAL)}
                      className={`p-4 border-2 rounded-lg text-center transition-colors ${
                        metodeRetur === MetodeRetur.MANUAL
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                    >
                      <div className="font-medium">Manual</div>
                      <div className="text-sm text-gray-600">Retur tanpa transaksi</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMetodeReturChangeEnhanced(MetodeRetur.TRANSAKSI_SERVICE)}
                      className={`p-4 border-2 rounded-lg text-center transition-colors ${
                        metodeRetur === MetodeRetur.TRANSAKSI_SERVICE
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                    >
                      <div className="font-medium">Transaksi Service</div>
                      <div className="text-sm text-gray-600">Dari transaksi service</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMetodeReturChangeEnhanced(MetodeRetur.TRANSAKSI_BARANG)}
                      className={`p-4 border-2 rounded-lg text-center transition-colors ${
                        metodeRetur === MetodeRetur.TRANSAKSI_BARANG
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                    >
                      <div className="font-medium">Transaksi Barang</div>
                      <div className="text-sm text-gray-600">Dari penjualan barang</div>
                    </button>
                  </div>
                </div>

                {/* Pencarian Transaksi - hanya untuk metode transaksi */}
                {(metodeRetur === MetodeRetur.TRANSAKSI_SERVICE || metodeRetur === MetodeRetur.TRANSAKSI_BARANG) && (
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Kode Transaksi {metodeRetur === MetodeRetur.TRANSAKSI_SERVICE ? 'Service' : 'Barang'}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={transaksiId}
                        onChange={(e) => setTransaksiId(e.target.value)}
                        placeholder={`Masukkan Kode Transaksi ${metodeRetur === MetodeRetur.TRANSAKSI_SERVICE ? 'Service' : 'Barang'}`}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={handleSearchTransaksi}
                        disabled={searchingTransaksi}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        {searchingTransaksi ? 'Mencari...' : 'Cari'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Detail Transaksi - untuk metode transaksi */}
                {transaksi && (metodeRetur === MetodeRetur.TRANSAKSI_SERVICE || metodeRetur === MetodeRetur.TRANSAKSI_BARANG) && (
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <h3 className="font-medium text-gray-900 mb-2">Detail Transaksi</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Kode Transaksi:</span> {transaksi.kode_transaksi_barang}
                      </div>
                      <div>
                        <span className="text-gray-600">Tanggal:</span> {formatDate(transaksi.tanggal_transaksi)}
                      </div>
                      <div>
                        <span className="text-gray-600">Customer:</span> {transaksi.nama_pelanggan || 'N/A'}
                      </div>
                      <div>
                        <span className="text-gray-600">Total Pembelian:</span> {formatCurrency(transaksi.total_bayar)}
                      </div>
                    </div>
                  </div>
                )}

                {/* Input Manual - untuk metode manual */}
                {metodeRetur === MetodeRetur.MANUAL && (
                  <div className="mb-6">
                    <h3 className="font-medium text-gray-900 mb-4">Input Barang Manual</h3>
                    
                    {loadingBarang ? (
                      <div className="text-center py-4">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                        <p className="text-gray-600 mt-2">Memuat data barang...</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {manualBarangRetur.map((item, index) => (
                          <div key={index} className="p-4 border border-gray-200 rounded-lg">
                            <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                              <div className="md:col-span-2 relative">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Pilih Barang
                                </label>
                                <div className="relative search-dropdown-container">
                                  <input
                                    type="text"
                                    value={searchBarang[index] || ''}
                                    onChange={(e) => handleSearchBarang(index, e.target.value)}
                                    onFocus={() => setShowDropdown(prev => ({ ...prev, [index]: true }))}
                                    placeholder="Cari barang..."
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    required
                                  />
                                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
                                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                  </div>
                                  
                                  {/* Dropdown */}
                                  {showDropdown[index] && filteredBarangList[index] && filteredBarangList[index].length > 0 && (
                                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                                      {filteredBarangList[index].map(barang => (
                                        <div
                                          key={barang.id}
                                          onClick={() => handleSelectBarang(index, barang)}
                                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                                        >
                                          <div className="font-medium text-gray-900">{barang.nama_barang}</div>
                                          <div className="text-sm text-gray-600">
                                            {barang.kode_barang && `Kode: ${barang.kode_barang} | `}
                                            Harga: {formatCurrency(barang.harga_jual)}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  
                                  {/* No results */}
                                  {showDropdown[index] && filteredBarangList[index] && filteredBarangList[index].length === 0 && searchBarang[index] && (
                                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg p-3">
                                      <div className="text-gray-500 text-center">Barang tidak ditemukan</div>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Jumlah
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={item.jumlah_retur}
                                  onChange={(e) => handleManualBarangChange(index, 'jumlah_retur', Number(e.target.value))}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  required
                                />
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Harga Satuan
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.harga_satuan}
                                  onChange={(e) => handleManualBarangChange(index, 'harga_satuan', Number(e.target.value))}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  required
                                />
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Kondisi
                                </label>
                                <select
                                  value={item.kondisi_barang}
                                  onChange={(e) => handleManualBarangChange(index, 'kondisi_barang', e.target.value as KondisiBarang)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  required
                                >
                                  <option value={KondisiBarang.BAIK}>Baik</option>
                                  <option value={KondisiBarang.RUSAK}>Rusak</option>
                                  <option value={KondisiBarang.CACAT}>Cacat</option>
                                </select>
                              </div>
                              
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveManualBarang(index)}
                                  className="w-full px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                            
                            <div className="mt-3">
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Keterangan
                              </label>
                              <input
                                type="text"
                                value={item.keterangan}
                                onChange={(e) => handleManualBarangChange(index, 'keterangan', e.target.value)}
                                placeholder="Keterangan tambahan (opsional)"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                          </div>
                        ))}
                        
                        <button
                          type="button"
                          onClick={handleAddManualBarang}
                          className="w-full px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-gray-400 hover:text-gray-700"
                        >
                          + Tambah Barang
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Form Retur */}
                {(transaksi || metodeRetur === MetodeRetur.MANUAL) && (
                  <>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Jenis Retur *
                        </label>
                        <select
                          value={formData.jenis_retur}
                          onChange={(e) => handleInputChange('jenis_retur', e.target.value as JenisRetur)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          required
                        >
                          <option value={JenisRetur.BARANG}>Retur Barang</option>
                          <option value={JenisRetur.UANG}>Retur Uang</option>
                          <option value={JenisRetur.BARANG_UANG}>Retur Barang + Uang</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Metode Pengembalian *
                        </label>
                        <select
                          value={formData.metode_pengembalian}
                          onChange={(e) => handleInputChange('metode_pengembalian', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          required
                        >
                          <option value="">Pilih Metode</option>
                          <option value="tunai">Tunai</option>
                          <option value="transfer">Transfer</option>
                          <option value="kredit">Kredit</option>
                        </select>
                      </div>
                    </div>

                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Alasan Retur *
                      </label>
                      <textarea
                        value={formData.alasan_retur}
                        onChange={(e) => handleInputChange('alasan_retur', e.target.value)}
                        placeholder="Jelaskan alasan retur (minimal 10 karakter)"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={3}
                        required
                      />
                    </div>

                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Catatan Retur
                      </label>
                      <textarea
                        value={formData.catatan_retur}
                        onChange={(e) => handleInputChange('catatan_retur', e.target.value)}
                        placeholder="Catatan tambahan (opsional)"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        rows={2}
                      />
                    </div>

                    {/* Retur Uang */}
                    {(formData.jenis_retur === JenisRetur.UANG || formData.jenis_retur === JenisRetur.BARANG_UANG) && (
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Total Retur Uang *
                        </label>
                        <input
                          type="number"
                          value={formData.total_retur_uang}
                          onChange={(e) => handleInputChange('total_retur_uang', Number(e.target.value))}
                          min="0"
                          max={transaksi?.total_bayar || undefined}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                          required
                        />
                        {transaksi?.total_bayar && (
                          <p className="text-sm text-gray-500 mt-1">
                            Maksimal: {formatCurrency(transaksi.total_bayar)}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Daftar Barang */}
                    {(formData.jenis_retur === JenisRetur.BARANG || formData.jenis_retur === JenisRetur.BARANG_UANG) && (
                      <div className="mb-6">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Barang yang Diretur</h3>
                        {transaksi && transaksi.transaksi_barang ? (
                          <>
                            <div className="overflow-x-auto">
                              <table className="min-w-full divide-y divide-gray-200" style={{ minWidth: '1200px' }}>
                                <thead className="bg-gray-50">
                                  <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '200px' }}>
                                      Barang
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '120px' }}>
                                      Harga
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '100px' }}>
                                      Jumlah Beli
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '120px' }}>
                                      SubTotal Beli
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '120px' }}>
                                      Jumlah Retur
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '140px' }}>
                                      Kondisi
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ minWidth: '250px' }}>
                                      Keterangan
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {transaksi.transaksi_barang.map((item, index) => (
                                <tr key={item.id}>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm font-medium text-gray-900">
                                      {item.nama_barang}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-gray-900">
                                      {formatCurrency(item.harga_jual)}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-gray-900">
                                      {item.jumlah}
                                    </div>
                                  </td>
                                   <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-gray-900">
                                      {formatCurrency(item.subtotal)}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <input
                                      type="number"
                                      min="0"
                                      max={item.jumlah}
                                      value={formData.barang_retur[index]?.jumlah_retur || 0}
                                      onChange={(e) => handleBarangChange(index, 'jumlah_retur', Number(e.target.value))}
                                      className="w-20 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <select
                                      value={formData.barang_retur[index]?.kondisi_barang || KondisiBarang.BAIK}
                                      onChange={(e) => handleBarangChange(index, 'kondisi_barang', e.target.value as KondisiBarang)}
                                      className={`w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                                        (formData.barang_retur[index]?.jumlah_retur || 0) <= 0 
                                          ? 'bg-gray-100 cursor-not-allowed' 
                                          : 'bg-white'
                                      }`}
                                      disabled={(formData.barang_retur[index]?.jumlah_retur || 0) <= 0}
                                    >
                                      <option value={KondisiBarang.BAIK}>Baik</option>
                                      <option value={KondisiBarang.RUSAK}>Rusak</option>
                                      <option value={KondisiBarang.CACAT}>Cacat</option>
                                    </select>
                                  </td>
                                  <td className="px-6 py-4" style={{ minWidth: '250px' }}>
                                    <textarea
                                      value={formData.barang_retur[index]?.keterangan || ''}
                                      onChange={(e) => handleBarangChange(index, 'keterangan', e.target.value)}
                                      placeholder="Masukkan keterangan retur..."
                                      rows={2}
                                      className={`w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${
                                        (formData.barang_retur[index]?.jumlah_retur || 0) <= 0 
                                          ? 'bg-gray-100 cursor-not-allowed' 
                                          : 'bg-white'
                                      }`}
                                      style={{ minWidth: '230px', maxWidth: '300px' }}
                                      disabled={(formData.barang_retur[index]?.jumlah_retur || 0) <= 0}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                          <div className="text-sm text-blue-800">
                            <strong>Total Retur Barang: {formatCurrency(calculateTotalReturBarang())}</strong>
                          </div>
                        </div>
                          </>
                        ) : (
                          <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <p className="text-yellow-800">
                              Untuk metode manual, silakan gunakan input manual di atas untuk menambahkan barang yang akan diretur.
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tombol Submit */}
                    <div className="flex justify-end gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateModal(false);
                          resetForm();
                        }}
                        className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        {submitting ? 'Menyimpan...' : 'Simpan Retur'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        )}

        {/* Modal Laporan Retur */}
        {showLaporanModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-gray-900">Laporan Retur</h2>
                  <button
                    onClick={() => setShowLaporanModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="p-6">
                {/* Filter Laporan */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Tanggal Dari
                    </label>
                    <input
                      type="date"
                      value={laporanFilter.tanggal_dari}
                      onChange={(e) => setLaporanFilter(prev => ({ ...prev, tanggal_dari: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Tanggal Sampai
                    </label>
                    <input
                      type="date"
                      value={laporanFilter.tanggal_sampai}
                      onChange={(e) => setLaporanFilter(prev => ({ ...prev, tanggal_sampai: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={fetchLaporan}
                      disabled={loadingLaporan}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {loadingLaporan ? 'Memuat...' : 'Generate Laporan'}
                    </button>
                  </div>
                </div>

                {/* Hasil Laporan */}
                {laporanData && (
                  <div className="space-y-6">
                    {/* Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-blue-50 p-4 rounded-lg">
                        <h3 className="font-medium text-blue-900">Total Retur</h3>
                        <p className="text-2xl font-bold text-blue-600">{laporanData.total_retur}</p>
                      </div>
                      <div className="bg-green-50 p-4 rounded-lg">
                        <h3 className="font-medium text-green-900">Total Barang Diretur</h3>
                        <p className="text-2xl font-bold text-green-600">{laporanData.total_barang_retur}</p>
                      </div>
                      <div className="bg-yellow-50 p-4 rounded-lg">
                        <h3 className="font-medium text-yellow-900">Total Nilai Retur</h3>
                        <p className="text-2xl font-bold text-yellow-600">
                          {formatCurrency(laporanData.total_nilai_retur)}
                        </p>
                      </div>
                    </div>

                    {/* Detail Retur */}
                    <div>
                      <h3 className="font-medium text-gray-900 mb-4">Detail Retur</h3>
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Kode Retur
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Tanggal
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Jenis
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Status
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Total Nilai
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {laporanData.detail_retur?.map((item: any) => (
                              <tr key={item.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                  {item.kode_retur}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {formatDate(item.tanggal_retur)}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {getJenisReturLabel(item.jenis_retur as JenisRetur)}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                    getStatusReturColor(item.status_retur as StatusRetur)
                                  }`}>
                                    {getStatusReturLabel(item.status_retur as StatusRetur)}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {formatCurrency(item.total_retur_barang + item.total_retur_uang)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal Detail Retur */}
        {showDetailModal && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-6xl shadow-lg rounded-md bg-white">
              <div className="mt-3">
                {/* Header Modal */}
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-medium text-gray-900">
                    Detail Retur
                  </h3>
                  <button
                    onClick={closeDetailModal}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Loading State */}
                {loadingDetail && (
                  <div className="flex justify-center items-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <span className="ml-2 text-gray-600">Memuat detail retur...</span>
                  </div>
                )}

                {/* Error State */}
                {detailError && (
                  <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
                    <div className="flex">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-red-800">Error</h3>
                        <div className="mt-2 text-sm text-red-700">
                          <p>{detailError}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Detail Content */}
                {selectedReturDetail && !loadingDetail && !detailError && (
                  <div className="space-y-6">
                    {/* Informasi Umum Retur */}
                    <div className="bg-gray-50 rounded-lg p-6">
                      <h4 className="text-lg font-medium text-gray-900 mb-4">Informasi Retur</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Kode Retur</label>
                          <p className="mt-1 text-sm text-gray-900 font-mono">{selectedReturDetail.kode_retur}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Kode Transaksi</label>
                          <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.id_transaksi}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Jenis Retur</label>
                          <p className="mt-1 text-sm text-gray-900">{getJenisReturLabel(selectedReturDetail.jenis_retur as JenisRetur)}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Status</label>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            getStatusReturColor(selectedReturDetail.status_retur as StatusRetur)
                          }`}>
                            {getStatusReturLabel(selectedReturDetail.status_retur as StatusRetur)}
                          </span>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Tanggal Retur</label>
                          <p className="mt-1 text-sm text-gray-900">{formatDate(selectedReturDetail.tanggal_retur)}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Metode Pengembalian</label>
                          <p className="mt-1 text-sm text-gray-900 capitalize">{selectedReturDetail.metode_pengembalian}</p>
                        </div>
                      </div>
                      
                      {selectedReturDetail.alasan_retur && (
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700">Alasan Retur</label>
                          <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.alasan_retur}</p>
                        </div>
                      )}
                      
                      {selectedReturDetail.catatan_retur && (
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700">Catatan</label>
                          <p className="mt-1 text-sm text-gray-900">{selectedReturDetail.catatan_retur}</p>
                        </div>
                      )}
                      
                      {selectedReturDetail.alasan_reject && (
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700">Alasan Penolakan</label>
                          <p className="mt-1 text-sm text-red-600">{selectedReturDetail.alasan_reject}</p>
                        </div>
                      )}
                    </div>

                    {/* Detail Barang Retur */}
                    {selectedReturDetail.barang && selectedReturDetail.barang.length > 0 && (
                      <div className="bg-white border border-gray-200 rounded-lg">
                        <div className="px-6 py-4 border-b border-gray-200">
                          <h4 className="text-lg font-medium text-gray-900">Detail Barang Retur</h4>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  Nama Barang
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  Jumlah
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  Harga Satuan
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  Subtotal
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  Kondisi
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  Keterangan
                                </th>
                              </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                              {selectedReturDetail.barang.map((item, index) => (
                                <tr key={index} className="hover:bg-gray-50">
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm font-medium text-gray-900">
                                      {item.nama_barang}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-gray-900">
                                      {item.jumlah_retur}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm text-gray-900">
                                      {formatCurrency(item.harga_satuan)}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="text-sm font-medium text-gray-900">
                                      {formatCurrency(item.subtotal_retur)}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                      getKondisiBarangColor(item.kondisi_barang as KondisiBarang)
                                    }`}>
                                      {getKondisiBarangLabel(item.kondisi_barang as KondisiBarang)}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4">
                                    <div className="text-sm text-gray-900 max-w-xs truncate">
                                      {item.keterangan || '-'}
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Ringkasan Retur */}
                    <div className="bg-blue-50 rounded-lg p-6">
                      <h4 className="text-lg font-medium text-gray-900 mb-4">Ringkasan Retur</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600">
                            {formatCurrency(selectedReturDetail.total_retur_barang)}
                          </div>
                          <div className="text-sm text-gray-600">Total Retur Barang</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600">
                            {formatCurrency(selectedReturDetail.total_retur_uang)}
                          </div>
                          <div className="text-sm text-gray-600">Total Retur Uang</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-purple-600">
                            {formatCurrency(Number(selectedReturDetail.total_retur_barang) + Number(selectedReturDetail.total_retur_uang))}
                          </div>
                          <div className="text-sm text-gray-600">Total Keseluruhan</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer Modal */}
                <div className="mt-6 flex justify-between items-center">
                  {/* Tombol Aksi */}
                  {selectedReturDetail && (
                    <div className="flex gap-2">
                      {selectedReturDetail.status_retur === StatusRetur.PENDING && (
                        <>
                          <button
                            onClick={() => {
                              handleApprove(selectedReturDetail.id);
                              closeDetailModal();
                            }}
                            className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded transition-colors"
                          >
                            Setujui
                          </button>
                          <button
                            onClick={() => {
                              handleReject(selectedReturDetail.id);
                              closeDetailModal();
                            }}
                            className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded transition-colors"
                          >
                            Tolak
                          </button>
                        </>
                      )}
                      
                      {selectedReturDetail.status_retur === StatusRetur.APPROVED && (
                        <button
                          onClick={() => {
                            handleComplete(selectedReturDetail.id);
                            closeDetailModal();
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded transition-colors"
                        >
                          Selesaikan
                        </button>
                      )}
                    </div>
                  )}
                  
                  {/* Tombol Tutup */}
                  <button
                    onClick={closeDetailModal}
                    className="bg-gray-300 hover:bg-gray-400 text-gray-800 font-medium py-2 px-4 rounded transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        
      </Layout>
    </ProtectedRoute>
    
  );
}

// Fungsi utility untuk format currency
const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

// Fungsi utility untuk format date
const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};