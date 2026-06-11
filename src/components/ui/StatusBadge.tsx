'use client';

import {
  STATUS_BADGE_CONFIG,
  STATUS_BADGE_FALLBACK_CLASS,
  type StatusBadgeConfig,
} from '@/lib/constants';

interface StatusBadgeProps {
  status: string;
  /** Default: STATUS_BADGE_CONFIG; pakai config lain per konteks (mis. transaksi). */
  config?: StatusBadgeConfig;
  className?: string;
}

/** Badge status config-driven — menggantikan getStatusBadge() per halaman. */
export default function StatusBadge({
  status,
  config = STATUS_BADGE_CONFIG,
  className = 'px-2 py-1 text-xs font-medium rounded-full',
}: StatusBadgeProps) {
  const entry = config[status];
  return (
    <span className={`${className} ${entry?.className || STATUS_BADGE_FALLBACK_CLASS}`}>
      {entry?.label ?? status}
    </span>
  );
}
