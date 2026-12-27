// Shared helpers for the Groninger Museum island. The whole island lies on one grid that is turned 4.76 degrees,
// so everything is modelled in island coordinates (u = along the canal to the east, v = to the south).
import * as THREE from 'three';
import { Kit, rng } from './kit';
import type { MatName, P2, P3, Opening } from './kit';
import type { Landmark } from './types';

const OX = 240, OZ = 530, RY = 0.083, C = Math.cos(RY), S = Math.sin(RY);
/** The island is mirrored north-south around this line, the axis of the entrance. */
export const AXIS = -2.15;
export const mirror = (v: number): number => 2 * AXIS - v;
export const SNOW = 0xf4f8ff;

/** Local world metres to island coordinates. */
export const uv = (x: number, z: number): P2 => [(x - OX) * C - (z - OZ) * S, (x - OX) * S + (z - OZ) * C];
/** Island coordinates to local world metres. */
export const world = ([u, v]: P2): P2 => [OX + u * C + v * S, OZ - u * S + v * C];
export const rect = (u0: number, v0: number, u1: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export const collider = (ring: P2[], y0: number, y1: number) => ({ outer: ring.map(world), y0, y1 });
export const disc = (u: number, v: number, r: number, n = 10): P2[] =>
  Array.from({ length: n }, (_, i): P2 => [u + r * Math.sin((i * 2 * Math.PI) / n), v + r * Math.cos((i * 2 * Math.PI) / n)]);

/** Landmark around island point `c`, drawn in island coordinates. */
export function onIsland(l: Omit<Landmark, 'position' | 'rotationY' | 'build'>, c: P2, draw: () => THREE.Group): Landmark {
  const [x, z] = world(c);
  return {
    ...l, position: [x, 0, z], rotationY: RY,
    build: () => {
      const g = new THREE.Group(), inner = draw();
      g.name = l.id;
      inner.position.set(-c[0], 0, -c[1]);
      g.add(inner);
      return g;
    },
  };
}

/** Puts an own material on a kit slot that the model does not use itself (brick, tile). */
export function reskin(g: THREE.Group, skins: Record<string, THREE.Material>): THREE.Group {
  for (const o of g.children)
    for (const [slot, m] of Object.entries(skins)) if (o.name.endsWith(`-${slot}`)) (o as THREE.Mesh).material = m;
  return g;
}

/** Own texture covering `metres`; kit uvs run at one unit per two metres. */
function skin(name: string, px: number, metres: number, draw: (g: CanvasRenderingContext2D, s: number, r: () => number) => void,
  p: THREE.MeshStandardMaterialParameters = {}, bump = 0, y0 = 0): () => THREE.MeshStandardMaterial {
  let m: THREE.MeshStandardMaterial | undefined;
  return () => {
    if (m) return m;
    const c = document.createElement('canvas');
    c.width = c.height = px;
    draw(c.getContext('2d')!, px, rng(px + metres * 10));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(2 / metres, 2 / metres);
    t.offset.y = -y0 / metres;      // a seam lies at height y0
    m = new THREE.MeshStandardMaterial({ vertexColors: true, map: t, roughness: 0.75, ...p, ...(bump ? { bumpMap: t, bumpScale: bump } : {}) });
    m.name = name;
    return m;
  };
}

/** Turquoise plinth with the raised vertical drips. */
export const dripSkin = skin('museum-drip', 1024, 5, (g, s, r) => {
  g.fillStyle = '#e4e8e8';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 520; i++) {
    const x = r() * s, y = r() * s, n = 6 + r() * 16, light = r() > 0.55;
    g.lineCap = 'round';
    g.lineWidth = 2 + r() * 4;
    for (const [dx, col] of [[3, 'rgba(35,75,85,.42)'], [0, light ? '#ffffff' : '#ced9da']] as [number, string][]) {
      g.strokeStyle = col;
      for (const w of [0, -s]) {
        g.beginPath(); g.moveTo(x + dx + w, y);
        for (let k = 1; k < n; k++) g.lineTo(x + dx + w + Math.sin(k * 1.7 + i) * 4, y + k * 12);
        g.stroke();
      }
    }
  }
}, { roughness: 0.7 }, 1.2);

