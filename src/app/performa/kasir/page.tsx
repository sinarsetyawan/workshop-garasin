'use client';

import PerformaScaffold from '@/components/performa/PerformaScaffold';
import StatCard from '@/components/performa/StatCard';
import { performaApi, type PerformaKasirRow } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';

export default function PerformaKasirPage() {
  return (
    <PerformaScaffold<PerformaKasirRow>
      title="Performa Kasir"
      subtitle="Transaksi servis & penjualan lunas yang diselesaikan tiap kasir"
      fetcher={performaApi.getKasir}
    >
      {(rows, isLoading) => {
        const totalTransaksi = rows.reduce((a, r) => a + r.totalTransaksi, 0);
        const totalNilai = rows.reduce((a, r) => a + r.totalNilai, 0);

        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Transaksi Selesai (Lunas)"
                value={formatNumber(totalTransaksi)}
                sub={`${formatNumber(rows.length)} kasir`}
                gradient="linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)"
              />
              <StatCard
                label="Total Nilai"
                value={formatCurrency(totalNilai)}
                gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
              />
              <StatCard
                label="Rata-rata / Transaksi"
                value={formatCurrency(totalTransaksi > 0 ? Math.round(totalNilai / totalTransaksi) : 0)}
                gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
              />
            </div>

            <div className="card">
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-600">Memuat performa kasir...</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header w-12">#</th>
                        <th className="table-header">Kasir</th>
                        <th className="table-header text-right">Servis</th>
                        <th className="table-header text-right">Penjualan</th>
                        <th className="table-header text-right">Total Transaksi</th>
                        <th className="table-header text-right">Total Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="table-cell text-center py-8 text-gray-500">
                            Belum ada transaksi lunas pada rentang ini
                          </td>
                        </tr>
                      ) : (
                        rows.map((r, idx) => (
                          <tr key={r.userId} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">{idx + 1}</td>
                            <td className="table-cell font-medium text-gray-900">{r.nama}</td>
                            <td className="table-cell text-right">
                              {formatNumber(r.jumlahServis)}
                              <span className="block text-xs text-gray-400">{formatCurrency(r.nilaiServis)}</span>
                            </td>
                            <td className="table-cell text-right">
                              {formatNumber(r.jumlahPenjualan)}
                              <span className="block text-xs text-gray-400">{formatCurrency(r.nilaiPenjualan)}</span>
                            </td>
                            <td className="table-cell text-right font-semibold text-blue-600">
                              {formatNumber(r.totalTransaksi)}
                            </td>
                            <td className="table-cell text-right font-semibold text-green-600">
                              {formatCurrency(r.totalNilai)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );
      }}
    </PerformaScaffold>
  );
}
