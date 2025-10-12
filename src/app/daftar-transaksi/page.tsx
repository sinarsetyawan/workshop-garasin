'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { transaksiApi, barangApi, layananApi } from '@/lib/api';
import { useQuantityDebounce, useDebouncedCallback } from '@/hooks/useDebounce';
import {
  MagnifyingGlassIcon,
  EyeIcon,
  PrinterIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  UserCircleIcon,
  ClockIcon,
} from '@/components/Icons';

interface Transaksi {
  id: number;
  kode_transaksi: string;
  nama_pelanggan: string;
  no_telepon: string;
  jenis_kendaraan: string;
  no_polisi: string;
  tanggal_servis: string;
  total_layanan: number;
  total_barang: number;
  total_biaya: number;
  diskon: number;
  tarif_layanan: number;
  nilai_tarif_layanan: number;
  pajak: number;
  nilai_pajak: number;
  total_bayar: number;
  metode_bayar: string;
  catatan_keluhan?: string;
  status_transaksi?: string;
  estimasi_selesai?: string;
  kilometer_saat_ini?: number;
  nama_mekanik?: string;
  mekanik_telepon?: string;
  spesialisasi?: string;
  created_at: string;
}

interface TransaksiDetail extends Transaksi {
  layanan: Array<{
    id: number;
    id_layanan?: number; // Add optional id_layanan field
    nama_layanan: string;
    harga: number;
    jumlah: number;
    subtotal: number;
  }>;
  barang: Array<{
    id: number;
    id_barang?: number; // Add optional id_barang field
    nama_barang: string;
    harga_jual: number;
    jumlah: number;
    subtotal: number;
  }>;
}

