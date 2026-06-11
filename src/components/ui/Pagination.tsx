'use client';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  /** Jika diisi, tampilkan "(X item)" setelah info halaman. */
  totalItems?: number;
  hasNext: boolean;
  hasPrevious: boolean;
  onPageChange: (page: number) => void;
  prevLabel?: string;
  nextLabel?: string;
}

/** Footer pagination standar — markup sama dengan pola inline lama. */
export default function Pagination({
  currentPage,
  totalPages,
  totalItems,
  hasNext,
  hasPrevious,
  onPageChange,
  prevLabel = '← Prev',
  nextLabel = 'Next →',
}: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
      <p className="text-sm text-gray-600">
        Halaman {currentPage} dari {totalPages}
        {totalItems !== undefined && <> ({totalItems} item)</>}
      </p>
      <div className="flex space-x-2">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={!hasPrevious}
          className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
        >
          {prevLabel}
        </button>
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={!hasNext}
          className="px-3 py-1 text-sm rounded border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}
