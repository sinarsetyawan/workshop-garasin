'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Judul di header sticky. Tanpa title, beri ariaLabel untuk aksesibilitas. */
  title?: React.ReactNode;
  ariaLabel?: string;
  /** Tambahan class untuk .modal-content (mis. "max-w-2xl max-h-[90vh] overflow-y-auto") */
  contentClassName?: string;
  /** true: tanpa class .modal-content — konten styling sepenuhnya dari contentClassName. */
  bare?: boolean;
  /** Tambahan class untuk overlay (mis. kelas animasi). */
  overlayClassName?: string;
  /** Bungkus children di wrapper scroll internal (overflow di dialog, bukan di dialog langsung). */
  scrollableBody?: boolean;
  /** Class tambahan untuk wrapper scroll saat scrollableBody=true. */
  scrollableBodyClassName?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal aksesibel dengan markup .modal-overlay/.modal-content yang sama
 * dengan pola inline lama — migrasi cukup swap markup, visual tidak berubah.
 */
export default function Modal({
  open,
  onClose,
  title,
  ariaLabel,
  contentClassName,
  bare = false,
  overlayClassName,
  scrollableBody = false,
  scrollableBodyClassName,
  footer,
  children,
}: ModalProps) {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();

  // onClose disimpan di ref agar effect di bawah tidak re-run saat parent
  // mengirim referensi fungsi baru tiap render (memicu autofocus berulang
  // yang melempar fokus ke elemen pertama saat user sedang mengetik).
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Esc untuk menutup + focus trap
  React.useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !contentRef.current) return;
      const focusables = contentRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    // Kunci scroll body selama modal terbuka
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Fokus elemen pertama di dalam modal
    const focusables = contentRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    focusables?.[0]?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className={cn('modal-overlay', overlayClassName)} onClick={onClose}>
      <div
        ref={contentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={!title ? ariaLabel : undefined}
        className={cn(
          !bare && 'modal-content',
          scrollableBody && 'flex flex-col overflow-hidden',
          contentClassName,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="sticky top-0 bg-white pb-4 border-b border-gray-200 mb-4 z-10">
            <div className="flex justify-between items-center">
              <h2 id={titleId} className="text-xl font-bold text-gray-900">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}
        {scrollableBody ? (
          <div className={cn('flex-1 overflow-y-auto overscroll-contain min-h-0', scrollableBodyClassName)}>
            {children}
          </div>
        ) : (
          children
        )}
        {footer}
      </div>
    </div>
  );
}
