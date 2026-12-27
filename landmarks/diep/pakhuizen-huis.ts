// Data-driven canal house: footprint, front wall with real openings, roof, cornice, stoop, hoists and signs.
import * as THREE from 'three';
import { Kit, rng } from './kit';
import type { MatName, Opening, P2, P3 } from './kit';
import type { Plot } from './pakhuizen-data';

export const SLATE = 0x3a424e, RED = 0xa5482f, WHITE = 0xefece2, SNOW = 0xf4f8ff, IRON = 0x24221f;

/** A row of equal openings: `y` above the pavement, `xs` centres measured from the middle of the facade. */
export interface Row extends Partial<Opening> { y: number; h: number; w: number; xs: number[]; casing?: number; crest?: number }

export interface Sign { text: string[]; w: number; h: number; color: string; bg?: string; m: THREE.Matrix4; align?: 'left' | 'right' }

export interface House {
  plot: Plot;
  eave: number; ridge: number;          // NAP, from the surface model
  wall: number; mat?: MatName; sideWall?: number;
  /** Inset of the roof top from the front, back and sides. Front 0 = gable. No roof = flat. */
  roof?: { f: number; b?: number; side?: number; front?: number; color?: number; back?: P2 };
  gable?: { peak?: number; shoulder?: number; flare?: number; cap?: number; coping?: number };
  cornice?: { h: number; color?: number; out?: number; brackets?: number; w?: number };
  frame?: number; bars?: number;
  rows: Row[];
  /** Openings in the side wall right (1) or left (-1) of the facade; xs from the middle of that wall. */
  side?: { e: 1 | -1; rows: Row[] };
  plinth?: { h: number; color: number };
  bands?: { y: number; h: number; color: number; out?: number; mat?: MatName }[];
  door?: { x: number; y: number; w: number; h: number; color: number; surround?: number; top?: number; rail?: boolean };
  chimney?: { x: number; z: number; h?: number; w?: number }[];
  dormer?: { x: number; w: number; h: number; color?: number; point?: boolean; sill?: number };
  anchors?: { y: number; xs: number[] }[];
  extra?: (k: Kit, h: number, signs: Sign[]) => void;
}

/** n centres, evenly spread with step `s` around `c`. */
export const even = (n: number, s: number, c = 0): number[] => Array.from({ length: n }, (_, i) => c + (i - (n - 1) / 2) * s);

function openings(rows: Row[], r: () => number, h: House): Opening[] {
  return rows.flatMap(({ xs, casing, crest, ...o }) => xs.map((x): Opening => ({
    frame: h.frame, ...o, x: x - o.w / 2, fill: o.fill ?? (r() < 0.45 ? 'lit' : 'dark'),
  })));
}

/** Flat frame on the wall around an opening, and an optional crest above it. */
function casings(k: Kit, rows: Row[]): void {
  for (const o of rows) for (const x of o.xs) {
    const w = o.w / 2, t = 0.11, z = 0.02;
    if (o.casing !== undefined) {
      const f = (x0: number, y0: number, x1: number, y1: number) => k.quad('plain', o.casing!, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
      f(x - w - t, o.y - 0.02, x - w, o.y + o.h + t); f(x + w, o.y - 0.02, x + w + t, o.y + o.h + t); f(x - w, o.y + o.h, x + w, o.y + o.h + t);
    }
    if (o.crest !== undefined) {
      const y = o.y + o.h + 0.12;
      k.box('plain', o.crest, x, y, 0.07, o.w + 0.4, 0.1, 0.14, 's');
      k.box('snow', SNOW, x, y + 0.1, 0.07, o.w + 0.36, 0.04, 0.13, 'sb');
      k.at(0, 0, 0.08, 0, () => k.tri('plain', o.crest!, [x - w - 0.1, y + 0.14, 0], [x + w + 0.1, y + 0.14, 0], [x, y + 0.46, 0]));
      for (const e of [-1, 1]) k.bar('plain', o.crest, [x + e * (w + 0.16), y + 0.16, 0.08], [x, y + 0.5, 0.08], 0.14, 0.07);
    }
  }
}

/** Side walls and flat top of a footprint, without the part that lies in the facade plane. */
function body(k: Kit, mat: MatName, color: number, ring: P2[], y0: number, y1: number, skip: number): void {
  let u = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > 0.02 && !(p[1] > -0.02 && q[1] > -0.02) && i !== skip)
      k.quad(mat, color, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]],
        [[u / 2, y0 / 2], [(u + l) / 2, y0 / 2], [(u + l) / 2, y1 / 2], [u / 2, y1 / 2]]);
    u += l;
  });
  const v = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) {
    const A = v[a], B = v[b], C = v[c], s = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
    const t: P3[] = [A, B, C].map((p) => [p.x, y1, p.y]);
    if (s > 0) k.tri('snow', SNOW, t[0], t[2], t[1]); else k.tri('snow', SNOW, t[0], t[1], t[2]);
  }
}

