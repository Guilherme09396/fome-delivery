import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, ChefHat, Bike, PackageCheck, Home } from "lucide-react";

const steps = [
  { id: 0, label: "Pedido confirmado", desc: "O restaurante recebeu seu pedido", Icon: Check },
  { id: 1, label: "Em preparo", desc: "Seu pedido está sendo preparado com carinho", Icon: ChefHat },
  { id: 2, label: "Saiu para entrega", desc: "O entregador está a caminho", Icon: Bike },
  { id: 3, label: "Entregue", desc: "Bom apetite! 🍽️", Icon: PackageCheck },
];

export default function OrderTracking() {
  const { id } = useParams();
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(1), 2500),
      setTimeout(() => setStep(2), 6000),
      setTimeout(() => setStep(3), 10000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const eta = Math.max(5, 30 - step * 8);

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-30 glass border-b border-border/40">
        <div className="mx-auto max-w-2xl px-4 py-3 flex items-center justify-between">
          <h1 className="font-semibold">Acompanhamento</h1>
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5">
            <Home className="h-4 w-4" />Início
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-8">
        {/* Hero card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-card border border-border shadow-card p-6 animate-fade-up">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-gradient-primary opacity-20 blur-3xl" />
          <p className="text-xs uppercase tracking-widest text-primary">Pedido #{id}</p>
          <h2 className="text-3xl md:text-4xl font-bold mt-1 tracking-tight">
            {step < 3 ? "Chega em " : ""}
            <span className="text-gradient">{step < 3 ? `~${eta} min` : "Entregue!"}</span>
          </h2>
          <p className="text-muted-foreground mt-2">{steps[step].desc}</p>

          {/* Fake map / progress visual */}
          <div className="relative mt-6 h-32 rounded-2xl bg-secondary overflow-hidden border border-border">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_25%_60%,hsl(var(--primary))_0%,transparent_40%),radial-gradient(circle_at_80%_30%,hsl(var(--primary-glow))_0%,transparent_45%)]" />
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 130" preserveAspectRatio="none">
              <path d="M30 100 Q 150 20, 250 70 T 370 30" stroke="hsl(var(--border))" strokeWidth="2" fill="none" strokeDasharray="4 6" />
              <path d="M30 100 Q 150 20, 250 70 T 370 30" stroke="hsl(var(--primary))" strokeWidth="3" fill="none"
                strokeDasharray="500" strokeDashoffset={500 - ((step + 1) / 4) * 500}
                style={{ transition: "stroke-dashoffset 1s var(--ease-out-expo)" }} />
            </svg>
            <div className="absolute left-4 bottom-4 text-2xl">🏠</div>
            <div className="absolute right-4 top-4 text-2xl">🍔</div>
            <div
              className="absolute text-2xl transition-all duration-1000 ease-out"
              style={{ left: `${10 + step * 27}%`, top: `${60 - step * 15}%` }}
            >🛵</div>
          </div>
        </div>

        {/* Steps */}
        <div className="mt-6 rounded-3xl bg-card border border-border p-6">
          <ol className="space-y-5">
            {steps.map((s, i) => {
              const done = i < step;
              const active = i === step;
              const Icon = s.Icon;
              return (
                <li key={s.id} className="flex items-start gap-4">
                  <div className="relative flex flex-col items-center">
                    <div className={`grid h-10 w-10 place-items-center rounded-full transition-all ${
                      done ? "bg-success text-background" : active ? "bg-gradient-primary text-primary-foreground shadow-glow" : "bg-secondary text-muted-foreground"
                    }`}>
                      {done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                    </div>
                    {i < steps.length - 1 && <div className={`w-0.5 flex-1 mt-1 ${done ? "bg-success" : "bg-border"}`} style={{ minHeight: 28 }} />}
                  </div>
                  <div className="pb-2 flex-1">
                    <p className={`font-semibold ${active ? "text-foreground" : done ? "text-muted-foreground" : "text-muted-foreground/60"}`}>
                      {s.label}
                      {active && <span className="inline-block ml-2 h-2 w-2 rounded-full bg-primary animate-pulse-dot" />}
                    </p>
                    <p className="text-sm text-muted-foreground mt-0.5">{s.desc}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {step === 3 && (
          <div className="mt-6 text-center animate-scale-in">
            <Link to="/" className="inline-flex items-center justify-center rounded-full bg-gradient-primary text-primary-foreground px-8 h-12 font-semibold shadow-glow">
              Pedir de novo
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
