import { useEffect, useRef } from "react";
import { playSound, primeAudio } from "@/lib/notificationSounds";
import type { Order, OrderStatus, ChatMessage } from "@/types/store";

const STATUS_NOTIF: Partial<Record<OrderStatus, { title: string; body: string }>> = {
  accepted:   { title: "Pedido aceito 🎉",  body: "A loja confirmou seu pedido!" },
  preparing:  { title: "Em preparo 👨‍🍳",   body: "Sua comida já está sendo preparada." },
  ready:      { title: "Pedido pronto",     body: "Aguardando saída para entrega." },
  picked_up:  { title: "Coletado pelo entregador 📦", body: "Seu pedido foi coletado e está em rota." },
  on_the_way: { title: "Saiu para entrega 🛵", body: "O entregador está a caminho!" },
  delivered:  { title: "Entregue ✅",       body: "Bom apetite!" },
  canceled:   { title: "Pedido cancelado",  body: "Seu pedido foi cancelado." },
  rejected:   { title: "Pedido recusado",   body: "A loja não pôde aceitar seu pedido." },
};

function notify(title: string, body: string) {
  try {
    if (typeof window === "undefined") return;
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body, icon: "/placeholder.svg", tag: title });
    }
  } catch {}
}

/** Pede permissão na primeira interação. */
export function ensureNotificationPermission() {
  primeAudio();
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }
}

/** Dispara sons + notificações nas mudanças de status do pedido. */
export function useOrderStatusNotifications(order: Order | null) {
  const last = useRef<OrderStatus | null>(null);
  useEffect(() => {
    if (!order) return;
    if (last.current === null) { last.current = order.status; return; }
    if (order.status !== last.current) {
      const cfg = STATUS_NOTIF[order.status];
      if (cfg) {
        playSound(order.status === "delivered" ? "sino" : "ding", 0.7);
        notify(`${cfg.title} • #${order.code}`, cfg.body);
      }
      last.current = order.status;
    }
  }, [order?.status, order?.code]);
}

/** Dispara som + notificação a cada nova mensagem da loja. */
export function useChatMessageNotifications(messages: ChatMessage[], myRole: "customer" | "store", orderCode?: string) {
  const lastCount = useRef(0);
  useEffect(() => {
    if (messages.length > lastCount.current && lastCount.current > 0) {
      const fresh = messages.slice(lastCount.current);
      const incoming = fresh.filter(m => m.sender !== myRole && m.sender !== "system");
      if (incoming.length) {
        const last = incoming[incoming.length - 1];
        playSound("ding", 0.7);
        const who = last.sender === "store" ? "Loja" : "Cliente";
        notify(`${who}${orderCode ? ` • #${orderCode}` : ""}`, last.content.slice(0, 120));
      }
    }
    lastCount.current = messages.length;
  }, [messages.length, myRole, orderCode]);
}