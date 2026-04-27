import { useEffect, useMemo, useState } from "react";
import { X, Minus, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { effectivePrice, formatBRL, type MenuItem, type Modifier, type ModifierGroup, type SelectedModifier } from "@/types/store";

type Props = {
  item: MenuItem | null;
  onClose: () => void;
  onConfirm: (payload: {
    qty: number;
    notes: string;
    selected: SelectedModifier[];
    unitPrice: number;
  }) => void;
};

/** Modal de complementos do item. Carrega grupos+opções da loja, valida
 * mín/máx e obrigatórios antes de habilitar o botão de adicionar. */
export default function ItemModifiersDialog({ item, onClose, onConfirm }: Props) {
  const [groups, setGroups] = useState<ModifierGroup[]>([]);
  const [mods, setMods] = useState<Modifier[]>([]);
  const [selected, setSelected] = useState<Record<string, string[]>>({}); // groupId -> modIds
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!item) return;
    setSelected({}); setQty(1); setNotes(""); setLoading(true);
    (async () => {
      const { data: g } = await supabase
        .from("modifier_groups").select("*").eq("item_id", item.id).order("position");
      const gIds = (g ?? []).map((x: any) => x.id);
      const { data: m } = gIds.length
        ? await supabase.from("modifiers").select("*").in("group_id", gIds).order("position")
        : { data: [] as any[] };
      setGroups((g ?? []) as unknown as ModifierGroup[]);
      setMods((m ?? []) as unknown as Modifier[]);
      setLoading(false);
    })();
  }, [item?.id]);

  const base = item ? effectivePrice(item) : 0;

  const extras = useMemo(() => {
    let total = 0;
    Object.entries(selected).forEach(([gid, ids]) => {
      ids.forEach(id => {
        const m = mods.find(x => x.id === id);
        if (m) total += Number(m.price_delta);
      });
    });
    return total;
  }, [selected, mods]);

  const unit = base + extras;
  const total = unit * qty;

  const isValid = useMemo(() => {
    return groups.every(g => {
      const picked = (selected[g.id] ?? []).length;
      if (g.is_required && picked < Math.max(1, g.min_select)) return false;
      if (picked < g.min_select) return false;
      if (picked > g.max_select) return false;
      return true;
    });
  }, [groups, selected]);

  if (!item) return null;

  const toggle = (g: ModifierGroup, m: Modifier) => {
    setSelected(prev => {
      const cur = prev[g.id] ?? [];
      const has = cur.includes(m.id);
      let next: string[];
      if (g.max_select === 1) {
        next = has ? [] : [m.id];
      } else {
        next = has ? cur.filter(id => id !== m.id) : [...cur, m.id];
        if (next.length > g.max_select) next = next.slice(-g.max_select);
      }
      return { ...prev, [g.id]: next };
    });
  };

  const confirm = () => {
    const sel: SelectedModifier[] = [];
    groups.forEach(g => {
      (selected[g.id] ?? []).forEach(id => {
        const m = mods.find(x => x.id === id);
        if (m) sel.push({
          group_id: g.id, group_name: g.name,
          modifier_id: m.id, name: m.name, price_delta: Number(m.price_delta),
        });
      });
    });
    onConfirm({ qty, notes: notes.trim(), selected: sel, unitPrice: unit });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div onClick={e => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col bg-card rounded-t-3xl sm:rounded-3xl border border-border shadow-card overflow-hidden">
        {/* Header com imagem */}
        <div className="relative">
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} className="w-full h-44 object-cover" />
          ) : (
            <div className="w-full h-32 bg-gradient-primary/20 grid place-items-center text-5xl opacity-40">🍴</div>
          )}
          <button onClick={onClose} className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-background/80 backdrop-blur">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-2">
          <h2 className="text-xl font-bold tracking-tight">{item.name}</h2>
          {item.description && <p className="text-sm text-muted-foreground mt-1">{item.description}</p>}
          <div className="mt-2 flex items-center gap-2">
            <span className="font-semibold text-primary">{formatBRL(base)}</span>
            {item.promo_price && Number(item.promo_price) > 0 && (
              <span className="text-xs text-muted-foreground line-through">{formatBRL(item.price)}</span>
            )}
          </div>
        </div>

        {/* Conteúdo scrollável */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {loading && <div className="text-sm text-muted-foreground">Carregando opções…</div>}

          {!loading && groups.map(g => {
            const groupMods = mods.filter(m => m.group_id === g.id && m.is_available && !m.is_paused);
            const picked = (selected[g.id] ?? []).length;
            const status = g.is_required
              ? (picked >= Math.max(1, g.min_select) ? "✓ Pronto" : "Obrigatório")
              : g.max_select > 1 ? `Até ${g.max_select}` : "Opcional";
            return (
              <div key={g.id}>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-semibold">{g.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {g.min_select > 0 ? `mín ${g.min_select} • ` : ""}máx {g.max_select}
                    </p>
                  </div>
                  <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${g.is_required && picked < Math.max(1, g.min_select) ? "bg-warning/20 text-warning" : "bg-muted text-muted-foreground"}`}>
                    {status}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {groupMods.map(m => {
                    const checked = (selected[g.id] ?? []).includes(m.id);
                    return (
                      <label key={m.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${checked ? "border-primary bg-primary/5" : "border-border bg-background hover:border-primary/40"}`}>
                        <input
                          type={g.max_select === 1 ? "radio" : "checkbox"}
                          name={`g-${g.id}`}
                          checked={checked}
                          onChange={() => toggle(g, m)}
                          className="h-4 w-4 accent-primary"
                        />
                        <span className="flex-1 text-sm">{m.name}</span>
                        {Number(m.price_delta) > 0 && (
                          <span className="text-sm text-primary font-medium">+ {formatBRL(Number(m.price_delta))}</span>
                        )}
                      </label>
                    );
                  })}
                  {groupMods.length === 0 && <p className="text-xs text-muted-foreground italic px-1">Nenhuma opção disponível agora.</p>}
                </div>
              </div>
            );
          })}

          <div>
            <h3 className="font-semibold text-sm mb-2">Alguma observação?</h3>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              placeholder="Ex: sem cebola, ponto da carne…"
              className="w-full rounded-xl bg-background border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/60" />
          </div>
        </div>

        {/* Footer fixo */}
        <div className="border-t border-border p-4 flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-full border border-border bg-background">
            <button onClick={() => setQty(Math.max(1, qty - 1))} className="h-10 w-10 grid place-items-center text-muted-foreground hover:text-primary"><Minus className="h-4 w-4" /></button>
            <span className="w-6 text-center font-semibold">{qty}</span>
            <button onClick={() => setQty(qty + 1)} className="h-10 w-10 grid place-items-center text-muted-foreground hover:text-primary"><Plus className="h-4 w-4" /></button>
          </div>
          <button
            onClick={confirm}
            disabled={!isValid}
            className="flex-1 h-12 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow disabled:opacity-50 disabled:cursor-not-allowed">
            {isValid ? `Adicionar • ${formatBRL(total)}` : "Escolha as opções obrigatórias"}
          </button>
        </div>
      </div>
    </div>
  );
}