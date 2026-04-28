import type { ItemSchedule, MenuCategory, MenuItem } from "@/types/store";

/** Verifica se a hora "HH:mm" cai dentro de alguma janela. Suporta janela
 * que cruza meia-noite (ex: 22:00 → 02:00). */
function inWindows(now: Date, windows: { start: string; end: string }[]) {
  if (!windows?.length) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  return windows.some(w => {
    const [sh, sm] = w.start.split(":").map(Number);
    const [eh, em] = w.end.split(":").map(Number);
    const s = sh * 60 + sm;
    const e = eh * 60 + em;
    if (Number.isNaN(s) || Number.isNaN(e)) return false;
    if (e >= s) return cur >= s && cur <= e;
    // janela cruzando meia-noite
    return cur >= s || cur <= e;
  });
}

export function isScheduleActive(schedule: ItemSchedule | null | undefined, now = new Date()) {
  if (!schedule?.enabled) return true;
  const dow = now.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const day = schedule.days?.[dow];
  if (!day?.active) return false;
  return inWindows(now, day.windows ?? []);
}

export type Availability = {
  available: boolean;
  reason?: "paused" | "unavailable" | "scheduled";
  label?: string;
};

export function itemAvailability(item: MenuItem, category?: MenuCategory | null, now = new Date()): Availability {
  if (item.is_paused) return { available: false, reason: "paused", label: "⏸ Pausado" };
  if (!item.is_available) return { available: false, reason: "unavailable", label: "Indisponível" };
  if (category?.is_paused) return { available: false, reason: "paused", label: "⏸ Categoria pausada" };
  if (!isScheduleActive(item.schedule, now)) return { available: false, reason: "scheduled", label: "Fora do horário" };
  if (!isScheduleActive(category?.schedule, now)) return { available: false, reason: "scheduled", label: "Fora do horário" };
  return { available: true };
}

/** Para o cardápio do CLIENTE: deve ficar invisível? */
export function isHiddenForCustomer(item: MenuItem, category?: MenuCategory | null, now = new Date()) {
  const av = itemAvailability(item, category, now);
  if (av.available) return false;
  // Pausado e fora-de-horário somem; "indisponível" também.
  return true;
}

export const DAYS_PT: { v: 0 | 1 | 2 | 3 | 4 | 5 | 6; label: string }[] = [
  { v: 0, label: "Dom" },
  { v: 1, label: "Seg" },
  { v: 2, label: "Ter" },
  { v: 3, label: "Qua" },
  { v: 4, label: "Qui" },
  { v: 5, label: "Sex" },
  { v: 6, label: "Sáb" },
];