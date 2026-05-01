import type { Order } from "@/types/store";
import { haversineKm, type GeoPoint } from "@/lib/geocoding";
import { getNeighborhood } from "@/lib/extractNeighborhood";

export type OrderCluster = {
  id: string;
  /** Pedidos que compõem o cluster, em ordem sugerida (vizinho mais próximo). */
  orders: Order[];
  neighborhoods: string[];
  /** Centroide estimado (média) — útil pra abrir no mapa. */
  center: GeoPoint | null;
  /** Distância total estimada (km), do depósito → ordem proposta. */
  totalKm: number;
};

const CLUSTER_RADIUS_KM = 1.5;

/** Agrupa pedidos com geo: começa do mais próximo da loja, agrupa todos a < radius.
 *  Pedidos sem geo caem em um cluster por bairro. Algoritmo greedy O(n²) — ok pra centenas. */
export function clusterOrders(orders: Order[], storeGeo: GeoPoint | null): OrderCluster[] {
  const withGeo = orders.filter(o => o.geocode_lat != null && o.geocode_lng != null);
  const noGeo = orders.filter(o => o.geocode_lat == null || o.geocode_lng == null);

  const out: OrderCluster[] = [];
  const used = new Set<string>();

  // Função: distância da loja ao pedido (ou 0 se não temos geo da loja)
  const distFromStore = (o: Order) => {
    if (!storeGeo) return 0;
    return haversineKm(storeGeo, { lat: o.geocode_lat!, lng: o.geocode_lng! });
  };

  // Ordena candidatos pela distância da loja
  const sorted = [...withGeo].sort((a, b) => distFromStore(a) - distFromStore(b));

  for (const seed of sorted) {
    if (used.has(seed.id)) continue;
    const seedPt: GeoPoint = { lat: seed.geocode_lat!, lng: seed.geocode_lng! };
    const group: Order[] = [seed];
    used.add(seed.id);

    // Expande: pega tudo dentro do raio do seed
    for (const cand of sorted) {
      if (used.has(cand.id)) continue;
      const pt: GeoPoint = { lat: cand.geocode_lat!, lng: cand.geocode_lng! };
      if (haversineKm(seedPt, pt) <= CLUSTER_RADIUS_KM) {
        group.push(cand);
        used.add(cand.id);
      }
    }

    // Reordena via vizinho mais próximo a partir da loja (ou do seed)
    const start: GeoPoint = storeGeo ?? seedPt;
    const ordered: Order[] = [];
    let cursor = start;
    let pool = [...group];
    let totalKm = 0;
    while (pool.length) {
      let bestIdx = 0; let bestDist = Infinity;
      pool.forEach((o, i) => {
        const d = haversineKm(cursor, { lat: o.geocode_lat!, lng: o.geocode_lng! });
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      });
      const next = pool.splice(bestIdx, 1)[0];
      ordered.push(next);
      totalKm += bestDist;
      cursor = { lat: next.geocode_lat!, lng: next.geocode_lng! };
    }

    const center = {
      lat: group.reduce((s, o) => s + o.geocode_lat!, 0) / group.length,
      lng: group.reduce((s, o) => s + o.geocode_lng!, 0) / group.length,
    };
    const neighborhoods = Array.from(new Set(ordered.map(o => getNeighborhood(o.delivery_address))));

    out.push({
      id: `geo-${seed.id}`,
      orders: ordered,
      neighborhoods,
      center,
      totalKm,
    });
  }

  // Pedidos sem geo: agrupa por bairro
  const byBairro = new Map<string, Order[]>();
  for (const o of noGeo) {
    const b = getNeighborhood(o.delivery_address);
    if (!byBairro.has(b)) byBairro.set(b, []);
    byBairro.get(b)!.push(o);
  }
  for (const [b, list] of byBairro) {
    out.push({
      id: `bairro-${b}`,
      orders: list,
      neighborhoods: [b],
      center: null,
      totalKm: 0,
    });
  }

  return out;
}