/** Gold laminate: wide sheets with thin seams and a faint difference between sheets. */
export const goldSkin = skin('museum-goud', 1024, 9.15, (g, s, r) => {
  const nx = 4, ny = 8;
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const v = 243 + r() * 12;
      g.fillStyle = `rgb(${v},${v - r() * 4},${v - r() * 12})`;
      g.fillRect((x * s) / nx, (y * s) / ny, s / nx + 1, s / ny + 1);
    }
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(90,50,0,.06)'; g.fillRect(r() * s, r() * s, 14, 1.5); }
  g.fillStyle = 'rgba(80,48,0,.5)';
  for (let y = 0; y < ny; y++) g.fillRect(0, (y * s) / ny, s, 2);
  for (let x = 0; x < nx; x++) g.fillRect((x * s) / nx, 0, 2, s);
}, { roughness: 0.42, metalness: 0.28 }, 0, 4.5);

/** Speckled facade sheets of the wings with small teal squares on the crossings. */
export const panelSkin = skin('museum-paneel', 1024, 2.767, (g, s, r) => {
  g.fillStyle = '#f0f0ec';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(70,80,75,.17)'; g.fillRect(r() * s, r() * s, 5, 5); }
  g.fillStyle = 'rgba(50,62,60,.55)';
  for (const k of [0, s / 2]) { g.fillRect(0, k, s, 7); g.fillRect(k, 0, 4, s); }
  for (const x of [s / 4, (3 * s) / 4])
    for (const y of [s / 4, (3 * s) / 4]) {
      g.fillStyle = '#4d9c96'; g.fillRect(x - 32, y - 32, 64, 64);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 32, y - 32, 64, 9);
    }
}, {}, 0, 4.5);

/** Blue, white and red mosaic chips of the entrance. */
export const mosaicSkin = skin('museum-mozaiek', 512, 1.6, (g, s, r) => {
  const n = 46, w = s / n, cols = ['#5d6fa8', '#8791b8', '#c9cfe2', '#3d4a86', '#a9b4cf', '#b9836f', '#6b7f9f', '#dcdfe8'];
  g.fillStyle = '#71758c'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x * w + 1, y * w + 1, w - 2, w - 2); }
});

/** Laminate of the east pavilion: a patchwork of slanted little sheets in turquoise, blue, white, orange, yellow and black. */
export const scaleSkin = skin('museum-schub', 1024, 5.4, (g, s, r) => {
  const nx = 8, ny = 8, w = s / nx, h = s / ny;
  const cols = ['#3f97a6', '#d9dfd8', '#2f62a8', '#58b0b4', '#d9743c', '#e4e6df', '#3a7fae', '#d8b13f', '#46a29f', '#c9523a', '#8fc4c6', '#24324a'];
  g.fillStyle = '#b9ccd0'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const c = cols[(x * 5 + y * 3 + ((x * y) % 3)) % cols.length], lean = (x + y) % 2 ? 0.16 : -0.16;
    for (const o of [0, -s, s]) {
      const a = x * w + o, b = y * h; if (a > s || a + w * 1.2 < 0) continue;
      const P: [number, number][] = [[0.06 + lean, 0.05], [0.94 + lean, 0.1], [0.94 - lean, 0.95], [0.06 - lean, 0.9]];
      g.fillStyle = 'rgba(18,30,42,.55)'; g.beginPath(); P.forEach(([u, v]) => g.lineTo(a + u * w + 5, b + v * h + 6)); g.fill();
      g.fillStyle = c; g.beginPath(); P.forEach(([u, v]) => g.lineTo(a + u * w, b + v * h)); g.fill();
      g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); for (const [u, v] of [P[0], P[1], [0.5, 0.45], P[3]]) g.lineTo(a + u * w, b + v * h); g.fill();
    }
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(r() * s, r() * s, 3, 3); }
}, { roughness: 0.5 });

/** Painted ship steel: weld seams, streaks and the torn black scribbles. */
export const steelSkin = skin('museum-staal', 1024, 12, (g, s, r) => {
  g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(60,30,20,.06)'; g.fillRect(r() * s, r() * s, 3, 20 + r() * 80); }
  g.fillStyle = 'rgba(60,25,20,.4)';
  for (const k of [0, s / 2]) { g.fillRect(k, 0, 2, s); g.fillRect(0, k, s, 2); }
  g.strokeStyle = '#17120f'; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    let x = s * (0.1 + 0.8 * r()), y = s * (0.05 + 0.4 * r()), a = r() * 6.3;
    for (let k = 0; k < 60; k++) {
      g.lineWidth = 3 + r() * 9; a += (r() - 0.5) * 0.7;
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9;
      if (r() > 0.18) { g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }
      x = nx; y = ny;
    }
  }
}, { roughness: 0.5, metalness: 0.1 });