const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** One roof plane, eave a-b and top d-c, with a snow blanket that has a ragged lower edge. */
export function slope(k: Kit, color: number, a: P3, b: P3, c: P3, d: P3, r: () => number, bare = 0.24): void {
  const A = new THREE.Vector3(...a), ab = new THREE.Vector3(...b).sub(A), ad = new THREE.Vector3(...mix(d, c, 0.5)).sub(new THREE.Vector3(...mix(a, b, 0.5)));
  const l = ab.length(), s = ad.length();
  if (l < 0.3 || s < 0.2) return;
  const n = ab.clone().cross(ad).normalize().multiplyScalar(0.07);
  const top = Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]), m = (l - top) / 2;
  k.quad('tile', color, a, b, c, d, [[0, 0], [l / 2, 0], [(l - m) / 2, s / 2], [m / 2, s / 2]]);
  const up = (p: P3): P3 => [p[0] + n.x, p[1] + n.y, p[2] + n.z];
  const cells = Math.max(3, Math.min(14, Math.round(l / 1.1)));
  let t0 = bare * (0.6 + r() * 0.8);
  for (let i = 0; i < cells; i++) {
    const t1 = bare * (0.5 + r()), u = i / cells, v = (i + 1) / cells;
    const lo0 = mix(mix(a, b, u), mix(d, c, u), t0), lo1 = mix(mix(a, b, v), mix(d, c, v), t1);
    k.quad('snow', SNOW, up(lo0), up(lo1), up(mix(d, c, v)), up(mix(d, c, u)));
    k.quad('snow', 0xdfe8f4, lo0, lo1, up(lo1), up(lo0));
    t0 = t1;
  }
}

function chimney(k: Kit, x: number, y: number, z: number, w: number, h: number): void {
  k.box('brick', 0x6d4438, x, y, z, w, h, w * 0.8, 'tb');
  // The splayed cap that is typical of Groningen.
  k.at(x, y + h, z, Math.PI / 4, () => k.lathe('plain', 0x3b3532, [[w * 0.62, 0], [w * 0.95, 0.28], [w * 0.95, 0.36], [0, 0.36]], 4));
  k.box('snow', SNOW, x, y + h + 0.36, z, w * 1.25, 0.1, w * 1.25, 'b');
}

/** Hoist beam under a small hood, sticking out of the gable. */
export function hoist(k: Kit, x: number, y: number, o: { color?: number; w?: number; out?: number } = {}): void {
  const c = o.color ?? 0x2b2f2c, w = o.w ?? 0.8, d = o.out ?? 1.1;
  k.box('plain', c, x, y - 0.12, d / 2, 0.18, 0.24, d, 's');
  k.box('plain', c, x, y + 0.12, d * 0.42, w, 0.5, d * 0.84, 's');
  k.box('snow', SNOW, x, y + 0.62, d * 0.42, w * 0.96, 0.12, d * 0.8, 's');
  k.box('metal', IRON, x, y - 0.5, d - 0.12, 0.05, 0.4, 0.05, 'b');
}

/** Loading door from floor `y` with a solid lower panel and a rail, as in the converted warehouses. */
export function loading(k: Kit, x: number, y: number, w: number, panel: number, blocks?: { color: number; h: number }): void {
  k.box('plain', panel, x, y, 0.04, w + 0.08, 0.75, 0.08, 's');
  k.box('metal', IRON, x, y + 1.02, 0.06, w + 0.08, 0.05, 0.05, 's');
  k.box('snow', SNOW, x, y + 1.07, 0.06, w + 0.08, 0.04, 0.06, 'sb');
  if (blocks) for (const e of [-1, 1]) for (const f of [0.05, 0.42, 0.78])
    k.box('plain', blocks.color, x + e * (w / 2 + 0.11), y + blocks.h * f, 0.012, 0.22, 0.2, 0.024, 's');
}

