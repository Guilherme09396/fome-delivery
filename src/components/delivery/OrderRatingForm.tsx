import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { StarRating } from "./StarRating";
import type { Order } from "@/types/store";

/** Form de avaliação. Reutilizado em /loja/:slug/order/:id e /meus-pedidos. */
export default function OrderRatingForm({ order, onDone }: { order: Order; onDone?: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (order.status !== "delivered") return null;

  const submit = async () => {
    if (rating < 1) { toast.error("Selecione de 1 a 5 estrelas"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("reviews").insert({
      order_id: order.id,
      store_id: order.store_id,
      customer_user_id: order.customer_user_id,
      customer_name: order.customer_name,
      rating,
      comment: comment.trim() || null,
    });
    setSubmitting(false);
    if (error) {
      // 23505 = unique violation se a tabela tiver constraint; 42501 = sem permissão
      toast.error(error.message);
      return;
    }
    toast.success("Obrigado pela avaliação!");
    onDone?.();
  };

  return (
    <section className="rounded-3xl bg-gradient-card border border-primary/30 p-6 space-y-4 animate-fade-up">
      <div>
        <h3 className="font-semibold text-lg">Como foi seu pedido?</h3>
        <p className="text-sm text-muted-foreground">Sua avaliação ajuda outros clientes e melhora a loja.</p>
      </div>
      <StarRating value={rating} onChange={setRating} size={32} />
      <textarea
        value={comment}
        onChange={e => setComment(e.target.value.slice(0, 500))}
        placeholder="Conte como foi a experiência (opcional)"
        rows={3}
        className="w-full rounded-xl bg-background border border-border px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/60"
      />
      <button onClick={submit} disabled={submitting} className="h-11 px-6 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow disabled:opacity-60">
        {submitting ? "Enviando..." : "Enviar avaliação"}
      </button>
    </section>
  );
}