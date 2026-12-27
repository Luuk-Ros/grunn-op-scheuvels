// The turquoise plinths with the forecourts, the oval square between the pavilions and the round link to the east.
import { Kit } from './kit';
import type { Opening, P2, P3 } from './kit';
import { AXIS, cap, collider, discRailing, disc, dripSkin, edges, globeLamp, mirror, offset, onIsland, rect, reskin, SNOW } from './museum-lib';

export const DECK = 4.5;
/** Where the totem stands: to the side, so the entrance stays in sight. */
const TOTEM: P2 = [-9, AXIS - 4.6];
const N = 9, HL = 7.92;
/** Half width of the oval square at a distance dv from the axis. */
const half = (dv: number): number => 2.4 + (Math.sqrt(14.4 ** 2 - dv ** 2) - (14.4 - 2.37));
/** Side of the oval from the south neck up to the arm; s = -1 west, 1 east. */
const bulge = (s: number, inner = 0): P2[] => Array.from({ length: N + 1 }, (_, i): P2 => {
  const dv = HL + (1.75 - HL) * (i / N);
  return [-6.4 + s * (half(dv) - inner), AXIS + dv];
});
const flip = (l: P2[]): P2[] => l.map(([u, v]): P2 => [u, mirror(v)]);

// Outline of everything south of the axis, from the west arm round to the round link; the north half mirrors it.
const south: P2[] = [[-27.4, -0.4], ...bulge(-1).reverse(), [-8.8, 8.1], [-17.7, 8.1], [-17.7, 21.2], [25.75, 21.2], [25.6, 8.6], [22.05, 8.6], [22.05, 3.4], [26.7, 3.4], [26.7, -0.45]];
const outline: P2[] = [...south, ...flip(south).reverse()];
const pondS: P2[] = [[6.65, -0.43], ...bulge(1).reverse(), [-4, 8.1], [9.95, 8.1], [9.95, 3.4], [6.65, 3.4]];
const pondN = flip(pondS);
const RC: P2 = [35.9, AXIS], RR = 5.65;
const round: P2[] = [[26.7, -0.45], ...Array.from({ length: 11 }, (_, i): P2 => { const a = -1.27 + (i * 2.54) / 10; return [RC[0] + RR * Math.sin(a), RC[1] + RR * Math.cos(a)]; }), [47.6, -0.45]];
const ring: P2[] = [...round, ...flip(round).reverse()];

/** Every `n`th point and the last: railings need longer bays than the walls. */
const thin = (l: P2[], n: number): P2[] => l.filter((_, i) => i % n === 0 || i === l.length - 1);

/** Railing lines on the south half, a little inside the edge. */
const railsSouth: P2[][] = [
  [[-27.6, -0.6], ...thin(bulge(-1, 0.2), 3).reverse(), [-8.6, 8.3], [-17.5, 8.3], [-17.5, 21], [-8.45, 21]],
  [[6.5, -0.6], ...thin(bulge(1, 0.2), 3).reverse(), [-4.2, 8.3], [6.3, 8.3]],
  [[-4.2, 21], [6.3, 21]],
  round.filter((_, i) => i < 2 || i > 10 || i % 2 === 1).map(([u, v], i, r): P2 => (i === 0 || i === r.length - 1 ? [u, v - 0.2] : [RC[0] + (u - RC[0]) * 0.965, RC[1] + (v - RC[1]) * 0.965])),
];
export const rails: P2[][] = [...railsSouth, ...railsSouth.map(flip)];

