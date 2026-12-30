import * as THREE from 'three';
import { ARM_DIR, B, LEN } from './character-body';
import { clamp, lerp, ramp, table, type V3 } from './character-mesh';
import { BIKE_RIG, gripPos, pedalPos, type BikeKind } from './props-bike';

/** Toestand die de game elk beeld doorgeeft. `turn` = draaisnelheid in rad/s, positief is linksom (zoals rotation.y). */
export interface CharacterState { mode: 'skate' | 'walk' | 'bike'; speed: number; turn: number; grounded: boolean; braking: boolean; pushing: boolean;
  /** 0..1: bukken onder een lage brug. */ duck?: number;
  /** 0..1 tijdens het op- of afstappen van de kade, anders null. Stuurt de stapbeweging; zonder dit speelt die vanzelf. */ climb?: number | null;
  /** Alleen bij fietsen: soort fiets, crankhoek (rad) en stuurhoek (rad, positief links). */ bike?: { kind: BikeKind; pedal: number; steer: number } }

// Een houding is een rij getallen; houdingen worden gemengd, dus er springt nooit iets.
const PX = 0, PY = 1, PZ = 2, PF = 3, PW = 4, PR = 5, SF = 6, SW = 7, SR = 8, HF = 9, HW = 10, HR = 11, FL = 12, FR = 20, AL = 28, AR = 36, N = 44;
// voet: x y z pitch(teen op +) yaw(links +) rol(naar links +) contact tenen
// arm: hand xyz en elleboog xyz t.o.v. de schouder (x naar buiten +), pols, schouder omhoog
type Pose = Float32Array;
const TAU = Math.PI * 2, frac = (x: number) => x - Math.floor(x), damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
/** Heuvel tussen a en b, 0..1..0. */
const hump = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return Math.sin(Math.PI * t) ** 1.4; };
const mix = (o: Pose, p: Pose, w: number) => { if (w > 0.0005) for (let i = 0; i < N; i++) o[i] += (p[i] - o[i]) * w; };

function foot(p: Pose, o: number, x: number, y: number, z: number, pitch: number, yaw: number, roll: number, g: number, toe = 0) { p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = pitch; p[o + 4] = yaw; p[o + 5] = roll; p[o + 6] = g; p[o + 7] = toe; }
/** Arm uit hoeken: zwaai naar voren, zijwaarts, elleboogbuiging, hoeveel de onderarm naar binnen wijst. */
function arm(p: Pose, o: number, sw: number, ab: number, fl: number, inn = 0.12, wrist = 0.1, up = 0) {
  const ca = Math.cos(ab), ux = Math.sin(ab), uy = -Math.cos(sw) * ca, uz = -Math.sin(sw) * ca, t = sw + fl, ab2 = ab - inn * (0.4 + fl);
  const c2 = Math.cos(ab2), fx = Math.sin(ab2), fy = -Math.cos(t) * c2, fz = -Math.sin(t) * c2, a = LEN.upper, b = LEN.fore;
  p[o + 3] = ux * a; p[o + 4] = uy * a; p[o + 5] = uz * a + 0.015; p[o] = ux * a + fx * b; p[o + 1] = uy * a + fy * b; p[o + 2] = uz * a + fz * b; p[o + 6] = wrist; p[o + 7] = up;
}
function handOnBack(p: Pose, o: number, high: boolean, bob: number) { const k = high ? 1 : 0; p[o] = -0.15 - 0.012 * k; p[o + 1] = -0.435 + 0.035 * k + bob; p[o + 2] = 0.185 + 0.028 * k - 0.27 * p[SF]; p[o + 3] = 0.11; p[o + 4] = -0.23; p[o + 5] = 0.13; p[o + 6] = -0.15; p[o + 7] = 0; }

// Slag van één been: 0..0,5 glijden, 0,5..0,72 zijwaarts afzetten, daarna los en achterlangs terug.
const STROKE = table([
  // fase, x naar buiten, z, hoogte, teen omhoog, draai naar buiten, kanteling naar binnen, contact
  [0, 0.005, -0.09, 0, 0.0, 0.05, -0.02, 1], [0.1, 0.045, -0.06, 0, 0, 0.07, -0.02, 1], [0.27, 0.085, -0.02, 0, 0, 0.12, 0.02, 1], [0.44, 0.14, 0.01, 0, 0, 0.24, 0.14, 1], [0.55, 0.25, 0.05, 0, 0, 0.36, 0.32, 1], [0.66, 0.41, 0.14, 0, 0, 0.46, 0.48, 1],
  [0.72, 0.47, 0.21, 0.012, -0.08, 0.48, 0.48, 0.5], [0.8, 0.4, 0.33, 0.1, -0.42, 0.34, 0.3, 0], [0.87, 0.23, 0.35, 0.135, -0.5, 0.18, 0.12, 0], [0.94, 0.07, 0.14, 0.075, -0.2, 0.05, 0, 0], [0.985, 0.01, -0.07, 0.012, 0.0, 0.05, -0.02, 0.5], [1, 0.005, -0.09, 0, 0, 0.05, -0.02, 1],
], 200);
// Pootje-over; x naar het midden van de bocht toe.
const OUTER = table([[0, 0.2, -0.13, 0, 0, 1], [0.25, 0.06, -0.06, 0, 0, 1], [0.48, -0.16, 0.03, 0, 0, 1], [0.6, -0.34, 0.13, 0, 0, 1], [0.68, -0.38, 0.2, 0.03, -0.12, 0.4], [0.79, -0.2, 0.14, 0.13, -0.3, 0], [0.9, 0.07, -0.12, 0.11, -0.05, 0], [0.98, 0.195, -0.14, 0.012, 0, 0.5], [1, 0.2, -0.13, 0, 0, 1]], 160);
const INNER = table([[0, 0.24, -0.04, 0, 0, 1], [0.25, 0.12, 0, 0, 0, 1], [0.45, -0.06, 0.08, 0, 0, 1], [0.57, -0.24, 0.2, 0, 0, 1], [0.65, -0.29, 0.27, 0.03, -0.15, 0.4], [0.77, -0.13, 0.27, 0.12, -0.4, 0], [0.89, 0.13, 0.08, 0.09, -0.15, 0], [0.98, 0.24, -0.05, 0.01, 0, 0.5], [1, 0.24, -0.04, 0, 0, 1]], 160);

