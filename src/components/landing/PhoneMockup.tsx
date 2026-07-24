import {
  BellAlertIcon,
  CheckCircleIcon,
  ClockIcon,
  MapPinIcon,
  QrCodeIcon,
} from '@heroicons/react/24/outline';

/**
 * Bingkai ponsel dari CSS murni (tanpa file gambar) berisi cuplikan aplikasi
 * pelanggan Garasin. Dua varian: kartu antrian live, dan pengingat sparepart.
 */

function ScreenAntrian() {
  return (
    <div className="flex h-full flex-col bg-slate-50">
      <div className="bg-gradient-to-b from-[#293aa1] to-[#135a76] px-4 pb-6 pt-8 text-white">
        <p className="text-[10px] text-blue-200">Bengkel Jaya Motor · Cabang Kemang</p>
        <p className="mt-0.5 text-sm font-semibold">Antrian Anda</p>

        <div className="mt-3 rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/20 backdrop-blur-sm">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[9px] uppercase tracking-widest text-blue-200">Nomor</p>
              <p className="text-3xl font-bold tabular-nums leading-tight">014</p>
            </div>
            <div className="text-right">
              <p className="text-[9px] uppercase tracking-widest text-blue-200">Sisa</p>
              <p className="text-lg font-bold">2 orang</p>
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full w-2/3 rounded-full bg-amber-400" />
          </div>
          <p className="mt-2 flex items-center gap-1 text-[10px] text-blue-100">
            <ClockIcon className="h-3 w-3" aria-hidden="true" />
            Perkiraan dipanggil 18 menit lagi
          </p>
        </div>
      </div>

      <div className="-mt-3 flex-1 space-y-2.5 rounded-t-2xl bg-slate-50 px-4 pt-4">
        {[
          { label: 'Booking dikonfirmasi', time: '08.10', done: true },
          { label: 'Check-in di lokasi', time: '09.02', done: true },
          { label: 'Menunggu giliran', time: 'sekarang', done: false },
        ].map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 shadow-sm"
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                s.done ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'
              }`}
            >
              {s.done ? (
                <CheckCircleIcon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ClockIcon className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span className="flex-1 text-[11px] font-medium text-gray-700">{s.label}</span>
            <span className="text-[10px] text-gray-400">{s.time}</span>
          </div>
        ))}

        <div className="mt-1 flex items-center gap-2 rounded-xl bg-[#293aa1]/5 px-3 py-2.5 ring-1 ring-[#293aa1]/10">
          <MapPinIcon className="h-4 w-4 shrink-0 text-[#293aa1]" aria-hidden="true" />
          <p className="text-[10px] leading-snug text-[#293aa1]">
            Anda bisa tinggalkan lokasi. Kami kabari saat giliran hampir tiba.
          </p>
        </div>
      </div>
    </div>
  );
}

function ScreenReminder() {
  const items = [
    { part: 'Oli mesin', detail: 'Terakhir 4.800 km lalu', status: 'Segera', tone: 'amber' },
    { part: 'Kampas rem depan', detail: 'Sisa perkiraan 1.200 km', status: 'Aman', tone: 'emerald' },
    { part: 'Filter udara', detail: 'Lewat 900 km dari jadwal', status: 'Terlambat', tone: 'rose' },
    { part: 'Aki', detail: 'Diganti 7 bulan lalu', status: 'Aman', tone: 'emerald' },
  ] as const;

  const tones = {
    amber: 'bg-amber-50 text-amber-700 ring-amber-200',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  };

  return (
    <div className="flex h-full flex-col bg-slate-50">
      <div className="bg-gradient-to-b from-[#293aa1] to-[#135a76] px-4 pb-5 pt-8 text-white">
        <p className="flex items-center gap-1.5 text-[10px] text-blue-200">
          <BellAlertIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Pengingat Kendaraan
        </p>
        <p className="mt-1 text-sm font-semibold">Honda Beat · B 1234 XYZ</p>
        <p className="text-[10px] text-blue-200">Odometer 24.800 km</p>
      </div>

      <div className="flex-1 space-y-2 px-4 py-3">
        {items.map((it) => (
          <div key={it.part} className="rounded-xl bg-white px-3 py-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-gray-800">{it.part}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[9px] font-bold ring-1 ${tones[it.tone]}`}
              >
                {it.status}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-gray-500">{it.detail}</p>
          </div>
        ))}

        <button
          type="button"
          disabled
          className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2.5 text-[11px] font-bold text-[#1b2461]"
        >
          <QrCodeIcon className="h-4 w-4" aria-hidden="true" />
          Booking servis sekarang
        </button>
      </div>
    </div>
  );
}

export default function PhoneMockup({
  variant = 'antrian',
  className = '',
}: {
  variant?: 'antrian' | 'reminder';
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-[228px] shrink-0 rounded-[2.2rem] border-[7px] border-slate-800 bg-slate-800 shadow-2xl sm:w-[252px] ${className}`}
    >
      {/* notch */}
      <div className="absolute left-1/2 top-0 z-10 h-4 w-20 -translate-x-1/2 rounded-b-xl bg-slate-800" />
      <div className="h-[460px] overflow-hidden rounded-[1.7rem] sm:h-[500px]">
        {variant === 'antrian' ? <ScreenAntrian /> : <ScreenReminder />}
      </div>
    </div>
  );
}
