import { Link } from "react-router-dom";
import { Star, Clock, Bike } from "lucide-react";
import type { Restaurant } from "@/data/restaurants";
import { formatBRL } from "@/data/restaurants";

export default function RestaurantCard({ r, index = 0 }: { r: Restaurant; index?: number }) {
  return (
    <Link
      to={`/r/${r.id}`}
      className="group block animate-fade-up"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="relative overflow-hidden rounded-3xl shadow-card bg-gradient-card border border-border/50 transition-[transform,box-shadow] duration-500 ease-out group-hover:-translate-y-1 group-hover:shadow-glow">
        <div className="aspect-[16/10] overflow-hidden">
          <img
            src={r.image} alt={r.name} loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />
        </div>

        <div className="absolute top-3 left-3 flex gap-2">
          {r.fast && <span className="glass text-xs font-medium px-2.5 py-1 rounded-full text-foreground">⚡ Rápido</span>}
          {r.freeDelivery && <span className="bg-gradient-primary text-primary-foreground text-xs font-semibold px-2.5 py-1 rounded-full">Grátis</span>}
        </div>

        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-semibold text-base truncate">{r.name}</h3>
              <p className="text-xs text-muted-foreground truncate">{r.cuisine}</p>
            </div>
            <div className="flex items-center gap-1 text-sm shrink-0">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              <span className="font-medium">{r.rating}</span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{r.deliveryMin}–{r.deliveryMax}min</span>
            <span className="opacity-40">•</span>
            <span className="inline-flex items-center gap-1"><Bike className="h-3.5 w-3.5" />{r.fee === 0 ? "Grátis" : formatBRL(r.fee)}</span>
            <span className="opacity-40">•</span>
            <span>{r.distanceKm.toFixed(1)} km</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
