import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, Tag, CreditCard, Wallet, QrCode } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useStoreBySlug } from "@/hooks/useStore";
import { applyStoreTheme, resetTheme } from "@/lib/applyStoreTheme";
import QuantityStepper from "@/components/delivery/QuantityStepper";
import { formatBRL } from "@/types/store";

export default function Cart() {
  const { slug } = useParams();
  const { store } = useStoreBySlug(slug);
  const { lines, setQty, remove, subtotal, clear } = useCart();
  const nav = useNavigate();
  const [coupon, setCoupon] = useState("");
  const [pay, setPay] = useState<"pix" | "card" | "cash">("pix");

  useEffect(() => { if (store) applyStoreTheme(store); return () => { resetTheme(); }; }, [store]);

  const fee = store?.delivery_fee ?? 0;
  const discount = coupon.trim().toUpperCase() === "FOME10" ? subtotal * 0.1 : 0;
  const total = subtotal + Number(fee) - discount;

  if (lines.length === 0) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="px-4 py-4 flex items-center gap-3">
          <Link to={slug ? `/loja/${slug}` : "/"} className="grid h-10 w-10 place-items-center rounded-full bg-card border border-border"><ArrowLeft className="h-5 w-5" /></Link>
          <h1 className="text-lg font-semibold">Carrinho</h1>
        </header>
        <div className="flex-1 grid place-items-center px-6">
          <div className="text-center max-w-sm">
            <div className="text-6xl mb-4">🍽️</div>
            <h2 className="text-2xl font-semibold">Seu carrinho está vazio</h2>
            <p className="text-muted-foreground mt-2">Volte ao cardápio e escolha algo delicioso.</p>
            <Link to={slug ? `/loja/${slug}` : "/"} className="inline-flex mt-6 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-6 h-12 font-semibold shadow-glow">Ver cardápio</Link>
          </div>
        </div>
      </div>
    );
  }

  const finish = () => {
    const id = Math.random().toString(36).slice(2, 8).toUpperCase();
    nav(`/loja/${slug}/order/${id}`);
    setTimeout(() => clear(), 300);
  };

  const payOptions = [
    { id: "pix", label: "Pix", Icon: QrCode },
    { id: "card", label: "Cartão", Icon: CreditCard },
    { id: "cash", label: "Dinheiro", Icon: Wallet },
  ] as const;

  return (
    <div className="min-h-screen pb-40">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center gap-3">
          <Link to={slug ? `/loja/${slug}` : "/"} className="grid h-10 w-10 place-items-center rounded-full bg-card border border-border"><ArrowLeft className="h-5 w-5" /></Link>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Pedido em</p>
            <h1 className="font-semibold truncate">{store?.name ?? "Carrinho"}</h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-6 space-y-6 animate-fade-up">
        <section className="space-y-3">
          {lines.map(l => (
            <div key={l.id} className="flex gap-3 rounded-2xl bg-card border border-border p-3">
              <div className="h-20 w-20 rounded-xl overflow-hidden bg-secondary">
                {l.image_url ? <img src={l.image_url} alt={l.name} className="h-full w-full object-cover" /> : <div className="h-full w-full grid place-items-center text-2xl opacity-30">🍴</div>}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold truncate">{l.name}</h3>
                <p className="text-sm text-primary font-semibold mt-1">{formatBRL(l.price * l.qty)}</p>
                <div className="mt-3 flex items-center justify-between">
                  <QuantityStepper value={l.qty} onChange={n => setQty(l.id, n)} />
                  <button onClick={() => remove(l.id)} className="text-muted-foreground hover:text-destructive transition-colors p-2" aria-label="Remover"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section>
          <label className="text-sm font-medium flex items-center gap-2 mb-2"><Tag className="h-4 w-4 text-primary" />Cupom</label>
          <input value={coupon} onChange={e => setCoupon(e.target.value)} placeholder="Tente FOME10"
            className="w-full h-12 rounded-xl bg-card border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary transition" />
          {discount > 0 && <p className="text-success text-sm mt-2">✓ Cupom aplicado: -{formatBRL(discount)}</p>}
        </section>

        <section>
          <h3 className="text-sm font-medium mb-3">Pagamento</h3>
          <div className="grid grid-cols-3 gap-2">
            {payOptions.map(({ id, label, Icon }) => (
              <button key={id} onClick={() => setPay(id)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-all ${pay === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50"}`}>
                <Icon className="h-5 w-5" /><span className="text-sm font-medium">{label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-card border border-border p-4 space-y-2 text-sm">
          <Row label="Subtotal" value={formatBRL(subtotal)} />
          <Row label="Taxa de entrega" value={Number(fee) === 0 ? "Grátis" : formatBRL(Number(fee))} />
          {discount > 0 && <Row label="Desconto" value={`-${formatBRL(discount)}`} accent="success" />}
          <div className="border-t border-border pt-2 mt-2 flex items-center justify-between">
            <span className="font-semibold">Total</span>
            <span className="font-bold text-lg text-gradient">{formatBRL(total)}</span>
          </div>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 glass border-t border-border/40 px-4 py-4">
        <div className="mx-auto max-w-2xl">
          <button onClick={finish} className="w-full h-14 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow transition-transform hover:scale-[1.01] active:scale-[0.99]">
            Finalizar pedido • {formatBRL(total)}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: "success" }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={accent === "success" ? "text-success font-medium" : "font-medium"}>{value}</span>
    </div>
  );
}
