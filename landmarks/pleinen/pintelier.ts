// De Pintelier, Kleine Kromme Elleboog 9: het voormalige pakhuis Zonkant. De puntgevel kijkt het steegje in, de ingang met het terras
// ligt aan de korte kant bij het Uurwerkersplein. Getekend naar foto's van Luuk, die alleen als voorbeeld zijn bekeken.
// Hoeken komen uit de BAG, hoogtes uit AHN en 3DBAG; maten van ramen en stenen zijn uit de foto's geschat.
import * as THREE from 'three';
import { Builder, rng, V, type Pt, type RGB } from './kit';
import { arcTop, ringFrame } from './facade';
import { chain, glazing, rect, wall, type Face } from './oost';
import { binnen } from './binnenkijk';
import type { SignStyle } from './textures';

const STEEN = 0x9c6653, DONKER = 0x7c4c3e, GEEL = 0xe0b95e, CREME = 0xecd796, WIT = 0xe6e0d0, ANTRACIET = 0x2b303c, ZWART = 0x17191b, GROEN = 0x24392f;
const naam: SignStyle = { bg: '#ecd9a4', fg: '#3a1c12', font: 'serif' }, zeil: SignStyle = { bg: null, fg: '#f4f1e6', font: 'serif' }, krijt: SignStyle = { bg: null, fg: '#e8e6dc', font: 'script' };

const arcRing = (u0: number, u1: number, v0: number, spring: number): Pt[] => [[u0, v0], [u1, v0], ...arcTop(u0, u1, spring, 'round', 12)];

/** Kaal klimop met sneeuw op de takken: een wirwar van dunne twijgen binnen een vlak. */
export function twijgen(b: Builder, n: number, seed: number, in_: (u: number, v: number) => boolean, box: [number, number, number, number], groen = 0): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    let u = box[0] + r() * (box[1] - box[0]), v = box[2] + r() * (box[3] - box[2]), a = Math.PI / 2 + (r() - 0.5) * 2.6;
    for (let k = 0; k < 3; k++) {
      const l = 0.25 + r() * 0.4, x = u + Math.cos(a) * l, y = v + Math.sin(a) * l, d = 0.012 + r() * 0.014; if (!in_(u, v) || !in_(x, y)) break;
      const nx = -Math.sin(a) * d, ny = Math.cos(a) * d, w = 0.03 + r() * 0.1, q: Pt[] = [[u - nx, v - ny], [x - nx, y - ny], [x + nx, y + ny], [u + nx, v + ny]];
      b.poly('trim', q, [], w, [0x5a4634, 0x463629, 0x6d5741][i % 3]);
      if (Math.abs(Math.cos(a)) > 0.5 && r() < 0.6) b.poly('snow', x > u ? [[u, v + 0.005], [x, y + 0.005], [x, y + 0.045], [u, v + 0.045]] : [[x, y + 0.005], [u, v + 0.005], [u, v + 0.045], [x, y + 0.045]], [], w + 0.012);
      if (r() < groen) { const s = 0.05 + r() * 0.07; b.poly('trim', [[x - s, y], [x, y - s], [x + s, y], [x, y + s]], [], w + 0.02, [0x33502c, 0x46632f, 0x274022][k]); }
      u = x; v = y; a += (r() - 0.5) * 1.3;
    }
  }
}

/** Groot raam met een middenstijl, een kalf en roeden, geel geschilderd zoals het hele pand. */
function raam(b: Builder, holes: Pt[][], u0: number, u1: number, v0: number, v1: number, kalf: number, r: () => number, o: { lit?: number; pub?: boolean; boven?: number; stijlen?: number; binnen?: RGB } = {}): void {
  const h = rect(u0, u1, v0, v1), n = o.stijlen ?? 2, sash = o.binnen ?? ANTRACIET, cel = (u1 - u0) / n; holes.push(h);
  if (o.pub) { // hier kijk je echt naar binnen
    b.band('brick', h, -0.36, 0, true, DONKER); binnen(b, u0 + 0.03, u1 - 0.03, v0 + 0.03, v1 - 0.03, -0.3, 3, (u0 * 0.37) % 1);
    ringFrame(b, 'trim', h, rect(u0 + 0.07, u1 - 0.07, v0 + 0.07, v1 - 0.07), -0.19, -0.12, CREME);
    for (let i = 1; i < n; i++) b.box('trim', u0 + cel * i - 0.045, u0 + cel * i + 0.045, v0, v1, -0.19, -0.1, CREME); b.box('trim', u0, u1, kalf - 0.045, kalf + 0.045, -0.19, -0.11, CREME);
  } else glazing(b, h, { frame: CREME, lit: o.lit ?? 0.7, cols: n, rails: [kalf], depth: 0.17, reveal: DONKER }, r);
  for (let i = 0; i < n; i++) { // draaiende delen: donkere randen binnen het gele kozijn
    const a = u0 + cel * i + 0.09, c = u0 + cel * (i + 1) - 0.09;
    for (const [lo, hi, k] of [[v0 + 0.09, kalf - 0.05, 2], [kalf + 0.05, v1 - 0.09, o.boven ?? 2]] as const) {
      ringFrame(b, 'trim', rect(a, c, lo, hi), rect(a + 0.05, c - 0.05, lo + 0.05, hi - 0.05), -0.16, -0.125, sash);
      for (let j = 1; j < k; j++) { const u = a + (c - a) * j / k; b.box('trim', u - 0.016, u + 0.016, lo, hi, -0.16, -0.13, sash); }
    }
  }
  b.box('trim', u0 - 0.06, u1 + 0.06, v0 - 0.1, v0, -0.1, 0.09, ANTRACIET); b.snow(u0 - 0.05, u1 + 0.05, v0, -0.1, 0.09, 0.07);
}