export function buildHouse(k: Kit, h: House, seed: number, signs: Sign[]): void {
  const p = h.plot, g = p.ground, w = p.w, e = h.eave - g, top = h.ridge - g, r = rng(seed), mat = h.mat ?? 'brick', side = h.sideWall ?? h.wall;
  const y0 = -0.5, L = -w / 2, R = w / 2, G = h.gable;
  // Facade.
  const peak = G?.peak ?? top + 0.3, sh = G?.shoulder ?? e, cap = G?.cap ?? 0.5, fl = G?.flare ?? 0;
  const line: P2[] = [[L, y0], [R, y0], [R, sh]];
  if (G) {
    if (fl) line.push([R - fl, sh], [R - fl - 0.28, sh + 0.45]);
    line.push([cap / 2, peak - 0.35], [cap / 2, peak], [-cap / 2, peak], [-cap / 2, peak - 0.35]);
    if (fl) line.push([L + fl + 0.28, sh + 0.45], [L + fl, sh]);
  }
  line.push([L, sh]);
  const rows = [...h.rows], D = h.door;
  if (D) {
    rows.push({ y: D.y, h: D.h, w: D.w, xs: [D.x], fill: 'door', color: D.color, sill: null, depth: 0.22 });
    if (D.top) rows.push({ y: D.y + D.h + 0.08, h: D.top, w: D.w, xs: [D.x], fill: 'lit', cols: 1, rows: 1, sill: null });
  }
  k.wall(mat, h.wall, line, openings(rows, r, h));
  casings(k, h.rows);
  if (G) for (const s of [-1, 1]) {
    // Coping: covers the joint between gable and roof.
    const a: P3 = [s * (R - (fl ? fl + 0.28 : 0)), sh + (fl ? 0.45 : 0), -0.14], b: P3 = [s * cap / 2, peak - 0.35, -0.14];
    k.bar('plain', G.coping ?? h.wall, a, b, 0.42, 0.26);
    k.bar('snow', SNOW, [a[0], a[1] + 0.09, a[2]], [b[0], b[1] + 0.09, b[2]], 0.38, 0.1);
    if (fl) k.box('snow', SNOW, s * (R - fl / 2), sh, -0.14, fl, 0.12, 0.4);
  }
  if (G) { k.box('plain', G.coping ?? h.wall, 0, peak, -0.14, cap + 0.16, 0.14, 0.5); k.box('snow', SNOW, 0, peak + 0.14, -0.14, cap + 0.1, 0.12, 0.44, 'b'); }

  // Body: main block to the eaves, a lower part behind it.
  let skip = -1;
  if (h.side) {
    // The neighbouring edge of the facade is replaced by a wall with windows.
    skip = h.side.e > 0 ? 0 : p.main.length - 2;
    const a = p.main[skip], b = p.main[skip + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    k.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
      k.wall(mat, side, [[-l / 2, y0], [l / 2, y0], [l / 2, e], [-l / 2, e]], openings(h.side!.rows, r, h));
      casings(k, h.side!.rows);
    });
  }
  body(k, mat, side, p.main, y0, e, skip);
  if (p.annex && p.annexTop) body(k, 'brick', 0x7a5446, p.annex, y0, p.annexTop - g, -1);

  // Roof: a quadrilateral that follows the side walls, with its top set in from the edges.
  const q = h.roof, back = q?.back ?? p.back;
  const at = (u: number, v: number, y: number): P3 => [(L + (back[0] - L) * v) * (1 - u) + (R + (back[1] - R) * v) * u, y, -p.d * v];
  if (q) {
    const f = q.f / p.d, b = 1 - (q.b ?? 0) / p.d, s = (q.side ?? w / 2 - 0.06) / w, c = q.color ?? RED;
    const FL = at(0, 0, e), FR = at(1, 0, e), BR = at(1, 1, e), BL = at(0, 1, e);
    const fl2 = at(s, f, top), fr = at(1 - s, f, top), br = at(1 - s, b, top), bl = at(s, b, top);
    if (q.f > 0) {
      slope(k, q.front ?? SLATE, FL, FR, fr, fl2, r, 0.3);
      // Lead on the hips.
      for (const [a, t] of [[FL, fl2], [FR, fr]]) k.bar('plain', 0xaeb6bf, [a[0], a[1] + 0.1, a[2]], [t[0], t[1] + 0.12, t[2]], 0.16, 0.12);
    }
    slope(k, c, FR, BR, br, fr, r);
    slope(k, c, BL, FL, fl2, bl, r);
    if (q.b) slope(k, c, BR, BL, bl, br, r); else k.quad('brick', side, BR, BL, bl, br);
    k.quad('snow', SNOW, [fl2[0], top + 0.07, fl2[2]], [fr[0], top + 0.07, fr[2]], [br[0], top + 0.07, br[2]], [bl[0], top + 0.07, bl[2]]);
  }
  for (const c of h.chimney ?? []) chimney(k, c.x, (q ? top : e) - 0.5, c.z, c.w ?? 0.9, c.h ?? 1.5);
  if (h.dormer) {
    const m = h.dormer, y = e + (m.sill ?? 0.1), c = m.color ?? WHITE, z = -0.25;
    k.at(m.x, y, z, 0, () => {
      const o: P2[] = [[-m.w / 2, 0], [m.w / 2, 0], [m.w / 2, m.h], ...(m.point ? [[0, m.h + m.w * 0.55] as P2] : []), [-m.w / 2, m.h]];
      k.wall('plain', c, o, [{ x: -m.w / 2 + 0.2, y: 0.15, w: m.w - 0.4, h: m.h - 0.35, fill: r() < 0.6 ? 'lit' : 'dark', depth: 0.08, sill: null, cols: 2, rows: 2 }]);
      k.box('plain', SLATE, 0, 0, -1.2, m.w, m.h, 2.4, 'nbts');
      if (m.point) for (const s of [-1, 1]) {
        k.bar('snow', SNOW, [s * (m.w / 2 + 0.12), m.h + 0.05, -1.1], [0, m.h + m.w * 0.55 + 0.12, -1.1], 2.5, 0.12);
        k.bar('plain', c, [s * (m.w / 2 + 0.12), m.h - 0.04, 0.1], [0, m.h + m.w * 0.55 + 0.02, 0.1], 0.2, 0.14);
      } else { k.box('plain', c, 0, m.h, -1.1, m.w + 0.3, 0.14, 2.6); k.snow(0, m.h + 0.14, -1.1, m.w + 0.3, 2.6, 0.16); }
    });
  }

  // Trim.
  if (h.plinth) k.box('plain', h.plinth.color, 0, y0, 0.03, w, h.plinth.h - y0, 0.06, 'sb');
  for (const b of h.bands ?? []) {
    const o = b.out ?? 0.06;
    k.box(b.mat ?? 'plain', b.color, 0, b.y, o / 2, w, b.h, o, 's');
    if (o > 0.09) k.box('snow', SNOW, 0, b.y + b.h, o / 2, w, 0.05, o, 'sb');
  }
  const C = h.cornice;
  if (C) {
    const c = C.color ?? WHITE, out = C.out ?? 0.42, cw = C.w ?? w;
    k.box('plain', c, 0, e - C.h, 0.04, cw, C.h, 0.08, 's');
    k.box('plain', c, 0, e - C.h, 0.09, cw, 0.09, 0.18, 's');
    k.box('plain', c, 0, e - 0.26, out / 3, cw, 0.12, out * 0.67, 's');
    k.box('plain', c, 0, e - 0.14, out / 2, cw + 0.06, 0.18, out, 's');
    k.box('snow', SNOW, 0, e + 0.04, out / 2, cw + 0.04, 0.11, out * 0.95, 's');
    if (C.brackets) for (const x of even(C.brackets, (cw - 0.5) / (C.brackets - 1))) k.box('plain', c, x, e - Math.min(C.h, 0.75), out * 0.34, 0.2, Math.min(C.h, 0.75) - 0.24, out * 0.68, 's');
  }
  for (const a of h.anchors ?? []) for (const x of a.xs) k.box('metal', IRON, x, a.y, 0.025, 0.06, 0.62, 0.05, 's');
  if (D) {
    const H = D.y + D.h + (D.top ? D.top + 0.12 : 0);
    if (D.surround !== undefined) {
      for (const s of [-1, 1]) k.box('plain', D.surround, D.x + s * (D.w / 2 + 0.14), D.y, 0.07, 0.28, H - D.y, 0.14, 's');
      k.box('plain', D.surround, D.x, H, 0.08, D.w + 0.62, 0.32, 0.16, 's');
      k.box('plain', D.surround, D.x, H + 0.32, 0.15, D.w + 0.86, 0.1, 0.3, 's');
      k.box('snow', SNOW, D.x, H + 0.42, 0.15, D.w + 0.82, 0.08, 0.28, 'sb');
    }
    // Panels and a knob, so the door is not a flat plate.
    const dark = new THREE.Color(D.color).multiplyScalar(0.72).getHex();
    for (const s of [-1, 1]) for (const [f, u] of [[0.08, 0.34], [0.5, 0.4]]) k.box('plain', dark, D.x + s * D.w * 0.23, D.y + D.h * f, -0.205, D.w * 0.32, D.h * u, 0.03, 's');
    k.box('metal', 0xc9a227, D.x + D.w * 0.36, D.y + 1.05, -0.17, 0.07, 0.07, 0.08, 's');
    const n = Math.round(D.y / 0.19), rise = D.y / Math.max(1, n), sw = D.w + 0.7;
    for (let i = 0; i < n; i++) {
      const z = i === n - 1 ? 0.9 : 0.9 + (n - 1 - i) * 0.28;
      k.box('plain', 0x7d8084, D.x, i ? i * rise : -0.3, z / 2, sw, i ? rise : rise + 0.3, z, 'sb');
      k.box('snow', SNOW, D.x, (i + 1) * rise, z - (i === n - 1 ? 0.4 : 0.13), sw - 0.06, 0.035, i === n - 1 ? 0.8 : 0.24, 'sb');
    }
    if (n > 2 && D.rail !== false) {
      const z = 0.86 + (n - 1) * 0.28;
      for (const s of [-1, 1]) {
        const x = D.x + s * (sw / 2 - 0.05);
        k.railing([[x, D.y, 0.05], [x, D.y, 0.86], [x, 0.1, z]], { h: 0.95, step: 0.45, rails: 2, t: 0.035, color: IRON });
      }
    }
  }
  h.extra?.(k, e, signs);
}