export interface AnimOptions { seed?: number; scale?: number; headScale?: number; /** Handen vast voor zich (stoel duwen), of één hand naast zich. */ hold?: 'stoel' | 'links' | 'rechts';
  /** Wat de handen doen bij stilstaan: aan de riem van de rugzak, in de zakken, of pratend. */ rest?: 'riem' | 'zakken' | 'praat' }

/** Zet een toestand om in een houding en zet de botten. Spelers en voorbijgangers gebruiken dezelfde code. */
export class Animator {
  readonly feet = { left: new THREE.Vector3(), right: new THREE.Vector3(), leftDown: true, rightDown: true };
  /** 1 = ijzers onder, 0 = gewone laars. */
  blade = 1; t = 0; phase = 0;
  private p: Pose = new Float32Array(N); private a: Pose = new Float32Array(N); private c: Pose = new Float32Array(N);
  private v = 0; private turn = 0; private push = 0; private brake = 0; private hockey = 1; private side = 1; private air = 0; private airT = 0; private walk = 0; private backs = 0; private swingOne = 0; private steady = 0; private acc = 0;
  private dip = 0; private dipV = 0; private step = 2; private stepUp = true; private mode?: 'skate' | 'walk' | 'bike'; private cross = 0; private idleSide = 1; private duck = 0; private climbing = false; private climbed = 9; private low = 0;
  private bike = 0; private bikeLean = 0; private bikeStop = 0; private gripL = new THREE.Vector3(); private gripR = new THREE.Vector3();
  private seed: number;
  constructor(private bones: THREE.Bone[], private j: V3[], private o: AnimOptions = {}) { this.seed = (o.seed ?? 1) * 7.31; this.t = this.seed % 40; this.phase = frac(this.seed); if (o.headScale) bones[B.head].scale.setScalar(o.headScale); }

  /** Speelt de beweging van het ijs de kade op (of terug), ook als de stand nog niet wisselt. */
  stepOff() { this.step = 0; this.stepUp = true; }

