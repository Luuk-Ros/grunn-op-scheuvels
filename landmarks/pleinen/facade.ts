// Parametrische gevel: een schil met echte dagkanten, kozijnen, lijsten, pui en top, die voor de 3DBAG-muur hangt.
import * as THREE from 'three';
import { Builder, rng, V, type Pt, type RGB } from './kit';
import type { SignStyle } from './textures';

export type Arch = 'none' | 'segment' | 'round';
export interface WindowStyle {
  w: number; h: number; sill: number;       // breedte, hoogte, onderkant boven de vloer van de verdieping
  arch?: Arch; panes?: [number, number]; frame?: RGB; mid?: boolean;
  lintel?: 'none' | 'stone' | 'rollaag' | 'hood' | 'pediment' | 'keystone' | 'fan' | 'boog';
  surround?: RGB; balcony?: boolean; balusters?: RGB; shutters?: RGB;
  crest?: RGB;                              // gesneden kuif boven het raam
  tint?: RGB;                               // kleur van de boogvulling bij 'fan' en 'boog'
  awning?: [RGB, RGB?];                     // markies per raam
  erker?: number;                           // uitsprong; het raam wordt dan een dichte erker met glas-in-lood
}
/** Voordeur in een gevel zonder winkelpui; staat in het vak `bay` van de onderste laag. */
export interface Door { bay: number; w: number; h: number; color: RGB; surround?: RGB; lanterns?: boolean; fan?: boolean; steps?: boolean }
/** Losse letters op de gevel; u loopt van 0 (links) tot 1 (rechts), v in meters. */
export interface Letters { text: string; u: number; v: number; h: number; style: SignStyle; max?: number }
export interface Floor { h: number; bays: number | (WindowStyle | null)[]; win: WindowStyle; band?: RGB; pilasters?: RGB; margin?: number; stripes?: RGB; door?: Door }
export interface Shop {
  h: number; frame: RGB; panel?: RGB; bays: number; door?: number[]; lit?: 'pub' | 'shop';
  sign?: { text: string; style: SignStyle; h?: number }[]; awning?: { color: RGB; stripe?: RGB; depth: number; from?: number; to?: number };
  classic?: boolean; garland?: boolean; fasciaColor?: RGB; steps?: number;
}
export type Gable =
  | { type: 'cornice'; brackets?: boolean; h?: number; dormers?: number; attic?: number; frieze?: { h: number; color: RGB; triglyphs?: boolean }; pediment?: number; out?: number }
  | { type: 'bell' | 'neck' | 'step' | 'spout' | 'pediment' | 'dutch'; rise: number; win?: WindowStyle; steps?: number; year?: string; nw?: number; cap?: 'segment' | 'pediment' | 'none'; coping?: RGB; scroll?: number; ornament?: 'ovaal' | 'schild' | 'kuif'; pinnacles?: boolean }
  | { type: 'flat'; h?: number; crenel?: RGB };
export interface FacadeSpec {
  id: string; width: number; seed: number;
  wall: RGB; mat?: 'brick' | 'trim'; trim: RGB; trimDark?: RGB;
  shop?: Shop; floors: Floor[]; gable: Gable; roof?: RGB; quoins?: boolean; anchors?: boolean; plinth?: RGB;
  litChance?: number; depth?: number; lantern?: boolean; blade?: { text: string; style: SignStyle; at: number }; bulbs?: boolean;
  /** Totale goothoogte volgens 3DBAG; de verdiepingen worden hierop geschaald. */
  eave?: number;
  plinthH?: number; letters?: Letters[]; chimneys?: number[];
  extra?: (b: Builder, W: number, E: number) => void;
}

const WARM = [0xffcf7a, 0xffc463, 0xffd994];
const GLASS = 0x2a3640;

export function arcTop(u0: number, u1: number, v: number, kind: Arch, seg = 10): Pt[] {
  // punten van rechts naar links over de boog, beginnend op (u1,v)
  if (kind === 'none') return [[u1, v], [u0, v]];
  const w = u1 - u0, rise = kind === 'round' ? w / 2 : w * 0.13;
  const R = (w * w / 4 + rise * rise) / (2 * rise), cu = (u0 + u1) / 2, cv = v + rise - R;
  const a = Math.asin(Math.min(1, w / 2 / R));
  const pts: Pt[] = [];
  for (let i = 0; i <= seg; i++) { const t = a - (2 * a * i) / seg; pts.push([cu + R * Math.sin(t), cv + R * Math.cos(t)]); }
  return pts;
}
const scaleRing = (r: Pt[], d: number): Pt[] => {
  const us = r.map((p) => p[0]), vs = r.map((p) => p[1]);
  const cu = (Math.min(...us) + Math.max(...us)) / 2, cv = (Math.min(...vs) + Math.max(...vs)) / 2;
  const hu = (Math.max(...us) - Math.min(...us)) / 2, hv = (Math.max(...vs) - Math.min(...vs)) / 2;
  return r.map((p) => [cu + (p[0] - cu) * (1 + d / hu), cv + (p[1] - cv) * (1 + d / hv)]);
};
/** Lijst in de vorm van een ring, bijvoorbeeld een kozijn of omlijsting. */
export function ringFrame(b: Builder, mat: 'trim' | 'brick', outer: Pt[], inner: Pt[], w0: number, w1: number, color: RGB): void {
  b.poly(mat, outer, [inner], w1, color);
  b.band(mat, outer, w0, w1, false, color);
  b.band(mat, inner, w0, w1, true, color);
}

