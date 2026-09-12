'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Modal from '@/components/ui/Modal';
import { layananApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import type { Layanan, ImportLayananResult } from '@/types/layanan';

// ─── Konstanta & helper murni ───────────────────────────────────────────────

const MAX_ROWS = 500;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_LOOKUP_PAGES = 50; // 50 x 100 = 5.000 baris; jaga-jaga hasNext nyangkut

type Field = 'nama' | 'durasi' | 'harga' | 'status' | 'namaOverride' | 'hargaOverride' | 'durasiOverride';

const COLUMNS: { key: Field; header: string }[] = [
  { key: 'nama', header: 'Nama Layanan' },
  { key: 'durasi', header: 'Durasi (menit)' },
  { key: 'harga', header: 'Harga Layanan' },
  { key: 'status', header: 'Status' },
  { key: 'namaOverride', header: 'Nama Override' },
  { key: 'hargaOverride', header: 'Harga Override' },
  { key: 'durasiOverride', header: 'Durasi Override' },
];

/** Normalisasi tunggal untuk pencocokan header & nama (peringatan duplikat). */
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

const HEADER_ALIASES: Record<string, Field> = {
  'nama layanan': 'nama', 'nama': 'nama',
  'durasi': 'durasi', 'durasi (menit)': 'durasi', 'durasi menit': 'durasi', 'durasi_menit': 'durasi',
  'harga layanan': 'harga', 'harga': 'harga', 'harga_layanan': 'harga',
  'status': 'status', 'status layanan': 'status',
  'nama override': 'namaOverride', 'override nama': 'namaOverride',
  'harga override': 'hargaOverride', 'override harga': 'hargaOverride',
  'durasi override': 'durasiOverride', 'override durasi': 'durasiOverride',
};

type RawRow = Record<string, unknown>;

/** Petakan satu baris sheet ke field kanonik; header tak dikenal diabaikan. */
function mapHeaders(raw: RawRow): Partial<Record<Field, unknown>> {
  const out: Partial<Record<Field, unknown>> = {};
  for (const key of Object.keys(raw)) {
    const field = HEADER_ALIASES[norm(key)];
    if (field && out[field] === undefined) out[field] = raw[key];
  }
  return out;
}

/**
 * Angka bergaya Indonesia: "Rp150.000" dan "150.000" harus jadi 150000, bukan 150.
 * Mengembalikan NaN bila tidak bisa diurai atau negatif; sel kosong -> 0.
 */
function parseAngka(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : NaN;
  let s = String(v ?? '').replace(/rp/gi, '').replace(/[\s ]/g, '');
  if (!s) return 0;
  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  } else if (hasComma) {
    s = s.replace(/\./g, '').replace(',', '.');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/** Integer non-negatif; sel kosong -> null; tidak bisa diurai/negatif -> NaN. */
function parseInteger(v: unknown): number | null {
  const s = String(v ?? '').trim();
  if (!s) return null;
  const n = parseAngka(v);
  if (!Number.isFinite(n)) return NaN as unknown as number;
  return Math.trunc(n);
}

/** "Aktif"/"1" -> "1", "Non-aktif"/"0" -> "0", kosong -> undefined, selainnya -> null (invalid). */
function parseStatus(v: unknown): '1' | '0' | undefined | null {
  const s = norm(v);
  if (!s) return undefined;
  if (s === '1' || s === 'aktif') return '1';
  if (s === '0' || s === 'non aktif' || s === 'non-aktif' || s === 'nonaktif') return '0';
  return null;
}

/** Baris hasil parsing + daftar error/peringatan validasi. */
interface ParsedRow {
  rowNumber: number;
  namaLayanan: string;
  durasi: number | null;
  harga: number | null;
  status: '1' | '0' | undefined;
  namaOverride: string;
  hargaOverride: number | null;
  durasiOverride: number | null;
  errors: string[];
}

type Step = 'pilih' | 'pratinjau' | 'hasil';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Dipanggil setelah modal ditutup bila ada baris yang berhasil diimpor. */
  onImported: () => void;
}

export default function ImportLayananModal({ open, onClose, onImported }: Props) {
  const [step, setStep] = useState<Step>('pilih');
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [masterError, setMasterError] = useState<string | null>(null);
  const [existingLayananList, setExistingLayananList] = useState<Layanan[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [report, setReport] = useState<ImportLayananResult | null>(null);
  const [didImport, setDidImport] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetAll = () => {
    setStep('pilih');
    setFileName('');
    setRows([]);
    setHeaderError(null);
    setReport(null);
    setDidImport(false);
  };

  const existingNamaSet = useMemo(
    () => new Set(existingLayananList.map(l => norm(l.namaLayananMaster ?? l.namaLayanan))),
    [existingLayananList],
  );

  const loadMaps = useCallback(async () => {
    setIsLoadingMaster(true);
    setMasterError(null);
    try {
      const out: Layanan[] = [];
      let page = 1;
      let hasNext = true;
      while (hasNext && page <= MAX_LOOKUP_PAGES) {
        const res = await layananApi.getAllMaster({ page, perPage: 100 });
        out.push(...(res.data?.data ?? []));
        hasNext = res.data?.hasNext ?? false;
        page += 1;
      }
      setExistingLayananList(out);
    } catch (err: any) {
      setMasterError(err.message || 'Gagal memuat data layanan master');
    } finally {
      setIsLoadingMaster(false);
    }
  }, []);

  // Dipakai untuk mendeteksi nama layanan yang sudah ada di master saat pratinjau
  // impor, supaya baris duplikat ditolak (bukan sekadar diberi peringatan lunak).
  useEffect(() => {
    if (!open) return;
    loadMaps();
  }, [open, loadMaps]);

  // ─── Template ─────────────────────────────────────────────────────────────

  const handleDownloadTemplate = () => {
    try {
      const contoh: Record<string, string | number> = {
        'Nama Layanan': 'Service Ringan',
        'Durasi (menit)': 60,
        'Harga Layanan': 150000,
        Status: 'Aktif',
        'Nama Override': '',
        'Harga Override': '',
        'Durasi Override': '',
      };

      const ws = XLSX.utils.json_to_sheet([contoh], { header: COLUMNS.map(c => c.header) });
      ws['!cols'] = [{ wch: 26 }, { wch: 14 }, { wch: 16 }, { wch: 12 }, { wch: 20 }, { wch: 16 }, { wch: 16 }];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Layanan');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'template-import-layanan.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal membuat template');
    }
  };

  // ─── Parsing & validasi ───────────────────────────────────────────────────

  const validateRows = useCallback((rawRows: RawRow[]): ParsedRow[] => {
    const namaFirstSeen = new Map<string, number>();
    const parsed: ParsedRow[] = [];

    rawRows.forEach((raw, idx) => {
      const m = mapHeaders(raw);
      const rowNumber = idx + 2; // header = baris 1

      const isBlank = COLUMNS.every(c => String(m[c.key] ?? '').trim() === '');
      if (isBlank) return;

      const errors: string[] = [];
      const namaLayanan = String(m.nama ?? '').trim();

      if (!namaLayanan) errors.push('Nama layanan wajib diisi');

      const durasiRaw = String(m.durasi ?? '').trim();
      const durasi = parseInteger(m.durasi);
      if (!durasiRaw) {
        errors.push('Durasi wajib diisi');
      } else if (durasi === null || !Number.isFinite(durasi)) {
        errors.push('Durasi tidak valid');
      }

      const hargaRaw = String(m.harga ?? '').trim();
      const harga = parseAngka(m.harga);
      if (!hargaRaw) {
        errors.push('Harga layanan wajib diisi');
      } else if (!Number.isFinite(harga)) {
        errors.push('Harga layanan tidak valid');
      }

      const statusParsed = parseStatus(m.status);
      if (statusParsed === null) errors.push('Status harus "Aktif" atau "Non-aktif"');
      const status = statusParsed === null ? undefined : statusParsed;

      const namaOverride = String(m.namaOverride ?? '').trim();

      const hargaOverrideRaw = String(m.hargaOverride ?? '').trim();
      const hargaOverride = hargaOverrideRaw ? parseAngka(m.hargaOverride) : null;
      if (hargaOverrideRaw && !Number.isFinite(hargaOverride as number)) {
        errors.push('Harga override tidak valid');
      }

      const durasiOverrideRaw = String(m.durasiOverride ?? '').trim();
      const durasiOverride = durasiOverrideRaw ? parseInteger(m.durasiOverride) : null;
      if (durasiOverrideRaw && (durasiOverride === null || !Number.isFinite(durasiOverride))) {
        errors.push('Durasi override tidak valid');
      }

      // Backend tidak menolak nama layanan duplikat saat create biasa, jadi
      // duplikat harus ditolak di sini (preview), sebelum sampai ke importBulk.
      if (namaLayanan) {
        const key = norm(namaLayanan);
        if (existingNamaSet.has(key)) {
          errors.push(`Layanan "${namaLayanan}" sudah terdaftar di master`);
        } else {
          const first = namaFirstSeen.get(key);
          if (first !== undefined) {
            errors.push(`Nama layanan "${namaLayanan}" duplikat di baris ${first}`);
          } else {
            namaFirstSeen.set(key, rowNumber);
          }
        }
      }

      parsed.push({
        rowNumber,
        namaLayanan,
        durasi: Number.isFinite(durasi as number) ? durasi : null,
        harga: Number.isFinite(harga) ? harga : null,
        status,
        namaOverride,
        hargaOverride: Number.isFinite(hargaOverride as number) ? hargaOverride : null,
        durasiOverride: Number.isFinite(durasiOverride as number) ? durasiOverride : null,
        errors,
      });
    });

    return parsed;
  }, [existingNamaSet]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // supaya file yang sama bisa dipilih ulang setelah diperbaiki
    if (!file) return;

    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      showError('File harus berformat .xlsx atau .xls');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      showError('Ukuran file terlalu besar (maks 5 MB)');
      return;
    }

    setHeaderError(null);
    try {
      setIsParsing(true);
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      if (!ws) {
        setHeaderError('File tidak memiliki sheet yang bisa dibaca');
        return;
      }

      const raw = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: '' });
      if (raw.length === 0) {
        setHeaderError('File tidak berisi data');
        return;
      }

      const found = new Set(Object.keys(raw[0]).map(k => HEADER_ALIASES[norm(k)]).filter(Boolean));
      const missing = (['nama', 'durasi', 'harga'] as Field[])
        .filter(f => !found.has(f))
        .map(f => COLUMNS.find(c => c.key === f)!.header);
      if (missing.length > 0) {
        setHeaderError(`Kolom wajib tidak ditemukan: ${missing.join(', ')}. Unduh template untuk format yang benar.`);
        return;
      }

      if (raw.length > MAX_ROWS) {
        setHeaderError(`File berisi ${raw.length} baris. Maksimal ${MAX_ROWS} baris per impor — silakan bagi file menjadi beberapa bagian.`);
        return;
      }

      const parsed = validateRows(raw);
      if (parsed.length === 0) {
        setHeaderError('File tidak berisi data');
        return;
      }

      setRows(parsed);
      setFileName(file.name);
      setStep('pratinjau');
    } catch {
      showError('Gagal membaca file');
    } finally {
      setIsParsing(false);
    }
  };

  // ─── Submit ───────────────────────────────────────────────────────────────

  const validRows = useMemo(() => rows.filter(r => r.errors.length === 0), [rows]);
  const invalidCount = rows.length - validRows.length;

  const handleSubmit = async () => {
    if (validRows.length === 0) return;
    setIsSubmitting(true);
    try {
      const res = await layananApi.importBulk({
        items: validRows.map(r => ({
          rowNumber: r.rowNumber,
          namaLayanan: r.namaLayanan,
          durasi: r.durasi!,
          hargaLayanan: r.harga!,
          statusLayanan: r.status,
          namaOverride: r.namaOverride || undefined,
          hargaLayananOverride: r.hargaOverride ?? undefined,
          durasiOverride: r.durasiOverride ?? undefined,
        })),
      });

      const data = res.data;
      if (!data) {
        showError(res.message || 'Gagal mengimpor layanan');
        return;
      }
      setReport(data);
      setStep('hasil');
      if (data.successCount > 0) {
        setDidImport(true);
        showSuccess(`${data.successCount} layanan berhasil diimpor`);
      }
      if (data.failedCount > 0) {
        showError(`${data.failedCount} baris gagal diimpor`);
      }
    } catch (err: any) {
      showError(err.message || 'Gagal mengimpor layanan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadReport = () => {
    if (!report) return;
    try {
      const rowsOut = report.results.map(r => ({
        Baris: r.rowNumber,
        Status: r.success ? 'Berhasil' : 'Gagal',
        'Kode Layanan': r.kodeLayanan ?? '',
        'Nama Layanan': r.namaLayanan ?? '',
        Pesan: r.message,
      }));
      const ws = XLSX.utils.json_to_sheet(rowsOut);
      ws['!cols'] = [{ wch: 8 }, { wch: 10 }, { wch: 22 }, { wch: 30 }, { wch: 60 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Laporan Impor');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'laporan-import-layanan.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal mengunduh laporan');
    }
  };

  const handleClose = () => {
    onClose();
    if (didImport) onImported();
    resetAll();
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  // Baris bermasalah ditaruh di atas supaya tidak perlu scroll untuk melihatnya.
  const previewRows = useMemo(
    () => [...rows].sort((a, b) => (b.errors.length > 0 ? 1 : 0) - (a.errors.length > 0 ? 1 : 0)),
    [rows],
  );
  const reportRows = useMemo(
    () => (report ? [...report.results].sort((a, b) => (a.success ? 1 : 0) - (b.success ? 1 : 0)) : []),
    [report],
  );

  const footer = (
    <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-4">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
        <p className="text-xs text-gray-500 order-2 sm:order-1">
          {step === 'pratinjau' && invalidCount > 0 && `${invalidCount} baris bermasalah akan dilewati.`}
        </p>
        <div className="flex gap-3 order-1 sm:order-2 w-full sm:w-auto">
          {step === 'hasil' ? (
            <>
              <button type="button" onClick={handleDownloadReport} className="btn-secondary w-full sm:w-auto">
                Unduh Laporan
              </button>
              <button type="button" onClick={handleClose} className="btn-primary w-full sm:w-auto">
                Selesai
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="btn-secondary w-full sm:w-auto"
                disabled={isSubmitting}
              >
                Batal
              </button>
              {step === 'pratinjau' && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="btn-primary w-full sm:w-auto"
                  disabled={validRows.length === 0 || isSubmitting}
                >
                  {isSubmitting ? 'Mengimpor...' : `Import ${validRows.length} baris`}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Layanan dari Excel"
      contentClassName="max-w-5xl max-h-[90vh]"
      scrollableBody
      footer={footer}
    >
      <div className="px-1 space-y-4">

        {/* ── Langkah 1: pilih file ── */}
        {step === 'pilih' && (
          <>
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 space-y-1">
              <p className="font-semibold">Aturan file impor:</p>
              <ul className="list-disc list-inside space-y-0.5">
                <li>Kolom wajib: <span className="font-medium">Nama Layanan, Durasi (menit), Harga Layanan</span>.</li>
                <li>Status dan kolom Override bersifat opsional — kosong = pakai default/master.</li>
                <li><span className="font-medium">Kode layanan dibuat otomatis</span>, tidak perlu diisi.</li>
                <li>Maksimal {MAX_ROWS} baris per sekali impor.</li>
              </ul>
            </div>

            {isLoadingMaster && (
              <div className="text-center py-6">
                <div className="loading-spinner mx-auto mb-3"></div>
                <p className="text-sm text-gray-600">Memuat data layanan master...</p>
              </div>
            )}

            {masterError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-center justify-between gap-3">
                <span>{masterError}</span>
                <button type="button" onClick={loadMaps} className="btn-secondary shrink-0">
                  Coba lagi
                </button>
              </div>
            )}

            {headerError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {headerError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="btn-secondary w-full sm:w-auto"
              >
                Unduh Template
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-primary w-full sm:w-auto"
                disabled={isLoadingMaster || masterError !== null || isParsing}
              >
                {isParsing ? 'Membaca file...' : 'Pilih File Excel'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFile}
              />
            </div>
          </>
        )}

        {/* ── Langkah 2: pratinjau ── */}
        {step === 'pratinjau' && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium text-gray-900 truncate max-w-[240px]">{fileName}</span>
              <span className="text-gray-500">·</span>
              <span className="text-gray-600">{rows.length} baris terbaca</span>
              <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                {validRows.length} siap diimpor
              </span>
              {invalidCount > 0 && (
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                  {invalidCount} bermasalah
                </span>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ml-auto text-sm text-blue-600 hover:underline"
              >
                Ganti file
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFile}
              />
            </div>

            <div className="max-h-[45vh] overflow-auto border border-gray-200 rounded-lg">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="table-header">Baris</th>
                    <th className="table-header">Status</th>
                    <th className="table-header">Nama Layanan</th>
                    <th className="table-header">Durasi</th>
                    <th className="table-header">Harga</th>
                    <th className="table-header">Master</th>
                    <th className="table-header">Override</th>
                    <th className="table-header">Catatan</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {previewRows.map(r => {
                    const invalid = r.errors.length > 0;
                    const hasOverride = r.namaOverride || r.hargaOverride != null || r.durasiOverride != null;
                    return (
                      <tr
                        key={r.rowNumber}
                        className={invalid ? 'bg-red-50' : 'hover:bg-gray-50'}
                      >
                        <td className="table-cell font-mono text-xs">{r.rowNumber}</td>
                        <td className="table-cell">
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${invalid ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                              }`}
                          >
                            {invalid ? 'Bermasalah' : 'Siap'}
                          </span>
                        </td>
                        <td className="table-cell max-w-[200px] truncate">{r.namaLayanan || '-'}</td>
                        <td className="table-cell whitespace-nowrap">{r.durasi != null ? `${r.durasi} menit` : '-'}</td>
                        <td className="table-cell whitespace-nowrap">
                          {r.harga != null ? formatCurrency(r.harga) : '-'}
                        </td>
                        <td className="table-cell">
                          {r.status === '0' ? 'Non-aktif' : 'Aktif'}
                        </td>
                        <td className="table-cell text-xs">
                          {hasOverride ? (
                            <span className="text-amber-700">
                              {[
                                r.namaOverride && `Nama: ${r.namaOverride}`,
                                r.hargaOverride != null && `Harga: ${formatCurrency(r.hargaOverride)}`,
                                r.durasiOverride != null && `Durasi: ${r.durasiOverride}m`,
                              ].filter(Boolean).join(', ')}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="table-cell text-xs max-w-[240px]">
                          {invalid ? (
                            <span className="text-red-700">{r.errors.join('; ')}</span>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── Langkah 3: hasil ── */}
        {step === 'hasil' && report && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-gray-200 p-3">
                <p className="text-xs text-gray-500">Total Baris</p>
                <p className="text-xl font-bold text-gray-900">{report.totalRows}</p>
              </div>
              <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                <p className="text-xs text-green-700">Berhasil</p>
                <p className="text-xl font-bold text-green-700">{report.successCount}</p>
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <p className="text-xs text-red-700">Gagal</p>
                <p className="text-xl font-bold text-red-700">{report.failedCount}</p>
              </div>
            </div>

            <div className="max-h-[45vh] overflow-auto border border-gray-200 rounded-lg">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="table-header">Baris</th>
                    <th className="table-header">Status</th>
                    <th className="table-header">Kode Layanan</th>
                    <th className="table-header">Nama Layanan</th>
                    <th className="table-header">Pesan</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reportRows.map(r => (
                    <tr key={r.rowNumber} className={r.success ? 'hover:bg-gray-50' : 'bg-red-50'}>
                      <td className="table-cell font-mono text-xs">{r.rowNumber}</td>
                      <td className="table-cell">
                        <span
                          className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${r.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}
                        >
                          {r.success ? 'Berhasil' : 'Gagal'}
                        </span>
                      </td>
                      <td className="table-cell font-mono text-xs">{r.kodeLayanan || '-'}</td>
                      <td className="table-cell max-w-[220px] truncate">{r.namaLayanan || '-'}</td>
                      <td className="table-cell text-xs max-w-[320px]">{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
