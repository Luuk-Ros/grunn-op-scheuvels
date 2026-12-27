import * as THREE from 'three';
import { Builder, clamp, ellipsoid, info, lerp, limb, noise3, ramp, ridge, roundBox, smax, smin, stack, table, type Info, type Sdf, type V3 } from './character-mesh';

/** Bouwt een mens met winterkleding in rusthouding (armen schuin omlaag, kijkt naar -z, zool op y = 0). */
export interface BodySpec {
  top: 'jas' | 'trui' | 'parka' | 'mantel' | 'donsjas';
  /** punt = lange ijsmuts die naar achteren valt. */
  hat: 'pompon' | 'muts' | 'punt' | 'pet' | 'baret' | 'oorflap' | 'band' | 'geen';
  /** los = tot halverwege de rug, waait mee aan de botten van de sjaal (alleen de speler heeft die). */
  hair: 'kort' | 'lang' | 'los' | 'knot';
  /** los = twee eindes die waaien, voor = alleen het voorste (bij los haar, dat de botten achter gebruikt), vast = vast op de jas. */
  scarf: 'los' | 'voor' | 'vast' | 'geen';
  pack: boolean; skates: boolean; fem: boolean;
  /** Breipatroon op trui of mantel, zie character-material.ts. */
  motif?: 'peerd' | 'peerden' | 'torens' | 'sterren' | 'strepen' | 'effen';
  /** Kniebroek met gebreide kousen. */ breeches?: boolean;
  /** Omslagdoek met franje. */ shawl?: boolean;
  beard?: 'vol' | 'ring' | 'snor'; /** Plek in FACES. */ face?: number;
  /** Omvang: 0,9 slank .. 1,2 stevig. */
  build: number;
  /** 0..1, fijnheid van het net. */
  detail: number;
}
/** De twee hoofdpersonen. */
export const PLAYERS = {
  man: { top: 'trui', motif: 'peerd', hat: 'punt', hair: 'kort', scarf: 'los', beard: 'vol', breeches: true, face: 0, pack: true, skates: true, fem: false, build: 1, detail: 1 },
  vrouw: { top: 'mantel', motif: 'torens', hat: 'muts', hair: 'los', scarf: 'voor', face: 1, pack: true, skates: true, fem: true, build: 0.96, detail: 1 },
} satisfies Record<string, BodySpec>;
export type Who = keyof typeof PLAYERS;

/** Eigen koppen: ronde gezichten, flinke neuzen, geen twee hetzelfde. Neus: breedte, lengte erbij (m), hoeveel de punt zakt (m). */
interface Face { nose: [number, number, number]; jaw: number; chin: number; brow: number; eye: number; smile: number; freckles?: boolean }
const FACES: Face[] = [
  { nose: [1.4, 0.011, 0.002], jaw: 1.12, chin: 1, brow: 2, eye: 1.14, smile: 1 }, // hoofdpersoon met baard
  { nose: [0.98, 0.003, -0.006], jaw: 1, chin: 1.1, brow: 1.25, eye: 1.22, smile: 0.9, freckles: true }, // hoofdpersoon met lang haar
  { nose: [1.8, 0.014, 0.005], jaw: 1.12, chin: 1.15, brow: 2.6, eye: 1.02, smile: 0.7 }, // schipper
  { nose: [1.05, 0.012, 0.001], jaw: 1, chin: 1.2, brow: 1.4, eye: 1.16, smile: 0.5 }, // smal
  { nose: [1.45, 0.005, -0.004], jaw: 1.2, chin: 0.8, brow: 1.3, eye: 1.18, smile: 1.6 }, // rond en vrolijk
  { nose: [1.6, 0.01, 0], jaw: 1.2, chin: 1.2, brow: 2.2, eye: 1.08, smile: 0.6 }, // breed
  { nose: [1.15, 0.001, -0.005], jaw: 1.16, chin: 0.7, brow: 1.1, eye: 1.4, smile: 1.6, freckles: true }, // kind
];

export const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, clavL: 5, armL: 6, foreL: 7, handL: 8, clavR: 9, armR: 10, foreR: 11, handR: 12, thighL: 13, shinL: 14, footL: 15, toeL: 16, thighR: 17, shinR: 18, footR: 19, toeR: 20, pom: 21, scarfA: 22, scarfB: 28 } as const;
export const SCARF_A = 6, SCARF_B = 5;
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19, 4];
const mirrorBone = (b: number) => (b >= 5 && b <= 8 ? b + 4 : b >= 9 && b <= 12 ? b - 4 : b >= 13 && b <= 16 ? b + 4 : b >= 17 && b <= 20 ? b - 4 : b);
export const ARM_DIR: V3 = [0.5646, -0.8253, 0];
export const LEN = { upper: 0.285, fore: 0.255, thigh: 0.425, shin: 0.4, ankle: 0.095, blade: 0.058, scarfA: 0.088, scarfB: 0.072 };

export function joints(fem: boolean): V3[] {
  const sx = fem ? 0.158 : 0.176, j: V3[] = []; const S: V3 = [sx, 1.405, 0.012], at = (o: V3, d: V3, l: number): V3 => [o[0] + d[0] * l, o[1] + d[1] * l, o[2] + d[2] * l];
  const E = at(S, ARM_DIR, LEN.upper), W = at(E, ARM_DIR, LEN.fore), hip = 0.092;
  const set = (b: number, p: V3) => { j[b] = p; const m = mirrorBone(b); if (m !== b) j[m] = [-p[0], p[1], p[2]]; };
  set(B.hips, [0, 0.95, 0]); set(B.spine, [0, 1.07, 0.01]); set(B.chest, [0, 1.23, 0.015]); set(B.neck, [0, 1.47, 0.02]); set(B.head, [0, 1.575, 0.008]);
  set(B.clavR, [0.03, 1.42, 0.01]); set(B.armR, S); set(B.foreR, E); set(B.handR, W);
  set(B.thighR, [hip, 0.92, 0.005]); set(B.shinR, [hip, 0.92 - LEN.thigh, 0.005]); set(B.footR, [hip, LEN.ankle, 0.005]); set(B.toeR, [hip, 0.028, -0.125]); set(B.pom, [0, 1.822, 0.03]);
  for (let i = 0; i < SCARF_A; i++) j[B.scarfA + i] = [-0.062, 1.485 - i * LEN.scarfA, 0.108];
  for (let i = 0; i < SCARF_B; i++) j[B.scarfB + i] = [0.034, 1.48 - i * LEN.scarfB, -0.094];
  return j;
}
/** Botten in rust hebben allemaal draaiing nul; dat houdt de animatie eenvoudig. */
export function makeBones(j: V3[], scarf: boolean) {
  const n = scarf ? B.scarfB + SCARF_B : B.pom + 1, bones = Array.from({ length: n }, () => new THREE.Bone()), roots: THREE.Bone[] = [];
  for (let i = 0; i < n; i++) { const p = i < PARENT.length ? PARENT[i] : -1; if (p < 0) { bones[i].position.set(...j[i]); roots.push(bones[i]); } else { bones[p].add(bones[i]); bones[i].position.set(j[i][0] - j[p][0], j[i][1] - j[p][1], j[i][2] - j[p][2]); } }
  return { bones, roots, inverses: Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeTranslation(-j[i][0], -j[i][1], -j[i][2])) };
}

export const S = { skin: 0, hair: 1, coat: 2, coat2: 3, trousers: 4, boot: 5, sole: 6, sock: 7, glove: 8, hatA: 9, hatB: 10, scarfA: 11, scarfB: 12, steel: 13, pack: 14, strap: 15, eye: 16, dark: 17, lips: 18, button: 19, lace: 20, wood: 21, iris: 22 } as const;
export const K = { wool: 0, knit: 1, twill: 2, leather: 3, skin: 4, hair: 5, steel: 6, canvas: 7, nylon: 8, gloss: 9, wood: 10,
  /** Breiwerk: 20 + plek in MOTIFS. */ knitwear: 20 } as const;
export const MOTIFS = ['effen', 'peerd', 'peerden', 'torens', 'sterren', 'strepen'] as const;

/** Afstand tot de dichtstbijzijnde naad met per vak wisselend teken: overal vloeiend, alleen nul op een naad. */
const seams = (t: number, at: number[]) => { let d = 1, s = 1; for (const a of at) { d = Math.min(d, Math.abs(t - a)); if (t > a) s = -s; } return d * s; };

export interface Body { geometry: THREE.BufferGeometry; slots: Uint8Array; shades: Float32Array; joints: V3[] }

