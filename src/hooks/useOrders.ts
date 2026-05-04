import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Order, OrderItemRow, OrderStatus, ChatMessage } from "@/types/store";

/** Cliente: acompanhar 1 pedido em realtime */
export function useOrder(orderId: string | undefined) {
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) return;
    let cancel = false;
    (async () => {
      const [{ data: o }, { data: it }] = await Promise.all([
        supabase.from("orders").select("*").eq("id", orderId).maybeSingle(),
        supabase.from("order_items").select("*").eq("order_id", orderId).order("created_at"),
      ]);
      if (cancel) return;
      setOrder((o ?? null) as unknown as Order | null);
      setItems((it ?? []) as unknown as OrderItemRow[]);
      setLoading(false);
    })();
    const ch = supabase
      .channel(`order-${orderId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` },
        (p) => setOrder(p.new as unknown as Order))
      .subscribe();
    return () => { cancel = true; supabase.removeChannel(ch); };
  }, [orderId]);

  return { order, items, loading };
}

/** Loja: lista de pedidos com filtro por status, em realtime */
export function useStoreOrders(storeId: string | undefined, statuses?: OrderStatus[]) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!storeId) return;
    let q = supabase.from("orders").select("*").eq("store_id", storeId).order("created_at", { ascending: false });
    if (statuses && statuses.length) q = q.in("status", statuses);
    const { data } = await q;
    setOrders((data ?? []) as unknown as Order[]);
    setLoading(false);
  }, [storeId, JSON.stringify(statuses)]);

  useEffect(() => {
    refresh();
    if (!storeId) return;
    const ch = supabase
      .channel(`store-orders-${storeId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `store_id=eq.${storeId}` },
        () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [storeId, refresh]);

  return { orders, loading, refresh };
}

/** Chat realtime de um pedido */
export function useOrderChat(orderId: string | undefined) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const channelSuffix = useRef(Math.random().toString(36).slice(2));

  useEffect(() => {
    if (!orderId) {
      setMessages([]);
      setLoading(false);
      return;
    }
    let cancel = false;
    setLoading(true);
    (async () => {
      const { data } = await supabase.from("chat_messages").select("*").eq("order_id", orderId).order("created_at");
      if (cancel) return;
      setMessages((data ?? []) as unknown as ChatMessage[]);
      setLoading(false);
    })();
    const ch = supabase
      .channel(`chat-${orderId}-${channelSuffix.current}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `order_id=eq.${orderId}` },
        (p) => setMessages((m) => [...m, p.new as unknown as ChatMessage]))
      .subscribe();
    return () => { cancel = true; supabase.removeChannel(ch); };
  }, [orderId]);

  return { messages, loading };
}