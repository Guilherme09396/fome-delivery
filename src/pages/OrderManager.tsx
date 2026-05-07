import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Bell, BellOff, CheckCircle2, ChefHat, Bike, PackageCheck, X,
  Volume2, VolumeX, Zap, MessageSquare, AlertTriangle, Printer, Settings, MapPin,
  Search, Clock, CreditCard, Crosshair,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useStoreOrders } from "@/hooks/useOrders";
import OrderChat from "@/components/delivery/OrderChat";
import AddressMap from "@/components/delivery/AddressMap";
import type { Order, OrderItemRow, OrderStatus, Store } from "@/types/store";
import { formatBRL, ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/types/store";
import { toast } from "sonner";
import { printOrder } from "@/lib/printReceipt";
import { useNotificationSettings } from "@/hooks/useNotificationSettings";
import { useStoreChatNotifications } from "@/hooks/useStoreChatNotifications";
import { loopSound, playSound, primeAudio } from "@/lib/notificationSounds";
import SoundSettingsDialog from "@/components/store/SoundSettingsDialog";
import { getNeighborhood } from "@/lib/extractNeighborhood";

const COLUMNS: { key: OrderStatus[]; title: string; tone: string }[] = [
  { key: ["pending"],                 title: "Novos",             tone: "border-warning/40" },
  { key: ["accepted","preparing"],    title: "Em preparo",        tone: "border-primary/40" },
  { key: ["ready","picked_up","on_the_way"], title: "Saiu p/ entrega", tone: "border-blue-500/40" },
  { key: ["delivered"],               title: "Concluídos hoje",   tone: "border-success/40" },
];

type QuickFilter = "all" | "late" | "pending" | "pix" | "cash" | "card";

export default function OrderManager() {
  const { id } = useParams();
  const { user, loading: lauth } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(true);

  const [pushOn, setPushOn] = useState(false);
  const [soundDialogOpen, setSoundDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const { settings, update: updateSettings } = useNotificationSettings();
  const stopLoopRef = useRef<(() => void) | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const { orders } = useStoreOrders(id);

  // Drivers map: user_id -> name (para mostrar nos cards)
  const [drivers, setDrivers] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data } = await supabase.from("store_drivers").select("user_id,name").eq("store_id", id);
      const map: Record<string, string> = {};
      (data ?? []).forEach((d: any) => { map[d.user_id] = d.name; });
      setDrivers(map);
    })();
  }, [id]);

  // Notificações de mensagens novas do cliente
  const { unread, markRead } = useStoreChatNotifications({
    storeId: id,
    onNewMessage: (m) => {
      const order = orders.find(o => o.id === m.order_id);
      const who = order?.customer_name ?? "Cliente";
      const code = order?.code ? ` #${order.code}` : "";

      // Som
      if (settings.enabled) {
        try { playSound(settings.messageSound, settings.volume); } catch {}
      }
      // Toast visual
      toast.message(`💬 Nova mensagem de ${who}${code}`, {
        description: m.content.length > 80 ? m.content.slice(0, 80) + "…" : m.content,
      });
      // Web Notification
      if (pushOn && "Notification" in window && Notification.permission === "granted" && document.hidden) {
        try {
          const n = new Notification(`💬 ${who}${code}`, { body: m.content, tag: `msg-${m.order_id}` });
          n.onclick = () => { window.focus(); n.close(); };
        } catch {}
      }
    },
  });

  // load store
  useEffect(() => {
    if (!id || !user || lauth) return;
    (async () => {
      const { data: s } = await supabase.from("stores").select("*").eq("id", id).maybeSingle();
      if (!s) { setDenied(true); setLoading(false); return; }
      const { data: link } = await supabase.from("store_owners").select("user_id").eq("store_id", id).eq("user_id", user.id).maybeSingle();
      if (!link) { setDenied(true); setLoading(false); return; }
      setStore(s as unknown as Store);
      setLoading(false);
    })();
  }, [id, user, lauth]);

  // pendingCount → controla loop sonoro
  const pendingIds = useMemo(
    () => orders.filter(o => o.status === "pending").map(o => o.id).join(","),
    [orders]
  );
  const hasPending = pendingIds.length > 0;

  // Detecta novos pedidos para disparar push + auto-aceitar + beep curto
  useEffect(() => {
    if (!orders.length) return;
    const initial = seenIdsRef.current.size === 0;
    const newOnes = orders.filter(o => !seenIdsRef.current.has(o.id));
    orders.forEach(o => seenIdsRef.current.add(o.id));
    if (initial) return;

    // Considera "pedido novo de cliente" tanto pending (fluxo normal) quanto
    // accepted recém-criado (auto-aceite no banco via create_order_with_items).
    const newCustomerOrders = newOnes.filter(o => o.status === "pending" || o.status === "accepted");
    if (!newCustomerOrders.length) return;

    // Push notification
    if (pushOn && "Notification" in window && Notification.permission === "granted") {
      newCustomerOrders.forEach(o => {
        try {
          const n = new Notification(`🛎️ Novo pedido #${o.code}`, {
            body: `${o.customer_name} • ${formatBRL(o.total)}`,
            tag: o.id,
            requireInteraction: true,
          });
          n.onclick = () => { window.focus(); n.close(); };
        } catch (e) { /* noop */ }
      });
    }

    if (store?.auto_accept) {
      // Auto-aceite: avisa a equipe com som único (não em loop).
      if (settings.enabled) {
        try { playSound(settings.orderSound, settings.volume); } catch {}
      }
      // Garante status = accepted (caso ainda esteja pending por qq motivo)
      newCustomerOrders.forEach(async o => {
        if (o.status === "pending") {
          await supabase.from("orders").update({ status: "accepted" }).eq("id", o.id);
        }
        // Auto-print
        if (store.auto_print) {
          tryPrint(o);
        }
      });
    }
    // Sem auto-aceitar: o loop sonoro é controlado pelo efeito abaixo via hasPending
  }, [orders.length]); // eslint-disable-line

  // Loop sonoro enquanto houver pending (e som ligado e sem auto-aceite)
  useEffect(() => {
    const stop = () => { stopLoopRef.current?.(); stopLoopRef.current = null; };
    if (!settings.enabled) { stop(); return; }
    if (store?.auto_accept) { stop(); return; }
    if (hasPending) {
      stop();
      stopLoopRef.current = loopSound(settings.orderSound, settings.volume);
    } else stop();
    return stop;
  }, [hasPending, settings.enabled, settings.orderSound, settings.volume, store?.auto_accept]);

  const enablePush = async () => {
    if (!("Notification" in window)) { toast.error("Navegador não suporta notificações"); return; }
    // destrava o AudioContext no mesmo gesto
    primeAudio();
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setPushOn(true);
      toast.success("Notificações ativadas");
      try {
        const n = new Notification("Tudo certo! 🔔", { body: "Você receberá alertas de novos pedidos." });
        setTimeout(() => n.close(), 3000);
      } catch {}
    } else {
      toast.error("Permissão negada. Ative nas configurações do navegador.");
    }
  };

  const setStatus = async (orderId: string, status: OrderStatus, reason?: string) => {
    const patch: any = { status };
    if (reason) patch.cancel_reason = reason;
    const { error } = await supabase.from("orders").update(patch).eq("id", orderId);
    if (error) toast.error(error.message);
    // Auto-print quando a loja aceita manualmente
    if (!error && status === "accepted" && store?.auto_print) {
      const o = orders.find(x => x.id === orderId);
      if (o) tryPrint(o);
    }
  };

  /** Carrega itens e dispara impressão. Tolerante a falhas. */
  const tryPrint = async (o: Order) => {
    if (!store) return;
    try {
      const { data: its } = await supabase.from("order_items").select("*").eq("order_id", o.id).order("created_at");
      await printOrder(store, o, (its ?? []) as unknown as OrderItemRow[]);
    } catch (e: any) {
      console.error("[print]", e);
      toast.error(`Falha ao imprimir #${o.code}: ${e?.message ?? "verifique a impressora"}`);
    }
  };

  const toggleAutoAccept = async () => {
    if (!store) return;
    const next = !store.auto_accept;
    const { error } = await supabase.from("stores").update({ auto_accept: next }).eq("id", store.id);
    if (error) return toast.error(error.message);
    setStore({ ...store, auto_accept: next });
    toast.success(next ? "Auto-aceitar ativado" : "Auto-aceitar desativado");
  };

  if (denied) return <Navigate to="/painel" replace />;
  if (loading || !store) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;

  // Filtra concluídos para "hoje"
  const todayStart = new Date(); todayStart.setHours(0,0,0,0);

  const norm = (s: string) => (s ?? "").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const q = norm(search.trim());
  const now = Date.now();

  const matchesSearch = (o: Order) => {
    if (!q) return true;
    return (
      norm(o.customer_name).includes(q) ||
      norm(o.customer_phone).includes(q) ||
      norm(o.code).includes(q) ||
      norm(o.delivery_address).includes(q) ||
      norm(getNeighborhood(o.delivery_address) ?? "").includes(q)
    );
  };
  const matchesQuick = (o: Order) => {
    switch (quickFilter) {
      case "all": return true;
      case "pending": return o.status === "pending";
      case "late": {
        // > 30min sem ser entregue/cancelado/recusado
        if (["delivered","canceled","rejected"].includes(o.status)) return false;
        return now - new Date(o.created_at).getTime() > 30 * 60 * 1000;
      }
      case "pix": return o.payment_method === "pix";
      case "cash": return o.payment_method === "cash";
      case "card": return o.payment_method === "card_on_delivery";
    }
  };

  const filteredByCol = COLUMNS.map(col => {
    let list = orders.filter(o => col.key.includes(o.status));
    if (col.title.startsWith("Concluídos")) list = list.filter(o => new Date(o.created_at) >= todayStart);
    list = list.filter(o => matchesSearch(o) && matchesQuick(o));
    return list;
  });
  const totalToday = orders
    .filter(o => o.status === "delivered" && new Date(o.created_at) >= todayStart)
    .reduce((sum, o) => sum + Number(o.total ?? 0), 0);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <header className="shrink-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-[1400px] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={`/painel/loja/${store.id}`} className="grid h-9 w-9 place-items-center rounded-full bg-card border border-border"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Gestor de Pedidos</p>
              <h1 className="font-semibold truncate">{store.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => updateSettings({ enabled: !settings.enabled })}
              title={settings.enabled ? "Silenciar" : "Ativar som"}
              className={`inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full border text-sm ${settings.enabled ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
              {settings.enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline">Som</span>
            </button>
            <button
              onClick={() => { primeAudio(); setSoundDialogOpen(true); }}
              title="Configurar sons"
              className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full bg-card border border-border text-sm hover:border-primary/60">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Configurar som</span>
            </button>
            {pushOn ? (
              <span className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full border border-success/60 text-success text-sm">
                <Bell className="h-4 w-4" /><span className="hidden sm:inline">Notificações ativas</span>
              </span>
            ) : (
              <button onClick={enablePush} className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full bg-card border border-border text-sm hover:border-primary/60">
                <BellOff className="h-4 w-4" /><span className="hidden sm:inline">Ativar notificação</span>
              </button>
            )}
            <button onClick={toggleAutoAccept} className={`inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full border text-sm ${store.auto_accept ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>
              <Zap className="h-4 w-4" /><span className="hidden sm:inline">Auto-aceitar {store.auto_accept ? "ON" : "OFF"}</span>
            </button>
            <Link to={`/painel/loja/${store.id}/relatorios`} className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full bg-card border border-border text-sm hover:border-primary/60">
              Relatórios
            </Link>
          </div>
        </div>
        {hasPending && settings.enabled && !store.auto_accept && (
          <div className="bg-warning/10 border-t border-warning/30 px-4 py-2 text-center text-xs text-warning font-medium animate-pulse">
            🔔 Pedido(s) aguardando — aceite ou recuse para parar o som
          </div>
        )}
      </header>

      <div className="shrink-0 mx-auto w-full max-w-[1400px] px-4 pt-3">
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nome, telefone, #código ou bairro"
              className="w-full h-11 pl-9 pr-4 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/60"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1">
            {([
              { id: "all", label: "Todos" },
              { id: "pending", label: "Sem aceitar" },
              { id: "late", label: "Atrasados" },
              { id: "pix", label: "Pix" },
              { id: "cash", label: "Dinheiro" },
              { id: "card", label: "Cartão" },
            ] as { id: QuickFilter; label: string }[]).map(f => (
              <button
                key={f.id}
                onClick={() => setQuickFilter(f.id)}
                className={`shrink-0 h-9 px-3 rounded-full text-xs font-medium border transition ${
                  quickFilter === f.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground shrink-0 ml-auto pr-1">
            <span>Hoje:</span>
            <span className="font-semibold text-foreground">{formatBRL(totalToday)}</span>
          </div>
        </div>
      </div>

      <main className="flex-1 min-h-0 mx-auto w-full max-w-[1400px] px-4 pt-3 pb-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 h-full">
          {COLUMNS.map((col, i) => (
            <div key={col.title} className={`rounded-3xl bg-card/40 border ${col.tone} backdrop-blur-sm p-3 flex flex-col min-h-0 shadow-sm`}>
              <div className="flex items-center justify-between px-2 py-2 shrink-0 sticky top-0 bg-card/40 backdrop-blur-sm z-10 rounded-xl">
                <h2 className="font-semibold text-sm tracking-tight">{col.title}</h2>
                <span className="text-[11px] font-bold text-foreground bg-background/70 rounded-full px-2 py-0.5">{filteredByCol[i].length}</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2 scroll-smooth">
                {filteredByCol[i].length === 0 && (
                  <p className="text-center text-xs text-muted-foreground/60 py-8 italic">— vazio —</p>
                )}
                {filteredByCol[i].map(o => (
                  <OrderCard key={o.id} order={o} onStatus={setStatus} onPrint={() => tryPrint(o)} unreadMessages={unread[o.id] ?? 0} onOpen={() => markRead(o.id)} driverName={o.driver_user_id ? drivers[o.driver_user_id] : null} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>

      <SoundSettingsDialog
        open={soundDialogOpen}
        onClose={() => setSoundDialogOpen(false)}
        settings={settings}
        update={updateSettings}
      />
    </div>
  );
}

function OrderCard({ order, onStatus, onPrint, unreadMessages, onOpen, driverName }: { order: Order; onStatus: (id: string, s: OrderStatus, r?: string) => void; onPrint: () => void; unreadMessages: number; onOpen: () => void; driverName?: string | null }) {
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);
  const isPending = order.status === "pending";
  const isClosed = ["delivered","canceled","rejected"].includes(order.status);
  const handleOpen = () => { setOpen(true); onOpen(); };

  // Re-renderiza a cada 30s pra atualizar o timer
  useEffect(() => {
    if (isClosed) return;
    const t = setInterval(() => force(n => n + 1), 30_000);
    return () => clearInterval(t);
  }, [isClosed]);

  const minutesAgo = Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60000);
  const timerTone = isClosed
    ? "text-muted-foreground"
    : minutesAgo < 15 ? "text-success"
    : minutesAgo < 30 ? "text-warning"
    : "text-destructive";
  const isLate = !isClosed && minutesAgo >= 30;
  const neighborhood = getNeighborhood(order.delivery_address);
  const acc = order.geocode_accuracy;
  return (
    <>
      <button
        onClick={handleOpen}
        className={`relative w-full text-left rounded-2xl bg-background/80 backdrop-blur border p-3 transition group hover:shadow-soft ${
          isPending ? "border-warning/60 ring-1 ring-warning/30 animate-pulse-dot"
          : isLate ? "border-destructive/60 ring-1 ring-destructive/20"
          : "border-border hover:border-primary/50"
        }`}
      >
        {unreadMessages > 0 && (
          <span className="absolute -top-1.5 -right-1.5 z-10 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-primary text-primary-foreground text-[11px] font-bold shadow-glow">
            <MessageSquare className="h-3 w-3" />
            {unreadMessages}
          </span>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono font-bold text-primary text-base tracking-tight">#{order.code}</span>
          <span className="flex items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${timerTone}`}>
              <Clock className="h-3 w-3" />
              {isClosed
                ? new Date(order.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                : minutesAgo < 1 ? "agora" : `${minutesAgo}min`}
            </span>
            <span
              role="button" tabIndex={0}
              onClick={(e) => { e.stopPropagation(); onPrint(); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onPrint(); } }}
              title="Imprimir comanda"
              className="grid h-7 w-7 place-items-center rounded-md bg-card border border-border text-muted-foreground hover:text-primary hover:border-primary cursor-pointer">
              <Printer className="h-3.5 w-3.5" />
            </span>
          </span>
        </div>
        <p className="font-medium mt-1.5 truncate text-sm">{order.customer_name}</p>
        <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" />
          {neighborhood ?? order.delivery_address}
        </p>
        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          {order.status === "picked_up" && (
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary inline-flex items-center gap-1">
              <Bike className="h-2.5 w-2.5" /> Coletado{driverName ? ` · ${driverName}` : ""}
            </span>
          )}
          {isLate && (
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-destructive/15 text-destructive">Atrasado</span>
          )}
          {isPending && (
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-warning/15 text-warning">Novo</span>
          )}
          {!order.geocode_lat && (
            <span title="Sem coordenadas precisas" className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground inline-flex items-center gap-1">
              <AlertTriangle className="h-2.5 w-2.5" /> Sem geo
            </span>
          )}
          {acc === "rooftop" && (
            <span title="Localização precisa" className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-success/15 text-success inline-flex items-center gap-1">
              <Crosshair className="h-2.5 w-2.5" /> Preciso
            </span>
          )}
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/40">
          <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
            <CreditCard className="h-3 w-3" />
            {PAYMENT_LABEL[order.payment_method]}
          </span>
          <span className="font-bold text-sm tracking-tight">{formatBRL(order.total)}</span>
        </div>
        <QuickActions order={order} onStatus={onStatus} />
      </button>
      {open && <OrderDetailModal order={order} onClose={() => setOpen(false)} onStatus={onStatus} onPrint={onPrint} />}
    </>
  );
}

function QuickActions({ order, onStatus }: { order: Order; onStatus: (id: string, s: OrderStatus, r?: string) => void }) {
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  if (order.status === "pending") return (
    <div className="flex gap-2 mt-3" onClick={stop}>
      <button onClick={() => onStatus(order.id, "rejected", "Recusado pela loja")} className="flex-1 h-9 rounded-full bg-card border border-border text-xs hover:border-destructive hover:text-destructive">Recusar</button>
      <button onClick={() => onStatus(order.id, "accepted")} className="flex-1 h-9 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-xs shadow-glow inline-flex items-center justify-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Aceitar</button>
    </div>
  );
  if (order.status === "accepted") return (
    <button onClick={(e) => { stop(e); onStatus(order.id, "preparing"); }} className="w-full mt-3 h-9 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-xs shadow-glow inline-flex items-center justify-center gap-1"><ChefHat className="h-3.5 w-3.5" />Marcar em preparo</button>
  );
  if (order.status === "preparing") return (
    <button onClick={(e) => { stop(e); onStatus(order.id, "ready"); }} className="w-full mt-3 h-9 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-xs shadow-glow inline-flex items-center justify-center gap-1"><PackageCheck className="h-3.5 w-3.5" />Marcar pronto</button>
  );
  if (order.status === "picked_up") return (
    <button onClick={(e) => { stop(e); onStatus(order.id, "on_the_way"); }} className="w-full mt-3 h-9 rounded-full bg-gradient-primary text-primary-foreground font-semibold text-xs shadow-glow inline-flex items-center justify-center gap-1"><Bike className="h-3.5 w-3.5" />Em rota</button>
  );
  if (order.status === "on_the_way" || order.status === "ready") return (
    <button onClick={(e) => { stop(e); onStatus(order.id, "delivered"); }} className="w-full mt-3 h-9 rounded-full bg-success text-background font-semibold text-xs inline-flex items-center justify-center gap-1"><PackageCheck className="h-3.5 w-3.5" />Marcar entregue</button>
  );
  return null;
}

/** Mapa de status → status anterior para o botão "voltar" */
const PREV_STATUS: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  accepted:    { to: "pending",    label: "Voltar p/ Novos" },
  preparing:   { to: "accepted",   label: "Voltar p/ Aceito" },
  on_the_way:  { to: "picked_up",  label: "Voltar p/ Coletado" },
  picked_up:   { to: "ready",      label: "Voltar p/ Pronto" },
  ready:       { to: "preparing",  label: "Voltar p/ Em preparo" },
  delivered:   { to: "on_the_way", label: "Voltar p/ Saiu" },
};

function OrderDetailModal({ order, onClose, onStatus, onPrint }: { order: Order; onClose: () => void; onStatus: (id: string, s: OrderStatus, r?: string) => void; onPrint: () => void }) {
  const { user } = useAuth();
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [confirm, setConfirm] = useState<null | { kind: "cancel" | "reject" | "back"; payload?: any }>(null);
  const [showMap, setShowMap] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("order_items").select("*").eq("order_id", order.id).order("created_at");
      setItems((data ?? []) as unknown as OrderItemRow[]);
    })();
  }, [order.id]);

  const prev = PREV_STATUS[order.status];

  const doAction = () => {
    if (!confirm) return;
    if (confirm.kind === "cancel") onStatus(order.id, "canceled", "Cancelado pela loja");
    if (confirm.kind === "reject") onStatus(order.id, "rejected", "Recusado pela loja");
    if (confirm.kind === "back" && prev) onStatus(order.id, prev.to);
    setConfirm(null);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/90 backdrop-blur-sm animate-fade-in p-3 sm:p-6" onClick={onClose}>
      <div className="w-full max-w-6xl max-h-[94vh] overflow-y-auto rounded-3xl bg-card border border-border shadow-card" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-card border-b border-border px-5 sm:px-7 py-4 flex items-center justify-between z-10">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Pedido</p>
            <h2 className="font-semibold truncate">#{order.code} • {ORDER_STATUS_LABEL[order.status]}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onPrint} title="Imprimir comanda" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-background border border-border hover:border-primary hover:text-primary text-sm">
              <Printer className="h-4 w-4" /> Imprimir
            </button>
            <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-background border border-border"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="p-5 sm:p-7 space-y-6">
          <section className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-background border border-border p-3">
              <p className="text-xs text-muted-foreground">Cliente</p>
              <p className="font-medium">{order.customer_name}</p>
              <a href={`tel:${order.customer_phone}`} className="text-primary text-sm">{order.customer_phone}</a>
            </div>
            <div className="rounded-2xl bg-background border border-border p-3">
              <p className="text-xs text-muted-foreground">Entrega</p>
              <p className="font-medium">{order.delivery_address}</p>
              {order.delivery_complement && <p className="text-xs text-muted-foreground">{order.delivery_complement}</p>}
            </div>
          </section>

          {order.delivery_notes && (
            <div className="rounded-2xl bg-warning/10 border border-warning/30 p-3 text-sm">
              <p className="text-xs text-warning font-semibold mb-1">Observações</p>
              {order.delivery_notes}
            </div>
          )}

          <section>
            {!showMap ? (
              <button
                type="button"
                onClick={() => setShowMap(true)}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-2xl bg-background border border-border hover:border-primary hover:text-primary text-sm font-medium">
                <MapPin className="h-4 w-4" /> Ver mapa do endereço
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setShowMap(false)}
                    className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                    <X className="h-3 w-3" /> Esconder mapa
                  </button>
                </div>
                <AddressMap
                  address={order.delivery_address}
                  complement={order.delivery_complement}
                  lat={order.geocode_lat ?? null}
                  lng={order.geocode_lng ?? null}
                  accuracy={order.geocode_accuracy ?? null}
                />
              </div>
            )}
          </section>

          <section>
            <p className="font-semibold mb-2 text-sm">Itens</p>
            <ul className="space-y-2 text-sm">
              {items.map(it => (
                <li key={it.id} className="rounded-xl bg-background border border-border px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span><span className="text-primary font-semibold mr-2">{it.quantity}×</span>{it.name}</span>
                    <span>{formatBRL(it.line_total)}</span>
                  </div>
                  {Array.isArray(it.modifiers) && it.modifiers.length > 0 && (
                    <ul className="mt-1.5 ml-6 text-xs text-muted-foreground space-y-0.5 list-disc">
                      {it.modifiers.map((m: any, idx: number) => (
                        <li key={idx}>+ {m.name}{Number(m.price_delta) > 0 ? ` (${formatBRL(Number(m.price_delta))})` : ""}</li>
                      ))}
                    </ul>
                  )}
                  {it.notes && (
                    <p className="mt-2 text-xs px-2 py-1.5 rounded-md bg-warning/10 border border-warning/30 text-warning">
                      <strong>Obs:</strong> {it.notes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatBRL(order.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Entrega</span><span>{formatBRL(order.delivery_fee)}</span></div>
              {Number(order.discount) > 0 && <div className="flex justify-between text-success"><span>Desconto</span><span>-{formatBRL(order.discount)}</span></div>}
              <div className="flex justify-between font-semibold pt-2 border-t border-border mt-2">
                <span>Total</span><span className="text-gradient">{formatBRL(order.total)}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Pagamento: {PAYMENT_LABEL[order.payment_method]}{order.change_for ? ` • Troco para ${formatBRL(order.change_for)}` : ""}</p>
            </div>
          </section>

          <section>
            <p className="font-semibold mb-2 text-sm flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" />Chat com o cliente</p>
            <OrderChat orderId={order.id} storeId={order.store_id} sender="store" senderUserId={user?.id ?? null} />
          </section>

          <section className="flex flex-wrap gap-2 sticky bottom-0 bg-card pt-3 -mx-5 px-5 pb-5 border-t border-border">
            {prev && !["canceled","rejected"].includes(order.status) && (
              <button onClick={() => setConfirm({ kind: "back" })} className="h-11 px-4 rounded-full border border-border hover:border-primary inline-flex items-center gap-2">
                <ArrowLeft className="h-4 w-4" /> {prev.label}
              </button>
            )}
            {order.status === "pending" && <>
              <button onClick={() => setConfirm({ kind: "reject" })} className="h-11 px-5 rounded-full border border-border hover:border-destructive hover:text-destructive">Recusar</button>
              <button onClick={() => { onStatus(order.id, "accepted"); onClose(); }} className="h-11 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">Aceitar pedido</button>
            </>}
            {order.status === "accepted" && <button onClick={() => { onStatus(order.id, "preparing"); onClose(); }} className="h-11 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">Em preparo</button>}
            {order.status === "preparing" && <button onClick={() => { onStatus(order.id, "ready"); onClose(); }} className="h-11 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">Marcar pronto</button>}
            {order.status === "picked_up" && <button onClick={() => { onStatus(order.id, "on_the_way"); onClose(); }} className="h-11 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">Em rota</button>}
            {(order.status === "on_the_way" || order.status === "ready") && <button onClick={() => { onStatus(order.id, "delivered"); onClose(); }} className="h-11 px-5 rounded-full bg-success text-background font-semibold">Marcar entregue</button>}
            {!["delivered","canceled","rejected"].includes(order.status) && (
              <button onClick={() => setConfirm({ kind: "cancel" })} className="h-11 px-5 rounded-full border border-border hover:border-destructive hover:text-destructive ml-auto">Cancelar</button>
            )}
          </section>
        </div>
      </div>

      {confirm && (
        <div className="fixed inset-0 z-[60] bg-background/85 backdrop-blur-sm grid place-items-center p-4 animate-fade-in" onClick={() => setConfirm(null)}>
          <div className="bg-card border border-border rounded-3xl w-full max-w-sm p-6 text-center" onClick={e => e.stopPropagation()}>
            <div className="mx-auto h-12 w-12 grid place-items-center rounded-full bg-warning/15 text-warning mb-3">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-lg mb-1">
              {confirm.kind === "cancel" && "Cancelar pedido?"}
              {confirm.kind === "reject"  && "Recusar pedido?"}
              {confirm.kind === "back"    && "Voltar etapa?"}
            </h3>
            <p className="text-sm text-muted-foreground mb-5">
              {confirm.kind === "cancel" && `O pedido #${order.code} será cancelado. Essa ação não pode ser desfeita facilmente.`}
              {confirm.kind === "reject" && `O pedido #${order.code} será recusado e o cliente será avisado.`}
              {confirm.kind === "back"   && `O status do pedido #${order.code} voltará para "${prev?.label.replace("Voltar p/ ","")}".`}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirm(null)} className="flex-1 h-11 rounded-full border border-border">Não</button>
              <button onClick={doAction} className={`flex-1 h-11 rounded-full font-semibold ${confirm.kind === "back" ? "bg-gradient-primary text-primary-foreground shadow-glow" : "bg-destructive text-destructive-foreground"}`}>
                Sim, confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}