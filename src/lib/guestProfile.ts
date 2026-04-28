/* ──────────────────────────────────────────────────────────────────────────
 * Persistência guest: salva nome/telefone/endereço e IDs de pedidos no
 * localStorage. Permite checkout sem login e página "Meus pedidos".
 * ────────────────────────────────────────────────────────────────────────── */

const PROFILE_KEY = "fome:guest:profile";
const ORDERS_KEY  = "fome:guest:orders";

export type GuestProfile = {
  name: string;
  phone: string;
  address: string;
  complement?: string;
  /** geocoding cache para o endereço atual */
  lat?: number | null;
  lng?: number | null;
  geocodedFor?: string; // string do endereço associada ao lat/lng
};

export function getGuestProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { name: "", phone: "", address: "", complement: "" };
    return { name: "", phone: "", address: "", complement: "", ...JSON.parse(raw) };
  } catch {
    return { name: "", phone: "", address: "", complement: "" };
  }
}

export function saveGuestProfile(p: Partial<GuestProfile>) {
  const cur = getGuestProfile();
  const next = { ...cur, ...p };
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function clearGuestProfile() {
  try { localStorage.removeItem(PROFILE_KEY); } catch {}
}

/** Lista de pedidos feitos como guest (id + storeSlug). */
export type GuestOrderRef = { id: string; storeSlug: string; code?: string; createdAt: string };

export function getGuestOrderIds(): GuestOrderRef[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

export function pushGuestOrder(ref: GuestOrderRef) {
  const cur = getGuestOrderIds();
  if (cur.find(o => o.id === ref.id)) return;
  const next = [ref, ...cur].slice(0, 100);
  try { localStorage.setItem(ORDERS_KEY, JSON.stringify(next)); } catch {}
}