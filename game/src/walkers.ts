// Where other people walk and skate: the middle of each street and each lap of the ice, led around whatever stands there and at the height of the real floor.
import type { Path, XZ } from './contract';
import type { Collision, WallKind } from './world/collision';
import type { WorldData } from './world/load';

const STEP = 1, BODY = 0.25, HEAD = 1.9;

/** The height to stand on at a point, for someone who is at height y; null where nobody can stand. */
export function footing(c: Collision, mode: Path['mode'], ignore: WallKind[] = []) {
  return (x: number, z: number, y: number): number | null => {
    const f = c.floor(x, z, y, 0.6);
    return (f.kind === 'ice') === (mode === 'skate') && f.kind !== 'ramp' && f.ceiling - f.y > HEAD && c.free(x, z, f.y, BODY, ignore) ? f.y : null;
  };
}

/** Cuts a line into the stretches people can really use: not through houses or trees, not over open ice, and not beyond the closed edge. */
function stretches(line: XZ[], c: Collision, mode: Path['mode'], closed: boolean): { line: [number, number, number][]; closed: boolean }[] {
  const stand = footing(c, mode), out: [number, number, number][][] = []; let run: [number, number, number][] = [], y: number | null = null, off = 0, whole = true;
  const stop = () => { if (run.length > 8) out.push(run); run = []; y = null; whole = false; };
  const pts = closed ? [...line, line[0]] : line;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / STEP)); if (l < 0.05) continue;
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      // A bridge starts on its deck; everything else on the ground, also below a viaduct.
      const from: number = y ?? (mode === 'skate' ? c.iceY : c.inWater(x, z) ? 99 : c.groundAt(x, z));
      let found: [number, number, number] | null = null;
      // Beside the line as well, nearest to where the last step was.
      for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5].sort((p, q) => Math.abs(p - off) + Math.abs(p) * 0.3 - Math.abs(q - off) - Math.abs(q) * 0.3)) {
        const px = x - ((bz - az) / l) * o, pz = z + ((bx - ax) / l) * o, h = stand(px, pz, from); if (h === null || (y !== null && Math.abs(h - y) > 0.6)) continue;
        found = [px, h, pz]; off = o; break;
      }
      if (found) { run.push(found); y = found[1]; } else { stop(); off = 0; }
    }
  }
  if (whole && run.length > 8) return [{ line: closed ? run.slice(0, -1) : run, closed }];
  stop(); return out.map((r) => ({ line: r, closed: false }));
}

export function placeWalkers(data: Pick<WorldData, 'routes' | 'streets'>, c: Collision, crowding: (street: string) => number): Path[] {
  const skate = footing(c, 'skate'), walk = footing(c, 'walk'), paths: Path[] = [];
  for (const r of data.routes) for (const s of stretches(Array.from({ length: r.length / 2 }, (_, i): XZ => [r[i * 2], r[i * 2 + 1]]), c, 'skate', true)) paths.push({ ...s, mode: 'skate', floor: skate });
  for (const s of data.streets) if (s.kind !== 'water' && s.line.length > 1) for (const q of stretches(s.line as XZ[], c, 'walk', false)) paths.push({ ...q, mode: 'walk', busy: crowding(s.name), floor: walk });
  return paths;
}
