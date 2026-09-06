// Hook printer thermal bersama (struk & label). Mengelola printer default
// (Bluetooth / USB / PDF) di localStorage, pemilihan perangkat, test cetak, dan
// eksekusi cetak byte ESC/POS mentah.
//
// USB memakai WebUSB (navigator.usb) — sama seperti jalur cetak stabil di
// transaksi/page.tsx — bukan Web Serial. Dengan begitu satu konfigurasi USB
// global bisa dipakai semua halaman termasuk transaksi.

import { useState, useEffect, useCallback } from 'react';
import { showSuccess, showError } from '@/lib/toast';
import {
  printRawBluetooth,
  requestUsbPrinter,
  getAuthorizedUsbDevices,
  printRawUsb,
  buildReceiptBytesWithLogo,
  printReceiptHTML,
  requestBlePrinter,
  connectBlePrinter,
  disconnectBlePrinter,
  isBleConnected,
  subscribeBleStatus,
  type PrintData,
} from '@/lib/thermal-printer';

export type PrinterConfig =
  // `id` (BluetoothDevice.id) opsional — config lama yang hanya punya `name` tetap terbaca.
  | { type: 'bluetooth'; name: string; id?: string }
  | { type: 'usb'; name: string; vid: number; pid: number }
  | { type: 'pdf' };

// Key localStorage global — satu konfigurasi printer dipakai semua halaman cetak
// (diatur dari menu "Pengaturan Printer" di Sidebar). Memakai key bare yang sudah
// dipakai penjualan agar setelan lama tetap terbaca.
export const GLOBAL_PRINTER_STORAGE_KEY = 'default_printer_config';

/** User menutup/membatalkan picker perangkat — bukan error yang perlu ditoast. */
function isUserCancel(err: any): boolean {
  return err?.name === 'NotFoundError' || !!err?.message?.includes('cancel');
}

