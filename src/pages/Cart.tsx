import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2, Tag, CreditCard, Wallet, QrCode, MapPin, User, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useStoreBySlug } from "@/hooks/useStore";
import { useAuth } from "@/hooks/useAuth";
import { applyStoreTheme, resetTheme } from "@/lib/applyStoreTheme";
import QuantityStepper from "@/components/delivery/QuantityStepper";
import { formatBRL, type PaymentMethod, PAYMENT_LABEL } from "@/types/store";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getGuestProfile, saveGuestProfile, pushGuestOrder } from "@/lib/guestProfile";
import { geocodeAddress, geocodeStructured, haversineKm, pickZone, type DeliveryZone, type GeoAccuracy } from "@/lib/geocoding";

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
  const [cep, setCep] = useState("");
  const [number, setNumber] = useState("");
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [changeFor, setChangeFor] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  // Zonas de entrega
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [zoneFee, setZoneFee] = useState<number | null>(null);
  const [zoneMinutes, setZoneMinutes] = useState<number | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [zoneError, setZoneError] = useState<string | null>(null);
  const [resolvingZone, setResolvingZone] = useState(false);
  /** Coordenadas exatas do endereço, calculadas no checkout. Salvas junto do pedido. */
  const [customerGeo, setCustomerGeo] = useState<{ lat: number; lng: number } | null>(null);
  /** Precisão do geocoding ("rooftop" / "street" / "centroid"). Salva no pedido. */
  const [geoAccuracy, setGeoAccuracy] = useState<GeoAccuracy | null>(null);
  /** Componentes estruturados do endereço — preenchidos por busca de CEP. */
  const [addrParts, setAddrParts] = useState<{
    street: string | null; neighborhood: string | null; city: string | null; uf: string | null;
  }>({ street: null, neighborhood: null, city: null, uf: null });

  useEffect(() => { if (store) applyStoreTheme(store); return () => { resetTheme(); }; }, [store]);

  // Pré-fill: localStorage primeiro, user depois
  useEffect(() => {
    const g = getGuestProfile();
    if (g.name) setName(g.name);
    if (g.phone) setPhone(g.phone);
    if (g.address) setAddress(g.address);
    if (g.complement) setComplement(g.complement);
    if (user?.user_metadata) {
      if (!g.name && user.user_metadata.full_name) setName(user.user_metadata.full_name);
      if (!g.phone && user.user_metadata.phone) setPhone(user.user_metadata.phone);
    }
  }, [user]); // eslint-disable-line

  // Carrega zonas se o modo for "zones"
  useEffect(() => {
    if (!store || store.delivery_mode !== "zones") { setZones([]); return; }
    (async () => {
      const { data } = await supabase.from("delivery_zones").select("*").eq("store_id", store.id).order("max_km");
      setZones((data ?? []) as unknown as DeliveryZone[]);
    })();
  }, [store]);

  // Calcula automaticamente a taxa quando endereço muda (debounced).
  // Sempre tenta geocodar (mesmo no modo "fixed") para salvar a localização exata no pedido.
  useEffect(() => {
    if (!store) return;
    const isZones = store.delivery_mode === "zones";
    if (isZones && (!store.geocode_lat || !store.geocode_lng)) {
      setZoneError("A loja ainda não configurou a localização. Avise o atendente.");
      return;
    }
    if (address.trim().length < 8) {
      setZoneFee(null); setDistanceKm(null); setZoneError(null); setCustomerGeo(null); setGeoAccuracy(null);
      return;
    }
    setResolvingZone(true);
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 5000);
    const handle = setTimeout(async () => {
      try {
        // Se temos componentes estruturados (CEP buscado), usa geocoding preciso.
        let res: { point: { lat: number; lng: number }; accuracy: GeoAccuracy } | null = null;
        if (addrParts.street && addrParts.city) {
          res = await geocodeStructured({
            cep: cep.replace(/\D/g, "") || null,
            street: addrParts.street,
            number: number.trim() || null,
            neighborhood: addrParts.neighborhood,
            city: addrParts.city,
            uf: addrParts.uf,
          }, ctrl.signal);
        }
        // Fallback: string livre
        if (!res) {
          const p = await geocodeAddress(address);
          if (p) res = { point: p, accuracy: "street" as GeoAccuracy };
        }
        if (!res) {
          setCustomerGeo(null);
          setGeoAccuracy(null);
          if (isZones) {
            setZoneError("Endereço não encontrado. Inclua rua, número, bairro e cidade.");
            setZoneFee(null); setZoneMinutes(null); setDistanceKm(null);
          }
          return;
        }
        setCustomerGeo(res.point);
        setGeoAccuracy(res.accuracy);
        if (!isZones) { setZoneError(null); return; }
        const dist = haversineKm({ lat: store.geocode_lat!, lng: store.geocode_lng! }, res.point);
        setDistanceKm(dist);
        const r = pickZone(zones, dist);
        if (!r.ok) { setZoneError(`Endereço fora da área de entrega (${dist.toFixed(1)} km).`); setZoneFee(null); setZoneMinutes(null); }
        else { setZoneFee(Number(r.zone.fee)); setZoneMinutes(Number(r.zone.est_minutes) || null); setZoneError(null); }
      } catch {
        if (isZones) setZoneError("Não conseguimos calcular a distância agora. Tente novamente.");
      } finally {
        clearTimeout(timeout);
        setResolvingZone(false);
      }
    }, 800);
    return () => { clearTimeout(handle); clearTimeout(timeout); ctrl.abort(); };
  }, [address, number, cep, addrParts, store, zones]);

  const fee = store?.delivery_mode === "zones"
    ? (zoneFee ?? 0)
    : Number(store?.delivery_fee ?? 0);
  const discount = coupon.trim().toUpperCase() === "FOME10" ? subtotal * 0.1 : 0;
  const total = subtotal + fee - discount;
  const minOrder = Number(store?.min_order ?? 0);
  const belowMin = subtotal < minOrder;
  const zoneBlocking = store?.delivery_mode === "zones" && (zoneFee === null || !!zoneError);

  const allowedPayments = useMemo<PaymentMethod[]>(() => {
    const arr = (store?.accepted_payment_methods ?? ["cash","pix","card_on_delivery"]) as PaymentMethod[];
    return arr;
  }, [store]);

  useEffect(() => {
    if (allowedPayments.length && !allowedPayments.includes(pay)) setPay(allowedPayments[0]);
  }, [allowedPayments]); // eslint-disable-line

  const lookupCep = async () => {
    const raw = cep.replace(/\D/g, "");
    if (raw.length !== 8) { setCepError("CEP inválido. Use 8 dígitos."); return; }
    setCepLoading(true); setCepError(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
      const data = await res.json();
      if (!res.ok || data.erro) { setCepError("CEP não encontrado."); return; }
      const parts = [
        data.logradouro,
        number.trim() ? number.trim() : null,
        data.bairro,
        data.localidade && data.uf ? `${data.localidade} - ${data.uf}` : (data.localidade ?? null),
      ].filter(Boolean);
      setAddress(parts.join(", "));
      setAddrParts({
        street: data.logradouro || null,
        neighborhood: data.bairro || null,
        city: data.localidade || null,
        uf: data.uf || null,
      });
    } catch {
      setCepError("Não foi possível consultar o CEP agora.");
    } finally {
      setCepLoading(false);
    }
  };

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
    if (zoneBlocking) { toast.error(zoneError ?? "Não conseguimos calcular a taxa de entrega"); return; }
    setSubmitting(true);

    // Persiste perfil guest
    saveGuestProfile({ name: name.trim(), phone: phone.trim(), address: address.trim(), complement: complement.trim() });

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
      _estimated_minutes: (store.delivery_mode === "zones" && zoneMinutes ? zoneMinutes : (store.default_prep_minutes ?? 30)),
      _auto_accept: !!store.auto_accept,
      _items: itemsPayload as any,
      _geocode_lat: customerGeo?.lat ?? null,
      _geocode_lng: customerGeo?.lng ?? null,
    });

    const created = Array.isArray(data) ? data[0] : (data as any);
    if (error || !created?.id) {
      setSubmitting(false);
      toast.error(error?.message ?? "Falha ao criar pedido");
      return;
    }

    // Salva precisão da localização separadamente (campo opcional do schema).
    if (geoAccuracy) {
      await supabase.from("orders").update({ geocode_accuracy: geoAccuracy } as any).eq("id", created.id);
    }

    // Salva no histórico do dispositivo
    pushGuestOrder({ id: created.id, storeSlug: slug ?? "", code: created.code, createdAt: new Date().toISOString() });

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
          <div className="grid grid-cols-2 sm:grid-cols-[1fr_120px_auto] gap-2">
            <input
              value={cep}
              onChange={e => setCep(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); lookupCep(); } }}
              placeholder="CEP (opcional, agiliza a busca)"
              inputMode="numeric"
              className="col-span-2 sm:col-span-1 h-12 rounded-xl bg-background border border-border px-4 text-base focus:outline-none focus:ring-2 focus:ring-primary/60"
            />
            <input
              value={number}
              onChange={e => setNumber(e.target.value)}
              placeholder="Número"
              inputMode="numeric"
              className="h-12 rounded-xl bg-background border border-border px-4 text-base focus:outline-none focus:ring-2 focus:ring-primary/60"
            />
            <button
              type="button"
              onClick={lookupCep}
              disabled={cepLoading}
              className="h-12 px-4 rounded-xl bg-gradient-primary text-primary-foreground font-medium inline-flex items-center justify-center gap-1.5 shadow-glow disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {cepLoading ? "..." : "Buscar"}
            </button>
          </div>
          {cepError && <p className="text-xs text-destructive">{cepError}</p>}
          <input value={address} onChange={e => setAddress(e.target.value)} placeholder="Rua, número, bairro"
            className="w-full h-12 rounded-xl bg-background border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          <input value={complement} onChange={e => setComplement(e.target.value)} placeholder="Complemento (apto, casa)"
            className="w-full h-12 rounded-xl bg-background border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observações (ponto de referência, sem cebola, etc)" rows={2}
            className="w-full rounded-xl bg-background border border-border px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/60" />
          {store?.delivery_mode === "zones" && (
            <div className="text-xs">
              {resolvingZone && <p className="text-muted-foreground">Calculando distância...</p>}
              {!resolvingZone && distanceKm !== null && zoneFee !== null && !zoneError && (
                <p className="text-success">📍 {distanceKm.toFixed(1)} km da loja • Taxa: {formatBRL(zoneFee)}{zoneMinutes ? ` • ~${zoneMinutes} min` : ""}</p>
              )}
              {!resolvingZone && zoneError && <p className="text-destructive">{zoneError}</p>}
            </div>
          )}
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
          <Row
            label={store?.delivery_mode === "zones" && distanceKm !== null ? `Taxa de entrega (${distanceKm.toFixed(1)} km)` : "Taxa de entrega"}
            value={store?.delivery_mode === "zones" && zoneFee === null ? "Calcule pelo endereço" : (fee === 0 ? "Grátis" : formatBRL(fee))}
          />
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
          <button onClick={finish} disabled={submitting || belowMin || zoneBlocking} className="w-full h-14 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed">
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