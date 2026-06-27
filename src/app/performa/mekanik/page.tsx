'use client';

import PerformaScaffold from '@/components/performa/PerformaScaffold';
import StatCard from '@/components/performa/StatCard';
import { performaApi, type PerformaMekanikRow } from '@/lib/api';
import { formatCurrency, formatNumber, formatDurasi } from '@/lib/format';

export default function PerformaMekanikPage() {
  return (
    <PerformaScaffold<PerformaMekanikRow>
      title="Performa Mekanik"
      subtitle="Durasi & jumlah layanan yang diselesaikan tiap mekanik"
      fetcher={performaApi.getMekanik}
    >
      {(rows, isLoading) => {
        const totalDurasi = rows.reduce((a, r) => a + r.totalDurasiMenit, 0);
        const totalLayanan = rows.reduce((a, r) => a + r.jumlahLayanan, 0);
        const totalNilai = rows.reduce((a, r) => a + r.totalNilai, 0);

        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Total Durasi Pengerjaan"
                value={formatDurasi(totalDurasi)}
                sub={`${formatNumber(rows.length)} mekanik aktif`}
                gradient="linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)"
              />
              <StatCard
                label="Layanan Selesai"
                value={formatNumber(totalLayanan)}
                gradient="linear-gradient(135deg, #10b981 0%, #059669 100%)"
              />
              <StatCard
                label="Total Nilai Jasa"
                value={formatCurrency(totalNilai)}
                gradient="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
              />
            </div>

            <div className="card">
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="loading-spinner mx-auto mb-4"></div>
                  <p className="text-gray-600">Memuat performa mekanik...</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="table-header w-12">#</th>
                        <th className="table-header">Mekanik</th>
                        <th className="table-header text-right">Layanan Selesai</th>
                        <th className="table-header text-right">Total Durasi</th>
                        <th className="table-header text-right">Nilai Jasa</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="table-cell text-center py-8 text-gray-500">
                            Belum ada layanan selesai pada rentang ini
                          </td>
                        </tr>
                      ) : (
                        rows.map((r, idx) => (
                          <tr key={r.mekanikId} className="hover:bg-gray-50">
                            <td className="table-cell text-gray-500">{idx + 1}</td>
                            <td className="table-cell">
                              <div className="font-medium text-gray-900">{r.nama}</div>
                              <div className="text-xs text-gray-500 font-mono">{r.kodeMekanik}</div>
                            </td>
                            <td className="table-cell text-right">{formatNumber(r.jumlahLayanan)}</td>
                            <td className="table-cell text-right font-semibold text-blue-600">
                              {formatDurasi(r.totalDurasiMenit)}
                            </td>
                            <td className="table-cell text-right text-gray-700">{formatCurrency(r.totalNilai)}</td>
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
