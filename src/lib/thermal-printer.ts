// Thermal Printer Utility for 80mm thermal printers via Bluetooth/Serial
// Uses Web Serial API for USB and Web Bluetooth API for Bluetooth communication

export interface PrintItem {
  nama_barang: string;
  jumlah: number;
  harga_satuan: number;
  subtotal: number;
}

export interface PrintData {
  kode_transaksi: string;
  tanggal_transaksi: string;
  pelanggan: {
    nama: string;
    no_hp?: string;
  };
  items: PrintItem[];
  total_harga: number;
  status_transaksi: string;
  // Payment details
  subtotal_barang?: number;
  diskon?: number;
  diskon_persen?: number;
  nilai_tarif_layanan?: number;
  nilai_pajak?: number;
  total_sebelum_bulat?: number;
  selisih_pembulatan?: number;
  metode_bayar?: string;
}

class ThermalPrinter {
  private port: SerialPort | null = null;
  private writer: WritableStreamDefaultWriter | null = null;
  private reader: ReadableStreamDefaultReader | null = null;
  
  // Bluetooth properties
  private bluetoothDevice: BluetoothDevice | null = null;
  private bluetoothCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private connectionType: 'serial' | 'bluetooth' | null = null;

  // ESC/POS Commands for thermal printer
  private readonly ESC = '\x1B';
  private readonly GS = '\x1D';
  
  // Command constants
  private readonly COMMANDS = {
    INIT: this.ESC + '@',           // Initialize printer
    ALIGN_LEFT: this.ESC + 'a0',    // Left align
    ALIGN_CENTER: this.ESC + 'a1',  // Center align
    ALIGN_RIGHT: this.ESC + 'a2',   // Right align
    BOLD_ON: this.ESC + 'E1',       // Bold on
    BOLD_OFF: this.ESC + 'E0',      // Bold off
    UNDERLINE_ON: this.ESC + '-1',  // Underline on
    UNDERLINE_OFF: this.ESC + '-0', // Underline off
    SIZE_NORMAL: this.GS + '!0',    // Normal size
    SIZE_DOUBLE: this.GS + '!17',   // Double size
    CUT_PAPER: this.GS + 'V1',      // Cut paper
    FEED_LINE: '\n',                // Line feed
    FEED_LINES: '\n\n\n',          // Multiple line feeds
  };

  // Check if Web Serial API is supported
  isSerialSupported(): boolean {
    const hasSerial = 'serial' in navigator;
    const hasRequestPort = hasSerial && typeof (navigator as any).serial?.requestPort === 'function';
    console.log('Web Serial API support check:', { hasSerial, hasRequestPort });
    return hasSerial && hasRequestPort;
  }
  
  // Check if Web Bluetooth API is supported
  isBluetoothSupported(): boolean {
    const hasBluetooth = 'bluetooth' in navigator;
    const hasRequestDevice = hasBluetooth && typeof (navigator as any).bluetooth?.requestDevice === 'function';
    console.log('Web Bluetooth API support check:', { hasBluetooth, hasRequestDevice });
    return hasBluetooth && hasRequestDevice;
  }
  
  // Check if either connection method is supported
  isSupported(): boolean {
    return this.isSerialSupported() || this.isBluetoothSupported();
  }

  // Check if printer is connected
  isConnected(): boolean {
    if (this.connectionType === 'serial') {
      return this.port !== null && this.writer !== null;
    } else if (this.connectionType === 'bluetooth') {
      return this.bluetoothDevice !== null && this.bluetoothCharacteristic !== null;
    }
    return false;
  }

