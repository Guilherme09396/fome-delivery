import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, ChefHat, Bike, PackageCheck, Home, Clock, XCircle, MessageSquare, Package } from "lucide-react";
import { useStoreBySlug } from "@/hooks/useStore";
import { useOrder } from "@/hooks/useOrders";
import { applyStoreTheme, resetTheme } from "@/lib/applyStoreTheme";
import { formatBRL, ORDER_STATUS_LABEL, PAYMENT_LABEL, type OrderStatus } from "@/types/store";
import OrderRatingForm from "@/components/delivery/OrderRatingForm";
import { useOrderStatusNotifications, ensureNotificationPermission, useChatMessageNotifications } from "@/hooks/useCustomerNotifications";
import { useOrderChat } from "@/hooks/useOrders";
import { BellRing } from "lucide-react";


const FLOW: { status: OrderStatus; label: string; desc: string; Icon: any }[] = [
  { status: "pending",   label: "Aguardando aceite", desc: "A loja recebeu seu pedido", Icon: Clock },
  { status: "accepted",  label: "Pedido aceito",     desc: "A loja confirmou seu pedido", Icon: Check },
  { status: "preparing", label: "Em preparo",        desc: "Sendo preparado com carinho", Icon: ChefHat },
  { status: "picked_up", label: "Coletado pelo entregador", desc: "O entregador pegou seu pedido", Icon: Package },
  { status: "on_the_way",label: "Saiu para entrega", desc: "O entregador está a caminho", Icon: Bike },
  { status: "delivered", label: "Entregue",          desc: "Bom apetite! 🍽️", Icon: PackageCheck },
];

