import { Minus, Plus } from "lucide-react";

export default function QuantityStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="inline-flex items-center gap-3 rounded-full bg-secondary px-1 py-1">
      <button onClick={() => onChange(value - 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-background transition-colors" aria-label="Diminuir">
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-[1.5ch] text-center text-sm font-semibold tabular-nums">{value}</span>
      <button onClick={() => onChange(value + 1)} className="grid h-8 w-8 place-items-center rounded-full bg-gradient-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95" aria-label="Aumentar">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