  // Connect to printer via Bluetooth
  async connectBluetooth(): Promise<boolean> {
    try {
      console.log('ThermalPrinter.connectBluetooth() called');
      if (!this.isBluetoothSupported()) {
        throw new Error('Web Bluetooth API tidak didukung di browser ini');
      }
      
      console.log('Checking Bluetooth availability...');
      const bluetooth = (navigator as any).bluetooth;
      if (!bluetooth) {
        throw new Error('Bluetooth tidak tersedia di browser ini');
      }
      
      console.log('Requesting Bluetooth device...');
      console.log('Browser Bluetooth API available:', !!bluetooth.requestDevice);
      
      // Try with specific filters first, then fallback to acceptAllDevices
      try {
        // Request Bluetooth device with printer service
        this.bluetoothDevice = await (navigator as any).bluetooth.requestDevice({
          filters: [
            { services: ['000018f0-0000-1000-8000-00805f9b34fb'] }, // Serial Port Profile
            { services: ['0000110e-0000-1000-8000-00805f9b34fb'] }, // A/V Remote Control Profile
            { services: ['00001101-0000-1000-8000-00805f9b34fb'] }, // Serial Port Profile (SPP)
            { namePrefix: 'Printer' },
            { namePrefix: 'Thermal' },
            { namePrefix: 'POS' },
            { namePrefix: 'Receipt' },
            { namePrefix: 'S6' }, // Specific for S6 printer
            { namePrefix: 'BT' },
            { namePrefix: 'Bluetooth' }
          ],
          optionalServices: [
            '000018f0-0000-1000-8000-00805f9b34fb', // Serial Port Profile
            '0000110e-0000-1000-8000-00805f9b34fb', // A/V Remote Control Profile
            '00001101-0000-1000-8000-00805f9b34fb', // Serial Port Profile (SPP)
            '0000180f-0000-1000-8000-00805f9b34fb'  // Battery Service
          ]
        });
      } catch (filterError) {
        console.log('Filtered request failed, trying acceptAllDevices...', filterError);
        // Fallback: show all devices if filters don't work
        this.bluetoothDevice = await (navigator as any).bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: [
            '000018f0-0000-1000-8000-00805f9b34fb', // Serial Port Profile
            '0000110e-0000-1000-8000-00805f9b34fb', // A/V Remote Control Profile
            '00001101-0000-1000-8000-00805f9b34fb', // Serial Port Profile (SPP)
            '0000180f-0000-1000-8000-00805f9b34fb'  // Battery Service
          ]
        });
      }
      
      console.log('Bluetooth device selected:', this.bluetoothDevice);
      
      // Connect to GATT server
      const server = await this.bluetoothDevice.gatt?.connect();
      if (!server) {
        throw new Error('Gagal terhubung ke GATT server');
      }
      
      // Try to find a suitable service and characteristic for printing
      let service;
      let characteristic;
      
      // List of possible services to try
      const possibleServices = [
        '000018f0-0000-1000-8000-00805f9b34fb', // Serial Port Profile
        '0000110e-0000-1000-8000-00805f9b34fb', // A/V Remote Control Profile
        '00001101-0000-1000-8000-00805f9b34fb'  // Serial Port Profile (SPP)
      ];
      
      // List of possible characteristics to try
      const possibleCharacteristics = [
        '00002a00-0000-1000-8000-00805f9b34fb', // Device Name
        '0000ffe1-0000-1000-8000-00805f9b34fb', // Common SPP characteristic
        '6e400002-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART TX
        '6e400003-b5a3-f393-e0a9-e50e24dcca9e'  // Nordic UART RX
      ];
      
      // Try each service until we find one that works
      for (const serviceUuid of possibleServices) {
        try {
          console.log(`Trying service: ${serviceUuid}`);
          service = await server.getPrimaryService(serviceUuid);
          
          // Try each characteristic for this service
          for (const charUuid of possibleCharacteristics) {
            try {
              console.log(`Trying characteristic: ${charUuid}`);
              characteristic = await service.getCharacteristic(charUuid);
              console.log(`Found working service/characteristic: ${serviceUuid}/${charUuid}`);
              break;
            } catch (charError) {
              console.log(`Characteristic ${charUuid} not found:`, charError);
            }
          }
          
          if (characteristic) break;
        } catch (serviceError) {
          console.log(`Service ${serviceUuid} not found:`, serviceError);
        }
      }
      
      if (!service || !characteristic) {
        throw new Error('Tidak dapat menemukan service atau characteristic yang sesuai untuk printer ini');
      }
      
      this.bluetoothCharacteristic = characteristic;
      
