// Builds the pub: everything is merged per material, and the light of all lamps is worked out once and kept in the vertex colours.
// So a room full of lamps, bottles and chairs costs about ten draw calls and not a single lamp while playing.
import * as THREE from 'three';
import type { XZ } from '../contract';
import { ART, atlas, boards, grain, lane, stucco, type Piece } from './art';
import { BAR, BAR_H, BARREL, BLOCKS, DOORWAY, H, L, PILLAR, SCREEN, SIDE, STOOLS, STOOL_X, TABLES, W, WIN, WINDOWS } from './plan';

type V3 = [number, number, number];
type Slot = 'plaster' | 'wood' | 'gloss' | 'brass' | 'floor' | 'art' | 'mirror' | 'glass' | 'glow' | 'view';
interface Bucket { p: number[]; n: number[]; u: number[]; c: number[] }
interface Lamp { at: V3; color: THREE.Color; power: number }

const LIN = (c: THREE.ColorRepresentation) => new THREE.Color(c);
const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const ORANGE = '#c08c42', OCHRE = '#9a6a30', PANEL = '#545a48', DARK = '#33261b', OAK = '#5d3a20', RED = '#7e2a1f', CURTAIN = '#3f7462';
const WARM = LIN('#ffe0b6'), AMBER = LIN('#ffc67c'), PINK = LIN('#ffe4d2'), CANDLE = LIN('#ff3a20'), DUSK = LIN('#7fa0e0');

/** Leaves out the triangles without a surface, such as those in the tip of a turned shape. */
const whole = (g: THREE.BufferGeometry) => {
  const p = g.attributes.position, i = g.index!, keep: number[] = [], same = (a: number, b: number) => Math.abs(p.getX(a) - p.getX(b)) + Math.abs(p.getY(a) - p.getY(b)) + Math.abs(p.getZ(a) - p.getZ(b)) < 1e-5;
  for (let k = 0; k < i.count; k += 3) { const [a, b, c] = [i.getX(k), i.getX(k + 1), i.getX(k + 2)]; if (!same(a, b) && !same(b, c) && !same(a, c)) keep.push(a, b, c); }
  g.setIndex(keep); return g;
};

export interface Built { object: THREE.Group; environment: THREE.Texture; flames: THREE.Mesh; dispose(): void }

