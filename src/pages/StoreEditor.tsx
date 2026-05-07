import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Eye, Save, Upload, Plus, Trash2, Pause, Play, Power, ListOrdered, BarChart3, Zap, Tag, ChevronDown, ChevronUp, Calendar, Layers, Pencil, X as XIcon, Printer, MapPin, Search, MoreVertical, Copy, ArrowDownUp, Boxes, Library } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Store, MenuCategory, MenuItem, WeekHours, ItemSchedule } from "@/types/store";
import { DAYS, formatBRL, emptySchedule } from "@/types/store";
import ScheduleEditor from "@/components/store/ScheduleEditor";
import ModifiersEditor from "@/components/store/ModifiersEditor";
import ModifierTemplatesDialog from "@/components/store/ModifierTemplatesDialog";
import DeliveryZonesEditor from "@/components/store/DeliveryZonesEditor";
import DriversEditor from "@/components/store/DriversEditor";
import { toast } from "sonner";

const ACCENTS = [
  { label: "Coral", value: "14 100% 60%" },
  { label: "Verde-lima", value: "82 80% 55%" },
  { label: "Roxo", value: "270 80% 65%" },
  { label: "Azul elétrico", value: "210 100% 60%" },
  { label: "Magenta", value: "330 85% 60%" },
  { label: "Âmbar", value: "38 100% 55%" },
];
const FONTS = ["Sora", "Inter", "Playfair Display", "Space Grotesk", "DM Serif Display"];
const LAYOUTS: { value: "list"|"grid"|"featured"; label: string; desc: string }[] = [
  { value: "list", label: "Lista", desc: "Foto à direita, descrição à esquerda. Clássico iFood." },
  { value: "grid", label: "Grade", desc: "Cards quadrados, ótimo pra cardápios visuais." },
  { value: "featured", label: "Destaque", desc: "Hero card grande pra item do dia." },
];

