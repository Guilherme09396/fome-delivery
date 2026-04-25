import { Link } from "react-router-dom";
import { Star, Clock, Bike } from "lucide-react";
import type { Store } from "@/types/store";
import { formatBRL } from "@/types/store";

export default function StoreCard({ s, index = 0 }: { s: Store; index?: number }) {
  return (
    <Link to={`/loja/${s.slug}`} className="group block animate-fade-up" style={{ animationDelay: `${index * 60}ms` }}>
      <div className="relative overflow-hidden rounded-3xl shadow-card bg-gradient-card border border-border/50 transition-[transform,box-shadow] duration-500 ease-out group-hover:-translate-y-1 group-hover:shadow-glow">
        <div className="aspect-[16/10] overflow-hidden bg-secondary">
          {s.banner_url ? (
            <img src={s.banner_url} alt={s.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110" />
          ) : (
            <div className="h-full w-full grid place-items-center text-6xl opacity-40">🍽️</div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />
        </div>
        <div className="absolute top-3 left-3 flex gap-2">
          {s.delivery_fee === 0 && <span className="bg-gradient-primary text-primary-foreground text-xs font-semibold px-2.5 py-1 rounded-full">Entrega grátis</span>}
          {s.is_paused && <span className="glass text-xs font-medium px-2.5 py-1 rounded-full">Pausada</span>}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-semibold text-base truncate">{s.name}</h3>
              <p className="text-xs text-muted-foreground truncate">{s.cuisine ?? "Restaurante"}</p>
            </div>
            <div className="flex items-center gap-1 text-sm shrink-0">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" /><span className="font-medium">Novo</span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />20–35 min</span>
            <span className="opacity-40">•</span>
            <span className="inline-flex items-center gap-1"><Bike className="h-3.5 w-3.5" />{s.delivery_fee === 0 ? "Grátis" : formatBRL(s.delivery_fee)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