  update(dt: number, s: CharacterState) {
    dt = Math.min(dt, 0.12); this.t += dt; const { a, c, p } = this, t = this.t;
    if (this.mode === undefined) { this.mode = s.mode; this.walk = s.mode === 'walk' ? 1 : 0; this.bike = s.mode === 'bike' ? 1 : 0; this.blade = s.mode === 'skate' ? 1 : 0; this.v = s.speed; }
    const cl = s.climb ?? null; this.climbed = cl === null ? this.climbed + dt : 0; this.duck = damp(this.duck, clamp(s.duck ?? 0), 7, dt);
    if (cl !== null && !this.climbing) this.stepUp = this.mode === 'skate'; this.climbing = cl !== null;
    if (s.mode !== this.mode && (this.climbed < 0.5 || s.mode === 'bike' || this.mode === 'bike')) this.mode = s.mode;
    if (s.mode !== this.mode) { this.stepUp = s.mode === 'walk'; if (this.step > 0.6) this.step = 0; this.mode = s.mode; }
    this.step = cl !== null ? clamp(cl, 0, 0.999) : this.climbed < 0.5 ? 2 : this.step + dt / 1.25;
    const goal = s.mode === 'walk' ? 1 : 0, bikeGoal = s.mode === 'bike' ? 1 : 0, bladeGoal = s.mode === 'skate' ? 1 : 0;
    this.walk = clamp(this.walk + Math.sign(goal - this.walk) * Math.min(Math.abs(goal - this.walk), dt / 0.8));
    this.bike = clamp(this.bike + Math.sign(bikeGoal - this.bike) * Math.min(Math.abs(bikeGoal - this.bike), dt / 0.25));
    this.blade = clamp(this.blade + Math.sign(bladeGoal - this.blade) * Math.min(Math.abs(bladeGoal - this.blade), dt / 0.35));
    const v0 = this.v; this.v = damp(this.v, Math.max(0, s.speed), 14, dt); this.acc = damp(this.acc, dt > 0 ? (this.v - v0) / dt : 0, 3, dt); this.turn = damp(this.turn, s.turn, 5, dt);
    const v = this.v / (this.o.scale ?? 1), W = ramp(0, 1, this.walk), BW = ramp(0, 1, this.bike);
    this.push = damp(this.push, s.pushing && !s.braking ? 1 : 0, 3.2, dt); this.air = damp(this.air, s.grounded ? 0 : 1, s.grounded ? 11 : 8, dt);
    if (s.braking && this.brake < 0.05) { this.hockey = ramp(2.6, 4.2, v); this.side = this.turn < -0.1 ? -1 : 1; }
    this.brake = damp(this.brake, s.braking && v > 0.15 ? 1 : 0, s.braking ? 5.5 : 4, dt);
    if (!s.grounded) this.airT += dt; else if (this.airT > 0) { this.dipV -= Math.min(1.9, 0.5 + this.airT * 2.2); this.airT = 0; }
    this.dipV += (-this.dip * 150 - this.dipV * 17) * dt; this.dip += this.dipV * dt;
    const lean = clamp(Math.atan((v * this.turn) / 9.81) * 1.15, -0.44, 0.44); // + = naar links
    const calm = v > 2.4 && Math.abs(this.acc) < 1.1 && Math.abs(this.turn) < 0.55 && !s.braking && s.grounded; this.steady = calm ? this.steady + dt : Math.max(0, this.steady - dt * 4);
    this.swingOne = damp(this.swingOne, v > 7.2 && s.pushing ? 1 : 0, 1.6, dt); this.backs = damp(this.backs, this.steady > 1.1 ? 1 : 0, 2.2, dt);
    this.cross = damp(this.cross, Math.abs(this.turn) > 0.42 && v > 2 && s.pushing ? 1 : 0, 2.6, dt);

    // -- Schaatsen
    if (W < 0.999 && BW < 0.999) {
      this.idle(p, t, true); const mv = ramp(0.15, 1.1, v);
      this.coast(a, t, v, lean); mix(p, a, mv);
      const A = 0.62 + 0.38 * ramp(0.8, 6.5, v), T = lerp(1.15, 1.75, ramp(0.5, 4.5, v)) - 0.42 * ramp(6.5, 9, v);
      if (this.push > 0.01 && W < 0.5) this.phase = frac(this.phase + dt / lerp(T, 1.35, this.cross * 0.8));
      if (this.push > 0.001) { this.stroke(a, this.phase, A, v, lean); if (this.cross > 0.002) { this.crossover(c, this.phase, lean, this.turn > 0 ? 1 : -1); mix(a, c, this.cross * ramp(0.15, 0.45, Math.abs(this.turn))); } mix(p, a, this.push); }
      if (this.brake > 0.001) { this.plough(a, t); this.hockeyStop(c, this.side, v); mix(a, c, this.hockey); mix(p, a, this.brake * ramp(0.1, 1, v)); }
    }
    // -- Lopen
    if (W > 0.001 && BW < 0.999) {
      this.idle(c, t, false); const run = ramp(2.4, 3.6, v), T = lerp(Math.max(0.78, 1.2 - 0.2 * v), lerp(0.68, 0.52, ramp(3.5, 8, v)), run); // harder rennen: snellere passen
      if (W >= 0.5) this.phase = frac(this.phase + (v > 0.05 ? dt / T : 0));
      this.stride(a, this.phase, v, T, run, lean); mix(c, a, ramp(0.08, 0.55, v)); mix(p, c, W);
    }
    if (this.air > 0.002 && BW < 0.999) { this.jump(a); mix(p, a, this.air); }
    // -- Af- en opstappen: eerst rechts hoog optrekken, dan links bijhalen, armen uit voor evenwicht
    const u = this.step;
    if (u < 1 && BW < 0.5) {
      const r = hump(0.04, 0.52, u), l = hump(0.44, 0.94, u), h = this.stepUp ? 0.34 : 0.22, al = hump(0, 1, u);
      this.c.set(p); arm(c, AL, 0.5, 0.62 + 0.15 * r, 0.55, 0.05, 0.1, 0.12); arm(c, AR, 0.25, 0.68 + 0.15 * l, 0.6, 0.05, 0.1, 0.12); mix(p, c, al * 0.9);
      p[FR + 1] += h * r; p[FR + 2] -= 0.24 * r; p[FR + 3] += 0.12 * r - 0.25 * hump(0.02, 0.25, u); p[FR + 6] *= 1 - r; p[FL + 1] += h * 0.85 * l; p[FL + 2] -= 0.16 * l; p[FL + 3] -= 0.3 * hump(0.4, 0.68, u); p[FL + 6] *= 1 - l;
      p[PX] += -0.075 * r + 0.075 * l; p[PF] += 0.16 * al; p[SF] += 0.1 * al; p[PZ] -= 0.05 * al; p[PR] += 0.05 * r - 0.05 * l; p[HF] += 0.22 * al; p[PY] -= 0.03 * al;
    }
    if (this.o.hold && BW < 0.5) this.holding(p, t);
    // -- Fietsen
    if (BW > 0.001) {
      const info = s.bike ?? { kind: 'omafiets' as BikeKind, pedal: 0, steer: 0 };
      const rig = BIKE_RIG[info.kind];
      const leanGoal = clamp(Math.atan((s.speed * this.turn) / 9.81), -rig.leanMax, rig.leanMax);
      this.bikeLean = damp(this.bikeLean, leanGoal, 8, dt);
      this.bikeStop = damp(this.bikeStop, s.speed <= 0.25 ? 1 : 0, 7, dt);
      this.rideBike(a, info.kind, info.pedal, info.steer, s.pushing);
      if (BW >= 0.999) p.set(a); else mix(p, a, BW);
    } else {
      this.bikeLean = damp(this.bikeLean, 0, 10, dt);
      this.bikeStop = 0;
    }
    p[PY] += clamp(this.dip, -0.17, 0.05) * (1 - BW * 0.6); p[PF] -= this.dip * 1.2 * (1 - BW * 0.7);
    const k = this.duck; p[PY] -= 0.27 * k * (1 - BW * 0.55); p[PZ] += 0.12 * k * (1 - BW * 0.5); p[PF] += 0.42 * k; p[SF] += 0.42 * k; p[HF] -= 0.12 * k;
    this.apply(p, dt, lerp(45, 13, W), BW);
  }

