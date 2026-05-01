import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Clock, Bike, Plus, Flame, Star, Receipt } from "lucide-react";
import { useStoreBySlug } from "@/hooks/useStore";
import { useCart } from "@/context/CartContext";
import { applyStoreTheme, resetTheme } from "@/lib/applyStoreTheme";
import CartBar from "@/components/delivery/CartBar";
import { formatBRL, effectivePrice, type MenuItem } from "@/types/store";
import { isHiddenForCustomer } from "@/lib/menuRules";
import ItemModifiersDialog from "@/components/delivery/ItemModifiersDialog";
import StoreReviewsDialog from "@/components/delivery/StoreReviewsDialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function RestaurantPage() {
  const { slug } = useParams();
  const { store, categories, items, loading, notFound } = useStoreBySlug(slug);
  const { add } = useCart();
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const nav = useNavigate();
  const [openItem, setOpenItem] = useState<MenuItem | null>(null);
  const [ratingSummary, setRatingSummary] = useState<{ average: number; total: number } | null>(null);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  useEffect(() => {
    if (store) applyStoreTheme(store);
    return () => { resetTheme(); };
  }, [store]);

  // Carrega resumo de avaliações pra exibir no header
  useEffect(() => {
    if (!store?.id) return;
    let cancel = false;
    (async () => {
      const { data } = await supabase.from("store_ratings").select("*").eq("store_id", store.id).maybeSingle();
      if (cancel || !data) return;
      setRatingSummary({ average: Number((data as any).average), total: Number((data as any).total) });
    })();
    return () => { cancel = true; };
  }, [store?.id]);

  // Esconde itens pausados / fora de horário / indisponíveis. Categorias sem
  // itens visíveis também somem (do menu e da navegação sticky).
  const grouped = useMemo(
    () => categories
      .map(c => ({
        ...c,
        items: items.filter(i => i.category_id === c.id && !isHiddenForCustomer(i, c)),
      }))
      .filter(c => c.items.length > 0),
    [categories, items],
  );

  const onAddClick = async (item: MenuItem) => {
    if (!store) return;
    // Checar se item tem grupos de complementos
    const { count } = await (await import("@/integrations/supabase/client")).supabase
      .from("modifier_groups").select("id", { count: "exact", head: true }).eq("item_id", item.id);
    if ((count ?? 0) > 0) {
      setOpenItem(item);
    } else {
      add({ id: item.id, name: item.name, price: effectivePrice(item), image_url: item.image_url }, store.id, store.slug);
      toast.success(`${item.name} adicionado`);
    }
  };

  if (notFound) return <Navigate to="/" replace />;
  if (loading || !store) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;

  return (
    <div className="min-h-screen pb-32">
      <div className="relative h-72 md:h-96 overflow-hidden bg-secondary">
        {store.banner_url ? (
          <img src={store.banner_url} alt={store.name} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-primary opacity-40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />
        <Link to="/" className="absolute top-4 left-4 grid h-10 w-10 place-items-center rounded-full glass">
          <ArrowLeft className="h-5 w-5" />
        </Link>
      </div>

      <div className="mx-auto max-w-3xl px-4 -mt-20 relative animate-fade-up">
        <div className="rounded-3xl bg-gradient-card border border-border shadow-card p-6 flex gap-4 items-start">
          {store.logo_url && <img src={store.logo_url} alt="" className="h-16 w-16 rounded-2xl object-cover border border-border" />}
          <div className="flex-1 min-w-0">
            <p className="text-xs uppercase tracking-widest text-primary">{store.cuisine ?? "Restaurante"}</p>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mt-1" style={{ fontFamily: `var(--display-font, 'Sora')` }}>{store.name}</h1>
            {store.description && <p className="text-sm text-muted-foreground mt-2">{store.description}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Clock className="h-4 w-4" />25–40 min</span>
              <span className="text-muted-foreground">•</span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Bike className="h-4 w-4" />{store.delivery_fee === 0 ? "Entrega grátis" : formatBRL(store.delivery_fee)}</span>
              {store.min_order > 0 && (<><span className="text-muted-foreground">•</span><span className="text-muted-foreground">mín {formatBRL(store.min_order)}</span></>)}
              {ratingSummary && ratingSummary.total > 0 && (
                <>
                  <span className="text-muted-foreground">•</span>
                  <button
                    type="button"
                    onClick={() => setReviewsOpen(true)}
                    aria-label={`Ver avaliações: ${ratingSummary.average.toFixed(1)} estrelas`}
                    className="inline-flex items-center gap-1.5 text-warning font-medium hover:opacity-80 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-warning/60 rounded">
                    <Star className="h-4 w-4 fill-warning" />
                    {ratingSummary.average.toFixed(1)}
                    <span className="text-muted-foreground font-normal">({ratingSummary.total})</span>
                  </button>
                </>
              )}
            </div>
            {store.is_paused && <p className="mt-3 text-warning text-sm font-medium">⏸ Loja temporariamente pausada — pedidos suspensos.</p>}
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <Link to="/meus-pedidos" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition">
            <Receipt className="h-3.5 w-3.5" /> Meus pedidos
          </Link>
        </div>
      </div>

      {grouped.length > 0 && (
        <div className="sticky top-0 z-20 glass border-b border-border/40 mt-6">
          <div className="mx-auto max-w-3xl px-4 py-3 flex gap-2 overflow-x-auto scrollbar-hide">
            {grouped.map(c => (
              <button key={c.id} onClick={() => sectionRefs.current[c.id]?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="shrink-0 rounded-full px-4 h-9 text-sm font-medium bg-card border border-border hover:border-primary/60 hover:text-primary transition">{c.name}</button>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-3xl px-4 pt-8 space-y-10">
        {grouped.length === 0 && (
          <div className="rounded-3xl border border-border bg-card/50 p-12 text-center text-muted-foreground">
            Cardápio em breve.
          </div>
        )}
        {grouped.map(cat => (
          <section key={cat.id} ref={(el) => { sectionRefs.current[cat.id] = el; }}>
            <h2 className="text-xl font-semibold tracking-tight mb-4">{cat.name}</h2>
            <div className="space-y-3">
              {cat.items.map((item, i) => (
                <div key={item.id} className="group flex gap-4 rounded-2xl bg-card border border-border hover:border-primary/40 p-3 transition-all animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {item.is_popular && <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary uppercase tracking-wider"><Flame className="h-3 w-3" />Popular</span>}
                      {item.promo_price && Number(item.promo_price) > 0 && <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-warning/20 text-warning">Promo</span>}
                    </div>
                    <h3 className="font-semibold mt-0.5">{item.name}</h3>
                    {item.description && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{item.description}</p>}
                    <div className="mt-3 flex items-center gap-2">
                      <p className="font-semibold text-primary">{formatBRL(effectivePrice(item))}</p>
                      {item.promo_price && Number(item.promo_price) > 0 && (
                        <p className="text-xs text-muted-foreground line-through">{formatBRL(item.price)}</p>
                      )}
                    </div>
                  </div>
                  <div className="relative shrink-0">
                    <div className="h-24 w-24 rounded-xl overflow-hidden bg-secondary">
                      {item.image_url ? <img src={item.image_url} alt={item.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="h-full w-full grid place-items-center text-2xl opacity-30">🍴</div>}
                    </div>
                    <button disabled={store.is_paused}
                      onClick={() => onAddClick(item)}
                      className="absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition-transform hover:scale-110 active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
                      aria-label="Adicionar"><Plus className="h-5 w-5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}

      </div>

      <CartBar />

      <ItemModifiersDialog
        item={openItem}
        onClose={() => setOpenItem(null)}
        onConfirm={({ qty, notes, selected, unitPrice }) => {
          if (!openItem || !store) return;
          add({
            id: openItem.id, name: openItem.name,
            price: effectivePrice(openItem),
            image_url: openItem.image_url,
            modifiers: selected, notes, unitPrice, qty,
          }, store.id, store.slug);
          toast.success(`${openItem.name} adicionado`);
          setOpenItem(null);
        }}
      />

      {store && (
        <StoreReviewsDialog
          open={reviewsOpen}
          onClose={() => setReviewsOpen(false)}
          storeId={store.id}
          storeName={store.name}
        />
      )}
    </div>
  );
}
