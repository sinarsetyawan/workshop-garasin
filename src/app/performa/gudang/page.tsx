'use client';

import PerformaScaffold from '@/components/performa/PerformaScaffold';
import StatCard from '@/components/performa/StatCard';
import { performaApi, type PerformaGudangRow } from '@/lib/api';
import { formatNumber } from '@/lib/format';

export default function PerformaGudangPage() {
  return (
    <PerformaScaffold<PerformaGudangRow>
      title="Performa Gudang"
      subtitle="Pergerakan stok: barang masuk, keluar, dan penyesuaian (stok opname)"
      fetcher={performaApi.getGudang}
    >
      {(rows, isLoading) => {
        const totalMasuk = rows.reduce((a, r) => a + r.totalMasuk, 0);
        const totalKeluar = rows.reduce((a, r) => a + r.totalKeluar, 0);
        const totalPenyesuaian = rows.reduce((a, r) => a + r.jumlahPenyesuaian, 0);

        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Total Barang Masuk"
                value={formatNumber(totalMasuk)}
                sub={`${formatNumber(rows.length)} staf gudang`}
                gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
              />
              <StatCard
                label="Total Barang Keluar"
                value={formatNumber(totalKeluar)}
                gradient="linear-gradient(135deg, #ef4444 0%, #dc2626 100%)"
              />
              <StatCard
                label="Penyesuaian (Opname)"
                value={formatNumber(totalPenyesuaian)}
                gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
              />
            </div>

            <div className="card">
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-600">Memuat performa gudang...</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header w-12">#</th>
                        <th className="table-header">Staf Gudang</th>
                        <th className="table-header text-right">Barang Masuk</th>
                        <th className="table-header text-right">Barang Keluar</th>
                        <th className="table-header text-right">Penyesuaian</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="table-cell text-center py-8 text-gray-500">
                            Belum ada pergerakan stok pada rentang ini
                          </td>
                        </tr>
                      ) : (
                        rows.map((r, idx) => (
                          <tr key={r.userId} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">{idx + 1}</td>
                            <td className="table-cell font-medium text-gray-900">{r.nama}</td>
                            <td className="table-cell text-right font-semibold text-green-600">
                              {formatNumber(r.totalMasuk)}
                            </td>
                            <td className="table-cell text-right font-semibold text-red-600">
                              {formatNumber(r.totalKeluar)}
                            </td>
                            <td className="table-cell text-right text-gray-700">
                              {formatNumber(r.jumlahPenyesuaian)}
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