  private rideBike(p: Pose, kind: BikeKind, pedal: number, steer: number, pushing: boolean) {
    p.fill(0);
    const rig = BIKE_RIG[kind], st = this.bikeStop, effort = pushing ? 1 : 0.3;
    const bob = Math.sin(pedal * 2) * 0.006 * effort * (1 - st);
    const rock = Math.sin(pedal) * 0.025 * effort * (1 - st);
    // Bekken zit op het zadel; bij stilstaan iets lager en naar links om met links te steunen.
    p[PX] = rig.saddle[0] - 0.025 * st;
    p[PY] = rig.saddle[1] + 0.045 - 0.95 + bob - 0.045 * st;
    p[PZ] = rig.saddle[2];
    p[PF] = rig.leanFwd[0];
    p[SF] = rig.leanFwd[1] + 0.04 * effort * (1 - st);
    p[SW] = steer * 0.35;
    p[PR] = rock;
    p[SR] = -rock * 0.8;
    p[HF] = 0.05;
    p[HW] = steer * 0.42 + this.turn * 0.18;
    p[HR] = this.bikeLean * 0.3;
    // Exacte pedaalposities; linkervoet gaat bij stilstaan naar de grond naast de fiets.
    pedalPos(kind, 0, pedal, T0);
    const lx = lerp(T0.x, -0.22, st), ly = lerp(T0.y, 0, st), lz = lerp(T0.z, rig.saddle[2] - 0.14, st);
    foot(p, FL, lx, ly, lz, lerp(0.08 * Math.cos(pedal), 0, st), lerp(0.03, 0.12, st), 0, st);
    pedalPos(kind, 1, pedal, T0);
    foot(p, FR, T0.x, T0.y, T0.z, 0.08 * Math.cos(pedal + Math.PI), -0.03, 0, 0);
    // Exacte handvatten na stuurrotatie (omgezet naar borst-coördinaten in apply()).
    gripPos(kind, 0, steer, this.gripL);
    gripPos(kind, 1, steer, this.gripR);
    // Fallback relatieve armhouding voor het vloeiend mengen tijdens op-/afstappen.
    arm(p, AL, 0.55, 0.25, 0.42, 0.1, 0.1, 0.04);
    arm(p, AR, 0.55, 0.25, 0.42, 0.1, 0.1, 0.04);
  }

  private look(t: number) { const n = (f: number, o: number) => Math.sin(t * f + o + this.seed) * 0.5 + Math.sin(t * f * 0.43 + o * 2.1) * 0.5; return [Math.tanh(n(0.42, 0) * 2.2) * 0.55, n(0.31, 2) * 0.1]; }

  private idle(p: Pose, t: number, skate: boolean) {
    p.fill(0); const br = Math.sin(t * 1.55), sh = Math.sin(t * 0.37 + this.seed), sd = Math.tanh(sh * 3), [yaw, pit] = this.look(t); this.idleSide = damp(this.idleSide, sd, 3, 0.016);
    const side = Math.max(-1, Math.min(1, this.idleSide)), free = 1 - Math.abs(side); // gewicht op één been; daartussen even op allebei
    p[PX] = (skate ? 0.02 : 0.058) * side; p[PY] = (skate ? -0.022 : -0.016 + 0.008 * free) + br * 0.003; p[PZ] = skate ? 0.03 : 0.01; p[PR] = (skate ? -0.02 : -0.085) * side; p[SR] = (skate ? 0.018 : 0.1) * side; p[PW] = 0.1 * side; p[SW] = yaw * 0.22 - 0.05 * side; p[PF] = skate ? 0.07 : 0.01; p[SF] = (skate ? 0.07 : 0.045) - br * 0.02; p[HW] = yaw; p[HF] = 0.05 + pit; p[HR] = yaw * 0.08 - (skate ? 0 : 0.05) * side;
    // Het vrije been staat iets naar voren en naar buiten, met de knie los.
    const l = skate ? 0 : clamp(side), r = skate ? 0 : clamp(-side);
    const up = (k: number) => 0.045 * Math.sin(Math.PI * k), dn = (k: number) => (k > 0.12 && k < 0.88 ? 0 : 1);
    foot(p, FL, -0.105 - 0.03 * l, up(l), (skate ? 0.02 : 0.03) - 0.13 * l, 0, (skate ? 0.14 : 0.2) + 0.22 * l, 0, dn(l)); foot(p, FR, 0.105 + 0.03 * r, up(r), (skate ? -0.03 : 0.02) - 0.13 * r, 0, -(skate ? 0.14 : 0.18) - 0.22 * r, 0, dn(r));
    const b2 = 0.03 * Math.sin(t * 0.9); arm(p, AL, 0.06 + b2, 0.13, 0.34, 0.16, 0.12, br * 0.02); arm(p, AR, 0.02 - b2, 0.14, 0.4, 0.16, 0.12, br * 0.02); this.resting(p, t);
    // Af en toe in de handen wrijven
    const cyc = (t + this.seed) % 34, rb = (this.o.rest === 'praat' ? 0 : 1) * ramp(9.4, 10.2, cyc) * ramp(13.4, 12.5, cyc);
    if (rb > 0.001) { const r = Math.sin(t * 13) * 0.018 * rb; for (const [o, k] of [[AL, 1], [AR, -1]]) { const h = [-0.14, -0.27 + r * k, -0.3], e = [0.09, -0.24, -0.02]; for (let i = 0; i < 3; i++) { p[o + i] = lerp(p[o + i], h[i], rb); p[o + 3 + i] = lerp(p[o + 3 + i], e[i], rb); } p[o + 7] += 0.12 * rb; } p[HF] += 0.16 * rb; p[SF] += 0.05 * rb; p[HW] *= 1 - rb * 0.8; }
  }
  /** Handen bij stilstaan. */
  private resting(p: Pose, t: number) {
    const to = (o: number, h: V3, e: V3, w: number) => { for (let i = 0; i < 3; i++) { p[o + i] = lerp(p[o + i], h[i], w); p[o + 3 + i] = lerp(p[o + 3 + i], e[i], w); } }, c = (t + this.seed) % 34, during = (a: number, b: number) => ramp(a, a + 0.9, c) * ramp(b, b - 0.9, c);
    if (this.o.rest === 'riem') { // duim achter de riem: links, later allebei
      const k = Math.sin(t * 0.7) * 0.008; to(AL, [-0.055, -0.15 + k, -0.175], [0.12, -0.26, -0.03], Math.max(during(0.4, 8.6), during(18, 33))); to(AR, [-0.055, -0.16 - k, -0.175], [0.12, -0.26, -0.03], during(22, 32));
    } else if (this.o.rest === 'zakken') for (const o of [AL, AR]) to(o, [-0.03, -0.42, -0.13], [0.14, -0.24, 0.08], 1);
    else if (this.o.rest === 'praat') { // één hand in de zak, de andere praat mee
      to(AL, [-0.03, -0.42, -0.13], [0.14, -0.24, 0.08], 1); const w = ramp(-0.1, 0.35, Math.sin(t * 0.47 + this.seed * 3)); to(AR, [-0.02 + 0.06 * Math.sin(t * 2.3), -0.2 + 0.05 * Math.sin(t * 3.1), -0.27], [0.09, -0.27, 0.0], w); p[HF] += 0.05 * w * Math.sin(t * 3.4);
    }
  }
  /** Kantel het hele lichaam om het punt op het ijs; de voeten blijven staan. */
  private leanAll(p: Pose, lean: number, k = 1) { const h = 0.95 + p[PY]; p[PX] -= Math.sin(lean) * h * 0.62; p[PY] -= (1 - Math.cos(lean)) * h * 0.6; p[PR] += lean * 0.85; p[SR] += lean * 0.12; p[HR] += lean * 0.35; p[HW] += this.turn * 0.22; p[SW] += this.turn * 0.1; p[FL + 5] += lean * k; p[FR + 5] += lean * k; }

