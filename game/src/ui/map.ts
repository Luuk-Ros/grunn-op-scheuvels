import { stories } from '../stories';
import type { WorldData } from '../world/load';

export interface View { /** Middle of the picture in world metres. */ x: number; z: number; /** Pixels per metre. */ scale: number; w: number; h: number }
type Layers = Partial<Record<'road' | 'square' | 'grass' | 'rail' | 'far', number[][][]>>;
interface House { x0: number; z0: number; x1: number; z1: number; roof: Path2D; walls: Path2D; known: boolean }

const INK = { snow: '#e9eff3', road: '#cfd8e1', square: '#dde4ea', grass: '#dbe6df', rail: '#c3ccd6', ice: '#7fb9d6', far: '#a9cfe0', shore: '#5b93b3', deck: '#c2ccd6', deckEdge: '#8d9bab', wall: '#a7614f', roof: '#ffffff', knownWall: '#0f5a43', knownRoof: '#bfe3d0', edge: '#8b5548' };
/** How far a building leans up on the map, per metre of height. */
const LEAN = 0.38;

/** Draws Groningen from above, with snow on the roofs and the south walls just in sight. */
export class CityMap {
  private readonly flat: { path: Path2D; fill: string }[] = [];
  private readonly water = new Path2D(); private readonly decks = new Path2D();
  private readonly houses: House[];

  constructor(data: WorldData, layers: Layers, known: Set<string>) {
    for (const k of ['grass', 'square', 'rail', 'road', 'far'] as const) {
      const path = new Path2D();
      for (const poly of layers[k] ?? []) for (const ring of poly) {
        let x = 0, z = 0;
        for (let i = 0; i < ring.length; i += 2) { x += ring[i]; z += ring[i + 1]; if (i) path.lineTo(x / 10, z / 10); else path.moveTo(x / 10, z / 10); }
        path.closePath();
      }
      this.flat.push({ path, fill: INK[k] });
    }
    const trace = (path: Path2D, ring: ArrayLike<readonly [number, number]>) => { for (let i = 0; i < ring.length; i++) { const [x, z] = ring[i]; if (i) path.lineTo(x, z); else path.moveTo(x, z); } path.closePath(); };
    for (const p of data.water) for (const r of [p.outer, ...p.holes]) trace(this.water, r);
    for (const d of data.decks) trace(this.decks, d.outer);
    this.houses = data.buildings.map((b) => house(b, known.has(b.id))).sort((a, b) => a.z1 - b.z1);
  }

  draw(c: CanvasRenderingContext2D, v: View) {
    const s = v.scale;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = INK.snow; c.fillRect(0, 0, v.w, v.h);
    c.setTransform(s, 0, 0, s, v.w / 2 - v.x * s, v.h / 2 - v.z * s);
    c.lineJoin = 'round'; c.lineWidth = 0.4;
    // The stroke closes the seams between the 200 m tiles.
    for (const l of this.flat) { c.fillStyle = c.strokeStyle = l.fill; c.fill(l.path, 'evenodd'); c.stroke(l.path); }
    c.fillStyle = INK.ice; c.fill(this.water, 'evenodd'); c.strokeStyle = INK.shore; c.lineWidth = Math.max(0.6, 0.8 / s); c.stroke(this.water);
    c.fillStyle = INK.deck; c.fill(this.decks); c.strokeStyle = INK.deckEdge; c.lineWidth = Math.max(0.4, 0.6 / s); c.stroke(this.decks);
    const x0 = v.x - v.w / 2 / s, x1 = v.x + v.w / 2 / s, z0 = v.z - v.h / 2 / s, z1 = v.z + v.h / 2 / s;
    c.lineWidth = 0.35; c.strokeStyle = INK.edge;
    for (const h of this.houses) {
      if (h.x1 < x0 || h.x0 > x1 || h.z1 < z0 || h.z0 > z1) continue;
      c.fillStyle = h.known ? INK.knownWall : INK.wall; c.fill(h.walls);
      c.fillStyle = h.known ? INK.knownRoof : INK.roof; c.fill(h.roof, 'evenodd');
      if (s > 0.9) c.stroke(h.roof);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    // The story boards, as small yellow signs.
    const r = 4.5 * Math.min(2, devicePixelRatio);
    for (const { at: [x, z] } of stories) { c.beginPath(); c.roundRect((x - v.x) * s + v.w / 2 - r * 1.25, (z - v.z) * s + v.h / 2 - r, r * 2.5, r * 2, r * 0.4); c.fillStyle = '#f6c343'; c.fill(); c.lineWidth = r * 0.45; c.strokeStyle = '#11291f'; c.stroke(); }
  }
}

function house(b: WorldData['buildings'][number], known: boolean): House {
  const roof = new Path2D(), walls = new Path2D(), up = Math.min(60, Math.max(2, b.t - b.g)) * LEAN;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of b.r) {
    for (let i = 0, n = r.length; i < n; i += 2) {
      const x = r[i], z = r[i + 1], u = r[(i + 2) % n], w = r[(i + 3) % n];
      if (i) roof.lineTo(x, z - up); else roof.moveTo(x, z - up);
      // One winding for every wall, so that walls that overlap do not cancel out.
      const [ax, az, bx, bz] = x < u ? [x, z, u, w] : [u, w, x, z];
      walls.moveTo(ax, az); walls.lineTo(bx, bz); walls.lineTo(bx, bz - up); walls.lineTo(ax, az - up); walls.closePath();
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    roof.closePath();
  }
  return { x0, z0: z0 - up, x1, z1, roof, walls, known };
}

/** Streets and green for the map; the game goes on without them. */
export async function loadLayers(): Promise<Layers> {
  try { const r = await fetch(`${import.meta.env.BASE_URL}world/kaart.json`); if (r.ok) return await r.json(); } catch (e) { console.warn('kaart.json ontbreekt', e); }
  return {};
}

/** The arrow for the player; heading as in Player: 0 is north, positive turns left. */
export function drawArrow(c: CanvasRenderingContext2D, x: number, y: number, heading: number, size: number) {
  c.save(); c.translate(x, y); c.rotate(-heading);
  c.beginPath(); c.moveTo(0, -size); c.lineTo(size * 0.72, size * 0.8); c.lineTo(0, size * 0.42); c.lineTo(-size * 0.72, size * 0.8); c.closePath();
  c.lineJoin = 'round'; c.lineWidth = size * 0.42; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#d3322b'; c.fill();
  c.restore();
}
