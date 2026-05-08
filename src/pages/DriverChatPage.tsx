import { useEffect } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import { ChevronLeft, MessageSquare } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useOrder } from "@/hooks/useOrders";
import OrderChat from "@/components/delivery/OrderChat";

export default function DriverChatPage() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  const { order, loading: lorder } = useOrder(id);
  useEffect(() => {}, []);

  if (loading || lorder) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;
  if (!user) return <Navigate to="/entregador/login" replace />;
  if (!order) return (
    <div className="min-h-screen grid place-items-center px-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold">Pedido não encontrado</h1>
        <Link to="/entregador" className="inline-flex mt-6 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-6 h-12 font-semibold shadow-glow">Voltar</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
          <Link to="/entregador" className="grid h-10 w-10 place-items-center rounded-full bg-card border border-border" aria-label="Voltar">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Pedido #{order.code}</p>
            <h1 className="font-semibold truncate inline-flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              Conversa com {order.customer_name}
            </h1>
          </div>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-4">
        <OrderChat
          orderId={order.id}
          storeId={order.store_id}
          sender="driver"
          peer="customer"
          senderUserId={user.id}
          title="Conversa com o cliente"
          className="rounded-2xl bg-card border border-border overflow-hidden h-[70vh]"
          embedded={false}
          fillHeight
        />
      </main>
    </div>
  );
}