/** Queue lettering at the current frame, centred on x, y. All signs of a landmark share one texture and one draw call. */
export function sign(k: Kit, signs: Sign[], text: string | string[], x: number, y: number, z: number, w: number, h: number, color = '#f3efe4', bg?: string, align?: 'left' | 'right'): void {
  signs.push({ text: typeof text === 'string' ? [text] : text, w, h, color, bg, align, m: k.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)) });
}

export function signMesh(signs: Sign[]): THREE.Mesh {
  const S = 512, c = document.createElement('canvas'), pos: number[] = [], uv: number[] = [], nor: number[] = [];
  // Row heights follow the proportions of each sign, so letters are not stretched.
  const hs = signs.map((s) => Math.min(S, Math.ceil((S * s.h) / s.w))), H = hs.reduce((a, b) => a + b + 4, 0);
  c.width = S; c.height = THREE.MathUtils.ceilPowerOfTwo(H);
  const g = c.getContext('2d')!;
  let y = 0;
  signs.forEach((s, i) => {
    if (s.bg) { g.fillStyle = s.bg; g.fillRect(0, y, S, hs[i]); }
    g.fillStyle = s.color; g.textBaseline = 'middle'; g.textAlign = s.align ?? 'center';
    const lh = hs[i] / s.text.length;
    s.text.forEach((t, n) => {
      g.font = `bold ${Math.floor(lh * 0.86)}px "Arial Narrow", Arial, sans-serif`;
      g.fillText(t, s.align === 'right' ? S - 10 : s.align === 'left' ? 10 : S / 2, y + lh * (n + 0.54), S - 20);
    });
    const a = 1 - y / c.height, b = 1 - (y + hs[i]) / c.height, q: [number, number, number, number][] = [[-1, -1, 0, b], [1, -1, 1, b], [1, 1, 1, a], [-1, 1, 0, a]];
    const n = new THREE.Vector3(0, 0, 1).transformDirection(s.m);
    for (const j of [0, 1, 2, 0, 2, 3]) {
      const v = new THREE.Vector3((q[j][0] * s.w) / 2, (q[j][1] * s.h) / 2, 0).applyMatrix4(s.m);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(q[j][2], q[j][3]);
    }
    y += hs[i] + 4;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.35, roughness: 0.8 }));
  m.name = 'lettering';
  return m;
}