export default function DaftarTransaksiPage() {
  const [transaksiList, setTransaksiList] = useState<Transaksi[]>([]);
  const [selectedTransaksi, setSelectedTransaksi] = useState<TransaksiDetail | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTransaksi, setEditTransaksi] = useState<Transaksi | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Payment states
  const [metodeBayar, setMetodeBayar] = useState('tunai');
  const [nominalDiterima, setNominalDiterima] = useState('');
  const [kembalian, setKembalian] = useState(0);
  const [totalBulat, setTotalBulat] = useState(0);
  const [selisihPembulatan, setSelisihPembulatan] = useState(0);
  const [selectedStatus, setSelectedStatus] = useState('');
  
  // Edit items and services states
  const [editBarang, setEditBarang] = useState<Array<{
    id: number;
    nama_barang: string;
    harga_jual: number;
    jumlah: number;
    subtotal: number;
    stok_tersedia?: number;
  }>>([]);
  const [editLayanan, setEditLayanan] = useState<Array<{
    id: number;
    id_layanan?: number;
    detail_id?: number;
    nama_layanan: string;
    harga: number;
    jumlah: number;
    subtotal: number;
  }>>([]);
  const [availableBarang, setAvailableBarang] = useState<Array<{
    id: number;
    nama_barang: string;
    harga_jual: number;
    stok: number;
  }>>([]);
  const [availableLayanan, setAvailableLayanan] = useState<Array<{
    id: number;
    nama_layanan: string;
    harga: number;
  }>>([]);
  const [showAddBarangModal, setShowAddBarangModal] = useState(false);
  const [showAddLayananModal, setShowAddLayananModal] = useState(false);
  
  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [tanggalDari, setTanggalDari] = useState('');
  const [tanggalSampai, setTanggalSampai] = useState('');
  const [pelangganSearch, setPelangganSearch] = useState('');
  const [barangSearch, setBarangSearch] = useState('');
  
  // States for barang dropdown
  const [selectedBarangId, setSelectedBarangId] = useState<number | null>(null);
  const [showBarangDropdown, setShowBarangDropdown] = useState(false);
  const [jumlahBarang, setJumlahBarang] = useState(1);
  // States for layanan dropdown
  const [selectedLayananId, setSelectedLayananId] = useState('');
  const [showLayananDropdown, setShowLayananDropdown] = useState(false);
  const [layananSearch, setLayananSearch] = useState('');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalData, setTotalData] = useState(0);
  const limit = 10;

  // Computed values for barang dropdown
  const filteredAvailableBarang = barangSearch
    ? availableBarang.filter(item => 
        item.nama_barang.toLowerCase().includes(barangSearch.toLowerCase()) &&
        !editBarang.some(existing => existing.id === item.id)
      )
    : availableBarang.filter(item => !editBarang.some(existing => existing.id === item.id));

  const selectedBarang = selectedBarangId 
    ? availableBarang.find(item => item.id === selectedBarangId) 
    : null;

  // Computed values for layanan dropdown
  const filteredAvailableLayanan = layananSearch
    ? availableLayanan.filter(item =>
        item.nama_layanan.toLowerCase().includes(layananSearch.toLowerCase()) &&
        !editLayanan.some(existing => (existing.id_layanan || existing.id) === item.id)
      )
    : availableLayanan.filter(item => !editLayanan.some(existing => (existing.id_layanan || existing.id) === item.id));

  const selectedLayanan = selectedLayananId
    ? availableLayanan.find(item => item.id === selectedLayananId)
    : null;

  // Refs for dropdown
  const barangDropdownRef = useRef<HTMLDivElement>(null);
  const layananDropdownRef = useRef<HTMLDivElement>(null);

  // Debounced quantity update function
  const updateBarangQuantityAPI = async (index: number, newQuantity: number) => {
    if (!editTransaksi) return;
    
    const item = editBarang[index];
    if (!item) return;

    try {
      const response = await transaksiApi.updateBarang(editTransaksi.id, {
        id_barang: item.id_barang || item.id,
        jumlah: newQuantity,
        harga_jual: item.harga_jual
      });

      if (response.status) {
        // Update local state with response data if available
        if (response.data) {
          setEditTransaksi(response.data);
          setEditBarang(response.data.barang);
          setEditLayanan(response.data.layanan);
        }
        
        // Show success notification
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
        notification.textContent = `${item.nama_barang} berhasil diupdate`;
        document.body.appendChild(notification);
        setTimeout(() => {
          notification.style.opacity = '0';
          setTimeout(() => document.body.removeChild(notification), 300);
        }, 1500);
      } else {
        console.error('Failed to update barang quantity:', response.message);
        
        // Revert local state on error
        const currentItem = editBarang[index];
        if (currentItem) {
          const revertedBarang = [...editBarang];
          // Find original quantity from the current state before this change
          const originalQuantity = currentItem.jumlah !== newQuantity ? currentItem.jumlah : newQuantity - 1;
          revertedBarang[index] = {
            ...currentItem,
            jumlah: originalQuantity,
            subtotal: currentItem.harga_jual * originalQuantity
          };
          setEditBarang(revertedBarang);
        }
        
        // Show error notification
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
        notification.textContent = `Gagal mengupdate ${item.nama_barang}: ${response.message}`;
        document.body.appendChild(notification);
        setTimeout(() => {
          notification.style.opacity = '0';
          setTimeout(() => document.body.removeChild(notification), 300);
        }, 3000);
      }
    } catch (error) {
      console.error('Error updating barang quantity:', error);
      
      // Revert local state on error
      const currentItem = editBarang[index];
      if (currentItem) {
        const revertedBarang = [...editBarang];
        const originalQuantity = currentItem.jumlah !== newQuantity ? currentItem.jumlah : newQuantity - 1;
        revertedBarang[index] = {
          ...currentItem,
          jumlah: originalQuantity,
          subtotal: currentItem.harga_jual * originalQuantity
        };
        setEditBarang(revertedBarang);
      }
      
      // Show error notification
      const notification = document.createElement('div');
      notification.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
      notification.textContent = `Gagal mengupdate ${item.nama_barang}: Network error`;
      document.body.appendChild(notification);
      setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => document.body.removeChild(notification), 300);
      }, 3000);
    }
  };

  // Initialize debounced quantity update with 300ms delay
  const { debouncedUpdate: debouncedQuantityUpdate, isLoading: isUpdatingQuantity } = useQuantityDebounce(
    updateBarangQuantityAPI,
    300
  );

  useEffect(() => {
    loadTransaksi();
  }, [currentPage, statusFilter, tanggalDari, tanggalSampai, pelangganSearch]);

  // Handle click outside dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (barangDropdownRef.current && !barangDropdownRef.current.contains(event.target as Node)) {
        setShowBarangDropdown(false);
      }
      if (layananDropdownRef.current && !layananDropdownRef.current.contains(event.target as Node)) {
        setShowLayananDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadTransaksi = async () => {
    try {
      setIsLoading(true);
      setError('');
      
      const params = {
        page: currentPage.toString(),
        limit: limit.toString(),
        ...(statusFilter && { status_transaksi: statusFilter }),
        ...(tanggalDari && { tanggal_dari: tanggalDari }),
        ...(tanggalSampai && { tanggal_sampai: tanggalSampai }),
        ...(pelangganSearch && { pelanggan: pelangganSearch })
      };
      
      const response = await transaksiApi.getAll(params);
      if (response.status && response.data) {
        setTransaksiList(response.data);
        if (response.pagination) {
          setTotalPages(response.pagination.total_pages);
          setTotalData(response.pagination.total);
        }
      } else {
        setError(response.message || 'Gagal memuat data transaksi');
      }
    } catch (error: any) {
      setError(error.message || 'Gagal memuat data transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  const loadTransaksiDetail = async (id: number) => {
    try {
      setIsLoading(true);
      const response = await transaksiApi.getById(id);
      if (response.status && response.data) {
        setSelectedTransaksi(response.data);
        setShowDetailModal(true);
      } else {
        setError(response.message || 'Gagal memuat detail transaksi');
      }
    } catch (error: any) {
      setError(error.message || 'Gagal memuat detail transaksi');
    } finally {
      setIsLoading(false);
    }
  };



  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Fungsi untuk mengecek apakah form valid untuk status paid
  const isFormValidForPaid = (): boolean => {
    // Jika bukan status paid, selalu valid (untuk update barang/layanan)
    if (selectedStatus !== 'paid') return true;
    
    // Jika status paid, validasi metode bayar
    if (!metodeBayar) return false;
    
    // Jika metode bayar tunai, validasi nominal diterima
    if (metodeBayar === 'tunai') {
      if (!nominalDiterima || nominalDiterima.trim() === '') return false;
      const nominalNum = parseFormattedNumber(nominalDiterima);
      if (isNaN(nominalNum) || nominalNum < totalBulatMemoized) return false;
    }
    
    return true;
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };



  const getStatusTransaksiBadge = (status: string) => {
    const statusConfig = {
      draft: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Draft' },
      in_progress: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'In Progress' },
      waiting_approval: { bg: 'bg-orange-100', text: 'text-orange-800', label: 'Waiting Approval' },
      done: { bg: 'bg-green-100', text: 'text-green-800', label: 'Done' },
      paid: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Paid' },
      batal: { bg: 'bg-red-100', text: 'text-red-800', label: 'Batal' }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
    
    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full ${config.bg} ${config.text}`}>
        {config.label}
      </span>
    );
  };

  const handleEditTransaksi = async (transaksi: Transaksi) => {
    setEditTransaksi(transaksi);
    setShowEditModal(true);
    
    // Initialize selected status
    setSelectedStatus(transaksi.status_transaksi || 'draft');
    
    // Reset payment states
    setMetodeBayar('tunai');
    setNominalDiterima('');
    setKembalian(0);
    
    // Calculate rounded total for cash payment (always round up)
    const totalAsli = transaksi.total_bayar;
    const totalBulatHitung = Math.ceil(totalAsli / 100) * 100;
    setTotalBulat(totalBulatHitung);
    setSelisihPembulatan(totalBulatHitung - totalAsli);

    // Load transaction details and initialize edit data
    try {
      const response = await transaksiApi.getById(transaksi.id);
      if (response.status && response.data) {
        initializeEditData(response.data);
      }
    } catch (error) {
      console.error('Error loading transaction details:', error);
    }

    // Load available items and services
    await loadAvailableBarang();
    await loadAvailableLayanan();
  };

  const handleUpdateTransaksi = async (updatedData: any) => {
    if (!editTransaksi) return;
    
    // Validasi khusus untuk status 'paid'
    if (updatedData.status_transaksi === 'paid') {
      // 1. Validasi metode bayar harus dipilih
      if (!metodeBayar) {
        setError('Metode bayar harus dipilih terlebih dahulu');
        return;
      }
      
      // 2. Validasi untuk pembayaran tunai
      if (metodeBayar === 'tunai') {
        // Cek apakah nominal diterima sudah diisi
        if (!nominalDiterima || nominalDiterima.trim() === '') {
          setError('Nominal yang diterima harus diisi untuk pembayaran tunai');
          return;
        }
        
        const nominalDiterimaNum = parseFormattedNumber(nominalDiterima);
        const totalYangHarusDibayar = totalBulatMemoized;
        
        // Cek apakah nominal diterima valid (angka)
        if (isNaN(nominalDiterimaNum) || nominalDiterimaNum <= 0) {
          setError('Nominal yang diterima harus berupa angka yang valid dan lebih dari 0');
          return;
        }
        
        // Cek apakah nominal diterima cukup
        if (nominalDiterimaNum < totalYangHarusDibayar) {
          setError(`Nominal yang diterima (${formatCurrency(nominalDiterimaNum)}) tidak boleh kurang dari total yang harus dibayar (${formatCurrency(totalYangHarusDibayar)})`);
          return;
        }
      }
      
      // 3. Validasi untuk pembayaran transfer/debit
      if (metodeBayar === 'transfer' || metodeBayar === 'debit') {
        // Untuk transfer/debit, pastikan total sesuai dengan total asli
        const totalAsli = editTransaksi.total_bayar;
        if (totalAsli <= 0) {
          setError('Total transaksi tidak valid untuk pembayaran transfer/debit');
          return;
        }
      }
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      // Prepare payment data for paid status
      let paymentData = {};
      if (updatedData.status_transaksi === 'paid') {
        // Use the total_bayar from updatedData for consistent calculations
        const totalForPayment = updatedData.total_bayar;
        const totalBulatForPayment = Math.ceil(totalForPayment / 100) * 100;
        const selisihForPayment = totalBulatForPayment - totalForPayment;
        
        paymentData = {
          metode_bayar: metodeBayar,
          ...(metodeBayar === 'tunai' && {
            total_asli: totalForPayment,
            total_bulat: totalBulatForPayment,
            selisih_pembulatan: selisihForPayment,
            nominal_diterima: parseFormattedNumber(nominalDiterima),
            kembalian: kembalian
          }),
          ...((metodeBayar === 'transfer' || metodeBayar === 'debit') && {
            total_asli: totalForPayment,
            total_bulat: totalForPayment,
            selisih_pembulatan: 0,
            nominal_diterima: totalForPayment,
            kembalian: 0
          })
        };
      }
      
      // Prepare complete data for update - ONLY include fields that should be updated
      // DO NOT include barang and layanan data to prevent them from being deleted/recreated
      const completeUpdateData = {
        id: editTransaksi.id,
        ...updatedData,
        ...paymentData,
        // Use consistent data source based on transaction status
        ...(updatedData.status_transaksi === 'paid' ? {
          // For paid transactions, use calculated totals for consistency
          total_layanan: calculateTotals.totalLayanan,
          total_barang: calculateTotals.totalBarang,
          total_biaya: calculateTotals.totalBiaya,
          nilai_tarif_layanan: calculateTotals.tarifLayanan,
          nilai_pajak: calculateTotals.pajak,
          total_bayar: calculateTotals.totalBiaya
        } : {
          // For other statuses, use existing values from editTransaksi
          total_layanan: editTransaksi.total_layanan,
          total_barang: editTransaksi.total_barang,
          total_biaya: editTransaksi.total_biaya,
          nilai_tarif_layanan: editTransaksi.nilai_tarif_layanan,
          nilai_pajak: editTransaksi.nilai_pajak,
          total_bayar: editTransaksi.total_bayar
        })
        // NOTE: Removed barang and layanan from update data to prevent data loss
        // Only status, catatan_keluhan, estimasi_selesai, kilometer_saat_ini, and payment data should be updated
      };

      const response = await transaksiApi.updateStatus(completeUpdateData);
      
      if (response.status) {
        setSuccess('Transaksi berhasil diupdate');
        setShowEditModal(false);
        setEditTransaksi(null);
        
        // Reset payment states
        setMetodeBayar('tunai');
        setNominalDiterima('');
        setKembalian(0);
        setSelectedStatus('');
        
        // Force refresh data dengan delay untuk memastikan backend sudah update
        setTimeout(() => {
          loadTransaksi();
        }, 500);
        
        // Update state lokal untuk immediate feedback
        console.log('Updating transaksi:', editTransaksi.id, 'with data:', updatedData);
        setTransaksiList(prevList => {
          const updatedList = prevList.map(transaksi => 
            transaksi.id === editTransaksi.id 
              ? { 
                  ...transaksi, 
                  status_transaksi: updatedData.status_transaksi,
                  catatan_keluhan: updatedData.catatan_keluhan,
                  estimasi_selesai: updatedData.estimasi_selesai,
                  kilometer_saat_ini: updatedData.kilometer_saat_ini,
                  metode_bayar: metodeBayar
                }
              : transaksi
          );
          console.log('Updated list:', updatedList);
          return updatedList;
        });
      } else {
        // Tampilkan error message yang lebih detail dari API response
        let errorMessage = 'Gagal mengupdate transaksi';
        
        if (response.message) {
          errorMessage = response.message;
        }
        
        // Jika ada detail error dari API, tampilkan juga
        if (response.errors && typeof response.errors === 'object') {
          const errorDetails = Object.entries(response.errors)
            .map(([field, messages]) => {
              if (Array.isArray(messages)) {
                return `${field}: ${messages.join(', ')}`;
              }
              return `${field}: ${messages}`;
            })
            .join('; ');
          
          if (errorDetails) {
            errorMessage += ` - Detail: ${errorDetails}`;
          }
        }
        
        // Jika ada data tambahan dari response yang bisa membantu debugging
        if (response.data && typeof response.data === 'string') {
          errorMessage += ` - Info: ${response.data}`;
        }
        
        setError(errorMessage);
      }
    } catch (error: any) {
      // Handle network errors atau errors lainnya
      let errorMessage = 'Gagal mengupdate transaksi';
      
      if (error.response) {
        // Error dari server (4xx, 5xx)
        const serverError = error.response.data;
        if (serverError && serverError.message) {
          errorMessage = serverError.message;
          
          // Jika ada detail error dari server response
          if (serverError.errors && typeof serverError.errors === 'object') {
            const errorDetails = Object.entries(serverError.errors)
              .map(([field, messages]) => {
                if (Array.isArray(messages)) {
                  return `${field}: ${messages.join(', ')}`;
                }
                return `${field}: ${messages}`;
              })
              .join('; ');
            
            if (errorDetails) {
              errorMessage += ` - Detail: ${errorDetails}`;
            }
          }
        } else {
          errorMessage = `Server Error (${error.response.status}): ${error.response.statusText}`;
        }
      } else if (error.request) {
        // Network error
        errorMessage = 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
      } else {
        // Error lainnya
        errorMessage = error.message || 'Terjadi kesalahan yang tidak diketahui';
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = () => {
    setStatusFilter('');
    setTanggalDari('');
    setTanggalSampai('');
    setPelangganSearch('');
    setCurrentPage(1);
  };
  
  const formatNumberWithSeparator = (value: string) => {
    // Remove all non-digit characters
    const numericValue = value.replace(/\D/g, '');
    // Add thousand separators
    return numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const parseFormattedNumber = (value: string) => {
    // Remove separators and convert to number
    return parseFloat(value.replace(/\./g, '')) || 0;
  };

  // Debounced function for calculating kembalian to improve performance
  const debouncedCalculateKembalian = useDebouncedCallback((formattedValue: string) => {
    const nominalNum = parseFormattedNumber(formattedValue);
    const kembalianHitung = nominalNum - totalBulatMemoized;
    setKembalian(kembalianHitung > 0 ? kembalianHitung : 0);
  }, 150); // 150ms delay for better responsiveness

  const handleNominalDiterimaChange = useCallback((value: string) => {
    // Format the input value with separators - this happens immediately for UI responsiveness
    const formattedValue = formatNumberWithSeparator(value);
    setNominalDiterima(formattedValue);
    
    // Calculate kembalian with debouncing to avoid excessive calculations
    debouncedCalculateKembalian(formattedValue);
  }, [debouncedCalculateKembalian]);
  
  const handleMetodeBayarChange = (metode: string) => {
    setMetodeBayar(metode);
    if (metode === 'transfer' || metode === 'debit') {
      setNominalDiterima('');
      setKembalian(0);
    }
  };

  // Load available items and services
  const loadAvailableBarang = async () => {
    try {
      const response = await barangApi.getAll({ per_page: 100 });
      if (response.status && response.data) {
        setAvailableBarang(response.data.map((item: any) => ({
          id: item.id,
          nama_barang: item.nama_barang,
          harga_jual: item.harga_jual,
          stok: item.stok
        })));
      }
    } catch (error) {
      console.error('Error loading barang:', error);
    }
  };

  const loadAvailableLayanan = async () => {
    try {
      const response = await layananApi.getAll({ status: 'aktif' });
      if (response.status && response.data) {
        setAvailableLayanan(response.data.map((item: any) => ({
          id: item.id,
          nama_layanan: item.nama_layanan,
          harga: item.harga
        })));
      }
    } catch (error) {
      console.error('Error loading layanan:', error);
    }
  };

  // Initialize edit data when opening edit modal
  const initializeEditData = (transaksi: TransaksiDetail) => {
    console.log('Initializing edit data with transaksi:', transaksi);
    console.log('Barang data:', transaksi.barang);
    console.log('Layanan data:', transaksi.layanan);
    
    // Always initialize arrays, even if empty
    if (transaksi.barang && Array.isArray(transaksi.barang)) {
      const mappedBarang = transaksi.barang.map(item => {
        // Clean and validate data
        const hargaJual = parseFloat(item.harga_jual?.toString() || '0');
        const jumlah = parseInt(item.jumlah?.toString() || '0');
        let subtotal = parseFloat(item.subtotal?.toString() || '0');
        
        // Recalculate subtotal if it's invalid
        if (!isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
          subtotal = hargaJual * jumlah;
          console.warn('Invalid subtotal detected and recalculated:', { 
            original: item.subtotal, 
            recalculated: subtotal,
            hargaJual,
            jumlah
          });
        }
        
        return {
          id: item.id_barang || item.id, // Use id_barang if available, fallback to id
          id_barang: item.id_barang || item.id, // Store the actual barang ID
          detail_id: item.id, // Store the detail transaction ID
          nama_barang: item.nama_barang,
          harga_jual: Math.max(0, hargaJual),
          jumlah: Math.max(1, jumlah),
          subtotal: Math.max(0, subtotal),
          stok_tersedia: 999 // Will be updated when loading available items
        };
      });
      console.log('Setting editBarang to:', mappedBarang);
      setEditBarang(mappedBarang);
    } else {
      console.log('No barang data found, setting empty array');
      setEditBarang([]);
    }
    
    if (transaksi.layanan && Array.isArray(transaksi.layanan)) {
      const mappedLayanan = transaksi.layanan.map(item => {
        // Clean and validate data
        const harga = parseFloat(item.harga?.toString() || '0');
        const jumlah = parseInt(item.jumlah?.toString() || '0');
        let subtotal = parseFloat(item.subtotal?.toString() || '0');
        
        // Recalculate subtotal if it's invalid
        if (!isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
          subtotal = harga * jumlah;
          console.warn('Invalid layanan subtotal detected and recalculated:', { 
            original: item.subtotal, 
            recalculated: subtotal,
            harga,
            jumlah
          });
        }
        
        return {
          id: item.id_layanan || item.id, // Use id_layanan if available, fallback to id
          id_layanan: item.id_layanan || item.id, // Store the actual layanan ID
          detail_id: item.id, // Store the detail transaction ID
          nama_layanan: item.nama_layanan,
          harga: Math.max(0, harga),
          jumlah: Math.max(1, jumlah),
          subtotal: Math.max(0, subtotal)
        };
      });
      console.log('Setting editLayanan to:', mappedLayanan);
      setEditLayanan(mappedLayanan);
    } else {
      console.log('No layanan data found, setting empty array');
      setEditLayanan([]);
    }
  };

  // Handler functions for barang dropdown
  const handleBarangSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBarangSearch(e.target.value);
    setSelectedBarangId(null);
  };

  const handleBarangSelect = (barang: any) => {
    setSelectedBarangId(barang.id);
    setBarangSearch(barang.nama_barang);
    setShowBarangDropdown(false);
  };

  // Handler functions for layanan dropdown
  const handleLayananSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLayananSearch(e.target.value);
    setSelectedLayananId(null);
  };

  const handleLayananSelect = (layanan: any) => {
    setSelectedLayananId(layanan.id);
    setLayananSearch(layanan.nama_layanan);
    setShowLayananDropdown(false);
  };

  // Calculate totals with proper validation and number handling - Memoized for performance
  const calculateTotals = useMemo(() => {
    // Safely calculate total barang with validation
    const totalBarang = editBarang.reduce((sum, item) => {
      const subtotal = parseFloat(item.subtotal?.toString() || '0');
      // Validate subtotal is a reasonable number
      if (isNaN(subtotal) || !isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
        console.warn('Invalid subtotal detected for barang:', item, 'subtotal:', subtotal);
        return sum;
      }
      return sum + subtotal;
    }, 0);
    
    // Safely calculate total layanan with validation
    const totalLayanan = editLayanan.reduce((sum, item) => {
      const subtotal = parseFloat(item.subtotal?.toString() || '0');
      // Validate subtotal is a reasonable number
      if (isNaN(subtotal) || !isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
        console.warn('Invalid subtotal detected for layanan:', item, 'subtotal:', subtotal);
        return sum;
      }
      return sum + subtotal;
    }, 0);
    
    const subtotal = totalBarang + totalLayanan;
    const diskon = parseFloat(editTransaksi?.diskon?.toString() || '0');
    const subtotalAfterDiskon = Math.max(0, subtotal - diskon);
    
    // Calculate tarif layanan (fixed amount, not percentage)
    const tarifLayananAmount = parseFloat(editTransaksi?.tarif_layanan?.toString() || '0');
    const tarifLayanan = Math.max(0, tarifLayananAmount);
    
    // Calculate pajak (percentage of subtotal after discount + tarif layanan)
    const pajakPercent = parseFloat(editTransaksi?.pajak?.toString() || '11');
    const baseForPajak = subtotalAfterDiskon + tarifLayanan;
    const pajak = (baseForPajak * pajakPercent) / 100;
    
    const totalBiaya = subtotalAfterDiskon + tarifLayanan + pajak;
    
    return {
      totalBarang,
      totalLayanan,
      subtotal,
      tarifLayanan,
      pajak,
      totalBiaya
    };
  }, [editBarang, editLayanan, editTransaksi?.diskon, editTransaksi?.tarif_layanan, editTransaksi?.pajak]);

  // Calculate totalBulat consistently with calculateTotals - Memoized for performance
  const totalBulatMemoized = useMemo(() => {
    return Math.ceil(calculateTotals.totalBiaya / 100) * 100;
  }, [calculateTotals.totalBiaya]);

  // Calculate selisihPembulatan consistently - Memoized for performance
  const selisihPembulatanMemoized = useMemo(() => {
    return totalBulatMemoized - calculateTotals.totalBiaya;
  }, [totalBulatMemoized, calculateTotals.totalBiaya]);

  // Update transaksi items to API in real-time
  const updateTransaksiItems = async (updatedBarang: any[], updatedLayanan: any[]) => {
    if (!editTransaksi) return;
    
    try {
      setIsLoading(true);
      
      // Calculate new totals with proper number handling and validation
      const totalBarang = updatedBarang.reduce((sum, item) => {
        const subtotal = parseFloat(item.subtotal?.toString() || '0');
        // Validate subtotal is a reasonable number
        if (isNaN(subtotal) || !isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
          console.warn('Invalid subtotal detected for barang in update:', item, 'subtotal:', subtotal);
          return sum;
        }
        return sum + subtotal;
      }, 0);
      
      const totalLayanan = updatedLayanan.reduce((sum, item) => {
        const subtotal = parseFloat(item.subtotal?.toString() || '0');
        // Validate subtotal is a reasonable number
        if (isNaN(subtotal) || !isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
          console.warn('Invalid subtotal detected for layanan in update:', item, 'subtotal:', subtotal);
          return sum;
        }
        return sum + subtotal;
      }, 0);
      
      const subtotal = totalBarang + totalLayanan;
      const diskon = parseFloat(editTransaksi.diskon?.toString() || '0');
      const subtotalAfterDiskon = Math.max(0, subtotal - diskon);
      
      // Calculate tarif layanan (fixed amount, not percentage)
      const tarifLayananAmount = parseFloat(editTransaksi.tarif_layanan?.toString() || '0');
      const tarifLayanan = Math.max(0, Math.round(tarifLayananAmount * 100) / 100);
      
      // Calculate pajak (percentage of subtotal after discount + tarif layanan)
      const pajakPercent = parseFloat(editTransaksi.pajak?.toString() || '11');
      const baseForPajak = subtotalAfterDiskon + tarifLayanan;
      const pajak = Math.round((baseForPajak * pajakPercent / 100) * 100) / 100;
      
      const totalBiaya = Math.round((subtotalAfterDiskon + tarifLayanan + pajak) * 100) / 100;
      
      // Prepare update data for new API with proper number formatting
      const updateData = {
        id: editTransaksi.id.toString(),
        barang: updatedBarang.map(item => ({
          id: item.id.toString(),
          nama_barang: item.nama_barang,
          harga_jual: parseFloat(item.harga_jual),
          jumlah: parseInt(item.jumlah),
          subtotal: parseFloat(item.subtotal)
        })),
        layanan: updatedLayanan.map(item => ({
          id: item.id.toString(),
          nama_layanan: item.nama_layanan,
          harga: parseFloat(item.harga),
          jumlah: parseInt(item.jumlah || 1),
          subtotal: parseFloat(item.subtotal),
          keterangan: item.keterangan || null
        })),
        total_barang: Math.round(totalBarang * 100) / 100,
        total_layanan: Math.round(totalLayanan * 100) / 100,
        diskon: Math.round(diskon * 100) / 100,
        tarif_layanan: Math.round(tarifLayananAmount * 100) / 100,
        nilai_tarif_layanan: tarifLayanan,
        pajak: Math.round(pajakPercent * 100) / 100,
        nilai_pajak: pajak,
        total_bayar: totalBiaya
      };

      // Validate numeric values before sending to API
      const validateNumericValue = (value: any, fieldName: string): number => {
        const numValue = parseFloat(value?.toString() || '0');
        if (isNaN(numValue) || !isFinite(numValue)) {
          console.warn(`Invalid numeric value for ${fieldName}:`, value);
          return 0;
        }
        return Math.round(numValue * 100) / 100; // Round to 2 decimal places
      };

      // Apply validation to all numeric fields
      updateData.total_barang = validateNumericValue(updateData.total_barang, 'total_barang');
      updateData.total_layanan = validateNumericValue(updateData.total_layanan, 'total_layanan');
      updateData.diskon = validateNumericValue(updateData.diskon, 'diskon');
      updateData.tarif_layanan = validateNumericValue(updateData.tarif_layanan, 'tarif_layanan');
      updateData.nilai_tarif_layanan = validateNumericValue(updateData.nilai_tarif_layanan, 'nilai_tarif_layanan');
      updateData.pajak = validateNumericValue(updateData.pajak, 'pajak');
      updateData.nilai_pajak = validateNumericValue(updateData.nilai_pajak, 'nilai_pajak');
      updateData.total_bayar = validateNumericValue(updateData.total_bayar, 'total_bayar');
      
      const response = await transaksiApi.updateItems(updateData);
      
      if (response.status) {
        // Update editTransaksi state with new totals
        setEditTransaksi(prev => prev ? {
          ...prev,
          total_layanan: totalLayanan,
          total_barang: totalBarang,
          total_biaya: subtotal,
          nilai_tarif_layanan: tarifLayanan,
          nilai_pajak: pajak,
          total_bayar: totalBiaya
        } : null);
        
        // Update rounded total for cash payment
        const totalBulatHitung = Math.ceil(totalBiaya / 100) * 100;
        setTotalBulat(totalBulatHitung);
        setSelisihPembulatan(totalBulatHitung - totalBiaya);
        
        // Recalculate kembalian if nominal diterima exists
        if (nominalDiterima) {
          const nominalNum = parseFormattedNumber(nominalDiterima);
          const kembalianHitung = nominalNum - totalBulatHitung;
          setKembalian(kembalianHitung > 0 ? kembalianHitung : 0);
        }
        
        setSuccess('Item berhasil diupdate');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(response.message || 'Gagal mengupdate item');
        setTimeout(() => setError(''), 5000);
      }
    } catch (error: any) {
      setError(error.message || 'Gagal mengupdate item');
      setTimeout(() => setError(''), 5000);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle quantity change for barang with debounced API call
  const handleBarangQuantityChange = (index: number, newQuantity: number, action: 'increase' | 'decrease') => {
    const item = editBarang[index];
    
    // Validate input values
    const hargaJual = parseFloat(item.harga_jual?.toString() || '0');
    const jumlah = parseInt(newQuantity?.toString() || '0');
    const subtotal = hargaJual * jumlah;
    
    // Check if subtotal is valid and within reasonable range
    if (!isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
      console.warn('Invalid subtotal calculation:', { hargaJual, jumlah, subtotal });
      alert('Terjadi kesalahan dalam perhitungan subtotal. Silakan periksa harga dan jumlah.');
      return;
    }
    
    const updatedBarang = [...editBarang];
    updatedBarang[index] = {
      ...item,
      jumlah: newQuantity,
      subtotal: subtotal
    };
    
    // Update local state immediately for better UX
    setEditBarang(updatedBarang);
    
    // Show notification
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 ${action === 'increase' ? 'bg-green-500' : 'bg-blue-500'} text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity`;
    notification.textContent = `Jumlah ${item.nama_barang} ${action === 'increase' ? 'ditambah' : 'dikurangi'} menjadi ${newQuantity}`;
    document.body.appendChild(notification);
    setTimeout(() => {
      notification.style.opacity = '0';
      setTimeout(() => document.body.removeChild(notification), 300);
    }, 2000);
    
    // Use debounced API call to prevent rapid API hits
    debouncedQuantityUpdate(index, newQuantity);
  };

  // Handle layanan harga change
  const handleLayananHargaChange = async (index: number, newHarga: number) => {
    const item = editLayanan[index];
    const updatedLayanan = [...editLayanan];
    updatedLayanan[index] = {
      ...item,
      harga: newHarga,
      subtotal: item.jumlah * newHarga
    };
    
    // Update local state immediately for better UX
    setEditLayanan(updatedLayanan);
    
    // Update to API using specific updateLayanan endpoint
    try {
      const response = await transaksiApi.updateLayanan(editTransaksi!.id, {
        id_layanan: item.id,
        jumlah: item.jumlah,
        harga: newHarga
      });
      
      if (response.status) {
        // Update local state with response data
        setEditTransaksi(response.data);
        setEditBarang(response.data.barang);
        setEditLayanan(response.data.layanan);
        
        // Show success notification
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
        notification.textContent = `Harga ${item.nama_layanan} berhasil diupdate`;
        document.body.appendChild(notification);
        setTimeout(() => {
          notification.style.opacity = '0';
          setTimeout(() => document.body.removeChild(notification), 300);
        }, 2000);
      } else {
        throw new Error(response.message || 'Gagal mengupdate layanan');
      }
    } catch (error) {
      console.error('Error updating layanan:', error);
      // Revert local state on error
      const revertedLayanan = [...editLayanan];
      revertedLayanan[index] = {
        ...item,
        harga: item.harga, // revert to original price
        subtotal: item.jumlah * item.harga
      };
      setEditLayanan(revertedLayanan);
      
      // Show error notification
      const errorNotification = document.createElement('div');
      errorNotification.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
      errorNotification.textContent = `Gagal mengupdate ${item.nama_layanan}`;
      document.body.appendChild(errorNotification);
      setTimeout(() => {
        errorNotification.style.opacity = '0';
        setTimeout(() => document.body.removeChild(errorNotification), 300);
      }, 3000);
    }
  };

  const handlePrint = (transaksi: Transaksi) => {
    // Simulate print functionality
    alert(`Mencetak transaksi ${transaksi.kode_transaksi}`);
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Daftar Transaksi</h1>
                  <p className="mt-2 text-gray-600">Kelola dan pantau semua transaksi servis dengan mudah</p>
                </div>
              </div>
              
              {/* Statistics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center">
                    <div className="p-3 rounded-full bg-blue-100">
                      <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Total Transaksi</p>
                      <p className="text-2xl font-bold text-gray-900">{totalData}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center">
                    <div className="p-3 rounded-full bg-green-100">
                      <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Selesai</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {transaksiList.filter(t => t.status_transaksi === 'paid' || t.status_transaksi === 'done').length}
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center">
                    <div className="p-3 rounded-full bg-yellow-100">
                      <svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Dalam Proses</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {transaksiList.filter(t => t.status_transaksi === 'in_progress' || t.status_transaksi === 'waiting_approval').length}
                      </p>
                    </div>
                  </div>
                </div>
                
                {/* <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center">
                    <div className="p-3 rounded-full bg-purple-100">
                      <CurrencyDollarIcon className="h-6 w-6 text-purple-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Total Pendapatan</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(transaksiList.filter(t => t.status_transaksi === 'paid').reduce((sum, t) => sum + t.total_bayar, 0))}
                      </p>
                    </div>
                  </div>
                </div> */}
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div className="mb-6 bg-red-50 border-l-4 border-red-400 p-6 rounded-lg shadow-sm">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-700 font-medium">{error}</p>
                  </div>
                </div>
              </div>
            )}
            {success && (
              <div className="mb-6 bg-green-50 border-l-4 border-green-400 p-6 rounded-lg shadow-sm">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-green-700 font-medium">{success}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Filters */}
            <div className="mb-6 bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center mb-3 sm:mb-0">
                  <svg className="h-5 w-5 mr-2 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 2v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  Filter Transaksi
                </h3>
                <button
                  onClick={clearFilters}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors duration-200 font-medium text-sm flex items-center"
                >
                  <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Reset Filter
                </button>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  >
                    <option value="">Semua Status</option>
                    <option value="draft">Draft</option>
                    <option value="in_progress">In Progress</option>
                    <option value="waiting_approval">Waiting Approval</option>
                    <option value="done">Done</option>
                    <option value="paid">Paid</option>
                    <option value="batal">Batal</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-2">
                    Tanggal Dari
                  </label>
                  <input
                    type="date"
                    value={tanggalDari}
                    onChange={(e) => {
                      setTanggalDari(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-2">
                    Tanggal Sampai
                  </label>
                  <input
                    type="date"
                    value={tanggalSampai}
                    onChange={(e) => {
                      setTanggalSampai(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-2">
                    Cari Pelanggan
                  </label>
                  <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Nama pelanggan..."
                      value={pelangganSearch}
                      onChange={(e) => {
                        setPelangganSearch(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="w-full px-3 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

             {/* Tabel Transaksi */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
               <div className="px-4 sm:px-8 py-6 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-gray-100">
                 <h3 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center">
                   <svg className="h-5 w-5 sm:h-6 sm:w-6 mr-2 sm:mr-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                   </svg>
                   Daftar Transaksi ({totalData})
                 </h3>
               </div>

               {isLoading ? (
                 <div className="flex justify-center py-16">
                   <div className="flex flex-col items-center">
                     <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                     <p className="mt-4 text-gray-600 font-medium">Memuat data transaksi...</p>
                   </div>
                 </div>
               ) : transaksiList.length > 0 ? (
                 <>
                   {/* Desktop Table View */}
                   <div className="hidden lg:block overflow-x-auto">
                     <table className="min-w-full divide-y divide-gray-200">
                       <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                         <tr>
                           <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                             Kode & Tanggal
                           </th>
                           <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                             Pelanggan & Kendaraan
                           </th>
                           <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                             Mekanik
                           </th>
                           <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                             Total & Status
                           </th>
                           <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                             Aksi
                           </th>
                         </tr>
                       </thead>
                       <tbody className="bg-white divide-y divide-gray-200">
                         {transaksiList.map((transaksi) => (
                           <tr key={transaksi.id} className="hover:bg-blue-50 transition-colors duration-200">
                             <td className="px-4 py-4">
                               <div className="text-sm font-bold text-gray-900">
                                 {transaksi.kode_transaksi}
                               </div>
                               <div className="text-xs text-gray-500 mt-1">
                                 {formatDate(transaksi.tanggal_servis)}
                               </div>
                               <div className="text-xs text-gray-400 mt-1">
                                 Dibuat: {formatDate(transaksi.created_at)}
                               </div>
                             </td>
                             <td className="px-4 py-4">
                               <div className="text-sm font-bold text-gray-900">
                                 {transaksi.nama_pelanggan}
                               </div>
                               <div className="text-xs text-gray-500 mt-1">
                                 {transaksi.jenis_kendaraan}
                               </div>
                               <div className="text-xs text-gray-500">
                                 {transaksi.no_polisi}
                               </div>
                             </td>
                             <td className="px-4 py-4">
                               <div className="text-sm font-bold text-gray-900">
                                 {transaksi.nama_mekanik || 'Belum ditentukan'}
                               </div>
                               <div className="text-xs text-gray-500 mt-1">
                                 {transaksi.spesialisasi || ''}
                               </div>
                             </td>
                             <td className="px-4 py-4">
                               <div className="text-sm font-bold text-gray-900">
                                 {formatCurrency(transaksi.total_bayar)}
                               </div>
                               <div className="text-xs text-gray-500 mt-1">
                                 {transaksi.metode_bayar}
                               </div>
                               <div className="mt-2">
                                 {getStatusTransaksiBadge(transaksi.status_transaksi || 'draft')}
                               </div>
                             </td>
                             <td className="px-4 py-4">
                               <div className="flex space-x-2">
                                 <button
                                   onClick={() => loadTransaksiDetail(transaksi.id)}
                                   className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                                   title="Lihat Detail"
                                 >
                                   <EyeIcon className="h-4 w-4" />
                                 </button>
                                 <button
                                   onClick={() => handlePrint(transaksi)}
                                   className="p-2 text-green-600 hover:text-green-900 hover:bg-green-50 rounded-lg transition-colors duration-200"
                                   title="Cetak"
                                 >
                                   <PrinterIcon className="h-4 w-4" />
                                 </button>
                                 {(transaksi.status_transaksi !== 'paid' && transaksi.status_transaksi !== 'batal') && (
                                   <button
                                     onClick={() => handleEditTransaksi(transaksi)}
                                     className="px-3 py-1 text-xs bg-orange-100 text-orange-700 hover:bg-orange-200 rounded-lg font-medium transition-colors duration-200"
                                     title="Edit Transaksi"
                                   >
                                     Edit
                                   </button>
                                 )}
                               </div>
                             </td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>

                   {/* Mobile Card View */}
                   <div className="lg:hidden">
                     <div className="divide-y divide-gray-200">
                       {transaksiList.map((transaksi) => (
                         <div key={transaksi.id} className="p-4 hover:bg-gray-50 transition-colors duration-200">
                           <div className="flex justify-between items-start mb-3">
                             <div>
                               <div className="text-sm font-bold text-gray-900">
                                 {transaksi.kode_transaksi}
                               </div>
                               <div className="text-xs text-gray-500 mt-1">
                                 {formatDate(transaksi.tanggal_servis)}
                               </div>
                             </div>
                             <div className="text-right">
                               {getStatusTransaksiBadge(transaksi.status_transaksi || 'draft')}
                             </div>
                           </div>
                           
                           <div className="grid grid-cols-2 gap-3 mb-3">
                             <div>
                               <div className="text-xs text-gray-500">Pelanggan</div>
                               <div className="text-sm font-medium text-gray-900">
                                 {transaksi.nama_pelanggan}
                               </div>
                               <div className="text-xs text-gray-500">
                                 {transaksi.jenis_kendaraan} - {transaksi.no_polisi}
                               </div>
                             </div>
                             <div>
                               <div className="text-xs text-gray-500">Mekanik</div>
                               <div className="text-sm font-medium text-gray-900">
                                 {transaksi.nama_mekanik || 'Belum ditentukan'}
                               </div>
                               <div className="text-xs text-gray-500">
                                 {transaksi.spesialisasi || ''}
                               </div>
                             </div>
                           </div>
                           
                           <div className="flex justify-between items-center">
                             <div>
                               <div className="text-sm font-bold text-gray-900">
                                 {formatCurrency(transaksi.total_bayar)}
                               </div>
                               <div className="text-xs text-gray-500">
                                 {transaksi.metode_bayar}
                               </div>
                             </div>
                             <div className="flex space-x-2">
                               <button
                                 onClick={() => loadTransaksiDetail(transaksi.id)}
                                 className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                                 title="Lihat Detail"
                               >
                                 <EyeIcon className="h-4 w-4" />
                               </button>
                               <button
                                 onClick={() => handlePrint(transaksi)}
                                 className="p-2 text-green-600 hover:text-green-900 hover:bg-green-50 rounded-lg transition-colors duration-200"
                                 title="Cetak"
                               >
                                 <PrinterIcon className="h-4 w-4" />
                               </button>
                               {(transaksi.status_transaksi !== 'paid' && transaksi.status_transaksi !== 'batal') && (
                                 <button
                                   onClick={() => handleEditTransaksi(transaksi)}
                                   className="px-3 py-1 text-xs bg-orange-100 text-orange-700 hover:bg-orange-200 rounded-lg font-medium transition-colors duration-200"
                                   title="Edit Transaksi"
                                 >
                                   Edit
                                 </button>
                               )}
                             </div>
                           </div>
                         </div>
                       ))}
                     </div>
                   </div>
                 </>
               ) : (
                <div className="text-center py-16">
                  <div className="flex flex-col items-center">
                    <svg className="h-16 w-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-lg font-medium text-gray-500">Tidak ada transaksi ditemukan</p>
                    <p className="text-sm text-gray-400 mt-2">Coba ubah filter pencarian atau buat transaksi baru</p>
                  </div>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="bg-gray-50 px-4 sm:px-6 py-4 border-t border-gray-200">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
                    <div className="text-xs sm:text-sm text-gray-600 font-medium text-center sm:text-left">
                      Menampilkan <span className="font-bold text-gray-900">{((currentPage - 1) * limit) + 1}</span> - <span className="font-bold text-gray-900">{Math.min(currentPage * limit, totalData)}</span> dari <span className="font-bold text-gray-900">{totalData}</span> transaksi
                    </div>
                    
                    <div className="flex items-center justify-center space-x-2">
                      <button
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        className="px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 font-medium transition-colors duration-200 flex items-center"
                      >
                        <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                        <span className="hidden sm:inline">Sebelumnya</span>
                        <span className="sm:hidden">Prev</span>
                      </button>
                      
                      <div className="flex items-center space-x-1">
                        {/* Show page numbers for larger screens */}
                        <div className="hidden sm:flex items-center space-x-1">
                          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                            let pageNum;
                            if (totalPages <= 5) {
                              pageNum = i + 1;
                            } else if (currentPage <= 3) {
                              pageNum = i + 1;
                            } else if (currentPage >= totalPages - 2) {
                              pageNum = totalPages - 4 + i;
                            } else {
                              pageNum = currentPage - 2 + i;
                            }
                            
                            return (
                              <button
                                key={pageNum}
                                onClick={() => setCurrentPage(pageNum)}
                                className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors duration-200 ${
                                  currentPage === pageNum
                                    ? 'bg-blue-600 text-white'
                                    : 'text-gray-700 hover:bg-gray-100 border border-gray-300'
                                }`}
                              >
                                {pageNum}
                              </button>
                            );
                          })}
                        </div>
                        
                        {/* Show current page info for mobile */}
                        <div className="sm:hidden px-3 py-2 text-sm font-bold text-blue-600 bg-blue-50 rounded-lg border border-blue-200">
                          {currentPage} / {totalPages}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 font-medium transition-colors duration-200 flex items-center"
                      >
                        <span className="hidden sm:inline">Selanjutnya</span>
                        <span className="sm:hidden">Next</span>
                        <svg className="h-4 w-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

        {/* Detail Modal */}
        {showDetailModal && selectedTransaksi && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" onClick={() => setShowDetailModal(false)}>
            <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-white border-b border-gray-200 px-8 py-6 rounded-t-xl">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                    <svg className="h-6 w-6 mr-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Detail Transaksi {selectedTransaksi.kode_transaksi}
                  </h2>
                  <button
                    onClick={() => setShowDetailModal(false)}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="p-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                  {/* Informasi Pelanggan */}
                  <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl border border-blue-200">
                    <h3 className="font-bold text-gray-900 mb-4 text-lg flex items-center">
                      <svg className="h-5 w-5 mr-2 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Informasi Pelanggan
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div><span className="font-semibold text-gray-700">Nama:</span> <span className="text-gray-900">{selectedTransaksi.nama_pelanggan}</span></div>
                      <div><span className="font-semibold text-gray-700">Telepon:</span> <span className="text-gray-900">{selectedTransaksi.no_telepon}</span></div>
                      <div><span className="font-semibold text-gray-700">Kendaraan:</span> <span className="text-gray-900">{selectedTransaksi.jenis_kendaraan}</span></div>
                      <div><span className="font-semibold text-gray-700">No. Polisi:</span> <span className="text-gray-900">{selectedTransaksi.no_polisi}</span></div>
                      <div><span className="font-semibold text-gray-700">Kilometer:</span> <span className="text-gray-900">{selectedTransaksi.kilometer_saat_ini ? `${selectedTransaksi.kilometer_saat_ini.toLocaleString()} km` : '-'}</span></div>
                    </div>
                  </div>

                  {/* Informasi Transaksi */}
                  <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-xl border border-green-200">
                    <h3 className="font-bold text-gray-900 mb-4 text-lg flex items-center">
                      <svg className="h-5 w-5 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      Informasi Transaksi
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div><span className="font-semibold text-gray-700">Tanggal Servis:</span> <span className="text-gray-900">{formatDate(selectedTransaksi.tanggal_servis)}</span></div>
                      <div><span className="font-semibold text-gray-700">Status:</span> {getStatusTransaksiBadge(selectedTransaksi.status_transaksi || 'draft')}</div>
                      <div><span className="font-semibold text-gray-700">Metode Bayar:</span> <span className="text-gray-900">{selectedTransaksi.metode_bayar}</span></div>
                      <div><span className="font-semibold text-gray-700">Estimasi Selesai:</span> <span className="text-gray-900">{selectedTransaksi.estimasi_selesai ? formatDate(selectedTransaksi.estimasi_selesai) : '-'}</span></div>
                      <div><span className="font-semibold text-gray-700">Catatan:</span> <span className="text-gray-900">{selectedTransaksi.catatan_keluhan || '-'}</span></div>
                    </div>
                  </div>

                  {/* Informasi Mekanik */}
                  <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-6 rounded-xl border border-orange-200">
                    <h3 className="font-bold text-gray-900 mb-4 text-lg flex items-center">
                      <svg className="h-5 w-5 mr-2 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Informasi Mekanik
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div><span className="font-semibold text-gray-700">Nama Mekanik:</span> <span className="text-gray-900">{selectedTransaksi.nama_mekanik || 'Belum ditentukan'}</span></div>
                      <div><span className="font-semibold text-gray-700">Telepon:</span> <span className="text-gray-900">{selectedTransaksi.mekanik_telepon || '-'}</span></div>
                      <div><span className="font-semibold text-gray-700">Spesialisasi:</span> <span className="text-gray-900">{selectedTransaksi.spesialisasi || '-'}</span></div>
                    </div>
                  </div>
                </div>

                {/* Layanan */}
                {selectedTransaksi.layanan && selectedTransaksi.layanan.length > 0 && (
                  <div className="mb-8">
                    <h3 className="font-bold text-gray-900 mb-4 text-xl flex items-center">
                      <svg className="h-6 w-6 mr-3 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                      </svg>
                      Layanan
                    </h3>
                    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gradient-to-r from-purple-50 to-purple-100">
                          <tr>
                            <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider">Layanan</th>
                            <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider">Harga</th>
                            <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider">Jumlah</th>
                            <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {selectedTransaksi.layanan.map((layanan, index) => (
                            <tr key={index} className="hover:bg-purple-50 transition-colors duration-200">
                              <td className="px-6 py-4 text-sm font-medium text-gray-900">{layanan.nama_layanan}</td>
                              <td className="px-6 py-4 text-sm text-gray-900">{formatCurrency(layanan.harga)}</td>
                              <td className="px-6 py-4 text-sm text-gray-900">{layanan.jumlah}</td>
                              <td className="px-6 py-4 text-sm font-bold text-gray-900">{formatCurrency(layanan.subtotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                  </div>
                </div>
              )}

              {/* Barang */}
              {selectedTransaksi.barang && selectedTransaksi.barang.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-semibold text-gray-900 mb-3">Barang</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Barang</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Harga</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Jumlah</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {selectedTransaksi.barang.map((barang, index) => (
                          <tr key={index}>
                            <td className="px-4 py-2 text-sm text-gray-900">{barang.nama_barang}</td>
                            <td className="px-4 py-2 text-sm text-gray-900">{formatCurrency(barang.harga_jual)}</td>
                            <td className="px-4 py-2 text-sm text-gray-900">{barang.jumlah}</td>
                            <td className="px-4 py-2 text-sm font-medium text-gray-900">{formatCurrency(barang.subtotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Total */}
              <div className="mt-6 bg-gray-50 p-4 rounded-lg">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Total Layanan:</span>
                    <span className="font-medium">{formatCurrency(selectedTransaksi.total_layanan)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Total Barang:</span>
                    <span className="font-medium">{formatCurrency(selectedTransaksi.total_barang)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Diskon:</span>
                    <span className="font-medium text-red-600">-{formatCurrency(selectedTransaksi.diskon)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Subtotal:</span>
                    <span className="font-medium">{formatCurrency(selectedTransaksi.total_biaya)}</span>
                  </div>
                  
                  <div className="flex justify-between text-sm">
                    <span>Tarif Layanan:</span>
                    <span className="font-medium">{formatCurrency(selectedTransaksi.nilai_tarif_layanan)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Pajak ({selectedTransaksi.pajak}%):</span>
                    <span className="font-medium">{formatCurrency(selectedTransaksi.nilai_pajak)}</span>
                  </div>
                  <hr />
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total Bayar:</span>
                    <span className="text-green-600">{formatCurrency(selectedTransaksi.total_bayar)}</span>
                  </div>
                   <div className="flex justify-between text-lg font-bold">
                    <span>Total Bayar ( Setelah Pembulatan):</span>
                    <span className="text-green-600">{formatCurrency(selectedTransaksi.total_bulat)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>Uang Di Terima :</span>
                    <span className="text-green-600">{formatCurrency(selectedTransaksi.nominal_diterima)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>Kembalian :</span>
                    <span className="text-green-600">{formatCurrency(selectedTransaksi.kembalian)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end space-x-3">
                <button
                  onClick={() => handlePrint(selectedTransaksi)}
                  className="btn-secondary flex items-center"
                >
                  <PrinterIcon className="h-4 w-4 mr-2" />
                  Cetak
                </button>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="btn-primary"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
          </div>
        )}

        {/* Edit Modal */}
        {showEditModal && editTransaksi && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-8 py-6 rounded-t-xl">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                    <svg className="h-6 w-6 mr-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit Transaksi {editTransaksi.kode_transaksi}
                  </h2>
                  <button
                    onClick={() => {
                      setShowEditModal(false);
                      setSelectedStatus('');
                      setMetodeBayar('tunai');
                      setNominalDiterima('');
                      setKembalian(0);
                    }}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="px-8 py-6">

              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const estimasiSelesai = formData.get('estimasi_selesai') as string;
                const kilometerSaatIni = formData.get('kilometer_saat_ini') as string;
                const statusTransaksi = formData.get('status_transaksi') as string;
                
                // Validasi khusus sebelum submit untuk status 'paid'
                if (statusTransaksi === 'paid') {
                  // Clear error sebelumnya
                  setError('');
                  
                  // Validasi metode bayar
                  if (!metodeBayar) {
                    setError('Silakan pilih metode bayar terlebih dahulu sebelum menyimpan status Paid');
                    return;
                  }
                  
                  // Validasi untuk pembayaran tunai
                  if (metodeBayar === 'tunai') {
                    if (!nominalDiterima || nominalDiterima.trim() === '') {
                      setError('Nominal yang diterima harus diisi untuk pembayaran tunai');
                      // Focus ke input nominal diterima
                      const nominalInput = document.querySelector('input[placeholder*="nominal yang diterima"]') as HTMLInputElement;
                      if (nominalInput) {
                        nominalInput.focus();
                        nominalInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                      return;
                    }
                    
                    const nominalDiterimaNum = parseFormattedNumber(nominalDiterima);
                    if (isNaN(nominalDiterimaNum) || nominalDiterimaNum <= 0) {
                      setError('Nominal yang diterima harus berupa angka yang valid dan lebih dari 0');
                      return;
                    }
                    
                    if (nominalDiterimaNum < totalBulatMemoized) {
                      setError(`Nominal yang diterima (${formatCurrency(nominalDiterimaNum)}) tidak boleh kurang dari total yang harus dibayar (${formatCurrency(totalBulatMemoized)})`);
                      return;
                    }
                  }
                }
                
                // Validasi data barang dan layanan
                if (editBarang.length === 0 && editLayanan.length === 0) {
                  setError('Transaksi harus memiliki minimal satu barang atau layanan. Silakan tambahkan barang atau layanan terlebih dahulu.');
                  return;
                }
                
                // Determine which total to use for payment calculations
                const finalTotalBayar = statusTransaksi === 'paid' ? calculateTotals.totalBiaya : editTransaksi.total_bayar;
                
                const updatedData = {
                  catatan_keluhan: formData.get('catatan_keluhan'),
                  status_transaksi: statusTransaksi,
                  estimasi_selesai: estimasiSelesai ? new Date(estimasiSelesai).toISOString().slice(0, 19).replace('T', ' ') : null,
                  kilometer_saat_ini: kilometerSaatIni ? parseInt(kilometerSaatIni) : null,
                  ...(statusTransaksi === 'batal' && { alasan_batal: formData.get('alasan_batal') || 'Transaksi dibatalkan' }),
                  // Include updated items and services
                  barang: editBarang,
                  layanan: editLayanan,
                  // Use consistent total for payment calculations
                  total_bayar: finalTotalBayar
                };
                handleUpdateTransaksi(updatedData);
              }}>
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Catatan Keluhan
                    </label>
                    <textarea
                      name="catatan_keluhan"
                      defaultValue={editTransaksi.catatan_keluhan || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows={3}
                    />
                  </div>

                 

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Estimasi Selesai
                    </label>
                    <input
                      type="datetime-local"
                      name="estimasi_selesai"
                      defaultValue={editTransaksi.estimasi_selesai ? (() => {
                        const date = new Date(editTransaksi.estimasi_selesai);
                        return !isNaN(date.getTime()) ? date.toISOString().slice(0, 16) : '';
                      })() : ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kilometer Saat Ini
                    </label>
                    <input
                      type="number"
                      name="kilometer_saat_ini"
                      defaultValue={editTransaksi.kilometer_saat_ini || ''}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Masukkan kilometer"
                    />
                  </div>

                       <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status Transaksi
                    </label>
                    <select
                      name="status_transaksi"
                      defaultValue={editTransaksi.status_transaksi || 'draft'}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      onChange={(e) => {
                        const statusSelect = e.target;
                        const newStatus = e.target.value;
                        
                        // Update selected status state
                        setSelectedStatus(newStatus);
                        
                        const alasanBatalDiv = statusSelect.parentElement?.nextElementSibling as HTMLElement;
                        if (alasanBatalDiv && alasanBatalDiv.classList.contains('alasan-batal-field')) {
                          alasanBatalDiv.style.display = newStatus === 'batal' ? 'block' : 'none';
                        }
                        
                        // Show/hide payment fields
                        const paymentFields = document.getElementById('payment-fields');
                        if (paymentFields) {
                          paymentFields.style.display = newStatus === 'paid' ? 'block' : 'none';
                        }
                        
                        // Reset payment fields when status changes
                        if (newStatus !== 'paid') {
                          setMetodeBayar('tunai');
                          setNominalDiterima('');
                          setKembalian(0);
                        }
                      }}
                    >
                      <option value="draft">Draft</option>
                      <option value="in_progress">In Progress</option>
                      <option value="waiting_approval">Waiting Approval</option>
                      <option value="done">Done</option>
                      <option value="paid">Paid</option>
                      <option value="batal">Batal</option>
                    </select>
                  </div>

                  <div className="alasan-batal-field" style={{ display: editTransaksi.status_transaksi === 'batal' ? 'block' : 'none' }}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Alasan Pembatalan
                    </label>
                    <textarea
                      name="alasan_batal"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      rows={2}
                      placeholder="Masukkan alasan pembatalan transaksi"
                    />
                  </div>

                  {/* Edit Barang Section */}
                  <div className="border-t pt-4">
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="text-sm font-semibold text-gray-900">Daftar Barang</h4>
                      <button
                        type="button"
                        onClick={() => setShowAddBarangModal(true)}
                        className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700"
                      >
                        + Tambah Barang
                      </button>
                    </div>
                    
                    {editBarang.length > 0 ? (
                      <div className="border rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 border-b">
                            <tr>
                              <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">BARANG</th>
                              <th className="text-center px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">JUMLAH</th>
                              <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">HARGA</th>
                              <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">SUBTOTAL</th>
                              <th className="text-center px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">AKSI</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {editBarang.map((item, index) => (
                              <tr key={item.id} className="hover:bg-gray-50">
                                <td className="px-3 py-2">
                                  <div className="text-sm font-medium text-gray-900">{item.nama_barang}</div>
                                  <div className="text-xs text-gray-500">Kode: {item.id}</div>
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="flex items-center justify-center space-x-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (parseInt(item.jumlah) > 1) {
                                          const newJumlah = parseInt(item.jumlah) - 1;
                                          // Update local state immediately for responsive UI
                                          const updatedBarang = [...editBarang];
                                          updatedBarang[index] = {
                                            ...item,
                                            jumlah: newJumlah,
                                            subtotal: item.harga_jual * newJumlah
                                          };
                                          setEditBarang(updatedBarang);
                                          
                                          // Show notification
                                          const notification = document.createElement('div');
                                          notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
                                          notification.textContent = `${item.nama_barang} dikurangi menjadi ${newJumlah}`;
                                          document.body.appendChild(notification);
                                          setTimeout(() => {
                                            notification.style.opacity = '0';
                                            setTimeout(() => document.body.removeChild(notification), 300);
                                          }, 1000);
                                          
                                          // Call debounced API update
                                          debouncedQuantityUpdate(index, newJumlah);
                                        }
                                      }}
                                      className="w-6 h-6 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                      disabled={parseInt(item.jumlah) <= 1}
                                      title="Kurangi jumlah"
                                    >
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                                      </svg>
                                    </button>
                                    <input
                                      type="number"
                                      min="1"
                                      max={item.stok_tersedia || 999}
                                      value={item.jumlah}
                                      readOnly
                                      className="w-12 px-1 py-1 text-xs border rounded text-center bg-gray-100 cursor-not-allowed"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newJumlah = parseInt(item.jumlah) + 1;
                                        // Update local state immediately for responsive UI
                                        const updatedBarang = [...editBarang];
                                        updatedBarang[index] = {
                                          ...item,
                                          jumlah: newJumlah,
                                          subtotal: item.harga_jual * newJumlah
                                        };
                                        setEditBarang(updatedBarang);
                                        
                                        // Show notification
                                        const notification = document.createElement('div');
                                        notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
                                        notification.textContent = `${item.nama_barang} ditambah menjadi ${newJumlah}`;
                                        document.body.appendChild(notification);
                                        setTimeout(() => {
                                          notification.style.opacity = '0';
                                          setTimeout(() => document.body.removeChild(notification), 300);
                                        }, 1000);
                                        
                                        // Call debounced API update
                                        debouncedQuantityUpdate(index, newJumlah);
                                      }}
                                      className="w-6 h-6 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded text-gray-700"
                                      title="Tambah jumlah"
                                    >
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                      </svg>
                                    </button>
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-right text-sm text-gray-900">
                                  {formatCurrency(item.harga_jual)}
                                </td>
                                <td className="px-3 py-2 text-right text-sm font-medium text-gray-900">
                                  {formatCurrency(item.subtotal)}
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const updatedBarang = editBarang.filter((_, i) => i !== index);
                                      setEditBarang(updatedBarang);
                                      // Update to database
                                      await updateTransaksiItems(updatedBarang, editLayanan);
                                    }}
                                    className="text-red-600 hover:text-red-800 p-1"
                                    title="Hapus item"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500 text-center py-8 border rounded-lg bg-red-50 border-red-200">
                        <svg className="mx-auto h-12 w-12 text-red-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.314 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <div className="font-medium text-red-800 mb-1">Tidak ada barang</div>
                        <div className="text-red-600">Transaksi ini belum memiliki barang. Silakan tambahkan barang terlebih dahulu.</div>
                      </div>
                    )}
                  </div>

                  {/* Edit Layanan Section */}
                  <div className="border-t pt-4">
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="text-sm font-semibold text-gray-900">Daftar Layanan</h4>
                      <button
                        type="button"
                        onClick={async () => {
                          await loadAvailableLayanan();
                          setShowAddLayananModal(true);
                        }}
                        className="text-sm bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700"
                      >
                        + Tambah Layanan
                      </button>
                    </div>
                    
                    {editLayanan.length > 0 ? (
                      <div className=" border rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 border-b">
                            <tr>
                              <th className="text-left px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">LAYANAN</th>
                              <th className="text-center px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">JUMLAH</th>
                              <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">HARGA</th>
                              <th className="text-right px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">SUBTOTAL</th>
                              <th className="text-center px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider">AKSI</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {editLayanan.map((item, index) => (
                              <tr key={item.id} className="hover:bg-gray-50">
                                <td className="px-3 py-2">
                                  <div className="text-sm font-medium text-gray-900">{item.nama_layanan}</div>
                                  <div className="text-xs text-gray-500">Kode: {item.id}</div>
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="flex items-center justify-center space-x-1">
                                    {/* <button
                                      type="button"
                                      onClick={() => {
                                        if (item.jumlah > 1) {
                                          const newJumlah = item.jumlah - 1;
                                          const updatedLayanan = [...editLayanan];
                                          updatedLayanan[index] = {
                                            ...item,
                                            jumlah: newJumlah,
                                            subtotal: item.harga * newJumlah
                                          };
                                          setEditLayanan(updatedLayanan);
                                          // Show notification
                                          const notification = document.createElement('div');
                                          notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
                                          notification.textContent = `Jumlah ${item.nama_layanan} dikurangi menjadi ${newJumlah}`;
                                          document.body.appendChild(notification);
                                          setTimeout(() => {
                                            notification.style.opacity = '0';
                                            setTimeout(() => document.body.removeChild(notification), 300);
                                          }, 2000);
                                        }
                                      }}
                                      className="w-6 h-6 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                      disabled={item.jumlah <= 1}
                                      title="Kurangi jumlah"
                                    >
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                                      </svg>
                                    </button> */}
                                    <input
                                      type="number"
                                      min="1"
                                      value={item.jumlah}
                                      readOnly
                                      className="w-12 px-1 py-1 text-xs border rounded text-center bg-gray-100 cursor-not-allowed"
                                    />
                                    {/* <button
                                      type="button"
                                      onClick={() => {
                                        const newJumlah = item.jumlah + 1;
                                        const updatedLayanan = [...editLayanan];
                                        updatedLayanan[index] = {
                                          ...item,
                                          jumlah: newJumlah,
                                          subtotal: item.harga * newJumlah
                                        };
                                        setEditLayanan(updatedLayanan);
                                        // Show notification
                                        const notification = document.createElement('div');
                                        notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
                                        notification.textContent = `Jumlah ${item.nama_layanan} ditambah menjadi ${newJumlah}`;
                                        document.body.appendChild(notification);
                                        setTimeout(() => {
                                          notification.style.opacity = '0';
                                          setTimeout(() => document.body.removeChild(notification), 300);
                                        }, 2000);
                                      }}
                                      className="w-6 h-6 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded text-gray-700"
                                      title="Tambah jumlah"
                                    >
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                      </svg>
                                    </button> */}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-right text-sm text-gray-900">
                                  <input
                                    type="number"
                                    min="0"
                                    step="1000"
                                    readOnly
                                    value={item.harga}
                                    onChange={(e) => {
                                      const newHarga = parseFloat(e.target.value) || 0;
                                      handleLayananHargaChange(index, newHarga);
                                    }}
                                    className="w-20 px-2 py-1 text-xs border rounded text-right"
                                    placeholder="Harga"
                                  />
                                </td>
                                <td className="px-3 py-2 text-right text-sm font-medium text-gray-900">
                                  {formatCurrency(item.subtotal)}
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const updatedLayanan = editLayanan.filter((_, i) => i !== index);
                                      setEditLayanan(updatedLayanan);
                                      // Update to database
                                      await updateTransaksiItems(editBarang, updatedLayanan);
                                    }}
                                    className="text-red-600 hover:text-red-800 p-1"
                                    title="Hapus layanan"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500 text-center py-8 border rounded-lg bg-red-50 border-red-200">
                        <svg className="mx-auto h-12 w-12 text-red-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.314 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <div className="font-medium text-red-800 mb-1">Tidak ada layanan</div>
                        <div className="text-red-600">Transaksi ini belum memiliki layanan. Silakan tambahkan layanan terlebih dahulu.</div>
                      </div>
                    )}
                  </div>

                  {/* Ringkasan Keuangan */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Total Layanan:</span>
                        <span className="font-medium">{formatCurrency(calculateTotals.totalLayanan)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Total Barang:</span>
                        <span className="font-medium">{formatCurrency(calculateTotals.totalBarang)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Subtotal:</span>
                        <span className="font-medium">{formatCurrency(calculateTotals.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Diskon:</span>
                        <span className="font-medium text-red-600">-{formatCurrency(editTransaksi.diskon || 0)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Tarif Layanan:</span>
                        <span className="font-medium">{formatCurrency(calculateTotals.tarifLayanan)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Pajak ({editTransaksi.pajak || 0}%):</span>
                        <span className="font-medium">{formatCurrency(calculateTotals.pajak)}</span>
                      </div>
                      <hr />
                      <div className="flex justify-between text-lg font-bold">
                        <span>Total Bayar:</span>
                        <span className="text-green-600">{formatCurrency(calculateTotals.totalBiaya)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Payment Fields - hanya muncul jika status paid */}
                  <div id="payment-fields" style={{ display: 'none' }}>
                    <div className="bg-blue-50 p-4 rounded-lg mb-4">
                      <h4 className="text-sm font-semibold text-blue-900 mb-3">Informasi Pembayaran</h4>
                      
                      {/* Peringatan Validasi */}
                      <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-4">
                        <div className="flex">
                          <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <div className="ml-3">
                            <h3 className="text-sm font-medium text-yellow-800">
                              Perhatian!
                            </h3>
                            <div className="mt-2 text-sm text-yellow-700">
                              <ul className="list-disc list-inside space-y-1">
                                <li>Metode pembayaran <strong>wajib dipilih</strong></li>
                                <li>Untuk pembayaran <strong>Cash</strong>: Nominal diterima harus diisi dan tidak boleh kurang dari total yang harus dibayar</li>
                                <li>Untuk pembayaran <strong>Non-Cash</strong>: Sistem akan otomatis menggunakan total asli tanpa pembulatan</li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Total Asli vs Total Bulat */}
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Total Asli
                          </label>
                          <div className="text-sm font-medium text-gray-900">
                            {formatCurrency(calculateTotals.totalBiaya)}
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Total Bulat (Cash)
                          </label>
                          <div className="text-sm font-medium text-green-600">
                            {formatCurrency(Math.ceil(calculateTotals.totalBiaya / 100) * 100)}
                          </div>
                          {(Math.ceil(calculateTotals.totalBiaya / 100) * 100 - calculateTotals.totalBiaya) !== 0 && (
                              <p className="text-xs text-gray-500 mt-1">
                                Selisih: {formatCurrency(Math.ceil(calculateTotals.totalBiaya / 100) * 100 - calculateTotals.totalBiaya)}
                              </p>
                            )}
                        </div>
                      </div>
                      
                      {/* Metode Bayar */}
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Metode Bayar <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={metodeBayar}
                          onChange={(e) => handleMetodeBayarChange(e.target.value)}
                          className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 ${
                            selectedStatus === 'paid' && (!metodeBayar) 
                              ? 'border-red-300 focus:ring-red-500 focus:border-red-500' 
                              : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                          }`}
                          required={selectedStatus === 'paid'}
                        >
                          <option value="">Pilih Metode Bayar</option>
                          <option value="tunai">Tunai</option>
                          <option value="transfer">Transfer</option>
                          <option value="debit">Debit</option>
                        </select>
                        {selectedStatus === 'paid' && !metodeBayar && (
                          <p className="text-red-500 text-xs mt-1">Pilih metode bayar untuk melanjutkan</p>
                        )}
                      </div>
                      
                      {/* Tunai Payment Fields */}
                      {metodeBayar === 'tunai' && (
                        <div className="space-y-6">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Nominal Diterima <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={nominalDiterima}
                              onChange={(e) => handleNominalDiterimaChange(e.target.value)}
                              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 ${
                                selectedStatus === 'paid' && (!nominalDiterima || nominalDiterima.trim() === '') 
                                  ? 'border-red-300 focus:ring-red-500 focus:border-red-500' 
                                  : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                              }`}
                              placeholder="Masukkan nominal yang diterima (contoh: 152.000)"
                              required={selectedStatus === 'paid' && metodeBayar === 'tunai'}
                            />
                            {selectedStatus === 'paid' && (!nominalDiterima || nominalDiterima.trim() === '') && (
                              <p className="text-red-500 text-xs mt-1">Nominal diterima wajib diisi untuk pembayaran tunai</p>
                            )}
                            {nominalDiterima && parseFormattedNumber(nominalDiterima) < totalBulatMemoized && (
                              <p className="text-red-500 text-xs mt-1">
                                Nominal diterima tidak boleh kurang dari total yang harus dibayar ({formatCurrency(totalBulatMemoized)})
                              </p>
                            )}
                          </div>
                          
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Kembalian
                            </label>
                            <div className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700 font-medium">
                              {formatCurrency(kembalian)}
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Transfer/Debit Info */}
                      {(metodeBayar === 'transfer' || metodeBayar === 'debit') && (
                        <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
                          <p className="text-sm text-yellow-800">
                            <strong>Catatan:</strong> Untuk pembayaran {metodeBayar}, total yang dibayar adalah nominal asli tanpa pembulatan: <strong>{formatCurrency(editTransaksi.total_bayar)}</strong>
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  
                </div>

                <div className="mt-6 flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      setSelectedStatus('');
                      setMetodeBayar('tunai');
                      setNominalDiterima('');
                      setKembalian(0);
                    }}
                    className="btn-secondary"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading || !isFormValidForPaid()}
                    className={`btn-primary ${
                      isLoading || !isFormValidForPaid()
                        ? 'opacity-50 cursor-not-allowed' 
                        : 'hover:bg-blue-700'
                    }`}
                  >
                    {isLoading ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
          </div>
        )}

        {/* Add Barang Modal */}
        {showAddBarangModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[85vh] flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold">Tambah Barang</h3>
                <button
                  onClick={() => {
                    setShowAddBarangModal(false);
                    setBarangSearch(''); // Reset search when closing modal
                    setSelectedBarangId(null);
                    setShowBarangDropdown(false);
                  }}
                  className="text-gray-400 hover:text-gray-600 text-2xl"
                >
                  ×
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto min-h-[60vh]">
                <div className="space-y-4">
                  <div className="relative" ref={barangDropdownRef}>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Pilih Barang {availableBarang.length > 100 && '(Gunakan pencarian untuk data lebih dari 100 item)'}
                    </label>
                    <input
                      type="text"
                      value={barangSearch}
                      onChange={handleBarangSearchChange}
                      onFocus={() => setShowBarangDropdown(true)}
                      placeholder={availableBarang.length > 100 ? "Ketik untuk mencari barang..." : "Ketik untuk mencari atau pilih dari daftar..."}
                      className="w-full px-4 py-3 text-base border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      autoComplete="off"
                    />
                    
                    {/* Dropdown daftar barang */}
                    {showBarangDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-96 overflow-y-auto">
                        {/* Tampilkan hasil pencarian jika ada search term */}
                        {barangSearch ? (
                          filteredAvailableBarang.length > 0 ? (
                            <>
                              {filteredAvailableBarang.slice(0, 50).map((barang) => (
                                <div
                                  key={barang.id}
                                  onClick={() => handleBarangSelect(barang)}
                                  className="px-4 py-3 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="flex justify-between items-start">
                                    <div className="flex-1 pr-4">
                                      <div className="font-medium text-gray-900 text-base">{barang.nama_barang}</div>
                                      <div className="text-sm text-green-600 font-medium mt-1">
                                        Harga: {formatCurrency(barang.harga_jual)}
                                      </div>
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                      <div className={`text-sm font-medium ${
                                        barang.stok > 10 ? 'text-green-600' : 
                                        barang.stok > 0 ? 'text-yellow-600' : 'text-red-600'
                                      }`}>
                                        Stok: {barang.stok}
                                      </div>
                                      {barang.stok <= 5 && barang.stok > 0 && (
                                        <div className="text-xs text-orange-500 mt-1">Stok Terbatas</div>
                                      )}
                                      {barang.stok === 0 && (
                                        <div className="text-xs text-red-500 mt-1">Habis</div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {filteredAvailableBarang.length > 50 && (
                                <div className="px-4 py-3 text-sm text-gray-500 text-center bg-gray-50">
                                  Menampilkan 50 dari {filteredAvailableBarang.length} hasil. Ketik lebih spesifik untuk mempersempit pencarian.
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="px-4 py-3 text-sm text-gray-500 text-center">
                              Tidak ada barang yang ditemukan dengan kata kunci "{barangSearch}"
                            </div>
                          )
                        ) : (
                          /* Tampilkan semua barang (maksimal 100) jika tidak ada search term */
                          availableBarang.length > 100 ? (
                            <div className="px-4 py-4 text-sm text-gray-600 text-center bg-blue-50">
                              <div className="mb-2">📦 Terdapat {availableBarang.length} barang tersedia</div>
                              <div className="text-xs text-gray-500">
                                Silakan ketik nama barang untuk mencari
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="px-4 py-2 text-xs text-gray-500 bg-gray-50 border-b">
                                Menampilkan semua {availableBarang.filter(item => !editBarang.some(existing => existing.id === item.id)).length} barang tersedia
                              </div>
                              {availableBarang
                                .filter(item => !editBarang.some(existing => existing.id === item.id))
                                .map((barang) => (
                                <div
                                  key={barang.id}
                                  onClick={() => handleBarangSelect(barang)}
                                  className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                      <div className="font-medium text-gray-900">{barang.nama_barang}</div>
                                      <div className="text-sm text-green-600 font-medium">
                                        Harga: {formatCurrency(barang.harga_jual)}
                                      </div>
                                    </div>
                                    <div className="text-right">
                                      <div className={`text-sm font-medium ${
                                        barang.stok > 10 ? 'text-green-600' : 
                                        barang.stok > 0 ? 'text-yellow-600' : 'text-red-600'
                                      }`}>
                                        Stok: {barang.stok}
                                      </div>
                                      {barang.stok <= 5 && barang.stok > 0 && (
                                        <div className="text-xs text-orange-500">Stok Terbatas</div>
                                      )}
                                      {barang.stok === 0 && (
                                        <div className="text-xs text-red-500">Habis</div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {/* Detail barang yang dipilih */}
                  {selectedBarang && (
                    <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                      <h4 className="font-semibold text-gray-900 mb-3">Detail Barang Terpilih</h4>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Nama Barang:</span>
                          <div className="font-medium text-gray-900">{selectedBarang.nama_barang}</div>
                        </div>
                        <div>
                          <span className="text-gray-600">Harga Jual:</span>
                          <div className="font-bold text-green-600 text-lg">{formatCurrency(selectedBarang.harga_jual)}</div>
                        </div>
                        <div className="col-span-2">
                          <span className="text-gray-600">Stok Tersedia:</span>
                          <div className={`font-medium ${
                            selectedBarang.stok > 10 ? 'text-green-600' : 
                            selectedBarang.stok > 0 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {selectedBarang.stok} unit
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Input jumlah */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Jumlah yang Dibeli
                    </label>
                    <div className="flex items-center space-x-3">
                      <button
                        type="button"
                        onClick={() => setJumlahBarang(Math.max(1, jumlahBarang - 1))}
                        disabled={jumlahBarang <= 1}
                        className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={selectedBarang?.stok || 999}
                        value={jumlahBarang}
                        onChange={(e) => setJumlahBarang(Math.max(1, Number(e.target.value)))}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setJumlahBarang(Math.min(selectedBarang?.stok || 999, jumlahBarang + 1))}
                        disabled={!selectedBarang || jumlahBarang >= selectedBarang.stok}
                        className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        +
                      </button>
                    </div>
                    {selectedBarang && jumlahBarang > selectedBarang.stok && (
                      <p className="text-red-500 text-sm mt-1">
                        Jumlah melebihi stok yang tersedia ({selectedBarang.stok} unit)
                      </p>
                    )}
                  </div>

                  {/* Ringkasan pembelian */}
                  {selectedBarang && jumlahBarang > 0 && (
                    <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                      <h4 className="font-semibold text-gray-900 mb-3">Ringkasan Pembelian</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Barang:</span>
                          <span className="font-medium">{selectedBarang.nama_barang}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Harga Satuan:</span>
                          <span className="font-medium">{formatCurrency(selectedBarang.harga_jual)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Jumlah:</span>
                          <span className="font-medium">{jumlahBarang} unit</span>
                        </div>
                        <hr className="border-green-200" />
                        <div className="flex justify-between text-lg">
                          <span className="font-semibold text-gray-900">Total:</span>
                          <span className="font-bold text-green-600">
                            {formatCurrency(selectedBarang.harga_jual * jumlahBarang)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowAddBarangModal(false);
                    setBarangSearch(''); // Reset search when closing modal
                    setSelectedBarangId(null);
                    setShowBarangDropdown(false);
                    setJumlahBarang(1);
                  }}
                  className="btn-secondary"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    if (selectedBarangId && selectedBarang && jumlahBarang <= selectedBarang.stok) {
                      // Validate and calculate subtotal safely
                      const hargaJual = parseFloat(selectedBarang.harga_jual?.toString() || '0');
                      const jumlah = parseInt(jumlahBarang?.toString() || '1');
                      const subtotal = hargaJual * jumlah;
                      
                      // Validate subtotal is reasonable
                      if (isNaN(subtotal) || !isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
                        setError('Terjadi kesalahan dalam perhitungan subtotal. Periksa harga dan jumlah barang.');
                        return;
                      }
                      
                      const newItem = {
                        id: selectedBarang.id,
                        nama_barang: selectedBarang.nama_barang,
                        harga_jual: hargaJual,
                        jumlah: jumlah,
                        subtotal: subtotal,
                        stok_tersedia: selectedBarang.stok
                      };
                      const updatedBarang = [...editBarang, newItem];
                      setEditBarang(updatedBarang);
                      setShowAddBarangModal(false);
                      setBarangSearch(''); // Reset search after adding item
                      setSelectedBarangId(null);
                      setShowBarangDropdown(false);
                      setJumlahBarang(1);
                      
                      // Call API to update transaction items
                      await updateTransaksiItems(updatedBarang, editLayanan);
                    } else {
                      setError('Pilih barang dan pastikan jumlah tidak melebihi stok yang tersedia');
                    }
                  }}
                  disabled={!selectedBarangId || !selectedBarang || jumlahBarang > (selectedBarang?.stok || 0)}
                  className={`btn-primary ${
                    !selectedBarangId || !selectedBarang || jumlahBarang > (selectedBarang?.stok || 0)
                      ? 'opacity-50 cursor-not-allowed' 
                      : ''
                  }`}
                >
                  Tambah ke Transaksi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add Layanan Modal */}
        {showAddLayananModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[85vh] flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold">Tambah Layanan</h3>
                <button
                  onClick={() => {
                    setShowAddLayananModal(false);
                    setLayananSearch(''); // Reset search when closing modal
                    setSelectedLayananId('');
                    setShowLayananDropdown(false);
                  }}
                  className="text-gray-400 hover:text-gray-600 text-2xl"
                >
                  ×
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto min-h-[60vh]">
                <div className="space-y-4">
                  <div className="relative" ref={layananDropdownRef}>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Pilih Layanan
                    </label>
                    <input
                      type="text"
                      value={layananSearch}
                      onChange={handleLayananSearchChange}
                      onFocus={() => setShowLayananDropdown(true)}
                      placeholder={availableLayanan.length > 100 ? "Ketik untuk mencari layanan..." : "Ketik untuk mencari atau pilih dari daftar..."}
                      className="w-full px-4 py-3 text-base border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      autoComplete="off"
                    />

                    {showLayananDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-96 overflow-y-auto">
                        {layananSearch ? (
                          filteredAvailableLayanan.length > 0 ? (
                            <>
                              {filteredAvailableLayanan.slice(0, 50).map((layanan) => (
                                <div
                                  key={layanan.id}
                                  onClick={() => handleLayananSelect(layanan)}
                                  className="px-4 py-3 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="flex justify-between items-start">
                                    <div className="flex-1 pr-4">
                                      <div className="font-medium text-gray-900 text-base">{layanan.nama_layanan}</div>
                                      <div className="text-sm text-green-600 font-medium mt-1">
                                        Harga: {formatCurrency(layanan.harga)}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                              {filteredAvailableLayanan.length > 50 && (
                                <div className="px-4 py-3 text-sm text-gray-500 text-center bg-gray-50">
                                  Menampilkan 50 dari {filteredAvailableLayanan.length} hasil. Ketik lebih spesifik untuk mempersempit pencarian.
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="px-4 py-3 text-sm text-gray-500 text-center">
                              Tidak ada layanan yang ditemukan dengan kata kunci "{layananSearch}"
                            </div>
                          )
                        ) : (
                          availableLayanan.length > 100 ? (
                            <div className="px-4 py-4 text-sm text-gray-600 text-center bg-blue-50">
                              <div className="mb-2">🛠️ Terdapat {availableLayanan.length} layanan tersedia</div>
                              <div className="text-xs text-gray-500">
                                Silakan ketik nama layanan untuk mencari
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="px-4 py-2 text-xs text-gray-500 bg-gray-50 border-b">
                                Menampilkan semua {availableLayanan.filter(item => !editLayanan.some(existing => (existing.id_layanan || existing.id) === item.id)).length} layanan tersedia
                              </div>
                              {availableLayanan
                                .filter(item => !editLayanan.some(existing => (existing.id_layanan || existing.id) === item.id))
                                .map((layanan) => (
                                <div
                                  key={layanan.id}
                                  onClick={() => handleLayananSelect(layanan)}
                                  className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                      <div className="font-medium text-gray-900">{layanan.nama_layanan}</div>
                                      <div className="text-sm text-green-600 font-medium">
                                        Harga: {formatCurrency(layanan.harga)}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {selectedLayanan && (
                    <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                      <h4 className="font-semibold text-gray-900 mb-3">Detail Layanan Terpilih</h4>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Nama Layanan:</span>
                          <div className="font-medium text-gray-900">{selectedLayanan.nama_layanan}</div>
                        </div>
                        <div>
                          <span className="text-gray-600">Harga:</span>
                          <div className="font-bold text-green-600 text-lg">{formatCurrency(selectedLayanan.harga)}</div>
                        </div>
                      </div>
                    </div>
                  )}



                  {selectedLayanan && (
                    <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                      <h4 className="font-semibold text-gray-900 mb-3">Ringkasan Layanan</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Layanan:</span>
                          <span className="font-medium">{selectedLayanan.nama_layanan}</span>
                        </div>
                        <div className="flex justify-between text-lg">
                          <span className="font-semibold text-gray-900">Harga:</span>
                          <span className="font-bold text-green-600">
                            {formatCurrency(selectedLayanan.harga)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowAddLayananModal(false);
                    setLayananSearch('');
                    setSelectedLayananId('');
                    setShowLayananDropdown(false);
                  }}
                  className="btn-secondary"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    if (selectedLayananId && selectedLayanan) {
                      // Validate and calculate subtotal safely
                      const harga = parseFloat(selectedLayanan.harga?.toString() || '0');
                      const jumlah = 1;
                      const subtotal = harga * jumlah;
                      
                      // Validate subtotal is reasonable
                      if (isNaN(subtotal) || !isFinite(subtotal) || subtotal < 0 || subtotal > 1000000000) {
                        setError('Terjadi kesalahan dalam perhitungan subtotal layanan. Periksa harga layanan.');
                        return;
                      }
                      
                      const newItem = {
                        id: selectedLayanan.id,
                        nama_layanan: selectedLayanan.nama_layanan,
                        harga: harga,
                        jumlah: jumlah,
                        subtotal: subtotal
                      };
                      const updatedLayanan = [...editLayanan, newItem];
                      setEditLayanan(updatedLayanan);
                      setShowAddLayananModal(false);
                      setLayananSearch('');
                      setSelectedLayananId('');
                      setShowLayananDropdown(false);
                      await updateTransaksiItems(editBarang, updatedLayanan);
                    } else {
                      setError('Pilih layanan terlebih dahulu');
                    }
                  }}
                  disabled={!selectedLayananId || !selectedLayanan}
                  className={`btn-primary ${(!selectedLayananId || !selectedLayanan) ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  Tambah ke Transaksi
                </button>
              </div>
            </div>
          </div>
        )}
              </div>
            {/* </div> */}
         
      </Layout>
    </ProtectedRoute>
  );
}