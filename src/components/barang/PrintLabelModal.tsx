'use client';

import { useState } from 'react';
import Modal from '@/components/ui/Modal';
import FormField from '@/components/ui/FormField';
import { showSuccess, showError } from '@/lib/toast';
import { printBarangLabels, type LabelType } from '@/lib/label-printer';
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
  const [isPrinting, setIsPrinting] = useState(false);

  const totalLabels = items.length * copies;
  const canPrint = items.length > 0 && copies >= 1 && !isPrinting;

  const handlePrint = async () => {
    if (!canPrint) return;
    setIsPrinting(true);
    try {
      await printBarangLabels(
        items.map(it => ({ kodeBarang: it.kodeBarang, namaBarang: it.namaBarang })),
        copies,
        labelType,
      );
      showSuccess(`Menyiapkan ${totalLabels} label untuk dicetak`);
      onClose();
    } catch (err: any) {
      showError(err.message || 'Gagal menyiapkan label');
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Cetak Label" contentClassName="max-w-md">
      <div className="space-y-4">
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

        <FormField
          label="Jumlah Salinan per Barang"
          htmlFor="copies"
          hint="(minimal 1)"
        >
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
          <button type="button" onClick={onClose} className="btn-secondary w-full sm:w-auto" disabled={isPrinting}>
            Batal
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="btn-primary w-full sm:w-auto flex items-center justify-center"
            disabled={!canPrint}
          >
            <PrinterIcon className="h-5 w-5 mr-2" />
            {isPrinting ? 'Menyiapkan...' : 'Cetak'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
