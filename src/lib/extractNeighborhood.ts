/** Heurística pragmática para extrair bairro/cidade de uma string de endereço.
 *  Formato esperado (gerado pelo nosso Cart via ViaCEP):
 *    "Rua X, 123, Bairro, Cidade - UF"
 *  Mas também aceita outros formatos: tenta o penúltimo segmento como bairro
 *  e o último como "Cidade - UF". */

export type ParsedAddress = {
  street: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  uf: string | null;
};

const cache = new Map<string, ParsedAddress>();

export function parseAddress(raw: string | null | undefined): ParsedAddress {
  if (!raw) return { street: null, number: null, neighborhood: null, city: null, uf: null };
  const cached = cache.get(raw);
  if (cached) return cached;

  const parts = raw.split(",").map(p => p.trim()).filter(Boolean);
  let street: string | null = null;
  let number: string | null = null;
  let neighborhood: string | null = null;
  let city: string | null = null;
  let uf: string | null = null;

  if (parts.length) street = parts[0];
  // detecta segmento que é só dígitos como número
  const numIdx = parts.findIndex((p, i) => i > 0 && /^\d+[a-z]?$/i.test(p));
  if (numIdx > 0) number = parts[numIdx];

  // último segmento: "Cidade - UF" ou "Cidade/UF"
  const last = parts[parts.length - 1];
  if (last) {
    const m = last.match(/^(.+?)\s*[-/]\s*([A-Z]{2})$/i);
    if (m) { city = m[1].trim(); uf = m[2].toUpperCase(); }
    else { city = last; }
  }

  // bairro = penúltimo (se houver) e diferente do número
  if (parts.length >= 3) {
    const cand = parts[parts.length - 2];
    if (cand && !/^\d+[a-z]?$/i.test(cand)) neighborhood = cand;
  }

  const out = { street, number, neighborhood, city, uf };
  cache.set(raw, out);
  return out;
}

/** Atalho conveniente: retorna apenas o bairro (ou cidade como fallback). */
export function getNeighborhood(addr: string | null | undefined): string {
  const p = parseAddress(addr);
  return p.neighborhood || p.city || "—";
}