export function buildBody(spec: BodySpec): Body {
  const J = joints(spec.fem), b = new Builder(mirrorBone), q = 1 + (1 - spec.detail) * 1.5, fine = spec.detail > 0.55, seg = (n: number, min = 4) => Math.max(min, Math.round(n / q)), w = spec.build, fem = spec.fem;
  const long = spec.top === 'mantel', parka = spec.top === 'parka', down = spec.top === 'donsjas', hem = long ? 0.55 : parka ? 0.745 : down ? 0.86 : 0.825;
  const F = FACES[spec.face ?? 5], knitwear = spec.motif ? K.knitwear + MOTIFS.indexOf(spec.motif) : 0, plain = K.knitwear;
  const coatKind = knitwear || (down || parka ? K.nylon : K.wool);

  // ---- Jas -------------------------------------------------------------
  const wx = fem ? 0.93 : 1, waist = fem ? 0.9 : 1;
  const torsoRows = [
    [1.09, 0.166 * waist * w, 0.116 * w, 0.112 * w, 0.004, 2.35], [1.2, 0.177 * wx * w, 0.128 * w, 0.116 * w, 0.004, 2.4], [1.3, 0.181 * wx * w, 0.127 * w, 0.121, 0.012, 2.45], [1.37, 0.166 * wx, 0.112, 0.111, 0.018, 2.4],
    [1.425, 0.125 * wx, 0.09, 0.09, 0.02, 2.2], [1.47, 0.079, 0.074, 0.073, 0.02, 2], [1.52, 0.072, 0.07, 0.07, 0.014, 2],
  ];
  const hipR = fem ? 1.05 : 1;
  if (long) torsoRows.unshift([hem, 0.232 * hipR, 0.178, 0.186, 0, 2.2], [0.75, 0.208 * hipR * w, 0.15 * w, 0.16 * w, 0, 2.25], [0.95, 0.186 * hipR * w, 0.128 * w, 0.138 * w, 0.004, 2.3]);
  else if (parka) torsoRows.unshift([hem, 0.206 * hipR * w, 0.146 * w, 0.156 * w, 0, 2.3], [0.95, 0.19 * hipR * w, 0.13 * w, 0.14 * w, 0.004, 2.35]);
  else if (down) torsoRows.unshift([hem, 0.172 * hipR * w, 0.12 * w, 0.13 * w, 0.004, 2.3], [0.92, 0.19 * hipR * w, 0.132 * w, 0.14 * w, 0.004, 2.3]);
  else torsoRows.unshift([hem, 0.198 * hipR * w, 0.146 * w, 0.147 * w, 0.004, 2.3], [0.95, 0.182 * hipR * w, 0.124 * w, 0.134 * w, 0.004, 2.35]);
  const torso = stack(torsoRows);
  const puff = down ? 0.007 : 0, aw = down ? 1.12 : fem ? 0.92 : 1;
  const arm = limb(J[B.armR], J[B.handR], [0, 0, -1], [[0, 0.06 * aw, 0.046 * aw, 0], [0.16, 0.061 * aw, 0.05 * aw, 0], [0.42, 0.055 * aw, 0.05 * aw, -0.003], [0.55, 0.054 * aw, 0.049 * aw, -0.006], [0.8, 0.047 * aw, 0.044 * aw, -0.001], [0.93, 0.041 * aw, 0.039 * aw, 0], [1, down ? 0.036 : 0.042, down ? 0.034 : 0.04, 0]]);
  const yoke = limb([0.03, 1.447, 0.02], [J[B.armR][0] - 0.004, 1.4, 0.012], [0, 0, -1], [[0, 0.07, 0.05, 0], [0.5, 0.068, 0.047, 0], [1, 0.058, 0.042, 0]]);
  let dT = 0, dA = 0; const AL = arm.L;
  const elbow = LEN.upper;
  const coatBase: Sdf = (x, y, z) => { x = Math.abs(x); dT = smin(torso(x, y, z), yoke.sdf(x, y, z), 0.05); dA = arm.sdf(x, y, z); let d = smin(dT, dA, 0.042); return d; };
  const coat: Sdf = (x, y, z) => {
    const d = coatBase(x, y, z); if (d > 0.03 || d < -0.03) return d;
    const s = arm.s, u = arm.u, onArm = ramp(-0.02, 0.02, dT - dA); let f = 0;
    if (down) { // Doorgestikte banen
      const t = onArm > 0.5 ? s / 0.062 : (y - hem) / 0.068; f += puff * (Math.pow(Math.abs(Math.sin(t * Math.PI)), 0.55) - 0.55) + 0.003 * noise3(x * 30, y * 40, z * 30);
    } else {
      if (onArm > 0) { // Kreukels in de elleboogholte en boven de manchet
        const fr = 0.5 + 0.5 * clamp(u / 0.045, -1, 1), el = Math.exp(-(((s - elbow) / 0.062) ** 2)), sl = Math.exp(-(((s - AL + 0.055) / 0.05) ** 2)), wob = noise3(x * 14, y * 14, z * 22) * 1.6;
        f += onArm * (0.0085 * el * (0.35 + 0.65 * fr) * (ridge((s - elbow) * 62 + wob + u * 14) - 0.7) + 0.005 * sl * (ridge(s * 74 + wob * 1.4 - u * 26) - 0.7) + 0.0045 * noise3(s * 9 + u * 22, arm.v * 16, 3 + Math.sign(x)));
      }
      const t = 1 - onArm; if (t > 0) { // Schuine trekplooien in de taille, plooi onder de oksel, vallende zoom
        const wst = Math.exp(-(((y - 1.06) / 0.1) ** 2)), arp = Math.exp(-(((y - 1.27) / 0.08) ** 2)) * ramp(0.1, 0.17, Math.abs(x));
        f += t * (0.0055 * wst * (ridge(y * 44 + Math.abs(x) * 17 + noise3(x * 9, y * 7, z * 9) * 2.2) - 0.7) + 0.006 * arp * (ridge(y * 34 - Math.abs(x) * 48 + noise3(x * 10, y * 10, z * 10)) - 0.7) + 0.0055 * noise3(x * 9, y * 5, z * 9));
        if (y < 0.98) f += t * ramp(0.98, hem, y) * (long ? 0.013 : 0.004) * Math.sin(Math.atan2(z, x) * 9 + noise3(x * 5, y * 3, z * 5) * 2);
      }
    }
    return d - f * (onArm > 0.5 ? 1 : ramp(hem - 0.004, hem + 0.035, y)); // zoomrand blijft strak
  };
  const torsoW = (x: number, y: number, z: number, o: Info, k = 1) => {
    const a = ramp(0.97, 1.12, y), c = ramp(1.14, 1.3, y), n = ramp(1.45, 1.53, y), ax = Math.abs(x), cl = ramp(0.05, 0.16, ax) * ramp(1.26, 1.38, y) * 0.65 * (1 - n), h = (1 - a) * k, leg = (1 - ramp(long ? 0.66 : 0.76, 0.96, y)) * lerp(long ? 0.45 : 0.6, long ? 0.74 : 0.94, ramp(0.06, -0.05, z)) * h, sd = ramp(-0.09, 0.09, x);
    o.w.push(B.hips, h - leg, B.thighR, leg * sd, B.thighL, leg * (1 - sd), B.spine, a * (1 - c) * k, B.chest, c * (1 - n) * (1 - cl) * k, x > 0 ? B.clavR : B.clavL, c * (1 - n) * cl * k, B.neck, n * k);
  };
  const armW = (s: number, side: number, o: Info, k = 1) => { const e = ramp(elbow - 0.05, elbow + 0.05, s), h = ramp(AL - 0.02, AL + 0.03, s); o.w.push(side > 0 ? B.armR : B.armL, (1 - e) * k, side > 0 ? B.foreR : B.foreL, e * (1 - h) * k, side > 0 ? B.handR : B.handL, h * k); };
  const coatPaint = (x: number, y: number, z: number, _a: number, ny: number, _z: number, o: Info) => {
    coatBase(x, y, z); const s = arm.s, a = ramp(-0.035, 0.03, dT - dA) * ramp(-0.03, 0.085, s), seam = dT - dA - 0.004;
    torsoW(x, y, z, o, 1 - a); armW(s, x, o, a); o.kind = coatKind; o.slot = S.coat;
    if (seam > 0.012) { o.u = down ? 1 : seams(s, [AL - 0.055, AL - 0.012]); o.v = down ? 1 : arm.v > 0 ? 0.05 : arm.u; if (spec.top === 'parka' && s > AL - 0.05) o.slot = S.coat2; }
    else {
      const back = z > 0.02; o.u = down ? (seam > -0.03 ? seam : 1) : Math.abs(seam) < 0.03 && y > 1.2 ? seam : back && !long ? seams(y - Math.abs(x) * 0.12, [hem + 0.024, 1.03, 1.075, 1.315]) : seams(y, [hem + 0.024]);
      o.v = back ? (y < 1.315 || long ? x : 0.05) : seams(x, [-0.03, 0.03]);
    }
    if (ny < -0.6 && y < hem + 0.04 && Math.abs(x) < 0.25) o.shade = 0.3;
  };
  const cj = 0.0162 * q; const reach = J[B.handR][0] + 0.06;
  b.sdf(coat, [[-reach, hem - 0.03, -0.26], [reach, 1.54, 0.27]], cj, coatPaint);
  if (parka) { // Afhangende capuchon met bontrand
    const hood: Sdf = (x, y, z) => smax(smin(ellipsoid([0, 1.44, 0.125], [0.125, 0.1, 0.062])(x, y, z), ellipsoid([0, 1.35, 0.15], [0.07, 0.06, 0.04])(x, y, z), 0.05) - 0.006 * noise3(x * 16, y * 12, z * 16), 0.004 - coatBase(x, y, z), 0.01);
    b.sdf(hood, [[-0.16, 1.26, 0], [0.16, 1.56, 0.24]], cj, (x, y, z, _n, _m, _k, o) => { torsoW(x, Math.min(y, 1.44), z, o); o.kind = coatKind; o.slot = S.coat; o.u = x; o.v = 1; });
    b.tube(seg(10), seg(40), (v, p) => { const a = (v * 1.5 - 0.25) * Math.PI; p[0] = Math.cos(a) * 0.118; p[1] = 1.495 + Math.sin(a) * 0.012 - (1 - Math.abs(v * 2 - 1)) * 0.0; p[2] = 0.055 + Math.sin(a) * 0.118; }, () => [0, 1, 0], (v) => 0.02 + 0.005 * noise3(v * 60, 1, 1), (v) => 0.02 + 0.006 * noise3(v * 70, 4, 1), (u, v, o) => { o.w.push(B.chest, 0.7, B.neck, 0.3); o.kind = K.hair; o.slot = S.coat2; o.u = v * 90; o.v = u * 6; });
  }
  // Knopen
  const march = (c: V3, d: V3, off: number, f: Sdf = coatBase): V3 => { let t = 0; const l = Math.hypot(...d); for (let i = 0; i < 40; i++) { const e = f(c[0] + (d[0] / l) * t, c[1] + (d[1] / l) * t, c[2] + (d[2] / l) * t) - off; if (Math.abs(e) < 5e-4) break; t += e < 0 ? -e * 0.8 : -e * 0.6; } return [c[0] + (d[0] / l) * t, c[1] + (d[1] / l) * t, c[2] + (d[2] / l) * t]; };
  if (!down && !knitwear) for (const [y, x, dir] of [...[1.33, 1.21, 1.09, 0.97].map((y) => [y, 0.012, -1]), ...(long || parka ? [] : [[1.052, 0.07, 1], [1.052, -0.07, 1]])]) {
    const c = march([x, y, 0], [0, 0, dir], 0.001, coat);
    b.grid(seg(12, 6), [0, 0.5, 0.8, 1], (u, v, p) => { const a = -u * Math.PI * 2 * dir, r = (1 - v) * 0.0115; p[0] = c[0] + Math.cos(a) * r; p[1] = c[1] + Math.sin(a) * r; p[2] = c[2] + dir * 0.0055 * Math.sqrt(clamp(v * 3)); }, (_u, _v, o) => { torsoW(c[0], c[1], c[2], o); o.slot = S.button; o.kind = K.gloss; });
  }

  // ---- Broek -----------------------------------------------------------
  const HX = J[B.thighR][0], tw = (fem ? 0.95 : 1) * lerp(1, w, 0.6), knee = LEN.thigh;
  const leg = limb([HX, 0.92, 0.005], [HX, 0.2, 0.005], [0, 0, -1], spec.breeches ? [[0, 0.096 * tw, 0.09 * tw, 0], [0.2, 0.086 * tw, 0.088 * tw, 0.002], [0.42, 0.079 * tw, 0.088 * tw, 0.006], [0.58, 0.079 * tw, 0.092 * tw, 0.002], [0.67, 0.072 * tw, 0.08 * tw, 0], [0.71, 0.058, 0.058, 0], [0.74, 0.052, 0.051, -0.004], [0.84, 0.057, 0.055, -0.008], [1, 0.045, 0.045, 0]] : [[0, 0.094 * tw, 0.088 * tw, 0], [0.12, 0.093 * tw, 0.087 * tw, 0.002], [0.35, 0.077 * tw, 0.073 * tw, 0.006], [0.56, 0.062 * tw, 0.06 * tw, 0.006], [0.62, 0.06 * tw, 0.057 * tw, 0.002], [0.74, 0.063 * tw, 0.058 * tw, -0.01], [0.9, 0.054, 0.051, -0.005], [1, 0.047, 0.046, 0]]);
  const pelvis = ellipsoid([0, 0.92, 0.012], [0.16 * w * hipR, 0.105, 0.115 * w]), seat = ellipsoid([0.066, 0.885, 0.05], [0.083 * w, 0.09, 0.078 * w]);
  const legs: Sdf = (x, y, z) => { const ax = Math.abs(x), l = leg.sdf(ax, y, z); return smax(smin(smin(l, seat(ax, y, z), 0.03), pelvis(ax, y, z), 0.04), y - (long ? hem + 0.06 : 0.93), 0.02) + (spec.breeches && y < 0.84 ? Math.max(0, 0.03 * ramp(0.84, 0.74, y) - ax) * 1.6 : 0) + 0.014 * ramp(hem - 0.01, hem + 0.05, y); };
  const trousers: Sdf = (x, y, z) => {
    const d = legs(x, y, z); if (d > 0.025 || d < -0.025) return d; const s = leg.s, u = leg.u, sg = Math.sign(x) * 5, wob = noise3(x * 11 + sg, y * 9, z * 11);
    const kn = Math.exp(-(((s - knee) / 0.075) ** 2)), low = ramp(0.52, 0.68, s) * (spec.breeches ? 0.12 : 1), cr = Math.exp(-(((s - 0.1) / 0.09) ** 2)), back = clamp(0.5 - u / 0.1);
    return d - (0.0075 * kn * (0.3 + 0.7 * back) * (ridge((s - knee) * 58 + wob * 2 + leg.v * 12) - 0.7) + 0.0085 * low * (ridge(s * 52 + wob * 2.6 + leg.v * 16 * Math.sign(u)) - 0.7) + 0.006 * cr * (ridge(s * 40 - Math.abs(leg.v) * 46 + wob * 2) - 0.7) + 0.006 * noise3(s * 6, Math.atan2(u, leg.v) * 1.6 + sg, 2));
  };
  const legW = (y: number, side: number, x: number, o: Info, z = 0) => {
    const h = ramp(0.8 + z * 0.35, 0.99 + z * 0.35, y), k = ramp(0.92 - knee + 0.06, 0.92 - knee - 0.06, y), f = ramp(0.17, 0.09, y), R = ramp(-0.035, 0.035, x), r = side > 0 ? R : 1 - R;
    for (const [m, t, sh, ft] of [[r, side > 0 ? B.thighR : B.thighL, side > 0 ? B.shinR : B.shinL, side > 0 ? B.footR : B.footL], [1 - r, side > 0 ? B.thighL : B.thighR, 0, 0]]) { if (y < 0.75 && m < 0.5) continue; o.w.push(t, m * (1 - h) * (1 - k)); if (sh) o.w.push(sh, m * k * (1 - f), ft, m * k * f); }
    o.w.push(B.hips, h);
  };
  b.sdf(trousers, [[-0.24, 0.17, -0.18], [0.24, 0.96, 0.2]], 0.0178 * q, (x, y, z, _x, _y, _z, o) => { legs(x, y, z); legW(y, x, x, o, z); o.slot = S.trousers; o.kind = K.twill; o.u = leg.u; o.v = 1; if (spec.breeches && leg.s > 0.515) { o.slot = S.sock; o.kind = plain; } });

  // ---- Laarzen, sokken, ijzers -------------------------------------------
  const X = J[B.footR][0];
  const footW = (y: number, z: number, o: Info) => { const t = ramp(-0.095, -0.155, z), f = ramp(0.2, 0.12, y) ; o.w.push(B.shinR, 1 - f, B.footR, f * (1 - t), B.toeR, f * t); };
  const last = limb([X, 0.05, 0.062], [X + 0.012, 0.038, -0.172], [0, 1, 0], [[0, 0.04, 0.033, 0.002], [0.3, 0.042, 0.033, 0.006], [0.55, 0.036, 0.042, 0.008], [0.72, 0.03, 0.047, 0.003], [0.9, 0.026, 0.041, 0], [1, 0.023, 0.033, 0]]);
  const shaft = limb([X, 0.07, 0.03], [X, 0.235, 0.014], [0, 0, -1], [[0, 0.05, 0.036, 0.004], [0.4, 0.048, 0.036, 0], [0.75, 0.054, 0.044, 0], [1, 0.057, 0.05, 0]]);
  const instep = limb([X, 0.125, -0.012], [X + 0.004, 0.06, -0.1], [0, 1, 0], [[0, 0.03, 0.028, 0], [1, 0.022, 0.034, 0]]);
  const boot: Sdf = (x, y, z) => smax(smin(smin(last.sdf(x, y, z), shaft.sdf(x, y, z), 0.04), instep.sdf(x, y, z), 0.03) - 0.0022 * noise3(x * 30, y * 34, z * 30) - 0.003 * Math.exp(-(((y - 0.105) / 0.03) ** 2)) * ridge(y * 150 + z * 30), 0.017 - y, 0.004);
  const soleOut = (z: number) => { const t = clamp((0.106 - z) / 0.318); return 0.035 + 0.0135 * ramp(0.35, 0.7, t); };
  b.both(() => {
    b.sdf(boot, [[X - 0.08, 0.005, -0.24], [X + 0.085, 0.26, 0.13]], 0.0115 * q, (x, y, z, _x, _y, _z, o) => { footW(y, z, o); o.slot = S.boot; o.kind = K.leather; o.u = seams(z + (y - 0.06) * 0.5, [-0.115, 0.045]); o.v = y < 0.1 ? 1 : x - X; });
    // Zool met rand, hak iets hoger
    b.grid(seg(28, 12), [0, 0.001, 0.12, 0.88, 0.999, 1], (u, v, p) => {
      const a = u * Math.PI * 2, c = Math.cos(a), t = 0.5 - 0.5 * c, z = 0.103 - t * 0.311, r = v < 0.001 || v > 0.9995 ? 0.02 : v < 0.1 || v > 0.9 ? 0.96 : 1, hw = soleOut(z) * Math.pow(Math.max(0, Math.sin(Math.acos(clamp(c, -1, 1)))), 0.62);
      p[0] = X + 0.012 * t + Math.sign(Math.sin(a)) * hw * r; p[2] = lerp(-0.05, z, r); p[1] = v * 0.02 + (z < -0.17 ? (-0.17 - z) * 0.12 : 0); }, (_u, _v, o, p) => { footW(0, p[2], o); o.slot = S.sole; o.kind = K.leather; o.u = o.v = 1; });
    if (fine) for (let i = 0; i < 5; i++) { // Veters
      const y = 0.1 + i * 0.026, z = lerp(-0.085, -0.05, ramp(0, 3, i)); const A = march([X - 0.026, y, 0], [0, i < 2 ? 0.5 : 0, z], 0.002, boot), C = march([X + 0.026, y + 0.008, 0], [0, i < 2 ? 0.5 : 0, z], 0.002, boot), M = march([X, y + 0.004, 0], [0, i < 2 ? 0.5 : 0, z], 0.004, boot);
      b.tube(5, 6, (v, p) => { for (let k = 0; k < 3; k++) p[k] = v < 0.5 ? lerp(A[k], M[k], v * 2) : lerp(M[k], C[k], v * 2 - 1); }, () => [0, 1, 0], () => 0.0032, () => 0.0025, (_u, _v, o, p) => { footW(p[1], p[2], o); o.slot = S.lace; o.kind = K.canvas; o.u = o.v = 1; });
    }
    // Omgeslagen wollen sok
    const N = seg(64, 18), prof = table([[0, 0.043, 0.262], [0.16, 0.058, 0.268], [0.3, 0.0655, 0.26], [0.75, 0.0655, 0.218], [0.92, 0.06, 0.208], [1, 0.05, 0.211]]);
    b.grid(N, Array.from({ length: seg(12, 6) + 1 }, (_, i) => i / seg(12, 6)), (u, v, p) => { const a = u * Math.PI * 2, r = prof.get(v) + (fine ? 0.0022 * Math.cos(a * 16) * ramp(0.1, 0.3, v) : 0) + 0.002 * noise3(Math.cos(a) * 3, v * 3, Math.sin(a) * 3); p[0] = X + Math.cos(a) * r * 0.93; p[2] = 0.012 + Math.sin(a) * r * 1.02; p[1] = prof.get(v, 1) + 0.004 * Math.sin(a * 2 + 1); }, (u, v, o) => { o.w.push(B.shinR, 1); o.slot = S.sock; o.kind = K.knit; o.u = u * 48; o.v = v * 14; });
    if (spec.skates) { // Houten doorlopers: ijzer met krul onder een plankje, leren banden over de laars. Alles schuift bij het afstappen de zool in (character-material.ts).
      const bx = X + 0.004, W = (slot: number, kind: number) => (_u: number, _v: number, o: Info) => { o.w.push(B.footR, 1); o.slot = slot; o.kind = kind; o.u = o.v = 1; }, steel = W(S.steel, K.steel), wood = W(S.wood, K.wood), strap = W(S.strap, K.wood);
      b.tube(6, 16, (v, p) => { p[0] = bx; p[2] = 0.12 - v * 0.36; p[1] = -0.0445 + 0.01 * ramp(0.86, 1, v) ** 2; }, () => [1, 0, 0], () => 0.0021, (v) => 0.0145 - 0.007 * ramp(0.9, 1, v) - 0.004 * ramp(0.08, 0, v), steel);
      const curl: V3[] = [[bx, -0.04, -0.215], [bx, -0.032, -0.275], [bx, -0.008, -0.318], [bx, 0.026, -0.333], [bx, 0.056, -0.322], [bx, 0.068, -0.298], [bx, 0.058, -0.278], [bx, 0.044, -0.284]];
      b.tube(seg(7, 4), seg(26, 9), (v, p) => { const f = clamp(v) * (curl.length - 1), i = Math.min(curl.length - 2, f | 0), t = f - i, A = curl[Math.max(0, i - 1)], C = curl[i], D2 = curl[i + 1], E = curl[Math.min(curl.length - 1, i + 2)]; for (let k = 0; k < 3; k++) p[k] = 0.5 * (2 * C[k] + (D2[k] - A[k]) * t + (2 * A[k] - 5 * C[k] + 4 * D2[k] - E[k]) * t * t + (3 * C[k] - A[k] - 3 * D2[k] + E[k]) * t * t * t); }, () => [1, 0, 0], (v) => lerp(0.0045, 0.006, v), (v) => lerp(0.008, 0.0055, v), steel);
      b.tube(seg(10, 6), seg(12, 6), (v, p) => { p[0] = bx; p[2] = 0.108 - v * 0.375; p[1] = -0.016; }, () => [1, 0, 0], (v) => lerp(0.03, 0.02, ramp(0.6, 1, v)), () => 0.0155, wood);
      for (const [z, h, wd] of [[-0.125, 0.082, 0.052], [-0.035, 0.132, 0.05]]) b.tube(4, seg(14, 6), (v, p) => { const a = v * Math.PI; p[0] = X + 0.004 + Math.cos(a) * wd; p[1] = -0.012 + Math.sin(a) ** 0.62 * h; p[2] = z; }, () => [0, 0, 1], () => 0.0115, () => 0.0032, strap);
    }
  });

  // ---- Handschoenen ------------------------------------------------------
  const H = J[B.handR], D = ARM_DIR, med: V3 = [D[1], -D[0], 0]; // naar het lichaam toe
  const hp = (a: number, f: number, m: number): V3 => [H[0] + D[0] * a + med[0] * m, H[1] + D[1] * a + med[1] * m, H[2] - f];
  const parts: Sdf[] = [limb(hp(-0.03, 0, 0), hp(0.09, 0, 0.002), [0, 0, -1], [[0, 0.029, 0.024, 0], [0.3, 0.03, 0.023, 0], [0.65, 0.042, 0.021, 0.002], [1, 0.042, 0.017, 0]]).sdf];
  const finger = (a: number, f: number, l: number, r: number, c1: number, c2: number, sp: number) => { const l1 = l * 0.5, l2 = l * 0.55, p0 = hp(a, f, 0.001), p1 = hp(a + Math.cos(c1) * l1, f + sp * l1, 0.001 + Math.sin(c1) * l1), p2 = hp(a + Math.cos(c1) * l1 + Math.cos(c2) * l2, f + sp * (l1 + l2 * 0.6), 0.001 + Math.sin(c1) * l1 + Math.sin(c2) * l2), t = [[0, r * 1.05, r * 1.05, 0], [1, r, r, 0]], t2 = [[0, r, r, 0], [1, r * 0.86, r * 0.86, 0]], A = limb(p0, p1, [0, 0, -1], t).sdf, C = limb(p1, p2, [0, 0, -1], t2).sdf; return ((x, y, z) => smin(A(x, y, z), C(x, y, z), 0.006)) as Sdf; };
  const fingers = [finger(0.088, 0.031, 0.07, 0.0108, 0.3, 0.75, 0.09), finger(0.092, 0.0105, 0.08, 0.0112, 0.38, 0.9, 0.02), finger(0.09, -0.0105, 0.075, 0.0108, 0.46, 1.0, -0.04), finger(0.084, -0.0305, 0.058, 0.0098, 0.52, 1.1, -0.1)], thumb = finger(0.028, 0.03, 0.068, 0.0128, 0.3, 0.4, 0.62);
  const glove: Sdf = (x, y, z) => { let d = parts[0](x, y, z), g = 1; for (const f of fingers) g = smin(g, f(x, y, z), 0.0035); d = smin(d, g, 0.012); return smin(d, thumb(x, y, z), 0.02) - 0.001 * noise3(x * 60, y * 60, z * 60); };
  b.both(() => {
    b.sdf(glove, [hp(0.2, 0, 0.0).map((v, i) => Math.min(v, hp(-0.04, 0, 0)[i]) - 0.085) as V3, hp(0.2, 0, 0).map((v, i) => Math.max(v, hp(-0.04, 0, 0)[i]) + 0.085) as V3], 0.0088 * q, (x, y, z, _x, _y, _z, o) => { const s = (x - H[0]) * D[0] + (y - H[1]) * D[1], h = ramp(-0.03, 0.015, s); o.w.push(B.foreR, 1 - h, B.handR, h); o.slot = S.glove; o.kind = K.leather; o.u = s > 0.02 && s < 0.075 ? clamp(Math.abs(z - H[2]) - 0.014, -0.02, 0.02) : 0.05; o.v = 1; });
    b.grid(seg(40, 14), [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1], (u, v, p) => { const a = -u * Math.PI * 2, r = 0.034 + 0.0045 * Math.sin(v * Math.PI) + (fine ? 0.0014 * Math.cos(a * 13) : 0), c = hp(-0.045 + v * 0.06, 0, 0); p[0] = c[0] + med[0] * Math.sin(a) * r * 0.9; p[1] = c[1] + med[1] * Math.sin(a) * r * 0.9; p[2] = c[2] + Math.cos(a) * r; }, (u, v, o) => { o.w.push(B.foreR, 1 - v * 0.5, B.handR, v * 0.5); o.slot = S.coat2; o.kind = K.knit; o.u = u * 39; o.v = v * 8; });
  });

  // ---- Hoofd ---------------------------------------------------------------
  const skull = ellipsoid([0, 1.686, 0.012], [0.08, 0.09, 0.0955]), jaw = ellipsoid([0, 1.626, -0.028], [0.0625 * F.jaw, 0.062, 0.066]), chin = ellipsoid([0, 1.575 - 0.004 * (F.chin - 1), -0.072 - 0.007 * (F.chin - 1)], [0.021 * F.chin, 0.016 * F.chin, 0.018]), cheek = ellipsoid([0.037, 1.638, -0.053], [0.027, 0.028, 0.024]), brow = ellipsoid([0.026, 1.674 + 0.004 * (F.eye - 1), -0.079], [0.032, 0.009, 0.01 + 0.0016 * F.brow]), socket = ellipsoid([0.0315, 1.654, -0.1], [0.019 * F.eye, 0.013 * F.eye, 0.017]), ear = ellipsoid([0.082, 1.646, 0.012], [0.009, 0.029, 0.018]), earIn = ellipsoid([0.093, 1.649, 0.006], [0.006, 0.018, 0.01]);
  const neck = limb([0, 1.43, 0.028], [0, 1.6, 0.012], [0, 0, -1], [[0, 0.06, 0.062, 0], [0.5, 0.054, 0.056, 0], [1, 0.054, 0.056, 0]]), [nw, nl, nd] = F.nose, nose = limb([0, 1.668, -0.087], [0, 1.623 - nd, -0.108 - nl], [0, 0, -1], [[0, 0.0085, 0.007, 0], [0.5, 0.0085 * nw, 0.0085, 0.0035], [0.8, 0.0098 * nw, 0.0098, 0.001], [1, 0.0108 * nw, 0.0112, 0]]), wing = ellipsoid([0.0098 * nw, 1.619 - nd * 0.6, -0.1 - nl * 0.45], [0.0078 * nw, 0.0072, 0.0095]), lipU = ellipsoid([0, 1.5965, -0.0925], [0.022, 0.005, 0.0065]), lipL = ellipsoid([0, 1.5875, -0.0905], [0.018, 0.0055, 0.0065]);
  const fs = fem ? 0.995 : 1.015;
  const face: Sdf = (x, y, z) => { const a = Math.abs(x) / fs; let d = smin(skull(a, y, z), jaw(a, y, z), 0.045); d = smin(d, chin(a, y, z), 0.032); d = smin(d, cheek(a, y, z), 0.028); d = smin(d, brow(a, y, z), 0.014); d = smax(d, -socket(a, y, z), 0.012); d = smin(d, neck.sdf(x, y, z), 0.03); d = smin(d, smin(nose.sdf(x, y, z), wing(a, y, z), 0.008), 0.017); d = smin(d, smin(lipU(a, y, z), lipL(a, y, z), 0.0012), 0.006); return smin(d, smax(ear(a, y, z), -earIn(a, y, z), 0.006), 0.008); };
  const headW = (y: number, o: Info) => { const n = ramp(1.5, 1.58, y), c = ramp(1.52, 1.43, y); o.w.push(B.head, n, B.neck, (1 - n) * (1 - c), B.chest, (1 - n) * c); };
  b.sdf(face, [[-0.1, 1.45, -0.152], [0.1, 1.79, 0.125]], 0.0076 * Math.min(q, 1.2), (x, y, z, _x, _y, _z, o) => {
    headW(y, o); o.kind = K.skin; o.slot = S.skin; const a = Math.abs(x); o.u = clamp(0.6 * Math.exp(-(((a - 0.042) / 0.024) ** 2 + ((y - 1.625) / 0.02) ** 2)) * (z < -0.03 ? 1 : 0) + 0.5 * Math.exp(-(((y - 1.629 + F.nose[2]) / 0.01) ** 2 + (a / (0.014 * F.nose[0])) ** 2)) * (z < -0.102 ? 1 : 0) + (a > 0.079 ? 0.6 : 0)); o.v = F.freckles && z < -0.05 ? ramp(0.03, 0.018, Math.abs(y - 1.634)) : 0;
  }, 0.0028);
  for (const [y0, h, sl, sh, arc] of [[1.5957, 0.0037, S.lips, 0.85, 0.0014], [1.5882, 0.0045, S.lips, 0.95, -0.0018], [1.5922, 0.001, S.dark, 1, 0]]) // Lippen en mondlijn
    b.tube(6, 10, (v, p) => { const x = lerp(-1, 1, v) * (fem ? 0.8 : 1), m = march([x * 0.012, y0 + arc * (1 - x * x) + 0.0052 * F.smile * x * x, 0], [x * (0.011 + 0.0015 * F.smile), 0, -0.09], sl === S.dark ? 0.002 : 0.0007, face); p[0] = m[0]; p[1] = m[1]; p[2] = m[2]; }, () => [0, 1, 0], (v) => h * Math.sqrt(1 - (2 * v - 1) ** 2 * 0.98), () => 0.002, (_u, _v, o) => { o.w.push(B.head, 1); o.kind = K.skin; o.slot = sl; o.shade = sh; });
  for (const s of [-1, 1]) {
    const E = F.eye, c: V3 = [0.0315 * s * fs, 1.6545, -0.0785 + 0.0118 * (E - 1)];
    b.grid(seg(14, 8), [0, 0.1, 0.19, 0.191, 0.45, 0.451, 0.65, 1], (u, v, p) => { const a = u * Math.PI * 2 * 1, t = v * 1.5; p[0] = c[0] + Math.sin(t) * Math.cos(a) * 0.0122 * E; p[1] = c[1] + Math.sin(t) * Math.sin(a) * 0.0122 * E; p[2] = c[2] - Math.cos(t) * 0.0122 * E; }, (_u, v, o) => { o.w.push(B.head, 1); o.kind = K.gloss; o.slot = v < 0.1905 ? S.dark : v < 0.4505 ? S.iris : S.eye; o.shade = v < 0.1905 ? 0.5 : 1; });
    b.grid(6, [0, 0.5, 1], (u, v, p) => { const a = u * Math.PI * 2, q = v * 0.0021 * E; p[0] = c[0] + 0.0038 * E + Math.cos(a) * q; p[1] = c[1] + 0.0042 * E + Math.sin(a) * q; p[2] = c[2] - 0.0111 * E - 0.0006 * (1 - v); }, (_u, _v, o) => { o.w.push(B.head, 1); o.kind = K.gloss; o.slot = S.lace; }); // glinster
    // Ooglid en wimperrand
    b.grid(seg(12, 6), [0, 0.12, 0.13, 0.4, 0.7, 1], (u, v, p) => { const a = lerp(-1.35, 1.35, u), e = lerp(0.42 - 0.1 * a * a, 1.5, v), r = 0.0138 * E; p[0] = c[0] + Math.sin(a) * r * Math.cos(e * 0.9) * 1.08; p[1] = c[1] + Math.sin(e) * r; p[2] = c[2] - Math.cos(a) * Math.cos(e) * r; }, (_u, v, o) => { o.w.push(B.head, 1); o.kind = K.skin; o.slot = v < 0.125 ? S.dark : S.skin; o.shade = v < 0.125 ? 0.6 : 0.82; });
    b.grid(seg(12, 6), [0, 0.3, 0.6, 1], (u, v, p) => { const a = lerp(-1.35, 1.35, u), e = lerp(-0.4 + 0.12 * a * a, -1.5, v), r = 0.0134 * E; p[0] = c[0] + Math.sin(a) * r * Math.cos(e * 0.9) * 1.06; p[1] = c[1] + Math.sin(e) * r; p[2] = c[2] - Math.cos(a) * Math.cos(e) * r; }, (_u, _v, o) => { o.w.push(B.head, 1); o.kind = K.skin; o.slot = S.skin; o.shade = 0.85; });
    b.tube(5, 8, (v, p) => { const x = s * lerp(0.013, 0.05, v) * fs, y = 1.6775 + 0.011 * (E - 1) + 0.007 * Math.sin(v * 2.3) - 0.005 * v, m = march([x * 0.6, y, 0], [x * 0.4 , 0, -0.09], 0.0008, face); p[0] = m[0]; p[1] = m[1]; p[2] = m[2]; }, () => [0, 1, 0], (v) => lerp(0.0032, 0.0018, v) * F.brow * (fem ? 0.72 : 0.95), () => 0.0018 + 0.0008 * F.brow, (_u, v, o) => { o.w.push(B.head, 1); o.kind = K.hair; o.slot = S.hair; o.shade = 0.9; });
  }

  // ---- Rugzak --------------------------------------------------------------------
  const pz = 0.175; let bag: Sdf = () => 1;
  if (spec.pack) {
    const main = roundBox([0, 1.283, pz], [0.122, 0.168, 0.06], 0.045), pocket = roundBox([0, 1.212, pz + 0.062], [0.088, 0.068, 0.026], 0.022);
    bag = (x, y, z) => { const t = (y - 1.115) / 0.34, m = main(x * (1 + 0.1 * t), y, z + 0.018 * t * t) - 0.004 * Math.sin(x * 14 + 1) * Math.cos(y * 17) - 0.0035 * noise3(x * 17, y * 15, z * 17); return m; };
    const packW = (y: number, o: Info) => { const l = ramp(1.24, 1.1, y) * 0.35; o.w.push(B.chest, 1 - l, B.spine, l); };
    b.sdf(bag, [[-0.155, 1.09, 0.08], [0.155, 1.48, 0.27]], 0.0155 * q, (x, y, z, _x, _y, _z, o) => { packW(y, o); o.slot = S.pack; o.kind = K.canvas; o.u = Math.abs(x) > 0.08 ? z - pz : 0.05; o.v = z > pz ? y - 1.15 : 1; });
    const pk: Sdf = (x, y, z) => smax(pocket(x, y, z), 0.001 - bag(x, y, z), 0.004) - 0.002 * noise3(x * 25, y * 25, 1);
    b.sdf(pk, [[-0.11, 1.12, 0.19], [0.11, 1.3, 0.29]], 0.0098 * q, (x, y, _z, _x, _y, _w, o) => { packW(y, o); o.slot = S.pack; o.kind = K.canvas; o.u = Math.abs(x) - 0.076; o.v = y - 1.262; o.shade = 0.93; });
    // Klep over de bovenkant, met golvende rand
    const lid: Sdf = (x, y, z) => { const e = 1.34 + 0.012 * Math.cos(x * 26) - (z > pz ? 0 : -0.2); return smax(bag(x, y, z) - 0.0095, e - y, 0.006); };
    b.sdf(lid, [[-0.165, 1.31, 0.07], [0.165, 1.49, 0.28]], 0.0125 * q, (x, y, z, _x, _y, _w, o) => { packW(y, o); o.slot = S.pack; o.kind = K.canvas; o.shade = 1.0; o.u = z > pz ? y - 1.352 - 0.012 * Math.cos(x * 26) : 1; o.v = 1; });
    for (const s of [-1, 1]) {
      const all: Sdf = (x, y, z) => Math.min(lid(x, y, z), pk(x, y, z), bag(x, y, z));
      b.tube(6, seg(16, 8), (v, p) => { const y = lerp(1.43, 1.255, v); let z = 0.3; for (let i = 0; i < 40; i++) { const e = all(0.052 * s, y, z) - 0.003; if (e < 4e-4) break; z -= e * 0.9; } p[0] = 0.052 * s; p[1] = y; p[2] = z; }, () => [1, 0, 0], () => 0.0105, () => 0.0028, (_u, _v, o, p) => { packW(p[1], o); o.slot = S.strap; o.kind = K.leather; o.u = o.v = 1; });
      const by = 1.3; let bz = 0.3; for (let i = 0; i < 40; i++) bz -= Math.max(0, all(0.052 * s, by, bz) - 0.006) * 0.9;
      b.tube(5, seg(20, 10), (v, p) => { const a = v * Math.PI * 2; p[0] = 0.052 * s + Math.cos(a) * 0.0155; p[1] = by + Math.sin(a) * 0.012; p[2] = bz; }, () => [0, 0, 1], () => 0.0026, () => 0.0022, (_u, _v, o) => { packW(by, o); o.slot = S.steel; o.kind = K.steel; o.u = 0.4; o.v = 1; });
      // Schouderband over de jas, dan onder de arm door terug naar de tas
      const over = (v: number): V3 => { const k = clamp(v / 0.62), a = lerp(0.62, Math.PI + 0.35, k), t = clamp((v - 0.62) / 0.38); if (t <= 0) return march([s * lerp(0.07, 0.108, k), 1.31, 0.01], [0, Math.sin(a), Math.cos(a)], 0.006, (x, y, z) => smin(torso(x, y, z), yoke.sdf(Math.abs(x), y, z), 0.05)); const h = lerp(Math.PI, 0.55, t), m = march([s * 0.05, lerp(1.27, 1.14, t), 0.01], [s * Math.sin(h), 0, Math.cos(h)], 0.005, (x, y, z) => torso(x, y, z)); return m; };
      const pts = Array.from({ length: 41 }, (_, i) => over(i / 40)); for (let r = 0; r < 24; r++) for (let i = 1; i < 40; i++) for (let c = 0; c < 3; c++) pts[i][c] = pts[i][c] * 0.5 + (pts[i - 1][c] + pts[i + 1][c]) * 0.25;
      for (const p of pts) for (let k = 0; k < 12; k++) { const e = 0.005 - smin(torso(p[0], p[1], p[2]), yoke.sdf(Math.abs(p[0]), p[1], p[2]), 0.05); if (e < 3e-4) break; const h = Math.hypot(p[0], p[2] - 0.01); if (p[1] > 1.36) p[1] += e; else { p[0] += (p[0] / h) * e; p[2] += ((p[2] - 0.01) / h) * e; } } // niet in de jas
      const path = (v: number): V3 => { const f = clamp(v) * 40, i = Math.min(39, f | 0), t = f - i; return [0, 1, 2].map((c) => lerp(pts[i][c], pts[i + 1][c], t)) as V3; };
      b.tube(6, seg(44, 16), (v, p) => { const m = path(v); p[0] = m[0]; p[1] = m[1]; p[2] = m[2]; }, (v) => { const t = ramp(0.48, 0.74, v); return [1 - 0.75 * t, t * -s, 0]; }, (v) => lerp(0.02, 0.012, ramp(0.45, 0.8, v)), (v) => lerp(0.0065, 0.0035, ramp(0.45, 0.8, v)), (_u, _v, o, p) => { torsoW(p[0], p[1], p[2], o); o.slot = S.strap; o.kind = K.leather; o.u = o.v = 1; });
    }
  }

  // ---- Haar ------------------------------------------------------------------
  const hatOn = spec.hat !== 'geen' && spec.hat !== 'band', knitHat = hatOn && spec.hat !== 'pet' && spec.hat !== 'baret', lang = spec.hair === 'lang', loose = spec.hair === 'los', cap = ellipsoid([0, 1.692, 0.016], knitHat ? [0.0845, 0.096, 0.1] : [0.0885, 0.098, 0.104]);
  const lock = ellipsoid([0, 1.565, 0.062], [0.083, 0.125, 0.045]), bun = ellipsoid([0, 1.735, 0.125], [0.036, 0.034, 0.034]);
  const mane = (x: number, y: number, z: number) => { const t = clamp((1.66 - y) / 0.52), w1 = lerp(0.086, 0.138, Math.sin(Math.min(1, t * 1.5) * 1.57)) * lerp(1, 0.62, ramp(0.72, 1, t)), zc = lerp(0.06, 0.148, ramp(0, 0.5, t)) - 0.02 * ramp(0.7, 1, t) - x * x * 3.2, k = Math.hypot(x / w1, (z - zc) / 0.05); return Math.max((k - 1) * 0.05, y - (knitHat ? 1.63 : 1.67), (spec.pack ? 1.265 + x * x * 5 : 1.13) + 0.02 * Math.cos(x * 40) - y); };
  const side = limb([0.074, knitHat ? 1.635 : 1.655, 0.014], [0.112, 1.27, -0.1], [0, 0, -1], [[0, 0.014, 0.05, 0], [0.12, 0.024, 0.056, 0], [0.45, 0.034, 0.055, 0], [0.8, 0.034, 0.034, 0], [1, 0.006, 0.006, 0]]);
  const strand = (x: number, y: number, z: number) => { const a = Math.atan2(x, z); return noise3(a * 9, y * 7, 1) * 0.0045 + noise3(a * 22, y * 10, 5) * 0.0025; };
  const hair: Sdf = (x, y, z) => {
    let d = cap(x, y, z); const line = 1.612 + ramp(0.05, -0.02, z) * 0.03 + ramp(-0.02, -0.07, z) * 0.055 + noise3(Math.atan2(x, z) * 7, 2, 2) * 0.008; // haarlijn: nek laag, slaap hoger, voorhoofd hoog
    d = smax(d, line - y, 0.012); if (lang) d = smin(d, smax(lock(x, y, z), 0.004 - torso(x, y, z), 0.01), 0.04); if (spec.hair === 'knot') d = smin(d, bun(x, y, z), 0.012);
    if (loose) { const wv = 0.012 * Math.sin(y * 34 + x * 9) * ramp(1.6, 1.4, y), a = Math.abs(x); let l = smin(mane(x + wv, y, z), side.sdf(a, y, z + wv * 0.7), 0.05) - 0.005 * noise3(x * 17, y * 4, z * 17); l = smax(l, 0.006 - Math.min(coatBase(x, y, z), bag(x, y, z) - 0.01), 0.016); d = smin(d, l, 0.04); }
    if (hatOn) d = Math.max(d, y - 1.72); return d - strand(x, y, z) * (loose ? 0.45 : 1);
  };
  b.sdf(hair, [[loose ? -0.19 : -0.12, loose ? 1.09 : lang ? 1.42 : 1.58, loose ? -0.2 : -0.12], [loose ? 0.19 : 0.12, 1.82, loose ? 0.24 : 0.18]], 0.0105 * q, (x, y, z, _x, _y, _z, o) => { const n = lang ? ramp(1.58, 1.46, y) * 0.6 : 0; if (loose) { const c = ramp(1.62, 1.44, y), sway = z > 0.02 ? c * 0.55 * ramp(1.5, 1.3, y) : 0, t = clamp((J[B.scarfA][1] - y) / LEN.scarfA - 0.5, 0, SCARF_A - 1), i = Math.min(SCARF_A - 2, t | 0); o.w.push(B.head, 1 - c, B.chest, c - sway, B.scarfA + i, sway * (1 - t + i), B.scarfA + i + 1, sway * (t - i)); } else o.w.push(B.head, 1 - n, B.chest, n); o.kind = K.hair; o.slot = S.hair; o.u = Math.atan2(x, z + 0.001) * 14; o.v = y * 20; }, 0.003);

  // ---- Baard en snor -----------------------------------------------------------
  if (spec.beard) {
    const full = spec.beard === 'vol', tuft = ellipsoid([0, 1.553, -0.073], full ? [0.046, 0.05, 0.036] : [0.03, 0.03, 0.026]), stache = limb([0, 1.6085, -0.1 - F.nose[1] * 0.25], [full ? 0.034 : 0.043, full ? 1.592 : 1.587, full ? -0.082 : -0.077], [0, 1, 0], [[0, 0.009, 0.0065, 0], [0.5, 0.0095, 0.0075, 0], [1, 0.003, 0.003, 0]]), mouth = ellipsoid([0, 1.592, -0.11], [0.02, 0.0065, 0.03]);
    const beard: Sdf = (x, y, z) => {
      const a = Math.abs(x), n = noise3(x * 60, y * 22, z * 60) * 0.0035 + noise3(x * 130, y * 30, z * 130) * 0.0016; let d = 1;
      if (spec.beard !== 'snor') { const top = full ? lerp(1.6, 1.64, ramp(0.035, 0.07, a)) : 1.587; d = smax(smin(face(x, y, z) - 0.0085, tuft(x, y, z), 0.02), y - top, 0.012); d = smax(d, 1.505 + ramp(-0.03, 0.02, z) * 0.06 - y, 0.012); d = smax(d, z + (full ? 0.012 : 0.045), 0.01); }
      return smax(smax(smin(d, stache.sdf(a, y, z) - (full ? 0.001 : 0.004), 0.006), -mouth(x, y, z), 0.003) - n, y - 1.612 - ramp(0.014, 0.05, a) * 0.1, 0.002); };
    b.sdf(beard, [[-0.1, 1.48, -0.16], [0.1, 1.68, 0.03]], spec.beard === 'snor' ? 0.0062 : 0.0085 * Math.min(q, 1.4), (x, y, z, _x, _y, _z, o) => { headW(Math.max(y, 1.56), o); o.kind = K.hair; o.slot = S.hair; o.u = Math.atan2(x, -z - 0.02) * 16; o.v = y * 26; o.shade = 0.92; }, 0.002);
  }

  // ---- Muts --------------------------------------------------------------------
  const hc: V3 = [0, 1.687, 0.013], tilt = 0.2, hx = 0.0865, hz = 0.1035;
  const hatPoint = (a: number, r: number, h: number, p: V3) => { const x = Math.cos(a) * (hx + r), z = Math.sin(a) * (hz + r); p[0] = x; p[1] = hc[1] + h - z * tilt; p[2] = hc[2] + z + h * tilt * 0.9; };
  if (spec.hat === 'band') {
    b.grid(seg(72, 20), [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1], (u, v, p) => hatPoint(-u * Math.PI * 2, 0.004 + 0.006 * Math.sin(v * Math.PI) - (spec.hair === 'los' ? 0.03 * ramp(0.1, 0.45, -Math.sin(u * Math.PI * 2)) : 0), v * 0.05 - 0.004, p), (u, v, o) => { o.w.push(B.head, 1); o.slot = S.hatA; o.kind = K.knit; o.u = u * 60; o.v = v * 9; });
  } else if (spec.hat === 'pet') { // Schipperspet met glimmende klep
    const crown = table([[0, 1, -0.012], [0.1, 1.03, 0.008], [0.2, 1.09, 0.026], [0.32, 1.14, 0.04], [0.44, 1.12, 0.054], [0.56, 1.02, 0.069], [0.68, 0.82, 0.082], [0.8, 0.5, 0.09], [1, 0.004, 0.093]]);
    b.grid(seg(34, 14), Array.from({ length: seg(18, 9) + 1 }, (_, i) => i / seg(18, 9)), (u, v, p) => { const a = u * Math.PI * 2, k = crown.get(v); p[0] = Math.sin(a) * 0.09 * k; p[1] = 1.712 + crown.get(v, 1) + 0.014 * Math.cos(a) * -k * (v > 0.12 ? 1 : 0.3); p[2] = 0.012 + Math.cos(a) * 0.108 * k - 0.02 * v; }, (_u, v, o) => { o.w.push(B.head, 1); o.slot = v < 0.13 ? S.hatB : S.hatA; o.kind = K.wool; o.u = o.v = 1; if (v < 0.02) o.shade = 0.5; });
    b.grid(seg(18, 8), [0, 0.01, 0.5, 0.96, 1], (u, v, p) => { const top = u < 0.5, a = (top ? u * 2 : 2 - u * 2) * 2.1 - 1.05; p[0] = Math.sin(a) * (0.088 + v * 0.012); p[1] = 1.718 + (top ? 0.0026 : -0.0026) * (1 - v) - v * 0.022 + 0.006 * Math.cos(a); p[2] = 0.012 - Math.cos(a) * (0.102 + v * 0.056); }, (_u, _v, o) => { o.w.push(B.head, 1); o.slot = S.dark; o.kind = K.leather; o.u = o.v = 1; });
  } else if (spec.hat === 'baret') { // Schuin op één oor
    const prof = table([[0, 0.092, -0.014], [0.12, 0.1, 0], [0.26, 0.118, 0.02], [0.4, 0.126, 0.04], [0.55, 0.116, 0.066], [0.7, 0.084, 0.088], [0.84, 0.04, 0.098], [0.92, 0.008, 0.1], [0.96, 0.006, 0.118], [1, 0.001, 0.119]]), cz = Math.cos(0.26), sz = Math.sin(0.26), cx = Math.cos(0.17), sx = Math.sin(0.17);
    b.grid(seg(34, 14), Array.from({ length: seg(22, 10) + 1 }, (_, i) => i / seg(22, 10)), (u, v, p) => { const a = u * Math.PI * 2, k = prof.get(v) + 0.003 * noise3(Math.cos(a) * 2, v * 4, Math.sin(a) * 2), x0 = Math.sin(a) * k * 0.96, z0 = Math.cos(a) * k * 1.04, h = prof.get(v, 1), y1 = h * cx - z0 * sx, z1 = h * sx + z0 * cx; p[0] = 0.012 + x0 * cz + y1 * sz; p[1] = 1.713 - x0 * sz + y1 * cz; p[2] = 0.016 + z1; }, (_u, v, o) => { o.w.push(B.head, 1); o.slot = S.hatA; o.kind = K.wool; o.u = o.v = 1; if (v < 0.03) o.shade = 0.5; });
  } else if (hatOn) {
    const flap = spec.hat === 'oorflap', prof = table([[0, -0.006, 0.004, 1], [0.04, 0.004, 0.002, 1], [0.12, 0.0075, 0.01, 1], [0.27, 0.008, 0.04, 1], [0.33, 0.006, 0.046, 1], [0.37, 0.001, 0.044, 1], [0.5, 0.001, 0.063, 0.97], [0.64, 0, 0.083, 0.87], [0.78, 0, 0.099, 0.66], [0.9, 0, 0.108, 0.36], [1, 0, 0.111, 0.01]]);
    const e = 0.0006, base = Array.from({ length: seg(30, 12) + 1 }, (_, i) => i / seg(30, 12)), cut = [0.36, 0.5, 0.585, ...(flap ? [] : [0.15, 0.22])], vs = [...base.filter((v) => cut.every((c) => Math.abs(c - v) > 0.006)), ...cut.flatMap((c) => [c - e, c + e])].sort((p, r) => p - r), RIB = 34;
    b.grid(seg(fine ? 136 : 84, 24), vs, (u, v, p) => {
      const a = -u * Math.PI * 2, s = prof.get(v, 2), rib = fine ? Math.cos(a * RIB) * (v < 0.36 ? 0.0021 * ramp(0.02, 0.08, v) : 0.0013 * s * s) : 0, f = flap && v < 0.36 ? 0.004 + 0.003 * noise3(u * 60, v * 20, 3) : 0; const r = prof.get(v) + rib + f + 0.0025 * noise3(Math.cos(a) * 2.2, v * 5, Math.sin(a) * 2.2), h = prof.get(v, 1);
      hatPoint(a, r - (1 - s) * 0.0, h, p); p[0] *= s; p[2] = (p[2] - hc[2] - h * tilt * 0.9) * s + hc[2] + h * tilt * 0.9; p[1] = hc[1] + h + (p[1] - hc[1] - h) * s;
    }, (u, v, o) => { o.w.push(B.head, 1); o.kind = flap && v < 0.36 ? K.hair : K.knit; const white = flap ? v < 0.36 : spec.hat === 'muts' ? v < 0.36 : v > 0.15 && v < 0.22 ? false : v < 0.36 || (v > 0.5 && v < 0.585); o.slot = white ? S.hatB : S.hatA; o.u = u * RIB * 2; o.v = v * 34; if (v > 0.33 && v < 0.4) o.shade = 0.6; if (v < 0.03) o.shade = 0.5; });
    if (flap) b.both(() => b.sdf(roundBox([0.088, 1.632, 0.012], [0.014, 0.058, 0.04], 0.013), [[0.06, 1.55, -0.05], [0.12, 1.71, 0.08]], 0.0095 * Math.min(q, 1.5), (_x, y, z, _a, _b, _c, o) => { o.w.push(B.head, 1); o.slot = S.hatB; o.kind = K.hair; o.u = z * 90; o.v = y * 30; }));
    if (spec.hat === 'punt') { // Lange punt die naar achteren valt, met kwast; veert mee aan het bot van de pompon
      const way = new THREE.CatmullRomCurve3([[0, 1.752, 0.044], [0.004, 1.779, 0.066], [0.018, 1.782, 0.1], [0.04, 1.752, 0.13], [0.058, 1.708, 0.142], [0.068, 1.66, 0.146]].map((k) => new THREE.Vector3(...k))), P = new THREE.Vector3(), NB = 6, m = seg(5, 2), e3 = 0.0008;
      const vs2 = [0, ...Array.from({ length: NB }, (_, i) => [...Array.from({ length: m - 1 }, (_, k) => (i + (k + 1) / m) / NB), ...(i < NB - 1 ? [(i + 1) / NB - e3, (i + 1) / NB + e3] : [])]).flat(), 1], W = (o: Info, v: number) => { const k = ramp(0.12, 0.5, v); o.w.push(B.head, 1 - k, B.pom, k); };
      b.tube(seg(20, 9), 60, (v, p) => { way.getPoint(clamp(v), P); p[0] = P.x; p[1] = P.y; p[2] = P.z; }, () => [1, 0, 0], (v) => 0.044 * (1 - clamp(v)) ** 0.8 + 0.013, (v) => 0.044 * (1 - clamp(v)) ** 0.8 + 0.013, (u, v, o) => { W(o, v); o.kind = K.knit; o.slot = Math.floor(v * NB) % 2 ? S.hatB : S.hatA; o.u = u * 40; o.v = v * 60; }, vs2);
      const c = way.getPoint(1), nt = seg(42, 9); for (let i = 0; i < nt; i++) { const a = i * 2.4, d = 0.009 + 0.014 * ((i * 7) % 10) / 10, l = 0.045 + 0.012 * ((i * 3) % 5); b.grid(4, [0, 0.5, 1], (u, v, p) => { const h = u * Math.PI * 2, t = 0.0035 * (42 / nt) ** 0.5; p[0] = c.x + Math.cos(a) * d * v + Math.cos(h) * t; p[1] = c.y + 0.012 - v * l; p[2] = c.z + Math.sin(a) * d * v + Math.sin(h) * t; }, (_u, _v, o) => { W(o, 1); o.kind = K.hair; o.slot = i % 3 ? S.hatB : S.hatA; o.u = i; }); }
    }
    if (spec.hat === 'pompon') { // Draadjes rond een kern
      const c: V3 = [0, J[B.pom][1] + 0.034, J[B.pom][2] + 0.012], R = 0.039, W = (o: Info, white: boolean) => { o.w.push(B.pom, 1); o.kind = K.hair; o.slot = white ? S.hatB : S.hatA; };
      const col = (x: number, y: number, z: number) => noise3(x * 2.6 + 4, y * 2.6, z * 2.6) > -0.05;
      b.grid(seg(16, 8), Array.from({ length: 9 }, (_, i) => i / 8), (u, v, p) => { const a = -u * Math.PI * 2, t = v * Math.PI; const r = R * 0.86; p[0] = c[0] + Math.sin(t) * Math.cos(a) * r; p[1] = c[1] - Math.cos(t) * r; p[2] = c[2] + Math.sin(t) * Math.sin(a) * r; }, (_u, _v, o, p) => { W(o, col((p[0] - c[0]) / R, (p[1] - c[1]) / R, (p[2] - c[2]) / R)); o.shade = 0.62; });
      const n = Math.round(480 * Math.max(0.1, spec.detail) ** 1.3), o = info();
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, j = (s: number) => noise3(i * 1.7, s, 9.1), d: V3 = [r * Math.cos(a) + j(1) * 0.22, y + j(2) * 0.22, r * Math.sin(a) + j(3) * 0.22], l = Math.hypot(...d), e2 = R * (1.08 + 0.14 * j(4)), w0 = 0.0041 / Math.sqrt(Math.max(0.1, spec.detail));
        const t: V3 = [-Math.sin(a), 0, Math.cos(a)], s: V3 = [d[1] * t[2], d[2] * t[0] - d[0] * t[2], -d[1] * t[0]]; o.w = []; W(o, col(d[0], d[1], d[2])); const ids: number[] = [];
        for (let k = 0; k < 3; k++) { const an = (k / 3) * Math.PI * 2, cx = Math.cos(an) * w0, sx = Math.sin(an) * w0; o.shade = 0.6; o.u = k; ids.push(b.vert(...([0, 1, 2].map((q2) => c[q2] + (d[q2] / l) * R * 0.72 + t[q2] * cx + s[q2] * sx) as V3), d[0] / l, d[1] / l, d[2] / l, o)); }
        for (let k = 0; k < 3; k++) { const an = (k / 3) * Math.PI * 2, cx = Math.cos(an) * w0 * 0.75, sx = Math.sin(an) * w0 * 0.75; o.shade = 1; ids.push(b.vert(...([0, 1, 2].map((q2) => c[q2] + (d[q2] / l) * e2 + t[q2] * cx + s[q2] * sx) as V3), d[0] / l, d[1] / l, d[2] / l, o)); }
        for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; b.idx.push(ids[k], ids[k + 3], ids[m], ids[m], ids[k + 3], ids[m + 3]); } b.idx.push(ids[3], ids[5], ids[4]);
      }
    }
  }

  // ---- Omslagdoek ----------------------------------------------------------------
  if (spec.shawl) {
    const at = (u: number, v: number, p: V3) => { const a = u * Math.PI * 2, bk = Math.max(0, Math.cos(a)), t = clamp(v), pl = 0.006 * Math.sin(a * 11 + t * 3) * t; p[0] = Math.sin(a) * (0.088 + 0.15 * Math.sin(Math.min(1, t * 1.55) * 1.57) + 0.02 * t + pl); p[1] = 1.5 - 0.075 * t - (0.2 + 0.2 * bk ** 3) * t * t; p[2] = 0.012 + Math.cos(a) * (0.09 + 0.06 * Math.sin(Math.min(1, t * 1.3) * 1.57) + 0.015 * t + pl); };
    const W = (o: Info, [x, y]: V3) => { const k = ramp(0.13, 0.24, Math.abs(x)) * 0.4 * ramp(1.46, 1.3, y); o.w.push(B.chest, 1 - k, x > 0 ? B.armR : B.armL, k); }, n = seg(16, 7);
    b.grid(seg(60, 22), [...Array.from({ length: n }, (_, i) => (i / n) * 0.87), 0.869, 0.871, 0.94, 1], at, (_u, v, o, p) => { W(o, p); o.slot = v < 0.87 ? S.scarfA : S.scarfB; o.kind = plain; });
    const nf = seg(96, 22); for (let i = 0; i < nf; i++) { const c: V3 = [0, 0, 0]; at(i / nf, 1, c); b.grid(3, [0, 1], (u, v, p) => { const h = u * Math.PI * 2, t = 0.0032 * (96 / nf) ** 0.5; p[0] = c[0] * (1 + 0.02 * v) + Math.cos(h) * t; p[1] = c[1] - v * 0.05; p[2] = c[2] * (1 + 0.02 * v) + Math.sin(h) * t; }, (_u, _v, o) => { W(o, c); o.kind = K.hair; o.slot = i % 2 ? S.scarfA : S.scarfB; o.u = i; }); }
  }

  let ends = -1;
  // ---- Sjaal ------------------------------------------------------------------------
  if (spec.scarf !== 'geen') {
    const e = 0.0005, bands = (n: number, m: number) => { const o: number[] = [0]; for (let i = 0; i < n; i++) { for (let k = 1; k < m; k++) o.push((i + k / m) / n); if (i < n - 1) o.push((i + 1) / n - e, (i + 1) / n + e); } o.push(1); return o; };
    const loops: [number, number, number, number, number][] = [[1.474, 0.108, 0.101, 0.038, 0.4], [1.523, 0.09, 0.089, 0.036, 2.1]];
    for (const [y0, rx, rz, hh, ph] of loops) b.grid(seg(14, 7), bands(6, seg(9, 3)), (u, v, p) => {
      const a = v * Math.PI * 2 + ph, an = -u * Math.PI * 2, n1 = noise3(Math.cos(a) * 2.4 + ph, Math.sin(a) * 2.4, 1), n2 = noise3(Math.cos(a) * 5, Math.sin(a) * 5, ph), th = 0.0205 + 0.004 * n2, c = Math.cos(an), s = Math.sin(an), fold = 0.0045 * Math.cos(an * 3 + n1 * 3 + a * 2), r = Math.sign(c) * Math.pow(Math.abs(c), 0.8) * (th + fold), h = Math.sign(s) * Math.pow(Math.abs(s), 0.8) * (hh + 0.006 * n1);
      const sl = -0.22; p[0] = Math.sin(a) * (rx + r - h * 0.14); p[2] = 0.012 + Math.cos(a) * (rz + r - h * 0.14); p[1] = y0 + h + 0.007 * n1 + Math.cos(a) * -sl * 0.1; }, (u, v, o) => { o.w.push(B.neck, 0.45, B.chest, 0.55); o.kind = K.knit; o.slot = Math.floor(v * 6) % 2 ? S.scarfA : S.scarfB; o.u = u * 20; o.v = v * 62; });
    const end = (first: number, n: number, len: number, x: number, z: (y: number) => number, W0: number) => {
      const top = J[first][1], total = n * len, NB = Math.round(total / 0.088), bone = (y: number, o: Info) => { if (spec.scarf === 'vast') { torsoW(x, y, -0.1, o); return; } const t = clamp((top - y) / len - 0.5, 0, n - 1), i = Math.min(n - 2, t | 0), f = t - i; o.w.push(first + i, 1 - f, first + i + 1, f); };
      const vs = bands(NB, seg(5, 2)), wd = (v: number) => lerp(W0 * 0.62, W0, ramp(0, 0.45, v));
      b.grid(seg(20, 8), vs, (u, v, p) => { const a = -u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), X0 = Math.sign(c) * Math.pow(Math.abs(c), 0.55), y = top - v * total, edge = Math.sqrt(clamp(Math.min(v, 1 - v) * 60 + 0.02)); p[0] = x + X0 * wd(v); p[1] = y; p[2] = z(y) + 0.0068 * Math.sign(s) * Math.sqrt(Math.abs(s)) * edge + 0.0075 * Math.sin(X0 * 4.2 + v * 2) * (1 - v * 0.4); }, (u, v, o, p) => { bone(p[1], o); o.kind = K.knit; o.slot = Math.floor(v * NB) % 2 ? S.scarfB : S.scarfA; o.u = Math.cos(u * Math.PI * 2) * 9; o.v = v * total * 130; });
      const nf = seg(13, 5); for (let i = 0; i < nf; i++) { const fx = x + lerp(-1, 1, (i + 0.5) / nf) * W0 * 0.94, y1 = top - total + 0.004, fl = 0.052 + 0.012 * noise3(i * 3.3, x * 9, 1); b.grid(4, [0, 0.5, 1], (u, v, p) => { const a = -u * Math.PI * 2, r = 0.0042 * (1 - 0.55 * v); p[0] = fx + Math.cos(a) * r + 0.004 * v * noise3(i * 5.1, 1, 1); p[1] = y1 - v * fl; p[2] = z(y1) + Math.sin(a) * r; }, (_u, _v, o, p) => { bone(p[1], o); o.kind = K.hair; o.slot = i % 2 ? S.scarfA : S.scarfB; o.u = i; }); }
    };
    ends = b.count;
    if (spec.scarf === 'los' || spec.scarf === 'voor') { if (spec.scarf === 'los') end(B.scarfA, SCARF_A, LEN.scarfA, J[B.scarfA][0], () => J[B.scarfA][2], 0.066); end(B.scarfB, SCARF_B, LEN.scarfB, J[B.scarfB][0], () => J[B.scarfB][2], 0.062); }
    else { const surf = (px: number) => (y: number) => march([px, clamp(y, 1.05, 1.42), 0], [0, 0, -1], 0.013)[2] - 0.004; const f = surf(0.05), t = table(Array.from({ length: 12 }, (_, i) => [1.0 + i * 0.042, f(1.0 + i * 0.042)])); end(B.scarfB, SCARF_B, LEN.scarfB, 0.05, (y) => t.get(y), 0.055); }
  }

  // Zachte schaduw waar kleding elkaar raakt.
  const scarfRing: Sdf = spec.scarf === 'geen' ? () => 1 : (x, y, z) => { const r = Math.hypot(x, z - 0.012) - 0.1; return Math.hypot(Math.max(Math.abs(y - 1.48) - 0.025, 0), r) - 0.025; };
  const hatVol: Sdf = knitHat ? (x, y, z) => Math.max(ellipsoid([0, 1.7, 0.02], [0.1, 0.13, 0.118])(x, y, z), 1.688 - (z - 0.013) * tilt - y) : () => 1;
  const world: Sdf = (x, y, z) => { let d = 1; if (y > hem - 0.1) d = Math.min(coatBase(x, y, z), bag(x, y, z)); if (y < 1) d = Math.min(d, legs(x, y, z)); if (y > 1.36) d = Math.min(d, scarfRing(x, y, z), hatVol(x, y, z), y < 1.8 ? face(x, y, z) : 1); return d; };
  b.occlude(world, 0, ends < 0 ? b.count : ends, 1, (i) => (b.kind[i] === K.skin ? 0.25 : 1)); // losse einden bewegen, die krijgen geen vaste schaduw
  return { ...b.build(), joints: J };
}
