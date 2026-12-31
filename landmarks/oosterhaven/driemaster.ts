// The three-master along the Oosterkade (mooring Oosterkade 1002), where people go to eat pancakes.
// Ship frame: +x is the bow (west), +z the quay, y = 0 the ice. Distances were read from the 5 cm aerial photos of 2025 and 2026,
// colours and the shape of the cabins from two photos taken on the quay.
import * as THREE from 'three';
import type { Landmark } from '../centrum/types';
import { Kit, type Opening, type P2, type P3 } from '../diep/kit';
import { Yard, anchor, gear, house, lamps, makeHull, rail, roof, spar, type Form, type Hull } from '../diep/noorderhaven-schepen';

const ICE = 0.53, QUAY = 2.22 - ICE;                     // height of the quay above the ice
const BOW: P2 = [1082.0, 14.35], STERN: P2 = [1126.15, -7.85], BEAM = 6.6;
const L = Math.hypot(BOW[0] - STERN[0], BOW[1] - STERN[1]), h = L / 2;
const MID: P2 = [(BOW[0] + STERN[0]) / 2, (BOW[1] + STERN[1]) / 2], U: P2 = [(BOW[0] - STERN[0]) / L, (BOW[1] - STERN[1]) / L];
/** From the ship frame to the map. */
const world = (x: number, z: number): P2 => [+(MID[0] + U[0] * x - U[1] * z).toFixed(2), +(MID[1] + U[1] * x + U[0] * z).toFixed(2)];
/** Distance from the middle of the ship to the quay wall, which runs almost parallel to it. */
const quayAt = (x: number) => 4.84 - x * 0.0132;

const SNOW = 0xf4f8ff, BLACK = 0x17191b, WHITE = 0xeceae2, BROWN = 0x3a2b26, WOOD = 0x8a4f28, TABLE = 0x6b4430, CLOTH = 0x2b2120, ZINC = 0x8b9498, SPAR = 0x33241c, WIRE = 0x35383b, RAIL = 0xe6e8e6, STEEL = 0x9aa2a5, RED = 0xa3271f;
const FORM: Form = { L, B: BEAM, H: 1.95, bowL: 8, sternL: 5.2, bowP: 0.8, sternP: 0.5, bowRise: 0.9, sternRise: 0.35, rakeB: 0.7, rakeS: 1.1, flare: 0.16, bulwark: 0.12 };
const FORE = 12.5, MAIN = 0.7, MIZZEN = -11.8;            // masts
const WELL: P2 = [2.9, 17.0], WELL_Z = 2.35, FLOOR = 1.8, COAMING = 2.78; // the terrace, between low steel walls
const DOOR = -15.7, GANGWAYS = [9.0, DOOR];

/** Walls along a closed outline, counter-clockwise seen from the ice side up: along +z the line runs towards the bow. */
function walls(k: Kit, pts: P2[], y: number, hh: number, color: number, open: (i: number, len: number) => Opening[] = () => []): void {
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    k.at(a[0], y, a[1], Math.atan2(a[1] - b[1], b[0] - a[0]), () => k.wall('plain', color, [[0, 0], [len, 0], [len, hh], [0, hh]], open(i, len)));
  });
}
const box = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
/** Lit window with a wooden frame and a slightly arched head. */
const pane = (x: number, y: number, w: number, hh: number, o: Partial<Opening> = {}): Opening => ({ x: x - w / 2, y, w, h: hh, arch: 0.14, depth: 0.05, sill: null, frame: WOOD, cols: 2, rows: 1, fill: 'lit', ...o });

function decks(k: Kit, H: Hull): void {
  const cuts = new Set<number>([...WELL]);
  for (let i = 0; i <= 28; i++) cuts.add(-h * 0.995 + (L * 0.99 * i) / 28);
  const xs = [...cuts].sort((a, b) => a - b), c = 0xe9eff7;
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1], A = H.half(a), B = H.half(b), ya = H.deck(a), yb = H.deck(b);
    if (a < WELL[0] || b > WELL[1]) { k.quad('snow', c, [a, ya, A], [b, yb, B], [b, yb, -B], [a, ya, -A]); continue; }
    for (const s of [1, -1]) {
      const q: P3[] = [[a, ya, s * A], [b, yb, s * B], [b, yb, s * WELL_Z], [a, ya, s * WELL_Z]]; if (s < 0) q.reverse();
      k.quad('snow', c, q[0], q[1], q[2], q[3]);
    }
  }
}

