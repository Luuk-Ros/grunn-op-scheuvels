// Gives every street light something to stand on or hang from. The map data only has a spot and a kind.
import type { Collision } from './world/collision';
import type { WorldData } from './world/load';

export interface Post { x: number; y: number; z: number }
/** On a facade: (x, y, z) is the lantern, (nx, nz) points away from the wall, `ground` is the street below. */
export interface Arm extends Post { nx: number; nz: number; ground: number }
/** Over the street: a cable from a to b, with the lantern on it. */
export interface Cable extends Post { ground: number; a: [number, number, number]; b: [number, number, number] }
export interface StreetLights { posts: Post[]; arms: Arm[]; cables: Cable[] }

/** Distance between a facade and the lantern on it. */
export const REACH = 0.55;

/** Spots where the house has no wall at the height of a lantern (the test in tools/drive.mjs lists them); they get none. */
const NO_WALL = [[382.1, 179], [206.9, -195], [190.7, -187.5], [12.6, -174.6], [25.1, 340], [-33.6, 71.3], [453.5, 149.6], [456.6, -424.2], [78.7, -221], [90.5, -65.2]];
const loose = (x: number, z: number) => NO_WALL.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.8);
/** City lamppost snapped onto the Groninger Museum entrance bridge deck. */
const NO_POST = [[244, 526]];

export function placeLights(data: Pick<WorldData, 'lamps' | 'lanterns' | 'buildings'>, c: Collision): StreetLights {
  const posts: Post[] = [], arms: Arm[] = [], cables: Cable[] = [];
  // The map has some lanterns right in front of a passage under a house, where a post would stand in the way.
  const mouths = data.buildings.flatMap((b) => (b.over ?? []).flatMap((o) => o.r.flatMap((r) => {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; if (Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]) > 1.4) out.push([r[i], r[i + 1], r[j], r[j + 1]]); }
    return out;
  })));
  const blocks = (x: number, z: number) => mouths.some(([ax, az, bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz); if (t < 0 || t > 1 || Math.hypot(x - ax - dx * t, z - az - dz * t) > 2) return false;
    // Only where you can walk through: a facade that leans out a little is no passage.
    const l = Math.hypot(dx, dz), mx = ax + dx * t, mz = az + dz * t, open = (d: number) => { const px = mx - (dz / l) * d, pz = mz + (dx / l) * d; return c.free(px, pz, c.groundAt(px, pz), 0.35); };
    return [1, 2, 3].every((d) => open(d) && open(-d));
  });
  const post = (x: number, z: number) => {
    if (NO_POST.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.5)) return;
    const g = c.groundAt(x, z); if (blocks(x, z)) return;
    if (c.inWater(x, z)) {
      const deck = c.floor(x, z, 50); if (deck.kind === 'deck') return posts.push({ x, y: deck.y, z });
      const q = c.nearest(x, z, 4, ['quay']); if (!q) return;
      const a = q.px - q.nx * 0.7, b = q.pz - q.nz * 0.7; if (c.inWater(a, b) || c.inBuilding(a, b, c.groundAt(a, b))) return;
      return posts.push({ x: a, y: c.groundAt(a, b), z: b });
    }
    if (c.inBuilding(x, z, g)) {
      const f = c.facade(x, z, 6, g + 2, 0.7); if (!f || c.inWater(f.x, f.z)) return;
      return posts.push({ x: f.x, y: c.groundAt(f.x, f.z), z: f.z });
    }
    posts.push({ x, y: c.floor(x, z, g + 2.5).y, z });
  };
  const arm = (x: number, z: number, reach: number) => {
    const ground = c.groundAt(x, z), f = c.facade(x, z, reach, ground + 4.2, REACH); if (!f) return false;
    const g = c.floor(f.x, f.z, c.groundAt(f.x, f.z) + 1).y, y = g + 3.6;
    // Two lanterns side by side on one wall would be a mistake in the data.
    if (!loose(f.x - f.nx * REACH, f.z - f.nz * REACH) && !arms.some((a) => Math.hypot(a.x - f.x, a.z - f.z) < 1.5)) arms.push({ ...f, y, ground: g });
    return true;
  };
  const cable = (x: number, z: number) => {
    const ground = c.groundAt(x, z); if (c.inBuilding(x, z, ground)) return false;
    for (const h of [6.6, 3.95]) {
      let best: Cable | null = null, least = 18;
      for (let i = 0; i < 24; i++) {
        const t = (i * Math.PI) / 24, dx = Math.sin(t), dz = Math.cos(t), y = ground + h;
        const p = c.ray(x, z, dx, dz, 15, y + 0.8), q = c.ray(x, z, -dx, -dz, 15, y + 0.8);
        if (p + q >= least || p < 0.8 || q < 0.8) continue;
        if (Math.abs(p - c.ray(x, z, dx, dz, 15, y - 0.3)) >= 0.6 || Math.abs(q - c.ray(x, z, -dx, -dz, 15, y - 0.3)) >= 0.6) continue;
        if (Math.max(p, q) > Math.min(p, q) * 3.5 + 3) continue;
        least = p + q; best = { x, y: y - (h < 5 ? 0.35 : 0.55), z, ground, a: [x + dx * p, y + 0.015 * p, z + dz * p], b: [x - dx * q, y + 0.015 * q, z - dz * q] };
      }
      if (best) { const { a, b } = best as Cable; if (!loose(a[0], a[2]) && !loose(b[0], b[2])) cables.push(best); return true; }
    }
    return false;
  };
  for (let i = 0; i < data.lamps.length; i += 2) post(data.lamps[i], data.lamps[i + 1]);
  for (let i = 0; i < data.lanterns.length; i += 3) {
    const [x, z, over] = data.lanterns.slice(i, i + 3);
    if ((over && cable(x, z)) || arm(x, z, over ? 9 : 4)) continue;
    post(x, z);
  }
  return { posts, arms, cables };
}
