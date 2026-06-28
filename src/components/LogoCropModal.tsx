'use client';

import React, { useCallback, useState } from 'react';
import Cropper, { Area } from 'react-easy-crop';

interface LogoCropModalProps {
  /** Data URL gambar mentah yang dipilih user. */
  imageSrc: string;
  onCancel: () => void;
  /** Dipanggil dengan hasil crop sbg WebP base64 (≤25KB). */
  onCropped: (base64Webp: string) => void;
}

const TARGET_BYTES = 25 * 1024;          // target ukuran final
const OUTPUT_SIZES = [384, 320, 256];    // 384 = lebar dot printer thermal
const QUALITIES = [0.85, 0.75, 0.65, 0.55, 0.45];

/** Estimasi byte dari panjang data URL base64. */
function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const len = dataUrl.length - (comma + 1);
  return Math.ceil(len * 3 / 4);
}

interface CompressResult {
  dataUrl: string;
  bytes: number;
  withinTarget: boolean;
}

/**
 * Render area crop ke canvas lalu kompres ke WebP, menurunkan dimensi & quality
 * sampai ≤ TARGET_BYTES. Mengembalikan hasil terkecil yang lolos; bila tidak ada
 * yang lolos, kembalikan kandidat paling kecil dengan withinTarget=false.
 */
async function compressCropped(imageSrc: string, area: Area): Promise<CompressResult> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Gagal memuat gambar'));
    im.src = imageSrc;
  });

  let smallest: CompressResult | null = null;

  for (const size of OUTPUT_SIZES) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak didukung');
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, size, size);

    for (const q of QUALITIES) {
      const dataUrl = canvas.toDataURL('image/webp', q);
      // Browser tanpa dukungan WebP encode → fallback PNG (mime beda).
      if (!dataUrl.startsWith('data:image/webp')) {
        throw new Error('Browser tidak mendukung WebP. Gunakan Chrome/Edge terbaru.');
      }
      const bytes = dataUrlBytes(dataUrl);
      if (!smallest || bytes < smallest.bytes) {
        smallest = { dataUrl, bytes, withinTarget: bytes <= TARGET_BYTES };
      }
      if (bytes <= TARGET_BYTES) {
        return { dataUrl, bytes, withinTarget: true };
      }
    }
  }

  return smallest!;
}

export default function LogoCropModal({ imageSrc, onCancel, onCropped }: LogoCropModalProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaPixels, setAreaPixels] = useState<Area | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setAreaPixels(pixels);
  }, []);

  const handleUse = async () => {
    if (!areaPixels) return;
    setProcessing(true);
    setError(null);
    try {
      const result = await compressCropped(imageSrc, areaPixels);
      if (!result.withinTarget) {
        setError(
          `Ukuran logo ${Math.round(result.bytes / 1024)} KB masih di atas 25 KB. ` +
          'Coba gambar yang lebih sederhana / kontras.',
        );
        return;
      }
      onCropped(result.dataUrl);
    } catch (e: any) {
      setError(e?.message || 'Gagal memproses gambar');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sesuaikan logo"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-md mx-4 rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Sesuaikan Logo</h2>
          <p className="text-xs text-gray-500 mt-0.5">Geser & zoom untuk memilih area (rasio 1:1). Dikompres otomatis ≤25 KB.</p>
        </div>

        <div className="relative w-full h-72 bg-gray-900">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="rect"
            showGrid
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>

        <div className="px-6 py-4 space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500 w-12">Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={e => setZoom(Number(e.target.value))}
              className="flex-1 accent-blue-600"
            />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>

        <div className="border-t border-gray-100 bg-gray-50 px-6 py-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-100 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleUse}
            disabled={processing || !areaPixels}
            className="px-5 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            {processing && <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
            Gunakan
          </button>
        </div>
      </div>
    </div>
  );
}
