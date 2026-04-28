import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Review, StoreRating } from "@/types/store";
import { StarRating } from "./StarRating";

/** Bloco público de reviews da loja: nota média + lista. */
export default function StoreReviews({ storeId }: { storeId: string }) {
  const [rating, setRating] = useState<StoreRating | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const [{ data: rs }, { data: rv }] = await Promise.all([
        supabase.from("store_ratings").select("*").eq("store_id", storeId).maybeSingle(),
        supabase.from("reviews").select("*").eq("store_id", storeId).order("created_at", { ascending: false }).limit(50),
      ]);
      if (cancel) return;
      setRating((rs ?? null) as unknown as StoreRating | null);
      setReviews((rv ?? []) as unknown as Review[]);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [storeId]);

  if (loading) return null;
  if (!rating || rating.total === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-border bg-card/30 p-6 text-center text-sm text-muted-foreground">
        Esta loja ainda não tem avaliações. Seja o primeiro depois do seu pedido!
      </section>
    );
  }

  const visible = showAll ? reviews : reviews.slice(0, 3);

  return (
    <section className="space-y-4">
      <div className="rounded-3xl bg-card border border-border p-5 flex items-center gap-5">
        <div className="text-center">
          <p className="text-4xl font-bold text-gradient">{Number(rating.average).toFixed(1)}</p>
          <StarRating value={Number(rating.average)} readOnly size={16} />
          <p className="text-xs text-muted-foreground mt-1">{rating.total} avaliação{rating.total === 1 ? "" : "ões"}</p>
        </div>
        <div className="text-sm text-muted-foreground">
          Avaliações reais de quem pediu aqui.
        </div>
      </div>

      <div className="space-y-3">
        {visible.map(r => (
          <article key={r.id} className="rounded-2xl bg-card border border-border p-4">
            <header className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold truncate">{r.customer_name}</p>
                <StarRating value={r.rating} readOnly size={14} />
              </div>
              <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString("pt-BR")}</span>
            </header>
            {r.comment && <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{r.comment}</p>}
          </article>
        ))}
      </div>

      {reviews.length > 3 && (
        <button onClick={() => setShowAll(s => !s)} className="text-sm text-primary hover:underline">
          {showAll ? "Ver menos" : `Ver todas (${reviews.length})`}
        </button>
      )}
    </section>
  );
}