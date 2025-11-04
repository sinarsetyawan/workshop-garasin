'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSession } from 'next-auth/react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import GoogleDashboard from '@/components/GoogleDashboard';
import { dashboardApi } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Users, 
  DollarSign, 
  ShoppingCart, 
  Package,
  TrendingUp,
  AlertTriangle,
  Calendar,
  Settings,
  Plus,
  FileText,
  Wrench
} from 'lucide-react';

interface DashboardStats {
  totalTransaksi: number;
  totalPendapatan: number;
  totalPelanggan: number;
  totalLayanan: number;
  totalBarang: number;
  transaksiHariIni: number;
  laporanHarian?: any;
  laporanBulanan?: any;
  transaksiTerbaru?: any[];
  stokMinimum?: any[];
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: session, status } = useSession();
  const [stats, setStats] = useState<DashboardStats>({
    totalTransaksi: 0,
    totalPendapatan: 0,
    totalPelanggan: 0,
    totalLayanan: 0,
    totalBarang: 0,
    transaksiHariIni: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  // If user is authenticated with Google, use GoogleDashboard
  if (session?.user && status === 'authenticated') {
    return (
      <ProtectedRoute>
        <Layout>
          <GoogleDashboard />
        </Layout>
      </ProtectedRoute>
    );
  }

  useEffect(() => {
    const loadStats = async () => {
      try {
        setIsLoading(true);
        
        // Check if user is authenticated with regular login
        const token = localStorage.getItem('access_token');
        if (!token && !user) {
          console.log('No authentication token found, skipping stats load');
          setIsLoading(false);
          return;
        }

        const response = await dashboardApi.getStats();
        if (response.status && response.data) {
          // Map backend data structure to frontend expectations
          const backendData = response.data;
          const mappedStats: DashboardStats = {
            totalTransaksi: backendData.laporan_bulanan?.total_transaksi || 0,
            totalPendapatan: backendData.laporan_bulanan?.total_pendapatan || 0,
            totalPelanggan: backendData.laporan_bulanan?.total_pelanggan || 0,
            totalLayanan: 0, // This needs to be added to backend
            totalBarang: backendData.stok_minimum?.length || 0,
            transaksiHariIni: backendData.laporan_harian?.total_transaksi || 0,
            laporanHarian: backendData.laporan_harian,
            laporanBulanan: backendData.laporan_bulanan,
            transaksiTerbaru: backendData.transaksi_terbaru || [],
            stokMinimum: backendData.stok_minimum || [],
          };
          setStats(mappedStats);
        } else {
          console.error('Error loading stats:', response.message);
        }
      } catch (error) {
        console.error('Error loading stats:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadStats();
  }, [user]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const statCards = [
    {
      title: 'Total Transaksi',
      value: stats.totalTransaksi,
      icon: FileText,
      color: 'bg-blue-500',
      textColor: 'text-blue-600',
    },
    {
      title: 'Total Pendapatan',
      value: formatCurrency(stats.totalPendapatan),
      icon: DollarSign,
      color: 'bg-green-500',
      textColor: 'text-green-600',
    },
    {
      title: 'Total Pelanggan',
      value: stats.totalPelanggan,
      icon: Users,
      color: 'bg-purple-500',
      textColor: 'text-purple-600',
    },
    {
      title: 'Transaksi Hari Ini',
      value: stats.transaksiHariIni,
      icon: TrendingUp,
      color: 'bg-orange-500',
      textColor: 'text-orange-600',
    },
    {
      title: 'Total Layanan',
      value: stats.totalLayanan,
      icon: Wrench,
      color: 'bg-indigo-500',
      textColor: 'text-indigo-600',
    },
    {
      title: 'Barang Stok Minimum',
      value: stats.totalBarang,
      icon: Package,
      color: 'bg-pink-500',
      textColor: 'text-pink-600',
    },
  ];

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600">
              Selamat datang kembali, {user?.nama_pemilik}! Berikut ringkasan bengkel Anda.
            </p>
          </div>

          {/* Stats Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="card animate-pulse">
                  <div className="flex items-center">
                    <div className="w-12 h-12 bg-gray-200 rounded-lg"></div>
                    <div className="ml-4 flex-1">
                      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                      <div className="h-6 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {statCards.map((card, index) => (
                <div key={index} className="card hover:shadow-lg transition-shadow">
                  <div className="flex items-center">
                    <div className={`p-3 rounded-lg ${card.color}`}>
                      <card.icon className="h-6 w-6 text-white" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">{card.title}</p>
                      <p className={`text-2xl font-bold ${card.textColor}`}>
                        {card.value}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Actions */}
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Aksi Cepat</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <a
                href="/transaksi/create"
                className="flex items-center p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
              >
                <FileText className="h-8 w-8 text-blue-600 mr-3" />
                <div>
                  <p className="font-medium text-blue-900">Transaksi Baru</p>
                  <p className="text-sm text-blue-600">Buat transaksi servis</p>
                </div>
              </a>
              
              <a
                href="/pelanggan/create"
                className="flex items-center p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
              >
                <Users className="h-8 w-8 text-green-600 mr-3" />
                <div>
                  <p className="font-medium text-green-900">Pelanggan Baru</p>
                  <p className="text-sm text-green-600">Tambah pelanggan</p>
                </div>
              </a>
              
              <a
                href="/layanan/create"
                className="flex items-center p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
              >
                <Wrench className="h-8 w-8 text-purple-600 mr-3" />
                <div>
                  <p className="font-medium text-purple-900">Layanan Baru</p>
                  <p className="text-sm text-purple-600">Tambah layanan</p>
                </div>
              </a>
              
              <a
                href="/barang/create"
                className="flex items-center p-4 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors"
              >
                <Package className="h-8 w-8 text-orange-600 mr-3" />
                <div>
                  <p className="font-medium text-orange-900">Barang Baru</p>
                  <p className="text-sm text-orange-600">Tambah barang</p>
                </div>
              </a>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Aktivitas Terbaru</h2>
            <div className="space-y-3">
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center space-x-3 animate-pulse">
                    <div className="w-2 h-2 bg-gray-200 rounded-full"></div>
                    <div className="flex-1">
                      <div className="h-4 bg-gray-200 rounded w-3/4 mb-1"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  </div>
                ))
              ) : (
                <>
                  {stats.transaksiTerbaru && stats.transaksiTerbaru.length > 0 ? (
                    stats.transaksiTerbaru.map((trx, idx) => (
                      <div key={idx} className="flex items-center space-x-3">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        <div className="flex-1">
                          <p className="text-sm text-gray-900">Transaksi {trx.kode_transaksi || ''} untuk {trx.nama_pelanggan || 'Pelanggan'} {trx.no_polisi ? `(${trx.no_polisi})` : ''}</p>
                          <p className="text-xs text-gray-500">{new Date(trx.created_at).toLocaleString('id-ID')}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-gray-600">Belum ada transaksi terbaru.</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Stok Minimum */}
          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Barang dengan Stok Minimum</h2>
            <div className="space-y-3">
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center space-x-3 animate-pulse">
                    <div className="w-10 h-10 bg-gray-200 rounded"></div>
                    <div className="flex-1">
                      <div className="h-4 bg-gray-200 rounded w-3/4 mb-1"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  </div>
                ))
              ) : (
                <>
                  {stats.stokMinimum && stats.stokMinimum.length > 0 ? (
                    stats.stokMinimum.map((barang, idx) => (
                      <div key={idx} className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{barang.nama_barang}</p>
                          <p className="text-xs text-gray-500">Stok: {barang.stok} / Minimum: {barang.stok_minimum} {barang.satuan ? `(${barang.satuan})` : ''}</p>
                        </div>
                        <span className="text-xs px-2 py-1 bg-red-50 text-red-600 rounded">Perlu Restock</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-gray-600">Tidak ada barang dengan stok minimum.</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}