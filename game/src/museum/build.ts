// Walls, floors, ceilings, lamps and furniture of the halls. Merged per hall and material, with one baked light map.
import * as THREE from 'three';
import type { Quality, XZ } from '../contract';
import { LightMap, type Fill, type Spot } from './bake';
import { GAP, HEAD, HUB, HUB_R, TABLE, blocks, paintings, passages, rooms, type RoomId } from './plan';
import { concrete, lettering, parquet, plaster, terrazzo, tiles, type Line } from './textures';

type V3 = [number, number, number];
type Slot = 'wall' | 'tile' | 'parquet' | 'terrazzo' | 'concrete' | 'dark' | 'solid' | 'brass' | 'glow';
interface Bucket { p: number[]; n: number[]; u: number[]; l: number[]; c: number[] }
const col = (c: THREE.ColorRepresentation, k = 1) => new THREE.Color(c).multiplyScalar(k);

/** Colour of the walls, and what the floor is made of. */
const SKIN: Record<RoomId, { wall: number; ceiling: number; floor: Slot; tint: number }> = {
  hal: { wall: 0xe4593a, ceiling: 0xf3f1ea, floor: 'terrazzo', tint: 0xffffff },
  zwerm: { wall: 0x2f3a96, ceiling: 0x1b2255, floor: 'dark', tint: 0x17161f },
  leven: { wall: 0x1f5a5c, ceiling: 0x14282b, floor: 'parquet', tint: 0xffffff },
  podium: { wall: 0x1b1826, ceiling: 0x0d0c12, floor: 'concrete', tint: 0x050507 },
  sterren: { wall: 0x05070d, ceiling: 0x05070d, floor: 'dark', tint: 0x05070d },
};
const FILL: Fill = {
  hal: { color: col('#fff1dc'), high: 1.15 }, zwerm: { color: col('#a8b4ff'), high: 0.5 }, leven: { color: col('#ffdcb8'), high: 0.42 }, podium: { color: col('#7a6cff'), high: 0.32 }, sterren: { color: col('#223'), high: 0.1 },
};
const WARM = col('#ffd9a6'), WHITE = col('#fff3e2'), GOLD = col('#ffc65c'), COOL = col('#cfe0ff');

function spots(): Spot[] {
  const list: Spot[] = [], add = (room: RoomId, at: V3, to: V3, color: THREE.Color, power: number, cone: number, soft = 0.75) => list.push({ room, at, to, color, power, cone, soft });
  // Wide and narrow beams that together cover a painting evenly.
  for (const p of paintings) for (const k of p.w > 6 ? [-0.36, -0.12, 0.12, 0.36] : p.w > 4 ? [-0.24, 0.24] : [0]) {
    const s = k * p.w, x = p.x + p.nz * s, z = p.z + p.nx * s; add('leven', [x + p.nx * 2.5, 5.5, z + p.nz * 2.5], [x, 2.05, z], WARM, 19, 0.62);
  }
  add('leven', [-16.8, 5.5, -21], [-14, 2, -21], WARM, 14, 0.5);
  // The round hall glows from below against its walls, with one shaft of gold in the middle.
  for (let i = 0; i < 16; i++) { if (i % 4 === 0) continue; const a = (i * Math.PI) / 8, x = HUB[0] + Math.sin(a) * (HUB_R - 0.55), z = HUB[1] - Math.cos(a) * (HUB_R - 0.55); add('zwerm', [x, 0.15, z], [x + Math.sin(a) * 0.42, 6, z - Math.cos(a) * 0.42], i % 2 ? GOLD : col('#7f8dff'), i % 2 ? 9 : 14, 0.8); }
  add('zwerm', [HUB[0], 13, HUB[1]], [HUB[0], 0, HUB[1]], GOLD, 120, 0.5); for (const [x0, z0, x1, z1] of passages) add('zwerm', [(x0 + x1) / 2, HEAD - 0.05, (z0 + z1) / 2], [(x0 + x1) / 2, 0, (z0 + z1) / 2], WARM, 5, 1.35);
  // The turntable, and a dim violet wash along the sides of the concert hall.
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; add('leven', [TABLE.x + Math.sin(a) * 3.4, 5.5, TABLE.z + Math.cos(a) * 3.4], [TABLE.x + Math.sin(a) * 1.7, 0.9, TABLE.z + Math.cos(a) * 1.7], WHITE, 17, 0.5); }
  for (let i = 0; i < 6; i++) for (const z of [-37, -15]) add('podium', [17 + i * 4.4, 0.2, z + (z < -26 ? 0.7 : -0.7)], [17 + i * 4.4, 5, z], i % 2 ? col('#ff4f7a') : col('#5b5bff'), 7, 0.8);
  // Entrance: washes on the walls, and pools under the brass bells.
  for (const x of [-5.2, 3.4, 6.4]) add('hal', [x, 5, -9.6], [x, 2.4, -12], WHITE, 11, 0.66); for (const z of [-3, -9]) { add('hal', [5.7, 5, z], [8, 2, z], WHITE, 9, 0.7); add('hal', [-5.7, 5, z], [-8, 2, z], WHITE, 9, 0.7); }
  for (const [x, z] of [[-6.4, -5.9], [0, -4], [0, -8], [4, -6]]) add('hal', [x, 4.2, z], [x, 0, z], WARM, 16, 0.85);
  return list;
}

