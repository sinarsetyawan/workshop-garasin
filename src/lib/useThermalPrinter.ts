// Hook printer thermal bersama (struk & label). Mengelola printer default
// (Bluetooth / USB / PDF) di localStorage, pemilihan port/device, baud rate,
// test cetak, dan eksekusi cetak byte ESC/POS mentah.
//
// Dipakai oleh PrintLabelModal (label barang). Logika dipindahkan dari helper
// printer di transaksi/page.tsx agar reusable.

import { useState, useEffect, useCallback } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import {
  printRawBluetooth,
  printRawSerial,
  requestSerialPort,
  getAuthorizedBluetoothDevices,
  getAuthorizedSerialPorts,
  buildReceiptBytesWithLogo,
  printReceiptHTML,
  type PrintData,
} from '@/lib/thermal-printer';

export type PrinterConfig =
  | { type: 'bluetooth'; name: string }
  | { type: 'usb'; name: string; vid: number; pid: number; baud?: number }
  | { type: 'pdf' };

export function useThermalPrinter(storageKey: string) {
  const [defaultPrinter, setDefaultPrinterState] = useState<PrinterConfig | null>(null);
  const [isSavingPrinter, setIsSavingPrinter] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [authorizedPorts, setAuthorizedPorts] = useState<SerialPort[]>([]);
  const [isTestingPort, setIsTestingPort] = useState<number | null>(null);
  // 9600 default paling aman untuk thermal; baud salah = teks "sampah".
  const [usbBaud, setUsbBaud] = useState<number>(9600);
  const [isTestingBluetooth, setIsTestingBluetooth] = useState(false);

  const saveDefaultPrinter = useCallback((config: PrinterConfig) => {
    setDefaultPrinterState(config);
    localStorage.setItem(storageKey, JSON.stringify(config));
  }, [storageKey]);

  const clearDefaultPrinter = useCallback(() => {
    setDefaultPrinterState(null);
    localStorage.removeItem(storageKey);
  }, [storageKey]);

  const loadAuthorizedPorts = useCallback(async () => {
    try { setAuthorizedPorts(await getAuthorizedSerialPorts()); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const cfg = JSON.parse(saved);
        setDefaultPrinterState(cfg);
        if (cfg?.type === 'usb' && cfg.baud) setUsbBaud(cfg.baud);
      } catch { /* ignore */ }
    }
    loadAuthorizedPorts();
  }, [storageKey, loadAuthorizedPorts]);

  const testPrintPort = useCallback(async (port: SerialPort, index: number, baud = usbBaud) => {
    setIsTestingPort(index);
    try {
      // Kirim byte teks sederhana (ESC @ init + teks + line feed) sebagai tes koneksi.
      const enc = new TextEncoder();
      const bytes = new Uint8Array([0x1b, 0x40, ...enc.encode(`TES PORT ${index + 1} @ ${baud}\n\n\n`)]);
      await printRawSerial(port, bytes, baud);
      showSuccess(`Terkirim ke Port ${index + 1} @ ${baud} baud. Cek hasil cetak — bila teks acak, ganti baud lalu tes lagi.`);
    } catch {
      showError(`Gagal cetak tes port @ ${baud} baud. Coba baud lain.`);
    } finally { setIsTestingPort(null); }
  }, [usbBaud]);

  const testBluetoothPrint = useCallback(async () => {
    setIsTestingBluetooth(true);
    try {
      const enc = new TextEncoder();
      const bytes = new Uint8Array([0x1b, 0x40, ...enc.encode('TES KONEKSI BLUETOOTH\n\n\n')]);
      const authorized = await getAuthorizedBluetoothDevices();
      const bleDevice = defaultPrinter?.type === 'bluetooth'
        ? authorized.find(d => d.name === defaultPrinter.name)
        : undefined;
      await printRawBluetooth(bytes, bleDevice);
      showSuccess('✅ Test BLE BERHASIL!');
    } catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(`Test BLE gagal: ${err.message}`);
    } finally { setIsTestingBluetooth(false); }
  }, [defaultPrinter]);

  const pickAndSaveBluetooth = useCallback(async () => {
    setIsSavingPrinter(true);
    try {
      const device: any = await (navigator as any).bluetooth.requestDevice({
        filters: [
          { namePrefix: 'RPP' }, { namePrefix: 'MTP' }, { namePrefix: 'POS' },
          { namePrefix: 'Printer' }, { namePrefix: 'Thermal' }, { namePrefix: 'BT' },
          { namePrefix: 'ZJ' }, { namePrefix: 'MP' }, { namePrefix: 'ESC' },
          { namePrefix: 'SPP' }, { namePrefix: 'Goojprt' }, { namePrefix: 'Star' },
        ],
        optionalServices: [
          '000018f0-0000-1000-8000-00805f9b34fb', '00001101-0000-1000-8000-00805f9b34fb',
          '0000ff00-0000-1000-8000-00805f9b34fb', '49535343-fe7d-4ae5-8fa9-9fafd205e455',
          '6e400001-b5a3-f393-e0a9-e50e24dcca9e', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
        ],
      });
      const name = device.name || 'Bluetooth Printer';
      saveDefaultPrinter({ type: 'bluetooth', name });
      showSuccess(`Printer "${name}" disimpan`);
    } catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(err.message || 'Gagal memilih printer Bluetooth');
    } finally { setIsSavingPrinter(false); }
  }, [saveDefaultPrinter]);

  const pickAndSaveUSB = useCallback(async () => {
    setIsSavingPrinter(true);
    let port: SerialPort;
    try { port = await requestSerialPort(); }
    catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(err.message || 'Gagal memilih port');
      setIsSavingPrinter(false); return;
    }
    try {
      const info = port.getInfo();
      const name = `USB (VID:${info.usbVendorId?.toString(16)?.toUpperCase() || '?'})`;
      saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0, baud: usbBaud });
      showSuccess('Port USB disimpan');
    } catch (err: any) { showError(err.message || 'Gagal'); }
    finally { setIsSavingPrinter(false); loadAuthorizedPorts(); }
  }, [saveDefaultPrinter, usbBaud, loadAuthorizedPorts]);

  const savePortByIndex = useCallback((port: SerialPort, index: number) => {
    const info = port.getInfo();
    const name = info.usbVendorId ? `USB (VID:${info.usbVendorId.toString(16).toUpperCase()})` : `Serial Port ${index + 1}`;
    saveDefaultPrinter({ type: 'usb', name, vid: info.usbVendorId ?? 0, pid: info.usbProductId ?? 0, baud: usbBaud });
    showSuccess(`Port ${index + 1} dipilih @ ${usbBaud} baud`);
  }, [saveDefaultPrinter, usbBaud]);

  /**
   * Cetak byte ESC/POS mentah ke printer default. `buildBytes` menghasilkan byte
   * (mis. raster label); `htmlFallback` dipakai untuk jalur PDF/browser.
   * Mengembalikan false bila belum ada printer default (pemanggil buka pengaturan).
   */
  const executePrint = useCallback(async (
    buildBytes: () => Promise<Uint8Array>,
    htmlFallback: () => void | Promise<void>,
    opts?: { successMessage?: string },
  ): Promise<boolean> => {
    if (!defaultPrinter) return false;
    const okMsg = opts?.successMessage || 'Dokumen dicetak';
    setIsPrinting(true);
    try {
      if (defaultPrinter.type === 'pdf') {
        await htmlFallback();
        return true;
      }
      const bytes = await buildBytes();
      if (defaultPrinter.type === 'bluetooth') {
        const authorized = await getAuthorizedBluetoothDevices();
        const bleDevice = authorized.find(d => d.name === defaultPrinter.name);
        try {
          await printRawBluetooth(bytes, bleDevice);
          showSuccess(`✅ ${okMsg} via Bluetooth`);
        } catch (e) {
          // Fallback BLE→serial (mirror transaksi): coba port serial terdaftar.
          const ports = await getAuthorizedSerialPorts();
          if (ports.length > 0) {
            await printRawSerial(ports[0], bytes, (defaultPrinter as any).baud || usbBaud);
            showSuccess(`✅ ${okMsg}`);
          } else {
            throw e;
          }
        }
      } else {
        const ports = await getAuthorizedSerialPorts();
        if (!ports.length) { showError('Port USB tidak tersedia. Buka pengaturan printer.'); return true; }
        const cfg = defaultPrinter;
        const port = ports.find(p => {
          const i = p.getInfo();
          return cfg.vid && i.usbVendorId === cfg.vid && i.usbProductId === cfg.pid;
        }) || ports[0];
        await printRawSerial(port, bytes, cfg.baud || usbBaud);
        showSuccess(`✅ ${okMsg} via USB`);
      }
      return true;
    } catch (err: any) {
      showError(err.message || 'Gagal mencetak');
      return true;
    } finally { setIsPrinting(false); }
  }, [defaultPrinter, usbBaud]);

  /** Cetak struk dari PrintData ke printer default. False bila belum ada printer. */
  const printReceipt = useCallback((data: PrintData, successMessage = 'Struk dicetak') =>
    executePrint(
      () => buildReceiptBytesWithLogo(data),
      () => printReceiptHTML(data),
      { successMessage },
    ), [executePrint]);

  return {
    defaultPrinter, saveDefaultPrinter, clearDefaultPrinter,
    isSavingPrinter, isPrinting,
    authorizedPorts, loadAuthorizedPorts,
    usbBaud, setUsbBaud,
    isTestingPort, testPrintPort,
    isTestingBluetooth, testBluetoothPrint,
    pickAndSaveBluetooth, pickAndSaveUSB, savePortByIndex,
    executePrint, printReceipt,
  };
}