/** Tekent een raam en geeft het gat in de gevel terug. */
export function windowHole(uc: number, v: number, s: WindowStyle): Pt[] {
  const u0 = uc - s.w / 2, u1 = uc + s.w / 2, arch = s.arch ?? 'none';
  const drop = arch === 'round' ? s.w / 2 : arch === 'segment' ? s.w * 0.13 : 0;
  return [[u0, v], [u1, v], ...arcTop(u0, u1, v + s.h - drop, arch)];
}
export function drawWindow(b: Builder, spec: FacadeSpec, uc: number, v: number, s: WindowStyle, lit: boolean, r: () => number, pub: boolean): void {
  const hole = windowHole(uc, v, s), frame = s.frame ?? 0xf1ede2, REV = -0.14;
  const u0 = uc - s.w / 2, u1 = uc + s.w / 2, top = v + s.h, wallMat = spec.mat ?? 'brick';
  b.band(wallMat, hole, REV, 0, true, spec.wall);
  const inner = scaleRing(hole, -0.075);
  ringFrame(b, 'trim', hole, inner, REV - 0.02, REV + 0.045, frame);
  if (lit) b.litPane(inner, REV - 0.015, pub ? 8 + Math.floor(r() * 8) : Math.floor(r() * 8), [0xfff0d8, 0xffe2b8, 0xffffff][Math.floor(r() * 3)]);
  else b.poly('glass', inner, [], REV - 0.015, r() < 0.3 ? 0x4a5a66 : GLASS);
  const midV = v + s.h * 0.56, z0 = REV - 0.01, z1 = REV + 0.03;
  const iu0 = u0 + 0.06, iu1 = u1 - 0.06, topIn = top - (s.arch === 'round' ? s.w * 0.1 : 0.06);
  if (s.mid !== false) b.box('trim', iu0, iu1, midV - 0.035, midV + 0.035, z0, z1 + 0.02, frame);
  const [nx, ny] = s.panes ?? [2, 1];
  for (let i = 1; i < nx; i++) { const u = iu0 + (iu1 - iu0) * i / nx; b.box('trim', u - 0.014, u + 0.014, v + 0.06, topIn, z0, z1, frame); }
  for (let j = 1; j < ny; j++) {
    const lo = v + 0.06 + (midV - v - 0.06) * j / ny, hi = midV + (topIn - midV) * j / ny;
    b.box('trim', iu0, iu1, lo - 0.012, lo + 0.012, z0, z1, frame);
    b.box('trim', iu0, iu1, hi - 0.012, hi + 0.012, z0, z1, frame);
  }
  // dorpel met sneeuw
  b.box('trim', u0 - 0.08, u1 + 0.08, v - 0.1, v, REV, 0.09, spec.trim);
  b.snow(u0 - 0.07, u1 + 0.07, v, REV + 0.05, 0.09, 0.05 + r() * 0.05);
  if (s.surround !== undefined) {
    const o = scaleRing(hole, 0.17).map(([a, c]) => [a, Math.max(c, v)] as Pt);
    ringFrame(b, 'trim', o, hole, 0, 0.055, s.surround);
  }
  switch (s.lintel) {
    case 'stone': b.box('trim', u0 - 0.12, u1 + 0.12, top, top + 0.26, -0.02, 0.035, spec.trim); break;
    case 'rollaag': {
      const c = new THREE.Color(spec.wall).multiplyScalar(0.72).getHex();
      const outer = arcTop(u0 - 0.1, u1 + 0.1, top - (s.arch === 'segment' ? s.w * 0.13 : s.arch === 'round' ? s.w / 2 : 0) + 0.02, s.arch ?? 'none');
      const strip: Pt[] = [...outer.map(([a, d]) => [a, d + (s.arch === 'round' ? 0.1 : 0.24)] as Pt)];
      const low = hole.slice(2).slice().reverse();
      b.poly(wallMat, [...strip, ...low], [], 0.012, c);
      break;
    }
    case 'keystone':
      b.box('trim', uc - 0.13, uc + 0.13, top - 0.04, top + 0.34, -0.02, 0.09, spec.trim);
      for (const sgn of [-1, 1]) b.box('trim', uc + sgn * (s.w / 2 + 0.1) - 0.1, uc + sgn * (s.w / 2 + 0.1) + 0.1, top - 0.24, top + 0.02, -0.02, 0.05, spec.trim);
      break;
    case 'hood':
      b.moulding('trim', u0 - 0.24, u1 + 0.24, [[0, top + 0.2], [0.08, top + 0.2], [0.12, top + 0.28], [0.22, top + 0.33], [0.22, top + 0.38], [0, top + 0.42]], spec.trim);
      for (const u of [u0 - 0.15, u1 + 0.03]) b.box('trim', u, u + 0.12, top - 0.02, top + 0.22, 0, 0.13, spec.trim);
      b.snow(u0 - 0.23, u1 + 0.23, top + 0.39, 0, 0.21, 0.07); break;
    case 'fan': case 'boog': { // boogveld boven een recht raam: waaier (Huize Maas) of gele rollaag (Vismarkt 56)
      const R0 = s.w / 2 + 0.12, rise = Math.min(R0, 0.62), n = 9, tint = s.tint ?? spec.trim;
      const arc = (k: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [uc + Math.cos(a) * R0 * k, top + 0.04 + Math.sin(a) * rise * k]; });
      if (s.lintel === 'fan') {
        b.poly('trim', arc(1), [], 0.03, tint);
        for (let i = 1; i < n; i++) { const a = Math.PI * i / n; b.rod('trim', V(uc + Math.cos(a) * R0 * 0.35, top + 0.04 + Math.sin(a) * rise * 0.35, 0.04), V(uc + Math.cos(a) * R0 * 0.92, top + 0.04 + Math.sin(a) * rise * 0.92, 0.04), 0.018, 0x6b3a2e, 3); }
        b.box('trim', uc - 0.09, uc + 0.09, top + rise - 0.08, top + rise + 0.2, 0, 0.09, spec.trim);
      } else b.poly(wallMat, [...arc(1.12), ...arc(0.72).reverse()], [], 0.014, tint);
      break;
    }
    case 'pediment': {
      const p0 = u0 - 0.26, p1 = u1 + 0.26, t = top + 0.2;
      const tri: Pt[] = [[p0, t], [p1, t], [p1, t + 0.09], [uc, t + 0.5], [p0, t + 0.09]];
      b.poly('trim', tri, [], 0.2, spec.trim); b.band('trim', tri, 0, 0.2, false, spec.trim);
      slopeSnow(b, [p0, t + 0.09], [uc, t + 0.5], 0, 0.2); slopeSnow(b, [uc, t + 0.5], [p1, t + 0.09], 0, 0.2); break;
    }
  }
  if (s.crest !== undefined) { // kuif: schelp met twee krullen
    const c: Pt[] = [[uc - s.w * 0.42, top + 0.04], [uc + s.w * 0.42, top + 0.04], [uc + s.w * 0.3, top + 0.16], [uc + s.w * 0.14, top + 0.2], [uc + 0.07, top + 0.36], [uc, top + 0.42], [uc - 0.07, top + 0.36], [uc - s.w * 0.14, top + 0.2], [uc - s.w * 0.3, top + 0.16]];
    b.poly('trim', c, [], 0.1, s.crest); b.band('trim', c, 0, 0.1, false, s.crest);
  }
  if (s.awning) awning(b, u0 - 0.12, u1 + 0.12, top + 0.05, 0.75, s.awning[0], s.awning[1]);
  if (s.balusters !== undefined) {
    const c = s.balusters, a = u0 - 0.28, e = u1 + 0.28, y = v - 0.05;
    b.box('trim', a, e, y - 0.18, y, 0, 0.6, c); b.box('trim', a, e, y + 0.78, y + 0.9, 0.42, 0.6, c); b.snow(a, e, y + 0.9, 0.42, 0.6, 0.07);
    for (const u of [a, e - 0.16]) b.box('trim', u, u + 0.16, y, y + 0.8, 0.44, 0.6, c);
    for (let i = 1, n = Math.round((e - a) / 0.2); i < n; i++) b.cylinder('trim', a + (e - a) * i / n, y, y + 0.78, 0.52, 0.055, 0.035, 6, c, true);
  }
  if (s.balcony) {
    b.box('trim', u0 - 0.35, u1 + 0.35, v - 0.2, v - 0.04, 0, 0.75, spec.trim);
    b.snow(u0 - 0.35, u1 + 0.35, v - 0.04, 0, 0.72, 0.08);
    b.box('trim', u0 - 0.33, u1 + 0.33, v + 0.88, v + 0.93, 0.68, 0.73, 0x20262a);
    for (let u = u0 - 0.32; u <= u1 + 0.33; u += 0.13) b.box('trim', u - 0.01, u + 0.01, v - 0.04, v + 0.9, 0.695, 0.715, 0x20262a);
    for (const u of [u0 - 0.32, u1 + 0.32]) b.box('trim', u - 0.02, u + 0.02, v + 0.88, v + 0.93, 0, 0.7, 0x20262a);
    b.snow(u0 - 0.33, u1 + 0.33, v + 0.93, 0.67, 0.73, 0.045);
  }
  if (s.shutters !== undefined) for (const u of [u0 - s.w / 2 - 0.02, u1 + 0.02]) {
    b.box('trim', u, u + s.w / 2, v, top, 0, 0.05, s.shutters);
    b.box('trim', u + 0.07, u + s.w / 2 - 0.07, v + 0.1, v + s.h / 2 - 0.05, 0.05, 0.065, s.shutters);
    b.box('trim', u + 0.07, u + s.w / 2 - 0.07, v + s.h / 2 + 0.05, top - 0.1, 0.05, 0.065, s.shutters);
  }
}