      this.connectionType = 'bluetooth';
      console.log('Bluetooth printer connected successfully');
      return true;
      
    } catch (error: any) {
      console.error('Bluetooth connection error:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      
      this.bluetoothDevice = null;
      this.bluetoothCharacteristic = null;
      this.connectionType = null;
      
      // Provide more specific error messages
      if (error.name === 'NotFoundError') {
        throw new Error('Dialog Bluetooth dibatalkan atau tidak ada perangkat yang dipilih. Pastikan printer dalam mode pairing dan coba lagi.');
      } else if (error.name === 'SecurityError') {
        throw new Error('Akses Bluetooth ditolak. Pastikan menggunakan HTTPS atau localhost.');
      } else if (error.name === 'NetworkError') {
        throw new Error('Gagal terhubung ke perangkat Bluetooth. Periksa jarak dan status pairing printer.');
      } else if (error.message.includes('User cancelled')) {
        throw new Error('Koneksi Bluetooth dibatalkan oleh pengguna.');
      }
      
      throw error;
    }
  }
  
  // Connect to printer via serial port
  async connectSerial(): Promise<boolean> {
    try {
      console.log('ThermalPrinter.connectSerial() called');
      if (!this.isSerialSupported()) {
        throw new Error('Web Serial API tidak didukung di browser ini');
      }
      
      // Ensure we have user activation (required for requestPort)
      if (!navigator.userActivation?.isActive) {
        console.warn('No user activation detected, but proceeding with requestPort');
      }

      console.log('Requesting serial port...');
      console.log('navigator.serial:', (navigator as any).serial);
      console.log('isSecureContext:', window.isSecureContext);
      console.log('location.protocol:', window.location.protocol);
      console.log('location.hostname:', window.location.hostname);
      
      // Check if we're in a secure context
      if (!window.isSecureContext) {
        throw new Error('Web Serial API memerlukan HTTPS atau localhost');
      }
      
      // Check if requestPort method is available
      if (typeof (navigator as any).serial.requestPort !== 'function') {
        throw new Error('requestPort method tidak tersedia di Web Serial API');
      }
      
      // Request serial port with filters for common thermal printers
      const filters = [
        // Common USB-to-Serial chips used in thermal printers
        { usbVendorId: 0x0403, usbProductId: 0x6001 }, // FTDI FT232
        { usbVendorId: 0x067B, usbProductId: 0x2303 }, // Prolific PL2303
        { usbVendorId: 0x10C4, usbProductId: 0xEA60 }, // Silicon Labs CP210x
        { usbVendorId: 0x1A86, usbProductId: 0x7523 }, // CH340
      ];
      
      console.log('Filters to be used:', filters);
      
      console.log('Showing serial port selection dialog with filters...');
      try {
        // First try with filters for thermal printers
        this.port = await (navigator as any).serial.requestPort({ filters });
        console.log('Serial port selected with filter:', this.port);
      } catch (filterError) {
        console.log('Filter error:', filterError);
        console.log('No devices found with filters, showing all serial devices...');
        try {
          // If no filtered devices found, show all serial devices
          this.port = await (navigator as any).serial.requestPort();
          console.log('Serial port selected (all devices):', this.port);
        } catch (allDevicesError) {
          console.log('All devices error:', allDevicesError);
          if (allDevicesError.name === 'NotFoundError') {
            throw new Error('Tidak ada perangkat serial yang tersedia atau tidak ada yang dipilih. Pastikan printer thermal terhubung via USB.');
          }
          throw allDevicesError;
        }
      }

      // Open the port with common thermal printer settings
      await this.port.open({ 
        baudRate: 9600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
        flowControl: 'none'
      });

      // Get writer and reader
      this.writer = this.port.writable?.getWriter() || null;
      this.reader = this.port.readable?.getReader() || null;

      if (!this.writer) {
        throw new Error('Gagal mendapatkan writer untuk printer');
      }

      // Initialize printer
      await this.sendCommand(this.COMMANDS.INIT);
      
      this.connectionType = 'serial';
      return true;
    } catch (error) {
      console.error('Error connecting to printer:', error);
      // Clean up on error
      await this.disconnect();
      throw error;
    }
  }
  
  // Connect to printer (auto-detect or choose connection type)
  async connect(preferredType?: 'serial' | 'bluetooth'): Promise<boolean> {
    try {
      console.log('ThermalPrinter.connect() called with preferred type:', preferredType);
      
      // If preferred type is specified, try that first
      if (preferredType === 'bluetooth' && this.isBluetoothSupported()) {
        return await this.connectBluetooth();
      } else if (preferredType === 'serial' && this.isSerialSupported()) {
        return await this.connectSerial();
      }
      
      // Auto-detect: try Serial first (more reliable), then Bluetooth
      if (this.isSerialSupported()) {
        try {
          return await this.connectSerial();
        } catch (error) {
          console.log('Serial connection failed, trying Bluetooth...', error);
        }
      }
      
      if (this.isBluetoothSupported()) {
        return await this.connectBluetooth();
      }
      
      throw new Error('Tidak ada metode koneksi yang didukung di browser ini');
      
    } catch (error) {
      console.error('Error connecting to printer:', error);
      throw error;
    }
  }

  // Disconnect from printer
  async disconnect(): Promise<void> {
    try {
      if (this.connectionType === 'serial') {
        // Disconnect Serial connection
        if (this.writer) {
          await this.writer.close();
          this.writer = null;
        }
        if (this.reader) {
          await this.reader.cancel();
          this.reader = null;
        }
        if (this.port) {
          await this.port.close();
          this.port = null;
        }
      } else if (this.connectionType === 'bluetooth') {
        // Disconnect Bluetooth connection
        if (this.bluetoothDevice?.gatt?.connected) {
          await this.bluetoothDevice.gatt.disconnect();
        }
        this.bluetoothDevice = null;
        this.bluetoothCharacteristic = null;
      }
      
      this.connectionType = null;
      console.log('Printer disconnected successfully');
      
    } catch (error) {
      console.error('Error disconnecting from printer:', error);
    }
  }

  // Send command to printer
  private async sendCommand(command: string): Promise<void> {
    if (!this.isConnected()) {
      throw new Error('Printer tidak terhubung');
    }

    const encoder = new TextEncoder();
    const data = encoder.encode(command);
    
    if (this.connectionType === 'serial') {
      if (!this.writer) {
        throw new Error('Serial writer tidak tersedia');
      }
      await this.writer.write(data);
    } else if (this.connectionType === 'bluetooth') {
      if (!this.bluetoothCharacteristic) {
        throw new Error('Bluetooth characteristic tidak tersedia');
      }
      // Split data into chunks if needed (Bluetooth has MTU limits)
      const chunkSize = 20; // Common MTU size for Bluetooth LE
      for (let i = 0; i < data.length; i += chunkSize) {
        const chunk = data.slice(i, i + chunkSize);
        await this.bluetoothCharacteristic.writeValue(chunk);
        // Small delay between chunks to prevent buffer overflow
        if (i + chunkSize < data.length) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }
    }
  }

  // Send text to printer
  private async sendText(text: string): Promise<void> {
    await this.sendCommand(text);
  }

  // Format currency for printing
  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount);
  }

  // Format date for printing
  private formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // Create separator line
  private createSeparator(char: string = '-', length: number = 32): string {
    return char.repeat(length) + this.COMMANDS.FEED_LINE;
  }

  // Pad text to fit printer width (32 characters for 80mm)
  private padText(left: string, right: string, width: number = 32): string {
    const totalLength = left.length + right.length;
    if (totalLength >= width) {
      return left.substring(0, width - right.length) + right;
    }
    const spaces = ' '.repeat(width - totalLength);
    return left + spaces + right;
  }

  // Print transaction receipt
  async printReceipt(data: PrintData): Promise<void> {
    try {
      if (!this.writer) {
        throw new Error('Printer tidak terhubung');
      }

      // Header
      await this.sendCommand(this.COMMANDS.ALIGN_CENTER);
      await this.sendCommand(this.COMMANDS.SIZE_DOUBLE);
      await this.sendCommand(this.COMMANDS.BOLD_ON);
      await this.sendText('BENGKEL MOTOR');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      
      await this.sendCommand(this.COMMANDS.SIZE_NORMAL);
      await this.sendText('Jl. Contoh No. 123');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendText('Telp: (021) 1234567');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendCommand(this.COMMANDS.BOLD_OFF);
      
      await this.sendCommand(this.COMMANDS.ALIGN_LEFT);
      await this.sendText(this.createSeparator('='));

      // Transaction info
      await this.sendCommand(this.COMMANDS.BOLD_ON);
      await this.sendText('STRUK PENJUALAN BARANG');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendCommand(this.COMMANDS.BOLD_OFF);
      
      await this.sendText(this.createSeparator('-'));
      
      await this.sendText(this.padText('No. Transaksi:', data.kode_transaksi));
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      
      await this.sendText(this.padText('Tanggal:', this.formatDate(data.tanggal_transaksi)));
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      
      await this.sendText(this.padText('Pelanggan:', data.pelanggan.nama));
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      
      if (data.pelanggan.no_hp) {
        await this.sendText(this.padText('No. HP:', data.pelanggan.no_hp));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      await this.sendText(this.createSeparator('-'));

      // Items header
      await this.sendCommand(this.COMMANDS.BOLD_ON);
      await this.sendText('BARANG');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendCommand(this.COMMANDS.BOLD_OFF);
      
      await this.sendText(this.createSeparator('-'));

      // Items
      for (const item of data.items) {
        // Item name
        await this.sendText(item.nama_barang);
        await this.sendCommand(this.COMMANDS.FEED_LINE);
        
        // Quantity and price
        const qtyPrice = `${item.jumlah} x ${this.formatCurrency(item.harga_satuan)}`;
        const subtotal = this.formatCurrency(item.subtotal);
        await this.sendText(this.padText(qtyPrice, subtotal));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
        
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }

      await this.sendText(this.createSeparator('-'));

      // Payment details
      await this.sendCommand(this.COMMANDS.BOLD_ON);
      await this.sendText('RINCIAN PEMBAYARAN');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendCommand(this.COMMANDS.BOLD_OFF);
      
      await this.sendText(this.createSeparator('-'));
      
      // Subtotal
      if (data.subtotal_barang) {
        await this.sendText(this.padText('Subtotal:', this.formatCurrency(data.subtotal_barang)));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      // Discount
      if (data.diskon && data.diskon > 0) {
        const discountText = data.diskon_persen ? `Diskon (${data.diskon_persen}%):` : 'Diskon:';
        await this.sendText(this.padText(discountText, `-${this.formatCurrency(data.diskon)}`));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      // Service fee
      if (data.nilai_tarif_layanan && data.nilai_tarif_layanan > 0) {
        await this.sendText(this.padText('Tarif Layanan:', this.formatCurrency(data.nilai_tarif_layanan)));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      // Tax
      if (data.nilai_pajak && data.nilai_pajak > 0) {
        await this.sendText(this.padText('Pajak:', this.formatCurrency(data.nilai_pajak)));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      // Pre-rounded total
      if (data.total_sebelum_bulat && data.total_sebelum_bulat !== data.total_harga) {
        await this.sendText(this.padText('Total Sebelum Bulat:', this.formatCurrency(data.total_sebelum_bulat)));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      // Rounding
      if (data.selisih_pembulatan && data.selisih_pembulatan !== 0) {
        const roundingText = data.selisih_pembulatan > 0 ? 'Pembulatan:' : 'Pembulatan:';
        await this.sendText(this.padText(roundingText, this.formatCurrency(data.selisih_pembulatan)));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }
      
      await this.sendText(this.createSeparator('-'));

      // Total
      await this.sendCommand(this.COMMANDS.BOLD_ON);
      await this.sendCommand(this.COMMANDS.SIZE_DOUBLE);
      const totalText = this.padText('TOTAL:', this.formatCurrency(data.total_harga), 16);
      await this.sendText(totalText);
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendCommand(this.COMMANDS.SIZE_NORMAL);
      await this.sendCommand(this.COMMANDS.BOLD_OFF);
      
      // Payment method
      if (data.metode_bayar) {
        await this.sendText(this.padText('Metode Bayar:', data.metode_bayar.toUpperCase()));
        await this.sendCommand(this.COMMANDS.FEED_LINE);
      }

      await this.sendText(this.createSeparator('='));

      // Status
      await this.sendText(this.padText('Status:', data.status_transaksi.toUpperCase()));
      await this.sendCommand(this.COMMANDS.FEED_LINE);

      // Footer
      await this.sendCommand(this.COMMANDS.ALIGN_CENTER);
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendText('Terima kasih atas kunjungan Anda');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendText('Barang yang sudah dibeli');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      await this.sendText('tidak dapat dikembalikan');
      await this.sendCommand(this.COMMANDS.FEED_LINE);
      
      await this.sendCommand(this.COMMANDS.FEED_LINES);
      
      // Cut paper
      await this.sendCommand(this.COMMANDS.CUT_PAPER);
      
    } catch (error) {
      console.error('Error printing receipt:', error);
      throw error;
    }
  }

  // Check if printer is connected
  isConnected(): boolean {
    return this.port !== null && this.writer !== null;
  }
}

// Export singleton instance
export const thermalPrinter = new ThermalPrinter();

// Export utility functions
export const printUtils = {
  // Check if printing is supported
  isSupported: () => thermalPrinter.isSupported(),
  
  // Get available serial ports
  getAvailablePorts: async (): Promise<SerialPort[]> => {
    try {
      if (!thermalPrinter.isSupported()) {
        return [];
      }
      return await (navigator as any).serial.getPorts();
    } catch (error) {
      console.error('Error getting available ports:', error);
      return [];
    }
  },
  
  // Connect to printer with user-friendly error handling
  connect: async (connectionType?: 'serial' | 'bluetooth'): Promise<{ success: boolean; message: string }> => {
    try {
      await thermalPrinter.connect(connectionType);
      return { success: true, message: 'Berhasil terhubung ke printer' };
    } catch (error: any) {
      let message = 'Gagal terhubung ke printer';
      
      if (error.message.includes('tidak didukung')) {
        if (connectionType === 'bluetooth') {
          message = 'Browser tidak mendukung Web Bluetooth API. Gunakan Chrome/Edge versi terbaru.';
        } else {
          message = 'Browser tidak mendukung Web Serial API. Gunakan Chrome/Edge versi terbaru.';
        }
      } else if (error.name === 'NotFoundError') {
        if (connectionType === 'bluetooth') {
          message = 'Tidak ada perangkat Bluetooth yang dipilih atau ditemukan. Pastikan printer dalam mode pairing.';
        } else {
          message = 'Tidak ada printer serial yang dipilih. Pastikan printer terhubung via USB.';
        }
      } else if (error.name === 'SecurityError') {
        message = 'Akses ditolak. Pastikan menggunakan HTTPS atau localhost.';
      } else if (error.name === 'NetworkError') {
        if (connectionType === 'bluetooth') {
          message = 'Gagal terhubung ke perangkat Bluetooth. Periksa koneksi dan coba lagi.';
        } else {
          message = 'Gagal terhubung ke printer serial. Periksa koneksi USB.';
        }
      }
      
      return { success: false, message };
    }
  },
  
  // Disconnect from printer
  disconnect: async (): Promise<void> => {
    await thermalPrinter.disconnect();
  },
  
  // Print receipt with error handling
  printReceipt: async (data: PrintData): Promise<{ success: boolean; message: string }> => {
    try {
      if (!thermalPrinter.isConnected()) {
        return { success: false, message: 'Printer tidak terhubung' };
      }
      
      await thermalPrinter.printReceipt(data);
      return { success: true, message: 'Struk berhasil dicetak' };
    } catch (error: any) {
      return { success: false, message: error.message || 'Gagal mencetak struk' };
    }
  },
  
  // Check connection status
  isConnected: () => thermalPrinter.isConnected(),
  
  // Check if Serial API is supported
  isSerialSupported: () => thermalPrinter.isSerialSupported(),
  
  // Check if Bluetooth API is supported
  isBluetoothSupported: () => thermalPrinter.isBluetoothSupported(),
};