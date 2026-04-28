/* ──────────────────────────────────────────────────────────────────────────
 * Geocoding via Nominatim (OpenStreetMap) — gratuito e sem API key.
 * Política: máx 1 req/segundo, User-Agent identificável.
 * Cacheamos resultados no localStorage pra reduzir requisições.
 * ────────────────────────────────────────────────────────────────────────── */

export type GeoPoint = { lat: number; lng: number };

const CACHE_KEY = "fome:geo:cache";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

function readCache(): Record<string, GeoPoint> {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}"); } catch { return {}; }
}
function writeCache(c: Record<string, GeoPoint>) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {}
}

/** Busca lat/lng pra um endereço livre. Retorna null se não encontrar. */
export async function geocodeAddress(address: string): Promise<GeoPoint | null> {
  const q = address.trim();
  if (q.length < 5) return null;
  const cache = readCache();
  const key = q.toLowerCase();
  if (cache[key]) return cache[key];

  const url = `${NOMINATIM_URL}?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { "Accept": "application/json" },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;
  const point: GeoPoint = { lat: Number(data[0].lat), lng: Number(data[0].lon) };
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;
  cache[key] = point;
  writeCache(cache);
  return point;
}

/** Distância em km entre dois pontos (fórmula de Haversine). */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371; // raio da Terra em km
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type DeliveryZone = {
  id: string;
  store_id: string;
  label: string;
  max_km: number;
  fee: number;
  est_minutes: number;
  position: number;
};

export type ZoneResolution =
  | { ok: true; zone: DeliveryZone; distanceKm: number }
  | { ok: false; reason: "out_of_range"; distanceKm: number };

/** Encontra a zona aplicável dado o conjunto ordenado por max_km. */
export function pickZone(zones: DeliveryZone[], distanceKm: number): ZoneResolution {
  const sorted = [...zones].sort((a, b) => a.max_km - b.max_km);
  const z = sorted.find(z => distanceKm <= z.max_km);
  if (z) return { ok: true, zone: z, distanceKm };
  return { ok: false, reason: "out_of_range", distanceKm };
}