export function useThermalPrinter(storageKey: string = GLOBAL_PRINTER_STORAGE_KEY) {
  const [defaultPrinter, setDefaultPrinterState] = useState<PrinterConfig | null>(null);
  const [isSavingPrinter, setIsSavingPrinter] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [authorizedUsbDevices, setAuthorizedUsbDevices] = useState<any[]>([]);
  const [isTestingUsb, setIsTestingUsb] = useState<number | null>(null);
  const [isTestingBluetooth, setIsTestingBluetooth] = useState(false);
  const [bleConnected, setBleConnected] = useState(false);
  const [isConnectingBluetooth, setIsConnectingBluetooth] = useState(false);

  // Status koneksi BLE dipegang di level modul (thermal-printer), jadi semua
  // instance hook ikut ter-update saat printer connect/disconnect.
  useEffect(() => {
    setBleConnected(isBleConnected());
    return subscribeBleStatus(() => setBleConnected(isBleConnected()));
  }, []);

  const saveDefaultPrinter = useCallback((config: PrinterConfig) => {
    setDefaultPrinterState(config);
    localStorage.setItem(storageKey, JSON.stringify(config));
  }, [storageKey]);

  const clearDefaultPrinter = useCallback(() => {
    setDefaultPrinterState(null);
    localStorage.removeItem(storageKey);
    disconnectBlePrinter();
  }, [storageKey]);

  const loadAuthorizedUsbDevices = useCallback(async () => {
    try { setAuthorizedUsbDevices(await getAuthorizedUsbDevices()); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        setDefaultPrinterState(JSON.parse(saved));
      } catch { /* ignore */ }
    }
    loadAuthorizedUsbDevices();
  }, [storageKey, loadAuthorizedUsbDevices]);

  const testUsbDevice = useCallback(async (device: any, index: number) => {
    setIsTestingUsb(index);
    try {
      const enc = new TextEncoder();
      const bytes = new Uint8Array([0x1b, 0x40, ...enc.encode(`TES PRINTER USB ${index + 1}\n\n\n`)]);
      await printRawUsb(device, bytes);
      showSuccess(`Terkirim ke Perangkat ${index + 1}. Cek hasil cetak.`);
    } catch (err: any) {
      showError(err?.message || 'Gagal cetak tes USB.');
    } finally { setIsTestingUsb(null); }
  }, []);

  /** Kriteria pencocokan perangkat BLE dari config tersimpan. */
  const bleMatch = defaultPrinter?.type === 'bluetooth'
    ? { id: defaultPrinter.id, name: defaultPrinter.name }
    : undefined;

  const testBluetoothPrint = useCallback(async () => {
    setIsTestingBluetooth(true);
    try {
      const enc = new TextEncoder();
      const bytes = new Uint8Array([0x1b, 0x40, ...enc.encode('TES KONEKSI BLUETOOTH\n\n\n')]);
      await printRawBluetooth(bytes, undefined, bleMatch);
      showSuccess('✅ Test BLE BERHASIL!');
    } catch (err: any) {
      if (!isUserCancel(err)) showError(`Test BLE gagal: ${err.message}`);
    } finally { setIsTestingBluetooth(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bleMatch?.id, bleMatch?.name]);

  /**
   * Hubungkan ke printer BLE tanpa mencetak. Dipanggil dari tombol (gesture user),
   * jadi boleh memunculkan picker bila handle perangkat sudah hilang — di Chrome
   * stabil picker adalah satu-satunya cara memindai ulang perangkat.
   */
  const connectBluetooth = useCallback(async () => {
    setIsConnectingBluetooth(true);
    try {
      await connectBlePrinter(undefined, bleMatch);
      showSuccess('Printer Bluetooth terhubung');
    } catch (err: any) {
      if (!isUserCancel(err)) showError(err.message || 'Gagal menghubungkan printer Bluetooth');
    } finally { setIsConnectingBluetooth(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bleMatch?.id, bleMatch?.name]);

  const disconnectBluetooth = useCallback(() => {
    disconnectBlePrinter();
    showSuccess('Koneksi printer Bluetooth diputus');
  }, []);

  const pickAndSaveBluetooth = useCallback(async () => {
    setIsSavingPrinter(true);
    try {
      // requestBlePrinter() sekaligus menyimpan handle perangkatnya di modul,
      // supaya cetak pertama setelah ini tidak memunculkan picker lagi.
      const device = await requestBlePrinter();
      const name = device.name || 'Bluetooth Printer';
      saveDefaultPrinter({ type: 'bluetooth', name, id: (device as any).id });
      showSuccess(`Printer "${name}" disimpan`);
      // Langsung hubungkan supaya printer siap pakai & statusnya terlihat di UI.
      try { await connectBlePrinter(device); } catch { /* biar user pakai tombol Hubungkan */ }
    } catch (err: any) {
      if (!isUserCancel(err)) showError(err.message || 'Gagal memilih printer Bluetooth');
    } finally { setIsSavingPrinter(false); }
  }, [saveDefaultPrinter]);

  const pickAndSaveUSB = useCallback(async () => {
    setIsSavingPrinter(true);
    let device: any;
    try { device = await requestUsbPrinter(); }
    catch (err: any) {
      if (err.name !== 'NotFoundError' && !err.message?.includes('cancel'))
        showError(err.message || 'Gagal memilih printer USB');
      setIsSavingPrinter(false); return;
    }
    try {
      const name = device.productName || `USB (VID:${device.vendorId?.toString(16)?.toUpperCase() || '?'})`;
      saveDefaultPrinter({ type: 'usb', name, vid: device.vendorId ?? 0, pid: device.productId ?? 0 });
      showSuccess('Printer USB disimpan');
    } catch (err: any) { showError(err.message || 'Gagal'); }
    finally { setIsSavingPrinter(false); loadAuthorizedUsbDevices(); }
  }, [saveDefaultPrinter, loadAuthorizedUsbDevices]);

  const saveUsbDevice = useCallback((device: any) => {
    const name = device.productName || `USB (VID:${device.vendorId?.toString(16)?.toUpperCase() || '?'})`;
    saveDefaultPrinter({ type: 'usb', name, vid: device.vendorId ?? 0, pid: device.productId ?? 0 });
    showSuccess(`${name} dipilih`);
  }, [saveDefaultPrinter]);

  /**
   * Cetak byte ESC/POS mentah ke printer default. `buildBytes` menghasilkan byte
   * (mis. raster label / struk); `htmlFallback` dipakai untuk jalur PDF/browser.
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
        await printRawBluetooth(bytes, undefined, { id: defaultPrinter.id, name: defaultPrinter.name });
        showSuccess(`✅ ${okMsg} via Bluetooth`);
      } else {
        const cfg = defaultPrinter;
        const devices = await getAuthorizedUsbDevices();
        if (!devices.length) { showError('Printer USB tidak tersedia. Buka pengaturan printer & pilih ulang.'); return true; }
        const device = devices.find((d: any) => cfg.vid && d.vendorId === cfg.vid && d.productId === cfg.pid) || devices[0];
        await printRawUsb(device, bytes);
        showSuccess(`✅ ${okMsg} via USB`);
      }
      return true;
    } catch (err: any) {
      if (!isUserCancel(err)) showError(err.message || 'Gagal mencetak');
      return true;
    } finally { setIsPrinting(false); }
  }, [defaultPrinter]);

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
    authorizedUsbDevices, loadAuthorizedUsbDevices,
    isTestingUsb, testUsbDevice,
    isTestingBluetooth, testBluetoothPrint,
    bleConnected, isConnectingBluetooth, connectBluetooth, disconnectBluetooth,
    pickAndSaveBluetooth, pickAndSaveUSB, saveUsbDevice,
    executePrint, printReceipt,
  };
}
