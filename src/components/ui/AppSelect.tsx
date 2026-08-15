'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AppSelectOption {
  value: string;
  label: string;
}

interface AppSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AppSelectOption[];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  /** id for label association */
  id?: string;
  'aria-label'?: string;
}

const TRIGGER_CLASS =
  'w-full px-4 py-2.5 bg-indigo-50/50 border border-indigo-100 rounded-xl text-sm font-bold text-indigo-900 focus:bg-white focus:ring-2 focus:ring-indigo-100 transition-all touch-manipulation';

export default function AppSelect({
  value,
  onChange,
  options,
  disabled = false,
  placeholder = '— Pilih —',
  className,
  id,
  'aria-label': ariaLabel,
}: AppSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [position, setPosition] = React.useState<{ top: number; left: number; width: number; maxHeight: number; placement: 'bottom' | 'top' } | null>(null);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label ?? placeholder;

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = React.useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportPadding = 8;
    const gap = 4;
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const preferredMax = 240;
    const placement = spaceBelow >= 120 || spaceBelow >= spaceAbove ? 'bottom' : 'top';
    const maxHeight = Math.max(120, Math.min(preferredMax, placement === 'bottom' ? spaceBelow - gap : spaceAbove - gap));

    setPosition({
      top: placement === 'bottom' ? rect.bottom + gap : rect.top - gap,
      left: rect.left,
      width: rect.width,
      maxHeight,
      placement,
    });
  }, []);

  React.useEffect(() => {
    if (!open) return;

    updatePosition();

    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  React.useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const handleSelect = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  const dropdown = open && mounted && position && typeof document !== 'undefined'
    ? createPortal(
        <>
          <div
            className="fixed inset-0 z-[100]"
            aria-hidden
            onClick={() => setOpen(false)}
          />
          <div
            ref={panelRef}
            role="listbox"
            aria-label={ariaLabel}
            className="fixed z-[101] bg-white border border-gray-200 rounded-xl shadow-lg overflow-y-auto overscroll-contain"
            style={{
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
              top: position.placement === 'bottom' ? position.top : undefined,
              bottom: position.placement === 'top' ? window.innerHeight - position.top : undefined,
            }}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(option.value)}
                  className={cn(
                    'w-full flex items-center gap-2 px-4 py-3 text-left text-sm font-bold transition-colors border-b border-gray-50 last:border-0 touch-manipulation',
                    isSelected ? 'bg-indigo-50 text-indigo-900' : 'text-gray-900 hover:bg-gray-50',
                  )}
                >
                  <Check className={cn('h-4 w-4 shrink-0', isSelected ? 'opacity-100 text-indigo-600' : 'opacity-0')} />
                  <span className="min-w-0 truncate">{option.label}</span>
                </button>
              );
            })}
          </div>
        </>,
        document.body,
      )
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={cn(
          TRIGGER_CLASS,
          'flex items-center justify-between gap-2 text-left',
          disabled && 'cursor-not-allowed opacity-50',
          className,
        )}
      >
        <span className={cn('min-w-0 truncate', !selected && 'text-indigo-400')}>{displayLabel}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 opacity-60 transition-transform', open && 'rotate-180')} />
      </button>
      {dropdown}
    </>
  );
}