export async function build(renderer: THREE.WebGLRenderer, breathe: () => Promise<void>): Promise<Built> {
  const R = random(41), by = new Map<Slot, Bucket>(), lamps: Lamp[] = [];
  const bucket = (s: Slot) => { let b = by.get(s); if (!b) by.set(s, (b = { p: [], n: [], u: [], c: [] })); return b; };
  const C = new THREE.Color(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), M = new THREE.Matrix4();

  // ---- shapes
  /** Turned away from the room and flat against a wall or the floor: nobody ever sees it. */
  const hidden = (p: V3[], n: V3) => p.every((q) => (n[0] > 0.9 && q[0] > W - 0.03) || (n[0] < -0.9 && q[0] < 0.03 - W && q[0] > -W - 0.01) || (n[2] < -0.9 && q[2] < 0.05 - L) || (n[2] > 0.9 && q[2] > -0.03 && q[2] < 0.01) || (n[1] < -0.9 && q[1] < 0.72));
  const tri = (s: Slot, c: THREE.Color, pts: V3[], ns: V3[], uv: XZ[]) => { if (hidden(pts, ns[0])) return; const b = bucket(s); for (let i = 0; i < 3; i++) { b.p.push(...pts[i]); b.n.push(...ns[i]); b.u.push(...uv[i]); b.c.push(c.r, c.g, c.b); } };
  /** A rectangle from corner o along u and v (counter-clockwise from the side it is seen from), cut into pieces so that the light can vary. */
  const sheet = (s: Slot, c: THREE.ColorRepresentation, o: V3, u: V3, v: V3, w: number, h: number, step = 9, uv?: [number, number, number, number]) => {
    const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], a = Math.ceil(w / step), b = Math.ceil(h / step), k = LIN(c);
    const at = (i: number, j: number): V3 => { const x = (i / a) * w, y = (j / b) * h; return [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y, o[2] + u[2] * x + v[2] * y]; };
    const t = (i: number, j: number): XZ => (uv ? [uv[0] + (uv[2] - uv[0]) * (i / a), uv[1] + (uv[3] - uv[1]) * (j / b)] : [(i / a) * w, (j / b) * h]);
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const q: XZ[] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; for (const f of [[0, 1, 2], [0, 2, 3]]) tri(s, k, f.map((m) => at(...q[m])), [n, n, n], f.map((m) => t(...q[m]))); }
  };
  /** Box around (x, y, z), turned by ry. */
  const box = (s: Slot, c: THREE.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, step = 9, bottom = false) => {
    const cs = Math.cos(ry), sn = Math.sin(ry), P = (a: number, b: number, e: number): V3 => [x + a * cs + e * sn, y + b, z - a * sn + e * cs], X: V3 = [cs, 0, -sn], Z: V3 = [sn, 0, cs], Y: V3 = [0, 1, 0], m = (q: V3): V3 => [-q[0], -q[1], -q[2]];
    const [i, j, k] = [w / 2, h / 2, d / 2];
    sheet(s, c, P(-i, -j, k), X, Y, w, h, step); sheet(s, c, P(i, -j, -k), m(X), Y, w, h, step); sheet(s, c, P(i, -j, k), m(Z), Y, d, h, step); sheet(s, c, P(-i, -j, -k), Z, Y, d, h, step); sheet(s, c, P(-i, j, k), X, m(Z), w, d, step); if (bottom || y - j > 1.5) sheet(s, c, P(-i, -j, -k), X, Z, w, d, step);
  };
  const add = (s: Slot, c: THREE.ColorRepresentation, g: THREE.BufferGeometry, m: THREE.Matrix4, k = 1) => {
    const f = g.index ? whole(g).toNonIndexed() : g, p = f.attributes.position, n = f.attributes.normal, t = f.attributes.uv, b = bucket(s), q = LIN(c).multiplyScalar(k), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { va.fromBufferAttribute(p, i).applyMatrix4(m); vb.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); b.p.push(va.x, va.y, va.z); b.n.push(vb.x, vb.y, vb.z); b.u.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0); b.c.push(q.r, q.g, q.b); }
  };
  const at = (x: number, y: number, z: number, ry = 0, sx = 1, sy = sx, sz = sx) => M.clone().makeRotationY(ry).scale(vc.set(sx, sy, sz)).setPosition(x, y, z);
  const turned = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const pole = (s: Slot, c: THREE.ColorRepresentation, a: V3, b: V3, r: number, seg = 6) => { va.set(...a); vb.set(...b); const d = vb.clone().sub(va), l = d.length(), m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)); add(s, c, new THREE.CylinderGeometry(r, r, l, seg, 1, true), m); };
  const art = (p: Piece, x: number, y: number, z: number, ry: number, w: number, h: number, frame?: THREE.ColorRepresentation, t = 0.05) => {
    const cs = Math.cos(ry), sn = Math.sin(ry), [a, b, c, d] = ART[p], o: V3 = [x - (cs * w) / 2 + sn * 0.024, y - h / 2, z + (sn * w) / 2 + cs * 0.024]; sheet('art', '#fff', o, [cs, 0, -sn], [0, 1, 0], w, h, 9, [a, b, c, d]);
    if (frame) { for (const k of [-1, 1]) { box('wood', frame, x + cs * k * (w / 2 + t / 2), y, z - sn * k * (w / 2 + t / 2), t, h + t * 2, 0.06, ry); box('wood', frame, x, y + k * (h / 2 + t / 2), z, w + t * 2, t, 0.06, ry); } }
  };
  const lamp = (p: V3, color: THREE.Color, power: number) => lamps.push({ at: p, color, power });

  // ---- shell
  sheet('floor', '#8e8c8c', [-W, 0, 0], [1, 0, 0], [0, 0, -1], W * 2, L, 0.52);
  for (let i = 0; i * 0.11 < L - 1.6; i++) for (const k of [0, 1]) sheet('gloss', (i + k) % 2 ? '#cfc8b8' : '#1a1918', [-1.95 + k * 0.11, 0.004, -0.8 - i * 0.11], [1, 0, 0], [0, 0, -1], 0.11, 0.11);
  sheet('plaster', OCHRE, [-W, H, -L], [1, 0, 0], [0, 0, 1], W * 2, L, 0.65);
  const wall = (o: V3, u: V3, len: number, from = 0, to = H) => sheet('plaster', ORANGE, [o[0], from, o[2]], u, [0, 1, 0], len, to - from, 0.55);
  const door0 = DOORWAY.x - DOORWAY.w / 2, door1 = DOORWAY.x + DOORWAY.w / 2;
  wall([W, 0, 0], [-1, 0, 0], W - door1); wall([door0, 0, 0], [-1, 0, 0], door0 + W); wall([door1, 0, 0], [-1, 0, 0], DOORWAY.w, DOORWAY.h);
  wall([W, 0, -L], [0, 0, 1], L); wall([-W, 0, -L], [1, 0, 0], W * 2);
  { let z = 0; for (const c of WINDOWS) { const a = c + WIN.w / 2, b = c - WIN.w / 2; wall([-W, 0, z], [0, 0, -1], z - a); wall([-W, 0, a], [0, 0, -1], WIN.w, 0, WIN.y0); wall([-W, 0, a], [0, 0, -1], WIN.w, WIN.y1); z = b; } wall([-W, 0, z], [0, 0, -1], z + L); }
  for (let z = -1.4; z > -L; z -= 2.6) box('wood', '#4a2a15', 0, H - 0.11, z, W * 2, 0.22, 0.2, 0, 0.8); for (const x of [-W + 0.06, W - 0.06]) box('wood', '#4a2a15', x, H - 0.09, -L / 2, 0.12, 0.18, L, 0, 0.8);
  // Panelling round the room, with a rail on top.
  const panel = (x: number, z: number, ry: number, len: number, h: number) => { const cs = Math.cos(ry), sn = Math.sin(ry), n = Math.max(1, Math.round(len / 0.62)), w = len / n, off = (k: number, d: number): XZ => [x + cs * k + sn * d, z - sn * k + cs * d];
    let [a, b] = off(0, 0.02); box('wood', PANEL, a, h / 2, b, len, h, 0.04, ry, 0.5); [a, b] = off(0, 0.05); box('wood', PANEL, a, h, b, len, 0.06, 0.1, ry, 0.8); box('wood', '#2d2c23', a, 0.09, b, len, 0.18, 0.06, ry, 0.8);
    for (let i = 0; i < n; i++) { [a, b] = off(-len / 2 + (i + 0.5) * w, 0.045); box('wood', '#56533f', a, h * 0.55, b, w - 0.16, h * 0.62, 0.02, ry); } };
  const side0 = SIDE.z + SIDE.w / 2 + 0.12, side1 = SIDE.z - SIDE.w / 2 - 0.12;
  panel(-W, side0 / 2, Math.PI / 2, -side0, WIN.y0 - 0.03); panel(-W, (side1 - L) / 2, Math.PI / 2, L + side1, WIN.y0 - 0.03); panel((door1 + W) / 2, 0, Math.PI, W - door1, 1.3); panel((door0 - W) / 2, 0, Math.PI, door0 + W, 1.3); panel(W, -1.75, -Math.PI / 2, 3.5, 1.3); panel(W, -14, -Math.PI / 2, 6, 1.3);
  await breathe();

  // ---- tall windows with green curtains, the lane in the evening behind them
  const frame = '#d8cba4';
  for (const z of WINDOWS) {
    const h = WIN.y1 - WIN.y0, y = (WIN.y0 + WIN.y1) / 2; sheet('view', '#fff', [-W - 0.24, WIN.y0, z + WIN.w / 2], [0, 0, -1], [0, 1, 0], WIN.w, h, 9, [0, 0.02, 1, 0.98]);
    for (const k of [-1, 1]) box('plaster', ORANGE, -W - 0.12, y, z + k * (WIN.w / 2 + 0.01), 0.26, h, 0.02); box('wood', PANEL, -W - 0.02, WIN.y0 - 0.02, z, 0.42, 0.05, WIN.w + 0.2); box('plaster', ORANGE, -W - 0.12, WIN.y1 + 0.01, z, 0.26, 0.02, WIN.w, 0, 9, true);
    for (const k of [-1, 0, 1]) box('wood', frame, -W - 0.16, y, z + k * (WIN.w / 2 - 0.04), 0.07, h, k ? 0.08 : 0.06); for (const f of [0.02, 0.62, 0.98]) box('wood', frame, -W - 0.16, WIN.y0 + h * f, z, 0.07, 0.07, WIN.w); for (const k of [-0.5, 0.5]) box('wood', frame, -W - 0.16, WIN.y0 + h * 0.8, z + k * WIN.w / 2, 0.04, h * 0.36, 0.03);
    for (const k of [-1, 1]) curtain(z + k * (WIN.w / 2 + 0.06), WIN.y0 - 0.35, 3.95); pole('brass', '#b98a3c', [-W + 0.14, 3.97, z - WIN.w / 2 - 0.35], [-W + 0.14, 3.97, z + WIN.w / 2 + 0.35], 0.018, 8);
    lamp([-W + 0.5, 2.5, z], DUSK, 1.1);
  }
  function curtain(z: number, y0: number, y1: number) { const n = 12, w = 0.42; for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * w, b = ((i + 1) / n - 0.5) * w, f = (q: number) => 0.13 + 0.045 * Math.cos(q * 62), dx = f(b) - f(a), dz = b - a, l = Math.hypot(dx, dz), p: V3 = [-W + f(b), y0, z + b], u: V3 = [-dx / l, 0, -dz / l]; sheet('plaster', CURTAIN, p, u, [0, 1, 0], l, y1 - y0, 1.1); sheet('plaster', CURTAIN, [-W + f(a), y0, z + a], [dx / l, 0, dz / l], [0, 1, 0], l, y1 - y0, 3); } }

  // ---- front door, seen from the inside
  { const { x, w, h } = DOORWAY; sheet('view', '#fff', [x + w / 2, 0, 0.12], [-1, 0, 0], [0, 1, 0], w, h, 9, [0.1, 0.02, 0.8, 0.8]); for (const k of [-1, 1]) { box('wood', DARK, x + (k * (w + 0.12)) / 2, h / 2, -0.02, 0.14, h, 0.2); box('wood', '#2b3a31', x + k * (w / 4), 0.45, 0.06, w / 2 - 0.02, 0.9, 0.05); for (const e of [0.05, w / 2 - 0.05]) box('wood', '#2b3a31', x + k * e, h / 2, 0.06, 0.09, h, 0.05); pole('brass', '#d9a441', [x + k * 0.08, 0.95, -0.02], [x + k * 0.08, 1.3, -0.02], 0.014); } box('wood', DARK, x, h + 0.06, -0.02, w + 0.4, 0.14, 0.2); box('wood', '#2b3a31', x, 2.15, 0.06, w, 0.09, 0.05); box('wood', '#2a1c14', x, 0.012, -0.75, 1.5, 0.02, 1); art('uitgang', x, h + 0.33, -0.02, Math.PI, 0.8, 0.2); lamp([x, 2.5, -0.9], WARM, 1.6); }

  // ---- side door to the lane, in the panelling of the left wall
  { const { z, w, h } = SIDE, x = -W; sheet('view', '#fff', [x + 0.075, 0.95, z + w / 2], [0, 0, -1], [0, 1, 0], w, h - 0.95, 9, [0.1, 0.3, 0.7, 0.9]); box('wood', '#2b3a31', x + 0.05, 0.48, z, 0.08, 0.96, w); box('wood', '#33503f', x + 0.09, 0.5, z, 0.02, 0.6, w - 0.3); for (const k of [-1, 1]) { box('wood', DARK, x + 0.06, h / 2, z + k * (w / 2 + 0.06), 0.16, h, 0.13); box('wood', '#2b3a31', x + 0.08, h / 2, z + k * (w / 2 - 0.05), 0.07, h, 0.1); } box('wood', DARK, x + 0.07, h + 0.06, z, 0.18, 0.13, w + 0.34, 0, 9, true); box('wood', '#2b3a31', x + 0.08, 2.05, z, 0.07, 0.08, w); pole('brass', '#d9a441', [x + 0.15, 0.98, z - 0.4], [x + 0.15, 1.28, z - 0.4], 0.014); box('wood', '#2a1c14', x + 0.65, 0.012, z, 0.9, 0.02, 1.2); art('uitgang', x + 0.03, h + 0.3, z, Math.PI / 2, 0.8, 0.2); lamp([x + 0.9, 2.5, z], WARM, 1.3); }

  // ---- bar
  const inward = (k: number): XZ[] => BAR.map(([x, z], i): XZ => [[x, z - k], [x + k * 0.41, z - k], [x + k, z - k * 0.41], [x + k, z + k], [x, z + k]][i] as XZ);
  const strip = (s: Slot, c: THREE.ColorRepresentation, k0: number, k1: number, y0: number, y1: number, step = 9) => { // a band that follows the bar, between two distances from its edge
    const a = inward(k0), b = inward(k1); for (let i = 0; i < a.length - 1; i++) { const l = Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]), u: V3 = [(a[i + 1][0] - a[i][0]) / l, 0, (a[i + 1][1] - a[i][1]) / l], m = Math.hypot(b[i + 1][0] - b[i][0], b[i + 1][1] - b[i][1]);
      sheet(s, c, [a[i + 1][0], y0, a[i + 1][1]], [-u[0], 0, -u[2]], [0, 1, 0], l, y1 - y0, step); sheet(s, c, [b[i][0], y0, b[i][1]], u, [0, 1, 0], m, y1 - y0, step);
      const n = Math.max(1, Math.ceil(l / 0.4)), P = (q: XZ[], t: number, y: number): V3 => [q[i][0] + (q[i + 1][0] - q[i][0]) * t, y, q[i][1] + (q[i + 1][1] - q[i][1]) * t], K = LIN(c), up: V3 = [0, 1, 0];
      for (let j = 0; j < n; j++) { const e = P(a, j / n, y1), f = P(a, (j + 1) / n, y1), g = P(b, (j + 1) / n, y1), h = P(b, j / n, y1), t = (q: V3): XZ => [q[2] * 0.6, q[0] * 0.6]; tri(s, K, [e, g, f], [up, up, up], [t(e), t(g), t(f)]); tri(s, K, [e, h, g], [up, up, up], [t(e), t(h), t(g)]); } }
    const i = a.length - 1, e = Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); sheet(s, c, [b[i][0], y0, b[i][1]], [(a[i][0] - b[i][0]) / e, 0, (a[i][1] - b[i][1]) / e], [0, 1, 0], e, y1 - y0, step); };
  strip('wood', '#54503c', 0.12, 0.5, 0, BAR_H - 0.06, 0.4); strip('gloss', '#7c3a1e', -0.1, 0.66, BAR_H - 0.06, BAR_H); strip('wood', '#6b3a22', -0.06, 0.6, BAR_H - 0.12, BAR_H - 0.06); strip('wood', '#2d2c23', 0.06, 0.52, 0, 0.14); strip('wood', '#6a6448', 0.07, 0.5, BAR_H - 0.24, BAR_H - 0.17);
  // Raised panels along the front, and a brass foot rail.
  BAR.slice(0, 4).forEach((p, i) => { const q = BAR[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 0.66)), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, ry = Math.atan2(uz, -ux), ox = -uz, oz = ux; for (let k = 0; k < n; k++) { const t = ((k + 0.5) / n) * l, x = p[0] + ux * t + ox * -0.1, z = p[1] + uz * t + oz * -0.1; box('wood', '#625d44', x, 0.52, z, l / n - 0.15, 0.62, 0.05, ry); box('wood', '#4a4634', x, 0.52, z, l / n - 0.27, 0.48, 0.066, ry); box('wood', '#6a6448', p[0] + ux * (k / n) * l + ox * -0.08, 0.5, p[1] + uz * (k / n) * l + oz * -0.08, 0.09, 1, 0.07, ry); } });
  pole('brass', '#c08a3a', [1.2, 0.2, -4.6], [1.2, 0.2, -10.9], 0.022, 8); for (let z = -4.8; z > -10.9; z -= 1.5) pole('brass', '#c08a3a', [1.2, 0.2, z], [1.45, 0.2, z], 0.014);
  for (const z of STOOLS) { const x = STOOL_X; box('gloss', RED, x, 0.8, z, 0.36, 0.06, 0.36, 0, 9, true); box('wood', OAK, x, 0.75, z, 0.34, 0.06, 0.34); for (const a of [-1, 1]) { for (const b of [-1, 1]) pole('wood', DARK, [x + a * 0.13, 0.74, z + b * 0.13], [x + a * 0.18, 0, z + b * 0.18], 0.018, 4); box('wood', DARK, x + a * 0.16, 0.28, z, 0.022, 0.03, 0.32); box('wood', DARK, x, 0.4, z + a * 0.15, 0.3, 0.03, 0.022); } }
  // Taps: fat brass pipes on two feet, with porcelain handles.
  for (const z of [-5.9, -8.6]) { const y = BAR_H, x = 1.72; for (const k of [-0.32, 0.32]) { add('brass', '#d6a044', turned([[0.09, 0], [0.09, 0.02], [0.045, 0.05], [0.04, 0.22], [0.055, 0.24]], 10), at(x, y, z + k)); } add('brass', '#d6a044', new THREE.CapsuleGeometry(0.075, 0.78, 4, 12), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y + 0.3, z)); for (let i = 0; i < 5; i++) { const q = z - 0.34 + i * 0.17; pole('brass', '#d6a044', [x + 0.05, y + 0.29, q], [x + 0.17, y + 0.26, q], 0.013); pole('brass', '#d6a044', [x + 0.17, y + 0.26, q], [x + 0.17, y + 0.17, q], 0.011); add('gloss', ['#efe7d4', '#8d2f2c', '#1f3a5a', '#e2b33c', '#2f5a3c'][i], turned([[0, 0], [0.012, 0], [0.012, 0.05], [0.02, 0.09], [0.022, 0.17], [0, 0.19]], 6), at(x, y + 0.36, q)); } box('brass', '#8d8a80', x + 0.13, y + 0.012, z, 0.26, 0.02, 0.86); }
  /** Tulip glass; upside down it is drying on the bar. */
  const tulip = turned([[0.033, 0], [0.006, 0.012], [0.006, 0.05], [0.041, 0.1], [0.038, 0.17]], 7), pint = turned([[0.001, 0], [0.028, 0], [0.036, 0.15]], 8);
  const full = (x: number, y: number, z: number, c: string) => { add('glass', '#fff', tulip, at(x, y, z)); add('gloss', c, turned([[0.004, 0.056], [0.027, 0.072], [0.037, 0.1], [0.034, 0.132]], 9), at(x, y, z), 1.5); add('plaster', '#f4ead2', turned([[0.034, 0.13], [0.035, 0.152], [0.02, 0.165], [0, 0.167]], 9), at(x, y, z)); };
  for (const [z0, n] of [[-7.2, 6], [-10, 5]]) { box('brass', '#8d8a80', 1.75, BAR_H + 0.008, z0 + n * 0.05, 0.26, 0.012, n * 0.1 + 0.05); for (let i = 0; i < n; i++) for (const k of [0, 1]) add('glass', '#fff', tulip, new THREE.Matrix4().makeRotationX(Math.PI).setPosition(1.7 + k * 0.1, BAR_H + 0.185, z0 + i * 0.1)); }
  for (const [x, z, c] of [[1.42, -5.0, '#c8781c'], [1.42, -6.7, '#5a2412'], [1.4, -9.4, '#d79a2c'], [2.35, -3.75, '#c8781c'], [1.5, -10.6, '#5a2412']] as [number, number, string][]) { box('art', '#e8dcc0', x, BAR_H + 0.003, z, 0.1, 0.005, 0.1, 0.3); full(x, BAR_H + 0.005, z, c); }
  await breathe();

  // ---- the wall of bottles behind the bar
  box('wood', PANEL, W - 0.3, 0.47, -7.25, 0.6, 0.94, 7.2, 0, 0.6); box('gloss', '#6b3a22', W - 0.31, 0.96, -7.25, 0.66, 0.05, 7.3, 0, 0.6); sheet('mirror', '#8f8a80', [W - 0.02, 1.0, -10.8], [0, 0, 1], [0, 1, 0], 7.1, 2.4, 0.6);
  const bays = 6, z0 = -10.85, bay = 7.2 / bays; for (let i = 0; i <= bays; i++) { box('wood', DARK, W - 0.16, 2.2, z0 + i * bay, 0.32, 2.45, 0.06, 0, 0.6); } for (const y of [1.42, 1.86, 2.3, 2.74, 3.18]) box('wood', OAK, W - 0.16, y, -7.25, 0.3, 0.035, 7.2, 0, 0.6, true); box('wood', DARK, W - 0.2, 3.46, -7.25, 0.42, 0.14, 7.4, 0, 0.8, true); art('bier', W - 0.42, 3.75, -7.25, -Math.PI / 2, 2.4, 0.46, DARK, 0.05);
  const bottle = turned([[0.036, 0], [0.037, 0.15], [0.014, 0.21], [0.015, 0.28]], 6), fat = turned([[0.045, 0], [0.047, 0.12], [0.016, 0.2], [0.014, 0.3]], 6), label = new THREE.CylinderGeometry(0.0385, 0.0385, 0.07, 6, 1, true);
  const HUES = ['#2a1408', '#3a1c0a', '#1c2c14', '#2a1408', '#6d3a10', '#0f2418', '#c9a86a', '#3a0f12'], LABELS = ['#efe4c6', '#c9372c', '#e2b33c', '#2f5a8c', '#f4f1ea', '#2f6a44', '#1b1b1b'];
  for (let i = 0; i < bays; i++) for (const [k, y] of [0.985, 1.438, 1.878, 2.318, 2.758].entries()) { const glasses = (i + k) % 5 === 1; const n = 9; for (let j = 0; j < n; j++) { const z = z0 + i * bay + 0.1 + (j * (bay - 0.2)) / (n - 1), x = W - 0.17 - R() * 0.05; if (glasses) { add('glass', '#fff', j % 2 ? tulip : pint, at(x, y, z, 0, 1.1)); continue; } if (R() < 0.12) continue; const s = 0.95 + R() * 0.25, f = R() < 0.3, h = Math.floor(R() * HUES.length); add('gloss', HUES[h], f ? fat : bottle, at(x, y, z, R() * 6, s)); add('plaster', LABELS[Math.floor(R() * LABELS.length)], label, at(x, y + 0.085 * s, z, 0, f ? s * 1.23 : s, s, f ? s * 1.23 : s)); } }
  for (let z = -10; z < -4; z += 1.2) lamp([W - 0.75, 3.35, z], WARM, 0.75);

  // ---- pillar with the clock and the flame lamps
  { const { x, z, r } = PILLAR, d = r * 2; box('wood', PANEL, x, 0.95, z, d + 0.1, 1.9, d + 0.1, 0, 0.5); box('wood', '#625d44', x, 1.93, z, d + 0.24, 0.1, d + 0.24, 0, 0.5, true); box('wood', '#625d44', x, 0.12, z, d + 0.2, 0.24, d + 0.2); for (const [a, b, ry] of [[0, r + 0.06, 0], [0, -r - 0.06, Math.PI], [r + 0.06, 0, Math.PI / 2], [-r - 0.06, 0, -Math.PI / 2]]) box('wood', '#625d44', x + a, 1.05, z + b, d - 0.18, 1.35, 0.03, ry); box('plaster', ORANGE, x, (1.98 + H) / 2, z, d, H - 1.98, d, 0, 0.35);
    const f = z + r; box('wood', '#4a2414', x, 3.3, f + 0.08, 0.36, 0.95, 0.17); box('wood', '#5d2f1a', x, 3.8, f + 0.09, 0.44, 0.07, 0.22, 0, 9, true); box('wood', '#5d2f1a', x, 2.8, f + 0.09, 0.42, 0.07, 0.21, 0, 9, true); art('klok', x, 3.48, f + 0.155, 0, 0.29, 0.29); box('glow', '#2a1208', x, 3.08, f + 0.166, 0.22, 0.38, 0.004); add('brass', '#e0b050', new THREE.CylinderGeometry(0.05, 0.05, 0.01, 16), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + 0.02, 2.98, f + 0.172)); box('brass', '#e0b050', x + 0.01, 3.12, f + 0.172, 0.012, 0.26, 0.004); }
  const flame = turned([[0.001, 0], [0.035, 0.02], [0.052, 0.07], [0.04, 0.13], [0.012, 0.19], [0.001, 0.21]], 10), flames: [number, number, number, number][] = [];
  const sconce = (x: number, y: number, z: number, nx: number, nz: number, power = 2.2) => { add('brass', '#a87a34', new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz))).setPosition(x + nx * 0.02, y - 0.1, z + nz * 0.02)); pole('brass', '#a87a34', [x, y - 0.1, z], [x + nx * 0.16, y - 0.06, z + nz * 0.16], 0.012); add('brass', '#a87a34', turned([[0.012, -0.07], [0.04, -0.02], [0.042, 0]], 8), at(x + nx * 0.17, y, z + nz * 0.17)); flames.push([x + nx * 0.17, y, z + nz * 0.17, 1]); lamp([x + nx * 0.42, y + 0.12, z + nz * 0.42], AMBER, power); };
  for (const [nx, nz] of [[0, 1], [-1, 0], [0, -1]]) sconce(PILLAR.x + nx * PILLAR.r, 2.35, PILLAR.z + nz * PILLAR.r, nx, nz); for (const x of [-3.3, -1.1, 1.0, 3.3]) sconce(x, 2.98, -L, 0, 1, 1.5); for (const z of [-2.45, -5.12, -7.57, -10.02, -14.55]) sconce(-W, 2.55, z, 1, 0, 1.2); sconce(W, 2.5, -13, -1, 0, 1.6); sconce(W, 2.5, -1.8, -1, 0, 1.6);

  // ---- carved post and screen by the entrance
  { const { x, z } = SCREEN, c = '#7f8474'; box('wood', c, x, 0.55, z, 0.26, 1.1, 0.26, 0, 0.5); box('wood', c, x, 2.3, z, 0.2, 2.4, 0.2, 0, 0.5); for (const y of [1.12, 1.24, 3.1, 3.22, 3.5]) box('wood', '#7d7e6e', x, y, z, y > 3.4 ? 0.36 : 0.3, 0.07, y > 3.4 ? 0.36 : 0.3, 0, 9, true); for (const [a, b, w, d] of [[0, 0.105, 0.03, 0.02], [0.05, 0.105, 0.02, 0.02], [-0.05, 0.105, 0.02, 0.02], [0.105, 0, 0.02, 0.03], [0.105, 0.05, 0.02, 0.02], [0.105, -0.05, 0.02, 0.02], [0, -0.105, 0.03, 0.02], [0.05, -0.105, 0.02, 0.02], [-0.05, -0.105, 0.02, 0.02]]) box('wood', '#8b8c7a', x + a, 2.15, z + b, w, 1.7, d); for (const k of [0, 1, 2]) for (const [a, b] of [[0, 0.13], [0.13, 0]]) add('wood', '#8b8c7a', new THREE.TorusGeometry(0.055, 0.014, 4, 9), at(x + a, 0.35 + k * 0.28, z + b, a ? Math.PI / 2 : 0));
    const l = x + W - 0.1, m = (x - 0.1 - W) / 2; box('wood', PANEL, m, 0.6, z, l, 1.2, 0.07, 0, 0.4); box('wood', '#625d44', m, 1.22, z, l, 0.07, 0.13); box('wood', '#625d44', m, 2.02, z, l, 0.08, 0.11); for (let i = 0; i <= 10; i++) add('wood', '#6d6e60', turned([[0.018, 0], [0.018, 0.08], [0.01, 0.12], [0.022, 0.38], [0.01, 0.64], [0.018, 0.68], [0.018, 0.75]], 6), at(-W + 0.06 + (i / 10) * (l - 0.08), 1.25, z)); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) box('wood', '#56533f', -W + ((i + 0.5) / 3) * l, 0.62, z + k * 0.04, l / 3 - 0.16, 0.74, 0.02); box('wood', DARK, -W + 0.05, 1.7, -1.05, 0.05, 0.12, 1.4); for (let i = 0; i < 5; i++) { const q = -0.5 - i * 0.27; pole('brass', '#a87a34', [-W + 0.07, 1.7, q], [-W + 0.17, 1.74, q], 0.01); if (i % 4 !== 3) coat(-W + 0.17, q, ['#2f3a4a', '#6a2f24', '#4a4a3a', '#22242a', '#7a6238'][i]); } }
  function coat(x: number, z: number, c: string) { const g = new THREE.CylinderGeometry(0.06, 0.17, 0.95, 9, 3, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * 0.55 + Math.sin(p.getY(i) * 7 + p.getZ(i) * 30) * 0.012); g.computeVertexNormals(); add('plaster', c, g, at(x + 0.02, 1.22, z)); }

  // ---- tables, chairs, red lamps
  const chair = (x: number, z: number, ry: number) => { const o = at(x, 0, z, ry), P = (a: number, b: number, c: number): V3 => { va.set(a, b, c).applyMatrix4(o); return [va.x, va.y, va.z]; }, B = (c: string, a: number, y: number, b: number, w: number, h: number, d: number, s: Slot = 'wood') => { const q = P(a, y, b); box(s, c, ...q, w, h, d, ry); }; B(RED, 0, 0.475, 0, 0.38, 0.05, 0.38, 'gloss'); B(OAK, 0, 0.435, 0, 0.4, 0.05, 0.4); for (const k of [-1, 1]) { pole('wood', OAK, P(k * 0.17, 0.42, -0.17), P(k * 0.18, 0, -0.19), 0.018, 5); pole('wood', OAK, P(k * 0.18, 0, 0.2), P(k * 0.175, 0.5, 0.18), 0.019, 5); pole('wood', OAK, P(k * 0.175, 0.5, 0.18), P(k * 0.17, 0.93, 0.25), 0.018, 5); B(DARK, k * 0.175, 0.2, 0, 0.02, 0.025, 0.36); } for (const k of [-1, 0, 1]) pole('wood', OAK, P(k * 0.09, 0.5, 0.185), P(k * 0.09, 0.88, 0.24), 0.011, 4); B(OAK, 0, 0.9, 0.245, 0.4, 0.09, 0.03); B(OAK, 0, 0.7, 0.215, 0.34, 0.05, 0.022); };
  const light = turned([[0.035, 0], [0.05, 0.015], [0.058, 0.06], [0.05, 0.11], [0.036, 0.13]], 9), candle = (x: number, y: number, z: number) => { add('glow', '#ff2a14', light, at(x, y, z), 1.1); add('glow', '#ffb060', new THREE.SphereGeometry(0.018, 5, 3), at(x, y + 0.1, z), 2.4); lamp([x, y + 0.2, z], CANDLE, 0.3); };
  TABLES.forEach((t, i) => { const { x, z } = t; box('gloss', '#6a3f20', x, 0.755, z, 0.8, 0.04, 0.8, 0, 0.2, true); box('wood', DARK, x, 0.7, z, 0.7, 0.07, 0.7); add('wood', '#1d1a18', turned([[0.24, 0], [0.22, 0.03], [0.04, 0.08], [0.03, 0.4], [0.05, 0.69]], 10), at(x, 0, z)); candle(x + (i % 2 ? 0.12 : -0.1), 0.775, z + 0.08); art('kaart', x - 0.18, 0.87, z - 0.16, i * 0.9, 0.13, 0.19); if (t.bench) { chair(x, z + 0.66, 0); } else { chair(x + (R() - 0.5) * 0.08, z + 0.66, (R() - 0.5) * 0.3); chair(x + (R() - 0.5) * 0.08, z - 0.66, Math.PI + (R() - 0.5) * 0.3); } if (i % 2 === 0) { full(x + 0.2, 0.776, z - 0.12, i % 4 ? '#5a2412' : '#d08a22'); full(x - 0.2, 0.776, z + 0.2, '#5a2412'); } });
  { const { x, z, r } = BARREL, h = 1.02; add('wood', '#5a3218', turned([[r * 0.86, 0], [r * 0.98, h * 0.3], [r, h * 0.5], [r * 0.98, h * 0.7], [r * 0.86, h]], 20), at(x, 0, z)); add('gloss', '#7a4522', new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.04, 20), at(x, h, z)); for (const [y, k] of [[0.1, 0.915], [0.26, 0.98], [0.76, 0.98], [0.92, 0.915]]) add('brass', '#8a8478', new THREE.CylinderGeometry(r * k + 0.008, r * k + 0.008, 0.05, 20, 1, true), at(x, y, z)); candle(x - 0.1, h + 0.02, z - 0.08); art('kaart', x + 0.08, h + 0.12, z + 0.1, 0.4, 0.14, 0.2); full(x + 0.18, h + 0.02, z - 0.1, '#d08a22'); add('gloss', '#1c1614', turned([[0.001, 0.78], [0.17, 0.78], [0.18, 0.75], [0.15, 0.72], [0.03, 0.7], [0.03, 0.04], [0.19, 0.02], [0.2, 0]].reverse() as [number, number][], 14), at(x - 0.62, 0, z + 0.12)); }

  // ---- bench, mirrors and pictures along the back wall
  { const z = -L; box('wood', PANEL, 0, 0.22, z + 0.3, W * 2, 0.44, 0.52, 0, 0.5); box('gloss', '#6b3a22', 0, 0.465, z + 0.31, W * 2, 0.05, 0.56, 0, 0.5); panel(0, z, 0, W * 2, 1.62);
    for (const [x, w] of [[-2.35, 3.4], [2.35, 3.4]]) { const y0 = 1.68, y1 = 2.24, n = 4; for (let i = 0; i < n; i++) { const a = x - w / 2 + (i * w) / n; sheet('mirror', '#d8d4c8', [a + 0.05, y0 + 0.04, z + 0.05], [1, 0, 0], [0, 1, 0], w / n - 0.1, y1 - y0 - 0.06, 0.4); } for (let i = 0; i <= n; i++) box('wood', '#5b5d4e', x - w / 2 + (i * w) / n, (y0 + y1) / 2, z + 0.05, 0.1, y1 - y0 + 0.1, 0.09); box('wood', '#5b5d4e', x, y0, z + 0.06, w + 0.14, 0.08, 0.12); box('wood', '#5b5d4e', x, y1, z + 0.05, w + 0.14, 0.08, 0.1);
      // The crest runs in one low wave, higher in the middle.
      const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.07, 0); s.lineTo(w / 2 + 0.07, 0); s.lineTo(w / 2 + 0.07, 0.12); s.bezierCurveTo(w * 0.36, 0.12, w * 0.3, 0.42, 0, 0.42); s.bezierCurveTo(-w * 0.3, 0.42, -w * 0.36, 0.12, -w / 2 - 0.07, 0.12); add('wood', '#54574a', new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }), at(x, y1 + 0.02, z + 0.01)); art('spreuk', x, y1 + 0.2, z + 0.075, 0, 1.7, 0.16); }
    art('dame', -2.75, 3.38, z + 0.03, 0, 0.56, 0.78, '#15120f', 0.04); art('heer', -1.85, 3.38, z + 0.03, 0, 0.56, 0.78, '#15120f', 0.04); art('vierkanteklok', -3.62, 3.4, z + 0.03, 0, 0.4, 0.4, '#8b8c7a', 0.03); art('schilderij', 2.35, 3.4, z + 0.03, 0, 1.25, 0.86, '#a37a2c', 0.09); art('krijtbord', W - 0.03, 2.3, -14.6, -Math.PI / 2, 0.95, 1.4, OAK, 0.07); art('schilderij', W - 0.03, 2.3, -1.0, -Math.PI / 2, 0.9, 0.62, '#15120f', 0.05); art('krijtbord', -3.1, 2.5, -0.03, Math.PI, 0.85, 1.2, OAK, 0.07); }
  ([['bord1', -5.12, 1.72], ['bord2', -5.12, 2.05], ['bord3', -7.57, 1.95], ['bord2', -10.02, 1.75], ['bord1', -10.02, 2.1], ['bord3', -12.55, 2.0], ['dame', -15.3, 2.2], ['bord1', -16.1, 2.1]] as [Piece, number, number][]).forEach(([p, z, y]) => art(p, -W + 0.02, y, z, Math.PI / 2, p === 'dame' ? 0.5 : 0.3, p === 'dame' ? 0.68 : 0.3, p === 'dame' ? '#a37a2c' : undefined));

  // ---- lamps under the ceiling, and hops hanging over the bar
  const globe = new THREE.SphereGeometry(0.19, 14, 8); for (const [x, y, z, c, k] of [[-1.1, 3.35, -2.9, '#ffd2bc', 1.35], [-1.5, 3.5, -7.4, '#ffe6c0', 1.6], [-0.4, 3.2, -10.6, '#ffc9b4', 1.3], [-1.7, 3.45, -13.6, '#ffe6c0', 1.6], [2.2, 3.5, -14.2, '#ffc9b4', 1.3], [2.6, 3.5, -2.0, '#ffe6c0', 1.5]] as [number, number, number, string, number][]) { add('glow', c, globe, at(x, y, z), k * 0.62); pole('brass', '#a87a34', [x, y + 0.18, z], [x, H, z], 0.012); add('brass', '#a87a34', new THREE.CylinderGeometry(0.06, 0.085, 0.07, 12), at(x, y + 0.2, z)); lamp([x, y - 0.35, z], PINK, 3.1); }
  pole('brass', '#6b6257', [1.0, H - 0.3, -3.6], [1.0, H - 0.3, -11.2], 0.02, 8); for (let z = -4.2; z > -11; z -= 1.35) { const g = turned([[0.02, 0.12], [0.05, 0.1], [0.075, 0]], 10); add('brass', '#8d8578', g, at(1.0, H - 0.45, z)); add('glow', '#ffdca0', new THREE.SphereGeometry(0.045, 8, 6), at(1.0, H - 0.44, z), 3); lamp([1.25, H - 1.0, z], WARM, 2.4); }
  for (let i = 0; i < 200; i++) { const z = -3.3 - R() * 8, x = 1.9 + R() * 1.3 + Math.sin(z * 2) * 0.2, l = 0.12 + R() * R() * 0.95, a = R() * 3.14, w = 0.035 + R() * 0.03, y = H - 0.02, dx = Math.cos(a) * w, dz = Math.sin(a) * w, sway = (R() - 0.5) * 0.12, c = C.set(R() < 0.6 ? '#9a8a4c' : '#6f7238'), n: V3 = [-Math.sin(a), 0.2, Math.cos(a)], back: V3 = [-n[0], 0.2, -n[2]], p: V3[] = [[x - dx, y, z - dz], [x + sway, y - l, z + sway], [x + dx, y, z + dz]]; tri('plaster', c, p, [n, n, n], [[0, 0], [0, 0], [0, 0]]); tri('plaster', c, [p[2], p[1], p[0]], [back, back, back], [[0, 0], [0, 0], [0, 0]]); }
  await breathe();

  // ---- light
  const object = new THREE.Group(); object.name = 'pintelier binnen'; const maps = [boards(), stucco(), grain(), atlas(), lane()];
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const skins: Record<Slot, THREE.Material> = {
    floor: std({ map: maps[0], roughness: 0.3, envMapIntensity: 0.6 }), plaster: std({ map: maps[1], roughness: 0.92, envMapIntensity: 0.15 }), wood: std({ map: maps[2], roughness: 0.5, envMapIntensity: 0.4 }), gloss: std({ map: maps[2], roughness: 0.16, envMapIntensity: 0.6 }), brass: std({ roughness: 0.24, metalness: 1, envMapIntensity: 1.5 }),
    art: std({ map: maps[3], roughness: 0.6, envMapIntensity: 0.25 }), mirror: new THREE.MeshBasicMaterial({ vertexColors: true }), glass: new THREE.MeshStandardMaterial({ color: '#dfe8ea', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.24, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), view: new THREE.MeshBasicMaterial({ vertexColors: true, color: '#8a93a8', map: maps[4] }),
  };
  const soft = (d: number) => 0.45 + 0.55 * Math.min(1, d / 0.55), boxes = [...BLOCKS, [1.3, -11, 2.0, -4.1], [0.5, -10.7, 0.95, -4.6]] as [number, number, number, number][];
  for (const [slot, b] of by) {
    if (!['glow', 'view', 'glass', 'mirror'].includes(slot)) for (let i = 0; i < b.p.length; i += 3) {
      if (i % 24000 === 0) await breathe(); const [x, y, z] = [b.p[i], b.p[i + 1], b.p[i + 2]], [nx, ny, nz] = [b.n[i], b.n[i + 1], b.n[i + 2]]; let r = 0.1, g = 0.078, l = 0.058;
      for (const s of lamps) { const dx = s.at[0] - x, dy = s.at[1] - y, dz = s.at[2] - z, q = dx * dx + dy * dy + dz * dz; if (q > 40) continue; const d = Math.sqrt(q) + 1e-4, f = Math.max(0, ((dx * nx + dy * ny + dz * nz) / d) * 0.8 + 0.2), e = (s.power * f) / (q + 0.35); r += s.color.r * e; g += s.color.g * e; l += s.color.b * e; }
      let k = soft(Math.abs(nx) > 0.7 ? 9 : W - Math.abs(x)) * (Math.abs(ny) > 0.7 ? 1 : soft(y + 0.12)) * (ny < -0.7 ? 1 : soft(H - y + 0.1)) * (Math.abs(nz) > 0.7 ? 1 : soft(Math.min(-z, z + L) + 0.05));
      if (y < 0.02 && ny > 0.5) for (const [a, c, d, e] of boxes) k *= 0.42 + 0.58 * Math.min(1, Math.hypot(Math.max(a - x, 0, x - d), Math.max(c - z, 0, z - e)) / 0.5); else if (y < 0.72 && slot !== 'plaster') k *= 0.62 + 0.38 * (y / 0.72);
      if (slot === 'brass') { r = 0.7 + Math.min(r, 2) * 0.35; g = 0.7 + Math.min(g, 2) * 0.35; l = 0.7 + Math.min(l, 2) * 0.35; } // metal shows the room, not the lamps
      b.c[i] *= r * k; b.c[i + 1] *= g * k; b.c[i + 2] *= l * k;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    const m = new THREE.Mesh(geo, skins[slot]); m.name = `pintelier ${slot}`; m.receiveShadow = !['glow', 'view', 'glass'].includes(slot); object.add(m);
  }
  const flames3 = new THREE.InstancedMesh(flame, new THREE.MeshBasicMaterial({ color: LIN('#ffb45a').multiplyScalar(2.6) }), flames.length); flames.forEach(([x, y, z], i) => flames3.setMatrixAt(i, at(x, y, z))); flames3.name = 'pintelier vlammen'; flames3.frustumCulled = false; object.add(flames3);

  // ---- what brass, bottles and mirrors reflect: this same room, seen once from its middle
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }), eye = new THREE.CubeCamera(0.1, 40, cube), scene = new THREE.Scene(), plain = new Map<THREE.Material, THREE.MeshBasicMaterial>(), tone = renderer.toneMapping, seen = object.children as THREE.Mesh[];
  for (const m of seen) { const was = m.material as THREE.MeshStandardMaterial; m.userData.skin = was; if (was.type === 'MeshStandardMaterial') { const p = new THREE.MeshBasicMaterial({ vertexColors: m.name !== 'pintelier glass', map: was.map }); plain.set(was, p); m.material = p; } } object.getObjectByName('pintelier glass')!.visible = false;
  scene.add(object, eye); eye.position.set(-0.6, 1.9, -8.6); renderer.toneMapping = THREE.NoToneMapping; eye.update(renderer, scene); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(cube.texture); renderer.toneMapping = tone; pm.dispose(); (skins.mirror as THREE.MeshBasicMaterial).envMap = cube.texture; for (const m of seen) { m.material = m.userData.skin; delete m.userData.skin; } for (const p of plain.values()) p.dispose(); object.getObjectByName('pintelier glass')!.visible = true; scene.remove(object);

  return { object, environment: env.texture, flames: flames3, dispose() { object.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); flames3.dispose(); for (const t of maps) t.dispose(); env.dispose(); cube.dispose(); } };
}
