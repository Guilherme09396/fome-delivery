/* ──────────────────────────────────────────────────────────────────────────
 * Geocoding via Nominatim (OpenStreetMap) — gratuito e sem API key.
 * Política: máx 1 req/segundo, User-Agent identificável.
 * Cacheamos resultados no localStorage pra reduzir requisições.
 * ────────────────────────────────────────────────────────────────────────── */

export type GeoPoint = { lat: number; lng: number };
export type GeoAccuracy = "rooftop" | "street" | "centroid";
export type GeoResult = { point: GeoPoint; accuracy: GeoAccuracy };

const CACHE_KEY = "fome:geo:cache";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const PHOTON_URL = "https://photon.komoot.io/api/";

function readCache(): Record<string, GeoPoint> {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}"); } catch { return {}; }
}
function writeCache(c: Record<string, GeoPoint>) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {}
}

/** Gera variações progressivamente mais simples do endereço para aumentar chance de hit.
 *  Ex: "Rua X, 123, Centro, Cidade - UF" → tenta também sem número, sem bairro, etc. */
function buildQueryVariants(raw: string): string[] {
  const q = raw.trim().replace(/\s+/g, " ");
  const variants = new Set<string>();
  variants.add(q);
  // remove "Brasil" duplicado e adiciona explícito
  const noBr = q.replace(/,?\s*brasil\s*$/i, "").trim();
  variants.add(noBr);
  variants.add(`${noBr}, Brasil`);
  // separa por vírgulas
  const parts = noBr.split(",").map(p => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    // sem número (segundo segmento se for numérico)
    const noNumber = parts.filter(p => !/^\d+[a-z]?$/i.test(p)).join(", ");
    variants.add(noNumber);
    variants.add(`${noNumber}, Brasil`);
    // só rua + cidade/UF (primeiro + últimos 2)
    if (parts.length >= 3) {
      variants.add([parts[0], ...parts.slice(-2)].join(", "));
      variants.add([parts[0], ...parts.slice(-2)].join(", ") + ", Brasil");
      // só cidade/UF
      variants.add(parts.slice(-2).join(", "));
    }
  }
  return Array.from(variants).filter(v => v.length >= 5);
}

async function fetchNominatim(q: string): Promise<GeoPoint | null> {
  const url = `${NOMINATIM_URL}?format=json&limit=1&countrycodes=br&addressdetails=0&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(url, { headers: { "Accept": "application/json", "Accept-Language": "pt-BR" } });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    const p = { lat: Number(data[0].lat), lng: Number(data[0].lon) };
    return Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null;
  } catch { return null; }
}

async function fetchPhoton(q: string): Promise<GeoPoint | null> {
  // Photon (Komoot) — grátis, sem key. NÃO suporta lang=pt (retorna 400).
  // Idiomas suportados: en, de, fr, it. Omitimos o param pra evitar erro.
  const url = `${PHOTON_URL}?limit=1&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(url, { headers: { "Accept": "application/json" } });
    if (!res.ok) return null;
    const data = await res.json();
    const feat = data?.features?.[0];
    if (!feat?.geometry?.coordinates) return null;
    const [lng, lat] = feat.geometry.coordinates;
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat: Number(lat), lng: Number(lng) } : null;
  } catch { return null; }
}

/** Busca lat/lng pra um endereço livre. Retorna null se não encontrar. */
export async function geocodeAddress(address: string): Promise<GeoPoint | null> {
  const q = address.trim();
  if (q.length < 5) return null;
  const cache = readCache();
  const key = q.toLowerCase();
  if (cache[key]) return cache[key];

  const variants = buildQueryVariants(q);
  // Tenta Nominatim em cada variação; se nenhuma der, tenta Photon nas mesmas variações.
  for (const v of variants) {
    const p = await fetchNominatim(v);
    if (p) { cache[key] = p; writeCache(cache); return p; }
  }
  for (const v of variants) {
    const p = await fetchPhoton(v);
    if (p) { cache[key] = p; writeCache(cache); return p; }
  }
  return null;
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

/** Geocoding "estruturado" usando os campos do ViaCEP — muito mais preciso que
 *  string livre. Tenta no Nominatim com `street`, `city`, `state`, `country`,
 *  `postalcode`. Marca a precisão:
 *   - rooftop: encontrou o número exato
 *   - street: encontrou a rua (sem número)
 *   - centroid: caiu pra centro do bairro/cidade
 *
 *  Aceita um AbortSignal opcional para cancelar a requisição (ex: timeout).
 */
export async function geocodeStructured(parts: {
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  uf?: string | null;
}, signal?: AbortSignal): Promise<GeoResult | null> {
  const { cep, street, number, neighborhood, city, uf } = parts;
  // 1) Tenta Nominatim estruturado com número (rooftop)
  if (street && number && city) {
    const u = new URL(NOMINATIM_URL);
    u.searchParams.set("format", "json");
    u.searchParams.set("limit", "1");
    u.searchParams.set("countrycodes", "br");
    u.searchParams.set("addressdetails", "1");
    u.searchParams.set("street", `${number} ${street}`);
    u.searchParams.set("city", city);
    if (uf) u.searchParams.set("state", uf);
    if (cep) u.searchParams.set("postalcode", cep);
    try {
      const res = await fetch(u.toString(), { headers: { "Accept": "application/json", "Accept-Language": "pt-BR" }, signal });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length) {
          const p = { lat: Number(data[0].lat), lng: Number(data[0].lon) };
          if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
            // Heurística: se o resultado bate com a rua e tem house_number → rooftop
            const ad = data[0].address ?? {};
            const matchedHouse = ad.house_number && String(ad.house_number) === String(number);
            return { point: p, accuracy: matchedHouse ? "rooftop" : "street" };
          }
        }
      }
    } catch { /* segue */ }
  }

  // 2) Fallback: rua + bairro + cidade/UF como string livre
  const composed = [street && number ? `${street}, ${number}` : street, neighborhood, city && uf ? `${city} - ${uf}` : city].filter(Boolean).join(", ");
  if (composed.length >= 5) {
    const p = await geocodeAddress(composed);
    if (p) return { point: p, accuracy: number ? "street" : "centroid" };
  }

  // 3) Última tentativa: CEP sozinho via Nominatim
  if (cep) {
    const p = await fetchNominatim(`${cep}, Brasil`);
    if (p) return { point: p, accuracy: "centroid" };
  }
  return null;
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