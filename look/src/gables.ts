// Gevels met karakter: trap-, klok-, hals- en tuitgevels boven de goot, hijsbalken en luiken aan de straatkant.
// Werkt op de gebakken muurtegels: een vlakke bovenrand op goothoogte van een smal pand krijgt een topgevel.
import * as THREE from 'three';
import { createTrimMaterial, Frame, TrimBuilder, WallBuilder } from './facade-geometry';
import { trait, wallLayout } from './facade-traits';

type P2 = [number, number];
/** Kijkt de gevel met dit midden en deze richting op een straat uit? 0 = nee. */
export type StreetInFront = (x: number, z: number, nx: number, nz: number) => number;
interface Edge { seed: number; y: number; base: number; top: number; len: number; nx: number; nz: number; d: number; a: number; b: number; uA: number; uB: number; col: THREE.Color }

const col = (h: string) => new THREE.Color(h);
const SAND = col('#cfc3a4'), WOOD = col('#3b2a1c'), IRON = col('#1c1d1f'), GLASS = col('#0d1118'), WHITE = col('#d9d4c6');
const SHUTTERS = ['#1d4a33', '#182a45', '#5a1f1c', '#23503f'].map(col);

/** Omtrek boven de goot, van rechts naar links (x in 0..w, hoogte boven de goot). */
function outline(kind: number, w: number): { pts: P2[]; apex: number } {
  const c = w / 2;
  if (kind === 0) { // trapgevel
    const n = w < 5 ? 3 : 4, sw = (c - 0.4) / n, sh = Math.min(0.62, (w * 0.5) / n), p: P2[] = [[w, 0], [w, 0.3]];
    for (let i = 1; i <= n; i++) p.push([w - sw * i, 0.3 + sh * (i - 1)], [w - sw * i, 0.3 + sh * i]);
    return { pts: [...p, ...p.slice().reverse().map(([x, y]): P2 => [w - x, y])], apex: 0.3 + sh * n };
  }
  if (kind === 1) { // klokgevel: holle voet, bolle kruin
    const h = Math.min(2.5, w * 0.5), half: P2[] = [[w, 0], [w, 0.25]];
    for (let i = 1; i <= 6; i++) { const t = i / 6; half.push([w - (w * 0.22) * Math.sin((t * Math.PI) / 2), 0.25 + h * 0.6 * t * t]); }
    for (let i = 1; i <= 7; i++) { const a = (i / 7) * (Math.PI / 2); half.push([c + (w * 0.28) * Math.cos(a), 0.25 + h * 0.6 + h * 0.4 * Math.sin(a)]); }
    return { pts: [...half, ...half.slice(0, -1).reverse().map(([x, y]): P2 => [w - x, y])], apex: 0.25 + h };
  }
  if (kind === 2) { // halsgevel
    const nw = w * 0.22, h = Math.min(2.4, w * 0.48);
    return { pts: [[w, 0], [w, 0.25], [c + nw + 0.35, 0.35], [c + nw, 0.75], [c + nw, h], [c, h + 0.55], [c - nw, h], [c - nw, 0.75], [c - nw - 0.35, 0.35], [0, 0.25], [0, 0]], apex: h + 0.55 };
  }
  const h = Math.min(2.6, w * 0.5); // tuitgevel
  return { pts: [[w, 0], [w, 0.3], [c + 0.35, h], [c + 0.35, h + 0.45], [c - 0.35, h + 0.45], [c - 0.35, h], [0, 0.3], [0, 0]], apex: h + 0.45 };
}