/** Tables and benches behind the coaming, waiting under the snow for spring; a lantern on some of them. */
function terrace(y: Yard): void {
  const { k } = y, w = WELL_Z, m = (WELL[0] + WELL[1]) / 2, l = WELL[1] - WELL[0];
  k.quad('snow', 0xdfe7f1, [WELL[0], FLOOR, w], [WELL[1], FLOOR, w], [WELL[1], FLOOR, -w], [WELL[0], FLOOR, -w]);
  for (const s of [1, -1]) {
    k.box('plain', BROWN, m, FLOOR - 0.05, s * w, l, COAMING - FLOOR, 0.1); k.box('snow', SNOW, m, COAMING - 0.05, s * w, l, 0.05, 0.13, 'b');
    k.railing([[WELL[0] + 0.2, COAMING - 0.05, s * w], [WELL[1] - 0.2, COAMING - 0.05, s * w]], { h: 0.5, step: 2.1, color: RAIL, rails: 1, t: 0.06 });
  }
  for (const x of WELL) k.box('plain', BROWN, x, FLOOR - 0.05, 0, 0.1, COAMING - FLOOR, w * 2);
  const table = (x: number, z: number, lit: boolean) => {
    k.box('plain', TABLE, x, FLOOR + 0.72, z, 1.5, 0.06, 0.75); k.snow(x, FLOOR + 0.78, z, 1.46, 0.72, 0.1);
    for (const e of [-0.55, 0.55]) k.box('metal', 0x2a2d30, x + e, FLOOR, z, 0.08, 0.72, 0.08, 'tb');
    for (const e of [-0.62, 0.62]) { k.box('plain', TABLE, x, FLOOR + 0.42, z + e, 1.5, 0.05, 0.26); k.snow(x, FLOOR + 0.47, z + e, 1.46, 0.24, 0.07); }
    if (lit) { k.box('metal', 0x2a2d30, x, FLOOR + 0.86, z, 0.18, 0.04, 0.18); k.box('window-lit', 0xffe2b0, x, FLOOR + 0.9, z, 0.13, 0.2, 0.13, 'tb'); k.box('metal', 0x2a2d30, x, FLOOR + 1.1, z, 0.18, 0.05, 0.18); }
  };
  for (let i = 0; i < 6; i++) table(4.3 + i * 2.2, -1.35, i % 2 === 0);
  table(4.3, 1.25, false); table(15.3, 1.2, true);
  // The little house over the stairs: brown below, white above, with the air duct of the kitchen on its roof.
  const p = box(6.3, 12, 0.0, 2.25), top = FLOOR + 2.5;
  walls(k, p, FLOOR, 1.3, BROWN); walls(k, p, FLOOR + 1.3, 1.2, WHITE, (i, len) => (i === 0 || i === 2 ? [1.1, len / 2, len - 1.1].map((x) => pane(x, 0.25, 0.95, 0.7)) : []));
  roof(k, 6.15, 12.15, 2.5, top, 0.14, BROWN, 0.14);
  k.box('metal', ZINC, 10.9, top + 0.1, 1.1, 0.6, 0.45, 0.6); k.box('metal', ZINC, 10.6, top + 0.5, 1.1, 1.5, 0.5, 0.7); k.snow(10.6, top + 1.0, 1.1, 1.45, 0.66, 0.1);
  const at = (z: number, e: number) => new THREE.Vector3(6.27, FLOOR + e, z);
  y.name('TERRAS', '#2a2220', '#eceae2', [{ lo: at(0.3, 1.55), hi: at(0.3, 2.1) }, { lo: at(1.95, 1.55), hi: at(1.95, 2.1) }]);
}

