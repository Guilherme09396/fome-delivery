import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Order } from "@/types/store";

export type DriverLink = { store_id: string; name: string; phone: string | null; is_active: boolean };

export function useDriverLinks(userId: string | undefined) {
  const [links, setLinks] = useState<DriverLink[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!userId) return;
    (async () => {
      const { data } = await supabase.from("store_drivers").select("store_id,name,phone,is_active").eq("user_id", userId).eq("is_active", true);
      setLinks((data ?? []) as any);
      setLoading(false);
    })();
  }, [userId]);
  return { links, loading };
}

/** Pedidos que o entregador pode operar: disponíveis (ready, sem driver) + os dele (picked_up/on_the_way) */
export function useDriverOrders(userId: string | undefined, storeIds: string[]) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId || !storeIds.length) { setOrders([]); setLoading(false); return; }
    const { data } = await supabase
      .from("orders")
      .select("*")
      .in("store_id", storeIds)
      .in("status", ["ready", "picked_up", "on_the_way"])
      .order("created_at", { ascending: false });
    const filtered = (data ?? []).filter((o: any) =>
      o.status === "ready" ? !o.driver_user_id : o.driver_user_id === userId
    );
    setOrders(filtered as any);
    setLoading(false);
  }, [userId, storeIds.join(",")]);

  useEffect(() => {
    refresh();
    if (!storeIds.length) return;
    const ch = supabase
      .channel(`driver-orders-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [refresh, storeIds.join(",")]);

  return { orders, loading, refresh };
}