import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Mensagens não lidas pelo lojista, agrupadas por order_id. */
export type UnreadByOrder = Record<string, number>;

type Args = {
  storeId: string | undefined;
  /** chamado quando uma mensagem nova de cliente chega (depois do mount inicial). */
  onNewMessage?: (msg: {
    id: string;
    order_id: string;
    content: string;
    created_at: string;
  }) => void;
};

/** Inscreve-se em todas as mensagens de chat da loja em realtime.
 *  Mantém um contador de mensagens não lidas pelo lojista por pedido.
 *  Apenas mensagens onde sender = 'customer' contam como "novas". */
export function useStoreChatNotifications({ storeId, onNewMessage }: Args) {
  const [unread, setUnread] = useState<UnreadByOrder>({});
  const mountedRef = useRef(false);
  const cbRef = useRef(onNewMessage);
  cbRef.current = onNewMessage;

  useEffect(() => {
    if (!storeId) return;
    let cancel = false;

    // Carga inicial: contagem de não lidas do banco
    (async () => {
      const { data } = await supabase
        .from("chat_messages")
        .select("order_id")
        .eq("store_id", storeId)
        .eq("sender", "customer")
        .eq("read_by_store", false);
      if (cancel) return;
      const map: UnreadByOrder = {};
      (data ?? []).forEach((r: any) => { map[r.order_id] = (map[r.order_id] ?? 0) + 1; });
      setUnread(map);
      mountedRef.current = true;
    })();

    const ch = supabase
      .channel(`store-chat-${storeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `store_id=eq.${storeId}` },
        (payload) => {
          const m = payload.new as any;
          if (m.sender !== "customer") return;
          setUnread(u => ({ ...u, [m.order_id]: (u[m.order_id] ?? 0) + 1 }));
          // Só dispara callback de "nova" depois do mount inicial
          if (mountedRef.current) cbRef.current?.({
            id: m.id, order_id: m.order_id, content: m.content, created_at: m.created_at,
          });
        }
      )
      .subscribe();

    return () => { cancel = true; supabase.removeChannel(ch); };
  }, [storeId]);

  /** Marca todas as mensagens de um pedido como lidas pelo lojista (zera badge local). */
  const markRead = async (orderId: string) => {
    setUnread(u => { const n = { ...u }; delete n[orderId]; return n; });
    await supabase
      .from("chat_messages")
      .update({ read_by_store: true })
      .eq("order_id", orderId)
      .eq("sender", "customer")
      .eq("read_by_store", false);
  };

  return { unread, markRead };
}