/** Vak met schuine gele en rode steentjes. */
function ruiten(b: Builder, ring: Pt[], step: number, w: number, in_: (u: number, v: number) => boolean): void {
  const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]), s = step * 0.36; b.poly('trim', ring, [], w, 0x9a5638);
  for (let v = Math.min(...vs) + step * 0.3, j = 0; v < Math.max(...vs); v += step * 0.5, j++) for (let u = Math.min(...us) + (j % 2 ? step : step / 2); u < Math.max(...us); u += step)
    if (in_(u - s, v) && in_(u + s, v) && in_(u, v + s)) b.poly('trim', [[u - s, v], [u, v - s], [u + s, v], [u, v + s]], [], w + 0.006, GEEL);
}

/** De puntgevel. */
const punt: Face['draw'] = (b, W) => {
  const r = rng(97), holes: Pt[][] = [], S = 12, P = 15.9, C = W / 2, omtrek: Pt[] = [[0, 0], [W, 0], [W, S], [C, P], [0, S]];
  const vakken: [number, number][] = [[1.02, 3.42], [4.36, 6.76]];
  for (const [u0, u1] of vakken) {
    raam(b, holes, u0, u1, 1.5, 4.5, 3.45, r, { lit: 1, pub: true });
    raam(b, holes, u0, u1, 7.2, 9.75, 8.75, r, { lit: 0.6, boven: 2 });
    // rondboog met om en om gele en bruine stenen, en daaronder twee kleine bogen in het siermetselwerk
    const c = (u0 + u1) / 2, R = (u1 - u0) / 2 + 0.06, v = 9.92, veld = arcRing(c - R, c + R, v, v + 0.12); ruiten(b, veld, 0.21, 0.008, (u, y) => y > v && Math.hypot(u - c, Math.max(0, y - v - 0.12)) < R - 0.05);
    for (let i = 0; i < 26; i++) { const a0 = Math.PI * i / 26, a1 = Math.PI * (i + 1) / 26, p = (a: number, q: number): Pt => [c + Math.cos(a) * q, v + 0.12 + Math.sin(a) * q]; const ring = [p(a0, R), p(a0, R + 0.24), p(a1, R + 0.24), p(a1, R)], k = i % 2 ? 0.05 : 0.07; b.poly('trim', ring, [], k, i % 2 ? GEEL : DONKER); b.band('trim', ring, 0, k, false, i % 2 ? GEEL : DONKER); }
    for (const s of [-1, 1]) { const m = c + s * R / 2, q = R / 2 - 0.03; for (let i = 0; i < 9; i++) { const a0 = Math.PI * i / 9, a1 = Math.PI * (i + 1) / 9, p = (a: number, k: number): Pt => [m + Math.cos(a) * k, v + 0.1 + Math.sin(a) * k]; b.poly('trim', [p(a0, q - 0.1), p(a0, q), p(a1, q), p(a1, q - 0.1)], [], 0.03, i % 2 ? DONKER : STEEN); } }
    b.box('trim', u0 - 0.1, u1 + 0.1, 9.75, 9.92, -0.05, 0.05, CREME);
    // tegelvak onder het raam
    b.box('trim', u0 + 0.1, u1 - 0.1, 0.68, 1.16, 0, 0.05, ANTRACIET); ruiten(b, rect(u0 + 0.35, u1 - 0.35, 0.74, 1.1), 0.17, 0.056, (u, y) => u > u0 + 0.36 && u < u1 - 0.36 && y > 0.7 && y < 1.1);
  }
  // zolderraam met de oude naam
  const z = rect(C - 0.98, C + 0.98, 12.0, 13.75); holes.push(z); glazing(b, z, { frame: CREME, lit: 1, cols: 1, depth: 0.12, reveal: DONKER }, r);
  for (const s of [-1, 1]) { b.box('trim', C + s * 0.47 - 0.06, C + s * 0.47 + 0.06, 12, 13.75, -0.12, -0.04, CREME); ringFrame(b, 'trim', rect(C + s * 0.72 - 0.2, C + s * 0.72 + 0.2, 12.08, 13.66), rect(C + s * 0.72 - 0.14, C + s * 0.72 + 0.14, 12.14, 13.6), -0.12, -0.07, 0x2f4a6a); }
  b.box('trim', C - 1.05, C + 1.05, 11.35, 12.0, 0, 0.1, CREME); b.sign('ZONKANT', C, 11.68, 0.5, 0.105, { bg: '#ecd796', fg: '#3a332a', font: 'sans' }, 1.9); b.snow(C - 1.04, C + 1.04, 12, 0, 0.1, 0.07);
  for (let i = 0; i < 13; i++) { const t = (i + 0.5) / 13, u = C - 1.1 + 2.2 * t, y = 13.86 + Math.sin(t * Math.PI) * 0.26; b.box('trim', u - 0.075, u + 0.075, y - 0.02, y + 0.24, 0, i % 2 ? 0.045 : 0.065, i % 2 ? GEEL : DONKER); }
  b.poly('brick', omtrek, holes, 0, STEEN); b.band('brick', omtrek, -0.3, 0, false, STEEN);
  // speklagen van gele steen, onderbroken door de bogen en ramen
  for (const [v, h] of [[5.3, 0.1], [9.9, 0.1], [10.55, 0.13], [11.35, 0.13], [12.2, 0.13], [13.0, 0.13], [13.8, 0.11], [14.6, 0.1]] as const) {
    const m = v > S ? (v - S) / (P - S) * C + 0.2 : 0.1;
    for (let u = m, k = 0; u < W - m - 0.2; u += 0.225, k++) {
      const e = u + 0.2, boog = vakken.some(([a, c]) => { const q = (a + c) / 2, R = (c - a) / 2 + 0.36; return v + h > 9.7 && (v < 10.04 ? Math.abs((u + e) / 2 - q) < R + 0.1 : Math.hypot((u + e) / 2 - q, v - 10.04) < R + 0.12); });
      if (boog || (v > 11.2 && v < 14.2 && Math.abs((u + e) / 2 - C) < 1.3) || (k * 7 + Math.round(v * 10)) % 11 < 3) continue;
      b.box('trim', u, e, v, v + h * 0.45, 0, 0.006, GEEL); if (k % 3) b.box('trim', u + 0.1, e + 0.1, v + h * 0.55, v + h, 0, 0.006, GEEL);
    }
  }
  // plint, schoorsteen op een uitkraging, schuine randen met sneeuw
  b.box('trim', -0.02, W + 0.02, -0.8, 1.2, -0.3, 0.04, ANTRACIET); b.box('trim', -0.02, W + 0.02, 1.2, 1.32, -0.3, 0.09, 0x3b414f); b.box('trim', -0.02, W + 0.02, -0.8, 0.4, 0, 0.1, 0x3b414f); b.snow(0, W, 1.32, 0, 0.09, 0.05);
  for (const [v, w, d] of [[14.35, 0.34, 0.06], [14.5, 0.42, 0.12], [14.65, 0.5, 0.18]] as const) b.box('brick', C - w, C + w, v, v + 0.15, 0, d, DONKER);
  b.box('brick', C - 0.36, C + 0.36, 14.8, 17.0, -0.45, 0.2, STEEN); b.box('trim', C - 0.44, C + 0.44, 17.0, 17.16, -0.52, 0.27, DONKER); b.snow(C - 0.42, C + 0.42, 17.16, -0.5, 0.25, 0.14);
  for (const s of [-1, 1]) { const p: Pt[] = [[C + s * (C + 0.1), S - 0.12], [C, P - 0.02], [C, P + 0.16], [C + s * (C + 0.1), S + 0.06]], q = s < 0 ? p : [...p].reverse(); b.poly('trim', q, [], 0.1, DONKER); b.band('trim', q, -0.35, 0.1, false, DONKER); const t: Pt[] = p.map(([u, v]) => [u, v + 0.18]), y = s < 0 ? t : [...t].reverse(); b.poly('snow', y, [], 0.08); b.band('snow', y, -0.35, 0.08, false); }
  // borden tussen de ramen
  b.box('trim', 3.5, 4.28, 2.35, 3.6, 0, 0.04, 0x1d2430); b.sign('De Pintelier', 3.89, 3.3, 0.16, 0.045, { bg: '#1d2430', fg: '#e8e6dc', font: 'serif' }, 0.7); b.sign('BELGISCH CAFÉ', 3.89, 3.08, 0.1, 0.045, { bg: '#1d2430', fg: '#e8e6dc', font: 'sans' }, 0.62);
  { const g = new THREE.TorusGeometry(0.13, 0.02, 4, 14); g.translate(3.89, 2.72, 0.05); b.add('trim', g, 0xe8e6dc); b.box('trim', 3.83, 3.95, 2.62, 2.8, 0.04, 0.06, 0xe0b95e); }
  b.box('trim', 3.5, 4.28, 1.5, 2.3, 0, 0.035, 0xe9e7e0); for (let i = 0; i < 5; i++) b.box('trim', 3.6, 4.18 - (i % 2) * 0.14, 2.1 - i * 0.12, 2.13 - i * 0.12, 0.035, 0.04, 0x6b6a66);
  // muurankers en de klimplant: kaal, dik in de hoek links en in de band tussen de verdiepingen
  for (const u of [0.5, C, W - 0.5]) for (const v of [6.6, 11.0]) b.box('trim', u - 0.025, u + 0.025, v - 0.35, v + 0.35, 0, 0.05, ZWART);
  const vrij = (u: number, v: number) => u > 0.05 && u < W - 0.05 && v > 1.3 && v < 7.15 - 0.5 * Math.sin(u * 2.3) * Math.sin(u) && !vakken.some(([a, c]) => u > a - 0.12 && u < c + 0.12 && v < 4.62) && !(u > 3.4 && u < 4.4 && v < 3.8);
  twijgen(b, 430, 5, vrij, [0, W, 4.4, 7.2], 0.12); twijgen(b, 120, 6, vrij, [0, 0.9, 1.4, 5], 0.12);
};

