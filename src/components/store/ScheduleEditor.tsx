import { Plus, Trash2 } from "lucide-react";
import { DAYS_PT } from "@/lib/menuRules";
import { emptySchedule, type ItemSchedule } from "@/types/store";

type Props = {
  value: ItemSchedule | null | undefined;
  onChange: (next: ItemSchedule) => void;
};

/** Editor compacto de agendamento por dia da semana + faixas horárias. */
export default function ScheduleEditor({ value, onChange }: Props) {
  const sched: ItemSchedule = value && value.days ? value : emptySchedule();

  const setEnabled = (enabled: boolean) => onChange({ ...sched, enabled });

  const setDay = (d: keyof ItemSchedule["days"], patch: Partial<ItemSchedule["days"][typeof d]>) => {
    onChange({ ...sched, days: { ...sched.days, [d]: { ...sched.days[d], ...patch } } });
  };

  return (
    <div className="rounded-xl border border-border bg-background p-3 space-y-3">
      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <div>
          <p className="text-sm font-medium">Agendamento por dia/horário</p>
          <p className="text-xs text-muted-foreground">Ex: café da manhã só seg-sex 7h-11h</p>
        </div>
        <input type="checkbox" checked={sched.enabled} onChange={e => setEnabled(e.target.checked)} className="h-4 w-4" />
      </label>

      {sched.enabled && (
        <div className="space-y-2">
          {DAYS_PT.map(({ v, label }) => {
            const day = sched.days[v];
            return (
              <div key={v} className="rounded-lg bg-card border border-border p-2">
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-2 text-xs w-20">
                    <input type="checkbox" checked={day.active} onChange={e => setDay(v, { active: e.target.checked })} />
                    <span className="font-semibold">{label}</span>
                  </label>
                  {day.active && (
                    <button
                      type="button"
                      onClick={() => setDay(v, { windows: [...day.windows, { start: "08:00", end: "23:00" }] })}
                      className="ml-auto inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <Plus className="h-3 w-3" />faixa
                    </button>
                  )}
                </div>
                {day.active && (
                  <div className="mt-2 space-y-1.5 pl-22">
                    {day.windows.map((w, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="time"
                          value={w.start}
                          onChange={e => {
                            const next = [...day.windows]; next[idx] = { ...w, start: e.target.value };
                            setDay(v, { windows: next });
                          }}
                          className="h-8 rounded-md bg-background border border-border px-2 text-xs"
                        />
                        <span className="text-muted-foreground text-xs">até</span>
                        <input
                          type="time"
                          value={w.end}
                          onChange={e => {
                            const next = [...day.windows]; next[idx] = { ...w, end: e.target.value };
                            setDay(v, { windows: next });
                          }}
                          className="h-8 rounded-md bg-background border border-border px-2 text-xs"
                        />
                        {day.windows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDay(v, { windows: day.windows.filter((_, i) => i !== idx) })}
                            className="text-muted-foreground hover:text-destructive p-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}