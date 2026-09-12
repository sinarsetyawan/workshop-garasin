'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Modal from '@/components/ui/Modal';
import { kategoriBarangApi, supplierApi, barangApi } from '@/lib/api';
import { showSuccess, showError } from '@/lib/toast';
import { formatCurrency } from '@/lib/format';
import type { Satuan, Kategori, SupplierRef, Barang, ImportBarangResult } from '@/types/barang';

// ─── Konstanta & helper murni ───────────────────────────────────────────────

const MAX_ROWS = 500;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_LOOKUP_PAGES = 50; // 50 x 100 = 5.000 baris; jaga-jaga hasNext nyangkut

type Field =
  | 'nama' | 'kategori' | 'satuan' | 'hargaBeli' | 'hargaJual'
  | 'supplier' | 'barcode' | 'deskripsi' | 'intervalKm' | 'intervalBulan'
  | 'stok' | 'stokMinimum' | 'lokasiRak';

const COLUMNS: { key: Field; header: string }[] = [
  { key: 'nama', header: 'Nama Barang' },
  { key: 'kategori', header: 'Kategori' },
  { key: 'satuan', header: 'Satuan' },
  { key: 'hargaBeli', header: 'Harga Beli' },
  { key: 'hargaJual', header: 'Harga Jual' },
  { key: 'supplier', header: 'Supplier' },
  { key: 'barcode', header: 'Barcode' },
  { key: 'deskripsi', header: 'Deskripsi' },
  { key: 'intervalKm', header: 'Interval KM' },
  { key: 'intervalBulan', header: 'Interval Bulan' },
];

/** Kolom tambahan khusus impor per-cabang (mis. halaman /barang). */
const STOK_COLUMNS: { key: Field; header: string }[] = [
  { key: 'stok', header: 'Stok' },
  { key: 'stokMinimum', header: 'Stok Minimum' },
  { key: 'lokasiRak', header: 'Lokasi Rak' },
];

/** Normalisasi tunggal untuk header maupun pencocokan nama/kode. */
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