function rig(y: Yard, H: Hull, x: number, boom: number, up: number, text = ''): void {
  const { k } = y, d = H.deck(x), tall = 20.5, cap = d + tall * 0.66, top = d + tall;
  spar(k, SPAR, [x, d - 0.4, 0], [x, cap + 0.7, 0], 0.23, 0.17, 10);
  spar(k, 0xd8d2c2, [x + 0.32, cap - 1.6, 0], [x + 0.32, top, 0], 0.12, 0.05, 8);   // pale topmast in front of the lower mast
  for (const e of [-1.5, 0.5]) k.box('plain', SPAR, x + 0.14, cap + e, 0, 0.8, 0.16, 0.46);
  k.box('plain', SPAR, x + 0.1, cap - 1.34, 0, 0.14, 0.1, 2.4); k.box('snow', SNOW, x + 0.1, cap - 1.24, 0, 0.13, 0.05, 2.3, 'b');
  for (const s of [1, -1]) {
    for (const e of [-1.1, -0.4, 0.3]) k.bar('metal', WIRE, [x + e, H.top(x + e), s * (H.half(x + e) + 0.06)], [x, cap - 1.3, s * 0.14], 0.032);
    k.bar('metal', WIRE, [x - 0.7, H.top(x), s * (H.half(x) + 0.06)], [x + 0.1, cap - 1.3, s * 1.15], 0.026);
    k.bar('metal', WIRE, [x + 0.1, cap - 1.25, s * 1.15], [x + 0.32, top - 0.5, 0], 0.026);
  }
  // Boom under its dark cover, with a ridge of snow; `text` is painted on the cover.
  const b = d + up, e = x - boom, z = 0.19;
  spar(k, SPAR, [x - 0.25, b, 0], [e, b + 0.12, 0], 0.12, 0.1, 8);
  k.bar('plain', CLOTH, [x - 0.3, b + 0.42, 0], [e + 0.5, b + 0.46, 0], z * 2, 0.86);
  k.bar('snow', SNOW, [x - 0.4, b + 0.88, 0], [e + 0.6, b + 0.92, 0], 0.34, 0.09);
  if (text) for (const s of [1, -1]) {
    const c = (x + e) / 2, a = (q: number, v: number) => new THREE.Vector3(c + s * q, b + 0.44 + v, s * (z + 0.015));
    y.name(text, '#d9d6cf', '#2b2120', [{ lo: a(-2.6, -0.3), hi: a(-2.6, 0.3) }, { lo: a(2.6, -0.3), hi: a(2.6, 0.3) }], false);
  }
  // The gaff stands up, as on the real ship, with strings of lamps from its peak.
  const throat: P3 = [x - 0.2, d + tall * 0.5, 0], peak: P3 = [x - 5.2, d + tall * 0.7, 0];
  spar(k, SPAR, throat, peak, 0.12, 0.08, 8); k.bar('snow', SNOW, [throat[0], throat[1] + 0.13, 0], [peak[0], peak[1] + 0.1, 0], 0.1, 0.05);
  k.bar('metal', WIRE, peak, [x, cap + 0.4, 0], 0.026); k.bar('metal', WIRE, peak, [e + 0.2, b + 0.2, 0], 0.026);
  lamps(k, peak, [e + 0.3, b + 1.0, 0], 0.15); lamps(k, peak, [x - 0.3, throat[1] - 0.5, 0], 0.5); lamps(k, [x - 0.35, throat[1] - 0.5, 0], [x - 0.5, b + 1.1, 0], 0);
}

/** The dining room in the hold: a brown coaming with arched windows under a zinc roof. */
function hold(k: Kit, H: Hull): void {
  const x0 = -10.4, x1 = 0.1, y = H.deck(0), hh = 1.05;
  walls(k, box(x0, x1, -2.45, 2.45), y, hh, BROWN, (i, len) => (i % 2 ? [] : Array.from({ length: 10 }, (_, j) => pane((len * (j + 0.5)) / 10, 0.3, 0.78, 0.56, { arch: 0.2 }))));
  roof(k, x0 - 0.1, x1 + 0.1, 5.3, y + hh, 0.42, ZINC, 0.13);
}

