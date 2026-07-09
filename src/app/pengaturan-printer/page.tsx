'use client';

import { useEffect } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import { useThermalPrinter } from '@/lib/useThermalPrinter';
import PrinterSettingsPanel from '@/components/printer/PrinterSettingsPanel';
import { PrinterIcon } from '@/components/Icons';

// Halaman pengaturan printer GLOBAL — satu-satunya tempat menyetel printer default
// (Bluetooth / USB / PDF). Konfigurasi dipakai bersama oleh semua halaman cetak
// (transaksi, penjualan, pembelian, refund, retur, antrian, tagihan, label barang).
export default function PengaturanPrinterPage() {
  const printer = useThermalPrinter();

  useEffect(() => {
    printer.loadAuthorizedUsbDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6 max-w-xl">
          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-800 text-white flex items-center justify-center">
              <PrinterIcon className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Pengaturan Printer</h1>
              <p className="text-gray-600 text-sm">
                Setelan printer ini berlaku global untuk semua cetakan (struk, tiket antrian, label).
              </p>
            </div>
          </div>

          {/* Panel setting */}
          <div className="card">
            <PrinterSettingsPanel printer={printer} />
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
}