/** Sneeuw op een schuin stuk; te steile stukken blijven kaal. */
export function slopeSnow(b: Builder, a: Pt, c: Pt, w0: number, w1: number, h = 0.07): void {
  const du = c[0] - a[0], dv = c[1] - a[1], len = Math.hypot(du, dv);
  if (len < 0.06 || Math.abs(dv) > Math.abs(du) * 1.5) return;
  const m = new THREE.Matrix4().makeRotationZ(Math.atan2(dv, du) + (du < 0 ? Math.PI : 0));
  const p = du < 0 ? c : a;
  m.setPosition(p[0], p[1], 0);
  b.at(m, () => b.snow(-0.01, len + 0.02, 0, w0, w1, h));
}

const neckHalf = (g: Extract<Gable, { rise: number }>, W: number) => g.nw ?? Math.min(W * 0.27, 1.5);
function gableOutline(g: Extract<Gable, { rise: number }>, W: number, E: number): Pt[] {
  // van links onder naar rechts onder; symmetrisch
  const R = g.rise, half: Pt[] = [[0, E]];
  if (g.type === 'step') {
    const n = g.steps ?? 6, tw = Math.min(1.1, W * 0.2) / 2, su = (W / 2 - tw) / n, sv = R / (n + 0.6);
    for (let i = 0; i < n; i++) { half.push([i * su, E + (i + 1) * sv]); half.push([(i + 1) * su, E + (i + 1) * sv]); }
    half.push([W / 2 - tw, E + R]);
  } else if (g.type === 'bell') {
    half.push([0, E + 0.25]);
    const sh = Math.min(1.15, W * 0.2);
    for (let i = 0; i <= 10; i++) { const t = i / 10; half.push([(W / 2 - sh) * (1 - Math.pow(1 - t, 1.7)) * 0.97 + 0.08, E + 0.3 + (R * 0.76 - 0.3) * Math.pow(t, 1.25)]); }
    half.push([W / 2 - sh, E + R * 0.8]);
    for (let i = 1; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; half.push([W / 2 - sh * Math.cos(a), E + R * 0.8 + R * 0.2 * Math.sin(a)]); }
  } else if (g.type === 'neck' || g.type === 'dutch') {
    const nw = neckHalf(g, W), nh = R - nw * 0.45;
    half.push([0, E + 0.2]);
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; half.push([0.12 + (W / 2 - nw - 0.12) * Math.sin(a) , E + 0.2 + nh * 0.62 * (1 - Math.cos(a))]); }
    half.push([W / 2 - nw, E + nh]);
    if (g.type === 'dutch') for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; half.push([W / 2 - nw * Math.cos(a), E + nh + nw * 0.45 * Math.sin(a)]); }
  } else if (g.type === 'spout') {
    half.push([0, E + 0.15], [W / 2 - 0.35, E + R - 0.6], [W / 2 - 0.35, E + R]);
  }
  half.push([W / 2, E + R]);
  const right = half.slice(0, -1).reverse().map(([u, v]) => [W - u, v] as Pt);
  return [...half, ...right].filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-3);
}

export function cornice(b: Builder, u0: number, u1: number, v: number, h: number, color: RGB, brackets: boolean, out?: number): number {
  const d = out ?? 0.28 + h * 0.4;
  b.moulding('trim', u0, u1, [[0, v], [0.05, v], [0.05, v + h * 0.42], [0.1, v + h * 0.48], [d * 0.55, v + h * 0.58], [d * 0.6, v + h * 0.68], [d * 0.9, v + h * 0.8], [d, v + h * 0.88], [d, v + h], [0, v + h]], color);
  if (brackets) for (let n = Math.max(3, Math.round((u1 - u0) / 0.75)), i = 0; i <= n; i++) {
    const u = u0 + 0.12 + (u1 - u0 - 0.24) * i / n;
    b.moulding('trim', u - 0.06, u + 0.06, [[0.04, v + h * 0.08], [0.1, v + h * 0.1], [d * 0.42, v + h * 0.4], [d * 0.55, v + h * 0.6], [0.04, v + h * 0.6]], color);
  }
  b.snow(u0, u1, v + h, 0, d, 0.1);
  return d;
}

export function lantern(b: Builder, u: number, v: number, w: number): void {
  b.rod('trim', V(u, v + 0.35, 0), V(u, v + 0.35, w), 0.018, 0x161a1c);
  b.rod('trim', V(u, v, 0), V(u, v + 0.33, w * 0.8), 0.012, 0x161a1c);
  b.cylinder('trim', u, v + 0.26, v + 0.36, w, 0.17, 0.03, 4, 0x161a1c);
  b.cylinder('bulb', u, v - 0.1, v + 0.26, w, 0.08, 0.13, 4, 0xffd58a);
  b.cylinder('trim', u, v - 0.13, v - 0.09, w, 0.09, 0.1, 4, 0x161a1c);
  b.cylinder('snow', u, v + 0.33, v + 0.39, w, 0.13, 0.03, 6);
}

/** Dennenslinger met lampjes tussen twee punten. */
export function garland(b: Builder, a: THREE.Vector3, c: THREE.Vector3, sag: number, r: () => number): void {
  const n = Math.max(4, Math.round(a.distanceTo(c) / 0.22));
  let prev = a.clone();
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = a.clone().lerp(c, t); p.y -= sag * 4 * t * (1 - t);
    b.rod('trim', prev, p, 0.075 + r() * 0.02, i % 2 ? 0x1d3a22 : 0x27492b, 5);
    b.bulb(p.clone().add(V((r() - 0.5) * 0.08, (r() - 0.5) * 0.1, 0.08)), 0.026, i % 5 === 0 ? 0xff5a3c : WARM[i % 3]);
    prev = p;
  }
}
export function wreath(b: Builder, u: number, v: number, w: number, R = 0.32): void {
  const g = new THREE.TorusGeometry(R, 0.08, 5, 12); g.translate(u, v, w); b.add('trim', g, 0x21412a);
  for (let i = 0; i < 9; i++) { const a = i * 0.698; b.bulb(V(u + Math.cos(a) * R, v + Math.sin(a) * R, w + 0.08), 0.025, WARM[i % 3]); }
  b.box('trim', u - 0.1, u + 0.1, v - R - 0.08, v - R + 0.06, w + 0.05, w + 0.1, 0xa81e1e);
}

