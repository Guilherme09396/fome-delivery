import { useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, MessageSquare, Bike } from "lucide-react";
import { useStoreBySlug } from "@/hooks/useStore";
import { useOrder } from "@/hooks/useOrders";
import { useAuth } from "@/hooks/useAuth";
import { applyStoreTheme, resetTheme } from "@/lib/applyStoreTheme";
import OrderChat from "@/components/delivery/OrderChat";
import { ensureNotificationPermission } from "@/hooks/useCustomerNotifications";

export default function OrderChatPage() {
  const { id, slug } = useParams();
  const [sp] = useSearchParams();
  const withDriver = sp.get("with") === "driver";
  const { store } = useStoreBySlug(slug);
  const { user } = useAuth();
  const { order, loading } = useOrder(id);

  useEffect(() => { if (store) applyStoreTheme(store); return () => { resetTheme(); }; }, [store]);
  useEffect(() => { ensureNotificationPermission(); }, []);

  const backHref = `/loja/${slug}/order/${id}`;

  if (loading) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;
  if (!order) return (
    <div className="min-h-screen grid place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Pedido não encontrado</h1>
        <Link to={`/loja/${slug ?? ""}`} className="inline-flex mt-6 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-6 h-12 font-semibold shadow-glow">Voltar</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
          <Link to={backHref} className="grid h-10 w-10 place-items-center rounded-full bg-card border border-border" aria-label="Voltar">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Pedido #{order.code}</p>
            <h1 className="font-semibold truncate inline-flex items-center gap-2">
              {withDriver ? <Bike className="h-4 w-4 text-primary" /> : <MessageSquare className="h-4 w-4 text-primary" />}
              Conversa com {withDriver ? "o entregador" : (store?.name ?? "a loja")}
            </h1>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-4">
        <OrderChat
          orderId={order.id}
          storeId={order.store_id}
          sender="customer"
          peer={withDriver ? "driver" : "store"}
          senderUserId={user?.id ?? null}
          className="rounded-2xl bg-card border border-border overflow-hidden"
        />
      </main>
    </div>
  );
}