/** Zwarte lantaarn aan een arm, met warm glas. */
export function lantaarn(b: Builder, u: number, v: number, w = 0): void {
  b.rod('trim', V(u, v - 0.35, w), V(u, v - 0.25, w + 0.36), 0.018, ZWART); b.box('trim', u - 0.04, u + 0.04, v - 0.45, v - 0.2, w, w + 0.03, ZWART);
  b.cylinder('bulb', u, v - 0.16, v + 0.14, w + 0.36, 0.07, 0.115, 6, 0xffb95e); b.cylinder('trim', u, v - 0.25, v - 0.16, w + 0.36, 0.03, 0.08, 6, ZWART); b.cylinder('trim', u, v + 0.14, v + 0.32, w + 0.36, 0.16, 0.03, 6, ZWART); b.cylinder('snow', u, v + 0.2, v + 0.34, w + 0.36, 0.13, 0.02, 6);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; b.rod('trim', V(u + Math.sin(a) * 0.072, v - 0.16, w + 0.36 + Math.cos(a) * 0.072), V(u + Math.sin(a) * 0.118, v + 0.14, w + 0.36 + Math.cos(a) * 0.118), 0.008, ZWART, 3); }
}

/** De lange zijmuur in de steeg: vlak metselwerk, smalle witte ramen en een zijdeur met lantaarns. */
const steeg: Face['draw'] = (b, W) => {
  const r = rng(98), holes: Pt[][] = [], H = 11.2;
  const smal = (u: number, w: number, v0: number, v1: number) => { const h = rect(u - w / 2, u + w / 2, v0, v1); holes.push(h); glazing(b, h, { frame: WIT, lit: 0.5, cols: 1, rails: [v0 + (v1 - v0) * 0.6], depth: 0.1, reveal: DONKER }, r); b.box('trim', u - w / 2 - 0.05, u + w / 2 + 0.05, v0 - 0.08, v0, 0, 0.07, ANTRACIET); b.snow(u - w / 2, u + w / 2, v0, 0, 0.07, 0.05); };
  smal(3.4, 0.75, 2.6, 4.9); smal(6.2, 0.75, 5.4, 7.6); smal(8.6, 0.75, 2.4, 4.4); smal(9.6, 0.7, 7.6, 9.6); smal(3.4, 0.75, 7.4, 9.6);
  const deur = rect(1.0, 2.15, 0.36, 3.2); holes.push(deur); b.band('trim', deur, -0.2, 0, true, CREME); b.poly('trim', rect(1.0, 2.15, 0.36, 2.55), [], -0.18, GROEN); for (const v of [0.6, 1.5]) ringFrame(b, 'trim', rect(1.15, 2.0, v, v + 0.8), rect(1.21, 1.94, v + 0.06, v + 0.74), -0.18, -0.15, 0x33503f); b.litPane(rect(1.08, 2.07, 2.65, 3.12), -0.17, 9, 0xffe2b8); b.box('trim', 1.0, 2.15, 2.55, 2.65, -0.18, -0.08, CREME); b.box('trim', 1.18, 1.22, 1.4, 1.55, -0.18, -0.1, 0xc9a24e);
  b.box('trim', 0.8, 2.35, -0.5, 0.18, 0, 0.5, 0x5b5d60); b.box('trim', 0.9, 2.25, 0.18, 0.36, -0.2, 0.28, 0x5b5d60); b.snow(0.82, 2.33, 0.18, 0.3, 0.5, 0.04);
  lantaarn(b, 0.72, 3.1); lantaarn(b, 2.45, 3.1);
  wall(b, W, H, holes, STEEN, ZWART); b.box('trim', 0, W, 0, 0.75, -0.1, 0.03, ZWART);
  b.moulding('trim', 0, W, [[0, H - 0.25], [0.1, H - 0.2], [0.3, H], [0.3, H + 0.16], [-0.3, H + 0.16]], CREME); b.snow(0, W, H + 0.16, -0.3, 0.28, 0.12);
  // vaandel aan een stok
  b.rod('trim', V(4.6, 5.9, 0), V(4.6, 5.9, 0.85), 0.02, ZWART); b.box('trim', 4.592, 4.608, 4.2, 5.86, 0.14, 0.8, 0x8c2a22); for (const s of [-1, 1]) b.move(4.6 + s * 0.012, 5.2, 0.47, s * Math.PI / 2, () => { b.sign('Bier', 0, 0.2, 0.24, 0, { bg: '#8c2a22', fg: '#f0d9a0', font: 'serif' }, 0.58); b.sign('van de tap', 0, -0.12, 0.13, 0, { bg: '#8c2a22', fg: '#f0d9a0', font: 'serif' }, 0.58); });
  b.rod('trim', V(W - 0.3, 0.2, 0.07), V(W - 0.3, H, 0.07), 0.05, 0x8d8a80, 6);
};