/** After part: the low white cabin that follows the stern, and the entrance house with its wooden door. */
function after(k: Kit, H: Hull): void {
  const y = H.deck(-15), xs = [-23.4, -22.4, -20.4, -17.3], z = xs.map((x) => Math.max(0.5, H.half(x) - 0.62)), hh = 1.75;
  const p: P2[] = [...xs.map((x, i): P2 => [x, z[i]]), ...xs.map((x, i): P2 => [x, -z[i]]).reverse()];
  walls(k, p, y, hh, WHITE, (i, len) => ([1, 2, 4, 5].includes(i) ? (len > 2.5 ? [len * 0.3, len * 0.75] : [len / 2]).map((x) => pane(x, 0.75, 0.95, 0.62)) : []));
  k.prism('snow', 0xe9eff7, p, y + hh - 0.02, y + hh + 0.09, { bottom: false });
  const deck = y + hh + 0.06, line = p.map(([a, b]): P3 => [a + (a < -23 ? 0.1 : 0), deck, b * 0.96]);
  k.railing([line[3], line[2], line[1], line[0], line[7], line[6], line[5], line[4]], { h: 0.95, step: 1.5, color: RAIL, rails: 3, t: 0.045 });
  // Steering wheel and a bench on the after deck.
  const wx = -18.4, wy = deck + 0.95;
  k.box('plain', WOOD, wx, deck, 0, 0.3, 0.9, 0.35);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, q = (t: number, r: number): P3 => [wx - 0.22, wy + Math.sin(t) * r, Math.cos(t) * r];
    k.bar('plain', WOOD, q(a, 0.48), q(b, 0.48), 0.06); k.bar('plain', WOOD, q(a, 0), q(a, 0.62), 0.035);
  }
  k.box('plain', WOOD, -20.6, deck, 0, 0.5, 0.42, 1.8); k.snow(-20.6, deck + 0.42, 0, 0.5, 1.76, 0.1);

  // Entrance house: brown below, white above, arched windows all round.
  const x0 = -17.3, x1 = -12.5, w = 2.15, tall = 2.65, low = 1.1, d = DOOR - x0;
  walls(k, box(x0, x1, -w, w), y, low, BROWN);
  walls(k, box(x0, x1, -w, w), y + low, tall - low, WHITE, (i, len) => (i === 0 ? [pane(3.05, 0.25, 0.95, 0.95), pane(4.2, 0.25, 0.8, 0.95)] : (i === 2 ? [0.7, 1.85, 3.0, 4.1] : [0.75, len / 2, len - 0.75]).map((x) => pane(x, 0.25, 0.9, 0.95))));
  k.at(x0 + d, y, w + 0.05, 0, () => {
    k.wall('plain', WOOD, [[-0.85, 0], [0.85, 0], [0.85, 2.35], [-0.85, 2.35]], [{ x: -0.65, y: 0.04, w: 1.3, h: 2.15, arch: 0.6, depth: 0.04, sill: null, frame: 0x6a3a1c, cols: 2, rows: 3, fill: 'lit' }]);
    for (const e of [-0.85, 0.85]) k.box('plain', WOOD, e, 0, -0.02, 0.08, 2.35, 0.12); k.box('plain', WOOD, 0, 2.3, -0.02, 1.78, 0.1, 0.16); k.box('snow', SNOW, 0, 2.4, 0, 1.76, 0.05, 0.16, 'b');
  });
  roof(k, x0 - 0.15, x1 + 0.15, w * 2 + 0.3, y + tall, 0.22, BROWN, 0.14);
  k.cylinder('metal', 0x1d1f21, x0 + 0.35, y + tall, 1.3, 0.13, 1.0, 9); k.cylinder('metal', 0x1d1f21, x0 + 0.35, y + tall + 1.0, 1.3, 0.2, 0.14, 9, 0.06);
  // Flag at the stern.
  const f: P3 = [-h + 0.5, y + 1.0, 0], g: P3 = [-h - 0.7, y + 3.4, 0]; spar(k, WHITE, f, g, 0.04, 0.03, 6);
  [0x21468b, 0xf4f4f0, 0xae1c28].forEach((c, i) => {
    const a = (t: number, u: number): P3 => [g[0] + (f[0] - g[0]) * (1 - t) * 0.42 - u * 0.5, g[1] - 1.0 * (1 - t) - u * 0.75, Math.sin(u * 5) * 0.09];
    for (let j = 0; j < 4; j++) { const q = [a(i / 3, j / 4), a(i / 3, (j + 1) / 4), a((i + 1) / 3, (j + 1) / 4), a((i + 1) / 3, j / 4)]; k.quad('plain', c, q[0], q[1], q[2], q[3]); k.quad('plain', c, q[3], q[2], q[1], q[0]); }
  });
}

