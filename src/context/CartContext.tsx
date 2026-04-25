import { createContext, useContext, useState, ReactNode, useMemo, useCallback } from "react";
import type { MenuItem } from "@/data/restaurants";

export type CartLine = MenuItem & { qty: number; restaurantId: string; note?: string };

type CartCtx = {
  lines: CartLine[];
  restaurantId: string | null;
  add: (item: MenuItem, restaurantId: string) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
};

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  const add = useCallback((item: MenuItem, rid: string) => {
    setLines(prev => {
      if (restaurantId && restaurantId !== rid) {
        setRestaurantId(rid);
        return [{ ...item, qty: 1, restaurantId: rid }];
      }
      if (!restaurantId) setRestaurantId(rid);
      const existing = prev.find(l => l.id === item.id);
      if (existing) return prev.map(l => l.id === item.id ? { ...l, qty: l.qty + 1 } : l);
      return [...prev, { ...item, qty: 1, restaurantId: rid }];
    });
  }, [restaurantId]);

  const remove = useCallback((id: string) => {
    setLines(prev => {
      const next = prev.filter(l => l.id !== id);
      if (next.length === 0) setRestaurantId(null);
      return next;
    });
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    if (qty <= 0) return remove(id);
    setLines(prev => prev.map(l => l.id === id ? { ...l, qty } : l));
  }, [remove]);

  const clear = useCallback(() => { setLines([]); setRestaurantId(null); }, []);

  const { count, subtotal } = useMemo(() => ({
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
  }), [lines]);

  return <Ctx.Provider value={{ lines, restaurantId, add, remove, setQty, clear, count, subtotal }}>{children}</Ctx.Provider>;
}

export const useCart = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart must be used within CartProvider");
  return v;
};