export default function StoreEditor() {
  const { id } = useParams();
  const { user, loading: lauth } = useAuth();
  const nav = useNavigate();
  const [store, setStore] = useState<Store | null>(null);
  const [tab, setTab] = useState<"identidade"|"operacao"|"cardapio"|"entregadores">("identidade");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [denied, setDenied] = useState(false);

  // menu state
  const [cats, setCats] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);

  useEffect(() => { if (!lauth && !user) nav("/auth"); }, [user, lauth, nav]);

  useEffect(() => {
    if (!id || !user) return;
    (async () => {
      setLoading(true);
      const { data: s } = await supabase.from("stores").select("*").eq("id", id).maybeSingle();
      if (!s) { setDenied(true); setLoading(false); return; }
      const { data: link } = await supabase.from("store_owners").select("user_id").eq("store_id", id).eq("user_id", user.id).maybeSingle();
      if (!link) { setDenied(true); setLoading(false); return; }
      setStore(s as unknown as Store);
      const [{ data: c }, { data: i }] = await Promise.all([
        supabase.from("menu_categories").select("*").eq("store_id", id).order("position"),
        supabase.from("menu_items").select("*").eq("store_id", id).order("position"),
      ]);
      setCats((c ?? []) as unknown as MenuCategory[]);
      setItems((i ?? []) as unknown as MenuItem[]);
      setLoading(false);
    })();
  }, [id, user]);

  if (denied) return <Navigate to="/painel" replace />;
  if (loading || !store) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;

  const update = (patch: Partial<Store>) => setStore(prev => prev ? { ...prev, ...patch } : prev);

  const save = async () => {
    if (!store) return;
    setSaving(true);
    const { id: _, ...payload } = store;
    const { error } = await supabase.from("stores").update(payload as any).eq("id", store.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Loja atualizada");
  };

  const upload = async (file: File, field: "logo_url" | "banner_url") => {
    const path = `${store.id}/${field}-${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("store-assets").upload(path, file, { upsert: true });
    if (error) { toast.error(error.message); return; }
    const { data } = supabase.storage.from("store-assets").getPublicUrl(path);
    update({ [field]: data.publicUrl } as any);
    toast.success("Imagem enviada — não esqueça de salvar");
  };

  return (
    <div className="min-h-screen pb-32">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/painel" className="grid h-9 w-9 place-items-center rounded-full bg-card border border-border"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Editando</p>
              <h1 className="font-semibold truncate">{store.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to={`/loja/${store.slug}`} target="_blank" className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-card border border-border text-sm hover:border-primary/60"><Eye className="h-4 w-4" />Ver loja</Link>
            <Link to={`/painel/loja/${store.id}/pedidos`} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-card border border-border text-sm hover:border-primary/60"><ListOrdered className="h-4 w-4" />Pedidos</Link>
            <Link to={`/painel/loja/${store.id}/relatorios`} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-card border border-border text-sm hover:border-primary/60"><BarChart3 className="h-4 w-4" />Relatórios</Link>
            <button onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow disabled:opacity-60">
              <Save className="h-4 w-4" />{saving ? "Salvando" : "Salvar"}
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-3 flex gap-2">
          {(["identidade","operacao","cardapio","entregadores"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`h-9 px-4 rounded-full text-sm font-medium transition ${tab === t ? "bg-gradient-primary text-primary-foreground shadow-soft" : "bg-card border border-border hover:border-primary/60"}`}>
              {t === "identidade" ? "Identidade" : t === "operacao" ? "Operação" : t === "cardapio" ? "Cardápio" : "Entregadores"}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-8">
        {tab === "identidade" && <IdentidadeTab store={store} update={update} upload={upload} />}
        {tab === "operacao" && <OperacaoTab store={store} update={update} />}
        {tab === "cardapio" && <CardapioTab storeId={store.id} cats={cats} setCats={setCats} items={items} setItems={setItems} />}
        {tab === "entregadores" && (
          <div className="animate-fade-up">
            <DriversEditor storeId={store.id} />
          </div>
        )}
      </main>
    </div>
  );
}

/* ---------- Identidade ---------- */
function IdentidadeTab({ store, update, upload }: { store: Store; update: (p: Partial<Store>) => void; upload: (f: File, field: "logo_url"|"banner_url") => Promise<void> }) {
  return (
    <div className="space-y-6 animate-fade-up">
      <Card title="Marca" desc="Como sua loja aparece para o cliente.">
        <Field label="Nome">
          <input value={store.name} onChange={e => update({ name: e.target.value })} className="w-full h-12 rounded-xl bg-card border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
        </Field>
        <Field label="Tipo de cozinha">
          <input value={store.cuisine ?? ""} onChange={e => update({ cuisine: e.target.value })} placeholder="Ex: Hambúrguer artesanal" className="w-full h-12 rounded-xl bg-card border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" />
        </Field>
        <Field label="Descrição curta">
          <textarea value={store.description ?? ""} onChange={e => update({ description: e.target.value })} rows={3} className="w-full rounded-xl bg-card border border-border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/60" />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <ImageField label="Logo (1:1)" url={store.logo_url} onFile={f => upload(f, "logo_url")} aspect="aspect-square" />
          <ImageField label="Banner (16:9)" url={store.banner_url} onFile={f => upload(f, "banner_url")} aspect="aspect-video" />
        </div>
      </Card>

      <Card title="Cor de destaque" desc="Tinge botões, links e detalhes do app da sua loja.">
        <div className="flex flex-wrap gap-3">
          {ACCENTS.map(a => (
            <button key={a.value} onClick={() => update({ accent_color: a.value })} className={`flex items-center gap-2 h-11 px-4 rounded-full border transition ${store.accent_color === a.value ? "border-foreground" : "border-border"}`}>
              <span className="h-5 w-5 rounded-full" style={{ background: `hsl(${a.value})` }} />
              <span className="text-sm">{a.label}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Tipografia" desc="Define a fonte de títulos e da identidade.">
        <div className="grid sm:grid-cols-2 gap-3">
          {FONTS.map(f => (
            <button key={f} onClick={() => update({ font_family: f })} className={`text-left p-4 rounded-2xl border transition ${store.font_family === f ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40"}`}>
              <p className="text-2xl tracking-tight" style={{ fontFamily: `'${f}', sans-serif` }}>{f}</p>
              <p className="text-xs text-muted-foreground mt-1">{store.font_family === f ? "Selecionada" : "Escolher"}</p>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Modo de cor" desc="Escolha a vibe do seu app.">
        <div className="grid grid-cols-2 gap-3">
          {(["dark","light"] as const).map(m => (
            <button key={m} onClick={() => update({ theme_mode: m })} className={`p-4 rounded-2xl border transition text-left ${store.theme_mode === m ? "border-primary" : "border-border hover:border-primary/40"}`}>
              <div className={`h-16 rounded-xl mb-2 ${m === "dark" ? "bg-[hsl(240_10%_6%)]" : "bg-white"}`} />
              <p className="font-medium">{m === "dark" ? "Escuro" : "Claro"}</p>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Layout do cardápio" desc="Como os pratos aparecem.">
        <div className="grid sm:grid-cols-3 gap-3">
          {LAYOUTS.map(l => (
            <button key={l.value} onClick={() => update({ menu_layout: l.value })} className={`p-4 rounded-2xl border text-left transition ${store.menu_layout === l.value ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40"}`}>
              <p className="font-medium">{l.label}</p>
              <p className="text-xs text-muted-foreground mt-1">{l.desc}</p>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------- Operação ---------- */
function OperacaoTab({ store, update }: { store: Store; update: (p: Partial<Store>) => void }) {
  const setHours = (key: keyof WeekHours, patch: Partial<WeekHours[keyof WeekHours]>) => {
    update({ hours: { ...store.hours, [key]: { ...store.hours[key], ...patch } } });
  };
  return (
    <div className="space-y-6 animate-fade-up">
      <Card title="Status da loja">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => update({ is_active: !store.is_active })} className={`inline-flex items-center gap-2 h-11 px-5 rounded-full border ${store.is_active ? "border-success text-success" : "border-border"}`}>
            <Power className="h-4 w-4" />{store.is_active ? "Ativa (visível na home)" : "Inativa"}
          </button>
          <button onClick={() => update({ is_paused: !store.is_paused })} className={`inline-flex items-center gap-2 h-11 px-5 rounded-full border ${store.is_paused ? "border-warning text-warning" : "border-border"}`}>
            {store.is_paused ? <><Play className="h-4 w-4" />Retomar pedidos</> : <><Pause className="h-4 w-4" />Pausar pedidos</>}
          </button>
          <button onClick={() => update({ auto_accept: !store.auto_accept })} className={`inline-flex items-center gap-2 h-11 px-5 rounded-full border ${store.auto_accept ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>
            <Zap className="h-4 w-4" />Auto-aceitar pedidos {store.auto_accept ? "ON" : "OFF"}
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">Auto-aceitar pula a etapa "Aguardando aceite" e manda o pedido direto para preparo. Use em horários de pico.</p>
      </Card>

      <Card title="Contato e endereço da loja">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Telefone (WhatsApp)">
            <input value={store.phone ?? ""} onChange={e => update({ phone: e.target.value })} placeholder="(11) 99999-9999" className="w-full h-12 rounded-xl bg-card border border-border px-4" />
          </Field>
          <Field label="Endereço da loja">
            <input value={store.address ?? ""} onChange={e => update({ address: e.target.value })} placeholder="Rua, número - Bairro" className="w-full h-12 rounded-xl bg-card border border-border px-4" />
          </Field>
        </div>
      </Card>

      <Card title="Entrega" desc="Quanto cobra e até onde entrega.">
        <div className="grid sm:grid-cols-2 gap-3">
          <button onClick={() => update({ delivery_mode: "fixed" })} className={`p-3 rounded-2xl border text-left ${(store.delivery_mode ?? "fixed") === "fixed" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
            <div className="font-medium">Taxa fixa</div>
            <p className="text-xs text-muted-foreground mt-1">Mesmo valor pra todo cliente.</p>
          </button>
          <button onClick={() => update({ delivery_mode: "zones" })} className={`p-3 rounded-2xl border text-left ${store.delivery_mode === "zones" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
            <div className="font-medium flex items-center gap-1.5"><MapPin className="h-4 w-4" />Por distância (km)</div>
            <p className="text-xs text-muted-foreground mt-1">Calcula automaticamente pelo endereço do cliente.</p>
          </button>
        </div>

        {(store.delivery_mode ?? "fixed") === "fixed" ? (
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Taxa de entrega (R$)">
              <input type="number" step="0.5" value={store.delivery_fee} onChange={e => update({ delivery_fee: Number(e.target.value) })} className="w-full h-12 rounded-xl bg-card border border-border px-4" />
            </Field>
            <Field label="Pedido mínimo (R$)">
              <input type="number" step="1" value={store.min_order} onChange={e => update({ min_order: Number(e.target.value) })} className="w-full h-12 rounded-xl bg-card border border-border px-4" />
            </Field>
            <Field label="Raio de entrega (km)">
              <input type="number" step="0.5" value={store.delivery_radius_km} onChange={e => update({ delivery_radius_km: Number(e.target.value) })} className="w-full h-12 rounded-xl bg-card border border-border px-4" />
            </Field>
          </div>
        ) : (
          <>
            <Field label="Pedido mínimo (R$)">
              <input type="number" step="1" value={store.min_order} onChange={e => update({ min_order: Number(e.target.value) })} className="w-full sm:w-60 h-12 rounded-xl bg-card border border-border px-4" />
            </Field>
            <DeliveryZonesEditor
              storeId={store.id}
              storeAddress={store.address}
              geocode={{ lat: store.geocode_lat ?? null, lng: store.geocode_lng ?? null }}
              onGeocoded={(lat, lng) => update({ geocode_lat: lat, geocode_lng: lng, delivery_mode: "zones" })}
            />
          </>
        )}
      </Card>

      <Card title="Pagamentos aceitos" desc="Selecione as formas de pagamento na entrega.">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "pix", label: "Pix" },
            { id: "cash", label: "Dinheiro" },
            { id: "card_on_delivery", label: "Cartão na entrega" },
          ].map(m => {
            const active = (store.accepted_payment_methods ?? []).includes(m.id);
            return (
              <button key={m.id} onClick={() => {
                const cur = store.accepted_payment_methods ?? [];
                const next = active ? cur.filter(x => x !== m.id) : [...cur, m.id];
                update({ accepted_payment_methods: next });
              }} className={`h-11 px-5 rounded-full border ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"}`}>
                {m.label}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Tempo de preparo padrão">
        <Field label="Minutos">
          <input type="number" min={5} step={5} value={store.default_prep_minutes ?? 30}
            onChange={e => update({ default_prep_minutes: Number(e.target.value) })}
            className="w-40 h-12 rounded-xl bg-card border border-border px-4" />
        </Field>
        <p className="text-xs text-muted-foreground">Aparece para o cliente como tempo estimado.</p>
      </Card>

      <Card title="Impressão de comandas (Elgin)" desc="Imprima o pedido em impressora térmica 80mm.">
        <PrinterSettings store={store} update={update} />
      </Card>

      <Card title="Horário de funcionamento">
        <div className="space-y-2">
          {DAYS.map(d => {
            const h = store.hours[d.key];
            return (
              <div key={d.key} className="flex items-center gap-3 rounded-xl bg-card border border-border p-3">
                <span className="w-24 font-medium">{d.label}</span>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!h.closed} onChange={e => setHours(d.key, { closed: !e.target.checked })} />
                  Aberto
                </label>
                <input type="time" disabled={h.closed} value={h.open} onChange={e => setHours(d.key, { open: e.target.value })} className="h-9 rounded-lg bg-background border border-border px-2 disabled:opacity-40" />
                <span className="text-muted-foreground">até</span>
                <input type="time" disabled={h.closed} value={h.close} onChange={e => setHours(d.key, { close: e.target.value })} className="h-9 rounded-lg bg-background border border-border px-2 disabled:opacity-40" />
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ---------- Cardápio ---------- */
function CardapioTab({ storeId, cats, setCats, items, setItems }: {
  storeId: string;
  cats: MenuCategory[]; setCats: (v: MenuCategory[]) => void;
  items: MenuItem[]; setItems: (v: MenuItem[]) => void;
}) {
  const [newCat, setNewCat] = useState("");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>(""); // "" = todas
  const [addOpen, setAddOpen] = useState(false);
  const [libOpen, setLibOpen] = useState(false);

  const addCat = async () => {
    if (!newCat.trim()) return;
    const { data, error } = await supabase.from("menu_categories").insert({ store_id: storeId, name: newCat.trim(), position: cats.length }).select().single();
    if (error) return toast.error(error.message);
    setCats([...cats, data as unknown as MenuCategory]);
    setNewCat("");
  };
  const delCat = async (id: string) => {
    if (!confirm("Excluir categoria e todos os itens dela?")) return;
    const { error } = await supabase.from("menu_categories").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setCats(cats.filter(c => c.id !== id));
    setItems(items.filter(i => i.category_id !== id));
  };
  const addItem = async (catId: string) => {
    const { data, error } = await supabase.from("menu_items").insert({ store_id: storeId, category_id: catId, name: "Novo item", price: 0, position: items.filter(i => i.category_id === catId).length }).select().single();
    if (error) return toast.error(error.message);
    setItems([...items, data as unknown as MenuItem]);
  };
  const updItem = async (id: string, patch: Partial<MenuItem>) => {
    setItems(items.map(i => i.id === id ? { ...i, ...patch } as MenuItem : i));
  };
  const saveItem = async (id: string) => {
    const it = items.find(i => i.id === id); if (!it) return;
    const { id: _, store_id: __, category_id, ...rest } = it;
    const { error } = await supabase.from("menu_items").update({
      ...rest,
      price: Number(rest.price),
      promo_price: rest.promo_price === null || rest.promo_price === undefined ? null : Number(rest.promo_price),
      schedule: rest.schedule ?? null,
    } as any).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Item salvo");
  };
  const delItem = async (id: string) => {
    const { error } = await supabase.from("menu_items").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setItems(items.filter(i => i.id !== id));
  };
  const togglePauseItem = async (id: string, paused: boolean) => {
    updItem(id, { is_paused: paused });
    const { error } = await supabase.from("menu_items").update({ is_paused: paused }).eq("id", id);
    if (error) return toast.error(error.message);
  };

  const updCat = (id: string, patch: Partial<MenuCategory>) => {
    setCats(cats.map(c => c.id === id ? { ...c, ...patch } as MenuCategory : c));
  };

  const togglePauseCat = async (id: string, paused: boolean) => {
    updCat(id, { is_paused: paused });
    const { error } = await supabase.from("menu_categories").update({ is_paused: paused }).eq("id", id);
    if (error) return toast.error(error.message);
  };

  const saveCatSchedule = async (id: string, schedule: ItemSchedule) => {
    updCat(id, { schedule });
    const { error } = await supabase.from("menu_categories").update({ schedule } as any).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Agendamento salvo");
  };

  const uploadItemImg = async (id: string, file: File) => {
    const path = `${storeId}/items/${id}-${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("store-assets").upload(path, file, { upsert: true });
    if (error) return toast.error(error.message);
    const { data } = supabase.storage.from("store-assets").getPublicUrl(path);
    await supabase.from("menu_items").update({ image_url: data.publicUrl }).eq("id", id);
    setItems(items.map(i => i.id === id ? { ...i, image_url: data.publicUrl } : i));
    toast.success("Foto enviada");
  };

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const q = norm(search.trim());
  const visibleCats = filterCat ? cats.filter(c => c.id === filterCat) : cats;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Barra de ações: busca, filtro de categoria, adicionar categoria */}
      <div className="sticky top-[120px] z-20 -mx-4 px-4 py-2 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border/40">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar um item"
              className="w-full h-11 pl-9 pr-4 rounded-xl bg-card border border-border focus:outline-none focus:ring-2 focus:ring-primary/60 text-sm"
            />
          </div>
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <select
              value={filterCat}
              onChange={e => setFilterCat(e.target.value)}
              className="appearance-none w-full h-11 pl-4 pr-10 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/60">
              <option value="">Selecionar categoria</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          </div>
          {!addOpen ? (
            <button
              onClick={() => setAddOpen(true)}
              className="h-11 px-4 rounded-xl bg-card border border-border hover:border-primary text-sm font-medium inline-flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> Adicionar categoria
            </button>
          ) : (
            <div className="flex gap-1.5 flex-1 sm:flex-none min-w-[260px]">
              <input
                autoFocus value={newCat}
                onChange={e => setNewCat(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { addCat(); setAddOpen(false); } if (e.key === "Escape") { setAddOpen(false); setNewCat(""); } }}
                placeholder="Nome da nova categoria"
                className="flex-1 h-11 rounded-xl bg-card border border-border px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/60"
              />
              <button
                onClick={() => { addCat(); setAddOpen(false); }}
                className="h-11 px-4 rounded-xl bg-gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">Criar</button>
              <button
                onClick={() => { setAddOpen(false); setNewCat(""); }}
                title="Cancelar"
                className="h-11 w-11 grid place-items-center rounded-xl bg-card border border-border text-muted-foreground hover:text-foreground"><XIcon className="h-4 w-4" /></button>
            </div>
          )}
          <button
            onClick={() => setLibOpen(true)}
            title="Biblioteca de complementos reutilizáveis"
            className="h-11 px-4 rounded-xl bg-card border border-border hover:border-primary text-sm font-medium inline-flex items-center gap-1.5">
            <Library className="h-4 w-4" /> Biblioteca
          </button>
          <button title="Reordenar (em breve)" disabled className="h-11 w-11 grid place-items-center rounded-xl bg-card border border-border text-muted-foreground opacity-60">
            <ArrowDownUp className="h-4 w-4" />
          </button>
        </div>
      </div>
      {libOpen && <ModifierTemplatesDialog storeId={storeId} onClose={() => setLibOpen(false)} />}

      {cats.length === 0 && (
        <div className="rounded-3xl border border-dashed border-border bg-card/30 p-10 text-center text-muted-foreground">
          Crie sua primeira categoria para começar a montar o cardápio.
        </div>
      )}

      {visibleCats.map(c => {
        let its = items.filter(i => i.category_id === c.id);
        if (q) its = its.filter(i => norm(i.name).includes(q) || norm(i.description ?? "").includes(q));
        // Se está filtrando e a categoria não tem itens correspondentes, esconde
        if ((q || filterCat) && its.length === 0 && q) return null;
        return (
          <CategoryAccordion
            key={c.id}
            cat={c}
            items={its}
            storeId={storeId}
            forceOpen={!!q || !!filterCat}
            onTogglePause={() => togglePauseCat(c.id, !c.is_paused)}
            onDelete={() => delCat(c.id)}
            onSaveSchedule={(s) => saveCatSchedule(c.id, s)}
            onItemChange={(id, patch) => updItem(id, patch)}
            onSaveItem={(id) => saveItem(id)}
            onDeleteItem={(id) => delItem(id)}
            onTogglePauseItem={(id, paused) => togglePauseItem(id, paused)}
            onUploadItemImg={(id, f) => uploadItemImg(id, f)}
            onAddItem={() => addItem(c.id)}
          />
        );
      })}
    </div>
  );
}

/* ---------- Categoria colapsável ---------- */
function CategoryAccordion({
  cat, items, storeId, forceOpen,
  onTogglePause, onDelete, onSaveSchedule,
  onItemChange, onSaveItem, onDeleteItem, onTogglePauseItem, onUploadItemImg, onAddItem,
}: {
  cat: MenuCategory;
  items: MenuItem[];
  storeId: string;
  forceOpen?: boolean;
  onTogglePause: () => void;
  onDelete: () => void;
  onSaveSchedule: (s: ItemSchedule) => void;
  onItemChange: (id: string, patch: Partial<MenuItem>) => void;
  onSaveItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onTogglePauseItem: (id: string, paused: boolean) => void;
  onUploadItemImg: (id: string, f: File) => void;
  onAddItem: () => void;
}) {
  // Sempre abre por padrão ao entrar no cardápio. Só recolhe quando o dono clicar.
  const [openLocal, setOpenLocal] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const open = forceOpen ? true : openLocal;
  const toggleOpen = () => setOpenLocal(prev => !prev);
  return (
    <section className="rounded-2xl bg-card/40 border border-border overflow-hidden">
      <header className="flex items-center gap-2 px-3 sm:px-4 py-2.5">
        <button
          type="button"
          onClick={() => !forceOpen && toggleOpen()}
          className="flex-1 flex items-center gap-2 text-left min-w-0">
          <Pencil className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <h2 className="font-semibold tracking-tight truncate underline-offset-2 underline decoration-foreground/30">
            {cat.name}
          </h2>
          <span className="text-xs text-muted-foreground shrink-0">({items.length} {items.length === 1 ? "item" : "itens"})</span>
          {cat.is_paused && <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-warning/15 text-warning shrink-0">Pausada</span>}
          {cat.schedule?.enabled && <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary shrink-0">Agend.</span>}
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled
            title="Criar combo (em breve)"
            className="hidden sm:inline-flex h-9 px-3 rounded-lg bg-card border border-border text-xs font-medium text-muted-foreground opacity-60">
            Criar combo
          </button>
          <button
            type="button"
            disabled
            title="Criar oferta (em breve)"
            className="hidden sm:inline-flex h-9 px-3 rounded-lg bg-card border border-border text-xs font-medium text-muted-foreground opacity-60">
            Criar oferta
          </button>
          <button
            onClick={onTogglePause}
            title={cat.is_paused ? "Despausar categoria" : "Pausar categoria"}
            className={`h-9 w-9 grid place-items-center rounded-lg border ${cat.is_paused ? "border-warning text-warning" : "border-border text-muted-foreground hover:text-foreground"}`}>
            {cat.is_paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <div className="relative">
            <button
              onClick={() => setMenuOpen(o => !o)}
              title="Mais opções"
              className="h-9 w-9 grid place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
              <MoreVertical className="h-4 w-4" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 w-48 rounded-xl bg-card border border-border shadow-lg overflow-hidden">
                  <button
                    onClick={() => { setMenuOpen(false); onDelete(); }}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-destructive/10 hover:text-destructive inline-flex items-center gap-2">
                    <Trash2 className="h-4 w-4" /> Excluir categoria
                  </button>
                </div>
              </>
            )}
          </div>
          {!forceOpen && (
            <button
              type="button"
              onClick={toggleOpen}
              title={open ? "Recolher" : "Expandir"}
              className="h-9 w-9 grid place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      </header>

      {open && (
        <div className="px-2 sm:px-3 pb-3 space-y-2 border-t border-border/40 pt-3 bg-background/30">
          <CategorySchedule cat={cat} onSave={onSaveSchedule} />
          <div className="space-y-1.5">
            {items.map(i => (
              <ItemRow
                key={i.id}
                storeId={storeId}
                item={i}
                onChange={(patch) => onItemChange(i.id, patch)}
                onSave={() => onSaveItem(i.id)}
                onDelete={() => onDeleteItem(i.id)}
                onTogglePause={() => onTogglePauseItem(i.id, !i.is_paused)}
                onUploadImg={(f) => onUploadItemImg(i.id, f)}
              />
            ))}
            <button onClick={onAddItem} className="w-full h-10 rounded-xl border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary inline-flex items-center justify-center gap-1.5 text-sm"><Plus className="h-4 w-4" />Adicionar item</button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- Categoria: agendamento opcional ---------- */
function CategorySchedule({ cat, onSave }: { cat: MenuCategory; onSave: (s: ItemSchedule) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ItemSchedule>(cat.schedule ?? emptySchedule());
  return (
    <div className="rounded-xl bg-background/50 border border-border">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 p-3 text-sm">
        <span className="inline-flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" />
          Agendamento da categoria
          {cat.schedule?.enabled && <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-primary/15 text-primary">Ativo</span>}
        </span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <div className="p-3 pt-0 space-y-2">
          <ScheduleEditor value={draft} onChange={setDraft} />
          <button type="button" onClick={() => onSave(draft)} className="h-9 px-4 rounded-lg bg-gradient-primary text-primary-foreground text-xs font-medium">
            Salvar agendamento
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Item: linha read-only + modo de edição ---------- */
function ItemRowReadOnly({ item, onTogglePause, onEdit, onDelete, hasPromo }: {
  item: MenuItem;
  onTogglePause: () => void;
  onEdit: () => void;
  onDelete: () => void;
  hasPromo: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const displayPrice = hasPromo ? Number(item.promo_price) : Number(item.price);
  return (
    <div className={`rounded-xl bg-card border ${item.is_paused ? "border-warning/40" : "border-border"} overflow-hidden`}>
      <div className="flex items-center gap-3 p-2.5">
        <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-lg bg-secondary overflow-hidden shrink-0 grid place-items-center">
          {item.image_url ? <img src={item.image_url} alt="" className="h-full w-full object-cover" /> : <span className="text-base opacity-30">🍴</span>}
        </div>
        <button onClick={onEdit} className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm truncate">{item.name || <span className="text-muted-foreground italic font-normal">Sem nome</span>}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-0.5">
            <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">Oferta Simples</span>
            {item.is_popular && <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary">Popular</span>}
            {!item.is_available && <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">Indisponível</span>}
            {item.description && <span className="text-xs text-muted-foreground truncate">{item.description}</span>}
          </div>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <button disabled title="Estoque (em breve)" className="hidden sm:inline-flex h-8 px-2.5 items-center rounded-md bg-background border border-border text-xs text-muted-foreground opacity-60">Estoque</button>
          <span className="hidden sm:inline-flex h-8 px-2.5 items-center rounded-md bg-background border border-border text-xs font-semibold">
            {formatBRL(displayPrice || 0)}
          </span>
          <button onClick={onEdit} title="Editar preço/oferta" className="h-8 w-8 grid place-items-center rounded-md bg-background border border-border text-muted-foreground hover:text-primary hover:border-primary">
            <Tag className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onTogglePause}
            title={item.is_paused ? "Despausar" : "Pausar"}
            className={`h-8 w-8 grid place-items-center rounded-md border ${item.is_paused ? "border-warning text-warning" : "border-border text-muted-foreground hover:text-foreground"} bg-background`}>
            {item.is_paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <div className="relative">
            <button onClick={() => setMenuOpen(o => !o)} title="Mais opções" className="h-8 w-8 grid place-items-center rounded-md bg-background border border-border text-muted-foreground hover:text-foreground">
              <MoreVertical className="h-3.5 w-3.5" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 w-44 rounded-xl bg-card border border-border shadow-lg overflow-hidden">
                  <button onClick={() => { setMenuOpen(false); onEdit(); }} className="w-full text-left px-3 py-2 text-sm hover:bg-accent inline-flex items-center gap-2">
                    <Pencil className="h-3.5 w-3.5" /> Editar item
                  </button>
                  <button onClick={() => { setMenuOpen(false); onDelete(); }} className="w-full text-left px-3 py-2 text-sm hover:bg-destructive/10 hover:text-destructive inline-flex items-center gap-2">
                    <Trash2 className="h-3.5 w-3.5" /> Excluir
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {item.schedule?.enabled && (
        <button onClick={onEdit} className="w-full px-3 py-1.5 bg-background/50 border-t border-border/40 flex items-center justify-between text-left">
          <span className="text-xs text-primary inline-flex items-center gap-1.5">
            <Calendar className="h-3 w-3" />
            Item disponível em período específico
          </span>
          <ChevronDown className="h-3 w-3 text-muted-foreground -rotate-90" />
        </button>
      )}
    </div>
  );
}

function ItemRow({
  storeId, item, onChange, onSave, onDelete, onTogglePause, onUploadImg,
}: {
  storeId: string;
  item: MenuItem;
  onChange: (patch: Partial<MenuItem>) => void;
  onSave: () => void;
  onDelete: () => void;
  onTogglePause: () => void;
  onUploadImg: (f: File) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<MenuItem>(item);
  const [tab, setTab] = useState<null | "complementos" | "agendamento">(null);

  const startEdit = () => { setDraft(item); setEditing(true); };
  const cancel = () => { setEditing(false); setTab(null); /* descarta draft */ };
  const save = () => {
    // aplica draft -> estado pai e salva
    const patch: Partial<MenuItem> = {
      name: draft.name,
      price: Number(draft.price),
      promo_price: draft.promo_price === null || draft.promo_price === undefined || (draft.promo_price as any) === "" ? null : Number(draft.promo_price),
      description: draft.description,
      is_popular: draft.is_popular,
      is_available: draft.is_available,
      schedule: draft.schedule ?? null,
    };
    onChange(patch);
    // Pequeno setTimeout para garantir que o setItems do pai propagou antes do save (que lê do array atual)
    setTimeout(() => { onSave(); setEditing(false); setTab(null); }, 0);
  };

  if (!editing) {
    const hasPromo = item.promo_price && Number(item.promo_price) > 0;
    return (
      <ItemRowReadOnly
        item={item}
        onTogglePause={onTogglePause}
        onEdit={startEdit}
        onDelete={onDelete}
        hasPromo={!!hasPromo}
      />
    );
  }

  // ---- Modo de edição ----
  const upd = (p: Partial<MenuItem>) => setDraft(d => ({ ...d, ...p }));
  return (
    <div className="rounded-2xl bg-card border-2 border-primary/40 p-4 shadow-soft">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs uppercase tracking-wider text-primary font-semibold">Editando item</p>
        <button onClick={cancel} className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:text-foreground"><XIcon className="h-4 w-4" /></button>
      </div>
      <div className="flex gap-3">
        <label className="h-20 w-20 rounded-xl bg-secondary overflow-hidden grid place-items-center cursor-pointer relative shrink-0">
          {draft.image_url ? <img src={draft.image_url} alt="" className="h-full w-full object-cover" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
          <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && onUploadImg(e.target.files[0])} />
        </label>
        <div className="flex-1 grid sm:grid-cols-2 gap-2">
          <input value={draft.name} onChange={e => upd({ name: e.target.value })} placeholder="Nome" className="h-10 rounded-lg bg-background border border-border px-3" />
          <input type="number" step="0.5" value={draft.price} onChange={e => upd({ price: Number(e.target.value) })} placeholder="Preço" className="h-10 rounded-lg bg-background border border-border px-3" />
          <div className="sm:col-span-2 flex items-center gap-2">
            <Tag className="h-4 w-4 text-warning" />
            <input type="number" step="0.5" value={draft.promo_price ?? ""} onChange={e => upd({ promo_price: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Preço promocional (opcional)" className="flex-1 h-10 rounded-lg bg-background border border-border px-3" />
          </div>
          <textarea value={draft.description ?? ""} onChange={e => upd({ description: e.target.value })} placeholder="Descrição" rows={2} className="sm:col-span-2 rounded-lg bg-background border border-border px-3 py-2 text-sm" />
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <label className="text-xs inline-flex items-center gap-1.5"><input type="checkbox" checked={draft.is_popular} onChange={e => upd({ is_popular: e.target.checked })} />Popular</label>
            <label className="text-xs inline-flex items-center gap-1.5"><input type="checkbox" checked={draft.is_available} onChange={e => upd({ is_available: e.target.checked })} />Disponível</label>
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-2 border-t border-border pt-3 flex-wrap">
        <button
          type="button"
          onClick={() => setTab(tab === "complementos" ? null : "complementos")}
          className={`text-xs h-8 px-3 rounded-md inline-flex items-center gap-1.5 ${tab === "complementos" ? "bg-primary/15 text-primary" : "bg-background border border-border text-muted-foreground hover:text-primary"}`}>
          <Layers className="h-3.5 w-3.5" />Complementos
        </button>
        <button
          type="button"
          onClick={() => setTab(tab === "agendamento" ? null : "agendamento")}
          className={`text-xs h-8 px-3 rounded-md inline-flex items-center gap-1.5 ${tab === "agendamento" ? "bg-primary/15 text-primary" : "bg-background border border-border text-muted-foreground hover:text-primary"}`}>
          <Calendar className="h-3.5 w-3.5" />Agendamento
          {draft.schedule?.enabled && <span className="text-[9px] uppercase font-bold px-1.5 rounded bg-primary text-primary-foreground">ON</span>}
        </button>
      </div>

      {tab === "complementos" && (
        <div className="mt-3">
          <ModifiersEditor storeId={storeId} itemId={item.id} />
        </div>
      )}
      {tab === "agendamento" && (
        <div className="mt-3">
          <ScheduleEditor value={draft.schedule ?? null} onChange={(s) => upd({ schedule: s })} />
        </div>
      )}

      <div className="mt-4 flex gap-2 border-t border-border pt-3">
        <button onClick={onDelete} className="h-10 w-10 grid place-items-center rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive"><Trash2 className="h-4 w-4" /></button>
        <div className="ml-auto flex gap-2">
          <button onClick={cancel} className="h-10 px-4 rounded-lg border border-border text-sm">Cancelar</button>
          <button onClick={save} className="h-10 px-5 rounded-lg bg-gradient-primary text-primary-foreground font-semibold text-sm shadow-glow inline-flex items-center gap-1.5"><Save className="h-4 w-4" />Salvar</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Configurações de impressão ---------- */
function PrinterSettings({ store, update }: { store: Store; update: (p: Partial<Store>) => void }) {
  const [printers, setPrinters] = useState<string[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const mode = store.printer_mode ?? "browser";

  const detect = async () => {
    setScanning(true);
    try {
      const { listQZPrinters } = await import("@/lib/printReceipt");
      const list = await listQZPrinters();
      setPrinters(list);
      toast.success(`${list.length} impressora(s) encontrada(s)`);
    } catch (e: any) {
      toast.error("QZ Tray não respondeu. Instale e abra o QZ Tray no PC: https://qz.io/download/");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <button onClick={() => update({ printer_mode: "browser" })} className={`p-3 rounded-2xl border text-left ${mode === "browser" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
          <div className="flex items-center gap-2 font-medium"><Printer className="h-4 w-4" />Pelo navegador</div>
          <p className="text-xs text-muted-foreground mt-1">Abre o diálogo de impressão da Elgin (USB ou rede) configurada no Windows. Dica: deixe a Elgin como padrão e use o Chrome com <code>--kiosk-printing</code> para pular o diálogo.</p>
        </button>
        <button onClick={() => update({ printer_mode: "qz" })} className={`p-3 rounded-2xl border text-left ${mode === "qz" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
          <div className="flex items-center gap-2 font-medium"><Zap className="h-4 w-4" />Agente QZ Tray</div>
          <p className="text-xs text-muted-foreground mt-1">Impressão 100% silenciosa. Suporta Elgin i8 USB e impressoras de rede. Requer instalar o <a className="text-primary underline" href="https://qz.io/download/" target="_blank" rel="noreferrer">QZ Tray</a> no PC da loja (gratuito).</p>
        </button>
      </div>

      {mode === "qz" && (
        <div className="rounded-2xl bg-background border border-border p-3 space-y-2">
          <Field label="Nome da impressora (como aparece no Windows)">
            <div className="flex gap-2">
              <input
                value={store.printer_name ?? ""}
                onChange={e => update({ printer_name: e.target.value })}
                placeholder="Ex: ELGIN i8"
                className="flex-1 h-11 rounded-xl bg-card border border-border px-4" />
              <button onClick={detect} disabled={scanning} className="h-11 px-4 rounded-xl bg-card border border-border text-sm hover:border-primary disabled:opacity-50">
                {scanning ? "Procurando..." : "Detectar"}
              </button>
            </div>
          </Field>
          {printers && (
            <div className="flex flex-wrap gap-2">
              {printers.length === 0 && <span className="text-xs text-muted-foreground">Nenhuma impressora encontrada.</span>}
              {printers.map(p => (
                <button key={p} onClick={() => update({ printer_name: p })} className={`h-8 px-3 rounded-full text-xs border ${store.printer_name === p ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={!!store.auto_print} onChange={e => update({ auto_print: e.target.checked })} />
        Imprimir automaticamente quando aceitar o pedido
      </label>
    </div>
  );
}

/* ---------- helpers ---------- */
function Card({ title, desc, action, children }: { title: string; desc?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-gradient-card border border-border p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold tracking-tight">{title}</h2>
          {desc && <p className="text-sm text-muted-foreground mt-1">{desc}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}
function ImageField({ label, url, onFile, aspect }: { label: string; url: string | null; onFile: (f: File) => void; aspect: string }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <label className={`mt-1 block ${aspect} rounded-2xl bg-card border border-dashed border-border overflow-hidden cursor-pointer relative grid place-items-center hover:border-primary/60 transition`}>
        {url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="text-muted-foreground inline-flex items-center gap-2"><Upload className="h-4 w-4" />Enviar imagem</span>}
        <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
      </label>
    </div>
  );
}