let alu: THREE.MeshStandardMaterial | undefined;
/** Anodised aluminium; mostly rough so it stays bright without an environment map. */
export const aluSkin = (): THREE.MeshStandardMaterial =>
  (alu ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.3 }), { name: 'museum-aluminium' }));

const area = (r: P2[]): number => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** Ring ordered so that walls built along it face outwards, or into the hole. */
export const facing = (r: P2[], hole = false): P2[] => (area(r) > 0) === hole ? r : r.slice().reverse();

/** Ring moved outwards by `d` with sharp corners (negative: inwards). */
export function offset(ring: P2[], d: number): P2[] {
  const r = facing(ring), n = r.map((p, i): P2 => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
  return r.map((p, i): P2 => {
    const a = n[(i + r.length - 1) % r.length], b = n[i], f = d / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * f, p[1] + (a[1] + b[1]) * f];
  });
}

/** Calls `fn` for each edge in a frame with x along the edge and +z outwards. */
export function edges(k: Kit, ring: P2[], fn: (len: number, i: number, p: P2, q: P2) => void, hole = false): void {
  const r = facing(ring, hole);
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], du = q[0] - p[0], dv = q[1] - p[1];
    k.at(p[0], 0, p[1], Math.atan2(-dv, du), () => fn(Math.hypot(du, dv), i, p, q));
  });
}

/** Horizontal polygon with holes, seen from above. */
export function cap(k: Kit, mat: MatName, color: number, ring: P2[], y: number | ((p: P2) => number), holes: P2[][] = [], down = false): void {
  const v = (r: P2[]) => r.map((p) => new THREE.Vector2(p[0], p[1]));
  const o = v(ring), hs = holes.map(v), Y = typeof y === 'number' ? () => y : y;
  if (THREE.ShapeUtils.area(o) < 0) o.reverse();
  for (const h of hs) if (THREE.ShapeUtils.area(h) > 0) h.reverse();
  const all = [o, ...hs].flat(), at = (i: number): P3 => [all[i].x, Y([all[i].x, all[i].y]), all[i].y];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o, hs))
    if (down) k.tri(mat, color, at(a), at(b), at(c)); else k.tri(mat, color, at(a), at(c), at(b));
}

/** Four walls of a box in the island grid, each with its own openings (x runs left to right seen from outside). */
export function boxWalls(k: Kit, mat: MatName, color: number, [u0, v0, u1, v1]: [number, number, number, number], y0: number, y1: number,
  o: { s?: Opening[]; w?: Opening[]; n?: Opening[]; e?: Opening[]; skip?: string } = {}): void {
  const face = (key: 's' | 'w' | 'n' | 'e', u: number, v: number, ry: number, l: number) => {
    if (o.skip?.includes(key)) return;
    k.at(u, 0, v, ry, () => k.wall(mat, color, [[0, y0], [l, y0], [l, y1], [0, y1]], o[key]));
  };
  face('s', u0, v1, 0, u1 - u0); face('n', u1, v0, Math.PI, u1 - u0);
  face('w', u0, v0, -Math.PI / 2, v1 - v0); face('e', u1, v1, Math.PI / 2, v1 - v0);
}

/** Walls between two rings with the same number of corners, for battered and overhanging walls. */
export function loft(k: Kit, mat: MatName, color: number, lo: P2[], y0: number, hi: P2[], y1: number): void {
  const flip = area(lo) > 0, a = flip ? lo.slice().reverse() : lo, b = flip ? hi.slice().reverse() : hi;
  a.forEach((p, i) => {
    const j = (i + 1) % a.length, q = a[j], P = b[i], Q = b[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const d: P2 = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], along = (t: P2) => ((t[0] - p[0]) * d[0] + (t[1] - p[1]) * d[1]) / 2;
    k.quad(mat, color, [p[0], y0, p[1]], [q[0], y0, q[1]], [Q[0], y1, Q[1]], [P[0], y1, P[1]],
      [[0, y0 / 2], [l / 2, y0 / 2], [along(Q), y1 / 2], [along(P), y1 / 2]]);
  });
}

