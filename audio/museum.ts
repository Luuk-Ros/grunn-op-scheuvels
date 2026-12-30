// Music for the halls of the museum: our own, played live on synthesizers. As with the headphones of a museum tour, it changes with the hall you walk into.
import { babble, white } from './synth';

export type Hall = 'hal' | 'zwerm' | 'leven' | 'podium' | 'sterren';
export interface Indoors { hall: Hall | 'kroeg'; /** 0..1, how happy the audience is */ cheer: number }
const BPM = 112, STEP = 60 / BPM / 4;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Four bars of chords for every hall, as notes from low to high. */
const CHORDS: Record<Hall, number[][]> = {
  hal: [[45, 60, 64, 67, 71], [50, 60, 65, 69, 76], [43, 59, 62, 69, 74], [48, 59, 64, 67, 74]],
  zwerm: [[38, 57, 62, 65, 69], [34, 58, 62, 65, 70], [41, 57, 60, 65, 72], [36, 55, 60, 64, 67]],
  leven: [[43, 55, 59, 62, 67], [39, 55, 58, 63, 67], [46, 53, 58, 62, 65], [41, 53, 57, 60, 69]],
  podium: [[38, 54, 57, 60, 66], [38, 54, 57, 60, 66], [41, 53, 57, 60, 65], [43, 55, 59, 62, 65]],
  sterren: [[38, 57, 60, 64, 65], [43, 55, 58, 62, 69], [46, 53, 57, 62, 65], [45, 52, 57, 61, 64]],
};

