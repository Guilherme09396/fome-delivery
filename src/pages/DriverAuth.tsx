import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Phone, Lock, Bike } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export default function DriverAuth() {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const nav = useNavigate();

  useEffect(() => { if (user) nav("/entregador", { replace: true }); }, [user, nav]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 8) { toast.error("Telefone inválido"); return; }
    setBusy(true);
    try {
      const email = `${digits}@driver.fome.local`;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error("Telefone ou senha incorretos. Confirme com sua loja.");
    } catch (err: any) {
      toast.error(err.message ?? "Erro");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-4 py-4">
        <Link to="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Voltar</Link>
      </header>
      <div className="flex-1 grid place-items-center px-4">
        <div className="w-full max-w-md animate-fade-up">
          <div className="text-center mb-8">
            <span className="grid h-14 w-14 mx-auto place-items-center rounded-2xl bg-gradient-primary text-primary-foreground shadow-glow">
              <Bike className="h-7 w-7" />
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight">Entrar como entregador</h1>
            <p className="text-muted-foreground mt-1">Use o telefone e senha cadastrados pela loja</p>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="Seu telefone (só números)"
                className="w-full h-12 rounded-xl bg-card border border-border pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary transition" />
            </div>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input type="password" required minLength={4} value={password} onChange={e => setPassword(e.target.value)} placeholder="Senha"
                className="w-full h-12 rounded-xl bg-card border border-border pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary transition" />
            </div>
            <button disabled={busy} className="w-full h-12 rounded-xl bg-gradient-primary text-primary-foreground font-semibold shadow-glow disabled:opacity-60">
              {busy ? "Aguarde..." : "Entrar"}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Sem cadastro? Peça para a loja te cadastrar como entregador.
          </p>
        </div>
      </div>
    </div>
  );
}