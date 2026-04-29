import { useEffect, useState } from "react";
import { MapPin, ExternalLink } from "lucide-react";
import { geocodeAddress, type GeoPoint } from "@/lib/geocoding";

type Props = {
  address: string;
  complement?: string | null;
  className?: string;
};

/** Mapa simples via OpenStreetMap embed (sem API key).
 *  Geocoda o endereço e renderiza um iframe centrado no ponto + marker.
 *  Mostra link "Abrir no mapa" pra navegação externa. */
export default function AddressMap({ address, complement, className }: Props) {
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    setLoading(true); setError(null); setPoint(null);
    (async () => {
      const p = await geocodeAddress(address);
      if (cancel) return;
      if (!p) setError("Não foi possível localizar este endereço no mapa.");
      else setPoint(p);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [address]);

  // bbox ~600m em torno do ponto
  const delta = 0.005;
  const bbox = point
    ? `${point.lng - delta},${point.lat - delta},${point.lng + delta},${point.lat + delta}`
    : null;
  const embedUrl = bbox
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${point!.lat},${point!.lng}`
    : null;
  const externalUrl = point
    ? `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=17/${point.lat}/${point.lng}`
    : `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;

  return (
    <div className={`rounded-2xl bg-background border border-border overflow-hidden ${className ?? ""}`}>
      <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
        <p className="text-xs font-semibold inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-primary" /> Localização do cliente
        </p>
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
      </div>
    </div>
  );
}
