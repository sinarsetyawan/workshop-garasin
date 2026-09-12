'use client';

import { useEffect, useState } from 'react';
import { supplierApi } from '@/lib/api';
import { useDebounce } from '@/hooks/useDebounce';
import type { SupplierRef } from '@/types/barang';
import { XMarkIcon } from '@/components/Icons';

interface SupplierSearchSelectProps {
  value: string;
  onChange: (supplierId: string) => void;
  selectedLabel?: string;
  disabled?: boolean;
  placeholder?: string;
}

export default function SupplierSearchSelect({
  value,
  onChange,
  selectedLabel,
  disabled = false,
  placeholder = 'Cari nama atau kode supplier…',
}: SupplierSearchSelectProps) {
  const [searchInput, setSearchInput] = useState('');
  const [options, setOptions] = useState<SupplierRef[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [pickedLabel, setPickedLabel] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchInput, 500);

  const displayLabel = pickedLabel ?? selectedLabel ?? '';

  useEffect(() => {
    if (!value) {
      setPickedLabel(null);
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await supplierApi.getAll({
          search: debouncedSearch,
          page: 1,
          perPage: 20,
          status: '1',
        });
        if (!cancelled && res.status) {
          setOptions(res.data?.data ?? []);
        }
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [debouncedSearch, open]);

  const handleSelect = (supplier: SupplierRef) => {
    setPickedLabel(supplier.namaSupplier);
    onChange(String(supplier.id));
    setSearchInput('');
    setOpen(false);
  };

  const handleClear = () => {
    onChange('');
    setPickedLabel(null);
    setSearchInput('');
    setOpen(false);
  };

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm font-medium text-blue-800 truncate min-w-0">
          {displayLabel || `Supplier #${value}`}
        </p>
        {!disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="p-1 text-blue-500 hover:text-red-500 shrink-0"
            title="Hapus supplier"
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        disabled={disabled}
        value={searchInput}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setSearchInput(e.target.value);
          setOpen(true);
        }}
        className="input-field"
        placeholder={placeholder}
      />
      {open && !disabled && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto">
            {loading ? (
              <p className="px-3 py-3 text-sm text-gray-500">Memuat…</p>
            ) : options.length === 0 ? (
              <p className="px-3 py-3 text-sm text-gray-500">Supplier tidak ditemukan</p>
            ) : (
              options.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelect(s)}
                  className="w-full text-left px-3 py-2.5 hover:bg-blue-50 transition-colors border-b border-gray-50 last:border-0 text-sm text-gray-900"
                >
                  {s.kodeSupplier && (
                    <span className="font-mono text-xs text-gray-500 mr-2">{s.kodeSupplier}</span>
                  )}
                  {s.namaSupplier}
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
