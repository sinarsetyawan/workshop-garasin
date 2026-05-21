import { toast } from 'sonner';

function sanitize(msg: string): string {
  return (
    msg
      .replace(/\b[1-5]\d{2}\b\s*:?\s*/g, '')
      .replace(/^(Error|Failed|Exception):\s*/i, '')
      .trim() || 'Terjadi kesalahan'
  );
}

export const showSuccess = (msg: string) => toast.success(msg);
export const showError   = (msg: string) => toast.error(sanitize(msg));
export const showWarning = (msg: string) => toast.warning(msg);
export const showInfo    = (msg: string) => toast.info(msg);
