'use client';

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { setSuperAdminTenantOverride } from '@/lib/api';

interface PerusahaanOption {
  id: number;
  namaPerusahaan: string;
  statusPlatform?: string;
}

interface CabangOption {
  id: number;
  namaCabang: string;
  kodeCabang?: string;
}

interface SuperAdminContextType {
  selectedPerusahaan: PerusahaanOption | null;
  selectedCabang: CabangOption | null;
  selectPerusahaan: (p: PerusahaanOption | null) => void;
  selectCabang: (c: CabangOption | null) => void;
  clearSelection: () => void;
}

const SuperAdminContext = createContext<SuperAdminContextType | undefined>(undefined);

export const useSuperAdmin = () => {
  const ctx = useContext(SuperAdminContext);
  if (!ctx) throw new Error('useSuperAdmin must be used within SuperAdminProvider');
  return ctx;
};

export const SuperAdminProvider = ({ children }: { children: ReactNode }) => {
  const [selectedPerusahaan, setSelectedPerusahaan] = useState<PerusahaanOption | null>(null);
  const [selectedCabang, setSelectedCabang] = useState<CabangOption | null>(null);

  const selectPerusahaan = useCallback((p: PerusahaanOption | null) => {
    setSelectedPerusahaan(p);
    setSelectedCabang(null);
    setSuperAdminTenantOverride(p?.id ?? null, null);
  }, []);

  const selectCabang = useCallback((c: CabangOption | null) => {
    setSelectedCabang(c);
    setSuperAdminTenantOverride(selectedPerusahaan?.id ?? null, c?.id ?? null);
  }, [selectedPerusahaan]);

  const clearSelection = useCallback(() => {
    setSelectedPerusahaan(null);
    setSelectedCabang(null);
    setSuperAdminTenantOverride(null, null);
  }, []);

  return (
    <SuperAdminContext.Provider value={{ selectedPerusahaan, selectedCabang, selectPerusahaan, selectCabang, clearSelection }}>
      {children}
    </SuperAdminContext.Provider>
  );
};

export type { PerusahaanOption, CabangOption };