function drawShop(b: Builder, spec: FacadeSpec, s: Shop, r: () => number): void {
  const W = spec.width, H = s.h, fasc = Math.min(0.75, H * 0.19), top = H - fasc, m = 0.28;
  const pub = s.lit === 'pub', panel = s.panel ?? s.frame, plv = pub ? 0.75 : 0.45;
  const cell = (W - 2 * m) / s.bays, doors = new Set(s.door ?? [Math.floor(s.bays / 2)]);
  // achterwand en stijlen
  for (let i = 0; i <= s.bays; i++) {
    const u = m + i * cell, hw = i === 0 || i === s.bays ? 0.2 : 0.09, dep = i === 0 || i === s.bays ? 0.08 : 0.04;
    b.box('trim', u - hw, u + hw, 0, top, -0.3, dep, s.frame);
    if (s.classic) { b.box('trim', u - hw - 0.03, u + hw + 0.03, 0, 0.3, -0.1, dep + 0.05, s.frame); b.box('trim', u - hw - 0.04, u + hw + 0.04, top - 0.2, top, -0.1, dep + 0.06, s.frame); }
  }
  for (const u of [0, W - 0.09]) b.box(spec.mat ?? 'brick', u, u + 0.09, 0, H, -0.3, 0, spec.wall);
  for (let i = 0; i < s.bays; i++) {
    const u0 = m + i * cell + (i === 0 ? 0.2 : 0.09), u1 = m + (i + 1) * cell - (i === s.bays - 1 ? 0.2 : 0.09), door = doors.has(i);
    const z = door ? -0.28 : -0.12, lo = door ? 0.02 : plv, tr = top - (H > 3.6 ? 0.75 : 0.5);
    b.box('trim', u0, u1, tr - 0.05, tr + 0.05, -0.3, -0.03, s.frame);
    b.litPane([[u0, tr + 0.05], [u1, tr + 0.05], [u1, top], [u0, top]], -0.13, 8 + Math.floor(r() * 8), 0xffdca6);
    const n = Math.max(2, Math.round((u1 - u0) / 0.45));
    for (let k = 1; k < n; k++) b.box('trim', u0 + (u1 - u0) * k / n - 0.015, u0 + (u1 - u0) * k / n + 0.015, tr, top, -0.14, -0.08, s.frame);
    if (door) {
      const dw = Math.min(u1 - u0, 1.9), c0 = (u0 + u1) / 2 - dw / 2, c1 = c0 + dw;
      if (dw < u1 - u0 - 0.02) for (const [x0, x1] of [[u0, c0], [c1, u1]]) b.box('trim', x0, x1, 0, tr, -0.3, -0.05, panel);
      const leaves = dw > 1.2 ? 2 : 1;
      for (let k = 0; k < leaves; k++) {
        const x0 = c0 + dw * k / leaves + 0.01, x1 = c0 + dw * (k + 1) / leaves - 0.01, st = 0.11;
        const inner: Pt[] = [[x0 + st, 0.95], [x1 - st, 0.95], [x1 - st, tr - 0.18], [x0 + st, tr - 0.18]];
        ringFrame(b, 'trim', [[x0, lo], [x1, lo], [x1, tr - 0.05], [x0, tr - 0.05]], inner, z - 0.05, z, panel);
        b.box('trim', x0 + st, x1 - st, 0.25, 0.82, z, z + 0.02, s.frame);
        b.litPane(inner, z - 0.03, 8 + Math.floor(r() * 8), 0xffe8c4);
        b.box('trim', k ? x0 + 0.04 : x1 - 0.07, k ? x0 + 0.07 : x1 - 0.04, 0.95, 1.35, z, z + 0.05, 0xc9a24c);
      }
      if (pub) wreath(b, (c0 + c1) / 2, tr - 0.75, z + 0.06, 0.24);
      b.box('trim', c0 - 0.1, c1 + 0.1, 0, 0.06, -0.3, 0.12, 0x8b8a85);
    } else {
      b.box('trim', u0, u1, 0, plv, -0.3, -0.05, panel);
      b.box('trim', u0 + 0.1, u1 - 0.1, 0.12, plv - 0.12, -0.05, -0.02, s.frame);
      b.box('trim', u0 - 0.02, u1 + 0.02, plv, plv + 0.06, -0.3, 0.05, s.frame);
      b.snow(u0, u1, plv + 0.06, -0.1, 0.05, 0.05);
      const pane: Pt[] = [[u0, plv + 0.06], [u1, plv + 0.06], [u1, tr - 0.05], [u0, tr - 0.05]];
      b.litPane(pane, -0.12, pub ? 8 + Math.floor(r() * 8) : Math.floor(r() * 16), pub ? 0xfff0d0 : 0xffffff);
      if (u1 - u0 > 1.7) b.box('trim', (u0 + u1) / 2 - 0.03, (u0 + u1) / 2 + 0.03, plv, tr, -0.13, -0.07, s.frame);
    }
  }
  // puilijst met naam
  b.box('trim', 0, W, top, H, -0.3, 0.06, s.fasciaColor ?? s.frame);
  b.moulding('trim', 0, W, [[0, H - 0.05], [0.1, H - 0.05], [0.16, H + 0.03], [0.26, H + 0.07], [0.26, H + 0.12], [0, H + 0.15]], s.frame);
  b.snow(0, W, H + 0.13, 0, 0.25, 0.08);
  const L = s.sign ?? [];
  L.forEach((t, i) => b.sign(t.text, W * (i + 0.5) / L.length, top + fasc / 2 - 0.02, t.h ?? fasc * 0.78, 0.068, t.style, W / L.length - 0.3));
  if (s.awning) awning(b, s.awning.from ?? 0.25, s.awning.to ?? W - 0.25, top - 0.04, s.awning.depth, s.awning.color, s.awning.stripe);
  if (s.garland) for (let i = 0; i < s.bays; i++) garland(b, V(m + i * cell, top + 0.02, 0.16), V(m + (i + 1) * cell, top + 0.02, 0.16), 0.22, r);
}

