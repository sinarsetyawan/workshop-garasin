'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { dashboardApi } from '@/lib/api';
import {
  Users,
  Package,
  FileText,
  Wrench,
  ShoppingCart,
  Truck,
  ListOrdered,
  CalendarCheck,
  AlertTriangle,
  TrendingUp,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface StokItem {
  id: number;
  nama_barang: string;
  stok: number;
  stok_minimum: number;
  satuan?: string;
  kategori?: string;
}

interface DashboardStats {
  tanggal: string;
  transaksi_servis: {
    jumlah_belum_lunas: number;
    nominal_belum_lunas: number;
    jumlah_lunas: number;
    nominal_lunas: number;
  };
  penjualan: { jumlah: number; nominal: number };
  pembelian: { jumlah: number; nominal: number };
  stok_menipis: { count: number; items: StokItem[] };
  antrian: { jumlah: number };
  booking: { jumlah: number };
}

const EMPTY_STATS: DashboardStats = {
  tanggal: '',
  transaksi_servis: { jumlah_belum_lunas: 0, nominal_belum_lunas: 0, jumlah_lunas: 0, nominal_lunas: 0 },
  penjualan: { jumlah: 0, nominal: 0 },
  pembelian: { jumlah: 0, nominal: 0 },
  stok_menipis: { count: 0, items: [] },
  antrian: { jumlah: 0 },
  booking: { jumlah: 0 },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        setIsLoading(true);
        if (!user) { setIsLoading(false); return; }
        const response = await dashboardApi.getStats();
        if (response.status && response.data) {
          setStats(response.data as DashboardStats);
        }
      } catch (error) {
        console.error('Error loading stats:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadStats();
  }, [user]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount || 0);

  const today = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const totalServis = (stats.transaksi_servis.jumlah_belum_lunas || 0) + (stats.transaksi_servis.jumlah_lunas || 0);

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">

          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
              <p className="text-sm text-gray-500 mt-0.5">{today}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Selamat datang,</p>
              <p className="font-semibold text-gray-800">{user?.nama}</p>
            </div>
          </div>

          {/* Stats Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="rounded-2xl bg-gray-100 animate-pulse h-36" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">

              {/* 1 — Transaksi Servis (spans full width on md) */}
              <div className="md:col-span-2 xl:col-span-1 rounded-2xl p-5 text-white relative overflow-hidden"
                style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)' }}>
                <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/10" />
                <div className="absolute -right-2 bottom-2 w-20 h-20 rounded-full bg-white/10" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-white/20 rounded-xl">
                        <FileText className="h-5 w-5 text-white" />
                      </div>
                      <p className="font-semibold text-white/90 text-sm">Transaksi Servis Hari Ini</p>
                    </div>
                    <span className="text-3xl font-bold">{totalServis}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="bg-white/15 rounded-xl p-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <Clock className="h-3.5 w-3.5 text-orange-200" />
                        <p className="text-xs text-white/80">Belum Lunas</p>
                      </div>
                      <p className="text-xl font-bold">{stats.transaksi_servis.jumlah_belum_lunas}</p>
                      <p className="text-xs text-white/70 mt-0.5">{formatCurrency(stats.transaksi_servis.nominal_belum_lunas)}</p>
                    </div>
                    <div className="bg-white/15 rounded-xl p-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-300" />
                        <p className="text-xs text-white/80">Lunas</p>
                      </div>
                      <p className="text-xl font-bold">{stats.transaksi_servis.jumlah_lunas}</p>
                      <p className="text-xs text-white/70 mt-0.5">{formatCurrency(stats.transaksi_servis.nominal_lunas)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2 — Penjualan */}
              <GradientCard
                title="Penjualan Lunas"
                icon={ShoppingCart}
                value={stats.penjualan.jumlah}
                sub={formatCurrency(stats.penjualan.nominal)}
                gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                badge="Hari ini"
              />

              {/* 3 — Pembelian */}
              <GradientCard
                title="Pembelian"
                icon={Truck}
                value={stats.pembelian.jumlah}
                sub={formatCurrency(stats.pembelian.nominal)}
                gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                badge="Hari ini"
              />

              {/* 4 — Antrian */}
              <GradientCard
                title="Antrian Menunggu"
                icon={ListOrdered}
                value={stats.antrian.jumlah}
                sub="Status WAITING"
                gradient="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)"
                badge="Live"
              />

              {/* 5 — Booking */}
              <GradientCard
                title="Booking Terjadwal"
                icon={CalendarCheck}
                value={stats.booking.jumlah}
                sub="Status BOOKED"
                gradient="linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)"
                badge="Hari ini"
              />

              {/* 6 — Stok Menipis */}
              <GradientCard
                title="Stok Menipis"
                icon={AlertTriangle}
                value={stats.stok_menipis.count}
                sub="Perlu restock"
                gradient="linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
                badge="Perhatian"
              />

            </div>
          )}

          {/* Quick Actions */}
          <div>
            <h2 className="text-base font-semibold text-gray-700 mb-3">Aksi Cepat</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { href: '/transaksi/create', icon: FileText, label: 'Transaksi Baru', desc: 'Buat servis', bg: 'bg-blue-50 hover:bg-blue-100', icon_color: 'text-blue-600', text_color: 'text-blue-900', desc_color: 'text-blue-500' },
                { href: '/pelanggan/create', icon: Users, label: 'Pelanggan Baru', desc: 'Tambah pelanggan', bg: 'bg-emerald-50 hover:bg-emerald-100', icon_color: 'text-emerald-600', text_color: 'text-emerald-900', desc_color: 'text-emerald-500' },
                { href: '/layanan/create', icon: Wrench, label: 'Layanan Baru', desc: 'Tambah layanan', bg: 'bg-purple-50 hover:bg-purple-100', icon_color: 'text-purple-600', text_color: 'text-purple-900', desc_color: 'text-purple-500' },
                { href: '/barang/create', icon: Package, label: 'Barang Baru', desc: 'Tambah barang', bg: 'bg-orange-50 hover:bg-orange-100', icon_color: 'text-orange-600', text_color: 'text-orange-900', desc_color: 'text-orange-500' },
              ].map(({ href, icon: Icon, label, desc, bg, icon_color, text_color, desc_color }) => (
                <a key={href} href={href}
                  className={`flex items-center gap-3 p-4 rounded-2xl transition-colors cursor-pointer ${bg}`}>
                  <div className={`p-2 rounded-xl bg-white shadow-sm ${icon_color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className={`text-sm font-semibold ${text_color}`}>{label}</p>
                    <p className={`text-xs ${desc_color}`}>{desc}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Stok Menipis Detail */}
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-red-50">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                </div>
                <h2 className="font-semibold text-gray-800">Daftar Barang Stok Menipis</h2>
              </div>
              {!isLoading && (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-red-600">
                  {stats.stok_menipis.count} item
                </span>
              )}
            </div>

            <div className="divide-y divide-gray-50">
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-4 animate-pulse">
                    <div className="w-9 h-9 bg-gray-100 rounded-xl" />
                    <div className="flex-1">
                      <div className="h-3.5 bg-gray-100 rounded w-1/2 mb-2" />
                      <div className="h-3 bg-gray-100 rounded w-1/3" />
                    </div>
                    <div className="h-6 bg-gray-100 rounded-full w-20" />
                  </div>
                ))
              ) : stats.stok_menipis.items.length > 0 ? (
                stats.stok_menipis.items.map((barang) => {
                  const pct = barang.stok_minimum > 0
                    ? Math.min((barang.stok / barang.stok_minimum) * 100, 100)
                    : 0;
                  const barColor = pct <= 25 ? 'bg-red-400' : pct <= 50 ? 'bg-orange-400' : 'bg-yellow-400';
                  return (
                    <div key={barang.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
                      <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
                        <Package className="h-4 w-4 text-red-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{barang.nama_barang}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                          </div>
                          <p className="text-xs text-gray-400 flex-shrink-0">
                            {barang.stok}/{barang.stok_minimum}{barang.satuan ? ` ${barang.satuan}` : ''}
                          </p>
                        </div>
                        {barang.kategori && (
                          <p className="text-xs text-gray-400 mt-0.5">{barang.kategori}</p>
                        )}
                      </div>
                      <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-red-600 flex-shrink-0">
                        Restock
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center py-10 text-gray-400">
                  <TrendingUp className="h-8 w-8 mb-2 text-green-300" />
                  <p className="text-sm">Semua stok aman</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </Layout>
    </ProtectedRoute>
  );
}

interface GradientCardProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  value: number;
  sub?: string;
  gradient: string;
  badge?: string;
}

function GradientCard({ title, icon: Icon, value, sub, gradient, badge }: GradientCardProps) {
  return (
    <div className="rounded-2xl p-5 text-white relative overflow-hidden"
      style={{ background: gradient }}>
      <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10" />
      <div className="relative">
        <div className="flex items-start justify-between mb-4">
          <div className="p-2 bg-white/20 rounded-xl">
            <Icon className="h-5 w-5 text-white" />
          </div>
          {badge && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/20 text-white/90">
              {badge}
            </span>
          )}
        </div>
        <p className="text-3xl font-bold mb-1">{value}</p>
        <p className="text-sm font-medium text-white/90">{title}</p>
        {sub && <p className="text-xs text-white/70 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}