const HEADER_ALIASES: Record<string, Field> = {
  'nama barang': 'nama', 'nama': 'nama', 'nama item': 'nama',
  'kategori': 'kategori', 'nama kategori': 'kategori',
  'satuan': 'satuan', 'nama satuan': 'satuan', 'unit': 'satuan',
  'harga beli': 'hargaBeli', 'hargabeli': 'hargaBeli', 'harga_beli': 'hargaBeli',
  'harga jual': 'hargaJual', 'hargajual': 'hargaJual', 'harga_jual': 'hargaJual',
  'supplier': 'supplier', 'nama supplier': 'supplier', 'kode supplier': 'supplier', 'pemasok': 'supplier',
  'barcode': 'barcode', 'barcodes': 'barcode', 'kode barcode': 'barcode',
  'deskripsi': 'deskripsi', 'keterangan': 'deskripsi',
  'interval km': 'intervalKm', 'intervalkm': 'intervalKm', 'interval_km': 'intervalKm',
  'interval bulan': 'intervalBulan', 'intervalbulan': 'intervalBulan', 'interval_bulan': 'intervalBulan',
  'stok': 'stok',
  'stok minimum': 'stokMinimum', 'stokminimum': 'stokMinimum', 'stok_minimum': 'stokMinimum', 'minimum stok': 'stokMinimum',
  'lokasi rak': 'lokasiRak', 'lokasirak': 'lokasiRak', 'rak': 'lokasiRak',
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
 * Angka bergaya Indonesia: "Rp50.000" dan "50.000" harus jadi 50000, bukan 50.
 * Mengembalikan NaN bila tidak bisa diurai atau negatif.
 */
function parseAngka(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : NaN;
  let s = String(v ?? '').replace(/rp/gi, '').replace(/[\s ]/g, '');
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

/** Integer non-negatif; sel kosong → null. */
function parseInteger(v: unknown): number | null {
  const s = String(v ?? '').trim();
  if (!s) return null;
  const n = parseAngka(v);
  if (!Number.isFinite(n)) return NaN as unknown as number;
  return Math.trunc(n);
}

function splitBarcodes(v: unknown): string[] {
  const parts = String(v ?? '').split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
  return Array.from(new Set(parts));
}

/** Baris hasil parsing + resolusi ID + daftar error validasi. */
interface ParsedRow {
  rowNumber: number;
  namaBarang: string;
  kategoriRaw: string; kategoriId: number | null;
  satuanRaw: string; satuanId: number | null;
  supplierRaw: string; supplierId: number | null; supplierLabel: string;
  hargaBeli: number;
  hargaJual: number;
  barcodes: string[];
  deskripsi: string;
  intervalKm: number | null;
  intervalBulan: number | null;
  stok: number;
  stokMinimum: number;
  lokasiRak: string;
  errors: string[];
}

type Step = 'pilih' | 'pratinjau' | 'hasil';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Satuan dari halaman induk — /master-data/satuan tidak paginated, jadi sudah lengkap. */
  satuanList: Satuan[];
  /** Dipanggil setelah modal ditutup bila ada baris yang berhasil diimpor. */
  onImported: () => void;
  /** Tampilkan & proses kolom Stok/Stok Minimum/Lokasi Rak (khusus impor per-cabang, mis. /barang). */
  includeStokFields?: boolean;
}

export default function ImportBarangModal({
  open, onClose, satuanList, onImported, includeStokFields = false,
}: Props) {
  const [step, setStep] = useState<Step>('pilih');
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [masterError, setMasterError] = useState<string | null>(null);
  const [kategoriList, setKategoriList] = useState<Kategori[]>([]);
  const [supplierList, setSupplierList] = useState<SupplierRef[]>([]);
  const [existingBarangList, setExistingBarangList] = useState<Barang[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [report, setReport] = useState<ImportBarangResult | null>(null);
  const [didImport, setDidImport] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Peta lookup ──────────────────────────────────────────────────────────
  // Halaman induk memuat kategori/supplier dengan perPage 100 yang di-clamp backend,
  // jadi daftarnya bisa terpotong diam-diam. Modal memuat sendiri seluruh halaman.

  const kategoriMap = useMemo(
    () => new Map(kategoriList.map(k => [norm(k.nama), k.id])),
    [kategoriList],
  );

  const satuanMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of satuanList) {
      if (s.namaSatuan) m.set(norm(s.namaSatuan), s.id);
      if (s.kodeSatuan && !m.has(norm(s.kodeSatuan))) m.set(norm(s.kodeSatuan), s.id);
    }
    return m;
  }, [satuanList]);

  const existingNamaSet = useMemo(
    () => new Set(existingBarangList.map(b => norm(b.namaBarangMaster ?? b.namaBarang))),
    [existingBarangList],
  );

  // Barcode = identitas per tenant; dipakai apa adanya (bukan norm()) karena presisi, bukan teks.
  const existingBarcodeMap = useMemo(() => {
    const m = new Map<string, Barang>();
    for (const b of existingBarangList) {
      for (const code of b.barcodes ?? []) {
        if (code) m.set(code, b);
      }
    }
    return m;
  }, [existingBarangList]);

  // Kode dimasukkan lebih dulu supaya menang bila ada nama yang persis sama dengan kode.
  const supplierMap = useMemo(() => {
    const m = new Map<string, SupplierRef>();
    for (const s of supplierList) {
      if (s.kodeSupplier) m.set(norm(s.kodeSupplier), s);
    }
    for (const s of supplierList) {
      if (s.namaSupplier && !m.has(norm(s.namaSupplier))) m.set(norm(s.namaSupplier), s);
    }
    return m;
  }, [supplierList]);

  /**
   * Kode supplier "01001" pada sel bertipe number terbaca "1001" — nol di depannya
   * hilang. Karena itu nilai dicoba apa adanya lalu versi padStart(5, '0').
   */
  const resolveSupplier = useCallback((raw: string): SupplierRef | undefined => {
    const key = norm(raw);
    const direct = supplierMap.get(key);
    if (direct) return direct;
    if (/^\d{1,4}$/.test(key)) return supplierMap.get(key.padStart(5, '0'));
    return undefined;
  }, [supplierMap]);

  const loadMaps = useCallback(async () => {
    setIsLoadingMaster(true);
    setMasterError(null);
    try {
      const fetchAllPages = async <T,>(
        fetchPage: (page: number) => Promise<{ data?: { data?: T[]; hasNext?: boolean } }>,
      ): Promise<T[]> => {
        const out: T[] = [];
        let page = 1;
        let hasNext = true;
        while (hasNext && page <= MAX_LOOKUP_PAGES) {
          const res = await fetchPage(page);
          out.push(...(res.data?.data ?? []));
          hasNext = res.data?.hasNext ?? false;
          page += 1;
        }
        return out;
      };

      const [kategori, supplier, existingBarang] = await Promise.all([
        fetchAllPages<Kategori>(p => kategoriBarangApi.getAll({ page: p, perPage: 100 })),
        fetchAllPages<SupplierRef>(p => supplierApi.getAll({ page: p, perPage: 100 })),
        fetchAllPages<Barang>(p => barangApi.getAllMaster({ page: p, perPage: 100 })),
      ]);
      setKategoriList(kategori);
      setSupplierList(supplier);
      setExistingBarangList(existingBarang);
    } catch (err: any) {
      setMasterError(err.message || 'Gagal memuat data kategori & supplier');
    } finally {
      setIsLoadingMaster(false);
    }
  }, []);

  // Reset saat modal dibuka (bukan saat ditutup) supaya tidak berkedip kosong.
  useEffect(() => {
    if (!open) return;
    setStep('pilih');
    setFileName('');
    setRows([]);
    setHeaderError(null);
    setReport(null);
    setDidImport(false);
    loadMaps();
  }, [open, loadMaps]);

  // ─── Template ─────────────────────────────────────────────────────────────

  const handleDownloadTemplate = () => {
    try {
      const contohKategori = kategoriList[0]?.nama ?? 'Oli';
      const contohSatuan = satuanList[0]?.namaSatuan ?? 'Pcs';
      const contohSupplier = supplierList[0]?.kodeSupplier ?? '';

      const contoh: Record<string, string | number> = {
        'Nama Barang': 'Oli Mesin 10W-40',
        Kategori: contohKategori,
        Satuan: contohSatuan,
        'Harga Beli': 50000,
        'Harga Jual': 75000,
        Supplier: contohSupplier,
        ...(includeStokFields ? { Stok: 10, 'Stok Minimum': 5, 'Lokasi Rak': 'A1-B2' } : {}),
        Barcode: '8991234567890,8991234567891',
        Deskripsi: 'Oli mesin sintetik 1 liter',
        'Interval KM': 5000,
        'Interval Bulan': 6,
      };

      const activeColumns = includeStokFields
        ? [...COLUMNS.slice(0, 6), ...STOK_COLUMNS, ...COLUMNS.slice(6)]
        : COLUMNS;
      const wsBarang = XLSX.utils.json_to_sheet([contoh], {
        header: activeColumns.map(c => c.header),
      });
      wsBarang['!cols'] = includeStokFields
        ? [
          { wch: 30 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
          { wch: 10 }, { wch: 14 }, { wch: 14 },
          { wch: 30 }, { wch: 30 }, { wch: 12 }, { wch: 14 },
        ]
        : [
          { wch: 30 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 14 },
          { wch: 16 }, { wch: 30 }, { wch: 30 }, { wch: 12 }, { wch: 14 },
        ];

      // Sheet referensi: nilai valid untuk di-copy-paste.
      const maxLen = Math.max(kategoriList.length, satuanList.length, supplierList.length, 1);
      const aoa: (string | number)[][] = [['Kategori', 'Satuan', 'Kode Supplier', 'Nama Supplier']];
      for (let i = 0; i < maxLen; i++) {
        aoa.push([
          kategoriList[i]?.nama ?? '',
          satuanList[i]?.namaSatuan ?? '',
          supplierList[i]?.kodeSupplier ?? '',
          supplierList[i]?.namaSupplier ?? '',
        ]);
      }
      const wsRef = XLSX.utils.aoa_to_sheet(aoa);
      wsRef['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 32 }];
      // Paksa kolom kode supplier sebagai teks agar nol di depan tidak hilang.
      for (let i = 0; i < maxLen; i++) {
        const addr = XLSX.utils.encode_cell({ r: i + 1, c: 2 });
        if (wsRef[addr]) wsRef[addr].t = 's';
      }

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsBarang, 'Barang');
      XLSX.utils.book_append_sheet(wb, wsRef, 'Referensi');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'template-import-barang.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal membuat template');
    }
  };

  // ─── Parsing & validasi ───────────────────────────────────────────────────

  const validateRows = useCallback((rawRows: RawRow[]): ParsedRow[] => {
    const barcodeFirstSeen = new Map<string, number>();
    const namaFirstSeen = new Map<string, number>();
    const parsed: ParsedRow[] = [];

    rawRows.forEach((raw, idx) => {
      const m = mapHeaders(raw);
      const rowNumber = idx + 2; // header = baris 1

      const isBlank = COLUMNS.every(c => String(m[c.key] ?? '').trim() === '');
      if (isBlank) return;

      const errors: string[] = [];
      const namaBarang = String(m.nama ?? '').trim();
      const kategoriRaw = String(m.kategori ?? '').trim();
      const satuanRaw = String(m.satuan ?? '').trim();
      const supplierRaw = String(m.supplier ?? '').trim();

      if (!namaBarang) {
        errors.push('Nama barang wajib diisi');
      } else {
        const namaKey = norm(namaBarang);
        if (existingNamaSet.has(namaKey)) {
          errors.push(`Barang "${namaBarang}" sudah terdaftar di master`);
        } else {
          const first = namaFirstSeen.get(namaKey);
          if (first !== undefined) {
            errors.push(`Nama barang "${namaBarang}" duplikat di baris ${first}`);
          } else {
            namaFirstSeen.set(namaKey, rowNumber);
          }
        }
      }

      let kategoriId: number | null = null;
      if (!kategoriRaw) {
        errors.push('Kategori wajib diisi');
      } else {
        kategoriId = kategoriMap.get(norm(kategoriRaw)) ?? null;
        if (kategoriId === null) errors.push(`Kategori "${kategoriRaw}" tidak ditemukan`);
      }

      let satuanId: number | null = null;
      if (!satuanRaw) {
        errors.push('Satuan wajib diisi');
      } else {
        satuanId = satuanMap.get(norm(satuanRaw)) ?? null;
        if (satuanId === null) errors.push(`Satuan "${satuanRaw}" tidak ditemukan`);
      }

      let supplierId: number | null = null;
      let supplierLabel = '';
      if (supplierRaw) {
        const found = resolveSupplier(supplierRaw);
        if (found) {
          supplierId = found.id;
          supplierLabel = found.namaSupplier;
        } else {
          errors.push(`Supplier "${supplierRaw}" tidak ditemukan (isi kode seperti 01001 atau nama persis)`);
        }
      }

      const hargaBeli = parseAngka(m.hargaBeli);
      if (!Number.isFinite(hargaBeli)) errors.push('Harga beli tidak valid');
      const hargaJual = parseAngka(m.hargaJual);
      if (!Number.isFinite(hargaJual)) errors.push('Harga jual tidak valid');

      const intervalKm = parseInteger(m.intervalKm);
      if (intervalKm !== null && !Number.isFinite(intervalKm)) errors.push('Interval KM tidak valid');
      const intervalBulan = parseInteger(m.intervalBulan);
      if (intervalBulan !== null && !Number.isFinite(intervalBulan)) errors.push('Interval Bulan tidak valid');

      let stok = 0;
      let stokMinimum = 0;
      let lokasiRak = '';
      if (includeStokFields) {
        const stokParsed = parseInteger(m.stok);
        if (stokParsed !== null && !Number.isFinite(stokParsed)) errors.push('Stok tidak valid');
        stok = Number.isFinite(stokParsed as number) ? (stokParsed as number) : 0;

        const stokMinimumParsed = parseInteger(m.stokMinimum);
        if (stokMinimumParsed !== null && !Number.isFinite(stokMinimumParsed)) errors.push('Stok minimum tidak valid');
        stokMinimum = Number.isFinite(stokMinimumParsed as number) ? (stokMinimumParsed as number) : 0;

        lokasiRak = String(m.lokasiRak ?? '').trim();
      }

      // Barcode yang sudah dipakai barang master lain harus ditolak di sini (bukan
      // dibiarkan lolos): backend memperlakukan barcode existing sebagai "pakai ulang
      // master", yang cocok untuk form tambah satu-per-satu tapi tidak untuk impor massal.
      // Barcode duplikat dalam file yang sama juga ditangkap: dua baris dengan barcode
      // sama akan sama-sama dilaporkan sukses padahal hanya satu master jadi.
      const barcodes = splitBarcodes(m.barcode);
      for (const code of barcodes) {
        const owner = existingBarcodeMap.get(code);
        if (owner) {
          const label = owner.namaBarangMaster ?? owner.namaBarang;
          errors.push(`Barcode "${code}" sudah terdaftar pada barang "${label}" (${owner.kodeBarang})`);
          continue;
        }
        const first = barcodeFirstSeen.get(code);
        if (first !== undefined) {
          errors.push(`Barcode "${code}" duplikat di baris ${first}`);
        } else {
          barcodeFirstSeen.set(code, rowNumber);
        }
      }

      parsed.push({
        rowNumber,
        namaBarang,
        kategoriRaw, kategoriId,
        satuanRaw, satuanId,
        supplierRaw, supplierId, supplierLabel,
        hargaBeli: Number.isFinite(hargaBeli) ? hargaBeli : 0,
        hargaJual: Number.isFinite(hargaJual) ? hargaJual : 0,
        barcodes,
        deskripsi: String(m.deskripsi ?? '').trim(),
        intervalKm: Number.isFinite(intervalKm as number) ? intervalKm : null,
        intervalBulan: Number.isFinite(intervalBulan as number) ? intervalBulan : null,
        stok,
        stokMinimum,
        lokasiRak,
        errors,
      });
    });

    return parsed;
  }, [kategoriMap, satuanMap, resolveSupplier, existingNamaSet, existingBarcodeMap, includeStokFields]);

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
      const missing = (['nama', 'kategori', 'satuan'] as Field[])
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
      const res = await barangApi.importBulk({
        items: validRows.map(r => ({
          rowNumber: r.rowNumber,
          namaBarang: r.namaBarang,
          kategoriId: r.kategoriId!,
          satuanId: r.satuanId!,
          hargaBeli: r.hargaBeli,
          hargaJual: r.hargaJual,
          supplierId: r.supplierId ?? undefined,
          deskripsi: r.deskripsi || undefined,
          intervalKm: r.intervalKm ?? undefined,
          intervalBulan: r.intervalBulan ?? undefined,
          isReminder: r.intervalKm != null || r.intervalBulan != null,
          barcodes: r.barcodes.length > 0 ? r.barcodes : undefined,
          stok: includeStokFields ? r.stok : undefined,
          stokMinimum: includeStokFields ? r.stokMinimum : undefined,
          lokasiRak: includeStokFields ? (r.lokasiRak || undefined) : undefined,
        })),
      });

      const data = res.data;
      if (!data) {
        showError(res.message || 'Gagal mengimpor barang');
        return;
      }
      setReport(data);
      setStep('hasil');
      if (data.successCount > 0) {
        setDidImport(true);
        showSuccess(`${data.successCount} barang berhasil diimpor`);
      }
      if (data.failedCount > 0) {
        showError(`${data.failedCount} baris gagal diimpor`);
      }
    } catch (err: any) {
      showError(err.message || 'Gagal mengimpor barang');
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
        'Kode Barang': r.kodeBarang ?? '',
        'Nama Barang': r.namaBarang ?? '',
        Pesan: r.message,
      }));
      const ws = XLSX.utils.json_to_sheet(rowsOut);
      ws['!cols'] = [{ wch: 8 }, { wch: 10 }, { wch: 24 }, { wch: 30 }, { wch: 60 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Laporan Impor');
      const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'laporan-import-barang.xlsx');
    } catch (err: any) {
      showError(err.message || 'Gagal mengunduh laporan');
    }
  };

  const handleClose = () => {
    onClose();
    if (didImport) onImported();
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  const satuanKosong = satuanList.length === 0;
  const belumSiap = isLoadingMaster || satuanKosong || masterError !== null;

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
      title="Import Barang dari Excel"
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
                <li>Kolom wajib: <span className="font-medium">Nama Barang, Kategori, Satuan</span>.</li>
                <li>Nama kategori &amp; satuan harus persis sama dengan data master.</li>
                <li>Kolom Supplier boleh diisi <span className="font-medium">kode</span> (mis. 01001) atau nama persis.</li>
                <li>Barcode lebih dari satu dipisah koma.</li>
                {includeStokFields ? (
                  <li>Kolom <span className="font-medium">Stok, Stok Minimum, Lokasi Rak</span> opsional — kosong berarti 0 / tanpa lokasi.</li>
                ) : (
                  <li>Stok selalu 0 — atur lewat menu Stok per Cabang. Kode barang dibuat otomatis.</li>
                )}
                <li>Maksimal {MAX_ROWS} baris per sekali impor.</li>
              </ul>
            </div>

            {isLoadingMaster && (
              <div className="text-center py-6">
                <div className="loading-spinner mx-auto mb-3"></div>
                <p className="text-sm text-gray-600">Memuat data kategori &amp; supplier...</p>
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

            {satuanKosong && !isLoadingMaster && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Data satuan belum termuat. Muat ulang halaman lalu coba lagi.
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
                disabled={belumSiap}
              >
                Unduh Template
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-primary w-full sm:w-auto"
                disabled={belumSiap || isParsing}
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
                    <th className="table-header">Nama Barang</th>
                    <th className="table-header">Kategori</th>
                    <th className="table-header">Satuan</th>
                    <th className="table-header">Harga Beli</th>
                    <th className="table-header">Harga Jual</th>
                    <th className="table-header">Supplier</th>
                    {includeStokFields && (
                      <>
                        <th className="table-header">Stok</th>
                        <th className="table-header">Stok Minimum</th>
                        <th className="table-header">Lokasi Rak</th>
                      </>
                    )}
                    <th className="table-header">Barcode</th>
                    <th className="table-header">Catatan</th>
                    <th className="table-header">Kesalahan</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {previewRows.map(r => {
                    const invalid = r.errors.length > 0;
                    return (
                      <tr key={r.rowNumber} className={invalid ? 'bg-red-50' : 'hover:bg-gray-50'}>
                        <td className="table-cell font-mono text-xs align-top">{r.rowNumber}</td>
                        <td className="table-cell align-top">
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] font-medium leading-none ${invalid ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                              }`}
                          >
                            {invalid ? 'Bermasalah' : 'Siap'}
                          </span>
                        </td>
                        <td className="table-cell max-w-[220px] truncate align-top">{r.namaBarang || '-'}</td>
                        <td className="table-cell align-top">{r.kategoriRaw || '-'}</td>
                        <td className="table-cell align-top">{r.satuanRaw || '-'}</td>
                        <td className="table-cell whitespace-nowrap align-top">{formatCurrency(r.hargaBeli)}</td>
                        <td className="table-cell whitespace-nowrap align-top">{formatCurrency(r.hargaJual)}</td>
                        <td className="table-cell max-w-[180px] truncate align-top">
                          {r.supplierLabel || r.supplierRaw || '-'}
                        </td>
                        {includeStokFields && (
                          <>
                            <td className="table-cell whitespace-nowrap align-top">{r.stok}</td>
                            <td className="table-cell whitespace-nowrap align-top">{r.stokMinimum}</td>
                            <td className="table-cell max-w-[140px] truncate align-top">{r.lokasiRak || '-'}</td>
                          </>
                        )}
                        <td className="table-cell font-mono text-xs max-w-[160px] whitespace-normal align-top">
                          {r.barcodes.length > 0 ? (
                            <div className="flex flex-col gap-0.5">
                              {r.barcodes.map((b, i) => (
                                <span key={i} className="break-all">{b}</span>
                              ))}
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="table-cell text-xs text-gray-600 max-w-[200px] whitespace-normal break-words align-top">
                          {r.deskripsi || '-'}
                        </td>
                        <td className="table-cell text-xs text-red-700 max-w-[280px] whitespace-normal break-words align-top">
                          {r.errors.join('; ') || '-'}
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
                    <th className="table-header">Kode Barang</th>
                    <th className="table-header">Nama Barang</th>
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
                      <td className="table-cell font-mono text-xs">{r.kodeBarang || '-'}</td>
                      <td className="table-cell max-w-[220px] truncate">{r.namaBarang || '-'}</td>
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