export function awning(b: Builder, u0: number, u1: number, v: number, d: number, color: RGB, stripe?: RGB): void {
  const drop = d * 0.38, n = Math.max(2, Math.round((u1 - u0) / 0.4));
  for (let i = 0; i < n; i++) {
    const a = u0 + (u1 - u0) * i / n, c = u0 + (u1 - u0) * (i + 1) / n, col = stripe !== undefined && i % 2 ? stripe : color;
    b.moulding('trim', a, c, [[0.06, v - 0.03], [d, v - drop - 0.03], [d, v - drop], [0.06, v]], col);
    const val: Pt[] = [[a, v - drop], [a, v - drop - 0.17], [(a * 3 + c) / 4, v - drop - 0.23], [(a + c * 3) / 4, v - drop - 0.23], [c, v - drop - 0.17], [c, v - drop]];
    b.poly('trim', val, [], d + 0.002, col); b.poly('trim', val, [], d - 0.004, col, true);
  }
  // sneeuw die iets is afgegleden
  b.moulding('snow', u0 + 0.03, u1 - 0.03, [[0.06, v + 0.005], [d * 0.93, v - drop * 0.92 + 0.005], [d * 0.95, v - drop * 0.92 + 0.05], [d * 0.5, v - drop * 0.42 + 0.09], [0.06, v + 0.11]]);
  for (const u of [u0 + 0.05, u1 - 0.05]) b.rod('trim', V(u, v - drop - 0.05, 0), V(u, v - drop, d), 0.015, 0x222222);
}