/** Alle vlakke bovenranden op goothoogte, aaneengeplakt per gevel. */
function eaves(wall: THREE.Mesh): Edge[] {
  const g = wall.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), uv = g.getAttribute('uv'), top = g.getAttribute('aTop'), seed = g.getAttribute('aSeed'), len = g.getAttribute('aLen'), C = g.getAttribute('color'), idx = g.index;
  if (!uv || !top || !seed || !len || !N) return [];
  const found = new Map<string, Edge[]>(), n = idx ? idx.count : P.count;
  for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) {
    const at = (k: number) => (idx ? idx.getX(t + k) : t + k), a = at(e), b = at((e + 1) % 3), c = at((e + 2) % 3), H = top.getX(a);
    if (Math.abs(uv.getY(a) - H) > 0.03 || Math.abs(uv.getY(b) - H) > 0.03 || uv.getY(c) > H - 0.3) continue;
    const l = Math.hypot(N.getX(a), N.getZ(a)) || 1, nx = N.getX(a) / l, nz = N.getZ(a) / l, tx = nz, tz = -nx;
    const sa = P.getX(a) * tx + P.getZ(a) * tz, sb = P.getX(b) * tx + P.getZ(b) * tz, [i, j] = sa < sb ? [a, b] : [b, a], d = P.getX(a) * nx + P.getZ(a) * nz;
    const key = `${Math.round(seed.getX(a) * 1e5)},${Math.round(P.getY(a) * 10)},${Math.round(d * 4)},${Math.round(Math.atan2(nz, nx) * 12)}`;
    const edge: Edge = { seed: seed.getX(a), y: P.getY(a), base: P.getY(a) - uv.getY(a), top: H, len: len.getX(a), nx, nz, d, a: Math.min(sa, sb), b: Math.max(sa, sb), uA: uv.getX(i), uB: uv.getX(j), col: C ? new THREE.Color(C.getX(a), C.getY(a), C.getZ(a)) : col('#6e3528') };
    const list = found.get(key); if (list) list.push(edge); else found.set(key, [edge]);
  }
  const out: Edge[] = [];
  for (const list of found.values()) {
    list.sort((p, q) => p.a - q.a); let now = { ...list[0] };
    for (const e of list.slice(1)) { if (e.a <= now.b + 0.05) { if (e.b > now.b) { now.b = e.b; now.uB = e.uB; } } else { out.push(now); now = { ...e }; } }
    out.push(now);
  }
  return out;
}

let sharedTrim: THREE.Material | undefined;