function draw() {
  const k = new Kit(43);
  const arch = (x: number, lit: boolean): Opening => ({ x: x - 0.55, y: 1.2, w: 1.1, h: 2, arch: 0.55, cols: 1, rows: 1, fill: lit ? 'lit' : 'dark', frame: null, sill: null, depth: 0.35 });
  const wallOf = (r: P2[], hole: boolean, color: number, holes: (l: number, p: P2, q: P2) => number[]) => edges(k, r, (l, i, p, q) => {
    const list = holes(l, p, q);
    k.wall('brick', color, [[0, 1.05], [l, 1.05], [l, DECK - 0.12], [0, DECK - 0.12]], list.map((x, j) => arch(x, (i + j) % 4 === 0)));
    // Stone foot, standing a little proud, and the brown coping.
    k.box('plain', 0xcdbfa0, l / 2, 0, 0.03, l + 0.06, 1.05, 0.12, 'bs');
    k.box('plain', 0x9d8a78, l / 2, DECK - 0.12, -0.13, l + 0.1, 0.16, 0.42, 'b');
    for (const x of list) {
      // Pale raised moulding around the porthole.
      const pt = (a: number, rr: number): P2 => a <= 0 ? [x + rr, 1.2] : a >= 10 ? [x - rr, 1.2] : [x + rr * Math.cos(((a - 1) * Math.PI) / 8), 2.65 + rr * Math.sin(((a - 1) * Math.PI) / 8)];
      for (let a = 0; a < 10; a++) {
        const [ax, ay] = pt(a, 0.55), [bx, by] = pt(a, 0.71), [cx, cy] = pt(a + 1, 0.71), [dx, dy] = pt(a + 1, 0.55);
        k.quad('plain', 0xb7d3d3, [ax, ay, 0.07], [bx, by, 0.07], [cx, cy, 0.07], [dx, dy, 0.07]);
        k.quad('plain', 0x9fc0c1, [bx, by, 0], [cx, cy, 0], [cx, cy, 0.07], [bx, by, 0.07]);
      }
    }
  }, hole);
  const teal = 0x8bbfc2;
  wallOf(offset(outline, 0.1), false, teal, (l, p, q) => {
    const west = p[0] < -17 && q[0] < -17 && l > 10, end = Math.abs(p[1] - q[1]) < 0.1;
    if (west) return [2.2, 4.9, 7.6, 10.3];                                           // west faces of both blocks
    if (l > 40) return p[1] > 0 ? [2, 4.6, 7.2, 14.6, 17.8, 21] : [l - 2, l - 4.6, l - 7.2, l - 14.6, l - 17.8, l - 21]; // canal faces
    if (end && l > 14) return [2.3, 5.4, 8.5, 11.6, 14.6];                            // arm to the drum
    if (end && l > 8 && p[0] < 0) return [2.6, 5.9];                                  // inner corners
    return [];
  });
  for (const p of [pondS, pondN]) wallOf(offset(p, -0.1), true, teal, (l, a, b) => (l > 12 && Math.abs(a[1] - b[1]) < 0.1 ? [3, 6.4, 9.8] : []));
  wallOf(offset(ring, 0.1), false, 0xb4c6ca, () => []);

  // Pavement: snow with the pale blue concrete left visible along the edges.
  const holes = [pondS, pondN].map((p) => offset(p, -0.1));
  cap(k, 'plain', 0xaecbdc, offset(outline, 0.1), DECK, holes); cap(k, 'plain', 0xaecbdc, offset(ring, 0.1), DECK);
  const inset = 0.75, y = DECK + 0.03;
  for (const f of [(l: P2[]) => l, flip]) {
    cap(k, 'snow', SNOW, f(rect(-17.7 + inset, 8.1 + inset, 6.4, 21.2 - inset)), y);
    cap(k, 'snow', SNOW, f([[-6.4 - half(HL) + inset, 8.1 + inset], ...bulge(-1, inset), [-6.4, AXIS], ...bulge(1, inset).reverse(), [-6.4 + half(HL) - inset, 8.1 + inset]]), y);
  }
  cap(k, 'snow', SNOW, rect(-27.4, AXIS - 1.2, -6.4, AXIS + 1.2), y); cap(k, 'snow', SNOW, rect(-6.4, AXIS - 1.2, 6.6, AXIS + 1.2), y + 0.005);
  cap(k, 'snow', SNOW, disc(RC[0], RC[1], RR - inset, 24), y); cap(k, 'snow', SNOW, rect(26.7, AXIS - 1, 47.6, AXIS + 1), y + 0.005);

  for (const r of rails) discRailing(k, r.map(([u, v]): P3 => [u, DECK + 0.04, v]));

  // Globe lamps on brackets outside the railing.
  const lamp = (u: number, v: number, du: number, dv: number) => {
    globeLamp(k, u + du * 0.38, v + dv * 0.38, 3.2, 4.2);
    for (const h of [3.35, 3.8]) k.box('plain', 0xb4bdc6, u + du * 0.2, h, v + dv * 0.2, du ? 0.4 : 0.12, 0.14, dv ? 0.4 : 0.12);
  };
  for (const m of [(v: number) => v, mirror]) {
    const d = m(1) > m(0) ? 1 : -1;
    for (const u of [-15.2, -10.4, 1.5, 5]) lamp(u, m(21.2), 0, d);
    for (const v of [10.4, 18.6]) lamp(-17.7, m(v), -1, 0);
    lamp(-15.2, m(8.1), 0, -d); lamp(1, m(8.1), 0, -d);
    for (const u of [-24.2, -14]) lamp(u, m(-0.4), 0, d);
    lamp(1.8, m(-0.43), 0, d); lamp(RC[0], m(AXIS + RR), 0, d); lamp(28.3, m(-0.45), 0, d);
  }

  // The painted totem beside the way to the entrance: own free version of stacked coloured shapes.
  k.at(TOTEM[0], DECK, TOTEM[1], 0.3, () => {
    k.lathe('plain', 0xb9a48d, [[0, 0], [0.55, 0], [0.55, 0.16], [0.48, 0.2], [0, 0.2]], 28);
    k.lathe('plain', 0x2a49c0, [[0.2, 0.2], [0.2, 1.35]], 24); for (const y of [0.5, 0.8, 1.1]) k.lathe('plain', 0xf0c22d, [[0.2, y - 0.03], [0.235, y], [0.2, y + 0.03]], 24);
    const bead = (c: number, y: number, r: number, h: number) => k.lathe('plain', c, Array.from({ length: 9 }, (_, i): P2 => [Math.max(0.12, r * Math.sin((i * Math.PI) / 8)), y - (h / 2) * Math.cos((i * Math.PI) / 8)]), 28);
    bead(0xd9402f, 1.55, 0.46, 0.46); k.lathe('plain', 0xf3efe6, [[0.16, 1.72], [0.16, 1.95]], 20); bead(0x3f9fd0, 2.12, 0.36, 0.4); bead(0xf0c22d, 2.46, 0.26, 0.32);
    k.lathe('plain', 0x4aa65a, [[0.12, 2.6], [0.52, 2.72], [0.5, 2.78], [0.12, 2.9]], 28); bead(0xcf3b35, 3.12, 0.3, 0.5); k.lathe('plain', 0x1d1c24, [[0.1, 3.32], [0.03, 3.75], [0, 3.76]], 16);
    k.lathe('snow', SNOW, [[0.47, 2.77], [0.3, 2.86], [0.12, 2.88]], 20);
  });
  return reskin(k.build('museum-plein'), { brick: dripSkin() });
}