  private coast(p: Pose, t: number, v: number, lean: number) {
    p.fill(0); const f = ramp(1, 6, v), w = Math.sin(t * 0.9 + this.seed), w2 = Math.sin(t * 0.53);
    p[PX] = 0.02 * w; p[PY] = -0.055 - 0.045 * f - 0.006 * w2; p[PZ] = 0.05 + 0.07 * f; p[PF] = 0.14 + 0.16 * f; p[SF] = 0.12 + 0.17 * f; p[PR] = -0.02 * w; p[SR] = 0.02 * w; p[HF] = 0.06; p[HW] = 0.12 * w2; p[SW] = 0.03 * w2;
    foot(p, FL, -0.1, 0, 0.055, 0, 0.03, 0, 1); foot(p, FR, 0.1, 0, -0.06, 0, -0.03, 0, 1);
    arm(p, AL, 0.05 + 0.03 * w, 0.32, 0.45, 0.12); arm(p, AR, 0.1 - 0.03 * w, 0.32, 0.5, 0.12); this.leanAll(p, lean); this.backArms(p, 0, 0);
  }
  private backArms(p: Pose, bob: number, sw: number) { const k = this.backs * (1 - 0.92 * this.cross); if (k < 0.002) return; const c = BACK; c.set(p); handOnBack(c, AL, true, bob); handOnBack(c, AR, false, bob); for (let i = AL; i < N; i++) { const o = i >= AR ? k * (1 - this.swingOne * sw) : k; p[i] += (c[i] - p[i]) * o; } }

