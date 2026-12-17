// Small WebAudio sound effects (spec §12, §16). Off by default; synthesized, no audio files.

import { settings } from "../app";

let ctx: AudioContext | null = null;

type Kind = "click" | "error" | "success" | "combo" | "level" | "hit";

const SHAPES: Record<Kind, [number, number, OscillatorType, number][]> = {
  click: [[1800, 0.012, "square", 0.25]],
  error: [[180, 0.09, "sawtooth", 0.5]],
  success: [[660, 0.07, "triangle", 0.6], [990, 0.1, "triangle", 0.6]],
  combo: [[880, 0.05, "sine", 0.5], [1320, 0.07, "sine", 0.5]],
  level: [[523, 0.08, "triangle", 0.6], [659, 0.08, "triangle", 0.6], [784, 0.14, "triangle", 0.6]],
  hit: [[300, 0.05, "square", 0.4]],
};

export function sound(kind: Kind): void {
  const s = settings();
  if (!s.sound) return;
  if (kind === "click" && !s.keyClick) return;
  if (kind === "error" && !s.errorSound) return;
  if (kind === "combo" && !s.comboSound) return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur, type, gain] of SHAPES[kind]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(gain * s.volume * 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur * 0.9;
    }
  } catch {
    // audio not available
  }
}
