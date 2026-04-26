import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, LogOut, Store as StoreIcon, ExternalLink, Settings, ListOrdered } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useMyStores } from "@/hooks/useStore";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function Painel() {
  const { user, loading, signOut } = useAuth();
  const nav = useNavigate();
  const { stores, loading: lstores, refresh } = useMyStores(user?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  useEffect(() => { if (!loading && !user) nav("/auth", { replace: true }); }, [user, loading, nav]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    if (cleanSlug.length < 3) return toast.error("Slug muito curto");
    const { data: store, error } = await supabase.from("stores").insert({ name, slug: cleanSlug }).select().single();
    if (error) return toast.error(error.message);
    const { error: e2 } = await supabase.from("store_owners").insert({ store_id: store.id, user_id: user.id });
    if (e2) return toast.error(e2.message);
    toast.success("Loja criada!");
    setCreating(false); setName(""); setSlug("");
    refresh();
    nav(`/painel/loja/${store.id}`);
  };

  if (loading || !user) return <div className="min-h-screen grid place-items-center"><div className="h-12 w-12 rounded-full bg-gradient-primary animate-pulse-dot" /></div>;

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground font-bold shadow-glow">F</span>
            <p className="font-semibold tracking-tight">Painel do dono</p>
          </div>
          <button onClick={() => signOut()} className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-card border border-border hover:border-primary/60 transition text-sm">
            <LogOut className="h-4 w-4" />Sair
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 pt-10">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Minhas lojas</h1>
            <p className="text-muted-foreground mt-1">Gerencie identidade visual, cardápio e funcionamento.</p>
          </div>
          <button onClick={() => setCreating(true)} className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">
            <Plus className="h-4 w-4" />Nova loja
          </button>
        </div>

        {creating && (
          <form onSubmit={create} className="rounded-3xl bg-gradient-card border border-border p-6 mb-6 animate-fade-up space-y-4">
            <h2 className="text-lg font-semibold">Criar loja</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Nome</label>
                <input required value={name} onChange={e => { setName(e.target.value); if (!slug) setSlug(e.target.value.toLowerCase().replace(/\s+/g,"-")); }} className="w-full h-12 rounded-xl bg-card border border-border px-4 mt-1 focus:outline-none focus:ring-2 focus:ring-primary/60" placeholder="Smash Lab" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">URL (slug)</label>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-muted-foreground text-sm">/loja/</span>
                  <input required value={slug} onChange={e => setSlug(e.target.value)} className="flex-1 h-12 rounded-xl bg-card border border-border px-4 focus:outline-none focus:ring-2 focus:ring-primary/60" placeholder="smashlab" />
                </div>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setCreating(false)} className="h-11 px-5 rounded-full bg-card border border-border">Cancelar</button>
              <button className="h-11 px-5 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">Criar</button>
            </div>
          </form>
        )}

        {lstores ? (
          <div className="h-32 rounded-3xl skeleton" />
        ) : stores.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card/30 p-12 text-center">
            <StoreIcon className="h-10 w-10 mx-auto text-muted-foreground" />
            <p className="mt-3 font-medium">Você ainda não tem lojas</p>
            <p className="text-muted-foreground text-sm mt-1">Crie a primeira para começar a receber pedidos.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {stores.map(s => (
              <div key={s.id} className="rounded-3xl bg-gradient-card border border-border p-5 group hover:border-primary/40 transition-all">
                <div className="flex items-start gap-4">
                  <div className="h-14 w-14 rounded-2xl bg-secondary overflow-hidden grid place-items-center">
                    {s.logo_url ? <img src={s.logo_url} alt="" className="h-full w-full object-cover" /> : <StoreIcon className="h-6 w-6 text-muted-foreground" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{s.name}</h3>
                    <p className="text-xs text-muted-foreground truncate">/loja/{s.slug}</p>
                    <div className="mt-1 flex gap-2 text-xs">
                      {s.is_active ? <span className="text-success">● Ativa</span> : <span className="text-muted-foreground">Inativa</span>}
                      {s.is_paused && <span className="text-warning">● Pausada</span>}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Link to={`/painel/loja/${s.id}`} className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-gradient-primary text-primary-foreground font-medium text-sm shadow-glow">
                    <Settings className="h-4 w-4" />Gerenciar
                  </Link>
                  <Link to={`/painel/loja/${s.id}/pedidos`} className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-card border border-border hover:border-primary/40" title="Pedidos">
                    <ListOrdered className="h-4 w-4" />
                  </Link>
                  <Link to={`/loja/${s.slug}`} target="_blank" className="inline-flex items-center justify-center h-10 px-4 rounded-xl bg-card border border-border hover:border-primary/40">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
