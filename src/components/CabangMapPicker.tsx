'use client';

import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Perbaiki ikon marker default Leaflet agar muncul saat di-bundle oleh Next.
L.Icon.Default.mergeOptions({
  iconRetinaUrl: (markerIcon2x as unknown as { src: string }).src ?? (markerIcon2x as unknown as string),
  iconUrl: (markerIcon as unknown as { src: string }).src ?? (markerIcon as unknown as string),
  shadowUrl: (markerShadow as unknown as { src: string }).src ?? (markerShadow as unknown as string),
});

// Pusat default (Jakarta) hanya untuk tampilan awal bila belum ada titik.
const DEFAULT_CENTER: [number, number] = [-6.2, 106.816];
const DEFAULT_ZOOM = 13;

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface Props {
  lat: number | null;
  lng: number | null;
  editable: boolean;
  onChange: (lat: number, lng: number) => void;
  /** Radius geofence check-in (meter). Digambar sebagai lingkaran bila > 0. */
  radius?: number;
}

// Tangkap klik pada peta (hanya saat editable).
function ClickHandler({ editable, onChange }: { editable: boolean; onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      if (editable) onChange(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Recenter peta saat titik berubah dari luar (geolocation / pencarian alamat).
function Recenter({ lat, lng }: { lat: number | null; lng: number | null }) {
  const map = useMap();
  const prev = useRef<string>('');
  useEffect(() => {
    if (lat == null || lng == null) return;
    const key = `${lat},${lng}`;
    if (key === prev.current) return;
    prev.current = key;
    map.setView([lat, lng], Math.max(map.getZoom(), 15));
  }, [lat, lng, map]);
  return null;
}

export default function CabangMapPicker({ lat, lng, editable, onChange, radius = 0 }: Props) {
  const hasPoint = lat != null && lng != null;
  const center: [number, number] = hasPoint ? [lat as number, lng as number] : DEFAULT_CENTER;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  // Pencarian alamat via Nominatim OSM (debounce 500ms).
  useEffect(() => {
    if (!editable) return;
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
          { headers: { 'Accept-Language': 'id' } }
        );
        const data: NominatimResult[] = await res.json();
        setResults(Array.isArray(data) ? data : []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [query, editable]);

  const handlePick = (r: NominatimResult) => {
    setResults([]);
    setQuery(r.display_name);
    onChange(parseFloat(r.lat), parseFloat(r.lon));
  };

  const handleMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange(pos.coords.latitude, pos.coords.longitude);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2">
      {editable && (
        <div className="relative">
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari alamat / nama tempat…"
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
            <button
              type="button"
              onClick={handleMyLocation}
              disabled={locating}
              className="px-3 py-2 text-sm font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap"
            >
              {locating ? 'Mencari…' : '📍 Lokasi saya'}
            </button>
          </div>
          {(searching || results.length > 0) && (
            <ul className="absolute z-[1000] mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-auto">
              {searching && <li className="px-3 py-2 text-xs text-gray-400">Mencari…</li>}
              {results.map((r) => (
                <li key={r.place_id}>
                  <button
                    type="button"
                    onClick={() => handlePick(r)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    {r.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="h-72 w-full overflow-hidden rounded-xl border border-gray-200">
        <MapContainer center={center} zoom={hasPoint ? 15 : DEFAULT_ZOOM} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler editable={editable} onChange={onChange} />
          <Recenter lat={lat} lng={lng} />
          {hasPoint && radius > 0 && (
            <Circle
              center={[lat as number, lng as number]}
              radius={radius}
              pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.12 }}
            />
          )}
          {hasPoint && (
            <Marker
              position={[lat as number, lng as number]}
              draggable={editable}
              eventHandlers={{
                dragend: (e) => {
                  const m = e.target as L.Marker;
                  const p = m.getLatLng();
                  onChange(p.lat, p.lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          {hasPoint
            ? `Koordinat: ${(lat as number).toFixed(6)}, ${(lng as number).toFixed(6)}`
            : editable
              ? 'Klik peta atau cari alamat untuk menandai lokasi'
              : 'Belum ada lokasi ditandai'}
        </span>
      </div>
    </div>
  );
}
