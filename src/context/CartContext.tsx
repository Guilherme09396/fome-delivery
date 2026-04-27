import { createContext, useContext, useState, ReactNode, useMemo, useCallback } from "react";
import type { SelectedModifier } from "@/types/store";

export type CartItemInput = {
  id: string;
  name: string;
  price: number;
  image_url?: string | null;
  modifiers?: SelectedModifier[];
  notes?: string;
  /** preço unitário FINAL (base + modificadores). Se omitido, usa price. */
  unitPrice?: number;
  qty?: number;
};

export type CartLine = {
  /** chave única da LINHA do carrinho (item + combinação de modificadores). */
  lineKey: string;
  id: string;
  name: string;
  price: number;            // preço unitário final (base + modificadores)
  basePrice: number;        // preço base do item (sem modificadores)
  image_url?: string | null;
  modifiers: SelectedModifier[];
  notes: string;
  qty: number;
  storeId: string;
  storeSlug: string;
};

type CartCtx = {
  lines: CartLine[];
  storeId: string | null;
  storeSlug: string | null;
  add: (item: CartItemInput, storeId: string, storeSlug: string) => void;
  remove: (lineKey: string) => void;
  setQty: (lineKey: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
};

const Ctx = createContext<CartCtx | null>(null);

function buildLineKey(itemId: string, modifiers: SelectedModifier[], notes: string) {
  const sig = modifiers.map(m => m.modifier_id).sort().join(",");
  return `${itemId}__${sig}__${notes.trim().toLowerCase()}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);

  const add = useCallback((item: CartItemInput, sid: string, slug: string) => {
    const modifiers = item.modifiers ?? [];
    const notes = item.notes ?? "";
    const unit = item.unitPrice ?? item.price;
    const addQty = item.qty ?? 1;
    const lineKey = buildLineKey(item.id, modifiers, notes);

    setLines(prev => {
      if (storeId && storeId !== sid) {
        setStoreId(sid); setStoreSlug(slug);
        return [{
          lineKey, id: item.id, name: item.name, price: unit, basePrice: item.price,
          image_url: item.image_url ?? null, modifiers, notes, qty: addQty,
          storeId: sid, storeSlug: slug,
        }];
      }
      if (!storeId) { setStoreId(sid); setStoreSlug(slug); }
      const existing = prev.find(l => l.lineKey === lineKey);
      if (existing) return prev.map(l => l.lineKey === lineKey ? { ...l, qty: l.qty + addQty } : l);
      return [...prev, {
        lineKey, id: item.id, name: item.name, price: unit, basePrice: item.price,
        image_url: item.image_url ?? null, modifiers, notes, qty: addQty,
        storeId: sid, storeSlug: slug,
      }];
    });
  }, [storeId]);

  const remove = useCallback((lineKey: string) => {
    setLines(prev => {
      const next = prev.filter(l => l.lineKey !== lineKey);
      if (next.length === 0) { setStoreId(null); setStoreSlug(null); }
      return next;
    });
  }, []);

  const setQty = useCallback((lineKey: string, qty: number) => {
    if (qty <= 0) return remove(lineKey);
    setLines(prev => prev.map(l => l.lineKey === lineKey ? { ...l, qty } : l));
  }, [remove]);

  const clear = useCallback(() => { setLines([]); setStoreId(null); setStoreSlug(null); }, []);

  const { count, subtotal } = useMemo(() => ({
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
  }), [lines]);

  return <Ctx.Provider value={{ lines, storeId, storeSlug, add, remove, setQty, clear, count, subtotal }}>{children}</Ctx.Provider>;
}

export const useCart = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart must be used within CartProvider");
  return v;
};