/** Bronzen mannetje met een pul: een knipoog naar Brussel, maar met jas aan. */
function mannetje(b: Builder, u: number, v: number, w: number): void {
  const c = 0x4a3526, bol = (x: number, y: number, z: number, s: number, h = s) => { const g = new THREE.SphereGeometry(1, 9, 7); g.scale(s, h, s); g.translate(x, y, z); b.add('trim', g, c); };
  b.cylinder('trim', u, v, v + 0.07, w, 0.2, 0.16, 10, 0x2f241c); for (const s of [-1, 1]) b.rod('trim', V(u + s * 0.05, v + 0.05, w), V(u + s * 0.045, v + 0.34, w), 0.036, c, 6);
  b.cylinder('trim', u, v + 0.28, v + 0.62, w, 0.13, 0.085, 9, c); bol(u, v + 0.62, w, 0.09, 0.06); bol(u, v + 0.76, w, 0.085, 0.1); b.cylinder('trim', u, v + 0.81, v + 0.9, w, 0.095, 0.06, 8, c); b.cylinder('snow', u, v + 0.89, v + 0.93, w, 0.06, 0.03, 8);
  b.rod('trim', V(u + 0.09, v + 0.6, w), V(u + 0.19, v + 0.5, w + 0.08), 0.03, c, 5); b.rod('trim', V(u + 0.19, v + 0.5, w + 0.08), V(u + 0.16, v + 0.66, w + 0.16), 0.027, c, 5); b.cylinder('trim', u + 0.16, v + 0.64, v + 0.77, w + 0.17, 0.045, 0.05, 8, 0xc99a3f); b.rod('trim', V(u - 0.09, v + 0.6, w), V(u - 0.15, v + 0.42, w + 0.03), 0.03, c, 5);
}
/** Zeil van het zonnescherm op u, in meters vanaf de gevel. */
const DIEP = 2.15;

