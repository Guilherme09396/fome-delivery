import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Save, MapPin, Loader2 } from "lucide-react";
import { geocodeAddress } from "@/lib/geocoding";
import { formatBRL } from "@/types/store";

type Zone = {
  id: string;
  store_id: string;
  label: string;
  max_km: number;
  fee: number;
  est_minutes: number;
  position: number;
};

export default function DeliveryZonesEditor({ storeId, storeAddress, geocode, onGeocoded }: {
  storeId: string;
  storeAddress: string | null;
  geocode: { lat: number | null; lng: number | null };
  onGeocoded: (lat: number, lng: number) => void;
}) {
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [geocoding, setGeocoding] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data } = await supabase.from("delivery_zones").select("*").eq("store_id", storeId).order("max_km");
      if (cancel) return;
      setZones((data ?? []) as unknown as Zone[]);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [storeId]);

  const add = async () => {
    const last = zones[zones.length - 1];
    const nextKm = last ? Number(last.max_km) + 1 : 1;
    const nextFee = last ? Number(last.fee) + 2 : 5;
    const { data, error } = await supabase.from("delivery_zones").insert({
      store_id: storeId, label: `Até ${nextKm} km`, max_km: nextKm, fee: nextFee, est_minutes: 30, position: zones.length,
    }).select().single();
    if (error) return toast.error(error.message);
    setZones([...zones, data as unknown as Zone]);
  };

  const update = (id: string, patch: Partial<Zone>) => setZones(zones.map(z => z.id === id ? { ...z, ...patch } : z));

  const saveAll = async () => {
    const updates = await Promise.all(zones.map(z => supabase.from("delivery_zones").update({
      label: z.label, max_km: Number(z.max_km), fee: Number(z.fee), est_minutes: Number(z.est_minutes),
    }).eq("id", z.id)));
    const err = updates.find(u => u.error);
    if (err?.error) return toast.error(err.error.message);
    toast.success("Zonas salvas");
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("delivery_zones").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setZones(zones.filter(z => z.id !== id));
  };

  const doGeocode = async () => {
    if (!storeAddress?.trim()) { toast.error("Preencha o endereço da loja primeiro"); return; }
    setGeocoding(true);
    try {
      const point = await geocodeAddress(storeAddress);
      if (!point) {
        toast.error("Endereço não encontrado. Tente algo como 'Rua X, 123, Bairro, Cidade - UF'");
        return;
      }
      const { error } = await supabase.from("stores").update({
        geocode_lat: point.lat, geocode_lng: point.lng, delivery_mode: "zones",
      }).eq("id", storeId);
      if (error) return toast.error(error.message);
      onGeocoded(point.lat, point.lng);
      toast.success("Endereço localizado no mapa!");
    } catch (e: any) {
      toast.error(e?.message ?? "Falha ao geolocalizar");
    } finally {
      setGeocoding(false);
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Carregando zonas...</p>;

  const hasGeo = !!(geocode.lat && geocode.lng);

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 ${hasGeo ? "border-success/30 bg-success/5" : "border-warning/30 bg-warning/5"}`}>
        <div className="flex items-start gap-3">
          <MapPin className={`h-5 w-5 mt-0.5 ${hasGeo ? "text-success" : "text-warning"}`} />
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm">
              {hasGeo ? "Endereço da loja localizado" : "Endereço ainda não localizado"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {hasGeo
                ? `Lat ${geocode.lat?.toFixed(5)} • Lng ${geocode.lng?.toFixed(5)}. As zonas abaixo serão usadas no checkout do cliente.`
                : "Para calcular a distância e cobrar a taxa correta, precisamos converter o endereço da loja em coordenadas."}
            </p>
          </div>
          <button onClick={doGeocode} disabled={geocoding || !storeAddress} className="h-9 px-3 rounded-lg bg-card border border-border text-xs font-medium hover:border-primary disabled:opacity-50 inline-flex items-center gap-1.5">
            {geocoding ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Localizando...</> : <>{hasGeo ? "Recalcular" : "Localizar agora"}</>}
          </button>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium mb-2">Faixas de distância</p>
        <p className="text-xs text-muted-foreground mb-3">
          Crie faixas em ordem crescente de km. O cliente paga conforme a faixa onde o endereço dele cair. Ex: até 1km → R$ 5; até 2km → R$ 7. Acima da maior faixa, o cliente é avisado que está fora da área de entrega.
        </p>
        <div className="space-y-2">
          {zones.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Nenhuma faixa criada ainda. Adicione a primeira abaixo.
            </div>
          )}
          {zones.map(z => (
            <div key={z.id} className="grid grid-cols-12 gap-2 items-center rounded-xl bg-card border border-border p-2">
              <input
                value={z.label}
                onChange={e => update(z.id, { label: e.target.value })}
                placeholder="Rótulo"
                className="col-span-4 h-10 rounded-lg bg-background border border-border px-3 text-sm" />
              <div className="col-span-2 flex items-center gap-1">
                <span className="text-xs text-muted-foreground">até</span>
                <input type="number" step="0.5" value={z.max_km} onChange={e => update(z.id, { max_km: Number(e.target.value) })}
                  className="flex-1 h-10 rounded-lg bg-background border border-border px-3 text-sm" />
                <span className="text-xs text-muted-foreground">km</span>
              </div>
              <div className="col-span-2 flex items-center gap-1">
                <span className="text-xs text-muted-foreground">R$</span>
                <input type="number" step="0.5" value={z.fee} onChange={e => update(z.id, { fee: Number(e.target.value) })}
                  className="flex-1 h-10 rounded-lg bg-background border border-border px-3 text-sm" />
              </div>
              <div className="col-span-2 flex items-center gap-1">
                <input type="number" step="1" min="1" value={z.est_minutes} onChange={e => update(z.id, { est_minutes: Number(e.target.value) })}
                  className="flex-1 h-10 rounded-lg bg-background border border-border px-3 text-sm" />
                <span className="text-xs text-muted-foreground">min</span>
              </div>
              <button onClick={() => remove(z.id)} className="col-span-2 h-10 grid place-items-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={add} className="h-10 px-4 rounded-lg bg-card border border-dashed border-border text-sm hover:border-primary inline-flex items-center gap-1.5">
            <Plus className="h-4 w-4" /> Adicionar faixa
          </button>
          {zones.length > 0 && (
            <button onClick={saveAll} className="h-10 px-5 rounded-lg bg-gradient-primary text-primary-foreground text-sm font-semibold shadow-glow inline-flex items-center gap-1.5">
              <Save className="h-4 w-4" /> Salvar zonas
            </button>
          )}
        </div>
        {zones.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Preview: {zones.slice().sort((a,b) => a.max_km - b.max_km).map(z => `${z.max_km}km → ${formatBRL(Number(z.fee))} (${z.est_minutes}min)`).join(" • ")}
          </p>
        )}
      </div>
    </div>
  );
}