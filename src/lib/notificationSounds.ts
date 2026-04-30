import type { SoundKind } from "@/hooks/useNotificationSettings";

/* ────────────────────────────────────────────────────────────────────────
 * Tocadores de som baseados em WebAudio API — sem assets externos.
 * Cada "kind" tem um perfil distinto pra que o dono identifique de ouvido
 * a diferença entre pedido e mensagem nova.
 * ──────────────────────────────────────────────────────────────────────── */

let ctxRef: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctxRef) ctxRef = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (ctxRef.state === "suspended") ctxRef.resume().catch(() => {});
  return ctxRef;
}

/** Garante que o AudioContext esteja iniciado (precisa de gesto do usuário). */
export function primeAudio() { getCtx(); }

function playTone(ctx: AudioContext, freq: number, t: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  o.connect(g); g.connect(ctx.destination);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}

function playSequence(kind: SoundKind, volume: number) {
  const ctx = getCtx();
  const t0 = ctx.currentTime + 0.02;
  const v = Math.max(0, Math.min(1, volume));

  switch (kind) {
    case "ding": {
      // 2 notas brilhantes, agradável
      playTone(ctx, 1320, t0, 0.18, 0.30 * v, "sine");
      playTone(ctx, 1760, t0 + 0.10, 0.22, 0.25 * v, "sine");
      return 0.4;
    }
    case "sino": {
      // Acorde ascendente tipo notification
      playTone(ctx, 880,  t0,        0.22, 0.28 * v, "triangle");
      playTone(ctx, 1175, t0 + 0.12, 0.22, 0.26 * v, "triangle");
      playTone(ctx, 1480, t0 + 0.24, 0.30, 0.24 * v, "triangle");
      return 0.6;
    }
    case "alerta": {
      // Mais grave, perfil "atenção"
      playTone(ctx, 660, t0,        0.18, 0.30 * v, "square");
      playTone(ctx, 880, t0 + 0.20, 0.18, 0.30 * v, "square");
      playTone(ctx, 660, t0 + 0.40, 0.18, 0.30 * v, "square");
      return 0.7;
    }
    case "beep": {
      // Um beep curtinho
      playTone(ctx, 1000, t0, 0.10, 0.25 * v, "sine");
      return 0.15;
    }
  }
}

/** Toca o som uma vez. Retorna duração aproximada em segundos. */
export function playSound(kind: SoundKind, volume = 0.7): number {
  return playSequence(kind, volume);
}

/** Toca em loop até `stop()` ser chamado. */
export function loopSound(kind: SoundKind, volume = 0.7) {
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    const dur = playSequence(kind, volume);
    timer = window.setTimeout(tick, Math.max(900, dur * 1000 + 400));
  };
  let timer = window.setTimeout(tick, 0);
  return () => { stopped = true; clearTimeout(timer); };
}