import { useMemo, useState } from "react";
import { Search, MapPin, Zap, BadgePercent, Star, Sparkles } from "lucide-react";
import RestaurantCard from "@/components/delivery/RestaurantCard";
import CartBar from "@/components/delivery/CartBar";
import { restaurants } from "@/data/restaurants";
import heroImg from "@/assets/hero-burger.jpg";

type Filter = "all" | "fast" | "free" | "top";

const filters: { id: Filter; label: string; icon: any }[] = [
  { id: "all", label: "Todos", icon: Sparkles },
  { id: "fast", label: "Entrega rápida", icon: Zap },
  { id: "free", label: "Frete grátis", icon: BadgePercent },
  { id: "top", label: "Melhor avaliados", icon: Star },
];

export default function Index() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const list = useMemo(() => {
    let l = restaurants;
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter(r => r.name.toLowerCase().includes(s) || r.cuisine.toLowerCase().includes(s) || r.tags.some(t => t.toLowerCase().includes(s)));
    }
    if (filter === "fast") l = l.filter(r => r.fast);
    if (filter === "free") l = l.filter(r => r.freeDelivery);
    if (filter === "top") l = [...l].sort((a, b) => b.rating - a.rating);
    return l;
  }, [q, filter]);

  const popular = useMemo(() => [...restaurants].sort((a, b) => b.reviews - a.reviews).slice(0, 4), []);

  return (
    <div className="min-h-screen pb-32">
      {/* Top bar */}
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground font-bold shadow-glow">F</span>
            <div className="leading-tight">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Entrega em</p>
              <p className="text-sm font-semibold flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-primary" /> Av. Paulista, 1500</p>
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 grid md:grid-cols-2 gap-8 items-center">
          <div className="animate-fade-up">
            <p className="text-xs uppercase tracking-[0.25em] text-primary mb-3">Fome inteligente</p>
            <h1 className="font-bold text-4xl md:text-6xl leading-[1.05] tracking-tight">
              Sua próxima refeição,<br/>
              <span className="text-gradient">em minutos.</span>
            </h1>
            <p className="mt-4 text-muted-foreground max-w-md">Os melhores restaurantes da sua região, entrega ultrarrápida e zero burocracia.</p>

            <div className="mt-6 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <input
                value={q} onChange={e => setQ(e.target.value)}
                placeholder="Busque por restaurante ou prato"
                className="w-full h-14 rounded-2xl bg-card border border-border pl-12 pr-4 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary transition"
              />
            </div>
          </div>

          <div className="relative animate-scale-in">
            <div className="absolute -inset-10 bg-gradient-glow blur-3xl opacity-70 pointer-events-none" />
            <img src={heroImg} alt="Smash burger premium" width={1600} height={900}
              className="relative rounded-3xl shadow-card object-cover aspect-[16/10]" />
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="sticky top-[60px] z-20 glass border-y border-border/40">
        <div className="mx-auto max-w-6xl px-4 py-3 flex gap-2 overflow-x-auto scrollbar-hide">
          {filters.map(f => {
            const active = filter === f.id;
            const Icon = f.icon;
            return (
              <button key={f.id} onClick={() => setFilter(f.id)}
                className={`shrink-0 inline-flex items-center gap-2 rounded-full px-4 h-10 text-sm font-medium border transition-all ${
                  active ? "bg-gradient-primary text-primary-foreground border-transparent shadow-soft" : "bg-card border-border text-foreground hover:border-primary/60"
                }`}>
                <Icon className="h-4 w-4" />{f.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular */}
      {filter === "all" && !q && (
        <section className="mx-auto max-w-6xl px-4 pt-8">
          <div className="flex items-end justify-between mb-4">
            <h2 className="text-2xl font-semibold tracking-tight">Em alta agora</h2>
            <span className="text-xs text-muted-foreground">Pedidos populares na sua região</span>
          </div>
          <div className="flex gap-4 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-2">
            {popular.map((r, i) => (
              <div key={r.id} className="w-72 shrink-0">
                <RestaurantCard r={r} index={i} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Grid */}
      <section className="mx-auto max-w-6xl px-4 pt-10">
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          {q ? `Resultados para "${q}"` : "Restaurantes perto de você"}
        </h2>
        {list.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card/50 p-12 text-center text-muted-foreground">
            Nenhum restaurante encontrado.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {list.map((r, i) => <RestaurantCard key={r.id} r={r} index={i} />)}
          </div>
        )}
      </section>

      <CartBar />
    </div>
  );
}
