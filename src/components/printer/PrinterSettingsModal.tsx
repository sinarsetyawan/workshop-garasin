'use client';

import { PrinterIcon, XMarkIcon } from '@/components/Icons';
import type { useThermalPrinter } from '@/lib/useThermalPrinter';

type ThermalPrinter = ReturnType<typeof useThermalPrinter>;

interface PrinterSettingsModalProps {
  open: boolean;
  onClose: () => void;
  printer: ThermalPrinter;
  title?: string;
  subtitle?: string;
}

/**
 * Modal "Pengaturan Printer" bersama — pilih & simpan printer default
 * (Bluetooth / USB / PDF), atur baud, dan test cetak. Semua state & aksi
 * diambil dari hook useThermalPrinter yang diteruskan lewat prop `printer`.
 */
export default function PrinterSettingsModal({
  open, onClose, printer,
  title = 'Pengaturan Printer',
  subtitle = 'Simpan printer default untuk cetak langsung',
}: PrinterSettingsModalProps) {
  if (!open) return null;

  const {
    defaultPrinter, clearDefaultPrinter, saveDefaultPrinter,
    isSavingPrinter, authorizedPorts, usbBaud, setUsbBaud,
    isTestingPort, testPrintPort, isTestingBluetooth, testBluetoothPrint,
    pickAndSaveBluetooth, pickAndSaveUSB, savePortByIndex,
  } = printer;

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

        {defaultPrinter ? (
          <div className="mx-5 mt-5 space-y-2">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <div>
                  <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Printer Aktif</p>
                  <p className="text-sm font-bold text-emerald-900">{defaultPrinter.type === 'pdf' ? 'PDF / Browser Print' : defaultPrinter.name}</p>
                  <p className="text-[10px] text-emerald-600 mt-0.5 capitalize">{defaultPrinter.type}</p>
                </div>
              </div>
              <button onClick={clearDefaultPrinter} className="text-xs font-bold text-red-500 hover:text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-all border border-red-200">Hapus</button>
            </div>
            {defaultPrinter.type === 'bluetooth' && (
              <button onClick={testBluetoothPrint} disabled={isTestingBluetooth}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition-all disabled:opacity-50">
                <svg className={`h-4 w-4 ${isTestingBluetooth ? 'animate-spin' : ''}`} fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.29 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z" />
                </svg>
                {isTestingBluetooth ? 'Menguji...' : `Test Cetak BLE "${defaultPrinter.name}"`}
              </button>
            )}
          </div>
        ) : (
          <div className="mx-5 mt-5 p-4 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-xs font-bold text-amber-700">⚠️ Belum ada printer default. Pilih di bawah.</p>
          </div>
        )}

        <div className="p-5 flex flex-col gap-3">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Pilih Printer</p>
          <div className="flex gap-2">
            <button onClick={pickAndSaveBluetooth} disabled={isSavingPrinter}
              className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-blue-100 bg-blue-50 hover:bg-blue-100 transition-all disabled:opacity-50">
              <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
                <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.29 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z" />
                </svg>
              </div>
              <span className="text-[10px] font-bold text-blue-800">Bluetooth BLE</span>
            </button>
            <button onClick={pickAndSaveUSB} disabled={isSavingPrinter}
              className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-violet-100 bg-violet-50 hover:bg-violet-100 transition-all disabled:opacity-50">
              <div className="w-10 h-10 rounded-lg bg-violet-600 flex items-center justify-center">
                <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                </svg>
              </div>
              <span className="text-[10px] font-bold text-violet-800">USB / Serial</span>
            </button>
            <button onClick={() => { saveDefaultPrinter({ type: 'pdf' }); onClose(); }}
              className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-rose-100 bg-rose-50 hover:bg-rose-100 transition-all">
              <div className="w-10 h-10 rounded-lg bg-rose-600 flex items-center justify-center">
                <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-[10px] font-bold text-rose-800">PDF</span>
            </button>
          </div>

          <div className="mt-1">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Baud Rate USB / Serial</label>
            <select
              value={usbBaud}
              onChange={(e) => setUsbBaud(Number(e.target.value))}
              className="mt-1 w-full px-3 py-2 border rounded-xl bg-white text-xs font-bold text-gray-700"
            >
              {[9600, 19200, 38400, 57600, 115200].map((b) => (
                <option key={b} value={b}>{b} baud{b === 9600 ? ' (default thermal)' : ''}</option>
              ))}
            </select>
            <p className="mt-1 text-[10px] text-gray-400">Kalau cetak USB jadi offline / teks acak: ganti baud, klik Test, cek hasilnya, lalu Pilih.</p>
          </div>

          {authorizedPorts.length > 0 && (
            <div className="mt-1 space-y-2">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Port Serial Terdaftar</p>
              {authorizedPorts.map((port, idx) => {
                const info = port.getInfo();
                return (
                  <div key={idx} className="p-3 border rounded-xl bg-gray-50 flex items-center justify-between group">
                    <div>
                      <span className="text-xs font-bold text-gray-700">Port {idx + 1} {info.usbVendorId ? `(USB ${info.usbVendorId.toString(16).toUpperCase()})` : '(BT/Other)'}</span>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => testPrintPort(port, idx)} disabled={isTestingPort !== null}
                        className="px-2 py-1 bg-white border border-gray-200 rounded text-[9px] font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                        {isTestingPort === idx ? 'Testing...' : 'Test'}
                      </button>
                      <button onClick={() => savePortByIndex(port, idx)}
                        className="px-2 py-1 rounded text-[9px] font-bold bg-blue-600 text-white hover:bg-blue-700">Pilih</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="px-5 pb-5">
          <button onClick={onClose} className="w-full py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-all">Tutup</button>
        </div>
      </div>
    </div>
  );
}