export function gables(walls: THREE.Mesh[], wallMaterial: THREE.Material, street: StreetInFront) {
  const object = new THREE.Group(); object.name = 'topgevels'; const trim = (sharedTrim ??= createTrimMaterial());
  for (const wall of walls) {
    const W = new WallBuilder(), b = new TrimBuilder();
    for (const e of eaves(wall)) {
      const w = e.b - e.a, H = e.top, tx = e.nz, tz = -e.nx, x0 = tx * e.a + e.nx * e.d, z0 = tz * e.a + e.nz * e.d, x1 = x0 + tx * w, z1 = z0 + tz * w;
      if (w < 1.5 || H < 4.5 || !street((x0 + x1) / 2, (z0 + z1) / 2, e.nx, e.nz)) continue;
      const l = wallLayout(e.seed, H, e.len), f = new Frame(x0, z0, x1, z1, e.base);
      // uv.x loopt op de gebakken muren van rechts naar links.
      const xOf = (u: number) => e.uA - u;
      if (l.kind === 'huis' && !l.shop && trait(e.seed, 2) < 0.4 && !(e.len > 7 && (e.seed * 17.7 + e.len * 0.391) % 1 < 0.22)) { // luiken
        const green = SHUTTERS[Math.floor(trait(e.seed, 6) * SHUTTERS.length)];
        for (const q of l.windows) {
          const x = xOf(q.x), side = q.w / 2 + 0.06; if (q.storey !== 0 || l.bayWidth - q.w < 0.72 || x - q.w / 2 - 0.34 < 0 || x + q.w / 2 + 0.34 > w) continue;
          for (const s of [-1, 1]) { const a = x + s * side, c = x + s * (side + 0.28), lo = Math.min(a, c), hi = Math.max(a, c); b.box(f, lo, hi, q.y, q.y + q.h, 0, 0.045, green); for (const y of [0.18, q.h - 0.22]) b.box(f, lo, hi, q.y + y, q.y + y + 0.05, 0.045, 0.06, IRON); b.box(f, lo + 0.07, hi - 0.07, q.y + q.h * 0.55, q.y + q.h * 0.55 + 0.14, 0.045, 0.055, WHITE); }
        }
      }
      if (w < 3.2 || w > 8.8 || H > 13 || l.kind === 'modern' || trait(e.seed, 3) > 0.75) continue;
      const kind = Math.floor(trait(e.seed, 5) * 4), { pts, apex } = outline(kind, w), y = e.y - e.base, depth = 0.26;
      const shape: P2[] = pts.map(([x, h]) => [x, y + h]), from = W.uv.length;
      W.face(f, shape, e.seed, H, e.len, e.col, 0.012);
      for (let i = from; i < W.uv.length; i += 2) W.uv[i] = xOf(W.uv[i]);
      const back = e.col.clone().multiplyScalar(0.75); b.shape(f, shape, -depth, back, true);
      for (let k = 0; k < shape.length - 1; k++) {
        const [xa, ya] = shape[k], [xb, yb] = shape[k + 1], L = Math.hypot(xb - xa, yb - ya); if (L < 0.01) continue;
        b.quad(f.at(xa, ya, 0.012), f.at(xa, ya, -depth), f.at(xb, yb, -depth), f.at(xb, yb, 0.012), back);
        // Zandstenen afdekking op alles wat niet loodrecht staat; daar blijft de sneeuw op liggen.
        const ux = (xb - xa) / L, uy = (yb - ya) / L, ox = uy, oy = -ux; if (Math.abs(ux) < 0.1) continue;
        const Q = (s: number, h: number, z: number) => f.at(xa + ux * s + ox * h, ya + uy * s + oy * h, z), s0 = -0.04, s1 = L + 0.04, q = 0.1, zf = 0.09, zb = -depth - 0.04;
        b.quad(Q(s1, 0, zf), Q(s0, 0, zf), Q(s0, q, zf), Q(s1, q, zf), SAND); b.quad(Q(s1, q, zf), Q(s0, q, zf), Q(s0, q, zb), Q(s1, q, zb), SAND); b.quad(Q(s0, 0, zf), Q(s1, 0, zf), Q(s1, 0, zb), Q(s0, 0, zb), SAND);
      }
      // Zolderraampje of -luik met een stenen omlijsting.
      const cx = w / 2, win = Math.min(0.42, w * 0.09), y0 = y + 0.35, y1 = y0 + Math.min(0.85, apex * 0.42);
      b.box(f, cx - win - 0.07, cx + win + 0.07, y0 - 0.07, y1 + 0.07, 0, 0.05, SAND); b.box(f, cx - win, cx + win, y0, y1, 0.05, 0.062, GLASS); b.box(f, cx - 0.018, cx + 0.018, y0, y1, 0.062, 0.075, WHITE); b.box(f, cx - win, cx + win, (y0 + y1) / 2 - 0.016, (y0 + y1) / 2 + 0.016, 0.062, 0.075, WHITE);
      if (l.kind === 'pakhuis' || trait(e.seed, 7) < 0.55) { // hijsbalk met katrol en touw
        const hy = Math.min(y + apex - 0.32, y1 + 0.42);
        b.box(f, cx - 0.07, cx + 0.07, hy - 0.08, hy + 0.08, 0, 0.78, WOOD, true); b.box(f, cx - 0.035, cx + 0.035, hy - 0.2, hy - 0.08, 0.62, 0.7, IRON, true); b.box(f, cx - 0.01, cx + 0.01, hy - 0.75, hy - 0.2, 0.65, 0.67, col('#8a7350'), true);
      }
    }
    for (const [geo, mat] of [[W.p.length ? W.build() : null, wallMaterial], [b.p.length ? b.build() : null, trim]] as const) if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; object.add(m); }
  }
  return {
    object,
    update() {},
    dispose() {
      for (const child of object.children) { const m = child as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }
      object.clear();
    },
  };
}