function gangway(k: Kit, H: Hull, x: number, main: boolean): void {
  const z0 = H.half(x) - 0.3, z1 = quayAt(x) + 0.55, w = main ? 2.0 : 1.6, y0 = H.top(x) + 0.08, y1 = QUAY + 0.1;
  const a = (s: number): P3 => [x + (s * w) / 2, y0, z0], b = (s: number): P3 => [x + (s * w) / 2, y1, z1], d = (p: P3, e: number): P3 => [p[0], p[1] + e, p[2]];
  k.quad('snow', 0xe9eff7, a(-1), b(-1), b(1), a(1));
  k.quad('plain', 0x5b5f61, d(a(1), -0.12), d(b(1), -0.12), d(b(-1), -0.12), d(a(-1), -0.12));
  for (const s of [1, -1]) {
    k.bar('metal', STEEL, d(a(s), -0.06), d(b(s), -0.06), 0.07, 0.16);
    k.railing([a(s), b(s)], { h: 1.0, step: 0.9, color: STEEL, rails: 3, t: 0.045 });
  }
  // A rope across it: closed today.
  for (let i = 0; i < 6; i++) { const p = (t: number): P3 => [x + (t - 0.5) * w, y1 + 0.9 - 0.9 * t * (1 - t), z1]; k.bar('plain', 0xb08d57, p(i / 6), p((i + 1) / 6), 0.045); }
  if (!main) return;
  // The red awning that has stood over the way in since 2026.
  const za = z1 - 1.75, top = y1 + 2.45, e = w / 2 + 0.15, m = (z: number): P3 => [x, top + 0.45, z];
  for (const s of [1, -1]) for (const z of [za, z1]) k.box('metal', 0x5a2420, x + s * (w / 2 + 0.05), y1 - 0.1, z, 0.07, top - y1 + 0.1, 0.07, 'tb');
  for (const s of [1, -1]) {
    const p: P3[] = [[x + s * e, top, z1 + 0.15], [x + s * e, top, za - 0.15], m(za - 0.15), m(z1 + 0.15)]; if (s < 0) p.reverse();
    k.quad('plain', RED, p[0], p[1], p[2], p[3]); k.quad('plain', 0x6e1c17, p[3], p[2], p[1], p[0]);
    const n = p.map(([a, b, c]): P3 => [x + (a - x) * 0.93, b + 0.09, c]); k.quad('snow', SNOW, n[0], n[1], n[2], n[3]);
    k.box('plain', RED, x + s * e, top - 0.22, (z1 + za) / 2, 0.03, 0.24, z1 - za + 0.3);
  }
  k.tri('plain', RED, [x - e, top, z1 + 0.15], [x + e, top, z1 + 0.15], m(z1 + 0.15)); k.tri('plain', RED, [x + e, top, za - 0.15], [x - e, top, za - 0.15], m(za - 0.15));
  k.box('plain', RED, x, top - 0.22, z1 + 0.15, e * 2, 0.24, 0.03);
}

