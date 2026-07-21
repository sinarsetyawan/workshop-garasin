'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { IDLE_TIMEOUT_MS, WARNING_DURATION_MS } from '@/lib/idleConfig';

// Durasi dibaca dari env (lihat @/lib/idleConfig) — default 60 menit / 60 detik.
// Di-re-export agar pemanggil lama yang mengimpor dari sini tetap jalan.
export { IDLE_TIMEOUT_MS, WARNING_DURATION_MS };

const ACTIVITY_THROTTLE_MS = 1000; // throttle event aktivitas (1 detik)
const TICK_INTERVAL_MS = 1000; // cek tiap 1 detik
const STORAGE_KEY = 'idle:lastActivity';

const ACTIVITY_EVENTS: string[] = [
  'mousemove',
  'mousedown',
  'keydown',
  'click',
  'scroll',
  'touchstart',
  'visibilitychange',
];

interface UseIdleTimeoutOptions {
  enabled: boolean;
  onTimeout: () => void;
  idleMs?: number;
  warningMs?: number;
}

interface UseIdleTimeoutResult {
  showWarning: boolean;
  countdownSec: number;
  resetIdle: () => void;
  forceLogout: () => void;
}

export function useIdleTimeout({
  enabled,
  onTimeout,
  idleMs = IDLE_TIMEOUT_MS,
  warningMs = WARNING_DURATION_MS,
}: UseIdleTimeoutOptions): UseIdleTimeoutResult {
  const [showWarning, setShowWarning] = useState(false);
  const [countdownSec, setCountdownSec] = useState(Math.ceil(warningMs / 1000));

  const lastActivityRef = useRef<number>(Date.now());
  const lastBroadcastRef = useRef<number>(0);
  const showWarningRef = useRef<boolean>(false);

  // Sinkron state ref dengan state React agar interval callback bisa baca nilai terbaru.
  useEffect(() => {
    showWarningRef.current = showWarning;
  }, [showWarning]);

  // Tulis ke localStorage untuk sinkronisasi multi-tab.
  // Catatan: ini bukan auth secret, hanya timestamp aktivitas — aman untuk localStorage.
  const broadcastActivity = useCallback((ts: number) => {
    if (typeof window === 'undefined') return;
    if (ts - lastBroadcastRef.current < ACTIVITY_THROTTLE_MS) return;
    lastBroadcastRef.current = ts;
    try {
      localStorage.setItem(STORAGE_KEY, String(ts));
    } catch {
      // ignore quota / private mode errors
    }
  }, []);

  const resetIdle = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    if (showWarningRef.current) {
      setShowWarning(false);
      setCountdownSec(Math.ceil(warningMs / 1000));
    }
    broadcastActivity(now);
  }, [broadcastActivity, warningMs]);

  const forceLogout = useCallback(() => {
    setShowWarning(false);
    onTimeout();
  }, [onTimeout]);

  // Pasang event listener aktivitas.
  useEffect(() => {
    if (!enabled) return;

    const handler = () => {
      const now = Date.now();
      // Throttle: hanya proses event kalau > ACTIVITY_THROTTLE_MS dari yang terakhir.
      if (now - lastActivityRef.current < ACTIVITY_THROTTLE_MS && !showWarningRef.current) {
        return;
      }
      // Saat warning aktif, abaikan event mouse/keyboard biasa — user harus klik
      // tombol "Tetap Login" eksplisit untuk reset.
      if (showWarningRef.current) return;
      lastActivityRef.current = now;
      broadcastActivity(now);
    };

    for (const ev of ACTIVITY_EVENTS) {
      window.addEventListener(ev, handler, { passive: true });
    }
    return () => {
      for (const ev of ACTIVITY_EVENTS) {
        window.removeEventListener(ev, handler);
      }
    };
  }, [enabled, broadcastActivity]);

  // Listener storage event untuk sinkronisasi cross-tab.
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      const ts = Number(e.newValue);
      if (Number.isFinite(ts) && ts > lastActivityRef.current) {
        lastActivityRef.current = ts;
        if (showWarningRef.current) {
          setShowWarning(false);
          setCountdownSec(Math.ceil(warningMs / 1000));
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [enabled, warningMs]);

  // Tick interval — cek idle & countdown.
  useEffect(() => {
    if (!enabled) {
      setShowWarning(false);
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastActivityRef.current;

      if (!showWarningRef.current) {
        if (elapsed >= idleMs) {
          setShowWarning(true);
          setCountdownSec(Math.ceil(warningMs / 1000));
        }
        return;
      }

      // Saat warning aktif → hitung mundur.
      const sinceIdle = elapsed - idleMs;
      const remainingMs = warningMs - sinceIdle;
      if (remainingMs <= 0) {
        forceLogout();
        return;
      }
      setCountdownSec(Math.ceil(remainingMs / 1000));
    }, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [enabled, idleMs, warningMs, forceLogout]);

  // Reset state saat hook di-disable (mis. user logout).
  useEffect(() => {
    if (!enabled) {
      setShowWarning(false);
      lastActivityRef.current = Date.now();
    }
  }, [enabled]);

  return { showWarning, countdownSec, resetIdle, forceLogout };
}