  private stroke(p: Pose, ph: number, A: number, v: number, lean: number) {
    p.fill(0); const s = Math.sin(TAU * (ph - 0.02)), s2 = Math.cos(TAU * 2 * (ph - 0.3)), sw = Math.cos(TAU * (ph - 0.7)), f = ramp(0.6, 6.5, v), sp = ramp(6.5, 9, v);
    p[PX] = 0.092 * A * s; p[PY] = -0.085 - 0.075 * f - 0.025 * sp - 0.016 * s2 * A; p[PZ] = 0.07 + 0.075 * f + 0.02 * sp; p[PR] = -0.075 * A * s; p[PW] = -0.11 * A * s; p[PF] = 0.2 + 0.2 * f + 0.1 * sp; p[SF] = 0.17 + 0.17 * f + 0.09 * sp + 0.025 * s2; p[SR] = -0.055 * A * s; p[SW] = lerp(0.2, 0.09, this.backs * (1 - this.swingOne)) * A * sw + 0.05 * s; p[HF] = 0.07 + 0.05 * f; p[HW] = -0.07 * s; p[HR] = 0.03 * s;
    for (const [o, side] of [[FL, -1], [FR, 1]]) { const q = frac(ph + (side < 0 ? 0.5 : 0)), g = (c: number) => STROKE.get(q, c), rec = q > 0.72 ? 1 : 0; void rec; foot(p, o, side * (0.02 + g(0) * lerp(0.7, 1, A) - 0.0), g(2) * lerp(0.6, 1, A), g(1) * A, g(3) * A, -side * g(4), side * g(5) * A, g(6)); }
    // Armen zwaaien schuin: vooruit voor het lichaam langs, terug naar buiten
    const am = 0.5 + 0.35 * A; for (const [o, k] of [[AR, sw], [AL, -sw]]) arm(p, o, 0.12 + am * k - 0.1 * f, 0.34 - 0.2 * k, 0.62 + 0.28 * Math.max(0, k), 0.18 + 0.32 * Math.max(0, k), 0.1, 0.05);
    this.leanAll(p, lean * 0.8); this.backArms(p, 0.006 * s2, 1);
  }
  private crossover(p: Pose, ph: number, lean: number, d: number) {
    p.fill(0); const s2 = Math.cos(TAU * 2 * (ph - 0.3)), sw = Math.cos(TAU * (ph - 0.6)), l = Math.max(Math.abs(lean), 0.16) * d;
    p[PY] = -0.17 - 0.015 * s2; p[PZ] = 0.12; p[PF] = 0.36; p[SF] = 0.3; p[HF] = 0.08; p[PX] = 0; p[PW] = 0.1 * d + 0.06 * sw * d; p[SW] = 0.18 * d - 0.1 * sw; p[HW] = 0.2 * d;
    const out = d > 0 ? FR : FL, inn = d > 0 ? FL : FR, qi = frac(ph + 0.5);
    foot(p, out, -d * OUTER.get(ph, 0), OUTER.get(ph, 2), OUTER.get(ph, 1), OUTER.get(ph, 3), d * 0.1, 0, OUTER.get(ph, 4)); foot(p, inn, -d * INNER.get(qi, 0), INNER.get(qi, 2), INNER.get(qi, 1), INNER.get(qi, 3), d * 0.1, 0, INNER.get(qi, 4));
    const oa = d > 0 ? AR : AL, ia = d > 0 ? AL : AR; arm(p, oa, 0.2 + 0.6 * sw, 0.4, 0.6, 0.3, 0.1, 0.05); arm(p, ia, -0.15 - 0.4 * sw, 0.35, 0.5, 0.15); this.leanAll(p, l);
  }
  private plough(p: Pose, t: number) {
    p.fill(0); const w = Math.sin(t * 21) * 0.004; p[PY] = -0.15 + w; p[PZ] = 0.13; p[PF] = 0.2; p[SF] = 0.2; p[HF] = 0.1; foot(p, FL, -0.27, 0, -0.03, 0, -0.42, -0.2, 1); foot(p, FR, 0.27, 0, -0.03, 0, 0.42, 0.2, 1);
    arm(p, AL, 0.45, 0.42, 0.55, 0.1, 0.2, 0.08); arm(p, AR, 0.45, 0.42, 0.55, 0.1, 0.2, 0.08);
  }
  private hockeyStop(p: Pose, d: number, v: number) {
    p.fill(0); const f = ramp(0.6, 5, v), y = d * lerp(0.7, 1.2, f), l = d * lerp(0.12, 0.42, f), sh = Math.sin(this.t * 34) * 0.004 * f, lead = d > 0 ? FR : FL, trail = d > 0 ? FL : FR;
    p[PY] = -0.2 + sh; p[PZ] = 0.03 + 0.2 * f; p[PW] = y * 0.8; p[PF] = 0.3; p[PR] = l * 0.35; p[SF] = 0.2; p[SW] = -y * 0.62; p[HF] = 0.1; p[HW] = 0.1 * d; p[SR] = -l * 0.2;
    foot(p, lead, -d * 0.05, 0, -0.17, 0, y, l * 1.1, 1); foot(p, trail, d * 0.09, 0, 0.12, 0, y * 0.94, l, 1);
    arm(p, d > 0 ? AR : AL, 0.35, 0.8, 0.5, 0.1, 0.2, 0.14); arm(p, d > 0 ? AL : AR, 0.5, 0.72, 0.6, 0.15, 0.2, 0.14);
  }
  private jump(p: Pose) {
    p.fill(0); p[PY] = 0.01; p[PF] = 0.22; p[SF] = 0.2; p[HF] = 0.12; p[PZ] = 0.05; foot(p, FL, -0.12, 0.2, 0.16, -0.45, 0.08, 0, 0); foot(p, FR, 0.12, 0.17, -0.1, -0.12, -0.08, 0, 0);
    arm(p, AL, 0.55, 0.75, 0.6, 0.05, 0.1, 0.2); arm(p, AR, 0.3, 0.85, 0.6, 0.05, 0.1, 0.2);
  }
  /** Lopen en rennen. De standvoet beweegt exact met -speed mee, dus hij glijdt niet. */
  private stride(p: Pose, ph: number, v: number, T: number, run: number, lean: number) {
    p.fill(0); const fast = ramp(3.5, 8, v), duty = lerp(0.57, lerp(0.32, 0.2, fast), run), len = v * T * duty, cz = lerp(0.045, 0.1, run), am = ramp(0.1, 1.3, v), cs = Math.cos(TAU * ph), sn = Math.sin(TAU * ph), mid = Math.cos(TAU * 2 * (ph - duty / 2));
    p[PY] = lerp(-0.022 - 0.008 * v + 0.016 * mid * am, -0.075 - 0.04 * mid, run); p[PX] = lerp(0.024, 0.01, run) * sn * am; p[PZ] = lerp(0.0, 0.0, run); p[PF] = lerp(0.03 + 0.02 * v, 0.2, run); p[SF] = lerp(0.06, 0.13, run); p[PW] = 0.1 * cs * am; p[SW] = -lerp(0.17, 0.3, run) * cs * am; p[PR] = 0.04 * sn * am; p[SR] = -0.045 * sn * am; p[HF] = 0.05 + 0.03 * mid; p[HW] = 0.02 * cs;
    for (const [o, side] of [[FL, -1], [FR, 1]]) {
      const q = frac(ph + (side < 0 ? 0.5 : 0)); let z: number, pitch: number, y = 0, g = 1;
      const hs = lerp(0.3, 0.08, run) * am, to = -lerp(0.78, 0.95, run) * am;
      if (q < duty) { const k = q / duty; z = lerp(-len / 2, len / 2, k); pitch = k < 0.16 ? hs * (1 - ramp(0, 0.16, k)) : to * Math.pow(clamp((k - 0.52) / 0.48), 1.7); g = 1 - ramp(0.94, 1, k) * 0.5; }
      else { // Zwaai: Hermite met dezelfde snelheid aan beide uiteinden als de standfase
        const k = (q - duty) / (1 - duty), sl = v * T * (1 - duty) * lerp(1, 0.4, run), k2 = k * k, k3 = k2 * k; z = (2 * k3 - 3 * k2 + 1) * (len / 2) + (k3 - 2 * k2 + k) * sl + (-2 * k3 + 3 * k2) * (-len / 2) + (k3 - k2) * sl;
        pitch = lerp(lerp(to, to * 0.75, ramp(0, 0.2, k)), hs, ramp(0.18, 0.92, k)); y = (lerp(0.125, lerp(0.2, 0.32, fast), run) * Math.sin(Math.PI * Math.pow(k, lerp(0.85, 0.7, run))) ** 1.3) * am; g = 0; }
      // Afrollen: draai om de hak (teen op) of om de bal van de voet (hak op)
      const piv = pitch > 0 ? 0.075 : -0.115, cp = Math.cos(pitch), sp = Math.sin(pitch); y += piv * sp; z += piv - piv * cp;
      foot(p, o, side * lerp(0.082, 0.05, run), y, z + cz, pitch, -side * 0.09, 0, g, pitch < 0 ? -pitch * (q < duty ? 1 : 1 - ramp(duty, duty + 0.15, q)) * 0.8 : 0);
      const k = side > 0 ? -Math.cos(TAU * (ph + 0.02)) : Math.cos(TAU * (ph + 0.02)), ar = side > 0 ? AR : AL; arm(p, ar, lerp(0.02 + 0.4 * k * am, 0.02 + 0.72 * k, run), lerp(0.16, 0.24, run), lerp(0.28 + 0.2 * Math.max(0, k) * am, 1.5 + 0.12 * k, run), lerp(0.14, 0.26, run), 0.1, lerp(0, 0.05, run));
    }
    p[PX] -= Math.sin(lean) * 0.35; p[PR] += lean * 0.5; p[HW] += this.turn * 0.18; p[SW] += this.turn * 0.07;
  }
  private holding(p: Pose, t: number) {
    const set = (o: number, h: V3, e: V3) => { for (let i = 0; i < 3; i++) { p[o + i] = h[i]; p[o + 3 + i] = e[i]; } p[o + 6] = 0.1; };
    if (this.o.hold === 'stoel') { // Handen op de rugleuning, ook als de romp meebuigt
      p[PF] = Math.min(p[PF], 0.2); p[SF] = clamp(p[SF], 0.12, 0.2); p[SW] *= 0.3; p[PW] *= 0.5; const th = p[PF] + p[SF], c = Math.cos(th), s = Math.sin(th), Y = -0.33 + 0.003 * Math.sin(t * 5), Z = -0.4, h: V3 = [0.0, Y * c - Z * s, Y * s + Z * c]; set(AL, h, [0.12, -0.24, -0.02]); set(AR, h, [0.12, -0.24, -0.02]); }
    else set(this.o.hold === 'links' ? AL : AR, [0.13, -0.47, -0.05 + 0.05 * Math.sin(t * 2)], [0.1, -0.26, 0.05]);
  }