function build(): ReturnType<Yard['finish']> {
  const y = new Yard(new Kit(77)), { k } = y;
  k.at(0, 0, 0, Math.atan2(-U[1], U[0]), () => {
    // 'cutter' only picks the painting: a trim colour above the rubbing strake. The white band below it is added here.
    const H = makeHull(y, FORM, { bow: BOW, stern: STERN, beam: BEAM, kind: 'cutter', hull: BLACK, trim: WHITE, house: 0, deck: 0 }, false);
    const band = Array.from({ length: 49 }, (_, i) => -h * Math.cos((i / 48) * Math.PI));
    for (const s of [1, -1]) y.grid(band.map((x) => [H.at(x, 0.5, s, 0.015), H.at(x, 0.73, s, 0.02)]), [WHITE], s < 0);
    decks(k, H); terrace(y); hold(k, H); after(k, H);
    // Low hatch and the windlass on the foredeck.
    house(k, { x0: 17.7, x1: 20.0, w: 2.6, y: H.deck(18.6) - 0.1, h: 0.5, c: 0x4b555b, roof: 0x3c454b, port: true, win: 1, sill: 0.1, ends: 'plain', over: 0.05 });
    rig(y, H, FORE, 9.2, 2.95, 'GRONINGEN'); rig(y, H, MAIN, 10.8, 2.6); rig(y, H, MIZZEN, 11.4, 3.2);
    const tip: P3 = [h + 3.9, H.top(h) + 1.15, 0], peak = (x: number, f = 1): P3 => [x + 0.32, H.deck(x) + 20.5 * f - 0.3, 0];
    spar(k, SPAR, [h - 3.2, H.deck(h - 3.2) + 0.4, 0], tip, 0.17, 0.08, 9); k.bar('snow', SNOW, [h - 0.4, H.top(h) + 0.36, 0], [tip[0] - 0.4, tip[1] + 0.06, 0], 0.13, 0.07);
    k.bar('metal', WIRE, [h - 0.1, 0.5, 0], [tip[0] - 0.15, tip[1] - 0.06, 0], 0.045);
    for (const f of [0.6, 1]) k.bar('metal', WIRE, [tip[0] - (1 - f) * 7, tip[1] - (1 - f) * 1.6, 0], peak(FORE, f), 0.032);
    for (const [a, b] of [[FORE, MAIN], [MAIN, MIZZEN]]) k.bar('metal', WIRE, peak(a, 0.72), peak(b, 0.72), 0.028);
    lamps(k, tip, peak(FORE), 0.5);
    gear(k, H);
    for (const [a, b] of [[-h + 0.7, DOOR - 1.05], [DOOR + 1.05, GANGWAYS[0] - 0.85], [GANGWAYS[0] + 0.85, h - 1.2]]) rail(k, H, a, b, 0.7);
    // The rail is only open on the quay side.
    for (const [a, b] of [[DOOR - 1.05, DOOR + 1.05], [GANGWAYS[0] - 0.85, GANGWAYS[0] + 0.85]]) for (const f of [0.35, 0.7]) k.bar('metal', 0xb9bdbd, [a, H.top(a) + 0.03 + f, -H.half(a) - 0.04], [b, H.top(b) + 0.03 + f, -H.half(b) - 0.04], 0.035);
    anchor(k, H); gangway(k, H, GANGWAYS[0], false); gangway(k, H, GANGWAYS[1], true);
  });
  return y.finish('driemaster');
}

const b = BEAM / 2;
/** The hull. Between ship and quay the gap is shut, because the gangways hang there at head height. */
const hull: P2[] = [[-h, 0], [-h + 0.5, -b * 0.5], [-h + 2.6, -b * 0.93], [-h + 5, -b], [h - 8, -b], [h - 4, -b * 0.82], [h - 1.6, -b * 0.45], [h, 0], [h - 1.6, b * 0.45], [h - 4, b * 0.82], [h - 8, b],
  [h - 9, quayAt(h - 9) - 0.05], [-h + 4, quayAt(-h + 4) - 0.05], [-h + 2.6, b * 0.93], [-h + 0.5, b * 0.5]];

export const driemaster: Landmark = {
  id: 'driemaster', name: 'Driemaster aan de Oosterkade', replaces: [], position: [MID[0], ICE, MID[1]], rotationY: 0,
  build, colliders: [{ outer: hull.map(([x, z]) => world(x, z)), y0: 0, y1: ICE + 3.2 }],
};
