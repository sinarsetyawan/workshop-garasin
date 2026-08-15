'use client';

import { useState, useEffect } from 'react';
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

export default function PrintLabelModal({ open, onClose, items }: PrintLabelModalProps) {
  const [copies, setCopies] = useState(1);
  const [labelType, setLabelType] = useState<LabelType>('qr');
  const [labelHeightMm, setLabelHeightMm] = useState(DEFAULT_LABEL_OPTIONS.labelHeightMm);
  const [labelWidthMm, setLabelWidthMm] = useState(DEFAULT_LABEL_OPTIONS.labelWidthMm);
  const [columns, setColumns] = useState(DEFAULT_LABEL_OPTIONS.columns);
  const [showKode, setShowKode] = useState(true);
  const [showNama, setShowNama] = useState(true);
  const [showHarga, setShowHarga] = useState(true);
  const [codeSource, setCodeSource] = useState<'internal' | 'barcode'>('internal');
  const [marginTopMm, setMarginTopMm] = useState(DEFAULT_LABEL_OPTIONS.marginTopMm);
  const [marginRightMm, setMarginRightMm] = useState(DEFAULT_LABEL_OPTIONS.marginRightMm);
  const [marginBottomMm, setMarginBottomMm] = useState(DEFAULT_LABEL_OPTIONS.marginBottomMm);
  const [marginLeftMm, setMarginLeftMm] = useState(DEFAULT_LABEL_OPTIONS.marginLeftMm);

  const clampMargin = (value: number) => Math.min(10, Math.max(0, value));

  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem(LABEL_MARGIN_STORAGE_KEY);
      if (!saved) return;
      const cfg = JSON.parse(saved) as Partial<LabelOptions>;
      if (typeof cfg.marginTopMm === 'number') setMarginTopMm(clampMargin(cfg.marginTopMm));
      if (typeof cfg.marginRightMm === 'number') setMarginRightMm(clampMargin(cfg.marginRightMm));
      if (typeof cfg.marginBottomMm === 'number') setMarginBottomMm(clampMargin(cfg.marginBottomMm));
      if (typeof cfg.marginLeftMm === 'number') setMarginLeftMm(clampMargin(cfg.marginLeftMm));
    } catch { /* ignore */ }
  }, [open]);

  const hasAnyBarcode = items.some(it => (it.barcodes?.length ?? 0) > 0);

  const printer = useThermalPrinter();

  const totalLabels = items.length * copies;
  const canPrint = items.length > 0 && copies >= 1 && !printer.isPrinting;

  const buildOptions = (): LabelOptions => ({
    type: labelType,
    copiesPerItem: copies,
    columns,
    labelWidthMm,
    labelHeightMm,
    marginTopMm,
    marginRightMm,
    marginBottomMm,
    marginLeftMm,
    showKode,
    showNama,
    showHarga,
  });

  const saveMarginConfig = () => {
    localStorage.setItem(
      LABEL_MARGIN_STORAGE_KEY,
      JSON.stringify({ marginTopMm, marginRightMm, marginBottomMm, marginLeftMm }),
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
            <span className="text-[10px] text-gray-400 shrink-0 text-right leading-tight">
              Atur di menu<br />Pengaturan Printer
            </span>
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
                type="number" id="labelWidth" min={20} max={80}
                className="input-field"
                value={labelWidthMm}
                onChange={e => setLabelWidthMm(Math.max(10, parseInt(e.target.value) || 40))}
              />
            </FormField>
            <FormField label="Tinggi (mm)" htmlFor="labelHeight">
              <input
                type="number" id="labelHeight" min={10} max={100}
                className="input-field"
                value={labelHeightMm}
                onChange={e => setLabelHeightMm(Math.max(10, parseInt(e.target.value) || 20))}
              />
            </FormField>
            <FormField label="Kolom" htmlFor="labelColumns">
              <input
                type="number" id="labelColumns" min={1} max={3}
                className="input-field"
                value={columns}
                onChange={e => setColumns(Math.min(3, Math.max(1, parseInt(e.target.value) || 2)))}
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
                  value={marginTopMm}
                  onChange={e => setMarginTopMm(clampMargin(parseFloat(e.target.value) || 0))}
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
                  value={marginRightMm}
                  onChange={e => setMarginRightMm(clampMargin(parseFloat(e.target.value) || 0))}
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
                  value={marginBottomMm}
                  onChange={e => setMarginBottomMm(clampMargin(parseFloat(e.target.value) || 0))}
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
                  value={marginLeftMm}
                  onChange={e => setMarginLeftMm(clampMargin(parseFloat(e.target.value) || 0))}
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
              className="input-field"
              value={copies}
              onChange={e => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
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
