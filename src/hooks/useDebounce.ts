import { useState, useEffect, useRef } from 'react';

/**
 * Custom hook untuk debounce value dengan delay tertentu
 * Berguna untuk mencegah spam API calls saat user melakukan perubahan berulang kali dengan cepat
 * 
 * @param value - Nilai yang akan di-debounce
 * @param delay - Delay dalam milliseconds (default: 500ms)
 * @returns Debounced value
 */
export function useDebounce<T>(value: T, delay: number = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    // Set timeout untuk update debounced value
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    // Cleanup timeout jika value berubah sebelum delay selesai
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Custom hook untuk debounce callback function
 * Berguna untuk debounce API calls atau operasi expensive lainnya
 * 
 * @param callback - Function yang akan di-debounce
 * @param delay - Delay dalam milliseconds (default: 500ms)
 * @returns Debounced callback function
 */
export function useDebouncedCallback<T extends (...args: any[]) => any>(
  callback: T,
  delay: number = 500
): T {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const debouncedCallback = ((...args: Parameters<T>) => {
    // Clear timeout sebelumnya jika ada
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set timeout baru
    timeoutRef.current = setTimeout(() => {
      callback(...args);
    }, delay);
  }) as T;

  // Cleanup timeout saat component unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return debouncedCallback;
}

/**
 * Custom hook untuk quantity update dengan debounce dan loading state
 * Khusus untuk handle update quantity barang dengan API call
 * 
 * @param updateFunction - Function untuk update quantity ke API
 * @param delay - Delay dalam milliseconds (default: 300ms)
 * @returns Object dengan debouncedUpdate function dan loading state
 */
export function useQuantityDebounce(
  updateFunction: (id: number, quantity: number) => Promise<void>,
  delay: number = 300
) {
  const [isLoading, setIsLoading] = useState(false);
  const [pendingUpdates, setPendingUpdates] = useState<Map<number, number>>(new Map());
  const timeoutRef = useRef<Map<number, NodeJS.Timeout>>(new Map());

  const debouncedUpdate = (id: number, quantity: number) => {
    // Update pending updates
    setPendingUpdates(prev => new Map(prev.set(id, quantity)));

    // Clear existing timeout untuk item ini
    const existingTimeout = timeoutRef.current.get(id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    // Set loading state
    setIsLoading(true);

    // Set new timeout
    const newTimeout = setTimeout(async () => {
      try {
        await updateFunction(id, quantity);
        
        // Remove dari pending updates setelah berhasil
        setPendingUpdates(prev => {
          const newMap = new Map(prev);
          newMap.delete(id);
          return newMap;
        });
        
        // Remove timeout reference
        timeoutRef.current.delete(id);
        
        // Set loading false jika tidak ada pending updates lagi
        setPendingUpdates(current => {
          if (current.size === 0) {
            setIsLoading(false);
          }
          return current;
        });
      } catch (error) {
        console.error('Error updating quantity:', error);
        
        // Remove dari pending updates meski gagal
        setPendingUpdates(prev => {
          const newMap = new Map(prev);
          newMap.delete(id);
          return newMap;
        });
        
        // Remove timeout reference
        timeoutRef.current.delete(id);
        
        // Set loading false
        setIsLoading(false);
      }
    }, delay);

    timeoutRef.current.set(id, newTimeout);
  };

  // Cleanup semua timeouts saat component unmount
  useEffect(() => {
    return () => {
      timeoutRef.current.forEach(timeout => clearTimeout(timeout));
      timeoutRef.current.clear();
    };
  }, []);

  return {
    debouncedUpdate,
    isLoading,
    pendingUpdates,
    hasPendingUpdate: (id: number) => pendingUpdates.has(id)
  };
}