class Pile {
  readonly by = new Map<string, Bucket>();
  bucket(room: RoomId, s: Slot) { const k = `${room}/${s}`; let b = this.by.get(k); if (!b) this.by.set(k, (b = { p: [], n: [], u: [], l: [], c: [] })); return b; }
  tri(b: Bucket, c: THREE.Color, pts: V3[], n: V3[], uv: XZ[], l: XZ[]) { for (let i = 0; i < 3; i++) { b.p.push(...pts[i]); b.n.push(...n[i]); b.u.push(...uv[i]); b.l.push(...l[i]); b.c.push(c.r, c.g, c.b); } }
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const put = (o: V3, u: V3, v: V3, a: number, b: number): V3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];

export interface Built { groups: Record<RoomId, THREE.Group>; floorMaterial: THREE.MeshStandardMaterial; environment: THREE.Texture; dispose(): void }

export async function buildHalls(renderer: THREE.WebGLRenderer, quality: Quality, breathe: () => Promise<void>): Promise<Built> {
  const pile = new Pile(), light = new LightMap(), lamps = spots(), textures: THREE.Texture[] = [];
  /** Flat rectangle from corner o along u and v, seen from the side of n, with baked light. */
  const sheet = (room: RoomId, slot: Slot, c: THREE.ColorRepresentation, o: V3, u: V3, v: V3, n: V3, w: number, h: number, dark?: [boolean, boolean, boolean, boolean]) => {
    if (w < 0.01 || h < 0.01) return; const at = light.add(room, o, u, v, n, w, h, dark), P: XZ[] = [[0, 0], [w, 0], [w, h], [0, h]], x = cross(u, v), front = x[0] * n[0] + x[1] * n[1] + x[2] * n[2] > 0, C = col(c), b = pile.bucket(room, slot);
    const floor = Math.abs(n[1]) > 0.5, uv = (p: XZ): XZ => { if (!floor) return p; const q = put(o, u, v, ...p); return [q[0], q[2]]; };
    for (const t of front ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) pile.tri(b, C, t.map((i) => put(o, u, v, ...P[i])), [n, n, n], t.map((i) => uv(P[i])), t.map((i) => at(...P[i])));
  };
  const flat = (room: RoomId, slot: Slot, c: THREE.ColorRepresentation, ring: XZ[], y: number, up: boolean) => {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, square = ring.length === 4, n: V3 = [0, up ? 1 : -1, 0];
    const at = light.add(room, [x0, y, z0], [1, 0, 0], [0, 0, 1], n, w, h, [square, square, square, square]), C = col(c), b = pile.bucket(room, slot);
    for (const t of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) {
      const [i, j, k] = t, s = (ring[j][0] - ring[i][0]) * (ring[k][1] - ring[i][1]) - (ring[k][0] - ring[i][0]) * (ring[j][1] - ring[i][1]) > 0, o = s === up ? [i, k, j] : [i, j, k];
      pile.tri(b, C, o.map((q): V3 => [ring[q][0], y, ring[q][1]]), [n, n, n], o.map((q) => ring[q]), o.map((q) => at(ring[q][0] - x0, ring[q][1] - z0)));
    }
  };
  /** Any three.js shape, lit while playing. */
  const solid = (room: RoomId, slot: 'solid' | 'brass' | 'glow', c: THREE.ColorRepresentation, g: THREE.BufferGeometry, m?: THREE.Matrix4, power = 1) => {
    const q = g.index ? g.toNonIndexed() : g; if (m) q.applyMatrix4(m); const P = q.attributes.position, N = q.attributes.normal, b = pile.bucket(room, slot), C = col(c, power);
    for (let i = 0; i < P.count; i++) { b.p.push(P.getX(i), P.getY(i), P.getZ(i)); b.n.push(N.getX(i), N.getY(i), N.getZ(i)); b.u.push(0, 0); b.l.push(0, 0); b.c.push(C.r, C.g, C.b); }
  };
  const box = (room: RoomId, slot: 'solid' | 'brass' | 'glow', c: THREE.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, d: number, power = 1, ry = 0) => solid(room, slot, c, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), power);

  for (const r of rooms) {
    const k = SKIN[r.id], dark = r.id === 'sterren';
    if (!dark) { flat(r.id, k.floor, k.tint, r.ring, 0, true); flat(r.id, 'wall', k.ceiling, r.ring, r.high, false); }
    r.ring.forEach((a, i) => {
      const b = r.ring[(i + 1) % r.ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: V3 = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l]; let n: V3 = [-u[2], 0, u[0]];
      if ((r.middle[0] - a[0]) * n[0] + (r.middle[1] - a[1]) * n[2] < 0) n = [-n[0], 0, -n[2]];
      const d = r.doors.find((q) => Math.abs((q.at[0] - a[0]) * n[0] + (q.at[1] - a[1]) * n[2]) < 0.05), O: V3 = [a[0], 0, a[1]], up: V3 = [0, 1, 0];
      const skirt = (s0: number, s1: number) => { if (s1 - s0 < 0.05 || dark || r.id === 'zwerm') return; const m = (s0 + s1) / 2; box(r.id, 'solid', r.id === 'podium' ? 0x0c0b10 : r.id === 'hal' ? 0xfff0dc : 0x0f2f31, a[0] + u[0] * m + n[0] * 0.012, 0.07, a[1] + u[2] * m + n[2] * 0.012, s1 - s0, 0.14, 0.024, 1, Math.atan2(-u[2], u[0])); };
      if (!d) { if (!dark) sheet(r.id, 'wall', k.wall, O, u, up, n, l, r.high); skirt(0, l); return; }
      const t = (d.at[0] - a[0]) * u[0] + (d.at[1] - a[1]) * u[2], t0 = t - GAP / 2, t1 = t + GAP / 2;
      if (!dark) { sheet(r.id, 'wall', k.wall, O, u, up, n, t0, r.high, [true, false, true, true]); sheet(r.id, 'wall', k.wall, put(O, u, up, t1, 0), u, up, n, l - t1, r.high, [false, true, true, true]); sheet(r.id, 'wall', k.wall, put(O, u, up, t0, d.high), u, up, n, GAP, r.high - d.high, [false, false, false, true]); }
      skirt(0, t0); skirt(t1, l);
      // Brass frame around the doorway.
      const ry = Math.atan2(-u[2], u[0]), F = (s: number, y: number, w: number, h: number) => box(r.id, 'brass', 0xd9a441, a[0] + u[0] * s + n[0] * 0.03, y, a[1] + u[2] * s + n[2] * 0.03, w, h, 0.09, 1, ry);
      F(t0 - 0.04, d.high / 2, 0.08, d.high); F(t1 + 0.04, d.high / 2, 0.08, d.high); F(t, d.high + 0.04, GAP + 0.16, 0.08);
    });
  }
  await breathe();
  for (const [x0, z0, x1, z1] of passages) {
    const along = x1 - x0 > z1 - z0 - 0.7 && Math.abs(x0) > 5, w = x1 - x0, d = z1 - z0; flat('zwerm', 'tile', 0x8f8aa8, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0, true); flat('zwerm', 'wall', 0xe9e4f2, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], HEAD, false);
    if (along) { sheet('zwerm', 'tile', 0xa9a2b8, [x0, 0, z0], [1, 0, 0], [0, 1, 0], [0, 0, 1], w, HEAD, [false, false, true, true]); sheet('zwerm', 'tile', 0xa9a2b8, [x0, 0, z1], [1, 0, 0], [0, 1, 0], [0, 0, -1], w, HEAD, [false, false, true, true]); for (const z of [z0 + 0.04, z1 - 0.04]) box('zwerm', 'glow', '#ffd39a', (x0 + x1) / 2, HEAD - 0.03, z, w, 0.03, 0.04, 2.6); }
    else { sheet('zwerm', 'tile', 0xa9a2b8, [x0, 0, z0], [0, 0, 1], [0, 1, 0], [1, 0, 0], d, HEAD, [false, false, true, true]); sheet('zwerm', 'tile', 0xa9a2b8, [x1, 0, z0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], d, HEAD, [false, false, true, true]); for (const x of [x0 + 0.04, x1 - 0.04]) box('zwerm', 'glow', '#ffd39a', x, HEAD - 0.03, (z0 + z1) / 2, 0.04, 0.03, d, 2.6); }
  }

  // ---- lamps: a small spotlight wherever the light map has one, on black rails
  const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4();
  for (const s of lamps) {
    if (s.at[1] < 1 || s.at[1] > 6 || s.at[1] < 4.5) continue; X.set(s.at[0] - s.to[0], s.at[1] - s.to[1], s.at[2] - s.to[2]).normalize(); Q.setFromUnitVectors(Y, X); M.compose(new THREE.Vector3(...s.at).addScaledVector(X, 0.02), Q, ONE);
    solid(s.room, 'solid', 0x17181b, new THREE.CylinderGeometry(0.06, 0.07, 0.2, 10), M.clone()); solid(s.room, 'glow', s.color, new THREE.CylinderGeometry(0.052, 0.052, 0.012, 10), new THREE.Matrix4().compose(new THREE.Vector3(...s.at).addScaledVector(X, -0.085), Q, ONE), 7);
    const high = rooms.find((r) => r.id === s.room)!.high; box(s.room, 'solid', 0x17181b, s.at[0], (s.at[1] + high) / 2 + 0.05, s.at[2], 0.03, high - s.at[1] - 0.1, 0.03);
  }
  for (const z of [-32.5, -19.5]) box('leven', 'solid', 0x17181b, -23, 5.97, z, 16, 0.05, 0.05); box('leven', 'solid', 0x17181b, -29.5, 5.97, -26, 0.05, 0.05, 12);

  // ---- round hall: rings of light in the ceiling, brass in the floor, ribs along the wall
  const ring = (r0: number, r1: number, y: number, slot: 'glow' | 'brass' | 'solid', c: THREE.ColorRepresentation, power: number, up: boolean) => { const g = new THREE.RingGeometry(r0, r1, 64); g.rotateX(up ? -Math.PI / 2 : Math.PI / 2); solid('zwerm', slot, c, g, new THREE.Matrix4().setPosition(HUB[0], y, HUB[1]), power); };
  for (const [r, p] of [[9.6, 2.2], [6.4, 2.8], [3.2, 3.4]]) { ring(r - 0.05, r + 0.05, 13.44, 'glow', '#ffcf8a', p, false); const g = new THREE.CylinderGeometry(r + 0.3, r + 0.3, 0.35, 48, 1, true); solid('zwerm', 'solid', 0x20285f, g, new THREE.Matrix4().setPosition(HUB[0], 13.3, HUB[1])); }
  ring(7.0, 7.06, 0.006, 'brass', 0xe0ac48, 1, true); ring(7.2, 7.22, 0.006, 'brass', 0xe0ac48, 1, true);
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) * Math.PI) / 8, r = HUB_R / Math.cos(Math.PI / 16) - 0.05; box('zwerm', 'brass', 0xb98a35, HUB[0] + Math.sin(a) * r, 6.7, HUB[1] - Math.cos(a) * r, 0.07, 13.4, 0.07, 1, -a); }
  // ---- paintings: a thin black tray with a gold edge, and a bench to sit and look
  for (const p of paintings) {
    const ry = Math.atan2(p.nx, p.nz), at = (s: number, y: number, o: number, w: number, h: number, d: number, slot: 'solid' | 'brass', c: number) => box('leven', slot, c, p.x + p.nz * s + p.nx * o, y, p.z - p.nx * s + p.nz * o, w, h, d, 1, ry), y = 2.15;
    for (const s of [-1, 1]) { at((s * (p.w + 0.1)) / 2, y, 0.05, 0.05, p.h + 0.15, 0.1, 'brass', 0xd9a441); at(0, y + (s * (p.h + 0.1)) / 2, 0.05, p.w + 0.15, 0.05, 0.1, 'brass', 0xd9a441); }
  }
  { const g = (r: number, h: number, y: number, slot: 'solid' | 'brass' | 'glow', c: THREE.ColorRepresentation, k = 1) => solid('leven', slot, c, new THREE.CylinderGeometry(r, r, h, 72), new THREE.Matrix4().setPosition(TABLE.x, y, TABLE.z), k); g(TABLE.r - 0.12, 0.05, 0.03, 'glow', '#ffcf8a', 1.6); g(TABLE.r - 0.05, TABLE.high - 0.1, TABLE.high / 2 + 0.02, 'solid', 0x101216); }

  // ---- entrance: desk, brass bells, glass doors with the evening behind them, a rack for skates
  const [dx0, dz0, dx1, dz1] = blocks[0].box, dl = dz1 - dz0; sheet('hal', 'tile', 0xffffff, [dx1, 0, dz0], [0, 0, 1], [0, 1, 0], [1, 0, 0], dl, 1.04); for (const [z, n] of [[dz0, -1], [dz1, 1]]) sheet('hal', 'tile', 0xffffff, [dx0, 0, z], [1, 0, 0], [0, 1, 0], [0, 0, n], dx1 - dx0, 1.04);
  box('hal', 'solid', 0xf4efe4, (dx0 + dx1) / 2 + 0.05, 1.07, (dz0 + dz1) / 2, dx1 - dx0 + 0.2, 0.06, dl + 0.16); box('hal', 'brass', 0xd9a441, dx1 + 0.02, 0.05, (dz0 + dz1) / 2, 0.03, 0.1, dl); for (const z of [-7.2, -4.6]) { box('hal', 'solid', 0x1b1d22, -6.3, 1.28, z, 0.03, 0.28, 0.44); box('hal', 'glow', '#9ec7ff', -6.322, 1.28, z, 0.01, 0.24, 0.4, 0.9); }
  for (let i = 0; i < 4; i++) { const m = new THREE.Matrix4().makeRotationY(0.5 + i * 0.2).setPosition(-5.95, 1.19, -7.9 + i * 0.36 + (i > 1 ? 2.2 : 0)), arc = new THREE.TorusGeometry(0.095, 0.011, 6, 18, Math.PI); solid('hal', 'solid', 0x15161a, arc, m); for (const k of [-1, 1]) solid('hal', 'solid', k > 0 ? 0xf6c343 : 0x15161a, new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14).rotateZ(Math.PI / 2).translate(k * 0.092, -0.02, 0), m); }
  const bell = new THREE.LatheGeometry([[0.0, 0.52], [0.025, 0.5], [0.05, 0.42], [0.1, 0.34], [0.13, 0.2], [0.2, 0.04], [0.21, 0], [0.19, 0.01], [0.12, 0.18], [0, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 18);
  for (let i = 0; i < 19; i++) { const a = i * 2.399, r = 0.52 * Math.sqrt(i + 0.6), x = -4.7 + Math.cos(a) * r * 0.8, z = -5.6 + Math.sin(a) * r * 1.35, s = 0.75 + ((i * 7) % 5) * 0.14, y = 3.05 + ((i * 13) % 7) * 0.2; solid('hal', 'brass', 0xc98f3c, bell.clone(), new THREE.Matrix4().makeScale(s, s, s).setPosition(x, y, z)); solid('hal', 'glow', '#ffdca8', new THREE.SphereGeometry(0.055 * s, 8, 6), new THREE.Matrix4().setPosition(x, y + 0.07, z), 6); box('hal', 'solid', 0x3a2d18, x, (y + 0.5 * s + 5.4) / 2, z, 0.012, 5.4 - y - 0.5 * s, 0.012); }
  { const g = new THREE.CylinderGeometry(2.9, 2.9, 0.12, 48); solid('hal', 'solid', 0xffffff, g, new THREE.Matrix4().makeScale(0.8, 1, 1.25).setPosition(-4.7, 5.35, -5.6)); }
  box('hal', 'glow', '#5f86c9', 0, 1.55, 0.32, GAP, 3.1, 0.02, 0.75); for (const x of [-1.76, -0.88, 0, 0.88, 1.76]) box('hal', 'solid', 0x5d1f1f, x, 1.55, 0.05, 0.07, 3.1, 0.08); for (const y of [0.04, 1.05, 2.45, 3.06]) box('hal', 'solid', 0x5d1f1f, 0, y, 0.05, GAP, 0.07, 0.08); for (const s of [-1, 1]) box('hal', 'brass', 0xd9a441, s * 0.14, 1.15, -0.03, 0.03, 0.5, 0.04);
  box('hal', 'solid', 0x2d2320, 0, 0.012, -1.3, 3, 0.02, 1.9);
  for (const y of [0.35, 0.85, 1.35]) { box('hal', 'solid', 0xb98a5a, 7.75, y, -2.6, 0.42, 0.04, 2.6); for (let i = 0; i < 6; i++) { const z = -3.65 + i * 0.42; if ((i * 5 + Math.round(y * 10)) % 4 === 0) continue; for (const o of [-0.06, 0.06]) { box('hal', 'solid', ['#7a4a2a', '#23252b', '#8d2f2c', '#d8d3c6'][(i + Math.round(y * 4)) % 4], 7.74, y + 0.15, z + o, 0.28, 0.1, 0.085); box('hal', 'solid', 0xb8c0c8, 7.72, y + 0.05, z + o, 0.38, 0.06, 0.012); } } } for (const z of [-3.92, -1.28]) box('hal', 'solid', 0xb98a5a, 7.75, 0.8, z, 0.42, 1.6, 0.04);

  // ---- letters on the walls
  await breathe(); try { await document.fonts.load('700 40px "Rethink Sans Variable"'); } catch { /* the system font will do */ }
  const texts: [RoomId, THREE.Mesh][] = [], ink = quality === 'low' ? 90 : 150;
  const letters = (room: RoomId, x: number, y: number, z: number, ry: number, w: number, h: number, lines: Line[], o: { align?: 'left' | 'center'; back?: string } = {}) => {
    const t = lettering(w, h, lines, { px: ink, ...o }); textures.push(t); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !o.back, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'letters'; texts.push([room, m]);
  };
  const INK = '#2a0f0a';
  letters('hal', 5, 3.0, -11.96, 0, 5.4, 3.3, [{ text: 'Bowie', size: 1.5, color: '#fff3da', gap: 0.86 }, { text: 'was hier', size: 1.1, color: INK, gap: 0.84 }, { text: '11 december 2015 tot 10 april 2016', size: 0.24, color: '#fff3da', gap: 1.9 }, { text: 'Een eerbetoon, gemaakt voor dit spel met eigen werk', size: 0.165, color: '#fff3dadd', weight: 500, gap: 1.8 }]);
  letters('hal', -5, 3.0, -11.96, 0, 5.2, 2.6, [{ text: 'Rechtdoor  Steeds iemand anders', size: 0.29, color: '#fff3da' }, { text: 'Links  Zijn leven, zes kostuums', size: 0.29, color: '#fff3da', gap: 1.5 }, { text: 'Rechts  Nu jij, het podium op', size: 0.29, color: '#fff3da', gap: 1.5 }, { text: 'Achterin  10 januari 2016', size: 0.29, color: '#fff3da', gap: 1.5 }]);
  letters('hal', 7.96, 2.25, -2.6, -Math.PI / 2, 2.6, 0.75, [{ text: 'Scheuvels uit, graag', size: 0.24, color: '#fff3da' }, { text: 'Skates off, please', size: 0.13, color: '#fff3dacc', weight: 500, gap: 1.6 }], { align: 'center' });
  letters('hal', -7.96, 2.6, -5.9, Math.PI / 2, 4.2, 0.9, [{ text: 'Koptelefoon op', size: 0.42, color: '#fff3da' }, { text: 'De muziek loopt met je mee', size: 0.18, color: '#fff3dacc', weight: 500, gap: 1.7 }], { align: 'center' });
  for (const p of paintings) letters('leven', p.x + p.nx * 0.04 + p.nz * (p.w > 6 ? 0 : 0), p.w > 6 ? 4.62 : p.w > 4 ? 4.32 : 4.55, p.z + p.nz * 0.04, Math.atan2(p.nx, p.nz), 3, 0.7, [{ text: p.year, size: 0.62, color: '#ffe2ae', gap: 0.95 }], { align: 'center' });
  const over = (room: RoomId, x: number, z: number, ry: number, text: string, color = '#ffd98f', y = HEAD + 0.42) => letters(room, x, y, z, ry, 3.6, 0.5, [{ text, size: 0.36, color, gap: 1 }], { align: 'center' });
  over('zwerm', -10.95, -26, Math.PI / 2, 'Zijn leven'); over('zwerm', 10.95, -26, -Math.PI / 2, 'Nu jij'); over('zwerm', 0, -36.95, 0, '10 januari 2016'); over('zwerm', 0, -15.05, Math.PI, 'Uitgang'); over('hal', 0, -0.04, Math.PI, 'Uitgang', '#fff3da', 3.55);
  letters('leven', -14.04, 2.6, -20.9, -Math.PI / 2, 4.4, 2.2, [{ text: 'Kom maar', size: 0.6, color: '#ffe9cf', gap: 0.95 }, { text: 'dichterbij', size: 0.6, color: '#ffe9cf', gap: 0.95 }, { text: 'Ze bewegen pas als jij kijkt.', size: 0.22, color: '#ffe9cf', weight: 500, gap: 1.9 }, { text: 'They only move while you look.', size: 0.16, color: '#ffe9cfb0', weight: 500, gap: 1.6 }]);

  await light.bake(lamps, [...blocks, { room: 'leven', box: [TABLE.x - 1.95, TABLE.z - 1.95, TABLE.x + 1.95, TABLE.z + 1.95], high: 0.5 }], FILL, breathe); await breathe();

  // ---- materials
  const lit = (map: THREE.Texture | null, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) => { if (map) textures.push(map); return new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness, lightMap: light.texture, lightMapIntensity: 1, envMapIntensity: 0.5, ...more }); };
  const skins: Record<Slot, THREE.Material> = {
    wall: lit(plaster(), 0.95, { envMapIntensity: 0.12 }), tile: lit(tiles(), 0.22, { envMapIntensity: 1 }), parquet: lit(parquet(), 0.42), terrazzo: lit(terrazzo(), 0.28), concrete: lit(concrete(), 0.5),
    dark: lit(null, 0.4, { transparent: true, opacity: 0.8, envMapIntensity: 0.05 }), solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 1, envMapIntensity: 1.6 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  const groups = {} as Built['groups']; for (const r of rooms) { groups[r.id] = new THREE.Group(); groups[r.id].name = `museum ${r.id}`; }
  for (const [k, b] of pile.by) {
    const [id, slot] = k.split('/') as [RoomId, Slot], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (!['solid', 'brass', 'glow'].includes(slot)) { g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(b.l, 2)); }
    const m = new THREE.Mesh(g, skins[slot]); m.name = `${id} ${slot}`; m.receiveShadow = slot !== 'glow'; m.castShadow = false; groups[id].add(m);
  }
  for (const [id, m] of texts) groups[id].add(m);
  const env = studio(renderer);
  return { groups, floorMaterial: skins.dark as THREE.MeshStandardMaterial, environment: env.texture, dispose() { for (const g of Object.values(groups)) g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const m of Object.values(skins)) m.dispose(); for (const t of textures) t.dispose(); light.texture.dispose(); env.dispose(); } };
}

/** What shiny things in the halls reflect: a dark room with warm lamps. */
function studio(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const s = new THREE.Scene(), basic = (c: THREE.ColorRepresentation, k: number) => new THREE.MeshBasicMaterial({ color: col(c, k), side: THREE.DoubleSide }), all: THREE.Mesh[] = [], add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.lookAt(0, 0, 0); all.push(o); s.add(o); };
  add(new THREE.SphereGeometry(20, 24, 16), basic('#2a2438', 0.5)); add(new THREE.PlaneGeometry(9, 5), basic('#ffdba8', 7), 4, 11, 4); add(new THREE.PlaneGeometry(3, 9), basic('#ffb45e', 5), -12, 3, 3); add(new THREE.PlaneGeometry(3, 9), basic('#8ea4ff', 3.5), 12, 2, -5); add(new THREE.PlaneGeometry(7, 2), basic('#fff0d8', 6), 0, 4, -13); add(new THREE.PlaneGeometry(12, 1), basic('#ff8a50', 2.4), 2, -4, 13);
  const pm = new THREE.PMREMGenerator(renderer), tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const rt = pm.fromScene(s, 0.02, 0.1, 50); renderer.toneMapping = tone; pm.dispose(); for (const o of all) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } return rt;
}
