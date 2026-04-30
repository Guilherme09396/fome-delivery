import { Volume2, X, Play } from "lucide-react";
import {
  type NotificationSettings, type SoundKind, SOUND_LABEL,
} from "@/hooks/useNotificationSettings";
import { playSound, primeAudio } from "@/lib/notificationSounds";

const SOUNDS: SoundKind[] = ["ding", "sino", "alerta", "beep"];

type Props = {
  open: boolean;
  onClose: () => void;
  settings: NotificationSettings;
  update: (patch: Partial<NotificationSettings>) => void;
};

export default function SoundSettingsDialog({ open, onClose, settings, update }: Props) {
  if (!open) return null;
  const preview = (k: SoundKind) => { primeAudio(); playSound(k, settings.volume); };

  return (
    <div className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm grid place-items-center p-4 animate-fade-in" onClick={onClose}>
      <div className="bg-card border border-border rounded-3xl w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Volume2 className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">Sons e notificações</h2>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-background border border-border"><X className="h-4 w-4" /></button>
        </div>

        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-background border border-border">
            <div className="min-w-0">
              <p className="font-medium text-sm">Som ativado</p>
              <p className="text-xs text-muted-foreground">Toca alertas no Gestor</p>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.enabled}
                onChange={e => update({ enabled: e.target.checked })}
              />
              <div className="w-11 h-6 bg-muted rounded-full peer-checked:bg-primary relative transition">
                <div className="absolute top-0.5 left-0.5 w-5 h-5 bg-background rounded-full transition-transform peer-checked:translate-x-5" />
              </div>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Volume</label>
              <span className="text-xs text-muted-foreground">{Math.round(settings.volume * 100)}%</span>
            </div>
            <input
              type="range" min={0} max={1} step={0.05}
              value={settings.volume}
              onChange={e => update({ volume: Number(e.target.value) })}
              className="w-full accent-primary"
              disabled={!settings.enabled}
            />
          </div>

          <SoundPicker
            label="Som de novo pedido"
            value={settings.orderSound}
            disabled={!settings.enabled}
            onChange={v => update({ orderSound: v })}
            onPreview={preview}
          />
          <SoundPicker
            label="Som de nova mensagem"
            value={settings.messageSound}
            disabled={!settings.enabled}
            onChange={v => update({ messageSound: v })}
            onPreview={preview}
          />
        </div>

        <button onClick={onClose} className="mt-6 w-full h-11 rounded-full bg-gradient-primary text-primary-foreground font-semibold shadow-glow">
          Pronto
        </button>
      </div>
    </div>
  );
}

function SoundPicker({
  label, value, onChange, onPreview, disabled,
}: {
  label: string;
  value: SoundKind;
  onChange: (v: SoundKind) => void;
  onPreview: (v: SoundKind) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <p className="text-sm font-medium mb-2">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        {SOUNDS.map(k => (
          <div key={k} className={`flex items-center gap-1 rounded-xl border p-1 pl-3 ${value === k ? "border-primary bg-primary/5" : "border-border bg-background"} ${disabled ? "opacity-60" : ""}`}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(k)}
              className="flex-1 text-left text-sm font-medium">
              {SOUND_LABEL[k]}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPreview(k)}
              title="Ouvir"
              className="grid h-8 w-8 place-items-center rounded-lg bg-card border border-border text-muted-foreground hover:text-primary hover:border-primary">
              <Play className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}