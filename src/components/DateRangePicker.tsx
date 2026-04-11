'use client';

import React from 'react';
import DatePicker from 'react-datepicker';
import { CalendarIcon, XMarkIcon } from '@/components/Icons';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface DateRangePickerProps {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  onChange: (start: string, end: string) => void;
  className?: string;
}

export default function DateRangePicker({ startDate, endDate, onChange, className }: DateRangePickerProps) {
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;

  const handleStartChange = (date: Date | null) => {
    const formattedDate = date ? format(date, 'yyyy-MM-dd') : '';
    onChange(formattedDate, endDate);
  };

  const handleEndChange = (date: Date | null) => {
    const formattedDate = date ? format(date, 'yyyy-MM-dd') : '';
    onChange(startDate, formattedDate);
  };

  const clearFilters = () => {
    onChange('', '');
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative flex-1">
        <label className="absolute -top-2 left-2 px-1 bg-white text-[10px] font-semibold text-gray-500 z-10 uppercase tracking-wider">
          Dari
        </label>
        <div className="relative group">
          <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
          <DatePicker
            selected={start}
            onChange={handleStartChange}
            selectsStart
            startDate={start}
            endDate={end}
            placeholderText="Pilih Tanggal Mulai"
            dateFormat="dd/MM/yyyy"
            className="input-field pl-10 text-xs md:text-sm w-full bg-white border-gray-200 hover:border-blue-400 focus:border-blue-500 transition-all shadow-sm"
          />
        </div>
      </div>

      <div className="text-gray-400 font-medium">
        <div className="h-[1px] w-3 bg-gray-300"></div>
      </div>

      <div className="relative flex-1">
        <label className="absolute -top-2 left-2 px-1 bg-white text-[10px] font-semibold text-gray-500 z-10 uppercase tracking-wider">
          Hingga
        </label>
        <div className="relative group">
          <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
          <DatePicker
            selected={end}
            onChange={handleEndChange}
            selectsEnd
            startDate={start}
            endDate={end}
            minDate={start || undefined}
            placeholderText="Pilih Tanggal Selesai"
            dateFormat="dd/MM/yyyy"
            className="input-field pl-10 text-xs md:text-sm w-full bg-white border-gray-200 hover:border-blue-400 focus:border-blue-500 transition-all shadow-sm"
          />
        </div>
      </div>

      {(startDate || endDate) && (
        <button
          onClick={clearFilters}
          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all shrink-0"
          title="Hapus Filter Tanggal"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