/** De korte kant aan het plein: wit gestuukt, twee grote ramen, de deur rechts en het zwarte zonnescherm. */
const terras: Face['draw'] = (b, W) => {
  const r = rng(99), holes: Pt[][] = [], H = 11.2;
  raam(b, holes, 1.55, 3.75, 5.3, 8.85, 7.55, r, { lit: 0.8, boven: 3 }); raam(b, holes, 4.42, 5.5, 5.1, 8.65, 7.35, r, { lit: 0.8, stijlen: 1, boven: 2 });
  { const h = rect(0.55, 0.98, 5.6, 6.1); holes.push(h); b.band('brick', h, -0.12, 0, true, DONKER); b.poly('glass', h, [], -0.12, 0x20282e); for (let i = 1; i < 4; i++) { b.box('trim', 0.55 + i * 0.11 - 0.01, 0.55 + i * 0.11 + 0.01, 5.6, 6.1, -0.05, -0.03, ZWART); b.box('trim', 0.55, 0.98, 5.6 + i * 0.125 - 0.01, 5.6 + i * 0.125 + 0.01, -0.05, -0.03, ZWART); } }
  raam(b, holes, 1.0, 2.35, 0.8, 2.95, 2.2, r, { lit: 1, pub: true }); raam(b, holes, 2.75, 4.1, 0.8, 2.95, 2.2, r, { lit: 1, pub: true });
  // de deuropening: open deuren, met het warme licht van binnen
  const deur = rect(4.35, 5.6, 0.02, 2.95); holes.push(deur); b.band('trim', deur, -0.37, 0, true, CREME); binnen(b, 4.36, 5.59, 0.03, 2.2, -0.3, 3, 0.9); b.litPane(rect(4.42, 5.53, 2.36, 2.88), -0.26, 9, 0xffe2b8); b.box('trim', 4.35, 5.6, 2.2, 2.36, -0.28, 0.02, ANTRACIET);
  for (const [u, a] of [[4.38, -1.25], [5.57, 1.25]] as const) b.move(u, 0, -0.02, a, () => { const s = a < 0 ? 1 : -1, x = (p: number, q: number): [number, number] => (s > 0 ? [p, q] : [-q, -p]); b.box('trim', ...x(0, 0.58), 0.04, 0.55, -0.02, 0.02, ANTRACIET); b.box('trim', ...x(0, 0.08), 0.55, 2.18, -0.02, 0.02, ANTRACIET); b.box('trim', ...x(0.5, 0.58), 0.55, 2.18, -0.02, 0.02, ANTRACIET); b.box('trim', ...x(0, 0.58), 2.08, 2.18, -0.02, 0.02, ANTRACIET); b.box('glass', ...x(0.08, 0.5), 0.55, 2.08, -0.008, 0.008, 0x43525c); });
  wall(b, W, H, holes, STEEN, ZWART);
  // wit stucwerk als een laag voor het metselwerk
  { const onder = holes.filter((h) => h[0][1] < 3); b.poly('trim', rect(0, W, 0, 3.3), onder, 0.03, WIT); b.box('trim', 0, 0.99, 0, 0.55, 0.02, 0.05, ZWART); b.box('trim', 0.99, 4.3, 0, 0.45, 0.02, 0.05, ZWART); b.box('trim', -0.03, W, 3.3, 3.42, 0, 0.08, CREME); for (const u of [2.55]) b.box('trim', u - 0.14, u + 0.14, 0.45, 3.3, 0.03, 0.07, WIT); }
  // ontlastingsbogen met donkerder vulling
  for (const [u0, u1] of [[1.0, 2.35], [2.62, 4.1], [4.3, 5.6]]) { b.box('brick', u0, u1, 3.45, 4.35, 0, 0.012, 0x8a4334); for (let i = 0, n = Math.round((u1 - u0 + 0.2) / 0.11); i < n; i++) { const t = (i + 0.5) / n, u = u0 - 0.1 + (u1 - u0 + 0.2) * t, k = (t - 0.5) * 0.22; b.poly('trim', [[u - 0.045, 4.36], [u + 0.045, 4.36], [u + 0.045 + k, 4.78], [u - 0.045 + k, 4.78]], [], 0.014, i % 3 ? DONKER : STEEN); } }
  for (const u of [0.55, 2.48, 4.2, 5.45]) b.box('trim', u - 0.02, u + 0.02, 4.55, 5.05, 0, 0.05, ZWART);
  // naambord met het mannetje erop
  b.box('trim', 2.5, 4.15, 3.5, 4.32, 0.01, 0.09, 0xecd9a4); b.sign('De Pintelier', 3.325, 3.92, 0.32, 0.095, naam, 1.45); b.sign('BELGISCH CAFÉ', 3.325, 4.18, 0.14, 0.095, { ...naam, font: 'gothic' }, 0.95); b.sign('ANNO 1997', 3.325, 3.63, 0.13, 0.095, { ...naam, font: 'gothic' }, 0.7); b.snow(2.5, 4.15, 4.32, 0, 0.09, 0.05);
  b.box('trim', 3.12, 3.62, 4.36, 4.42, 0, 0.34, 0x3b2a1c); mannetje(b, 3.36, 4.42, 0.17);
  // zonnescherm: zwart doek, witte kap, volant met de naam
  const A: Pt[] = [[0.06, 3.22], [DIEP, 2.72], [DIEP, 2.69], [0.06, 3.19]]; b.moulding('trim', 0.2, W - 0.02, A.map(([w, v]) => [w, v]), 0x1d1f24); b.moulding('snow', 0.22, W - 0.04, [[0.3, 3.17], [DIEP - 0.12, 2.735], [DIEP - 0.12, 2.76], [0.6, 3.21], [0.3, 3.24]]);
  b.box('trim', 0.18, W, 3.12, 3.3, 0.02, 0.2, 0xe4e2da); b.box('trim', 0.18, W, 2.66, 2.74, DIEP - 0.04, DIEP + 0.05, 0xe4e2da); b.box('trim', 0.2, W - 0.02, 2.36, 2.67, DIEP, DIEP + 0.02, 0x1d1f24);
  b.sign('De Pintelier', W / 2 + 0.1, 2.52, 0.27, DIEP + 0.026, zeil, 2); for (const u of [0.95, W - 0.85]) b.sign('Belgisch bier', u, 2.52, 0.17, DIEP + 0.026, { bg: null, fg: '#d9493a', font: 'serif' }, 1.1);
  for (const u of [0.5, W - 0.3]) { b.rod('trim', V(u, 2.95, 0.1), V(u + 0.35, 2.72, 1.1), 0.02, 0xb9bcbd); b.rod('trim', V(u + 0.35, 2.72, 1.1), V(u, 2.68, DIEP - 0.05), 0.02, 0xb9bcbd); }
  b.lights(V(0.25, 2.62, DIEP - 0.1), V(W - 0.1, 2.62, DIEP - 0.1), 0.06, 0.42, [0xffcf7a, 0xffb25a, 0xffd994], 0.035);
  // reclame zonder merk, thermometer, lantaarns bij de deur
  b.box('trim', 0.2, 0.72, 1.55, 2.85, 0.03, 0.07, 0x173524); for (const [i, l] of [...'BIER'].entries()) b.sign(l, 0.46, 2.66 - i * 0.29, 0.3, 0.075, { bg: '#173524', fg: '#e0563e', font: 'sans' }); b.box('trim', 2.5, 2.6, 1.7, 2.7, 0.07, 0.09, 0xf1efe6); b.box('trim', 2.54, 2.56, 1.78, 2.3, 0.09, 0.095, 0xb52a20);
  lantaarn(b, 4.22, 2.42, 0.03);
  b.moulding('trim', -0.05, W, [[0, H - 0.25], [0.1, H - 0.2], [0.25, H], [0.25, H + 0.16], [-0.3, H + 0.16]], CREME); b.snow(-0.05, W, H + 0.16, -0.3, 0.23, 0.12);
};