export class MuseumMusic {
  /** Beats since the music began; the lamps on the stage follow it. */
  get beat() { return this.start < 0 ? 0 : Math.max(0, (this.ctx.currentTime - this.start) / (STEP * 4)); }
  private readonly out: GainNode; private readonly halls = {} as Record<Hall, GainNode>; private readonly wet: GainNode; private readonly noise: AudioBuffer;
  private readonly people: GainNode; private readonly roar: GainNode; private readonly tone: BiquadFilterNode;
  private start = -1; private step = 0; private here: Hall | null = null; private readonly left: Partial<Record<Hall, number>> = {};

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode) {
    this.out = new GainNode(ctx, { gain: 0 }); this.out.connect(out); this.noise = white(ctx);
    const long = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = long.getChannelData(c); let v = 0; for (let i = 0; i < d.length; i++) { const t = i / ctx.sampleRate; v += ((Math.random() * 2 - 1) - v) * (0.55 - 0.4 * (t / 2.6)); d[i] = v * Math.exp(-t * 2.3) * Math.min(1, t * 60); } }
    const hall = new ConvolverNode(ctx, { buffer: long }); hall.connect(this.out); this.wet = new GainNode(ctx, { gain: 0.5 }); this.wet.connect(hall);
    for (const h of Object.keys(CHORDS) as Hall[]) { this.halls[h] = new GainNode(ctx, { gain: 0 }); this.halls[h].connect(this.out); this.halls[h].connect(new GainNode(ctx, { gain: { hal: 0.3, zwerm: 0.75, leven: 0.35, podium: 0.22, sterren: 1 }[h] })).connect(this.wet); }
    // The audience: many voices, and a roar that opens up when it cheers.
    this.people = new GainNode(ctx, { gain: 0.5 }); this.people.connect(this.halls.podium); this.roar = new GainNode(ctx, { gain: 0 }); this.roar.connect(this.halls.podium);
    this.tone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900, Q: 0.7 }); const s = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true }); s.connect(this.tone).connect(new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1500, Q: 1.4, gain: 9 })).connect(this.roar); s.start();
    void babble(ctx, 9).then((buffer) => { for (const rate of [1, 1.13]) { const v = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: rate }); v.connect(this.people); v.start(0, rate * 2); } });
  }

  /** null when the player is outside. */
  update(o: (Indoors & { hall: Hall }) | null) {
    const now = this.ctx.currentTime; if (!o) { if (this.here) { this.here = null; this.out.gain.setTargetAtTime(0, now, 0.25); this.start = -1; } return; }
    if (!this.here) { this.start = now + 0.15; this.step = 0; this.out.gain.setTargetAtTime(0.62, now, 0.4); for (const h in this.left) delete this.left[h as Hall]; }
    if (o.hall !== this.here) { if (this.here) this.left[this.here] = now + 4; this.here = o.hall; for (const h of Object.keys(this.halls) as Hall[]) this.halls[h].gain.setTargetAtTime(h === o.hall ? 1 : 0, now, h === o.hall ? 0.45 : 0.6); }
    this.roar.gain.setTargetAtTime(0.015 + 0.34 * o.cheer ** 1.3, now, 0.12); this.tone.frequency.setTargetAtTime(700 + 700 * o.cheer, now, 0.2);
    // Writes the notes for the next fifth of a second. After a pause it starts again at the present.
    const at = () => this.start + this.step * STEP; if (at() < now - 0.3) this.step = Math.ceil((now - this.start) / STEP);
    while (at() < now + 0.2) { for (const h of Object.keys(this.halls) as Hall[]) if (h === o.hall || (this.left[h] ?? 0) > now) this[h](at(), this.step); this.step++; }
  }

  // ---------------------------------------------------------------- instruments
  private env(t: number, peak: number, attack: number, hold: number, release: number, to: AudioNode) { const g = new GainNode(this.ctx, { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setValueAtTime(peak, t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0008, t + attack + hold + release); g.gain.linearRampToValueAtTime(0, t + attack + hold + release + 0.01); g.connect(to); return g; }
  private osc(type: OscillatorType, n: number, t: number, len: number, to: AudioNode, detune = 0) { const o = new OscillatorNode(this.ctx, { type, frequency: hz(n), detune }); o.connect(to); o.start(t); o.stop(t + len); return o; }
  private hit(t: number, len: number, type: BiquadFilterType, freq: number, loud: number, to: AudioNode, q = 0.8) { const g = this.env(t, loud, 0.002, 0, len, to), f = new BiquadFilterNode(this.ctx, { type, frequency: freq, Q: q }); f.connect(g); const s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise }); s.connect(f); s.start(t, Math.random() * 5, len + 0.05); }
  private kick(t: number, loud: number, to: AudioNode) { const o = new OscillatorNode(this.ctx, { frequency: 130 }); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); o.connect(this.env(t, loud, 0.002, 0.03, 0.24, to)); o.start(t); o.stop(t + 0.32); }
  /** Electric piano: a sine that is bent by another. */
  private keys(n: number, t: number, loud: number, len: number, to: AudioNode) { const c = this.osc('sine', n, t, len + 0.1, this.env(t, loud, 0.004, 0, len, to)), m = new OscillatorNode(this.ctx, { frequency: hz(n) }), d = new GainNode(this.ctx, { gain: 0 }); d.gain.setValueAtTime(hz(n) * 1.3, t); d.gain.exponentialRampToValueAtTime(hz(n) * 0.1, t + len * 0.6); m.connect(d).connect(c.frequency); m.start(t); m.stop(t + len + 0.1); }
  private pluck(n: number, t: number, loud: number, len: number, to: AudioNode, bright = 6) { const f = new BiquadFilterNode(this.ctx, { type: 'lowpass', Q: 2 }); f.frequency.setValueAtTime(Math.min(9000, hz(n) * bright), t); f.frequency.exponentialRampToValueAtTime(hz(n) * 1.2, t + len * 0.7); f.connect(this.env(t, loud, 0.003, 0, len, to)); this.osc('sawtooth', n, t, len + 0.05, f, -5); this.osc('sawtooth', n, t, len + 0.05, f, 6); }
  private bass(n: number, t: number, loud: number, len: number, to: AudioNode) { const f = new BiquadFilterNode(this.ctx, { type: 'lowpass', Q: 5 }); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(190, t + Math.min(len, 0.25)); f.connect(this.env(t, loud, 0.004, len * 0.5, len * 0.5, to)); this.osc('sawtooth', n, t, len + 0.05, f); this.osc('sine', n, t, len + 0.05, f); }
  private pad(notes: number[], t: number, loud: number, len: number, to: AudioNode, high = 1100) { const g = this.env(t, loud, len * 0.35, len * 0.35, len * 0.5, to), f = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: high * 0.4, Q: 0.6 }); f.frequency.setTargetAtTime(high, t, len * 0.35); f.connect(g); for (const n of notes) for (const d of [-7, 7]) this.osc('sawtooth', n, t, len * 1.25, f, d); }
  /** A reed: buzzing, breathy, with a wobble that comes in late. */
  private reed(n: number, t: number, loud: number, len: number, to: AudioNode) { const g = this.env(t, loud, 0.05, len * 0.6, len * 0.4 + 0.08, to), a = new BiquadFilterNode(this.ctx, { type: 'peaking', frequency: 850, Q: 1.6, gain: 11 }), b = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 2600, Q: 1 }); a.connect(b).connect(g); const o = this.osc('sawtooth', n, t, len + 0.2, a); o.detune.setValueAtTime(-70, t); o.detune.linearRampToValueAtTime(0, t + 0.07); const v = new OscillatorNode(this.ctx, { frequency: 5.3 }), d = new GainNode(this.ctx, { gain: 0 }); d.gain.setTargetAtTime(17, t + 0.18, 0.15); v.connect(d).connect(o.detune); v.start(t); v.stop(t + len + 0.2); this.hit(t, len, 'bandpass', 2400, loud * 0.09, to, 0.6); }

  // ---------------------------------------------------------------- one sixteenth note per hall
  private chord(h: Hall, i: number) { return CHORDS[h][Math.floor(i / 16) % 4]; }
  /** Lounge: soft keys, finger snaps and a walking bass. */
  private hal(t: number, i: number) { const o = this.halls.hal, c = this.chord('hal', i), s = i % 16; if (s === 0 || s === 7 || (s === 12 && i % 32 > 15)) c.slice(1).forEach((n, k) => this.keys(n, t + k * 0.012, 0.075, 1.5, o)); if (s % 8 === 4) this.hit(t, 0.07, 'bandpass', 2300, 0.22, o, 2.5); if (s % 4 === 0) this.bass([c[0], c[0] + 7, c[0] + 12, c[0] + 7][s / 4] - 0, t, 0.16, 0.36, o); if (s % 4 === 2) this.hit(t, 0.03, 'highpass', 8000, 0.05, o); }
  /** Glass: a pattern of seven notes that keeps shifting against the bar. */
  private zwerm(t: number, i: number) { const o = this.halls.zwerm, c = this.chord('zwerm', i), k = [1, 3, 2, 4, 3, 1, 4][i % 7], up = [0, 12, 12, 0, 24, 12, 0][i % 7]; this.keys(c[k] + up, t, 0.07 * (0.6 + 0.4 * Math.sin(i * 0.37)), 0.9, o); if (i % 16 === 0) this.pad([c[0], c[0] + 12, c[2], c[3]], t, 0.035, STEP * 17, o, 900); if (i % 32 === 20) this.keys(c[4] + 24, t, 0.05, 2.4, o); }
  /** Guitar and a small drum, as if somebody is trying out a song in the next room. */
  private leven(t: number, i: number) { const o = this.halls.leven, c = this.chord('leven', i), s = i % 16, hit = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0][s]; if (hit) (s % 8 === 6 ? [...c.slice(1)].reverse() : c.slice(1)).forEach((n, k) => this.pluck(n, t + k * 0.011, s === 0 ? 0.055 : 0.035, 0.55, o, 5)); if (s === 0 || s === 10) this.bass(c[0], t, 0.17, 0.5, o); if (s % 8 === 0) this.kick(t, 0.25, o); if (s % 2 === 0) this.hit(t, 0.045, 'highpass', 6500, s % 4 === 2 ? 0.05 : 0.025, o); const m = [67, 0, 0, 70, 0, 0, 74, 0, 0, 0, 72, 0, 70, 0, 0, 0][s]; if (m && i % 64 >= 32) this.keys(m + (Math.floor(i / 16) % 2 ? -2 : 0) + 12, t, 0.06, 0.7, o); }
  /** Full band: drums, a bass that struts, chopping guitar, and a saxophone every other round. */
  private podium(t: number, i: number) {
    const o = this.halls.podium, c = this.chord('podium', i), s = i % 16, r = c[0];
    if ([0, 7, 10].includes(s)) this.kick(t, 0.62, o); if (s === 4 || s === 12) { this.hit(t, 0.17, 'bandpass', 1900, 0.5, o, 0.6); this.osc('triangle', 55, t, 0.12, this.env(t, 0.2, 0.001, 0, 0.1, o)); this.hit(t + 0.012, 0.09, 'bandpass', 1250, 0.3, o, 1.6); } this.hit(t, s % 4 === 2 ? 0.11 : 0.035, 'highpass', 7500, s % 4 === 2 ? 0.13 : 0.06, o);
    const line = [0, -1, 0, 12, -1, 10, -1, 0, -1, 3, 5, -1, 7, -1, 10, 12][s]; if (line >= 0) this.bass(r + line, t, 0.3, line % 12 ? 0.13 : 0.2, o); if ([2, 3, 6, 11, 14].includes(s)) for (const n of c.slice(1)) this.pluck(n + 12, t, 0.028, 0.09, o, 9);
    if (i % 128 >= 64) { const m = [[74, 3], 0, 0, [77, 2], 0, [78, 5], 0, 0, 0, 0, [81, 2], 0, [78, 1], [77, 1], [74, 3], 0, [72, 6], 0, 0, 0, 0, 0, 0, 0, [69, 2], 0, [72, 2], 0, [74, 4], 0, 0, 0][i % 32] as [number, number] | 0; if (m) this.reed(m[0] - (i % 64 >= 32 ? 5 : 0), t, 0.075, m[1] * STEP, o); } else if (s === 0) this.pad(c.slice(1).map((n) => n + 12), t, 0.02, STEP * 14, o, 2600);
  }
  /** Almost nothing: long chords, and one saxophone far away. */
  private sterren(t: number, i: number) { const o = this.halls.sterren, j = i % 256, c = CHORDS.sterren[Math.floor(j / 64)]; if (j % 64 === 0) this.pad([c[0], ...c.slice(1)], t, 0.05, STEP * 62, o, 700); if (j % 32 === 16) this.keys(c[1 + (Math.floor(j / 32) % 4)] + 24, t, 0.035, 4, o); const m = { 72: [69, 14], 88: [70, 4], 92: [69, 4], 96: [65, 20], 200: [76, 10], 212: [74, 6], 220: [69, 26] }[j]; if (m) this.reed(m[0], t, 0.045, m[1] * STEP, o); }
}
