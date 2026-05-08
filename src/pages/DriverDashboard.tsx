import { useEffect, useMemo, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { Bike, MapPin, Phone, Package, LogOut, CheckCircle2, Navigation, MessageSquare, Undo2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDriverLinks, useDriverOrders } from "@/hooks/useDriver";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatBRL, ORDER_STATUS_LABEL, type Order, type OrderStatus } from "@/types/store";

export default function DriverDashboard() {
  const { user, loading: lauth, signOut } = useAuth();
  const { links, loading: lLinks } = useDriverLinks(user?.id);
  const storeIds = useMemo(() => links.map(l => l.store_id), [links]);
  const { orders, refresh } = useDriverOrders(user?.id, storeIds);
  const [tab, setTab] = useState<"available" | "mine">("available");

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  if (lauth) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;
  if (!user) return <Navigate to="/entregador/login" replace />;

  const available = orders.filter(o => o.status === "ready");
  const mine = orders.filter(o => o.driver_user_id === user.id && o.status !== "ready");

  const claim = async (o: Order) => {
    const { error } = await supabase.from("orders").update({
      driver_user_id: user.id,
      status: "picked_up" as OrderStatus,
      picked_up_at: new Date().toISOString(),
    }).eq("id", o.id).eq("status", "ready");
    if (error) return toast.error(error.message);
    toast.success(`Pedido #${o.code} coletado!`);
    refresh();
    setTab("mine");
  };

  const giveUp = async (o: Order) => {
    if (!confirm(`Liberar o pedido #${o.code} para outro entregador?`)) return;
    const { error } = await supabase.from("orders").update({
      driver_user_id: null,
      status: "ready" as OrderStatus,
      picked_up_at: null,
    }).eq("id", o.id).eq("driver_user_id", user.id);
    if (error) return toast.error(error.message);
    toast.success("Pedido liberado.");
    refresh();
    setTab("available");
  };

  const setStatus = async (o: Order, status: OrderStatus) => {
    const { error } = await supabase.from("orders").update({ status }).eq("id", o.id);
    if (error) return toast.error(error.message);
    refresh();
  };

  const list = tab === "available" ? available : mine;

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-3xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
              <Bike className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Entregador</p>
              <h1 className="font-semibold text-sm truncate">{links[0]?.name ?? "Olá!"}</h1>
            </div>
          </div>
          <button onClick={signOut} className="grid h-9 w-9 place-items-center rounded-full bg-card border border-border" title="Sair">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-auto max-w-3xl px-4 pb-3 flex gap-2">
          <button onClick={() => setTab("available")} className={`flex-1 h-10 rounded-full text-sm font-semibold transition ${tab === "available" ? "bg-gradient-primary text-primary-foreground shadow-glow" : "bg-card border border-border"}`}>
            Disponíveis ({available.length})
          </button>
          <button onClick={() => setTab("mine")} className={`flex-1 h-10 rounded-full text-sm font-semibold transition ${tab === "mine" ? "bg-gradient-primary text-primary-foreground shadow-glow" : "bg-card border border-border"}`}>
            Minhas rotas ({mine.length})
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4 space-y-3">
        {lLinks ? (
          <p className="text-center text-sm text-muted-foreground py-10">Carregando…</p>
        ) : !links.length ? (
          <div className="rounded-2xl border border-warning/40 bg-warning/5 p-6 text-center text-sm">
            <Package className="h-8 w-8 mx-auto text-warning mb-2" />
            <p className="font-semibold">Você ainda não está vinculado a nenhuma loja.</p>
            <p className="text-muted-foreground mt-1">Peça à loja para te cadastrar como entregador.</p>
          </div>
        ) : list.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-10 italic">— sem pedidos {tab === "available" ? "disponíveis" : "em rota"} —</p>
        ) : (
          list.map(o => (
            <div key={o.id} className="rounded-2xl bg-card border border-border p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-primary font-bold">#{o.code}</p>
                  <p className="font-semibold truncate">{o.customer_name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{ORDER_STATUS_LABEL[o.status]}</p>
                </div>
                <p className="font-bold text-right shrink-0">{formatBRL(o.total)}</p>
              </div>
              <div className="space-y-1.5 text-sm">
                <p className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span className="min-w-0">{o.delivery_address}{o.delivery_complement ? ` — ${o.delivery_complement}` : ""}</span>
                </p>
                <a href={`tel:${o.customer_phone}`} className="flex items-center gap-2 text-primary text-sm">
                  <Phone className="h-4 w-4" /> {o.customer_phone}
                </a>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                    [o.delivery_address, o.delivery_complement].filter(Boolean).join(", ")
                  )}`}
                  target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
                  <Navigation className="h-4 w-4" /> Abrir rota no Google Maps
                </a>
                {tab === "mine" && (
                  <Link to={`/entregador/pedido/${o.id}/chat`}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
                    <MessageSquare className="h-4 w-4" /> Conversar com o cliente
                  </Link>
                )}
              </div>
              {tab === "available" ? (
                <button onClick={() => claim(o)} className="w-full h-11 rounded-xl bg-gradient-primary text-primary-foreground font-semibold shadow-glow inline-flex items-center justify-center gap-2">
                  <Package className="h-4 w-4" /> Coletar pedido
                </button>
              ) : o.status === "picked_up" ? (
                <div className="flex gap-2">
                  <button onClick={() => giveUp(o)} className="h-11 px-4 rounded-xl bg-card border border-border text-sm font-semibold inline-flex items-center gap-1.5 hover:border-destructive/60 hover:text-destructive">
                    <Undo2 className="h-4 w-4" /> Desistir
                  </button>
                  <button onClick={() => setStatus(o, "on_the_way")} className="flex-1 h-11 rounded-xl bg-gradient-primary text-primary-foreground font-semibold shadow-glow">
                    Saí para entrega
                  </button>
                </div>
              ) : o.status === "on_the_way" ? (
                <button onClick={() => setStatus(o, "delivered")} className="w-full h-11 rounded-xl bg-success text-background font-semibold inline-flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-4 w-4" /> Entregue
                </button>
              ) : null}
            </div>
          ))
        )}
      </main>
    </div>
  );
}