/** De uitbouw naast de deur: kleine ramen boven, een krijtbord op het witte stucwerk beneden. */
const uitbouw = (bord: boolean): Face['draw'] => (b, W) => {
  const r = rng(bord ? 71 : 72), holes: Pt[][] = [], H = 8.5, m = W / 2;
  for (const v of [4.6, 6.6]) { const w = bord ? 0.5 : 0.6, u = bord ? m + (v > 5 ? 0.25 : -0.4) : m, h = rect(u - w / 2, u + w / 2, v, v + 1.05); holes.push(h); glazing(b, h, { frame: CREME, cols: 1, lit: 0.5, depth: 0.14, reveal: DONKER }, r); b.box('trim', u - w / 2 - 0.05, u + w / 2 + 0.05, v - 0.08, v, 0, 0.07, ANTRACIET); b.snow(u - w / 2, u + w / 2, v, 0, 0.07, 0.05); }
  wall(b, W, H, holes, STEEN, ZWART); b.box('trim', 0, W, 0, 3.3, -0.1, 0.03, WIT); b.box('trim', 0, W, 0, 0.55, -0.1, 0.05, ZWART);
  if (bord) {
    const u = m + 0.15, vorm: Pt[] = [[u - 0.36, 1.05], [u + 0.36, 1.05], ...arcTop(u - 0.36, u + 0.36, 2.3, 'segment', 8)]; b.poly('trim', vorm, [], 0.07, 0x14171a); ringFrame(b, 'trim', vorm.map(([x, y]) => [u + (x - u) * 1.1, 1.68 + (y - 1.68) * 1.07] as Pt), vorm, 0.03, 0.09, 0x3b2a1c);
    b.sign('Vandaag', u, 2.18, 0.15, 0.075, krijt, 0.6); for (const [i, t] of ['erwtensoep', 'stoofvlees', 'warme wijn'].entries()) b.sign(t, u, 1.9 - i * 0.2, 0.13, 0.075, krijt, 0.62);
    lantaarn(b, 0.42, 2.62, 0.03);
  }
  else { b.box('trim', m - 0.42, m + 0.42, 1.15, 2.35, 0.03, 0.08, CREME); for (const k of [-1, 1]) { b.box('trim', m + k * 0.19 - 0.18, m + k * 0.19 + 0.18, 1.2, 2.3, 0.08, 0.11, GROEN); b.box('trim', m + k * 0.19 - 0.12, m + k * 0.19 + 0.12, 1.28, 2.22, 0.11, 0.115, 0x33503f); } b.snow(m - 0.42, m + 0.42, 2.35, 0, 0.09, 0.05); }
  b.moulding('trim', 0, W, [[0, H - 0.25], [0.08, H - 0.2], [0.22, H], [0.22, H + 0.14], [-0.3, H + 0.14]], CREME); b.snow(0, W, H + 0.14, -0.3, 0.2, 0.12);
};

