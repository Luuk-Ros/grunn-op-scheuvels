// The bells of the Martinitoren: additive synthesis of a tuned church bell, with melodies of our own.

/** [ratio to the strike note, loudness, seconds to die away at 200 Hz]. The minor third is what makes it a bell. */
const PARTIALS = [[0.5, 0.45, 7], [1, 1, 4.5], [1.2, 0.6, 3.5], [1.5, 0.3, 2.6], [2, 0.7, 2.2], [2.5, 0.25, 1.4], [3, 0.2, 1.1], [4.2, 0.12, 0.7]];

export function strike(ctx: BaseAudioContext, out: AudioNode, at: number, freq: number, loud: number) {
  const size = Math.min(1.6, Math.sqrt(200 / freq)); // small bells ring shorter
  for (const [ratio, amp, decay] of PARTIALS) {
    const f = freq * ratio; if (f > 9000) continue;
    const o = ctx.createOscillator(), g = ctx.createGain(), end = at + decay * size;
    o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.002);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(amp * loud, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, end);
    o.connect(g).connect(out); o.start(at); o.stop(end);
  }
}

const D = 587.3, E = 659.3, Fis = 740, A = 880, B = 987.8, D2 = 1174.7;
/** [note, length in beats] */
const HOUR: [number, number][] = [[D, 1], [Fis, 1], [A, 1], [Fis, 1], [B, 1], [A, 1], [Fis, 2], [E, 1], [A, 1], [Fis, 1], [E, 1], [D, 1], [Fis, 1], [E, 1], [D, 2], [A, 1], [B, 1], [D2, 2], [B, 1], [A, 1], [Fis, 1], [E, 1], [D, 3]];
const HALF = HOUR.slice(0, 15), QUARTER = HOUR.slice(16);

/** Plays what belongs to this quarter (0..3) and returns how long it takes. On the hour the big bell counts `hours`. */
export function chime(ctx: BaseAudioContext, out: AudioNode, at: number, quarter: number, hours = 0): number {
  let t = at;
  for (const [f, beats] of quarter === 0 ? HOUR : quarter === 2 ? HALF : QUARTER) { strike(ctx, out, t, f, 0.11); t += beats * 0.42; }
  if (quarter === 0) { t += 1.6; for (let i = 0; i < hours; i++, t += 2.3) strike(ctx, out, t, 146.8, 0.3); }
  return t - at;
}
