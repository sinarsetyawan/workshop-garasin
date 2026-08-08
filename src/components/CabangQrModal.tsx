'use client';

import { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import CabangQrPoster from '@/components/CabangQrPoster';
import {
  type CabangQrData,
  generateCabangQrWithLogo,
  downloadCabangQrPoster,
  printCabangQrPoster,
} from '@/lib/cabang-qr';
import { showError } from '@/lib/toast';

interface CabangQrModalProps {
  open: boolean;
  onClose: () => void;
  data: CabangQrData;
}

export default function CabangQrModal({ open, onClose, data }: CabangQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQrDataUrl(null);
      setError(null);
      return;
    }

    const code = data.kodeCabang?.trim();
    if (!code) {
      setError('Kode cabang belum tersedia.');
      setQrDataUrl(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    generateCabangQrWithLogo(code, data.logoUrl)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message || 'Gagal membuat QR code');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, data.kodeCabang, data.logoUrl]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCabangQrPoster(data);
    } catch (e: any) {
      showError(e.message || 'Gagal mengunduh poster');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    if (!qrDataUrl) return;
    printCabangQrPoster(data, qrDataUrl);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel="QR Code Check-in Cabang"
      contentClassName="modal-content max-w-[440px] max-h-[90vh] overflow-y-auto p-0 !p-0"
      footer={
        <div className="flex flex-wrap gap-2 pt-4 px-5 pb-5 border-t border-gray-100">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!qrDataUrl || downloading}
            className="flex-1 min-w-[120px] px-4 py-2.5 text-sm font-semibold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {downloading && (
              <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            )}
            Unduh PNG
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={!qrDataUrl}
            className="flex-1 min-w-[120px] px-4 py-2.5 text-sm font-semibold bg-white text-indigo-700 border border-indigo-200 rounded-xl hover:bg-indigo-50 disabled:opacity-50"
          >
            Cetak
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-800 rounded-xl"
          >
            Tutup
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 px-5">
          <span className="w-8 h-8 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3" />
          <p className="text-sm text-gray-500">Membuat QR code…</p>
        </div>
      ) : error ? (
        <div className="py-10 px-5 text-center">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      ) : qrDataUrl ? (
        <CabangQrPoster data={data} qrDataUrl={qrDataUrl} />
      ) : null}
    </Modal>
  );
}