export const pintelier: Face[] = chain(
  [[-41.56, -158.65], [-44.6, -165.6], [-49.14, -175.98], [-54.43, -173.89], [-55.28, -176.01], [-56.74, -175.42]],
  [4.36, 4.46, 4.57, 4.53, 4.53], [punt, steeg, terras, uitbouw(true), uitbouw(false)]);

// ---------------------------------------------------------------- op het terras
/** Rotan stoeltje, zitting naar +w. */
function rotan(b: Builder): void {
  const c = 0xb98545, z = 0x2e3236; for (const u of [-0.24, 0.24]) { b.rod('trim', V(u, -0.05, 0.22), V(u, 0.66, 0.24), 0.018, c, 5); b.rod('trim', V(u, -0.05, -0.24), V(u * 0.9, 0.86, -0.3), 0.018, c, 5); b.rod('trim', V(u, 0.66, 0.24), V(u * 1.05, 0.7, -0.26), 0.018, c, 5); }
  b.box('trim', -0.24, 0.24, 0.41, 0.46, -0.24, 0.23, z); b.snow(-0.22, 0.22, 0.46, -0.2, 0.22, 0.05); b.at(new THREE.Matrix4().makeRotationX(-0.13).setPosition(0, 0.46, -0.24), () => { b.box('trim', -0.22, 0.22, 0.02, 0.42, -0.02, 0.015, z); b.rod('trim', V(-0.24, 0.43, 0), V(0.24, 0.43, 0), 0.02, c, 5); });
}
export function cafetafel(b: Builder, seed: number): void {
  const r = rng(seed); b.cylinder('trim', 0, -0.05, 0.72, 0, 0.035, 0.03, 7, ZWART); b.cylinder('trim', 0, -0.05, 0.04, 0, 0.27, 0.2, 10, ZWART); b.cylinder('trim', 0, 0.72, 0.755, 0, 0.4, 0.4, 18, 0x4b2f20); b.cylinder('trim', 0, 0.715, 0.735, 0, 0.41, 0.41, 18, 0xb08a45, true);
  for (let i = 0; i < 3; i++) { const a = r() * 6.3, x = Math.cos(a) * 0.22, z = Math.sin(a) * 0.22; b.cylinder('trim', x, 0.755, 0.8, z, 0.03, 0.008, 7, 0xd8dde0); b.cylinder('trim', x, 0.8, 0.9, z, 0.03, 0.045, 8, i % 2 ? 0xb5651d : 0xe0a63a); b.cylinder('snow', x, 0.9, 0.925, z, 0.045, 0.04, 8); }
  b.cylinder('bulb', 0.05, 0.76, 0.84, -0.05, 0.035, 0.04, 8, 0xff7a4a);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5 + r() * 0.5; b.move(Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78, a + Math.PI + (r() - 0.5) * 0.5, () => rotan(b)); }
}
/** Stenen muurtje dat van de gevel af schuin naar beneden loopt. */
export function muurtje(b: Builder, L: number): void {
  const n = 6; for (let i = 0; i < n; i++) { const a = L * i / n, c = L * (i + 1) / n, h = 1.75 - 0.95 * i / (n - 1); b.box('brick', -0.16, 0.16, -0.4, h, a, c, 0xa98d74); b.box('trim', -0.18, 0.18, h, h + 0.06, a - 0.01, c + 0.01, 0x83705f); b.box('snow', -0.15, 0.15, h + 0.06, h + 0.15, a + 0.02, c); }
}
