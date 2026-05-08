import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, TrendingUp, ShoppingBag, DollarSign, Clock, Bike } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Order, Store } from "@/types/store";
import { formatBRL, ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/types/store";

type Range = "today" | "7d" | "30d";

export default function Reports() {
  const { id } = useParams();
  const { user, loading: lauth } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [denied, setDenied] = useState(false);
  const [tab, setTab] = useState<"resumo"|"historico"|"entregadores">("resumo");
  const [drivers, setDrivers] = useState<{ user_id: string; name: string }[]>([]);
  const [range, setRange] = useState<Range>("today");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !user || lauth) return;
    (async () => {
      const { data: s } = await supabase.from("stores").select("*").eq("id", id).maybeSingle();
      if (!s) { setDenied(true); return; }
      const { data: link } = await supabase.from("store_owners").select("user_id").eq("store_id", id).eq("user_id", user.id).maybeSingle();
      if (!link) { setDenied(true); return; }
      setStore(s as unknown as Store);
      const { data: ds } = await supabase.from("store_drivers").select("user_id,name").eq("store_id", id);
      setDrivers((ds ?? []) as any);
    })();
  }, [id, user, lauth]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const since = new Date();
      if (range === "today") since.setHours(0,0,0,0);
      else if (range === "7d") since.setDate(since.getDate() - 7);
      else since.setDate(since.getDate() - 30);
      const { data } = await supabase.from("orders").select("*")
        .eq("store_id", id).gte("created_at", since.toISOString()).order("created_at", { ascending: false });
      setOrders((data ?? []) as unknown as Order[]);
      setLoading(false);
    })();
  }, [id, range]);

  const stats = useMemo(() => {
    const completed = orders.filter(o => o.status === "delivered");
    const revenue = completed.reduce((s, o) => s + Number(o.total), 0);
    const avg = completed.length ? revenue / completed.length : 0;
    const canceled = orders.filter(o => o.status === "canceled" || o.status === "rejected").length;
    return { total: orders.length, completed: completed.length, revenue, avg, canceled };
  }, [orders]);

  const driverStats = useMemo(() => {
    const completed = orders.filter(o => o.status === "delivered" && o.driver_user_id);
    const map = new Map<string, { name: string; count: number; revenue: number; totalMin: number; samples: number }>();
    drivers.forEach(d => map.set(d.user_id, { name: d.name, count: 0, revenue: 0, totalMin: 0, samples: 0 }));
    completed.forEach(o => {
      const id = o.driver_user_id!;
      const cur = map.get(id) ?? { name: "Entregador", count: 0, revenue: 0, totalMin: 0, samples: 0 };
      cur.count += 1;
      cur.revenue += Number(o.total);
      if (o.picked_up_at && o.delivered_at) {
        const min = (new Date(o.delivered_at).getTime() - new Date(o.picked_up_at).getTime()) / 60000;
        if (min > 0 && min < 600) { cur.totalMin += min; cur.samples += 1; }
      }
      map.set(id, cur);
    });
    return Array.from(map.entries()).map(([user_id, v]) => ({
      user_id, ...v,
      avgTicket: v.count ? v.revenue / v.count : 0,
      avgMin: v.samples ? v.totalMin / v.samples : null as number | null,
    })).sort((a, b) => b.count - a.count);
  }, [orders, drivers]);

  if (denied) return <Navigate to="/painel" replace />;
  if (!store) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={`/painel/loja/${store.id}`} className="grid h-9 w-9 place-items-center rounded-full bg-card border border-border"><ArrowLeft className="h-4 w-4" /></Link>
            <div>
              <p className="text-xs text-muted-foreground">Relatórios</p>
              <h1 className="font-semibold truncate">{store.name}</h1>
            </div>
          </div>
          <div className="flex gap-2">
            {(["today","7d","30d"] as Range[]).map(r => (
              <button key={r} onClick={() => setRange(r)} className={`h-9 px-4 rounded-full text-sm border ${range === r ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"}`}>
                {r === "today" ? "Hoje" : r === "7d" ? "7 dias" : "30 dias"}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-3 flex gap-2">
          {(["resumo","historico","entregadores"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`h-9 px-4 rounded-full text-sm font-medium ${tab === t ? "bg-gradient-primary text-primary-foreground shadow-soft" : "bg-card border border-border"}`}>
              {t === "resumo" ? "Resumo" : t === "historico" ? "Histórico" : "Entregadores"}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6">
        {tab === "resumo" && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-up">
            <Stat icon={DollarSign} label="Faturamento" value={formatBRL(stats.revenue)} hint={`${stats.completed} entregues`} />
            <Stat icon={ShoppingBag} label="Pedidos totais" value={String(stats.total)} hint={`${stats.canceled} cancelados`} />
            <Stat icon={TrendingUp} label="Ticket médio" value={formatBRL(stats.avg)} hint="por pedido entregue" />
            <Stat icon={Clock} label="Em andamento" value={String(orders.filter(o => !["delivered","canceled","rejected"].includes(o.status)).length)} hint="não finalizados" />
          </div>
        )}

        {tab === "historico" && (
          <div className="rounded-3xl bg-card border border-border overflow-hidden animate-fade-up">
            <table className="w-full text-sm">
              <thead className="bg-background/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Código</th>
                  <th className="px-4 py-3 text-left">Quando</th>
                  <th className="px-4 py-3 text-left">Cliente</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Pagamento</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">Carregando...</td></tr>
                ) : orders.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">Nenhum pedido neste período.</td></tr>
                ) : orders.map(o => (
                  <tr key={o.id} className="border-t border-border hover:bg-background/40">
                    <td className="px-4 py-3 font-mono text-primary">#{o.code}</td>
                    <td className="px-4 py-3">{new Date(o.created_at).toLocaleString("pt-BR")}</td>
                    <td className="px-4 py-3">{o.customer_name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full border ${
                        o.status === "delivered" ? "border-success/40 text-success" :
                        o.status === "canceled" || o.status === "rejected" ? "border-destructive/40 text-destructive" :
                        "border-primary/40 text-primary"}`}>
                        {ORDER_STATUS_LABEL[o.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{PAYMENT_LABEL[o.payment_method]}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatBRL(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "entregadores" && (
          <div className="rounded-3xl bg-card border border-border overflow-hidden animate-fade-up">
            <table className="w-full text-sm">
              <thead className="bg-background/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Entregador</th>
                  <th className="px-4 py-3 text-right">Entregas</th>
                  <th className="px-4 py-3 text-right">Faturamento</th>
                  <th className="px-4 py-3 text-right">Ticket médio</th>
                  <th className="px-4 py-3 text-right">Tempo médio</th>
                </tr>
              </thead>
              <tbody>
                {driverStats.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum entregador cadastrado.</td></tr>
                ) : driverStats.map(d => (
                  <tr key={d.user_id} className="border-t border-border hover:bg-background/40">
                    <td className="px-4 py-3 font-medium inline-flex items-center gap-2"><Bike className="h-4 w-4 text-primary" />{d.name}</td>
                    <td className="px-4 py-3 text-right">{d.count}</td>
                    <td className="px-4 py-3 text-right">{formatBRL(d.revenue)}</td>
                    <td className="px-4 py-3 text-right">{formatBRL(d.avgTicket)}</td>
                    <td className="px-4 py-3 text-right">{d.avgMin != null ? `${d.avgMin.toFixed(0)} min` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: any; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-3xl bg-gradient-card border border-border p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <p className="text-3xl font-bold mt-2 tracking-tight">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}