/** Bouwt één gevel; oorsprong links onder op de voorgevellijn. Geeft de hoogte van de top terug. */
export function facade(b: Builder, spec: FacadeSpec): number {
  const r = rng(spec.seed), W = spec.width, wallMat = spec.mat ?? 'brick', T = spec.depth ?? 0.3, litP = spec.litChance ?? 0.55;
  const plinth = spec.shop ? 0 : spec.plinthH ?? 0.5;
  const shopH = spec.shop?.h ?? 0;
  const rawEave = shopH + plinth + spec.floors.reduce((a, f) => a + f.h, 0);
  const k = spec.eave ? (spec.eave - shopH - plinth) / (rawEave - shopH - plinth) : 1;
  const E = spec.eave ?? rawEave, g = spec.gable;
  const attic = g.type === 'cornice' ? g.attic ?? 0 : 0;
  let top: Pt[] = [[0, E + attic], [W, E + attic]];
  if (g.type !== 'cornice' && g.type !== 'flat' && g.type !== 'pediment') top = gableOutline(g, W, E);
  if (spec.shop) drawShop(b, spec, spec.shop, r);
  const base = shopH;
  const outline: Pt[] = [[0, base], [W, base], ...top.slice().reverse()];
  const holes: Pt[][] = [], stripes: [number, RGB][] = [];
  let v = shopH + plinth;
  for (const f of spec.floors) {
    const h = f.h * k, wins = Array.isArray(f.bays) ? f.bays : Array.from({ length: f.bays }, () => f.win);
    const mg = f.margin ?? Math.min(0.5, W * 0.05), cell = (W - 2 * mg) / wins.length;
    wins.forEach((s, i) => {
      if (f.door?.bay === i) { holes.push(drawDoor(b, spec, mg + (i + 0.5) * cell, v, plinth, f.door)); return; }
      if (!s) return;
      if (s.erker) { drawErker(b, spec, mg + (i + 0.5) * cell, v + s.sill * k, Math.min(s.w, cell - 0.1), s.h * k, s.erker, s.frame ?? 0xf1ede2, r); return; }
      const st = { ...s, sill: s.sill * k, h: Math.min(s.h * k, h - s.sill * k - 0.12), w: Math.min(s.w, cell - 0.16) };
      const uc = mg + (i + 0.5) * cell;
      holes.push(windowHole(uc, v + st.sill, st));
      drawWindow(b, spec, uc, v + st.sill, st, r() < litP, r, false);
    });
    if (f.band !== undefined) { b.moulding('trim', 0, W, [[0, v - 0.09], [0.07, v - 0.07], [0.1, v + 0.05], [0, v + 0.09]], f.band); b.snow(0, W, v + 0.07, 0, 0.09, 0.04); }
    if (f.stripes !== undefined) for (let y = v + 0.3; y < v + h - 0.1; y += 0.62) stripes.push([y, f.stripes]);
    if (f.pilasters !== undefined) for (let i = 0; i <= wins.length; i++) {
      const u = Math.min(W - 0.2, Math.max(0.2, mg + i * cell)), hw = Math.min(0.2, cell * 0.13);
      b.box('trim', u - hw, u + hw, v, v + h, 0, 0.09, f.pilasters);
      b.box('trim', u - hw - 0.05, u + hw + 0.05, v, v + 0.22, 0, 0.13, f.pilasters);
      b.moulding('trim', u - hw - 0.06, u + hw + 0.06, [[0, v + h - 0.38], [0.11, v + h - 0.38], [0.19, v + h - 0.1], [0.19, v + h], [0, v + h]], f.pilasters);
    }
    if (spec.anchors) for (let i = 0; i <= wins.length; i++) {
      const u = Math.min(W - 0.25, Math.max(0.25, mg + i * cell));
      b.box('trim', u - 0.02, u + 0.02, v + h - 0.3, v + h + 0.25, 0, 0.03, 0x1d1f20);
    }
    v += h;
  }
  if (g.type !== 'cornice' && g.type !== 'flat' && g.type !== 'pediment' && g.win) {
    const st = g.win; holes.push(windowHole(W / 2, E + st.sill, st));
    drawWindow(b, spec, W / 2, E + st.sill, st, r() < 0.6, r, false);
  }
  b.poly(wallMat, outline, holes, 0, spec.wall);
  for (const [y, c] of stripes) { // speklagen, onderbroken bij de ramen
    const cut = holes.map((h) => [Math.min(...h.map((p) => p[0])) - 0.12, Math.max(...h.map((p) => p[0])) + 0.12, Math.min(...h.map((p) => p[1])) - 0.12, Math.max(...h.map((p) => p[1])) + 0.04]).filter((q) => q[2] < y + 0.14 && q[3] > y).sort((p, q) => p[0] - q[0]);
    let u = 0;
    for (const q of [...cut, [W, W]]) { if (q[0] - u > 0.05) b.poly('trim', [[u, y], [q[0], y], [q[0], y + 0.14], [u, y + 0.14]], [], 0.012, c); u = Math.max(u, q[1]); }
  }
  if (g.type !== 'cornice' && g.type !== 'flat' && g.type !== 'pediment') b.poly(wallMat, [[0, E - 1], [W, E - 1], ...top.slice().reverse()], [], -T, spec.wall, true);
  b.band(wallMat, outline, -T, 0, false, spec.wall);
  b.box('trim', 0, W, -0.8, 0.02, -T, 0.02, spec.plinth ?? 0x76736c);
  if (plinth) { b.box('trim', 0, W, 0, plinth, -0.05, 0.05, spec.plinth ?? 0x76736c); b.snow(0, W, plinth, 0, 0.05, 0.04); }
  if (spec.quoins) for (const s of [0, 1]) for (let q = shopH + 0.1, i = 0; q < E - 0.4; q += 0.36, i++) {
    const w = i % 2 ? 0.24 : 0.4; b.box('trim', s ? W - w : 0, s ? W : w, q, q + 0.33, 0, 0.04, spec.trim);
  }

  let height = E + attic;
  if (g.type === 'cornice') {
    if (g.frieze) {
      const f = g.frieze, y1 = E + attic - 0.12, y0 = y1 - f.h;
      b.box('trim', 0, W, y0, y1, 0, 0.05, f.color); b.box('trim', 0, W, y0 - 0.07, y0, 0, 0.1, f.color);
      if (f.triglyphs) for (let i = 0, n = Math.round(W / 0.8); i <= n; i++) for (const o of [-0.09, 0, 0.09]) { const u = 0.16 + (W - 0.32) * i / n + o; b.box('trim', u - 0.03, u + 0.03, y0 + 0.05, y1, 0.05, 0.085, f.color); }
    }
    const cd = cornice(b, 0, W, E + attic - 0.12, g.h ?? 0.6, spec.trim, !!g.brackets, g.out);
    if (g.pediment) {
      const t = E + attic - 0.12 + (g.h ?? 0.6), tri: Pt[] = [[0.1, t], [W - 0.1, t], [W / 2, t + g.pediment]];
      b.poly('trim', tri, [], 0.06, spec.trim); b.poly('trim', tri, [], -T, spec.trim, true);
      coping(b, tri[0], tri[2], -T, cd * 0.85, 0.16, spec.trim); coping(b, tri[2], tri[1], -T, cd * 0.85, 0.16, spec.trim);
    }
    height += g.h ?? 0.6;
    for (let i = 0; i < (g.dormers ?? 0); i++) dormer(b, W * (i + 0.5) / g.dormers!, height + 0.05, -0.75, spec, r);
  } else if (g.type === 'flat') {
    if (g.crenel !== undefined) for (let u = 0.1; u < W - 0.2; u += 0.42) b.box('trim', u, u + 0.2, E - 0.42, E - 0.02, 0, 0.09, g.crenel);
    b.box('trim', -0.02, W + 0.02, E - 0.02, E + (g.h ?? 0.18), -T, 0.06, spec.trim);
    b.snow(0, W, E + (g.h ?? 0.18), -T, 0.05, 0.13); height += g.h ?? 0.18;
  } else if (g.type === 'pediment') {
    cornice(b, 0, W, E - 0.12, 0.55, spec.trim, true);
    const t = E + 0.43, tri: Pt[] = [[0, t], [W, t], [W / 2, t + g.rise]];
    b.poly('trim', tri, [], 0.02, spec.wall); b.poly('trim', tri, [], -T, spec.wall, true);
    for (const [p, q] of [[tri[0], tri[2]], [tri[2], tri[1]]] as [Pt, Pt][]) coping(b, p, q, -T, 0.36, 0.2, spec.trim);
    height = t + g.rise;
  } else {
    for (let i = 0; i < top.length - 1; i++) coping(b, top[i], top[i + 1], -T, 0.07, g.type === 'step' ? 0.09 : 0.13, g.coping ?? spec.trim);
    if (g.scroll) scroll(b, top, g.scroll, spec.trim);
    if (g.ornament) ornament(b, W / 2, E, g.rise, neckHalf(g, W), g.ornament, spec.trim);
    if (g.pinnacles) for (const [u, y] of [[0.22, E + 0.2], [W - 0.22, E + 0.2], [W / 2, E + g.rise]]) { b.box(wallMat, u - 0.18, u + 0.18, y - 0.3, y + 0.7, -T, 0.08, spec.wall); b.cylinder('trim', u, y + 0.7, y + 1.4, -T / 2 + 0.04, 0.2, 0.02, 4, spec.trim); }
    height = E + g.rise;
    if (g.type === 'neck' || g.type === 'bell' || g.type === 'dutch') { // voluten
      for (const s of [-1, 1]) for (const [du, dv, R] of g.type === 'bell' ? [[W / 2 - 0.22, 0.32, 0.2]] : [[W / 2 - 0.3, 0.42, 0.26], [neckHalf(g, W) + 0.2, g.rise * 0.45, 0.17]]) {
        const c = new THREE.CylinderGeometry(R, R, 0.16, 12); c.rotateX(Math.PI / 2); c.translate(W / 2 + s * du, E + dv, 0.04); b.add('trim', c, spec.trim);
        const c2 = new THREE.CylinderGeometry(R * 0.45, R * 0.45, 0.08, 10); c2.rotateX(Math.PI / 2); c2.translate(W / 2 + s * du, E + dv, 0.14); b.add('trim', c2, spec.trim);
      }
    }
    if (g.type === 'neck' && g.cap !== 'none') {
      const nw = neckHalf(g, W) + 0.08, cc = g.coping ?? spec.trim, t = E + g.rise - neckHalf(g, W) * 0.45, tri: Pt[] = g.cap === 'segment' ? [[W / 2 - nw, t], [W / 2 + nw, t], [W / 2 + nw, t + 0.1], ...Array.from({ length: 9 }, (_, i): Pt => { const a = Math.PI * (i + 1) / 10; return [W / 2 + Math.cos(a) * nw, t + 0.1 + Math.sin(a) * nw * 0.55]; }), [W / 2 - nw, t + 0.1]] : [[W / 2 - nw, t], [W / 2 + nw, t], [W / 2 + nw, t + 0.12], [W / 2, t + 0.62], [W / 2 - nw, t + 0.12]];
      b.poly('trim', tri, [], 0.12, cc); b.poly('trim', tri, [], -T, cc, true); b.band('trim', tri, -T, 0.12, false, cc);
      for (let i = tri.length - 1; i > 2; i--) slopeSnow(b, tri[i], tri[i - 1], -T, 0.12);
      height = t + 0.62;
    }
    if (g.year) for (const [s, tx] of [[-1, g.year.slice(0, 2)], [1, g.year.slice(2)]] as [number, string][]) b.sign(tx, W / 2 + s * Math.min(W * 0.2, 1.25), E + Math.min(0.9, g.rise * 0.22), 0.5, 0.02, { bg: null, fg: '#efe6d0', font: 'gothic' });
  }
  for (const l of spec.letters ?? []) b.sign(l.text, W * l.u, l.v, l.h, l.style.neon ? 0.1 : 0.07, l.style, l.max ?? W - 0.3);
  for (const c of spec.chimneys ?? []) { // schoorstenen op de nok; de voet verdwijnt in het dak
    const u = W * c, y = E + 3.4; b.box('brick', u - 0.45, u + 0.45, E + 0.6, y, -3.6, -2.8, 0x6d4a3c); b.box('trim', u - 0.55, u + 0.55, y, y + 0.14, -3.7, -2.7, 0x3a3d40);
    for (const s of [-0.3, 0.3]) b.box('trim', u + s - 0.05, u + s + 0.05, y + 0.14, y + 0.5, -3.5, -2.9, 0x3a3d40);
    b.box('trim', u - 0.6, u + 0.6, y + 0.5, y + 0.58, -3.75, -2.65, 0x3a3d40); b.snow(u - 0.6, u + 0.6, y + 0.58, -3.75, -2.65, 0.14);
  }
  spec.extra?.(b, W, E);
  if (spec.blade) bladeSign(b, spec.blade.at, shopH + 1.1, spec.blade.text, spec.blade.style);
  if (spec.lantern) for (const u of [0.35, W - 0.35]) lantern(b, u, Math.max(2.5, shopH - 1), 0.5);
  if (spec.bulbs) { // contourverlichting, zoals veel panden rond de markten in december
    for (let i = 0; i < top.length - 1; i++) {
      const [p, q] = [top[i], top[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 0.32));
      const lift = g.type === 'cornice' ? (g.h ?? 0.6) + 0.02 : 0.12, out = g.type === 'cornice' ? 0.55 : 0.12;
      for (let j = 0; j < n; j++) b.bulb(V(p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n + lift - (g.type === 'cornice' ? 0.12 : 0), out), 0.04, WARM[0]);
    }
  }
  return height;
}

