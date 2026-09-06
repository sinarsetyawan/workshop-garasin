'use client';

import type { useThermalPrinter } from '@/lib/useThermalPrinter';

type ThermalPrinter = ReturnType<typeof useThermalPrinter>;

interface PrinterSettingsPanelProps {
  printer: ThermalPrinter;
  /** Dipanggil setelah memilih printer PDF (mis. menutup modal). Opsional. */
  onPicked?: () => void;
}

/**
 * Isi (body) pengaturan printer bersama — pilih & simpan printer default
 * (Bluetooth / USB / PDF), atur baud, dan test cetak. Presentational murni:
 * semua state & aksi diambil dari hook useThermalPrinter lewat prop `printer`.
 * Dipakai oleh PrinterSettingsModal (modal) & halaman /pengaturan-printer.
 */
export default function PrinterSettingsPanel({ printer, onPicked }: PrinterSettingsPanelProps) {
  const {
    defaultPrinter, clearDefaultPrinter, saveDefaultPrinter,
    isSavingPrinter, authorizedUsbDevices,
    isTestingUsb, testUsbDevice, isTestingBluetooth, testBluetoothPrint,
    bleConnected, isConnectingBluetooth, connectBluetooth, disconnectBluetooth,
    pickAndSaveBluetooth, pickAndSaveUSB, saveUsbDevice,
  } = printer;

  return (
    <>
      {defaultPrinter ? (
        <div className="space-y-2">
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
            <div className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${bleConnected ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-200'}`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${bleConnected ? 'bg-blue-500' : 'bg-gray-300'}`} />
                <div className="min-w-0">
                  <p className={`text-xs font-bold ${bleConnected ? 'text-blue-800' : 'text-gray-600'}`}>
                    {bleConnected ? 'Terhubung' : 'Belum terhubung'}
                  </p>
                  <p className="text-[10px] text-gray-400 leading-tight">
                    {bleConnected
                      ? 'Koneksi dijaga tetap hidup agar cetak berikutnya langsung jalan.'
                      : 'Nyalakan printer, lalu klik Hubungkan.'}
                  </p>
                </div>
              </div>
              {bleConnected ? (
                <button onClick={disconnectBluetooth}
                  className="shrink-0 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-[10px] font-bold text-gray-600 hover:bg-gray-100">
                  Putuskan
                </button>
              ) : (
                <button onClick={connectBluetooth} disabled={isConnectingBluetooth}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-50">
                  {isConnectingBluetooth ? 'Menghubungkan...' : 'Hubungkan'}
                </button>
              )}
            </div>
          )}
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
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <p className="text-xs font-bold text-amber-700">⚠️ Belum ada printer default. Pilih di bawah.</p>
        </div>
      )}

      <div className="pt-5 flex flex-col gap-3">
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
            <span className="text-[10px] font-bold text-violet-800">USB (WebUSB)</span>
          </button>
          <button onClick={() => { saveDefaultPrinter({ type: 'pdf' }); onPicked?.(); }}
            className="flex-1 flex flex-col items-center gap-2 p-3 rounded-xl border-2 border-rose-100 bg-rose-50 hover:bg-rose-100 transition-all">
            <div className="w-10 h-10 rounded-lg bg-rose-600 flex items-center justify-center">
              <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="text-[10px] font-bold text-rose-800">PDF</span>
          </button>
        </div>

        <p className="text-[10px] text-gray-400 -mt-1 leading-relaxed">
          <b>USB (WebUSB)</b> — di macOS/Linux hapus dulu printer dari System Settings &gt; Printers.
          Di <b>Windows</b>, ganti driver printer ke WinUSB via Zadig agar tidak &quot;Access denied&quot;.
        </p>

        <p className="text-[10px] text-gray-400 -mt-1 leading-relaxed">
          <b>Bluetooth</b> — koneksi dijaga tetap hidup selama tab terbuka. Setelah reload halaman
          Chrome perlu memilih perangkat sekali lagi; supaya bisa nyambung otomatis tanpa popup,
          aktifkan <code>chrome://flags/#enable-experimental-web-platform-features</code>.
        </p>

        {authorizedUsbDevices.length > 0 && (
          <div className="mt-1 space-y-2">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Perangkat USB Terdaftar</p>
            {authorizedUsbDevices.map((device, idx) => (
              <div key={idx} className="p-3 border rounded-xl bg-gray-50 flex items-center justify-between group">
                <div>
                  <span className="text-xs font-bold text-gray-700">
                    {device.productName || `Perangkat ${idx + 1}`}
                    {device.vendorId ? ` (VID:${device.vendorId.toString(16).toUpperCase()})` : ''}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => testUsbDevice(device, idx)} disabled={isTestingUsb !== null}
                    className="px-2 py-1 bg-white border border-gray-200 rounded text-[9px] font-bold text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                    {isTestingUsb === idx ? 'Testing...' : 'Test'}
                  </button>
                  <button onClick={() => saveUsbDevice(device)}
                    className="px-2 py-1 rounded text-[9px] font-bold bg-blue-600 text-white hover:bg-blue-700">Pilih</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
