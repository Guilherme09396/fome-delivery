import { useEffect, useState } from "react";
import { X, Plus, Trash2, Library, Check, Pencil } from "lucide-react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import type { ModifierGroupTemplate, ModifierTemplate } from "@/types/store";
import { toast } from "sonner";

type Props = {
  storeId: string;
  /** Quando definido, mostra botão "Aplicar neste item". */
  itemId?: string;
  onClose: () => void;
  onApplied?: () => void;
};

/**
 * Biblioteca de complementos reutilizáveis.
 * - Cria/edita templates (grupo + opções)
 * - "Aplicar" copia o template para o item atual em modifier_groups + modifiers
 */
export default function ModifierTemplatesDialog({ storeId, itemId, onClose, onApplied }: Props) {
  const [groups, setGroups] = useState<ModifierGroupTemplate[]>([]);
  const [mods, setMods] = useState<ModifierTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    const { data: g } = await supabase
      .from("modifier_group_templates").select("*").eq("store_id", storeId).order("position");
    const ids = (g ?? []).map((x: any) => x.id);
    const { data: m } = ids.length
      ? await supabase.from("modifier_templates").select("*").in("group_template_id", ids).order("position")
      : { data: [] as any[] };
    setGroups((g ?? []) as unknown as ModifierGroupTemplate[]);
    setMods((m ?? []) as unknown as ModifierTemplate[]);
    setLoading(false);
  };
  useEffect(() => { reload(); }, [storeId]);

  const addGroup = async () => {
    const { data, error } = await supabase
      .from("modifier_group_templates")
      .insert({ store_id: storeId, name: "Novo template", min_select: 0, max_select: 1, is_required: false, position: groups.length })
      .select().single();
    if (error) return toast.error(error.message);
    setGroups([...groups, data as unknown as ModifierGroupTemplate]);
    setEditing((data as any).id);
  };

  const updGroup = (id: string, patch: Partial<ModifierGroupTemplate>) =>
    setGroups(prev => prev.map(g => g.id === id ? { ...g, ...patch } : g));

  const saveGroup = async (id: string) => {
    const g = groups.find(x => x.id === id); if (!g) return;
    const { id: _, store_id: __, ...rest } = g;
    const { error } = await supabase.from("modifier_group_templates").update(rest as any).eq("id", id);
    if (error) return toast.error(error.message);
    // Propaga campos do grupo para todos os modifier_groups vinculados a este template
    await supabase.from("modifier_groups").update({
      name: g.name, min_select: g.min_select, max_select: g.max_select, is_required: g.is_required,
    }).eq("template_id", id);
    // Re-sincroniza opções nos itens vinculados
    await syncOptionsToLinkedGroups(id);
    toast.success("Template salvo e sincronizado nos itens");
  };

  const delGroup = async (id: string) => {
    if (!confirm("Excluir este template da biblioteca?")) return;
    await supabase.from("modifier_templates").delete().eq("group_template_id", id);
    const { error } = await supabase.from("modifier_group_templates").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setGroups(groups.filter(g => g.id !== id));
    setMods(mods.filter(m => m.group_template_id !== id));
  };

  const addMod = async (groupId: string) => {
    const pos = mods.filter(m => m.group_template_id === groupId).length;
    const { data, error } = await supabase
      .from("modifier_templates")
      .insert({ group_template_id: groupId, store_id: storeId, name: "Nova opção", price_delta: 0, position: pos })
      .select().single();
    if (error) return toast.error(error.message);
    setMods([...mods, data as unknown as ModifierTemplate]);
  };
  const updMod = (id: string, patch: Partial<ModifierTemplate>) =>
    setMods(prev => prev.map(m => m.id === id ? { ...m, ...patch } : m));
  const saveMod = async (id: string) => {
    const m = mods.find(x => x.id === id); if (!m) return;
    const { id: _, group_template_id: __, store_id: ___, ...rest } = m;
    const { error } = await supabase.from("modifier_templates").update({ ...rest, price_delta: Number(rest.price_delta) }).eq("id", id);
    if (error) return toast.error(error.message);
    await syncOptionsToLinkedGroups(m.group_template_id);
    toast.success("Opção salva e sincronizada");
  };
  const delMod = async (id: string) => {
    const m = mods.find(x => x.id === id);
    const { error } = await supabase.from("modifier_templates").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setMods(mods.filter(m => m.id !== id));
    if (m) await syncOptionsToLinkedGroups(m.group_template_id);
  };

  /**
   * Re-sincroniza as opções (modifiers) de TODOS os modifier_groups vinculados
   * a um template, replicando o conjunto atual de modifier_templates.
   * Estratégia: apaga e reinsere — simples e consistente.
   */
  const syncOptionsToLinkedGroups = async (templateId: string) => {
    const { data: linkedGroups } = await supabase
      .from("modifier_groups").select("id, store_id").eq("template_id", templateId);
    if (!linkedGroups || linkedGroups.length === 0) return;

    // Busca opções do template direto do banco para garantir frescor
    const { data: tplMods } = await supabase
      .from("modifier_templates").select("name, price_delta, position")
      .eq("group_template_id", templateId).order("position");

    for (const g of linkedGroups as any[]) {
      await supabase.from("modifiers").delete().eq("group_id", g.id);
      if (tplMods && tplMods.length) {
        const rows = tplMods.map((m: any, idx: number) => ({
          group_id: g.id, store_id: g.store_id,
          name: m.name, price_delta: Number(m.price_delta), position: idx,
        }));
        await supabase.from("modifiers").insert(rows);
      }
    }
  };

  /** Aplica o template ao item atual: cria grupo e opções. */
  const applyToItem = async (templateId: string) => {
    if (!itemId) return;
    const tpl = groups.find(g => g.id === templateId);
    if (!tpl) return;
    const tplMods = mods.filter(m => m.group_template_id === templateId);

    // Verifica se já foi aplicado (mesmo template_id no item)
    const { data: existing } = await supabase
      .from("modifier_groups").select("id").eq("item_id", itemId).eq("template_id", templateId).maybeSingle();
    if (existing) {
      toast.info("Este complemento já está neste item");
      return;
    }

    const { count } = await supabase.from("modifier_groups").select("id", { count: "exact", head: true }).eq("item_id", itemId);
    const { data: newGroup, error } = await supabase
      .from("modifier_groups").insert({
        store_id: storeId, item_id: itemId, name: tpl.name,
        min_select: tpl.min_select, max_select: tpl.max_select, is_required: tpl.is_required,
        position: count ?? 0, template_id: templateId,
      }).select().single();
    if (error || !newGroup) return toast.error(error?.message ?? "Falha ao aplicar");

    if (tplMods.length) {
      const rows = tplMods.map((m, idx) => ({
        group_id: (newGroup as any).id, store_id: storeId,
        name: m.name, price_delta: Number(m.price_delta), position: idx,
      }));
      const { error: e2 } = await supabase.from("modifiers").insert(rows);
      if (e2) return toast.error(e2.message);
    }
    toast.success(`"${tpl.name}" aplicado ao item`);
    onApplied?.();
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/90 backdrop-blur-sm p-3 sm:p-6" onClick={onClose}>
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl bg-card border border-border shadow-card" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-border bg-card">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-9 w-9 grid place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow shrink-0">
              <Library className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold truncate">Biblioteca de complementos</h3>
              <p className="text-xs text-muted-foreground">
                {itemId ? "Aplique um template já criado a este item, sem precisar refazer." : "Crie templates reutilizáveis (ex: \"Escolha sua carne\") e aplique em vários itens."}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="h-9 w-9 grid place-items-center rounded-full bg-background border border-border hover:border-primary"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-5 space-y-3">
          {loading && <div className="text-sm text-muted-foreground">Carregando biblioteca…</div>}

          {!loading && groups.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center">
              <Library className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="mt-3 font-medium">Sua biblioteca está vazia</p>
              <p className="text-sm text-muted-foreground mt-1">Crie um template para reaproveitar em vários itens — perfeito para "Escolha sua carne", "Adicionais", "Ponto", etc.</p>
            </div>
          )}

          {groups.map(g => {
            const tplMods = mods.filter(m => m.group_template_id === g.id);
            const isEditing = editing === g.id;
            return (
              <div key={g.id} className={`rounded-2xl border ${isEditing ? "border-primary/60 bg-primary/5" : "border-border bg-background"} p-3`}>
                {!isEditing ? (
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{g.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {tplMods.length} opção(ões) • {g.is_required ? "obrigatório" : "opcional"} • mín {g.min_select} / máx {g.max_select}
                      </p>
                      {tplMods.length > 0 && (
                        <p className="text-xs text-muted-foreground/80 truncate mt-0.5">
                          {tplMods.slice(0, 4).map(m => m.name).join(" • ")}{tplMods.length > 4 ? "…" : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {itemId && (
                        <button onClick={() => applyToItem(g.id)} className="h-9 px-3 rounded-lg bg-gradient-primary text-primary-foreground text-xs font-semibold shadow-glow inline-flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5" /> Aplicar
                        </button>
                      )}
                      <button onClick={() => setEditing(g.id)} title="Editar" className="h-9 w-9 grid place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => delGroup(g.id)} title="Excluir" className="h-9 w-9 grid place-items-center rounded-lg border border-border text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-center">
                      <input value={g.name} onChange={e => updGroup(g.id, { name: e.target.value })} placeholder="Nome do template"
                        className="h-9 rounded-md bg-background border border-border px-2 text-sm" />
                      <div className="flex items-center gap-1 text-xs">
                        <span className="text-muted-foreground">Mín</span>
                        <input type="number" min={0} value={g.min_select} onChange={e => updGroup(g.id, { min_select: Number(e.target.value) })}
                          className="w-14 h-9 rounded-md bg-background border border-border px-2 text-sm text-center" />
                      </div>
                      <div className="flex items-center gap-1 text-xs">
                        <span className="text-muted-foreground">Máx</span>
                        <input type="number" min={1} value={g.max_select} onChange={e => updGroup(g.id, { max_select: Number(e.target.value) })}
                          className="w-14 h-9 rounded-md bg-background border border-border px-2 text-sm text-center" />
                      </div>
                      <label className="text-xs inline-flex items-center gap-1">
                        <input type="checkbox" checked={g.is_required} onChange={e => updGroup(g.id, { is_required: e.target.checked })} />
                        Obrigatório
                      </label>
                    </div>

                    <div className="space-y-1.5 pl-2 border-l-2 border-border">
                      {tplMods.map(m => (
                        <div key={m.id} className="flex items-center gap-2">
                          <input value={m.name} onChange={e => updMod(m.id, { name: e.target.value })} placeholder="Nome"
                            className="flex-1 h-8 rounded-md bg-background border border-border px-2 text-sm" />
                          <input type="number" step="0.5" value={m.price_delta} onChange={e => updMod(m.id, { price_delta: Number(e.target.value) })}
                            placeholder="+R$" className="w-20 h-8 rounded-md bg-background border border-border px-2 text-sm text-center" />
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

                    <div className="flex justify-end gap-2 pt-1">
                      <button onClick={() => setEditing(null)} className="h-8 px-3 rounded-md border border-border text-xs">Fechar</button>
                      <button onClick={() => saveGroup(g.id)} className="h-8 px-3 rounded-md bg-gradient-primary text-primary-foreground text-xs font-medium">Salvar template</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <button onClick={addGroup} className="w-full h-11 rounded-xl border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary inline-flex items-center justify-center gap-1.5 text-sm">
            <Plus className="h-4 w-4" /> Criar novo template
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}