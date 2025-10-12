'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { toast } from 'react-hot-toast';
import ProtectedRoute from '../../components/ProtectedRoute';
import Layout from '../../components/Layout';
// import { ErrorBoundary } from '../components/ErrorBoundary';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { 
  EyeIcon as Eye, 
  PrinterIcon as Printer, 
  PlusIcon as Plus, 
  TrashIcon as Trash2, 
  CheckCircleIcon as CheckCircle, 
  XCircleIcon as XCircle,
  CalendarIcon as Calendar,
  UserCircleIcon as UserCircle,
  WifiIcon as Wifi,
  NoSymbolIcon as WifiOff,
  PencilIcon as Edit
} from '@heroicons/react/24/outline';
import { Badge } from '../../components/ui/badge';
import { transaksiBarangApi, barangApi } from '../../lib/api';
import { printUtils, PrintData } from '../../lib/thermal-printer';
import { useQuantityDebounce } from '../../hooks/useDebounce';
import Link from 'next/link';

// Utility function for currency formatting
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
};

// Button component
const Button = ({ children, onClick, className = '', variant = 'default', disabled = false, ...props }: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  variant?: 'default' | 'outline';
  disabled?: boolean;
  [key: string]: any;
}) => {
  const baseClasses = 'inline-flex items-center px-4 py-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2';
  const variantClasses = {
    default: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
    outline: 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 focus:ring-blue-500'
  };
  
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantClasses[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// AddItemForm Component
const AddItemForm = ({ availableBarang, onAddItem, onCancel }: {
  availableBarang: Barang[];
  onAddItem: (barangId: number, jumlah: number) => void;
  onCancel: () => void;
}) => {
  const [selectedBarangId, setSelectedBarangId] = useState<number | null>(null);
  const [jumlah, setJumlah] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showDropdown, setShowDropdown] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Filter barang berdasarkan pencarian
  const filteredBarang = availableBarang.filter(barang => 
    barang.nama_barang.toLowerCase().includes(searchTerm.toLowerCase()) ||
    barang.kode_barang.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBarangId || jumlah <= 0) {
      toast.error('Pilih barang dan masukkan jumlah yang valid');
      return;
    }

    const selectedBarang = availableBarang.find(b => b.id === selectedBarangId);
    if (!selectedBarang) {
      toast.error('Barang tidak ditemukan');
      return;
    }

    if (jumlah > selectedBarang.stok) {
      toast.error(`Stok tidak mencukupi. Stok tersedia: ${selectedBarang.stok}`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddItem(selectedBarangId, jumlah);
      toast.success(`${selectedBarang.nama_barang} berhasil ditambahkan`);
      onCancel();
    } catch (error) {
      console.error('Error adding item:', error);
      toast.error('Gagal menambahkan item');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedBarang = availableBarang.find(b => b.id === selectedBarangId);

  const handleBarangSelect = (barang: Barang) => {
    setSelectedBarangId(barang.id);
    setSearchTerm(barang.nama_barang);
    setShowDropdown(false);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setShowDropdown(true);
    if (!e.target.value) {
      setSelectedBarangId(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="relative" ref={dropdownRef}>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Pilih Barang {availableBarang.length > 100 && '(Gunakan pencarian untuk data lebih dari 100 item)'}
        </label>
        <input
          type="text"
          value={searchTerm}
          onChange={handleSearchChange}
          onFocus={() => setShowDropdown(true)}
          placeholder={availableBarang.length > 100 ? "Ketik untuk mencari barang..." : "Ketik untuk mencari atau pilih dari daftar..."}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoComplete="off"
        />
        
        {/* Dropdown daftar barang */}
        {showDropdown && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
            {/* Tampilkan hasil pencarian jika ada search term */}
            {searchTerm ? (
              filteredBarang.length > 0 ? (
                <>
                  {filteredBarang.slice(0, 50).map((barang) => (
                    <div
                      key={barang.id}
                      onClick={() => handleBarangSelect(barang)}
                      className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">{barang.nama_barang}</div>
                          <div className="text-sm text-gray-600">Kode: {barang.kode_barang}</div>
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
                  {filteredBarang.length > 50 && (
                    <div className="px-3 py-2 text-sm text-gray-500 text-center bg-gray-50">
                      Menampilkan 50 dari {filteredBarang.length} hasil. Ketik lebih spesifik untuk mempersempit pencarian.
                    </div>
                  )}
                </>
              ) : (
                <div className="px-3 py-2 text-sm text-gray-500 text-center">
                  Tidak ada barang yang ditemukan dengan kata kunci "{searchTerm}"
                </div>
              )
            ) : (
              /* Tampilkan semua barang (maksimal 100) jika tidak ada search term */
              availableBarang.length > 100 ? (
                <div className="px-3 py-4 text-sm text-gray-600 text-center bg-blue-50">
                  <div className="mb-2">📦 Terdapat {availableBarang.length} barang tersedia</div>
                  <div className="text-xs text-gray-500">
                    Silakan ketik nama atau kode barang untuk mencari
                  </div>
                </div>
              ) : (
                <>
                  <div className="px-3 py-2 text-xs text-gray-500 bg-gray-50 border-b">
                    Menampilkan semua {availableBarang.length} barang tersedia
                  </div>
                  {availableBarang.map((barang) => (
                    <div
                      key={barang.id}
                      onClick={() => handleBarangSelect(barang)}
                      className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">{barang.nama_barang}</div>
                          <div className="text-sm text-gray-600">Kode: {barang.kode_barang}</div>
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
              <span className="text-gray-600">Kode Barang:</span>
              <div className="font-medium text-gray-900">{selectedBarang.kode_barang}</div>
            </div>
            <div>
              <span className="text-gray-600">Harga Jual:</span>
              <div className="font-bold text-green-600 text-lg">{formatCurrency(selectedBarang.harga_jual)}</div>
            </div>
            <div>
              <span className="text-gray-600">Stok Tersedia:</span>
              <div className={`font-medium ${
                selectedBarang.stok > 10 ? 'text-green-600' : 
                selectedBarang.stok > 0 ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {selectedBarang.stok} unit
              </div>
            </div>
            {selectedBarang.kategori && (
              <div className="col-span-2">
                <span className="text-gray-600">Kategori:</span>
                <div className="font-medium text-gray-900">{selectedBarang.kategori}</div>
              </div>
            )}
            {selectedBarang.deskripsi && (
              <div className="col-span-2">
                <span className="text-gray-600">Deskripsi:</span>
                <div className="text-gray-700">{selectedBarang.deskripsi}</div>
              </div>
            )}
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
            onClick={() => setJumlah(Math.max(1, jumlah - 1))}
            disabled={jumlah <= 1}
            className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            -
          </button>
          <input
            type="number"
            min="1"
            max={selectedBarang?.stok || 999}
            value={jumlah}
            onChange={(e) => setJumlah(Math.max(1, Number(e.target.value)))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
            required
          />
          <button
            type="button"
            onClick={() => setJumlah(Math.min(selectedBarang?.stok || 999, jumlah + 1))}
            disabled={!selectedBarang || jumlah >= selectedBarang.stok}
            className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            +
          </button>
        </div>
        {selectedBarang && jumlah > selectedBarang.stok && (
          <p className="text-red-500 text-sm mt-1">
            Jumlah melebihi stok yang tersedia ({selectedBarang.stok} unit)
          </p>
        )}
      </div>

      {/* Ringkasan pembelian */}
      {selectedBarang && jumlah > 0 && (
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
              <span className="font-medium">{jumlah} unit</span>
            </div>
            <hr className="border-green-200" />
            <div className="flex justify-between text-lg">
              <span className="font-semibold text-gray-900">Total:</span>
              <span className="font-bold text-green-600">
                {formatCurrency(selectedBarang.harga_jual * jumlah)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Tombol aksi */}
      <div className="flex gap-3 pt-4">
        <Button
          type="submit"
          disabled={!selectedBarangId || jumlah <= 0 || isSubmitting || (selectedBarang && jumlah > selectedBarang.stok)}
          className="flex-1 flex justify-center items-center"
        >
          {isSubmitting ? (
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Menambahkan...
            </div>
          ) : (
            'Tambah ke Transaksi'
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Batal
        </Button>
      </div>
    </form>
  );
};

// Types
type Barang = {
  id: number;
  nama_barang: string;
  kode_barang: string;
  stok: number;
  harga_jual: number;
};

type TransaksiBarangItem = {
  id: number;
  detail_id?: number; // Store the actual database ID for API calls
  barang: {
    id: number;
    nama_barang: string;
    kode_barang: string;
  };
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
};

type TransaksiBarang = {
  id: number;
  kode_transaksi: string;
  tanggal_transaksi: string;
  pelanggan: {
    id: number;
    nama: string;
    no_hp?: string;
  };
  total_harga: number;
  status_transaksi: 'confirmed' | 'paid' | 'cancelled';
  subtotal_barang: number;
  diskon: number;
  pajak: number;
  nilai_tarif_layanan: number;
  nilai_pajak: number;
  metode_bayar: string;
  total_sebelum_bulat: number;
  selisih_pembulatan: number;
  items: TransaksiBarangItem[];
};

type PrintData = {
  kode_transaksi: string;
  tanggal_transaksi: string;
  pelanggan: {
    nama: string;
    no_hp?: string;
  };
  items: {
    nama_barang: string;
    jumlah: number;
    harga_satuan: number;
    subtotal: number;
  }[];
  total_harga: number;
  status_transaksi: 'confirmed' | 'paid' | 'cancelled';
  subtotal_barang: number;
  diskon: number;
  pajak: number;
  nilai_tarif_layanan: number;
  nilai_pajak: number;
  total_sebelum_bulat: number;
  selisih_pembulatan: number;
  metode_bayar: string;
};

export default function DaftarTransaksiBarangPage() {
  // State management
  const [transaksi, setTransaksi] = useState<TransaksiBarang[]>([]);
  const [editingTransaksi, setEditingTransaksi] = useState<TransaksiBarang | null>(null);
  const [availableBarang, setAvailableBarang] = useState<Barang[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [showAddItem, setShowAddItem] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPrinterConnected, setIsPrinterConnected] = useState(false);
  const [connectionType, setConnectionType] = useState<'serial' | 'bluetooth'>('serial');
  const [activeConnectionType, setActiveConnectionType] = useState<'serial' | 'bluetooth' | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const [renderKey, setRenderKey] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isFiltering, setIsFiltering] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showConfirmPayment, setShowConfirmPayment] = useState(false);
  const [paymentAction, setPaymentAction] = useState<'paid' | 'cancelled'>('paid');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [uangDiterima, setUangDiterima] = useState<number>(0);
  const [totalBayarBulat, setTotalBayarBulat] = useState<number>(0);
  const [kembalian, setKembalian] = useState<number>(0);

  // Debounced search term
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Local quantity state untuk real-time UI updates
  const [localQuantities, setLocalQuantities] = useState<Map<number, number>>(new Map());

  // Helper function untuk mendapatkan quantity yang ditampilkan
  const getDisplayQuantity = (itemId: number, originalQuantity: number) => {
    return localQuantities.get(itemId) ?? originalQuantity;
  };

  // Debounce hook untuk quantity update
  const { debouncedUpdate: debouncedUpdateQuantity, isLoading: isUpdatingQuantity } = useQuantityDebounce(
    async (itemId: number, newQuantity: number) => {
      try {
        if (!editingTransaksi) return;
        const response = await transaksiBarangApi.updateItemQuantity(editingTransaksi.id, itemId, newQuantity);
        if (response.status) {
          // Update the main transaction list
          await fetchTransaksi();
          
          // Update the editing transaction with the latest data
          const updatedTransaksiResponse = await transaksiBarangApi.getById(editingTransaksi.id);
          if (updatedTransaksiResponse.status && updatedTransaksiResponse.data) {
            const updatedData = updatedTransaksiResponse.data;
            const formattedUpdatedTransaksi = {
              id: updatedData.id,
              kode_transaksi: updatedData.kode_transaksi,
              tanggal_transaksi: updatedData.tanggal_transaksi,
              pelanggan: {
                id: updatedData.pelanggan?.id || updatedData.id_pelanggan,
                nama: updatedData.pelanggan?.nama || updatedData.nama_pelanggan,
                no_hp: updatedData.pelanggan?.no_hp || updatedData.no_hp_pelanggan,
              },
              total_harga: Number(updatedData.total_bayar) || 0,
              status_transaksi: updatedData.status_transaksi,
              subtotal_barang: Number(updatedData.total_barang) || 0,
              diskon: Number(updatedData.diskon) || 0,
              pajak: Number(updatedData.pajak) || 0,
              nilai_tarif_layanan: Number(updatedData.nilai_tarif_layanan) || 0,
              nilai_pajak: Number(updatedData.nilai_pajak) || 0,
              metode_bayar: updatedData.metode_bayar || '',
              total_sebelum_bulat: Number(updatedData.total_sebelum_bulat) || 0,
              selisih_pembulatan: Number(updatedData.selisih_pembulatan) || 0,
              items: Array.isArray(updatedData.detail_barang)
                ? updatedData.detail_barang.map((d: any) => ({
                    id: Number(d.id),
                    detail_id: Number(d.id),
                    barang: {
                      id: d.id_barang,
                      nama_barang: d.nama_barang,
                      kode_barang: d.kode_barang,
                    },
                    jumlah: Number(d.jumlah) || 0,
                    harga_satuan: Number(d.harga_jual) || 0,
                    subtotal: Number(d.subtotal) || 0,
                  }))
                : [],
            };
            setEditingTransaksi(formattedUpdatedTransaksi);
            
            // Clear local quantities setelah update berhasil
            setLocalQuantities(new Map());
          }
          
          toast.success('Jumlah barang berhasil diperbarui');
        } else {
          toast.error(response.message || 'Gagal memperbarui jumlah barang');
        }
      } catch (error) {
        console.error('Error updating quantity:', error);
        toast.error('Terjadi kesalahan saat memperbarui jumlah barang');
      }
    },
    500 // 500ms delay
  );

  // Search component
  const Search = ({ className }: { className?: string }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );

  const User = ({ className }: { className?: string }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );

  const Package = ({ className }: { className?: string }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  );

  // useEffect to load initial data
  useEffect(() => {
    fetchTransaksi(1);
    fetchAvailableBarang();
    setIsInitialLoad(false); // Mark initial load as complete
  }, []);

  // useEffect for debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // useEffect to refetch data when filters change
  useEffect(() => {
    // Skip if this is the initial load to prevent double call
    if (isInitialLoad) return;
    
    // Reset to page 1 and fetch data whenever any filter changes
    setCurrentPage(1);
    fetchTransaksi(1);
  }, [debouncedSearchTerm, customerFilter, statusFilter, dateFrom, dateTo, isInitialLoad]);

  // useEffect to cleanup local quantities when editingTransaksi changes
  useEffect(() => {
    setLocalQuantities(new Map());
  }, [editingTransaksi]);

  // Function to calculate rounded payment
  const calculateRoundedPayment = (totalHarga: number) => {
    // Pembulatan ke atas ke kelipatan 1000 terdekat
    return Math.ceil(totalHarga / 1000) * 1000;
  };

  // Function to calculate change
  const calculateKembalian = (uangDiterima: number, totalBayar: number) => {
    return Math.max(0, uangDiterima - totalBayar);
  };

  // useEffect to update payment calculations when editing transaction changes
  useEffect(() => {
    if (editingTransaksi && paymentAction === 'paid') {
      const totalBulat = calculateRoundedPayment(editingTransaksi.total_harga);
      setTotalBayarBulat(totalBulat);
      setUangDiterima(totalBulat); // Default to rounded amount
      setKembalian(calculateKembalian(totalBulat, totalBulat));
    }
  }, [editingTransaksi, paymentAction]);

  // Debounced uang diterima for smooth input
  const [debouncedUangDiterima, setDebouncedUangDiterima] = useState<number>(0);
  
  // useEffect to debounce uang diterima input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUangDiterima(uangDiterima);
    }, 300);
    
    return () => clearTimeout(timer);
  }, [uangDiterima]);

  // useEffect to recalculate change when debouncedUangDiterima changes
  useEffect(() => {
    if (totalBayarBulat > 0) {
      setKembalian(calculateKembalian(debouncedUangDiterima, totalBayarBulat));
    }
  }, [debouncedUangDiterima, totalBayarBulat]);

  // useEffect for pagination
  useEffect(() => {
    if (currentPage > 1) {
      fetchTransaksi(currentPage);
    }
  }, [currentPage]);

  // useEffect to simulate loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // Available statuses
  const availableStatuses = [
    { value: 'all', label: 'Semua Status' },
    { value: 'confirmed', label: 'Dikonfirmasi' },
    { value: 'paid', label: 'Dibayar' },
    { value: 'cancelled', label: 'Dibatalkan' }
  ];

  // API functions sudah dipindahkan ke ../../lib/api.ts
  // printUtils imported from ../../lib/thermal-printer.ts

  // Function to fetch transaksi data from API
  const fetchTransaksi = async (page = 1) => {
    try {
      setIsLoading(true);
      
      const params = {
        page,
        limit: 10,
        ...(searchTerm && { search: searchTerm }),
        ...(customerFilter && { pelanggan: customerFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(dateFrom && { tanggal_dari: dateFrom }),
        ...(dateTo && { tanggal_sampai: dateTo })
      };

      console.log('Filter Parameters:', {
        searchTerm,
        customerFilter,
        statusFilter,
        dateFrom,
        dateTo,
        finalParams: params
      });

      const result = await transaksiBarangApi.getAll(params);
      console.log('API Response:', result);
      
      if (result.status) {
        const dataArray = Array.isArray(result.data.data) ? result.data.data : [];
        const formattedData = dataArray.map((t: any) => {
          // Map items from API response
          const items = Array.isArray(t.detail_barang)
            ? t.detail_barang.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail_transaksi_barang ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.id_barang,
                  nama_barang: d.nama_barang,
                  kode_barang: d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : Array.isArray(t.detail_items)
            ? t.detail_items.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : (t.items || []).map((d: any, index: number) => ({
                id: Number(d.id), // Use actual item ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }));

          return {
            id: t.id,
            kode_transaksi: t.kode_transaksi || t.kode_transaksi_barang,
            tanggal_transaksi: t.tanggal_transaksi,
            pelanggan: {
              id: t.pelanggan?.id || t.id_pelanggan || 0,
              nama: t.pelanggan?.nama || t.nama_pelanggan || 'Pelanggan Umum',
              no_hp: t.pelanggan?.no_hp || ''
            },
            total_harga: Number(t.total_bayar || t.total_harga || 0),
            status_transaksi: t.status_transaksi,
            subtotal_barang: Number(t.subtotal_barang || 0),
            diskon: Number(t.diskon || 0),
            pajak: Number(t.pajak || 0),
            nilai_tarif_layanan: Number(t.nilai_tarif_layanan || 0),
            nilai_pajak: Number(t.nilai_pajak || 0),
            nominal_diterima: Number(t.nominal_diterima || 0),
            kembalian: Number(t.kembalian || 0),
            metode_bayar: t.metode_bayar || 'tunai',
            total_sebelum_bulat: Number(t.total_sebelum_bulat || 0),
            selisih_pembulatan: Number(t.selisih_pembulatan || 0),
            items: items
          };
        });
        
        setTransaksi(formattedData);
        setTotalPages(result.pagination?.total_pages || 1);
        setTotalRecords(result.pagination?.total_records || 0);
      } else {
        toast.error(result.message || 'Gagal memuat data transaksi');
      }
    } catch (error) {
      console.error('Error fetching transaksi:', error);
      toast.error('Terjadi kesalahan saat memuat data transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  // Function to fetch available barang
  const fetchAvailableBarang = async () => {
    try {
      const result = await barangApi.getAll();
      if (result.status) {
        setAvailableBarang(result.data || []);
      }
    } catch (error) {
      console.error('Error fetching barang:', error);
    }
  };

  // Component functions

  const handleEditTransaksi = async (transaksiId: number) => {
    try {
      const data = await transaksiBarangApi.getById(transaksiId);
      if (data.status) {
          // Format the response data same as in handleEditTransaksi
          console.log('Raw API Response:', data);
          const t = data.data;
          const items = Array.isArray(t.detail_barang)
            ? t.detail_barang.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail_transaksi_barang ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.id_barang,
                  nama_barang: d.nama_barang,
                  kode_barang: d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : Array.isArray(t.detail_items)
            ? t.detail_items.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : (t.items || []).map((d: any, index: number) => ({
                id: Number(d.id), // Use actual item ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }));

          const formattedTransaksi: TransaksiBarang = {
            id: t.id,
            kode_transaksi: t.kode_transaksi ?? t.kode_transaksi_barang,
            tanggal_transaksi: t.tanggal_transaksi,
            pelanggan: {
              id: t.pelanggan?.id ?? t.id_pelanggan ?? 0,
              nama: t.pelanggan?.nama ?? t.nama_pelanggan ?? t.nama_pelanggan_terdaftar ?? 'Pelanggan Umum',
              no_hp: t.pelanggan?.no_hp ?? '',
            },
            total_harga: Number(t.total_bayar ?? t.total_harga ?? 0),
            status_transaksi: t.status_transaksi as 'confirmed' | 'paid' | 'cancelled',
            subtotal_barang: Number(t.subtotal_barang ?? 0),
            diskon: Number(t.diskon ?? 0),
            pajak: Number(t.pajak ?? 0),
            nilai_tarif_layanan: Number(t.nilai_tarif_layanan ?? 0),
            nilai_pajak: Number(t.nilai_pajak ?? 0),
            metode_bayar: t.metode_bayar ?? 'tunai',
            total_sebelum_bulat: Number(t.total_sebelum_bulat ?? 0),
            selisih_pembulatan: Number(t.selisih_pembulatan ?? 0),
            items,
          };

          setEditingTransaksi(formattedTransaksi);
          setShowAddItem(false);
          toast.success('Data transaksi berhasil dimuat');
          
          // Refresh transaksi list
          const updatedTransaksi = (transaksi || []).map(tr => 
            tr.id === formattedTransaksi.id ? formattedTransaksi : tr
          );
          setTransaksi(updatedTransaksi);
          
          // Refresh available barang to update stock
          fetchAvailableBarang();
        } else {
          toast.error(data.message || 'Gagal menambahkan item');
        }
    } catch (error) {
      console.error('Error editing transaksi:', error);
      toast.error('Terjadi kesalahan saat mengambil detail transaksi');
    }
  };

  // Validation functions
  const validateTransactionEdit = (transaksi: TransaksiBarang) => {
    if (transaksi.status_transaksi !== 'confirmed') {
      toast.error('Hanya transaksi dengan status "Dikonfirmasi" yang dapat diedit');
      return false;
    }
    return true;
  };

  const validateStockAvailability = (barang: Barang, requestedQuantity: number) => {
    if (barang.stok < requestedQuantity) {
      toast.error(`Stok tidak mencukupi. Stok tersedia: ${barang.stok}`);
      return false;
    }
    return true;
  };

  const validateQuantity = (quantity: number) => {
    if (quantity <= 0) {
      toast.error('Jumlah harus lebih dari 0');
      return false;
    }
    if (!Number.isInteger(quantity)) {
      toast.error('Jumlah harus berupa bilangan bulat');
      return false;
    }
    return true;
  };

  // Handle add item to transaction
  const handleAddItem = async (barangId: number, jumlah: number) => {
    if (!editingTransaksi) return;

    // Validate transaction status
    if (!validateTransactionEdit(editingTransaksi)) {
      return;
    }

    // Validate quantity
    if (!validateQuantity(jumlah)) {
      return;
    }

    // Find the selected barang to check stock
    const selectedBarang = availableBarang?.find(b => b.id === barangId);
    if (!selectedBarang) {
      toast.error('Barang tidak ditemukan');
      return;
    }

    // Check if item already exists in transaction
    const existingItem = editingTransaksi?.items?.find(item => item.barang?.id === barangId);
    const totalQuantity = existingItem ? existingItem.jumlah + jumlah : jumlah;
    
    // Validate stock availability
    if (!validateStockAvailability(selectedBarang, totalQuantity)) {
      return;
    }

    try {
      const data = await transaksiBarangApi.addItemToTransaction(editingTransaksi.id, barangId, jumlah);
      if (data.status) {
          // Format the response data same as in handleEditTransaksi
          const t = data.data;
          const items = Array.isArray(t.detail_barang)
            ? t.detail_barang.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail_transaksi_barang ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.id_barang,
                  nama_barang: d.nama_barang,
                  kode_barang: d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : Array.isArray(t.detail_items)
            ? t.detail_items.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : (t.items || []).map((d: any, index: number) => ({
                id: Number(d.id), // Use actual item ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }));

          const formattedTransaksi: TransaksiBarang = {
            id: t.id,
            kode_transaksi: t.kode_transaksi ?? t.kode_transaksi_barang,
            tanggal_transaksi: t.tanggal_transaksi,
            pelanggan: {
              id: t.pelanggan?.id ?? t.id_pelanggan ?? 0,
              nama: t.pelanggan?.nama ?? t.nama_pelanggan ?? t.nama_pelanggan_terdaftar ?? 'Pelanggan Umum',
              no_hp: t.pelanggan?.no_hp ?? '',
            },
            total_harga: Number(t.total_bayar ?? t.total_harga ?? 0),
            status_transaksi: t.status_transaksi as 'confirmed' | 'paid' | 'cancelled',
            subtotal_barang: Number(t.subtotal_barang ?? 0),
            diskon: Number(t.diskon ?? 0),
            pajak: Number(t.pajak ?? 0),
            nilai_tarif_layanan: Number(t.nilai_tarif_layanan ?? 0),
            nilai_pajak: Number(t.nilai_pajak ?? 0),
            metode_bayar: t.metode_bayar ?? 'tunai',
            total_sebelum_bulat: Number(t.total_sebelum_bulat ?? 0),
            selisih_pembulatan: Number(t.selisih_pembulatan ?? 0),
            items,
          };

          setEditingTransaksi(formattedTransaksi);
          setShowAddItem(false);
          toast.success('Item berhasil ditambahkan');
          
          // Refresh transaksi list
          const updatedTransaksi = (transaksi || []).map(tr => 
            tr.id === editingTransaksi.id ? formattedTransaksi : tr
          );
          setTransaksi(updatedTransaksi);
          
          // Refresh available barang to update stock
          fetchAvailableBarang();
        } else {
          toast.error(data.message || 'Gagal menambahkan item');
        }
    } catch (error) {
      console.error('Error adding item:', error);
      toast.error('Terjadi kesalahan saat menambahkan item');
    }
  };

  // Handle remove item from transaction
  const handleRemoveItem = async (itemId: number) => {
    if (!editingTransaksi) return;

    // Validate transaction status
    if (!validateTransactionEdit(editingTransaksi)) {
      return;
    }

    // Find the item being removed to get the actual database ID
    const currentItem = editingTransaksi?.items?.find(item => item.id === itemId);
    if (!currentItem) {
      toast.error('Item tidak ditemukan dalam transaksi');
      return;
    }

    // Confirm deletion
    if (!confirm('Apakah Anda yakin ingin menghapus item ini dari transaksi?')) {
      return;
    }

    try {
      // Use the actual database ID (detail_id) or fallback to itemId
      const actualItemId = currentItem.detail_id || itemId;
      const data = await transaksiBarangApi.removeItemFromTransaction(editingTransaksi.id, actualItemId);
      if (data.status) {
          // Format the response data same as in handleEditTransaksi
          const t = data.data;
          const items = Array.isArray(t.detail_barang)
            ? t.detail_barang.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail_transaksi_barang ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.id_barang,
                  nama_barang: d.nama_barang,
                  kode_barang: d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : Array.isArray(t.detail_items)
            ? t.detail_items.map((d: any, index: number) => ({
                id: Number(d.id), // Use actual detail ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }))
            : (t.items || []).map((d: any, index: number) => ({
                id: Number(d.id), // Use actual item ID
                detail_id: Number(d.id), // Store the actual database ID
                barang: {
                  id: d.barang?.id ?? d.id_barang,
                  nama_barang: d.barang?.nama_barang ?? d.nama_barang,
                  kode_barang: d.barang?.kode_barang ?? d.kode_barang,
                },
                jumlah: Number(d.jumlah) || 0,
                harga_satuan: Number(d.harga_satuan ?? d.harga_jual) || 0,
                subtotal: Number(d.subtotal) || 0,
              }));

          const formattedTransaksi: TransaksiBarang = {
            id: t.id,
            kode_transaksi: t.kode_transaksi ?? t.kode_transaksi_barang,
            tanggal_transaksi: t.tanggal_transaksi,
            pelanggan: {
              id: t.pelanggan?.id ?? t.id_pelanggan ?? 0,
              nama: t.pelanggan?.nama ?? t.nama_pelanggan ?? t.nama_pelanggan_terdaftar ?? 'Pelanggan Umum',
              no_hp: t.pelanggan?.no_hp ?? '',
            },
            total_harga: Number(t.total_bayar ?? t.total_harga ?? 0),
            status_transaksi: t.status_transaksi as 'confirmed' | 'paid' | 'cancelled',
            subtotal_barang: Number(t.subtotal_barang ?? 0),
            diskon: Number(t.diskon ?? 0),
            pajak: Number(t.pajak ?? 0),
            nilai_tarif_layanan: Number(t.nilai_tarif_layanan ?? 0),
            nilai_pajak: Number(t.nilai_pajak ?? 0),
            metode_bayar: t.metode_bayar ?? 'tunai',
            total_sebelum_bulat: Number(t.total_sebelum_bulat ?? 0),
            selisih_pembulatan: Number(t.selisih_pembulatan ?? 0),
            items,
          };

          setEditingTransaksi(formattedTransaksi);
          toast.success('Item berhasil dihapus');
          // Refresh transaksi list
          const updatedTransaksi = (transaksi || []).map(tr => 
            tr.id === editingTransaksi.id ? formattedTransaksi : tr
          );
          setTransaksi(updatedTransaksi);
          // Refresh available barang to update stock
          fetchAvailableBarang();
        } else {
          toast.error(data.message || 'Gagal menghapus item');
        }
    } catch (error) {
      console.error('Error removing item:', error);
      toast.error('Terjadi kesalahan saat menghapus item');
    }
  };

  // Handle update item quantity dengan debounce
  const handleUpdateQuantity = (itemId: number, newQuantity: number) => {
    if (!editingTransaksi) return;

    // Validate transaction status
    if (!validateTransactionEdit(editingTransaksi)) {
      return;
    }

    // Validate quantity
    if (!validateQuantity(newQuantity)) {
      return;
    }
    
    // Find the item being updated
    const currentItem = editingTransaksi?.items?.find(item => item.id === itemId);
    if (!currentItem) {
      toast.error('Item tidak ditemukan dalam transaksi');
      return;
    }
    
    // Find the barang to check stock
    const barang = availableBarang?.find(b => {
      // Convert both IDs to numbers for comparison
      return Number(b.id) === Number(currentItem.barang.id);
    });
    
    if (!barang) {
      toast.error(`Data barang tidak ditemukan. ID: ${currentItem.barang.id}`);
      return;
    }

    // Calculate available stock (current stock + current item quantity)
    const availableStock = barang.stok + currentItem.jumlah;
    
    // Validate stock availability for new quantity
    if (newQuantity > availableStock) {
      toast.error(`Stok tidak mencukupi. Stok tersedia: ${availableStock}`);
      return;
    }

    // Update local quantity state untuk immediate UI feedback
    setLocalQuantities(prev => {
      const newMap = new Map(prev);
      newMap.set(itemId, newQuantity);
      return newMap;
    });

    // Update editingTransaksi state secara langsung untuk UI responsif
    setEditingTransaksi(prev => {
      if (!prev) return prev;
      
      const updatedItems = prev.items?.map(item => {
        if (item.id === itemId) {
          const newSubtotal = item.harga_satuan * newQuantity;
          return {
            ...item,
            jumlah: newQuantity,
            subtotal: newSubtotal
          };
        }
        return item;
      });

      // Recalculate totals
      const totalBarang = updatedItems?.reduce((sum, item) => sum + item.subtotal, 0) || 0;
      
      return {
        ...prev,
        items: updatedItems,
        total_barang: totalBarang,
        total_biaya: totalBarang // Assuming total_biaya equals total_barang for this case
      };
    });

    // Show notification untuk feedback user
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded shadow-lg z-50 transition-opacity';
    notification.textContent = `${currentItem.barang?.nama_barang || 'Barang'} diubah menjadi ${newQuantity}`;
    document.body.appendChild(notification);
    setTimeout(() => {
      notification.style.opacity = '0';
      setTimeout(() => {
        if (document.body.contains(notification)) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 1000);

    // Use the actual database ID (detail_id) or fallback to itemId
    const actualItemId = currentItem.detail_id || itemId;
    
    // Call debounced update function
    debouncedUpdateQuantity(actualItemId, newQuantity);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      'confirmed': { label: 'Dikonfirmasi', variant: 'default' as const },
      'paid': { label: 'Dibayar', variant: 'default' as const },
      'cancelled': { label: 'Dibatalkan', variant: 'destructive' as const },
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || 
                  { label: status, variant: 'secondary' as const };
    
    return (
      <Badge variant={config.variant}>
        {config.label}
      </Badge>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Handle update transaction status
  const handleUpdateStatus = async (transaksiId: number, newStatus: 'paid' | 'cancelled') => {
    try {
      setIsUpdatingStatus(true);
      const data = await transaksiBarangApi.update(transaksiId, { status_transaksi: newStatus });
      
      if (data.status) {
        toast.success(`Status transaksi berhasil diubah menjadi ${newStatus === 'paid' ? 'Dibayar' : 'Dibatalkan'}`);
        
        // Update transaksi in the list
        const updatedTransaksi = transaksi.map(t => 
          t.id === transaksiId ? { ...t, status_transaksi: newStatus } : t
        );
        setTransaksi(updatedTransaksi);
        
        // Close modals
        setShowConfirmPayment(false);
        setEditingTransaksi(null);
        
        // Refresh data
        fetchTransaksi(currentPage);
      } else {
        toast.error(data.message || 'Gagal mengubah status transaksi');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Terjadi kesalahan saat mengubah status transaksi');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Connect to thermal printer
  const handleConnectPrinter = async () => {
    console.log('handleConnectPrinter called');
    console.log('Web Serial API supported:', 'serial' in navigator);
    console.log('printUtils.isSupported():', printUtils.isSupported());
    
    if (connectionType === 'serial' && !printUtils.isSerialSupported()) {
      toast.error('Browser tidak mendukung Web Serial API. Gunakan Chrome/Edge versi terbaru.');
      return;
    }
    
    if (connectionType === 'bluetooth' && !printUtils.isBluetoothSupported()) {
      toast.error('Browser tidak mendukung Web Bluetooth API. Gunakan Chrome/Edge versi terbaru.');
      return;
    }

    // Check secure context
    if (!window.isSecureContext) {
      toast.error('Web Serial API memerlukan HTTPS atau localhost. Pastikan mengakses via https:// atau localhost.');
      return;
    }

    setIsConnecting(true);
    try {
      // Show available ports first
      const availablePorts = await printUtils.getAvailablePorts();
      console.log('Available ports:', availablePorts);
      
      if (connectionType === 'serial') {
        if (availablePorts.length > 0) {
          toast(`Ditemukan ${availablePorts.length} perangkat serial yang sudah terhubung sebelumnya. Dialog pemilihan akan tetap muncul untuk memilih printer.`);
        } else {
          toast('Dialog pemilihan printer akan muncul. Pastikan: 1) Printer thermal terhubung via USB, 2) Menggunakan Chrome/Edge, 3) Akses via HTTPS atau localhost.');
        }
      } else {
        toast('Dialog pemilihan Bluetooth akan muncul. PENTING: Jika dialog kosong pada percobaan pertama, klik "Batal" lalu coba lagi. Pastikan: 1) Printer thermal dalam mode pairing/discoverable, 2) Bluetooth aktif di komputer, 3) Menggunakan Chrome/Edge, 4) Akses via HTTPS atau localhost.');
      }
      
      // Add a longer delay for Bluetooth to ensure devices are discoverable
      const delayTime = connectionType === 'bluetooth' ? 2000 : 1000;
      await new Promise(resolve => setTimeout(resolve, delayTime));
      
      console.log('Calling printUtils.connect() with type:', connectionType);
      const result = await printUtils.connect(connectionType);
      console.log('Connect result:', result);
      
      if (result.success) {
        setIsPrinterConnected(true);
        setActiveConnectionType(connectionType);
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch (error: any) {
      console.error('Error in handleConnectPrinter:', error);
      
      let errorMessage = 'Gagal terhubung ke printer';
      if (error.name === 'NotFoundError') {
        if (connectionType === 'serial') {
          errorMessage = 'Tidak ada printer yang dipilih atau tidak ada perangkat serial yang tersedia. Pastikan printer thermal terhubung via USB dan coba lagi.';
        } else {
          errorMessage = 'Tidak ada perangkat Bluetooth yang dipilih atau ditemukan. Pastikan printer dalam mode pairing dan Bluetooth aktif.';
        }
      } else if (error.name === 'SecurityError') {
        errorMessage = 'Akses ditolak. Pastikan menggunakan HTTPS dan memberikan izin akses.';
      } else if (error.name === 'AbortError') {
        errorMessage = 'Pemilihan printer dibatalkan. Silakan coba lagi jika ingin menghubungkan printer.';
      } else if (error.name === 'NetworkError') {
        if (connectionType === 'serial') {
          errorMessage = 'Printer tidak dapat diakses. Pastikan printer terhubung dan driver terinstall.';
        } else {
          errorMessage = 'Koneksi Bluetooth gagal. Pastikan printer dalam jangkauan dan tidak terhubung ke perangkat lain.';
        }
      }
      
      toast.error(errorMessage);
    } finally {
      setIsConnecting(false);
    }
  };

  // Disconnect from thermal printer
  const handleDisconnectPrinter = async () => {
    try {
      await printUtils.disconnect();
      setIsPrinterConnected(false);
      setActiveConnectionType(null);
      toast.success('Printer terputus');
    } catch (error) {
      toast.error('Gagal memutus koneksi printer');
    }
  };

  // Print receipt
   const handlePrint = async (transaksi: TransaksiBarang) => {
     if (!isPrinterConnected) {
       toast.error('Printer belum terhubung');
       return;
     }
 
     setIsPrinting(true);
     try {
       // Prepare print data
      const printData: PrintData = {
        kode_transaksi: transaksi.kode_transaksi,
        tanggal_transaksi: transaksi.tanggal_transaksi,
        pelanggan: {
          nama: transaksi.pelanggan?.nama || 'N/A',
          no_hp: transaksi.pelanggan?.no_hp || undefined
        },
        items: transaksi.items.map(item => ({
          nama_barang: item.barang?.nama_barang || 'N/A',
          jumlah: item.jumlah,
          harga_satuan: item.harga_satuan,
          subtotal: item.subtotal
        })),
        total_harga: transaksi.total_harga,
        status_transaksi: transaksi.status_transaksi,
        // Payment details
        subtotal_barang: transaksi.subtotal_barang,
        diskon: transaksi.diskon,
        pajak: transaksi.pajak,
        nilai_tarif_layanan: transaksi.nilai_tarif_layanan,
        nilai_pajak: transaksi.nilai_pajak,
        total_sebelum_bulat: transaksi.total_sebelum_bulat,
        selisih_pembulatan: transaksi.selisih_pembulatan,
        metode_bayar: transaksi.metode_bayar
      };
 
       const result = await printUtils.printReceipt(printData);
       if (result.success) {
         toast.success(result.message);
       } else {
         toast.error(result.message);
       }
     } catch (error) {
       toast.error('Gagal mencetak struk');
     } finally {
       setIsPrinting(false);
     }
   };

  // Status badge component
  const StatusBadge = ({ status }: { status: string }) => {
    const getStatusColor = (status: string) => {
      switch (status) {
        case 'confirmed':
          return 'bg-blue-100 text-blue-800';
        case 'paid':
          return 'bg-green-100 text-green-800';
        case 'cancelled':
          return 'bg-red-100 text-red-800';
        default:
          return 'bg-gray-100 text-gray-800';
      }
    };

    return (
      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(status)}`}>
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Memuat data transaksi...</p>
            </div>
          </div>
        </Layout>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Layout>
        {/* <ErrorBoundary> */}
        <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Daftar Transaksi Barang</h1>
              <p className="mt-2 text-gray-600">Kelola dan pantau semua transaksi penjualan barang</p>
            </div>
            <div className="mt-4 sm:mt-0 flex gap-3">
              {/* Connection Type Selector */}
              {!isPrinterConnected && (
                <select
                  value={connectionType}
                  onChange={(e) => setConnectionType(e.target.value as 'serial' | 'bluetooth')}
                  disabled={isConnecting}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
                >
                  <option value="serial">USB/Serial</option>
                  <option value="bluetooth">Bluetooth</option>
                </select>
              )}
              
              {/* Printer Connection Button */}
              {isPrinterConnected ? (
                <button
                  onClick={handleDisconnectPrinter}
                  className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Wifi className="w-5 h-5 mr-2" />
                  Printer Terhubung ({activeConnectionType === 'serial' ? 'USB' : 'Bluetooth'})
                </button>
              ) : (
                <button
                  onClick={handleConnectPrinter}
                  disabled={isConnecting}
                  className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
                >
                  {isConnecting ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  ) : (
                    <WifiOff className="w-5 h-5 mr-2" />
                  )}
                  {isConnecting ? 'Menghubungkan...' : `Hubungkan via ${connectionType === 'serial' ? 'USB' : 'Bluetooth'}`}
                </button>
              )}
              
              {/* Debug button for Web APIs */}
              <button
                onClick={async () => {
                  // console.log('=== Web APIs Debug Info ===');
                  // console.log('navigator.serial:', (navigator as any).serial);
                  // console.log('navigator.bluetooth:', (navigator as any).bluetooth);
                  // console.log('isSecureContext:', window.isSecureContext);
                  // console.log('location:', window.location.href);
                  // console.log('userActivation:', navigator.userActivation);
                  
                  const serialSupported = printUtils.isSerialSupported();
                  const bluetoothSupported = printUtils.isBluetoothSupported();
                  // console.log('Serial API supported:', serialSupported);
                  // console.log('Bluetooth API supported:', bluetoothSupported);
                  
                  if (serialSupported) {
                    const ports = await printUtils.getAvailablePorts();
                    console.log('Available serial ports:', ports);
                  }
                  
                  toast(`Debug: Serial ${serialSupported ? '✓' : '✗'}, Bluetooth ${bluetoothSupported ? '✓' : '✗'}. Lihat console untuk detail.`);
                }}
                className="inline-flex items-center px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm"
              >
                Debug APIs
              </button>
              
              <Link
                href="/transaksi-barang"
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Transaksi Baru
              </Link>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Search className="inline w-4 h-4 mr-1" />
                Pencarian Umum
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Cari kode transaksi..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-8"
                />
                {isFiltering && (
                  <div className="absolute right-2 top-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                  </div>
                )}
              </div>
            </div>

            {/* Customer Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <User className="inline w-4 h-4 mr-1" />
                Pelanggan
              </label>
              <input
                type="text"
                placeholder="Nama pelanggan..."
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Package className="inline w-4 h-4 mr-1" />
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">Semua Status</option>
                {availableStatuses.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            {/* Date From */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="inline w-4 h-4 mr-1" />
                Tanggal Dari
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Date To */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="inline w-4 h-4 mr-1" />
                Tanggal Sampai
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Filter Summary and Clear */}
          <div className="mt-4 flex justify-between items-center">
            <div className="text-sm text-gray-600">
              {totalRecords > 0 && (
                <span>
                  Menampilkan {transaksi?.length || 0} dari {totalRecords} transaksi
                  {(debouncedSearchTerm || statusFilter !== 'all' || customerFilter || dateFrom || dateTo) && (
                    <span className="ml-2 text-blue-600">(terfilter)</span>
                  )}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                setSearchTerm('');
                setCustomerFilter('');
                setStatusFilter('all');
                setDateFrom('');
                setDateTo('');
                setCurrentPage(1);
              }}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors border border-gray-300 rounded-lg hover:bg-gray-50"
              disabled={!debouncedSearchTerm && statusFilter === 'all' && !customerFilter && !dateFrom && !dateTo}
            >
              Reset Filter
            </button>
          </div>
        </div>



        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Kode Transaksi
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Pelanggan
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tanggal
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Items
                      </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {transaksi && transaksi.length > 0 ? (
                  transaksi.map((item) => {
                    // Debug logging untuk melacak error
                    // console.log('Item transaksi:', item);
                    // Validasi data sebelum render
                    if (!item) {
                      // console.error('Item transaksi undefined:', item);
                      return null;
                    }
                    
                    return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {item.kode_transaksi}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{item.pelanggan?.nama || 'N/A'}</div>
                        <div className="text-xs text-gray-500">{item.pelanggan?.no_hp || 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{formatDate(item.tanggal_transaksi)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {formatCurrency(item.total_harga)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{item.items?.length || 0} item</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(item.status_transaksi)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex space-x-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <button
                                  className="text-blue-600 hover:text-blue-900"
                                  title="Lihat Detail"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                              </DialogTrigger>
                            <DialogContent className="max-w-lg max-h-[80vh] bg-white border shadow-lg overflow-hidden">
                              <DialogHeader className="sticky top-0 bg-white z-10 pb-4 border-b">
                                <DialogTitle className="flex items-center justify-between text-lg font-semibold text-gray-900">
                                  <span>Detail Transaksi {item.kode_transaksi}</span>
                                </DialogTitle>
                              </DialogHeader>
                              <div className="space-y-4 py-4 overflow-y-auto max-h-[60vh]">
                                <div className="bg-gray-50 p-4 rounded-lg border">
                                  <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                      <span className="text-gray-600 font-medium">Pelanggan:</span>
                                      <p className="font-semibold text-gray-900">{item.pelanggan?.nama || 'N/A'}</p>
                                    </div>
                                    <div>
                                      <span className="text-gray-600 font-medium">Tanggal:</span>
                                      <p className="font-semibold text-gray-900">{formatDate(item.tanggal_transaksi)}</p>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="bg-white border rounded-lg p-4">
                                  <h4 className="text-sm font-semibold text-gray-900 mb-3">Items ({item.items?.length || 0})</h4>
                                  {(item.items?.length || 0) > 0 ? (
                                    <div className="space-y-3">
                                      {(item.items || []).map((detail) => {
                                        // Debug logging untuk detail items
                                        // console.log('Processing detail item:', detail);
                                        
                                        if (!detail) {
                                          console.error('Detail item undefined:', detail);
                                          return null;
                                        }
                                        
                                        return (
                                        <div key={detail.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-md border">
                                          <div className="flex-1">
                                            <p className="text-sm font-medium text-gray-900">{detail.barang?.nama_barang || 'N/A'}</p>
                                            <p className="text-xs text-gray-600">{detail.jumlah || 0} x {formatCurrency(detail.harga_satuan || 0)}</p>
                                          </div>
                                          <div className="text-sm font-semibold text-gray-900">
                                            {formatCurrency(detail.subtotal || 0)}
                                          </div>
                                        </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-gray-500 italic text-center py-4">Tidak ada item</p>
                                  )}
                                </div>
                                
                                <div className="border-t pt-3 bg-gray-50 p-4 rounded-lg">
                                  <h4 className="text-sm font-semibold text-gray-900 mb-3">Rincian Pembayaran</h4>
                                  <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                      <span className="text-gray-600">Subtotal Barang:</span>
                                      <span className="font-medium">{formatCurrency(item.subtotal_barang || 0)}</span>
                                    </div>
                                    {(item.diskon || 0) > 0 && (
                                      <div className="flex justify-between text-red-600">
                                        <span>Diskon :</span>
                                        <span className="font-medium">-{formatCurrency(item.diskon || 0)}</span>
                                      </div>
                                    )}
                                    {(item.nilai_tarif_layanan || 0) > 0 && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">Tarif Layanan:</span>
                                        <span className="font-medium">{formatCurrency(item.nilai_tarif_layanan || 0)}</span>
                                      </div>
                                    )}
                                    {(item.nilai_pajak || 0) > 0 && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">Pajak {item.pajak ? `(${item.pajak}%)` : ''}:</span>
                                        <span className="font-medium">{formatCurrency(item.nilai_pajak || 0)}</span>
                                      </div>
                                    )}
                                    {(item.selisih_pembulatan || 0) !== 0 && (
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">Pembulatan:</span>
                                        <span className="font-medium">{formatCurrency(item.selisih_pembulatan || 0)}</span>
                                      </div>
                                    )}
                                    <div className="flex justify-between">
                                      <span className="text-gray-600">Metode Bayar:</span>
                                      <span className="font-medium capitalize">{item.metode_bayar || 'tunai'}</span>
                                    </div>
                                    <div className="border-t pt-2 mt-3">
                                      <div className="flex justify-between items-center">
                                        <span className="text-lg font-semibold text-gray-900">Total Bayar:</span>
                                        <span className="text-xl font-bold text-black-600">{formatCurrency(item.total_harga)}</span>
                                      </div>
                                       <div className="flex justify-between items-center">
                                        <span className="text-lg font-semibold text-gray-900">Nominal Diterima:</span>
                                        <span className="text-xl font-bold text-green-600">{formatCurrency(item.nominal_diterima)}</span>
                                      </div>
                                       <div className="flex justify-between items-center">
                                        <span className="text-lg font-semibold text-gray-900">Kembalian:</span>
                                        <span className="text-xl font-bold text-red-600">{formatCurrency(item.kembalian)}</span>
                                      </div>
                                    </div>
                                     
                                  </div>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                          
                          <button
                            onClick={() => handlePrint(item)}
                            disabled={!isPrinterConnected || isPrinting}
                            className={`${!isPrinterConnected || isPrinting ? 'text-gray-400 cursor-not-allowed' : 'text-green-600 hover:text-green-900'}`}
                            title={!isPrinterConnected ? 'Printer belum terhubung' : isPrinting ? 'Sedang mencetak...' : 'Cetak Struk'}
                          >
                            {isPrinting ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400"></div>
                            ) : (
                              <Printer className="h-4 w-4" />
                            )}
                          </button>
                          
                          {item.status_transaksi === 'confirmed' ? (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-green-600 hover:text-green-900"
                              onClick={() => handleEditTransaksi(item.id)}
                              title="Edit Transaksi"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          ) : (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-gray-400 cursor-not-allowed"
                              disabled
                              title={`Transaksi dengan status "${item.status_transaksi}" tidak dapat diedit`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <div className="text-gray-500">
                        <svg className="w-12 h-12 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <p className="text-lg font-medium">Tidak ada transaksi</p>
                        <p className="text-sm">Belum ada transaksi barang yang tersimpan</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white px-4 py-3 border-t border-gray-200 sm:px-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Menampilkan <span className="font-medium">{((currentPage - 1) * 10) + 1}</span> sampai{' '}
                      <span className="font-medium">{Math.min(currentPage * 10, transaksi?.length || 0)}</span> dari{' '}
                      <span className="font-medium">{transaksi?.length || 0}</span> hasil
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                      >
                        Previous
                      </Button>
                      
                      <div className="flex space-x-1">
                        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                          let page;
                          if (totalPages <= 5) {
                            page = i + 1;
                          } else if (currentPage <= 3) {
                            page = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            page = totalPages - 4 + i;
                          } else {
                            page = currentPage - 2 + i;
                          }
                          
                          return (
                            <Button
                              key={page}
                              variant={page === currentPage ? "default" : "outline"}
                              size="sm"
                              onClick={() => setCurrentPage(page)}
                            >
                              {page}
                            </Button>
                          );
                        })}
                      </div>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage === totalPages}
                      >
                        Next
                      </Button>
                    </nav>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Edit Transaction Modal */}
        {editingTransaksi && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-6xl max-h-[90vh] overflow-y-auto">
              
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Edit className="w-5 h-5" />
                  Edit Transaksi {editingTransaksi?.kode_transaksi}
                </h2>
                <button
                  onClick={() => {
                    setEditingTransaksi(null);
                    setLocalQuantities(new Map());
                  }}
                  className="text-gray-500 hover:text-gray-700 text-2xl font-bold px-2 py-1 rounded hover:bg-gray-100"
                  aria-label="Tutup"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-6">
                {/* Status Warning */}
                {editingTransaksi.status_transaksi !== 'confirmed' && (
                  <div className="p-4 bg-yellow-50 border  border-yellow-200 rounded-lg">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 text-yellow-600">
                        ⚠️
                      </div>
                      <p className="text-sm font-medium text-yellow-800">
                        Peringatan: Transaksi dengan status "{editingTransaksi.status_transaksi}" tidak dapat diedit.
                      </p>
                    </div>
                    <p className="text-xs text-yellow-700 mt-1">
                      Hanya transaksi dengan status "confirmed" yang dapat dimodifikasi.
                    </p>
                  </div>
                )}

                {/* Transaction Info */}
                <div className="grid grid-cols-3 gap-4  p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Pelanggan</p>
                    <p className="text-sm text-gray-900">{editingTransaksi.pelanggan?.nama || 'N/A'}</p>
                    <p className="text-xs text-gray-500">{editingTransaksi.pelanggan?.no_hp || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Tanggal</p>
                    <p className="text-sm text-gray-900">{formatDate(editingTransaksi.tanggal_transaksi)}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Status</p>
                    <div className="mt-1 flex items-center gap-2">
                      {getStatusBadge(editingTransaksi.status_transaksi)}
                     
                    </div>
                  </div>
                </div>

                {/* Items List */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium text-gray-900">Items Transaksi</h3>
                    <Button
                      onClick={() => {
                        setShowAddItem(true);
                        fetchAvailableBarang();
                      }}
                      className="flex items-center gap-2"
                      disabled={editingTransaksi.status_transaksi !== 'confirmed'}
                      title={editingTransaksi.status_transaksi !== 'confirmed' ? 'Tidak dapat menambah item pada transaksi ini' : 'Tambah Item'}
                    >
                      <Plus className="w-4 h-4" />
                      Tambah Item
                    </Button>
                  </div>
                  
                  <div className="border rounded-lg overflow-hidden" key={`table-${renderKey}`}>
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Barang</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Jumlah</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Harga</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {editingTransaksi?.items?.map((item) => (
                          <tr key={`item-${item.id}-${renderKey}`}>
                            <td className="px-4 py-3">
                              <div className="text-sm font-medium text-gray-900">{item.barang?.nama_barang || 'N/A'}</div>
                              <div className="text-xs text-gray-500">{item.barang?.kode_barang || 'N/A'}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {(() => {
                                  const displayQuantity = getDisplayQuantity(item.id, item.jumlah);
                                  return (
                                    <>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleUpdateQuantity(item.id, displayQuantity - 1)}
                                        disabled={editingTransaksi.status_transaksi !== 'confirmed' || displayQuantity <= 1}
                                        title={editingTransaksi.status_transaksi !== 'confirmed' ? 'Tidak dapat mengubah jumlah' : displayQuantity <= 1 ? 'Jumlah minimum adalah 1' : 'Kurangi jumlah'}
                                      >
                                        -
                                      </Button>
                                      <span className="text-sm font-medium w-8 text-center">{displayQuantity}</span>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleUpdateQuantity(item.id, displayQuantity + 1)}
                                        disabled={editingTransaksi.status_transaksi !== 'confirmed'}
                                        title={editingTransaksi.status_transaksi !== 'confirmed' ? 'Tidak dapat mengubah jumlah' : 'Tambah jumlah'}
                                      >
                                        +
                                      </Button>
                                    </>
                                  );
                                })()}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">{formatCurrency(item.harga_satuan)}</td>
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{formatCurrency(item.subtotal)}</td>
                            <td className="px-4 py-3">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveItem(item.id)}
                                className="text-red-600 hover:text-red-900"
                                disabled={editingTransaksi.status_transaksi !== 'confirmed'}
                                title={editingTransaksi.status_transaksi !== 'confirmed' ? 'Tidak dapat menghapus item' : 'Hapus item dari transaksi'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  
                  <div className="mt-6">
                    <h4 className="text-md font-semibold text-gray-900 mb-3">Rincian Pembayaran</h4>
                    <div className="bg-gray-50 rounded-lg border p-4 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal Barang:</span>
                        <span className="font-medium">{formatCurrency(editingTransaksi.subtotal_barang || 0)}</span>
                      </div>
                      {(editingTransaksi.diskon || 0) > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Diskon :</span>
                          <span className="font-medium">-{formatCurrency(editingTransaksi.diskon || 0)}</span>
                        </div>
                      )}
                      {(editingTransaksi.nilai_tarif_layanan || 0) > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Tarif Layanan:</span>
                          <span className="font-medium">{formatCurrency(editingTransaksi.nilai_tarif_layanan || 0)}</span>
                        </div>
                      )}
                      {(editingTransaksi.nilai_pajak || 0) > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Pajak {editingTransaksi.pajak ? `(${editingTransaksi.pajak}%)` : ''}:</span>
                          <span className="font-medium">{formatCurrency(editingTransaksi.nilai_pajak || 0)}</span>
                        </div>
                      )}
                      {(editingTransaksi.selisih_pembulatan || 0) !== 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Pembulatan:</span>
                          <span className="font-medium">{formatCurrency(editingTransaksi.selisih_pembulatan || 0)}</span>
                        </div>
                      )}
                      <div className="pt-2 border-t mt-2 flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-900">Total</span>
                        <span className="text-xl font-bold text-gray-900">{formatCurrency(editingTransaksi.total_harga)}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Payment Confirmation Buttons */}
                  {editingTransaksi.status_transaksi === 'confirmed' && (
                    <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                      <h4 className="text-md font-semibold text-blue-900 mb-3">Konfirmasi Pembayaran</h4>
                      <p className="text-sm text-blue-700 mb-4">
                        Konfirmasi status pembayaran untuk transaksi ini. Pastikan semua item sudah sesuai sebelum melakukan konfirmasi.
                      </p>
                      <div className="flex gap-3">
                        <Button
                          onClick={() => {
                            setPaymentAction('paid');
                            setShowConfirmPayment(true);
                          }}
                          className="bg-green-600 hover:bg-green-700 text-white"
                          disabled={isUpdatingStatus}
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Konfirmasi Pembayaran
                        </Button>
                        <Button
                          onClick={() => {
                            setPaymentAction('cancelled');
                            setShowConfirmPayment(true);
                          }}
                          variant="outline"
                          disabled={isUpdatingStatus}
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Batalkan Transaksi
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
        </div>
        
        {/* Payment Confirmation Modal */}
        {showConfirmPayment && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg w-full max-w-md">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-lg font-semibold">
                  {paymentAction === 'paid' ? 'Konfirmasi Pembayaran' : 'Konfirmasi Pembatalan'}
                </h3>
                <button
                  onClick={() => {
                    setShowConfirmPayment(false);
                    // Reset payment states when closing modal
                    setUangDiterima(0);
                    setTotalBayarBulat(0);
                    setKembalian(0);
                  }}
                  className="text-gray-500 hover:text-gray-700 text-xl font-bold px-2 py-1 rounded hover:bg-gray-100"
                >
                  ✕
                </button>
              </div>
              
              <div className="p-6">
                <div className="mb-4">
                  {paymentAction === 'paid' ? (
                    <div>
                      <p className="text-gray-700 mb-4">
                        Konfirmasi pembayaran untuk transaksi <strong>{editingTransaksi?.kode_transaksi}</strong>
                      </p>
                      
                      {/* Payment Details */}
                      <div className="bg-gray-50 p-4 rounded-lg mb-4 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Total Asli:</span>
                          <span className="font-medium">{formatCurrency(editingTransaksi?.total_harga || 0)}</span>
                        </div>
                        <div className="flex justify-between items-center border-t pt-2">
                          <span className="text-sm text-gray-600">Total Bayar (Pembulatan):</span>
                          <span className="font-semibold text-blue-600">{formatCurrency(totalBayarBulat)}</span>
                        </div>
                      </div>

                      {/* Input Uang Diterima */}
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Uang Diterima
                        </label>
                        <input
                          type="text"
                          value={uangDiterima.toLocaleString('id-ID')}
                          onChange={(e) => {
                            // Remove all non-digit characters
                            const numericValue = e.target.value.replace(/\D/g, '');
                            setUangDiterima(Number(numericValue) || 0);
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Masukkan jumlah uang yang diterima"
                        />
                        <div className="text-xs text-gray-500 mt-1">
                          Minimal: {totalBayarBulat.toLocaleString('id-ID')}
                        </div>
                      </div>

                      {/* Kembalian */}
                      <div className="bg-green-50 p-4 rounded-lg mb-4">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-green-700">Kembalian:</span>
                          <span className="font-bold text-green-800 text-lg">{formatCurrency(kembalian)}</span>
                        </div>
                        {debouncedUangDiterima < totalBayarBulat && (
                           <p className="text-red-600 text-xs mt-1">
                             Uang diterima kurang dari total bayar!
                           </p>
                         )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="text-gray-700 mb-2">
                        Apakah Anda yakin ingin membatalkan transaksi <strong>{editingTransaksi?.kode_transaksi}</strong>?
                      </p>
                      <p className="text-sm text-red-600">
                        Tindakan ini tidak dapat dibatalkan dan stok barang akan dikembalikan.
                      </p>
                    </div>
                  )}
                </div>
                
                <div className="flex gap-3 justify-end">
                  <Button
                    onClick={() => {
                      setShowConfirmPayment(false);
                      // Reset payment states when canceling
                      setUangDiterima(0);
                      setTotalBayarBulat(0);
                      setKembalian(0);
                    }}
                    variant="outline"
                  >
                    Batal
                  </Button>
                  <Button
                    onClick={async () => {
                      if (!editingTransaksi) return;
                      
                      // Validasi untuk pembayaran
                       if (paymentAction === 'paid' && debouncedUangDiterima < totalBayarBulat) {
                         toast.error('Uang diterima tidak boleh kurang dari total bayar!');
                         return;
                       }
                      
                      try {
                        setIsUpdatingStatus(true);
                        // Prepare payment data for API call
                        const paymentData = paymentAction === 'paid' ? {
                          status_transaksi: 'paid',
                          total_bayar: totalBayarBulat,
                          nominal_diterima: debouncedUangDiterima,
                          kembalian: kembalian
                        } : {
                          status_transaksi: 'cancelled'
                        };
                        
                        const data = await transaksiBarangApi.updateStatus(
                          editingTransaksi.id, 
                          paymentData.status_transaksi,
                          paymentData
                        );
                        
                        if (data.status) {
                          if (paymentAction === 'paid') {
                             toast.success(
                               `Pembayaran berhasil dikonfirmasi!\n` +
                               `Total Bayar: ${formatCurrency(totalBayarBulat)}\n` +
                               `Uang Diterima: ${formatCurrency(debouncedUangDiterima)}\n` +
                               `Kembalian: ${formatCurrency(kembalian)}`
                             );
                          } else {
                            toast.success('Transaksi berhasil dibatalkan');
                          }
                          setShowConfirmPayment(false);
                          setEditingTransaksi(null);
                          // Reset payment states
                          setUangDiterima(0);
                          setTotalBayarBulat(0);
                          setKembalian(0);
                          fetchTransaksi();
                        } else {
                          toast.error(data.message || 'Gagal mengupdate status transaksi');
                        }
                      } catch (error) {
                        console.error('Error updating status:', error);
                        toast.error('Terjadi kesalahan saat mengupdate status');
                      } finally {
                        setIsUpdatingStatus(false);
                      }
                    }}
                    className={paymentAction === 'paid' ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}
                    disabled={isUpdatingStatus || (paymentAction === 'paid' && debouncedUangDiterima < totalBayarBulat)}
                  >
                    {isUpdatingStatus ? 'Memproses...' : (paymentAction === 'paid' ? 'Konfirmasi Pembayaran' : 'Batalkan Transaksi')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add Item Modal */}
        {showAddItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg w-[70%]  h-[90%] flex flex-col">
              <div className="flex justify-between items-center p-6 pb-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Tambah Item</h3>
                <button
                  onClick={() => setShowAddItem(false)}
                  className="text-gray-500 hover:text-gray-700 text-xl font-bold px-2 py-1 rounded hover:bg-gray-100"
                >
                  ✕
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6">
                <AddItemForm
                  availableBarang={availableBarang}
                  onAddItem={handleAddItem}
                  onCancel={() => setShowAddItem(false)}
                />
              </div>
            </div>
          </div>
        )}
        
        {/* </ErrorBoundary> */}
      </Layout>
    </ProtectedRoute>
  );
}