  // ---- Botten zetten -----------------------------------------------------------
  private apply(p: Pose, dt: number, follow: number, bikeW = 0) {
    const { bones: b, j } = this, lift = LEN.blade * this.blade;
    const leanZ = this.bikeLean * bikeW;
    QL.setFromAxisAngle(AZ, leanZ);
    E.set(-p[PF], p[PW], p[PR], 'YZX'); Q0.setFromEuler(E); const hy = 0.95 + p[PY] + lift; P0.set(p[PX], hy, p[PZ]);
    // Zak zover door dat elke voet op de grond echt gehaald wordt (uit tijdens fietsen).
    let low = 0;
    if (bikeW < 0.999) {
      for (const [o, th] of [[FL, B.thighL], [FR, B.thighR]]) { this.ankle(p, o, lift, T1); T0.set(j[th][0], j[th][1] - 0.95, j[th][2]).applyQuaternion(Q0).add(P0); const h2 = (T0.x - T1.x) ** 2 + (T0.z - T1.z) ** 2, m = 0.9965 * (LEN.thigh + LEN.shin), over = T0.y - (T1.y + Math.sqrt(Math.max(0.02, m * m - h2))); low = Math.max(low, (over + Math.sqrt(over * over + 0.00012)) * 0.5 * p[o + 6]); }
      low *= 1 - bikeW;
    }
    // Geleidelijk: een voet die loskomt mag de heup niet in één beeld omhoog laten springen.
    this.low = damp(this.low, Math.min(low, 0.4), follow, dt); P0.y -= this.low;
    // Kantel de hele fietser samen met de fiets om (0, 0, 0).
    if (Math.abs(leanZ) > 1e-4) { P0.applyQuaternion(QL); Q0.premultiply(QL); }
    b[B.hips].position.copy(P0); b[B.hips].quaternion.copy(Q0);
    E.set(-p[SF] * 0.42, p[SW] * 0.4, p[SR] * 0.45, 'YZX'); b[B.spine].quaternion.setFromEuler(E); E.set(-p[SF] * 0.58, p[SW] * 0.6, p[SR] * 0.55, 'YZX'); b[B.chest].quaternion.setFromEuler(E);
    CH.copy(Q0).multiply(b[B.spine].quaternion).multiply(b[B.chest].quaternion);
    // Wereldpositie van de borst voor exacte handvat-IK tijdens het fietsen.
    if (bikeW > 0.001) {
      SP.set(j[B.spine][0] - j[B.hips][0], j[B.spine][1] - j[B.hips][1], j[B.spine][2] - j[B.hips][2]).applyQuaternion(Q0).add(P0);
      CP.set(j[B.chest][0] - j[B.spine][0], j[B.chest][1] - j[B.spine][1], j[B.chest][2] - j[B.spine][2]).applyQuaternion(Q1.copy(Q0).multiply(b[B.spine].quaternion)).add(SP);
      CHI.copy(CH).invert();
    }
    // Het hoofd kijkt waar de speler heen gaat, wat de romp ook doet.
    E.set(-p[HF], p[HW], p[HR], 'YZX'); Q1.setFromEuler(E); if (Math.abs(leanZ) > 1e-4) Q1.premultiply(QL);
    Q2.copy(CH).invert().multiply(Q1); b[B.neck].quaternion.identity().slerp(Q2, 0.48); b[B.head].quaternion.copy(b[B.neck].quaternion).invert().multiply(Q2);
    for (const [o, th, sh, ft, to] of [[FL, B.thighL, B.shinL, B.footL, B.toeL], [FR, B.thighR, B.shinR, B.footR, B.toeR]]) {
      this.ankle(p, o, lift, T1);
      if (Math.abs(leanZ) > 1e-4) { T1.applyQuaternion(QL); FQ.premultiply(QL); }
      T0.set(j[th][0], j[th][1] - 0.95, j[th][2]).applyQuaternion(Q0).add(P0);
      const yaw = p[o + 4] * 0.6 + p[PW] * 0.4 + (o === FL ? 0.06 : -0.06); T2.set(-Math.sin(yaw), 0.25, -Math.cos(yaw));
      if (Math.abs(leanZ) > 1e-4) T2.applyQuaternion(QL);
      solve(T0, T1, T2, LEN.thigh, LEN.shin, LEG_REST, Q1, Q2);
      Q3.copy(Q0).invert(); b[th].quaternion.copy(Q3).multiply(Q1); Q3.copy(Q1).invert(); b[sh].quaternion.copy(Q3).multiply(Q2); Q3.copy(Q2).invert(); b[ft].quaternion.copy(Q3).multiply(FQ); E.set(p[o + 7], 0, 0, 'XYZ'); b[to].quaternion.setFromEuler(E);
    }
    for (const [o, cl, up, fo, ha, side] of [[AL, B.clavL, B.armL, B.foreL, B.handL, -1], [AR, B.clavR, B.armR, B.foreR, B.handR, 1]]) {
      const raise = clamp((p[o + 4] + 0.24) * 0.9, 0, 0.5) + p[o + 7], fwd = clamp(-p[o + 2] * 0.35, -0.12, 0.2); E.set(0, side * fwd, side * raise, 'YZX'); Q0.setFromEuler(E); b[cl].quaternion.copy(Q0);
      const c = j[cl], q = j[B.chest], a = j[up]; T0.set(a[0] - c[0], a[1] - c[1], a[2] - c[2]).applyQuaternion(Q0); T0.x += c[0] - q[0]; T0.y += c[1] - q[1]; T0.z += c[2] - q[2];
      T1.set(T0.x + side * p[o], T0.y + p[o + 1], T0.z + p[o + 2]); T2.set(side * p[o + 3], p[o + 4], p[o + 5]);
      if (bikeW > 0.001) {
        T3.copy(side < 0 ? this.gripL : this.gripR);
        if (Math.abs(leanZ) > 1e-4) T3.applyQuaternion(QL);
        T3.sub(CP).applyQuaternion(CHI);
        T1.lerp(T3, bikeW);
        T3.set(side * 0.22, -0.22, 0.14);
        T2.lerp(T3, bikeW);
      }
      solve(T0, T1, T2, LEN.upper, LEN.fore, side > 0 ? ARM_R : ARM_L, Q1, Q2);
      Q3.copy(Q0).invert(); b[up].quaternion.copy(Q3).multiply(Q1); Q3.copy(Q1).invert(); b[fo].quaternion.copy(Q3).multiply(Q2);
      WR.set(-ARM_DIR[1] * side * 0, 0, 1); E.set(0, 0, -side * p[o + 6], 'XYZ'); b[ha].quaternion.setFromEuler(E);
    }
    this.feet.leftDown = p[FL + 6] > 0.5 && p[FL + 1] < 0.03 + 0.12 * Math.max(0, -p[FL + 3]); this.feet.rightDown = p[FR + 6] > 0.5 && p[FR + 1] < 0.03 + 0.12 * Math.max(0, -p[FR + 3]);
    this.feet.left.set(p[FL], Math.max(0, p[FL + 1]), p[FL + 2]); this.feet.right.set(p[FR], Math.max(0, p[FR + 1]), p[FR + 2]);
  }
  /** Enkelpositie uit het punt op de grond; de voetdraaiing komt in FQ. */
  private ankle(p: Pose, o: number, lift: number, out: THREE.Vector3) { E.set(p[o + 3], p[o + 4], p[o + 5], 'YZX'); FQ.setFromEuler(E); return out.set(0, LEN.ankle + lift, 0).applyQuaternion(FQ).add(T3.set(p[o], p[o + 1], p[o + 2])); }
}
const BACK: Pose = new Float32Array(N), E = new THREE.Euler(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), CH = new THREE.Quaternion(), CHI = new THREE.Quaternion(), FQ = new THREE.Quaternion(), QL = new THREE.Quaternion(), AZ = new THREE.Vector3(0, 0, 1);
const P0 = new THREE.Vector3(), SP = new THREE.Vector3(), CP = new THREE.Vector3(), T0 = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), WR = new THREE.Vector3(), D = new THREE.Vector3(), NR = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), X = new THREE.Vector3(), M = new THREE.Matrix4();
/** Rustbasis van een ledemaat: richting en draaiingsvlak. */
const rest = (d: V3, hint: V3) => { const a = new THREE.Vector3(...d).normalize(), n = new THREE.Vector3().crossVectors(a, new THREE.Vector3(...hint)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, n, new THREE.Vector3().crossVectors(a, n))).invert(); };
const LEG_REST = rest([0, -1, 0], [0, 0, -1]), ARM_R = rest(ARM_DIR, [0, 0, 1]), ARM_L = rest([-ARM_DIR[0], ARM_DIR[1], 0], [0, 0, 1]);
/** Twee botten van o naar t; het gewricht wijst naar `hint`. */
function solve(o: THREE.Vector3, t: THREE.Vector3, hint: THREE.Vector3, a: number, b: number, r: THREE.Quaternion, q1: THREE.Quaternion, q2: THREE.Quaternion) {
  D.subVectors(t, o); const l = clamp(D.length(), Math.abs(a - b) + 0.02, (a + b) * 0.9985); D.normalize(); NR.crossVectors(D, hint).normalize(); X.crossVectors(NR, D);
  const ca = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), sa = Math.sqrt(1 - ca * ca); U.copy(D).multiplyScalar(ca).addScaledVector(X, sa);
  F.copy(D).multiplyScalar(l).addScaledVector(U, -a).normalize(); q1.setFromRotationMatrix(M.makeBasis(U, NR, X.crossVectors(U, NR))).multiply(r); q2.setFromRotationMatrix(M.makeBasis(F, NR, X.crossVectors(F, NR))).multiply(r);
}
