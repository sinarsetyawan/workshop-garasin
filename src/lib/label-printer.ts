// Label QR Barang — cetak ke thermal printer 80/88mm via dialog print browser.
// Mengikuti pola printReceiptHTML() di thermal-printer.ts: buka window baru,
// inject HTML, lalu window.print().

import QRCode from 'qrcode';

export interface LabelItem {
  kodeBarang: string;
  namaBarang: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Cetak label QR untuk daftar barang. Tiap barang dicetak sebanyak
 * `copiesPerItem` lembar. Tiap label = QR (encode kodeBarang) + kode + nama,
 * lebar 80mm, dengan page-break antar label agar mudah dipotong.
 */
export async function printBarangLabels(
  items: LabelItem[],
  copiesPerItem: number,
): Promise<void> {
  const copies = Math.max(1, Math.floor(copiesPerItem || 1));
  const valid = items.filter(it => it.kodeBarang);
  if (valid.length === 0) {
    throw new Error('Tidak ada barang dengan kode untuk dicetak.');
  }

  // Generate QR data URL per kode unik (hindari render ulang untuk salinan).
  const qrByKode = new Map<string, string>();
  for (const it of valid) {
    if (!qrByKode.has(it.kodeBarang)) {
      const url = await QRCode.toDataURL(it.kodeBarang, {
        margin: 1,
        width: 240,
        errorCorrectionLevel: 'M',
      });
      qrByKode.set(it.kodeBarang, url);
    }
  }

  const labels: string[] = [];
  for (const it of valid) {
    const qr = qrByKode.get(it.kodeBarang)!;
    const block = `
      <div class="label">
        <img class="qr" src="${qr}" alt="QR ${escapeHtml(it.kodeBarang)}" />
        <div class="kode">${escapeHtml(it.kodeBarang)}</div>
        <div class="nama">${escapeHtml(it.namaBarang || '')}</div>
      </div>`;
    for (let c = 0; c < copies; c++) labels.push(block);
  }

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Label Barang</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Share Tech Mono', 'Courier New', monospace;
      background: #f0f0f0;
      padding: 16px;
    }
    .label {
      width: 80mm;
      background: #fff;
      margin: 0 auto 8px;
      padding: 4mm 3mm;
      text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      page-break-after: always;
      break-after: page;
    }
    .label:last-child { page-break-after: auto; break-after: auto; }
    .qr { width: 28mm; height: 28mm; display: block; margin: 0 auto 1.5mm; }
    .kode { font-size: 14px; font-weight: 700; letter-spacing: 1px; }
    .nama {
      font-size: 11px;
      margin-top: 1mm;
      word-break: break-word;
      line-height: 1.2;
    }
    @page { margin: 0; }
    @media print {
      body { background: transparent; padding: 0; }
      .label { box-shadow: none; margin: 0 auto; }
    }
  </style>
</head>
<body>
  ${labels.join('\n')}
  <script>
    window.onload = () => { window.print(); };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=400,height=700');
  if (!win) {
    alert('Popup diblokir browser. Izinkan popup untuk halaman ini agar bisa mencetak.');
    return;
  }
  win.document.write(html);
  win.document.close();
}
