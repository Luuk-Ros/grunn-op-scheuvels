import type { BikeKind, BikeSpot } from './contract';
import type { Collision, Wall } from './world/collision';
import type { Player } from './player';

export interface BikeEntry { id: number; spot: BikeSpot; taken: boolean; walls: Wall[] }

const CELL = 16;
const cellCoord = (v: number) => Math.floor(v / CELL);
const cellKey = (cx: number, cz: number) => (cx + 4096) * 8192 + cz + 4096;

const bikeSize = (kind: BikeKind): [number, number] =>
  kind === 'bakfiets' ? [1.15, 0.38] : [0.88, 0.28];

const rotFromHeading = (heading: number) => Math.atan2(Math.cos(heading), -Math.sin(heading));

/** Finds a dry, non-building parking spot beside (or under, if tight) the player. */
function findParkSpot(x: number, z: number, heading: number, y: number, kind: BikeKind, collision: Collision): { x: number; y: number; z: number; rot: number } {
  const rot = rotFromHeading(heading);
  const [halfLen] = bikeSize(kind);
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  const rx = -fz, rz = fx;
  const side = kind === 'bakfiets' ? 1.15 : 0.95;
  const rad = kind === 'bakfiets' ? 0.65 : 0.45;
  const endCheck = Math.max(0.4, halfLen * 0.75);

  const candidates: [number, number][] = [
    [x + rx * side, z + rz * side],
    [x - rx * side, z - rz * side],
    [x - fx * 1.15, z - fz * 1.15],
    [x + fx * 1.15, z + fz * 1.15],
    [x + rx * 0.85 - fx * 0.85, z + rz * 0.85 - fz * 0.85],
    [x - rx * 0.85 - fx * 0.85, z - rz * 0.85 - fz * 0.85],
    [x + rx * 1.5, z + rz * 1.5],
    [x - rx * 1.5, z - rz * 1.5],
    [x, z],
  ];

  // First pass: center and both ends on dry ground, clear of buildings and nearby colliders.
  for (const [cx, cz] of candidates) {
    if (collision.inWater(cx, cz)) continue;
    const f = collision.floor(cx, cz, y, 0.8);
    if (f.kind === 'ice' || Math.abs(f.y - y) >= 0.8) continue;
    if (collision.inBuilding(cx, cz, f.y) || !collision.free(cx, cz, f.y, rad)) continue;
    const f0x = cx - fx * endCheck, f0z = cz - fz * endCheck;
    const f1x = cx + fx * endCheck, f1z = cz + fz * endCheck;
    if (collision.inWater(f0x, f0z) || collision.inWater(f1x, f1z)) continue;
    if (collision.inBuilding(f0x, f0z, f.y) || collision.inBuilding(f1x, f1z, f.y)) continue;
    return { x: cx, y: f.y, z: cz, rot };
  }

  // Second pass: relaxed check requiring dry ground outside buildings.
  for (const [cx, cz] of candidates) {
    if (collision.inWater(cx, cz)) continue;
    const f = collision.floor(cx, cz, y, 0.8);
    if (f.kind === 'ice' || Math.abs(f.y - y) >= 1.2) continue;
    if (collision.inBuilding(cx, cz, f.y)) continue;
    return { x: cx, y: f.y, z: cz, rot };
  }

  return { x, y, z, rot };
}

/** Manages all parked and rideable bicycles in the city, their dynamic colliders, and spatial lookups. */
export class BikeFleet {
  private readonly entries: BikeEntry[] = [];
  private readonly grid = new Map<number, BikeEntry[]>();
  private readonly entryCell = new Map<number, number>();
  private active: BikeEntry | null = null;

  constructor(
    spots: BikeSpot[],
    private readonly collision: Collision,
    private onChange?: (id: number, spot: BikeSpot | null) => void,
  ) {
    spots.forEach((raw, id) => {
      const spot: BikeSpot = { ...raw };
      const entry: BikeEntry = { id, spot, taken: false, walls: this.addCollider(spot) };
      this.entries.push(entry);
      this.insertGrid(entry);
    });
  }

  get count(): number { return this.entries.length; }
  get all(): readonly BikeEntry[] { return this.entries; }
  get activeBike(): BikeEntry | null { return this.active; }

  setOnChange(fn: (id: number, spot: BikeSpot | null) => void) {
    this.onChange = fn;
  }

  nearest(x: number, z: number, y: number, maxDist = 2.4): BikeEntry | null {
    let best: BikeEntry | null = null;
    let bestDist = maxDist;
    const x0 = cellCoord(x - maxDist), x1 = cellCoord(x + maxDist);
    const z0 = cellCoord(z - maxDist), z1 = cellCoord(z + maxDist);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const bucket = this.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (const e of bucket) {
          if (e.taken || Math.abs(e.spot.y - y) >= 1.2) continue;
          const d = Math.hypot(e.spot.x - x, e.spot.z - z);
          if (d <= bestDist) {
            bestDist = d;
            best = e;
          }
        }
      }
    }
    return best;
  }

  mount(entry: BikeEntry, player: Player): boolean {
    if (entry.taken || this.active) return false;
    this.collision.removeWalls(entry.walls);
    entry.walls = [];
    entry.taken = true;
    this.active = entry;
    this.onChange?.(entry.id, null);
    player.mountBike(entry.spot.kind, entry.spot.rot, entry.spot.seed);
    return true;
  }

  dismount(player: Player): boolean {
    if (!this.active) return false;
    const parked = this.parkActiveAt(player.pos.x, player.pos.z, player.heading, player.pos.y);
    if (parked) player.dismountBike();
    return parked;
  }

  parkActiveAt(x: number, z: number, heading: number, y: number): boolean {
    const entry = this.active;
    if (!entry) return false;
    const spot = findParkSpot(x, z, heading, y, entry.spot.kind, this.collision);
    this.removeGrid(entry);
    entry.spot = { ...entry.spot, x: spot.x, y: spot.y, z: spot.z, rot: spot.rot };
    this.insertGrid(entry);
    entry.walls = this.addCollider(entry.spot);
    entry.taken = false;
    this.active = null;
    this.onChange?.(entry.id, entry.spot);
    return true;
  }

  /** Re-parks the currently ridden bike back at its last known spot (e.g. after a teleport/map jump). */
  restoreActive(): void {
    const entry = this.active;
    if (!entry) return;
    if (entry.walls.length) this.collision.removeWalls(entry.walls);
    entry.walls = this.addCollider(entry.spot);
    entry.taken = false;
    this.active = null;
    this.onChange?.(entry.id, entry.spot);
  }

  private addCollider(spot: BikeSpot): Wall[] {
    const [halfLen, halfWid] = bikeSize(spot.kind);
    return this.collision.addDynamicBox(spot.x, spot.y, spot.z, spot.rot, halfLen, halfWid);
  }

  private insertGrid(entry: BikeEntry) {
    const key = cellKey(cellCoord(entry.spot.x), cellCoord(entry.spot.z));
    this.entryCell.set(entry.id, key);
    const bucket = this.grid.get(key);
    if (bucket) bucket.push(entry);
    else this.grid.set(key, [entry]);
  }

  private removeGrid(entry: BikeEntry) {
    const key = this.entryCell.get(entry.id);
    if (key === undefined) return;
    this.entryCell.delete(entry.id);
    const bucket = this.grid.get(key);
    if (!bucket) return;
    const idx = bucket.indexOf(entry);
    if (idx !== -1) {
      bucket.splice(idx, 1);
      if (!bucket.length) this.grid.delete(key);
    }
  }
}
