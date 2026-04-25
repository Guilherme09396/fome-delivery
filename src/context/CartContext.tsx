import { createContext, useContext, useState, ReactNode, useMemo, useCallback } from "react";

export type CartItemInput = {
  id: string;
  name: string;
  price: number;
  image_url?: string | null;
};

export type CartLine = CartItemInput & { qty: number; storeId: string; storeSlug: string };

type CartCtx = {
  lines: CartLine[];
  storeId: string | null;
  storeSlug: string | null;
  add: (item: CartItemInput, storeId: string, storeSlug: string) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
};

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);

  const add = useCallback((item: CartItemInput, sid: string, slug: string) => {
    setLines(prev => {
      if (storeId && storeId !== sid) {
        setStoreId(sid); setStoreSlug(slug);
        return [{ ...item, qty: 1, storeId: sid, storeSlug: slug }];
      }
      if (!storeId) { setStoreId(sid); setStoreSlug(slug); }
      const existing = prev.find(l => l.id === item.id);
      if (existing) return prev.map(l => l.id === item.id ? { ...l, qty: l.qty + 1 } : l);
      return [...prev, { ...item, qty: 1, storeId: sid, storeSlug: slug }];
    });
  }, [storeId]);

  const remove = useCallback((id: string) => {
    setLines(prev => {
      const next = prev.filter(l => l.id !== id);
      if (next.length === 0) { setStoreId(null); setStoreSlug(null); }
      return next;
    });
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    if (qty <= 0) return remove(id);
    setLines(prev => prev.map(l => l.id === id ? { ...l, qty } : l));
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