const top = DECK - 0.1;
const oval: P2[] = [...bulge(-1), ...flip(bulge(-1)).reverse(), ...flip(bulge(1)), ...bulge(1).reverse()];
const blocks: P2[][] = [
  rect(-17.7, 8.1, 25.75, 21.2), rect(-17.7, mirror(21.2), 25.75, mirror(8.1)), rect(-8.8, mirror(8.1), -4, 8.1), oval,
  rect(-27.5, -3.9, -11, -0.4), rect(-2, -3.9, 26.7, -0.4), rect(6.65, -7.7, 26.7, 3.4), rect(9.95, -12.4, 22.05, 8.1),
  rect(26.7, -3.85, 47.6, -0.45), disc(RC[0], RC[1], RR, 20),
];
/** Thin strips along the railings so walkers stay on the deck. */
export const fence = (line: P2[], y0: number, y1: number) => line.slice(1).map((b, i) => {
  const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [(-(b[1] - a[1]) / l) * 0.06, ((b[0] - a[0]) / l) * 0.06];
  return collider([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], y0, y1);
});
/** Forecourts, oval square and arms: everything at the level of the entrance. */
export const plaza: P2[][] = [
  rect(-17.7, 8.1, 6.4, 21.2), rect(-17.7, mirror(21.2), 6.4, mirror(8.1)), rect(-8.8, mirror(8.1), -4, 8.1), oval,
  rect(-27.5, -3.9, -11, -0.4), rect(-2, -3.9, 8.2, -0.4), rect(26.7, -3.85, 47.6, -0.45), disc(RC[0], RC[1], RR, 20),
];
export const plein = onIsland({
  id: 'museum-plein', name: 'Museumeiland', replaces: ['0014100010910697'],
  colliders: [...blocks.map((b) => collider(b, 0, top)), ...rails.flatMap((r) => fence(r, DECK, DECK + 1.1)), collider(disc(TOTEM[0], TOTEM[1], 0.55, 10), DECK, DECK + 4)],
}, [5, AXIS], draw);
