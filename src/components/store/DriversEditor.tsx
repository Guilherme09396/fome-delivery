import { useEffect, useState } from "react";
import { Plus, Trash2, Bike, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Driver = { id: string; user_id: string; name: string; phone: string | null; is_active: boolean };

export default function DriversEditor({ storeId }: { storeId: string }) {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [adding, setAdding] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("store_drivers").select("*").eq("store_id", storeId).order("created_at");
    setDrivers((data ?? []) as any);
    setLoading(false);
  };
  useEffect(() => { load(); }, [storeId]);

  const add = async () => {
    if (!email.trim() || !name.trim()) { toast.error("Preencha nome e e-mail"); return; }
    setAdding(true);
    try {
      const { data, error } = await supabase.functions.invoke("link-driver", {
        body: { store_id: storeId, email: email.trim(), name: name.trim(), phone: phone.trim() || null },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Entregador vinculado!");
      setEmail(""); setName(""); setPhone("");
      await load();
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao vincular entregador");
    } finally { setAdding(false); }
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("store_drivers").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setDrivers(drivers.filter(d => d.id !== id));
  };

  const toggleActive = async (d: Driver) => {
    const { error } = await supabase.from("store_drivers").update({ is_active: !d.is_active }).eq("id", d.id);
    if (error) return toast.error(error.message);
    setDrivers(drivers.map(x => x.id === d.id ? { ...x, is_active: !d.is_active } : x));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <p className="text-sm font-medium flex items-center gap-2"><Bike className="h-4 w-4 text-primary" /> Adicionar entregador</p>
        <p className="text-xs text-muted-foreground">
          O entregador precisa ter criado uma conta em <code className="text-foreground">/entregador/login</code> antes.
        </p>
        <div className="grid sm:grid-cols-3 gap-2">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Nome do entregador"
            className="h-10 rounded-lg bg-background border border-border px-3 text-sm" />
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="E-mail (login dele)" type="email"
            className="h-10 rounded-lg bg-background border border-border px-3 text-sm" />
          <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Telefone (opcional)"
            className="h-10 rounded-lg bg-background border border-border px-3 text-sm" />
        </div>
        <button onClick={add} disabled={adding} className="h-10 px-4 rounded-lg bg-gradient-primary text-primary-foreground text-sm font-semibold shadow-glow inline-flex items-center gap-1.5 disabled:opacity-60">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Vincular
        </button>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Entregadores cadastrados</p>
        {loading ? <p className="text-xs text-muted-foreground">Carregando…</p> : drivers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Nenhum entregador vinculado ainda.
          </div>
        ) : (
          <div className="space-y-2">
            {drivers.map(d => (
              <div key={d.id} className="flex items-center gap-3 rounded-xl bg-card border border-border p-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{d.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{d.phone ?? "—"}</p>
                </div>
                <button onClick={() => toggleActive(d)} className={`h-9 px-3 rounded-full text-xs font-medium border ${d.is_active ? "border-success/60 text-success bg-success/10" : "border-border text-muted-foreground"}`}>
                  {d.is_active ? "Ativo" : "Inativo"}
                </button>
                <button onClick={() => remove(d.id)} className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}