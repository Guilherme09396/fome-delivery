import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShoppingBag, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getGuestOrderIds } from "@/lib/guestProfile";
import type { Order } from "@/types/store";
import { formatBRL, ORDER_STATUS_LABEL } from "@/types/store";

type OrderWithStore = Order & { store_slug?: string; store_name?: string };

export default function MyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderWithStore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      const guestRefs = getGuestOrderIds();
      const guestIds = guestRefs.map(r => r.id);

      // 1) Pedidos do usuário logado (RLS já filtra)
      let userOrders: Order[] = [];
      if (user) {
        const { data } = await supabase.from("orders").select("*").eq("customer_user_id", user.id).order("created_at", { ascending: false });
        userOrders = (data ?? []) as unknown as Order[];
      }

      // 2) Pedidos guest deste dispositivo
      let guestOrders: Order[] = [];
      if (guestIds.length) {
        const { data } = await supabase.from("orders").select("*").in("id", guestIds).is("customer_user_id", null).order("created_at", { ascending: false });
        guestOrders = (data ?? []) as unknown as Order[];
      }

      // Merge sem duplicar
      const map = new Map<string, Order>();
      [...userOrders, ...guestOrders].forEach(o => map.set(o.id, o));
      const merged = Array.from(map.values()).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));

      // Buscar info da loja em uma única query
      const storeIds = Array.from(new Set(merged.map(m => m.store_id)));
      let storesMap: Record<string, { slug: string; name: string }> = {};
      if (storeIds.length) {
        const { data: stores } = await supabase.from("stores").select("id, slug, name").in("id", storeIds);
        (stores ?? []).forEach((s: any) => { storesMap[s.id] = { slug: s.slug, name: s.name }; });
      }

      if (cancel) return;
      setOrders(merged.map(o => ({ ...o, store_slug: storesMap[o.store_id]?.slug, store_name: storesMap[o.store_id]?.name })));
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [user]);

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
          <Link to="/" className="grid h-10 w-10 place-items-center rounded-full bg-card border border-border"><ArrowLeft className="h-5 w-5" /></Link>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Histórico</p>
            <h1 className="font-semibold">Meus pedidos</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-6 space-y-3">
        {loading && <p className="text-sm text-muted-foreground">Carregando...</p>}

        {!loading && orders.length === 0 && (
          <div className="rounded-3xl border border-dashed border-border bg-card/30 p-12 text-center">
            <ShoppingBag className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold">Nenhum pedido ainda</p>
            <p className="text-sm text-muted-foreground mt-1">Quando você fizer um pedido, ele aparece aqui.</p>
            <Link to="/" className="inline-flex mt-5 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-6 h-11 font-semibold shadow-glow">Ver lojas</Link>
          </div>
        )}

        {!loading && !user && orders.length > 0 && (
          <div className="rounded-2xl bg-primary/5 border border-primary/20 p-3 text-xs text-muted-foreground">
            💡 <strong className="text-foreground">Dica:</strong> seus pedidos estão salvos só neste dispositivo.{" "}
            <Link to="/auth" className="text-primary hover:underline">Crie uma conta</Link> para acessar de qualquer lugar.
          </div>
        )}

        {orders.map(o => {
          const trackHref = o.store_slug ? `/loja/${o.store_slug}/order/${o.id}` : `/`;
          const canRate = o.status === "delivered" && !o.rating_done;
          return (
            <Link key={o.id} to={trackHref} className="block rounded-2xl bg-card border border-border p-4 hover:border-primary/40 transition">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
                  <p className="font-semibold truncate">{o.store_name ?? "Loja"}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">#{o.code} • {ORDER_STATUS_LABEL[o.status]}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold">{formatBRL(Number(o.total))}</p>
                  {canRate && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-warning">
                      <Star className="h-3 w-3 fill-warning" /> Avaliar
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// Necessário porque o tipo Order do projeto pode ainda não ter rating_done
declare module "@/types/store" {
  interface Order { rating_done?: boolean }
}