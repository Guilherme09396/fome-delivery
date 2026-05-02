import { useEffect, useState } from "react";
import { MapPin, ExternalLink, AlertTriangle, Crosshair } from "lucide-react";
import { geocodeAddress, type GeoPoint } from "@/lib/geocoding";

type Props = {
  address: string;
  complement?: string | null;
  /** Coordenadas pré-calculadas (preferível). Quando presentes, evita o geocoding. */
  lat?: number | null;
  lng?: number | null;
  /** Precisão da geocodificação salva no pedido. */
  accuracy?: string | null;
  className?: string;
};

/** Mapa simples via OpenStreetMap embed (sem API key).
 *  Usa coordenadas salvas no pedido se disponíveis (mais preciso).
 *  Caso contrário, geocoda o endereço como fallback. */
export default function AddressMap({ address, complement, lat, lng, accuracy, className }: Props) {
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    setLoading(true); setError(null); setPoint(null);
    // Se já temos coordenadas salvas, usa direto (mais preciso, sem requisição).
    if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
      setPoint({ lat, lng });
      setLoading(false);
      return () => { cancel = true; };
    }
    (async () => {
      const p = await geocodeAddress(address);
      if (cancel) return;
      if (!p) setError("Não foi possível localizar este endereço no mapa.");
      else setPoint(p);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [address, lat, lng]);

  // Zoom dinâmico: rooftop = ~250m, street = ~600m, centroide = ~1.2km
  const delta = accuracy === "rooftop" ? 0.0025 : accuracy === "centroid" ? 0.012 : 0.005;
  const bbox = point
    ? `${point.lng - delta},${point.lat - delta},${point.lng + delta},${point.lat + delta}`
    : null;
  const embedUrl = bbox
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${point!.lat},${point!.lng}`
    : null;
  const externalUrl = point
    ? `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=17/${point.lat}/${point.lng}`
    : `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;

  const accuracyBadge = accuracy === "rooftop" ? (
    <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-success/15 text-success">
      <Crosshair className="h-3 w-3" /> Preciso
    </span>
  ) : accuracy === "street" ? (
    <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-warning/15 text-warning">
      <AlertTriangle className="h-3 w-3" /> Aproximado
    </span>
  ) : accuracy === "centroid" ? (
    <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-destructive/15 text-destructive">
      <AlertTriangle className="h-3 w-3" /> Bairro/cidade
    </span>
  ) : null;

  return (
    <div className={`rounded-2xl bg-background border border-border overflow-hidden ${className ?? ""}`}>
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <p className="text-xs font-semibold inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-primary" /> Localização do cliente
          </p>
          {accuracyBadge}
        </div>
        <a href={externalUrl} target="_blank" rel="noreferrer"
          className="text-xs text-primary hover:underline inline-flex items-center gap-1">
          Abrir no mapa <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="relative w-full" style={{ aspectRatio: "16/10" }}>
        {loading && (
          <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">
            Carregando mapa...
          </div>
        )}
        {!loading && error && (
          <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground p-4 text-center">
            {error}
          </div>
        )}
        {!loading && embedUrl && (
          <iframe
            title="Mapa do endereço"
            src={embedUrl}
            className="absolute inset-0 w-full h-full border-0"
            loading="lazy"
          />
        )}
      </div>
      <div className="px-3 py-2 text-xs text-muted-foreground">
        <p className="truncate">{address}</p>
        {complement && <p className="truncate opacity-80">{complement}</p>}
        {accuracy && accuracy !== "rooftop" && (
          <p className="text-[11px] text-warning mt-1">⚠ Localização não está no número exato. Confirme com o cliente pelo chat ou telefone.</p>
        )}
      </div>
    </div>
  );
}
