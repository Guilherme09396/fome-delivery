import { useMemo, useRef } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import { ArrowLeft, Star, Clock, Bike, Plus, Flame } from "lucide-react";
import { findRestaurant, formatBRL } from "@/data/restaurants";
import { useCart } from "@/context/CartContext";
import CartBar from "@/components/delivery/CartBar";

export default function RestaurantPage() {
  const { id } = useParams();
  const r = id ? findRestaurant(id) : undefined;
  const { add } = useCart();
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  if (!r) return <Navigate to="/" replace />;

  const categories = useMemo(() => r.menu.map(c => c.name), [r]);

  return (
    <div className="min-h-screen pb-32">
      {/* Banner */}
      <div className="relative h-72 md:h-96 overflow-hidden">
        <img src={r.image} alt={r.name} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />
        <Link to="/" className="absolute top-4 left-4 grid h-10 w-10 place-items-center rounded-full glass">
          <ArrowLeft className="h-5 w-5" />
        </Link>
      </div>

      {/* Header info */}
      <div className="mx-auto max-w-3xl px-4 -mt-20 relative animate-fade-up">
        <div className="rounded-3xl bg-gradient-card border border-border shadow-card p-6">
          <p className="text-xs uppercase tracking-widest text-primary">{r.cuisine}</p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mt-1">{r.name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5"><Star className="h-4 w-4 fill-warning text-warning" /><span className="font-semibold">{r.rating}</span><span className="text-muted-foreground">({r.reviews.toLocaleString("pt-BR")})</span></span>
            <span className="text-muted-foreground">•</span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Clock className="h-4 w-4" />{r.deliveryMin}–{r.deliveryMax} min</span>
            <span className="text-muted-foreground">•</span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Bike className="h-4 w-4" />{r.fee === 0 ? "Entrega grátis" : formatBRL(r.fee)}</span>
          </div>
        </div>
      </div>

      {/* Category nav */}
      <div className="sticky top-0 z-20 glass border-b border-border/40 mt-6">
        <div className="mx-auto max-w-3xl px-4 py-3 flex gap-2 overflow-x-auto scrollbar-hide">
          {categories.map(c => (
            <button key={c}
              onClick={() => sectionRefs.current[c]?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="shrink-0 rounded-full px-4 h-9 text-sm font-medium bg-card border border-border hover:border-primary/60 hover:text-primary transition">
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Menu */}
      <div className="mx-auto max-w-3xl px-4 pt-8 space-y-10">
        {r.menu.map(cat => (
          <section key={cat.name} ref={(el) => { sectionRefs.current[cat.name] = el; }}>
            <h2 className="text-xl font-semibold tracking-tight mb-4">{cat.name}</h2>
            <div className="space-y-3">
              {cat.items.map((item, i) => (
                <div key={item.id}
                  className="group flex gap-4 rounded-2xl bg-card border border-border p-3 hover:border-primary/40 transition-all animate-fade-up"
                  style={{ animationDelay: `${i * 40}ms` }}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {item.popular && <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary uppercase tracking-wider"><Flame className="h-3 w-3" />Popular</span>}
                    </div>
                    <h3 className="font-semibold mt-0.5">{item.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{item.description}</p>
                    <p className="mt-3 font-semibold text-primary">{formatBRL(item.price)}</p>
                  </div>
                  <div className="relative shrink-0">
                    <img src={item.image} alt={item.name} loading="lazy" className="h-24 w-24 rounded-xl object-cover" />
                    <button onClick={() => add(item, r.id)}
                      className="absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition-transform hover:scale-110 active:scale-95"
                      aria-label="Adicionar">
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <CartBar />
    </div>
  );
}
