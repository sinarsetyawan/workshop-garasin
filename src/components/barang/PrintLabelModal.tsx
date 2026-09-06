'use client';

import { useState, useEffect, useCallback } from 'react';
import Modal from '@/components/ui/Modal';
import FormField from '@/components/ui/FormField';
import { showSuccess, showError } from '@/lib/toast';
import {
  printBarangLabels,
  buildLabelRasterBytes,
  DEFAULT_LABEL_OPTIONS,
  LABEL_MARGIN_STORAGE_KEY,
  type LabelType,
  type LabelOptions,
  type LabelItem,
} from '@/lib/label-printer';
import { useThermalPrinter } from '@/lib/useThermalPrinter';
import { PrinterIcon } from '@/components/Icons';
import type { Barang } from '@/types/barang';

interface PrintLabelModalProps {
  open: boolean;
  onClose: () => void;
  items: Barang[];
}

/**
 * Input angka yang menyimpan teks mentah selama diketik, supaya user bebas
 * menghapus/mengganti isi field. Clamp hanya jalan saat blur & saat nilai dibaca —
 * kalau di-clamp tiap keystroke, blok "40" lalu ketik "30" jadi "100" (3 → 10 → 100).
 */
function useNumberField(fallback: number, min: number, max: number, mode: 'int' | 'float' = 'int') {
  const [text, setText] = useState(String(fallback));
  const clamp = useCallback((n: number) => Math.min(max, Math.max(min, n)), [min, max]);
  const raw = mode === 'int' ? parseInt(text, 10) : parseFloat(text);
  const value = Number.isFinite(raw) ? clamp(raw) : fallback;
  return {
    text,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setText(e.target.value),
    // Normalisasi tampilan setelah user selesai mengetik.
    onBlur: () => setText(String(value)),
    // Set nilai dari luar (mis. load config tersimpan).
    set: useCallback((n: number) => setText(String(clamp(n))), [clamp]),
  };
}

