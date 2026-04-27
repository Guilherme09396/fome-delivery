import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, Tag, CreditCard, Wallet, QrCode, MapPin, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useStoreBySlug } from "@/hooks/useStore";
import { useAuth } from "@/hooks/useAuth";
import { applyStoreTheme, resetTheme } from "@/lib/applyStoreTheme";
import QuantityStepper from "@/components/delivery/QuantityStepper";
import { formatBRL, type PaymentMethod, PAYMENT_LABEL } from "@/types/store";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const PAY_OPTIONS: { id: PaymentMethod; Icon: any }[] = [
  { id: "pix", Icon: QrCode },
  { id: "card_on_delivery", Icon: CreditCard },
  { id: "cash", Icon: Wallet },
];

export default function Cart() {
  const { slug } = useParams();
  const { store } = useStoreBySlug(slug);
  const { user } = useAuth();
  const { lines, setQty, remove, subtotal, clear } = useCart();
  const nav = useNavigate();

  const [coupon, setCoupon] = useState("");
  const [pay, setPay] = useState<PaymentMethod>("pix");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [complement, setComplement] = useState("");
  const [notes, setNotes] = useState("");
  const [changeFor, setChangeFor] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { if (store) applyStoreTheme(store); return () => { resetTheme(); }; }, [store]);

  // Pré-fill se logado
  useEffect(() => {
    if (user?.user_metadata) {
      if (!name && user.user_metadata.full_name) setName(user.user_metadata.full_name);
      if (!phone && user.user_metadata.phone) setPhone(user.user_metadata.phone);
    }
  }, [user]); // eslint-disable-line

  const fee = Number(store?.delivery_fee ?? 0);
  const discount = coupon.trim().toUpperCase() === "FOME10" ? subtotal * 0.1 : 0;
  const total = subtotal + fee - discount;
  const minOrder = Number(store?.min_order ?? 0);
  const belowMin = subtotal < minOrder;

  const allowedPayments = useMemo<PaymentMethod[]>(() => {
    const arr = (store?.accepted_payment_methods ?? ["cash","pix","card_on_delivery"]) as PaymentMethod[];
    return arr;
  }, [store]);

  useEffect(() => {
    if (allowedPayments.length && !allowedPayments.includes(pay)) setPay(allowedPayments[0]);
  }, [allowedPayments]); // eslint-disable-line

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

  const finish = async () => {
    if (!store) return;
    if (!name.trim() || !phone.trim() || !address.trim()) {
      toast.error("Preencha nome, telefone e endereço");
      return;
    }
    if (belowMin) { toast.error(`Pedido mínimo: ${formatBRL(minOrder)}`); return; }
    setSubmitting(true);

    const itemsPayload = lines.map(l => ({
      item_id: l.id,
      name: l.name,
      unit_price: l.price,
      quantity: l.qty,
      line_total: l.price * l.qty,
      notes: l.notes || null,
      modifiers: l.modifiers ?? [],
    }));

    const { data, error } = await supabase.rpc("create_order_with_items", {
      _store_id: store.id,
      _customer_name: name.trim(),
      _customer_phone: phone.trim(),
      _delivery_address: address.trim(),
      _delivery_complement: complement.trim(),
      _delivery_notes: notes.trim(),
      _subtotal: subtotal,
      _delivery_fee: fee,
      _discount: discount,
      _total: total,
      _payment_method: pay,
      _change_for: pay === "cash" && changeFor ? Number(changeFor) : null,
      _estimated_minutes: store.default_prep_minutes ?? 30,
      _auto_accept: !!store.auto_accept,
      _items: itemsPayload as any,
    });

    const created = Array.isArray(data) ? data[0] : (data as any);
    if (error || !created?.id) {
      setSubmitting(false);
      toast.error(error?.message ?? "Falha ao criar pedido");
      return;
    }

    setSubmitting(false);
    clear();
    nav(`/loja/${slug}/order/${created.id}`);
  };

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
            <div key={l.lineKey} className="flex gap-3 rounded-2xl bg-card border border-border p-3">
              <div className="h-20 w-20 rounded-xl overflow-hidden bg-secondary">
                {l.image_url ? <img src={l.image_url} alt={l.name} className="h-full w-full object-cover" /> : <div className="h-full w-full grid place-items-center text-2xl opacity-30">🍴</div>}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold truncate">{l.name}</h3>
                {l.modifiers && l.modifiers.length > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                    {l.modifiers.map(m => m.name + (m.price_delta > 0 ? ` (+${formatBRL(m.price_delta)})` : "")).join(" • ")}
                  </p>
                )}
                {l.notes && <p className="text-[11px] italic text-muted-foreground mt-0.5">"{l.notes}"</p>}
                <p className="text-sm text-primary font-semibold mt-1">{formatBRL(l.price * l.qty)}</p>
                <div className="mt-3 flex items-center justify-between">
                  <QuantityStepper value={l.qty} onChange={n => setQty(l.lineKey, n)} />
                  <button onClick={() => remove(l.lineKey)} className="text-muted-foreground hover:text-destructive transition-colors p-2" aria-label="Remover"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-2xl bg-card border border-border p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2"><User className="h-4 w-4 text-primary" />Seus dados</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Nome completo"
              className="h-12 rounded-xl bg-background border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Telefone (WhatsApp)"
              className="h-12 rounded-xl bg-background border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          </div>
        </section>

        <section className="rounded-2xl bg-card border border-border p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" />Endereço de entrega</h3>
          <input value={address} onChange={e => setAddress(e.target.value)} placeholder="Rua, número, bairro"
            className="w-full h-12 rounded-xl bg-background border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          <input value={complement} onChange={e => setComplement(e.target.value)} placeholder="Complemento (apto, casa)"
            className="w-full h-12 rounded-xl bg-background border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observações (ponto de referência, sem cebola, etc)" rows={2}
            className="w-full rounded-xl bg-background border border-border px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/60" />
        </section>

        <section>
          <label className="text-sm font-medium flex items-center gap-2 mb-2"><Tag className="h-4 w-4 text-primary" />Cupom</label>
          <input value={coupon} onChange={e => setCoupon(e.target.value)} placeholder="Tente FOME10"
            className="w-full h-12 rounded-xl bg-card border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          {discount > 0 && <p className="text-success text-sm mt-2">✓ Cupom aplicado: -{formatBRL(discount)}</p>}
        </section>

        <section>
          <h3 className="text-sm font-medium mb-3">Pagamento na entrega</h3>
          <div className="grid grid-cols-3 gap-2">
            {PAY_OPTIONS.filter(o => allowedPayments.includes(o.id)).map(({ id, Icon }) => (
              <button key={id} onClick={() => setPay(id)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-all ${pay === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50"}`}>
                <Icon className="h-5 w-5" /><span className="text-xs font-medium text-center leading-tight">{PAYMENT_LABEL[id]}</span>
              </button>
            ))}
          </div>
          {pay === "cash" && (
            <div className="mt-3">
              <label className="text-xs text-muted-foreground">Troco para quanto?</label>
              <input type="number" value={changeFor} onChange={e => setChangeFor(e.target.value)} placeholder="Ex: 100" className="w-full h-11 rounded-xl bg-card border border-border px-4 mt-1 focus:outline-none focus:ring-2 focus:ring-primary/60" />
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-card border border-border p-4 space-y-2 text-sm">
          <Row label="Subtotal" value={formatBRL(subtotal)} />
          <Row label="Taxa de entrega" value={fee === 0 ? "Grátis" : formatBRL(fee)} />
          {discount > 0 && <Row label="Desconto" value={`-${formatBRL(discount)}`} accent="success" />}
          <div className="border-t border-border pt-2 mt-2 flex items-center justify-between">
            <span className="font-semibold">Total</span>
            <span className="font-bold text-lg text-gradient">{formatBRL(total)}</span>
          </div>
          {belowMin && <p className="text-warning text-xs">Pedido mínimo: {formatBRL(minOrder)}</p>}
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 glass border-t border-border/40 px-4 py-4">
        <div className="mx-auto max-w-2xl">
          <button onClick={finish} disabled={submitting || belowMin} className="w-full h-14 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed">
            {submitting ? "Enviando pedido..." : `Finalizar pedido • ${formatBRL(total)}`}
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