/** Flat convex steel plate with thickness; the first side is the one from which the corners run counter-clockwise. */
export function plate(k: Kit, mat: MatName, color: number, pts: P3[], t = 0.18, snow = 0): void {
  const V = pts.map((p) => new THREE.Vector3(...p)), n = new THREE.Vector3(), c = new THREE.Vector3();
  V.forEach((p, i) => { n.add(p.clone().cross(V[(i + 1) % V.length])); c.addScaledVector(p, 1 / V.length); });
  n.normalize();
  if (n.y < -0.01) { n.negate(); V.reverse(); }
  const back = V.map((p) => p.clone().addScaledVector(n, -t)), P = (v: THREE.Vector3): P3 => [v.x, v.y, v.z];
  const fan = (m: MatName, col: number, r: THREE.Vector3[]) => { for (let i = 1; i + 1 < r.length; i++) k.tri(m, col, P(r[0]), P(r[i]), P(r[i + 1])); };
  const rim = (m: MatName, col: number, lo: THREE.Vector3[], hi: THREE.Vector3[]) =>
    lo.forEach((p, i) => { const j = (i + 1) % lo.length; k.quad(m, col, P(p), P(lo[j]), P(hi[j]), P(hi[i])); });
  fan(mat, color, V); fan(mat, color, back.slice().reverse()); rim(mat, color, back, V);
  if (snow > 0) {
    const s = V.map((p) => p.clone().lerp(c, 1 - snow).addScaledVector(n, 0.01)), u = s.map((p) => p.clone().lerp(c, 0.03).add(new THREE.Vector3(0, 0.12, 0)));
    fan('snow', SNOW, u); rim('snow', SNOW, s, u);
  }
}

/** Railing of the forecourts: bays with a slightly arched handrail between posts of stacked discs. */
export function discRailing(k: Kit, line: P3[], posts = true): void {
  const rail = 0xa9b7c1, disc = 0x8fb0b4;
  const profile: P2[] = [[0.1, 0]];
  for (let i = 0; i < 5; i++) profile.push([0.17, 0.1 + i * 0.2], [0.08, 0.2 + i * 0.2]);
  profile.push([0, 1.16]);
  line.slice(1).forEach((b, i) => {
    const a = line[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / 2.7));
    const at = (f: number, h: number): P3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + h, a[2] + (b[2] - a[2]) * f];
    const ry = Math.atan2(a[2] - b[2], b[0] - a[0]);
    for (let j = 0; j < n; j++) {
      const top = (t: number) => 0.92 + 0.14 * Math.sin(Math.PI * t), seg = l / n > 2 ? 4 : 2, bars = Math.max(2, Math.round(l / n / 0.24));
      for (let s = 0; s < seg; s++) {
        const p = s / seg, q = (s + 1) / seg;
        k.bar('metal', rail, at((j + p) / n, top(p)), at((j + q) / n, top(q)), 0.055);
        k.bar('snow', SNOW, at((j + p) / n, top(p) + 0.045), at((j + q) / n, top(q) + 0.045), 0.06, 0.035);
      }
      k.bar('metal', rail, at(j / n, 0.12), at((j + 1) / n, 0.12), 0.045);
      for (let s = 1; s < bars; s++) {
        const [x, y, z] = at((j + s / bars) / n, 0.12);
        k.at(x, y, z, ry, () => k.box('metal', rail, 0, 0, 0, 0.022, top(s / bars) - 0.12, 0.022, 'tb'));
      }
    }
    if (posts) for (let j = 0; j <= n; j++) if (j > 0 || i === 0) { const [x, y, z] = at(j / n, 0); k.at(x, y, z, 0, () => k.lathe('plain', disc, profile, 6)); }
  });
}

/** Lamp post with the globe, standing on y. */
export function globeLamp(k: Kit, u: number, v: number, y: number, h = 3.4): void {
  k.cylinder('metal', 0xb4bdc6, u, y, v, 0.055, h, 6);
  k.cylinder('plain', 0xb08d4a, u, y + h - 0.05, v, 0.1, 0.1, 8);
  k.at(u, y + h + 0.24, v, 0, () => k.lathe('window-lit', 0xfff2d0, Array.from({ length: 7 }, (_, i): P2 => [0.22 * Math.sin((i * Math.PI) / 6), -0.22 * Math.cos((i * Math.PI) / 6)]), 10));
}