export default function PrintLabelModal({ open, onClose, items }: PrintLabelModalProps) {
  const copies = useNumberField(1, 1, 999);
  const [labelType, setLabelType] = useState<LabelType>('qr');
  const labelHeight = useNumberField(DEFAULT_LABEL_OPTIONS.labelHeightMm, 10, 100);
  const labelWidth = useNumberField(DEFAULT_LABEL_OPTIONS.labelWidthMm, 10, 80);
  const columns = useNumberField(DEFAULT_LABEL_OPTIONS.columns, 1, 3);
  const [showKode, setShowKode] = useState(true);
  const [showNama, setShowNama] = useState(true);
  const [showHarga, setShowHarga] = useState(true);
  const [codeSource, setCodeSource] = useState<'internal' | 'barcode'>('internal');
  const marginTop = useNumberField(DEFAULT_LABEL_OPTIONS.marginTopMm, 0, 10, 'float');
  const marginRight = useNumberField(DEFAULT_LABEL_OPTIONS.marginRightMm, 0, 10, 'float');
  const marginBottom = useNumberField(DEFAULT_LABEL_OPTIONS.marginBottomMm, 0, 10, 'float');
  const marginLeft = useNumberField(DEFAULT_LABEL_OPTIONS.marginLeftMm, 0, 10, 'float');

  const setMarginTop = marginTop.set;
  const setMarginRight = marginRight.set;
  const setMarginBottom = marginBottom.set;
  const setMarginLeft = marginLeft.set;

  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem(LABEL_MARGIN_STORAGE_KEY);
      if (!saved) return;
      const cfg = JSON.parse(saved) as Partial<LabelOptions>;
      if (typeof cfg.marginTopMm === 'number') setMarginTop(cfg.marginTopMm);
      if (typeof cfg.marginRightMm === 'number') setMarginRight(cfg.marginRightMm);
      if (typeof cfg.marginBottomMm === 'number') setMarginBottom(cfg.marginBottomMm);
      if (typeof cfg.marginLeftMm === 'number') setMarginLeft(cfg.marginLeftMm);
    } catch { /* ignore */ }
  }, [open, setMarginTop, setMarginRight, setMarginBottom, setMarginLeft]);

  const hasAnyBarcode = items.some(it => (it.barcodes?.length ?? 0) > 0);

  const printer = useThermalPrinter();

  const totalLabels = items.length * copies.value;
  const canPrint = items.length > 0 && !printer.isPrinting;

  const buildOptions = (): LabelOptions => ({
    type: labelType,
    copiesPerItem: copies.value,
    columns: columns.value,
    labelWidthMm: labelWidth.value,
    labelHeightMm: labelHeight.value,
    marginTopMm: marginTop.value,
    marginRightMm: marginRight.value,
    marginBottomMm: marginBottom.value,
    marginLeftMm: marginLeft.value,
    showKode,
    showNama,
    showHarga,
  });

  const saveMarginConfig = () => {
    localStorage.setItem(
      LABEL_MARGIN_STORAGE_KEY,
      JSON.stringify({
        marginTopMm: marginTop.value,
        marginRightMm: marginRight.value,
        marginBottomMm: marginBottom.value,
        marginLeftMm: marginLeft.value,
      }),
    );
  };

  const toLabelItems = (): LabelItem[] =>
    items.map(it => ({
      kodeBarang: it.kodeBarang,
      namaBarang: it.namaBarang,
      hargaJual: it.hargaJual,
      // Pakai barcode pabrik utama bila dipilih & tersedia; jika tidak fallback ke kode internal.
      barcode: codeSource === 'barcode' ? it.barcodes?.[0] : undefined,
    }));

  const handlePrint = async () => {
    if (!canPrint) return;
    const opts = buildOptions();
    const labelItems = toLabelItems();
    try {
      // Belum ada printer default → arahkan ke menu Pengaturan Printer (global).
      if (!printer.defaultPrinter) {
        showError('Printer belum diatur. Buka menu Pengaturan Printer di sidebar.');
        return;
      }
      const done = await printer.executePrint(
        () => buildLabelRasterBytes(labelItems, opts),
        () => printBarangLabels(labelItems, opts),
        { successMessage: 'Label dicetak' },
      );
      if (done) {
        saveMarginConfig();
        showSuccess(`Menyiapkan ${totalLabels} label untuk dicetak`);
        onClose();
      }
    } catch (err: any) {
      showError(err.message || 'Gagal menyiapkan label');
    }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title="Cetak Label" contentClassName="max-w-md max-h-[90vh] overflow-y-auto">
        <div className="space-y-4">
          {/* Printer aktif + pengaturan */}
          <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <PrinterIcon className="h-5 w-5 text-gray-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Printer</p>
                <p className="text-sm font-medium text-gray-700 truncate">
                  {printer.defaultPrinter
                    ? (printer.defaultPrinter.type === 'pdf' ? 'PDF / Browser' : printer.defaultPrinter.name)
                    : 'Belum dipilih'}
                </p>
              </div>
            </div>
            {printer.defaultPrinter?.type === 'bluetooth' && !printer.bleConnected ? (
              // Handle perangkat BLE hilang setelah reload/idle — tombol ini memberi
              // gesture user yang dibutuhkan Chrome untuk memindai & menyambung ulang.
              <button
                type="button"
                onClick={printer.connectBluetooth}
                disabled={printer.isConnectingBluetooth}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {printer.isConnectingBluetooth ? 'Menghubungkan...' : 'Hubungkan'}
              </button>
            ) : (
              <span className="text-[10px] text-gray-400 shrink-0 text-right leading-tight">
                Atur di menu<br />Pengaturan Printer
              </span>
            )}
          </div>

          <FormField label="Jenis Label" htmlFor="labelType">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLabelType('qr')}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  labelType === 'qr'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                QR Code
              </button>
              <button
                type="button"
                onClick={() => setLabelType('barcode')}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  labelType === 'barcode'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                Barcode
              </button>
            </div>
          </FormField>

          {hasAnyBarcode && (
            <FormField label="Sumber Kode" htmlFor="codeSource">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCodeSource('internal')}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    codeSource === 'internal'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Kode Internal
                </button>
                <button
                  type="button"
                  onClick={() => setCodeSource('barcode')}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    codeSource === 'barcode'
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Barcode Pabrik
                </button>
              </div>
              <p className="mt-1 text-[11px] text-gray-400">
                Barang tanpa barcode pabrik tetap memakai kode internal.
              </p>
            </FormField>
          )}

          {/* Dimensi label */}
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Lebar (mm)" htmlFor="labelWidth">
              <input
                type="number" id="labelWidth" min={10} max={80}
                className="input-field"
                value={labelWidth.text}
                onChange={labelWidth.onChange}
                onBlur={labelWidth.onBlur}
              />
            </FormField>
            <FormField label="Tinggi (mm)" htmlFor="labelHeight">
              <input
                type="number" id="labelHeight" min={10} max={100}
                className="input-field"
                value={labelHeight.text}
                onChange={labelHeight.onChange}
                onBlur={labelHeight.onBlur}
              />
            </FormField>
            <FormField label="Kolom" htmlFor="labelColumns">
              <input
                type="number" id="labelColumns" min={1} max={3}
                className="input-field"
                value={columns.text}
                onChange={columns.onChange}
                onBlur={columns.onBlur}
              />
            </FormField>
          </div>

          <FormField label="Margin Antar Label (mm)" htmlFor="marginTop">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="marginTop" className="text-[10px] text-gray-500">Atas</label>
                <input
                  type="number"
                  id="marginTop"
                  min={0}
                  max={10}
                  step={0.5}
                  className="input-field mt-0.5"
                  value={marginTop.text}
                  onChange={marginTop.onChange}
                  onBlur={marginTop.onBlur}
                />
              </div>
              <div>
                <label htmlFor="marginRight" className="text-[10px] text-gray-500">Kanan</label>
                <input
                  type="number"
                  id="marginRight"
                  min={0}
                  max={10}
                  step={0.5}
                  className="input-field mt-0.5"
                  value={marginRight.text}
                  onChange={marginRight.onChange}
                  onBlur={marginRight.onBlur}
                />
              </div>
              <div>
                <label htmlFor="marginBottom" className="text-[10px] text-gray-500">Bawah</label>
                <input
                  type="number"
                  id="marginBottom"
                  min={0}
                  max={10}
                  step={0.5}
                  className="input-field mt-0.5"
                  value={marginBottom.text}
                  onChange={marginBottom.onChange}
                  onBlur={marginBottom.onBlur}
                />
              </div>
              <div>
                <label htmlFor="marginLeft" className="text-[10px] text-gray-500">Kiri</label>
                <input
                  type="number"
                  id="marginLeft"
                  min={0}
                  max={10}
                  step={0.5}
                  className="input-field mt-0.5"
                  value={marginLeft.text}
                  onChange={marginLeft.onChange}
                  onBlur={marginLeft.onBlur}
                />
              </div>
            </div>
            <p className="mt-1 text-[11px] text-gray-400">
              Jarak/spasi antar label di grid cetak. Setting disimpan otomatis saat cetak.
            </p>
          </FormField>

          {/* Isi label */}
          <FormField label="Isi Label" htmlFor="labelContent">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={showKode} onChange={e => setShowKode(e.target.checked)} />
                Kode
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={showNama} onChange={e => setShowNama(e.target.checked)} />
                Nama
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={showHarga} onChange={e => setShowHarga(e.target.checked)} />
                Harga
              </label>
            </div>
          </FormField>

          <FormField label="Jumlah Salinan per Barang" htmlFor="copies" hint="(minimal 1)">
            <input
              type="number"
              id="copies"
              min={1}
              max={999}
              className="input-field"
              value={copies.text}
              onChange={copies.onChange}
              onBlur={copies.onBlur}
            />
          </FormField>

          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <p className="text-xs font-medium text-gray-500 mb-2">
              Barang ({items.length}) — total {totalLabels} label
            </p>
            <ul className="max-h-40 overflow-y-auto space-y-1">
              {items.map(it => (
                <li key={it.id} className="text-sm text-gray-700 flex justify-between gap-2">
                  <span className="truncate">{it.namaBarang}</span>
                  <span className="font-mono text-xs text-gray-500 shrink-0">{it.kodeBarang}</span>
                </li>
              ))}
              {items.length === 0 && (
                <li className="text-sm text-gray-400">Belum ada barang dipilih.</li>
              )}
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary w-full sm:w-auto" disabled={printer.isPrinting}>
              Batal
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="btn-primary w-full sm:w-auto flex items-center justify-center"
              disabled={!canPrint}
            >
              <PrinterIcon className="h-5 w-5 mr-2" />
              {printer.isPrinting ? 'Menyiapkan...' : 'Cetak'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