/** Afdekstrook langs een geveltop, met sneeuw waar het vlak genoeg is. */
export function coping(b: Builder, p: Pt, q: Pt, w0: number, w1: number, t: number, color: RGB): void {
  const du = q[0] - p[0], dv = q[1] - p[1], L = Math.hypot(du, dv);
  if (L < 0.02) return;
  const m = new THREE.Matrix4().makeRotationZ(Math.atan2(dv, du)).setPosition(p[0], p[1], 0);
  b.at(m, () => b.box('trim', -t * 0.3, L + t * 0.3, -t * 0.35, t * 0.65, w0, w1, color));
  const n: Pt = [-dv / L * t * 0.65, du / L * t * 0.65];
  slopeSnow(b, [p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]], w0, w1, 0.09);
}

export function bladeSign(b: Builder, u: number, v: number, text: string, style: SignStyle): void {
  b.rod('trim', V(u, v + 0.42, 0), V(u, v + 0.42, 1.15), 0.02, 0x161a1c);
  b.rod('trim', V(u, v + 0.75, 0), V(u, v + 0.42, 0.95), 0.012, 0x161a1c);
  b.box('trim', u - 0.03, u + 0.03, v - 0.32, v + 0.32, 0.15, 1.1, 0x161a1c);
  for (const s of [-1, 1]) b.move(u + s * 0.034, v, 0.625, s * Math.PI / 2, () => { b.sign(text, 0, 0, 0.4, 0, style, 0.88); });
  b.snow(u - 0.035, u + 0.035, v + 0.32, 0.15, 1.1, 0.05);
}

function dormer(b: Builder, u: number, v: number, w: number, spec: FacadeSpec, r: () => number): void {
  const s: WindowStyle = { w: 0.95, h: 1.25, sill: 0, panes: [2, 1], frame: 0xf1ede2 };
  const o: Pt[] = [[u - 0.68, v], [u + 0.68, v], [u + 0.68, v + 1.6], [u - 0.68, v + 1.6]];
  b.at(new THREE.Matrix4().makeTranslation(0, 0, w), () => {
    b.poly('trim', o, [windowHole(u, v + 0.18, s)], 0, spec.trim);
    drawWindow(b, { ...spec, mat: 'trim', wall: spec.trim }, u, v + 0.18, s, r() < 0.5, r, false);
    b.band('trim', o, -2, 0, false, spec.trim);
    const tri: Pt[] = [[u - 0.82, v + 1.6], [u + 0.82, v + 1.6], [u, v + 2.1]];
    b.poly('trim', tri, [], 0.1, spec.trim); b.band('trim', tri, -2, 0.1, false, spec.trim);
    slopeSnow(b, tri[0], tri[2], -2, 0.1, 0.12); slopeSnow(b, tri[2], tri[1], -2, 0.1, 0.12);
  });
}

/** Voordeur met omlijsting, bovenlicht en stoep; `v` is de vloer, `drop` de hoogte tot de straat. */
function drawDoor(b: Builder, spec: FacadeSpec, uc: number, v: number, drop: number, d: Door): Pt[] {
  const u0 = uc - d.w / 2, u1 = uc + d.w / 2, top = v + d.h, tr = v + Math.min(d.h - 0.45, 2.45), leaves = d.w > 1.15 ? 2 : 1;
  const hole: Pt[] = [[u0, v], [u1, v], [u1, top], [u0, top]];
  b.band(spec.mat ?? 'brick', hole, -0.3, 0, true, spec.wall);
  for (let k = 0; k < leaves; k++) {
    const a = u0 + d.w * k / leaves + 0.03, c = u0 + d.w * (k + 1) / leaves - 0.03;
    b.box('trim', a, c, v, tr, -0.3, -0.22, d.color);
    for (const [y0, y1] of [[0.18, 0.85], [1.0, tr - v - 0.2]]) { b.box('trim', a + 0.1, c - 0.1, v + y0, v + y1, -0.22, -0.2, 0x0d1512); b.box('trim', a + 0.14, c - 0.14, v + y0 + 0.04, v + y1 - 0.04, -0.21, -0.185, d.color); }
    b.box('trim', k ? a + 0.02 : c - 0.06, k ? a + 0.06 : c - 0.02, v + 0.95, v + 1.35, -0.2, -0.14, 0xc9a24c);
  }
  b.box('trim', u0, u1, tr, tr + 0.09, -0.3, -0.12, d.surround ?? 0xf0ebdf);
  b.litPane([[u0, tr + 0.09], [u1, tr + 0.09], [u1, top], [u0, top]], -0.24, 11, 0xffdca6);
  if (d.fan) for (let i = 0; i < 7; i++) { const a = Math.PI * (i + 0.5) / 7; b.rod('trim', V(uc, (tr + top) / 2, -0.2), V(uc + Math.cos(a) * d.w * 0.48, (tr + top) / 2 + Math.sin(a) * (top - tr) * 0.48 * (i % 2 ? 1 : -1), -0.2), 0.025, 0xf0ebdf, 4); }
  if (!d.fan) for (let i = 1; i < 4; i++) b.box('trim', u0 + d.w * i / 4 - 0.015, u0 + d.w * i / 4 + 0.015, tr + 0.09, top, -0.24, -0.2, d.surround ?? 0xf0ebdf);
  if (d.surround !== undefined) {
    for (const s of [-1, 1]) { const u = uc + s * (d.w / 2 + 0.19); b.box('trim', u - 0.19, u + 0.19, v, top + 0.05, -0.02, 0.12, d.surround); b.box('trim', u - 0.23, u + 0.23, v, v + 0.35, 0, 0.17, d.surround); b.box('trim', u - 0.23, u + 0.23, top - 0.12, top + 0.05, 0, 0.18, d.surround); }
    b.box('trim', u0 - 0.38, u1 + 0.38, top, top + 0.3, 0, 0.14, d.surround);
    cornice(b, u0 - 0.5, u1 + 0.5, top + 0.28, 0.26, d.surround, false, 0.36);
  }
  if (d.lanterns) for (const s of [-1, 1]) lantern(b, uc + s * (d.w / 2 + 0.24), v + 2.05, 0.42);
  wreath(b, uc, v + 1.75, -0.12, 0.24);
  if (d.steps !== false) {
    const n = Math.max(1, Math.round(drop / 0.17)), L = 0.75, hw = d.w / 2 + 0.65;
    for (let i = 0; i < n; i++) { const y = drop * (n - i) / n, z = L + i * 0.3; b.box('trim', uc - hw - i * 0.06, uc + hw + i * 0.06, 0, y, i ? z - 0.3 : 0, z, 0x7d7b75); if (i < n - 1 || n === 1) { b.snow(uc - hw - i * 0.06, uc - d.w * 0.4, y, Math.max(0, z - 0.3), z, 0.05); b.snow(uc + d.w * 0.4, uc + hw + i * 0.06, y, Math.max(0, z - 0.3), z, 0.05); } }
    if (drop > 0.45) for (const s of [-1, 1]) {
      const u = uc + s * hw, e = L + (n - 1) * 0.3; b.rod('trim', V(u, v, L * 0.9), V(u, v + 0.95, L * 0.9), 0.022, 0x15191a); b.rod('trim', V(u, 0, e), V(u, 0.95, e), 0.022, 0x15191a);
      b.rod('trim', V(u, v + 0.95, 0), V(u, v + 0.95, L * 0.9), 0.022, 0x15191a); b.rod('trim', V(u, v + 0.95, L * 0.9), V(u, 0.95, e), 0.022, 0x15191a);
    }
  }
  return hole;
}

