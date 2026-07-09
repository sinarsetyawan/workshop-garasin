'use client';

import { PrinterIcon, XMarkIcon } from '@/components/Icons';
import type { useThermalPrinter } from '@/lib/useThermalPrinter';
import PrinterSettingsPanel from './PrinterSettingsPanel';

type ThermalPrinter = ReturnType<typeof useThermalPrinter>;

interface PrinterSettingsModalProps {
  open: boolean;
  onClose: () => void;
  printer: ThermalPrinter;
  title?: string;
  subtitle?: string;
}

/**
 * Modal "Pengaturan Printer" bersama — wrapper tipis (header + overlay) di sekitar
 * PrinterSettingsPanel. Semua state & aksi diambil dari hook useThermalPrinter
 * yang diteruskan lewat prop `printer`.
 */
export default function PrinterSettingsModal({
  open, onClose, printer,
  title = 'Pengaturan Printer',
  subtitle = 'Simpan printer default untuk cetak langsung',
}: PrinterSettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="bg-gradient-to-r from-slate-700 to-slate-900 p-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <PrinterIcon className="h-6 w-6" />
              <div>
                <h3 className="font-bold text-lg">{title}</h3>
                <p className="text-slate-300 text-xs mt-0.5">{subtitle}</p>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-5">
          <PrinterSettingsPanel printer={printer} onPicked={onClose} />
        </div>

        <div className="px-5 pb-5">
          <button onClick={onClose} className="w-full py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-all">Tutup</button>
        </div>
      </div>
    </div>
  );
}
