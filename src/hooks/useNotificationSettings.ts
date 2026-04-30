import { useEffect, useState } from "react";

export type SoundKind = "ding" | "sino" | "alerta" | "beep";

export type NotificationSettings = {
  enabled: boolean;
  volume: number; // 0..1
  orderSound: SoundKind;
  messageSound: SoundKind;
};

const KEY = "fome:notif:settings";

const DEFAULTS: NotificationSettings = {
  enabled: true,
  volume: 0.7,
  orderSound: "alerta",
  messageSound: "ding",
};

function read(): NotificationSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { return DEFAULTS; }
}

/** Hook simples — persistido em localStorage por dispositivo. */
export function useNotificationSettings() {
  const [settings, setSettings] = useState<NotificationSettings>(() => read());

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
  }, [settings]);

  const update = (patch: Partial<NotificationSettings>) =>
    setSettings(s => ({ ...s, ...patch }));

  return { settings, update };
}

export const SOUND_LABEL: Record<SoundKind, string> = {
  ding: "Ding",
  sino: "Sino",
  alerta: "Alerta urgente",
  beep: "Beep curto",
};