/** Erker: uitgebouwd raam met roeden, zoals aan het Coendershuis. */
function drawErker(b: Builder, spec: FacadeSpec, uc: number, v: number, w: number, h: number, out: number, frame: RGB, r: () => number): void {
  const u0 = uc - w / 2, u1 = uc + w / 2, sill = 0.55, n = Math.max(2, Math.round(w / 0.75));
  b.box(spec.mat ?? 'brick', u0, u1, v, v + sill, 0, out, spec.wall); b.box('trim', u0 - 0.05, u1 + 0.05, v + sill, v + sill + 0.08, 0, out + 0.05, frame);
  b.box('trim', u0 - 0.1, u1 + 0.1, v + h - 0.22, v + h, 0, out + 0.12, frame); b.snow(u0 - 0.1, u1 + 0.1, v + h, 0, out + 0.12, 0.12);
  b.moulding(spec.mat ?? 'brick', u0, u1, [[0, v - 0.45], [out, v], [0, v]], spec.wall);
  b.box('trim', u0, u1, v + sill, v + h - 0.2, 0, out - 0.06, 0x2b2320);
  const y0 = v + sill + 0.08, y1 = v + h - 0.22, tr = y0 + (y1 - y0) * 0.66;
  for (let i = 0; i <= n; i++) { const u = u0 + 0.04 + (w - 0.08) * i / n; b.box('trim', u - 0.045, u + 0.045, y0, y1, out - 0.1, out + 0.01, frame); }
  b.box('trim', u0, u1, tr - 0.04, tr + 0.04, out - 0.1, out + 0.01, frame);
  for (let i = 0; i < n; i++) { const a = u0 + 0.04 + (w - 0.08) * i / n, c = u0 + 0.04 + (w - 0.08) * (i + 1) / n; b.litPane([[a, y0], [c, y0], [c, tr], [a, tr]], out - 0.045, Math.floor(r() * 8), 0xffe6c0); b.litPane([[a, tr], [c, tr], [c, y1], [a, y1]], out - 0.045, 9, 0xe8d8a0); for (let q = 1; q < 3; q++) b.box('trim', a + (c - a) * q / 3 - 0.01, a + (c - a) * q / 3 + 0.01, tr, y1, out - 0.045, out - 0.02, 0x3a3a34); }
  for (const s of [0, 1]) b.move(s ? u1 : u0, 0, out / 2, s ? Math.PI / 2 : -Math.PI / 2, () => { b.poly('glass', [[-out / 2, y0], [out / 2 - 0.05, y0], [out / 2 - 0.05, y1], [-out / 2, y1]], [], 0.004, 0x3a4650); });
}

/** Brede witte krullijst langs de binnenkant van een halsgevel (Vismarkt 40). */
function scroll(b: Builder, top: Pt[], t: number, color: RGB): void {
  const inn = top.map((p, i): Pt => {
    const a = top[Math.max(0, i - 1)], c = top[Math.min(top.length - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [p[0] + (c[1] - a[1]) / L * t, p[1] - (c[0] - a[0]) / L * t];
  });
  for (let i = 1; i < top.length - 2; i++) { const q: Pt[] = [inn[i], inn[i + 1], top[i + 1], top[i]]; b.poly('trim', q, [], 0.07, color); b.band('trim', [inn[i], inn[i + 1]], 0, 0.07, true, color, false); b.band('trim', [inn[i], inn[i + 1]], 0, 0.07, false, color, false); }
}
function disc(uc: number, vc: number, ru: number, rv: number, n = 14): Pt[] { return Array.from({ length: n }, (_, i): Pt => [uc + Math.cos(i / n * Math.PI * 2) * ru, vc + Math.sin(i / n * Math.PI * 2) * rv]); }
function relief(b: Builder, p: Pt[], w: number, c: RGB): void { b.poly('trim', p, [], w, c); b.band('trim', p, 0, w, false, c); }
/** Beeldhouwwerk in de top: ovaal met slingers, wapenschild of een grote schelpkuif. */
function ornament(b: Builder, uc: number, E: number, rise: number, nw: number, kind: 'ovaal' | 'schild' | 'kuif', c: RGB): void {
  if (kind === 'kuif') {
    const v = E + rise - nw * 0.55; relief(b, disc(uc, v, nw * 0.92, nw * 0.82, 20), 0.12, c);
    for (let i = 0; i < 9; i++) { const a = Math.PI * i / 8; relief(b, disc(uc + Math.cos(a) * nw * 0.68, v + Math.sin(a) * nw * 0.58, 0.14, 0.14, 8), 0.2, c); }
    for (const s of [-1, 1]) { b.poly('glass', disc(uc + s * nw * 0.22, v, nw * 0.15, nw * 0.24, 12), [], 0.13, 0x20262a); relief(b, disc(uc + s * nw * 0.55, v - nw * 0.62, 0.2, 0.26, 9), 0.18, c); }
    relief(b, disc(uc, v - nw * 0.8, 0.22, 0.34, 9), 0.2, c); return;
  }
  const v = E + rise * (kind === 'ovaal' ? 0.86 : 0.88);
  if (kind === 'ovaal') { relief(b, disc(uc, v, 0.36, 0.27), 0.08, c); b.poly('glass', disc(uc, v, 0.25, 0.17), [], 0.085, 0x20262a); }
  else { relief(b, [[uc - 0.34, v + 0.4], [uc - 0.34, v - 0.1], [uc, v - 0.42], [uc + 0.34, v - 0.1], [uc + 0.34, v + 0.4]], 0.1, 0xb9b1a0); relief(b, disc(uc, v + 0.08, 0.16, 0.2, 9), 0.15, 0x9c2f22); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) relief(b, disc(uc + s * (0.5 + i * 0.13), v - 0.02 - i * 0.17, 0.09, 0.1, 6), 0.08, kind === 'ovaal' ? c : 0xb9b1a0);
}
