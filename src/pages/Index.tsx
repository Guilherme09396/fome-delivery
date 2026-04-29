import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Sparkles, Receipt, User as UserIcon, LogOut } from "lucide-react";
import StoreCard from "@/components/delivery/StoreCard";
import { useActiveStores } from "@/hooks/useStore";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export default function Index() {
  const [q, setQ] = useState("");
  const { stores, loading } = useActiveStores();
  const { user } = useAuth();

  const list = useMemo(() => {
    if (!q.trim()) return stores;
    const s = q.toLowerCase();
    return stores.filter(r => r.name.toLowerCase().includes(s) || (r.cuisine ?? "").toLowerCase().includes(s));
  }, [q, stores]);

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground font-bold shadow-glow">F</span>
            <p className="font-semibold tracking-tight">Fome</p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/meus-pedidos" className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-card border border-border hover:border-primary/60 transition text-sm font-medium">
              <Receipt className="h-4 w-4" />Meus pedidos
            </Link>
            {user ? (
              <button onClick={() => supabase.auth.signOut()} className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-card border border-border hover:border-primary/60 transition text-sm font-medium" title={user.email ?? ""}>
                <LogOut className="h-4 w-4" />Sair
              </button>
            ) : (
              <Link to="/entrar" className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-card border border-border hover:border-primary/60 transition text-sm font-medium">
                <UserIcon className="h-4 w-4" />Entrar
              </Link>
            )}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pt-12 pb-6 text-center md:text-left animate-fade-up">
        <p className="text-xs uppercase tracking-[0.25em] text-primary mb-3">Plataforma de delivery</p>
        <h1 className="font-bold text-4xl md:text-6xl leading-[1.05] tracking-tight">
          Sua loja,<br className="md:hidden" /> <span className="text-gradient">com cara de premium.</span>
        </h1>
        <p className="mt-4 text-muted-foreground max-w-xl">Cada restaurante ganha sua própria vitrine — design impecável, cardápio dinâmico e identidade visual única.</p>

        <div className="mt-6 relative max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar restaurante"
            className="w-full h-14 rounded-2xl bg-card border border-border pl-12 pr-4 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary transition" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-6">
        <h2 className="text-2xl font-semibold tracking-tight mb-4 inline-flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" /> Lojas em destaque
        </h2>
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0,1,2].map(i => <div key={i} className="h-72 rounded-3xl skeleton" />)}
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-3xl border border-border bg-card/50 p-12 text-center">
            <p className="text-muted-foreground">Nenhuma loja encontrada.</p>
            <Link to="/auth" className="inline-flex mt-4 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-6 h-11 font-semibold shadow-glow">Criar minha loja</Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {list.map((s, i) => <StoreCard key={s.id} s={s} index={i} />)}
          </div>
        )}
      </section>
    </div>
  );
}
