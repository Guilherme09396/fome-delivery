import { useEffect, useState } from "react";
import { Plus, Trash2, Pause, Play, Library } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Modifier, ModifierGroup } from "@/types/store";
import { toast } from "sonner";
import ModifierTemplatesDialog from "./ModifierTemplatesDialog";

type Props = { storeId: string; itemId: string };

/** Editor inline de complementos (grupos + opções) de um item. */
export default function ModifiersEditor({ storeId, itemId }: Props) {
  const [groups, setGroups] = useState<ModifierGroup[]>([]);
  const [mods, setMods] = useState<Modifier[]>([]);
  const [loading, setLoading] = useState(true);
  const [tplOpen, setTplOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancel = false;
    (async () => {
      setLoading(true);
      const { data: g } = await supabase
        .from("modifier_groups").select("*").eq("item_id", itemId).order("position");
      if (cancel) return;
      const gIds = (g ?? []).map((x: any) => x.id);
      const { data: m } = gIds.length
        ? await supabase.from("modifiers").select("*").in("group_id", gIds).order("position")
        : { data: [] as any[] };
      if (cancel) return;
      setGroups((g ?? []) as unknown as ModifierGroup[]);
      setMods((m ?? []) as unknown as Modifier[]);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [itemId, reloadKey]);

  const addGroup = async () => {
    const { data, error } = await supabase
      .from("modifier_groups")
      .insert({ store_id: storeId, item_id: itemId, name: "Novo grupo", min_select: 0, max_select: 1, is_required: false, position: groups.length })
      .select().single();
    if (error) return toast.error(error.message);
    setGroups([...groups, data as unknown as ModifierGroup]);
  };

  const updGroup = (id: string, patch: Partial<ModifierGroup>) =>
    setGroups(prev => prev.map(g => g.id === id ? { ...g, ...patch } : g));

  const saveGroup = async (id: string) => {
    const g = groups.find(x => x.id === id); if (!g) return;
    const { id: _, store_id: __, item_id: ___, ...rest } = g;
    const { error } = await supabase.from("modifier_groups").update(rest as any).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Grupo salvo");
  };

  const delGroup = async (id: string) => {
    if (!confirm("Excluir grupo e todos seus complementos?")) return;
    const { error } = await supabase.from("modifier_groups").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setGroups(groups.filter(g => g.id !== id));
    setMods(mods.filter(m => m.group_id !== id));
  };

  const addMod = async (groupId: string) => {
    const pos = mods.filter(m => m.group_id === groupId).length;
    const { data, error } = await supabase
      .from("modifiers")
      .insert({ group_id: groupId, store_id: storeId, name: "Nova opção", price_delta: 0, position: pos })
      .select().single();
    if (error) return toast.error(error.message);
    setMods([...mods, data as unknown as Modifier]);
  };

  const updMod = (id: string, patch: Partial<Modifier>) =>
    setMods(prev => prev.map(m => m.id === id ? { ...m, ...patch } : m));

  const saveMod = async (id: string) => {
    const m = mods.find(x => x.id === id); if (!m) return;
    const { id: _, group_id: __, store_id: ___, ...rest } = m;
    const { error } = await supabase.from("modifiers").update({ ...rest, price_delta: Number(rest.price_delta) }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Opção salva");
  };

  const delMod = async (id: string) => {
    const { error } = await supabase.from("modifiers").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setMods(mods.filter(m => m.id !== id));
  };

  const togglePauseMod = async (id: string, paused: boolean) => {
    updMod(id, { is_paused: paused });
    const { error } = await supabase.from("modifiers").update({ is_paused: paused }).eq("id", id);
    if (error) return toast.error(error.message);
  };

  if (loading) return <div className="text-xs text-muted-foreground">Carregando complementos…</div>;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" onClick={() => setTplOpen(true)}
          className="h-8 px-3 rounded-lg bg-card border border-border text-xs inline-flex items-center gap-1.5 hover:border-primary hover:text-primary">
          <Library className="h-3.5 w-3.5" /> Usar da biblioteca
        </button>
      </div>
      {groups.length === 0 && (
        <p className="text-xs text-muted-foreground">Nenhum grupo de complemento. Ex: "Escolha o ponto da carne", "Adicionais".</p>
      )}
      {groups.map(g => {
        const groupMods = mods.filter(m => m.group_id === g.id);
        return (
          <div key={g.id} className="rounded-xl border border-border bg-background p-3 space-y-2">
            <div className="grid sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-center">
              <input value={g.name} onChange={e => updGroup(g.id, { name: e.target.value })} placeholder="Nome do grupo"
                className="h-9 rounded-md bg-card border border-border px-2 text-sm" />
              <div className="flex items-center gap-1 text-xs">
                <span className="text-muted-foreground">Mín</span>
                <input type="number" min={0} value={g.min_select} onChange={e => updGroup(g.id, { min_select: Number(e.target.value) })}
                  className="w-14 h-9 rounded-md bg-card border border-border px-2 text-sm text-center" />
              </div>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-muted-foreground">Máx</span>
                <input type="number" min={1} value={g.max_select} onChange={e => updGroup(g.id, { max_select: Number(e.target.value) })}
                  className="w-14 h-9 rounded-md bg-card border border-border px-2 text-sm text-center" />
              </div>
              <label className="text-xs inline-flex items-center gap-1">
                <input type="checkbox" checked={g.is_required} onChange={e => updGroup(g.id, { is_required: e.target.checked })} />
                Obrigatório
              </label>
            </div>

            <div className="space-y-1.5 pl-2 border-l-2 border-border">
              {groupMods.map(m => (
                <div key={m.id} className="flex items-center gap-2">
                  <input value={m.name} onChange={e => updMod(m.id, { name: e.target.value })} placeholder="Nome"
                    className="flex-1 h-8 rounded-md bg-card border border-border px-2 text-sm" />
                  <input type="number" step="0.5" value={m.price_delta} onChange={e => updMod(m.id, { price_delta: Number(e.target.value) })}
                    placeholder="+R$" className="w-20 h-8 rounded-md bg-card border border-border px-2 text-sm text-center" />
                  <button type="button" onClick={() => togglePauseMod(m.id, !m.is_paused)}
                    title={m.is_paused ? "Despausar" : "Pausar"}
                    className={`h-8 w-8 grid place-items-center rounded-md border border-border ${m.is_paused ? "text-warning" : "text-muted-foreground"}`}>
                    {m.is_paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" onClick={() => saveMod(m.id)} className="h-8 px-2 rounded-md bg-primary/15 text-primary text-xs">Salvar</button>
                  <button type="button" onClick={() => delMod(m.id)} className="h-8 w-8 grid place-items-center rounded-md text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => addMod(g.id)} className="text-xs text-primary inline-flex items-center gap-1 hover:underline">
                <Plus className="h-3 w-3" />Adicionar opção
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => saveGroup(g.id)} className="h-8 px-3 rounded-md bg-gradient-primary text-primary-foreground text-xs font-medium">Salvar grupo</button>
              <button type="button" onClick={() => delGroup(g.id)} className="h-8 w-8 grid place-items-center rounded-md bg-card border border-border text-muted-foreground hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
      <button type="button" onClick={addGroup} className="w-full h-10 rounded-xl border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary inline-flex items-center justify-center gap-1.5 text-sm">
        <Plus className="h-4 w-4" />Adicionar grupo de complementos
      </button>
      {tplOpen && (
        <ModifierTemplatesDialog
          storeId={storeId}
          itemId={itemId}
          onClose={() => setTplOpen(false)}
          onApplied={() => setReloadKey(k => k + 1)}
        />
      )}
    </div>
  );
}