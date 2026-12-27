// Light of all the spots in the halls, worked out once and kept in one small texture. So the halls cost no lamps while playing.
import * as THREE from 'three';
import type { RoomId } from './plan';

type V3 = [number, number, number];
export interface Spot { room: RoomId; at: V3; to: V3; color: THREE.Color; power: number; /** half angle in radians */ cone: number; soft: number }
export interface Box { room: RoomId; box: [number, number, number, number]; high: number }
/** Light that comes from everywhere in a hall. */
export type Fill = Record<RoomId, { color: THREE.Color; high: number }>;

/** A flat piece of wall, floor or ceiling: corner, and the two sides. */
interface Patch { room: RoomId; o: V3; u: V3; v: V3; n: V3; w: number; h: number; x: number; y: number; cols: number; rows: number; /** distances (u from, u to, v from, v to) that touch another surface */ dark: [boolean, boolean, boolean, boolean] }
const SIZE = 768, PER = 7;

export class LightMap {
  readonly texture: THREE.DataTexture;
  private readonly data = new Uint16Array(SIZE * SIZE * 4); private readonly list: Patch[] = [];
  private x = 1; private y = 1; private line = 0;
  constructor() { const t = (this.texture = new THREE.DataTexture(this.data, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.channel = 1; }

  /** Reserves room for a piece and returns the function from metres along u and v to texture coordinates. */
  add(room: RoomId, o: V3, u: V3, v: V3, n: V3, w: number, h: number, dark: Patch['dark'] = [true, true, true, true]): (a: number, b: number) => [number, number] {
    const cols = Math.max(2, Math.ceil(w * PER) + 1), rows = Math.max(2, Math.ceil(h * PER) + 1);
    if (this.x + cols + 1 > SIZE) { this.x = 1; this.y += this.line + 2; this.line = 0; }
    if (this.y + rows + 1 > SIZE) throw new Error('lichtkaart vol');
    const p: Patch = { room, o, u, v, n, w, h, x: this.x, y: this.y, cols, rows, dark }; this.list.push(p); this.x += cols + 2; this.line = Math.max(this.line, rows);
    return (a, b) => [(p.x + 0.5 + (a / w) * (cols - 1)) / SIZE, (p.y + 0.5 + (b / h) * (rows - 1)) / SIZE];
  }

  async bake(spots: Spot[], boxes: Box[], fill: Fill, breathe: () => Promise<void>) {
    const half = THREE.DataUtils.toHalfFloat, near = (d: number) => { const t = Math.min(1, d / 1.3); return 0.52 + 0.48 * t * (2 - t); };
    const beams = spots.map((s) => { const d: V3 = [s.to[0] - s.at[0], s.to[1] - s.at[1], s.to[2] - s.at[2]], l = Math.hypot(...d); return { ...s, d: [d[0] / l, d[1] / l, d[2] / l] as V3, c0: Math.cos(s.cone), c1: Math.cos(s.cone * (1 - s.soft)) }; });
    for (const p of this.list) {
      await breathe();
      // Only the spots of this hall that can reach this side of the surface.
      const here = beams.filter((s) => s.room === p.room && (s.at[0] - p.o[0]) * p.n[0] + (s.at[1] - p.o[1]) * p.n[1] + (s.at[2] - p.o[2]) * p.n[2] > 0.02), solid = p.n[1] > 0.5 ? boxes.filter((b) => b.room === p.room) : [], f = fill[p.room];
      for (let j = -1; j <= p.rows; j++) for (let i = -1; i <= p.cols; i++) {
        const a = (Math.min(p.cols - 1, Math.max(0, i)) / (p.cols - 1)) * p.w, b = (Math.min(p.rows - 1, Math.max(0, j)) / (p.rows - 1)) * p.h;
        const x = p.o[0] + p.u[0] * a + p.v[0] * b, y = p.o[1] + p.u[1] * a + p.v[1] * b, z = p.o[2] + p.u[2] * a + p.v[2] * b;
        let ao = f.high; if (p.dark[0]) ao *= near(a); if (p.dark[1]) ao *= near(p.w - a); if (p.dark[2]) ao *= near(b); if (p.dark[3]) ao *= near(p.h - b);
        for (const s of solid) { const dx = Math.max(s.box[0] - x, 0, x - s.box[2]), dz = Math.max(s.box[1] - z, 0, z - s.box[3]); ao *= 0.35 + 0.65 * Math.min(1, Math.hypot(dx, dz) / 1.1); }
        let r = f.color.r * ao, g = f.color.g * ao, l = f.color.b * ao;
        for (const s of here) {
          const dx = x - s.at[0], dy = y - s.at[1], dz = z - s.at[2], q = dx * dx + dy * dy + dz * dz, d = Math.sqrt(q), c = (dx * s.d[0] + dy * s.d[1] + dz * s.d[2]) / d; if (c <= s.c0) continue;
          const face = -(dx * p.n[0] + dy * p.n[1] + dz * p.n[2]) / d; if (face <= 0) continue;
          let e = Math.min(1, (c - s.c0) / (s.c1 - s.c0)); e = ((e * e * (3 - 2 * e)) * face * s.power) / (q + 0.6); if (e < 0.002) continue;
          for (const k of solid) if (shaded(x, y, z, s.at, k)) { e = 0; break; }
          r += s.color.r * e; g += s.color.g * e; l += s.color.b * e;
        }
        this.data.set([half(Math.min(r, 60)), half(Math.min(g, 60)), half(Math.min(l, 60)), half(1)], ((p.y + j) * SIZE + p.x + i) * 4);
      }
    }
    this.texture.needsUpdate = true;
  }
}

/** Is there a block between a point on the floor and the lamp? */
function shaded(x: number, y: number, z: number, to: V3, b: Box): boolean {
  let t0 = 0.001, t1 = 1; const o = [x, y, z], lo = [b.box[0], 0, b.box[1]], hi = [b.box[2], b.high, b.box[3]];
  for (let k = 0; k < 3; k++) { const d = to[k] - o[k]; if (Math.abs(d) < 1e-6) { if (o[k] < lo[k] || o[k] > hi[k]) return false; continue; } let a = (lo[k] - o[k]) / d, c = (hi[k] - o[k]) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 >= t1) return false; }
  return true;
}
