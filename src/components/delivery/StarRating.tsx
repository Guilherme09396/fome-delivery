import { Star } from "lucide-react";

export function StarRating({ value, onChange, size = 24, readOnly = false }: {
  value: number; onChange?: (v: number) => void; size?: number; readOnly?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => {
        const filled = n <= Math.round(value);
        return (
          <button
            type="button"
            key={n}
            disabled={readOnly}
            onClick={() => onChange?.(n)}
            className={`transition-transform ${readOnly ? "cursor-default" : "hover:scale-110 active:scale-95"}`}
            aria-label={`${n} estrelas`}>
            <Star
              className={filled ? "fill-warning text-warning" : "text-muted-foreground"}
              style={{ width: size, height: size }}
            />
          </button>
        );
      })}
    </div>
  );
}