export default function OrderTracking() {
  const { id, slug } = useParams();
  const { store } = useStoreBySlug(slug);
  const { order, items, loading } = useOrder(id);
  const { messages } = useOrderChat(id);
  useOrderStatusNotifications(order);
  useChatMessageNotifications(messages, "customer", order?.code);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );
  const enableNotifs = () => {
    ensureNotificationPermission();
    setTimeout(() => {
      if ("Notification" in window) setNotifPerm(Notification.permission);
    }, 300);
  };

  useEffect(() => { if (store) applyStoreTheme(store); return () => { resetTheme(); }; }, [store]);

  const stepIndex = useMemo(() => {
    if (!order) return 0;
    const idx = FLOW.findIndex(s => s.status === order.status);
    if (order.status === "ready") return 2; // ready conta como preparo concluído pré-coleta
    return idx >= 0 ? idx : 0;
  }, [order]);

  const homeHref = slug ? `/loja/${slug}` : "/";
  const isCanceled = order?.status === "canceled" || order?.status === "rejected";

  if (loading) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;
  if (!order) return (
    <div className="min-h-screen grid place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Pedido não encontrado</h1>
        <p className="text-muted-foreground mt-2">Pode ter sido cancelado ou você não tem acesso.</p>
        <Link to={homeHref} className="inline-flex mt-6 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-6 h-12 font-semibold shadow-glow">Voltar</Link>
      </div>
    </div>
  );

  const eta = order.estimated_minutes ?? 30;
  const headline = isCanceled
    ? ORDER_STATUS_LABEL[order.status]
    : order.status === "delivered" ? "Entregue!" : `~${eta} min`;

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center justify-between">
          <h1 className="font-semibold">Pedido #{order.code}</h1>
          <Link to={homeHref} className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"><Home className="h-4 w-4" />Voltar</Link>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-8 space-y-6">
        {notifPerm !== "granted" && notifPerm !== "unsupported" && (
          <button onClick={enableNotifs} className="w-full rounded-2xl bg-primary/10 border border-primary/30 hover:bg-primary/15 transition p-4 flex items-center gap-3 text-left">
            <div className="h-10 w-10 grid place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow"><BellRing className="h-5 w-5" /></div>
            <div className="flex-1">
              <p className="font-semibold text-sm">Ativar notificações</p>
              <p className="text-xs text-muted-foreground">Avisamos a cada etapa do pedido e quando a loja te enviar mensagem.</p>
            </div>
            <span className="text-xs font-semibold text-primary">Ativar</span>
          </button>
        )}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-card border border-border shadow-card p-6 animate-fade-up">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-gradient-primary opacity-20 blur-3xl" />
          <p className="text-xs uppercase tracking-widest text-primary">{store?.name ?? "Pedido"}</p>
          <h2 className="text-3xl md:text-4xl font-bold mt-1 tracking-tight">
            {!isCanceled && order.status !== "delivered" && "Chega em "}
            <span className={isCanceled ? "text-destructive" : "text-gradient"}>{headline}</span>
          </h2>
          <p className="text-muted-foreground mt-2">
            {isCanceled ? (order.cancel_reason ?? "Pedido finalizado sem entrega.") : FLOW[stepIndex].desc}
          </p>
        </div>

        {!isCanceled && (
          <div className="rounded-3xl bg-card border border-border p-6">
            <ol className="space-y-5">
              {FLOW.map((s, i) => {
                const done = i < stepIndex; const active = i === stepIndex; const Icon = s.Icon;
                return (
                  <li key={s.status} className="flex items-start gap-4">
                    <div className="relative flex flex-col items-center">
                      <div className={`grid h-10 w-10 place-items-center rounded-full transition-all ${done ? "bg-success text-background" : active ? "bg-gradient-primary text-primary-foreground shadow-glow" : "bg-secondary text-muted-foreground"}`}>
                        {done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                      </div>
                      {i < FLOW.length - 1 && <div className={`w-0.5 flex-1 mt-1 ${done ? "bg-success" : "bg-border"}`} style={{ minHeight: 28 }} />}
                    </div>
                    <div className="pb-2 flex-1">
                      <p className={`font-semibold ${active ? "text-foreground" : done ? "text-muted-foreground" : "text-muted-foreground/60"}`}>
                        {s.label}{active && <span className="inline-block ml-2 h-2 w-2 rounded-full bg-primary animate-pulse-dot" />}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {isCanceled && (
          <div className="rounded-3xl bg-card border border-destructive/30 p-6 text-center">
            <XCircle className="h-10 w-10 text-destructive mx-auto" />
            <p className="mt-3 font-semibold">{ORDER_STATUS_LABEL[order.status]}</p>
            {order.cancel_reason && <p className="text-sm text-muted-foreground mt-1">{order.cancel_reason}</p>}
          </div>
        )}

        {/* Chat — abre em página dedicada */}
        <Link
          to={`/loja/${slug}/order/${order.id}/chat`}
          className="w-full rounded-3xl bg-card border border-border hover:border-primary/60 p-5 flex items-center justify-between transition group"
        >
          <div className="flex items-center gap-3 text-left">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold">Falar com a loja</p>
              <p className="text-xs text-muted-foreground">Tire dúvidas ou ajuste detalhes do pedido</p>
            </div>
          </div>
          <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition">Abrir conversa →</span>
        </Link>

        {order.driver_user_id && (order.status === "picked_up" || order.status === "on_the_way") && (
          <Link
            to={`/loja/${slug}/order/${order.id}/chat?with=driver`}
            className="w-full rounded-3xl bg-card border border-border hover:border-primary/60 p-5 flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow">
                <Bike className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold">Falar com o entregador</p>
                <p className="text-xs text-muted-foreground">Combine detalhes da entrega</p>
              </div>
            </div>
            <span className="text-xs text-primary opacity-0 group-hover:opacity-100 transition">Abrir conversa →</span>
          </Link>
        )}

        {order.status === "delivered" && !order.rating_done && (
          <OrderRatingForm order={order} />
        )}

        {/* Resumo */}
        <div className="rounded-3xl bg-card border border-border p-6">
          <p className="font-semibold mb-3">Resumo do pedido</p>
          <ul className="space-y-2 text-sm">
            {items.map(it => (
              <li key={it.id} className="flex items-center justify-between">
                <span>{it.quantity}× {it.name}</span>
                <span className="text-muted-foreground">{formatBRL(it.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-border mt-4 pt-3 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatBRL(order.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Taxa de entrega</span><span>{Number(order.delivery_fee) === 0 ? "Grátis" : formatBRL(order.delivery_fee)}</span></div>
            {Number(order.discount) > 0 && <div className="flex justify-between text-success"><span>Desconto</span><span>-{formatBRL(order.discount)}</span></div>}
            <div className="flex justify-between font-semibold pt-2 border-t border-border mt-2">
              <span>Total</span><span className="text-gradient">{formatBRL(order.total)}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Pagamento: {PAYMENT_LABEL[order.payment_method]}{order.change_for ? ` • Troco para ${formatBRL(order.change_for)}` : ""}</p>
          </div>
        </div>
      </div>
    </div>
  );
}