'use client';

// Modal bersama "Kirim WhatsApp" — dipakai halaman transaksi/penjualan/pembelian/
// refund/retur/antrian. Menampilkan input nomor (bisa diedit / prefilled) dan
// preview pesan (bisa diedit), lalu membuka wa.me.

import { useEffect, useState } from 'react';
import { openWhatsApp, normalizePhone } from '@/lib/whatsapp';
import { WhatsAppIcon, XMarkIcon } from '@/components/Icons';

interface WhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  defaultPhone?: string | null;
  message: string;
  title?: string;
}

export default function WhatsAppModal({ open, onClose, defaultPhone, message, title }: WhatsAppModalProps) {
  const [phone, setPhone] = useState('');
  const [text, setText] = useState('');

  // Sinkronkan state saat modal dibuka / target berganti.
  useEffect(() => {
    if (open) {
      setPhone(defaultPhone || '');
      setText(message);
    }
  }, [open, defaultPhone, message]);

  if (!open) return null;

  const preview = normalizePhone(phone);

  const handleSend = () => {
    openWhatsApp(phone, text);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-green-600 px-6 pt-5 pb-5 flex-shrink-0">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <WhatsAppIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-widest font-semibold text-green-100">
                  Kirim via WhatsApp
                </span>
                <h2 className="text-lg font-bold text-white leading-tight">{title || 'Detail Tagihan'}</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="bg-green-500/50 hover:bg-green-500/80 text-white rounded-full p-1.5 transition-colors"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">
              Nomor WhatsApp
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="cth: 081234567890"
              className="input-field"
            />
            {preview ? (
              <p className="mt-1 text-[11px] text-gray-500">
                Akan dikirim ke <span className="font-mono font-semibold text-green-700">+{preview}</span>
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-amber-600">
                Nomor kosong — WhatsApp akan meminta Anda memilih kontak.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">
              Isi Pesan
            </label>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              rows={12}
              className="input-field font-mono text-xs leading-relaxed resize-y"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 pb-5 pt-3 border-t border-gray-100 flex-shrink-0 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSend}
            disabled={!text.trim()}
            className="flex-1 py-3 rounded-2xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <WhatsAppIcon className="h-4 w-4" />
            Buka WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}
