// Prinsenhof (Martinikerkhof 23): fraterhuis van ca. 1490 met vleugels, voorplein, poort uit 1642 en de Gardepoort (1639).
// Modelassen: -z is de kant van de Prinsentuin, +z het Martinikerkhof, y=0 het voorplein. Massa's volgen BAG en AHN.
import { Kit, ngon, rng, type Opening, type P2 } from './kit';
import { pinnacle } from './parts';
import type { Landmark } from './types';

const BR = 0xa8755f, BO = 0x96705c, WHITE = 0xe9e6dc, ST = 0xc7bca4, SD = 0x9b9282, TILE = 0x3f4757, FR = 0xf0ece0, RED = 0x9e2f28, SHUT = 0xb9b894;
const rnd = rng(1594);
const PHI = -0.54, OX = 424, OZ = -432;

const W = (x: number, y: number, w: number, h: number, bars: [number, number], p = 0.45, more: Partial<Opening> = {}): Opening =>
  ({ x, y, w, h, bars, barColor: FR, barW: 0.06, frame: 0.14, frameColor: FR, frameMat: 'plain', depth: 0.14, fill: rnd() < p ? 'window-lit' : 'glass', ...more });
const row = (n: number, len: number, y: number, w: number, h: number, bars: [number, number], p = 0.45): Opening[] => Array.from({ length: n }, (_, i) => W((i - (n - 1) / 2) * (len / n), y, w, h, bars, p));

function chimney(k: Kit, x: number, y: number, z: number, h: number, w = 0.95) {
  k.box('brick', x, y, z, w, h, w, BO); k.box('stone', x, y + h - 0.25, z, w + 0.2, 0.25, w + 0.2, ST);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('plain', x + a * w * 0.42, y + h, z + b * w * 0.42, 0.09, 0.45, 0.09, 0x23272b);
  k.loft('plain', [{ y: y + h + 0.42, pts: ngon(4, w * 0.82, x, z) }, { y: y + h + 0.5, pts: ngon(4, w * 0.82, x, z) }, { y: y + h + 0.95, pts: ngon(4, 0.1, x, z) }], 0x23272b, true, true);
  k.loft('snow', [{ y: y + h + 0.52, pts: ngon(4, w * 0.8, x, z) }, { y: y + h + 1.05, pts: ngon(4, 0.12, x, z) }], undefined, true);
}
interface Wing { len: number; dep: number; eave: number; rise: number; color?: number; south?: Opening[]; north?: Opening[]; east?: Opening[]; west?: Opening[]; ends: ['gable' | 'hip', 'gable' | 'hip']; dormS?: number[]; dormN?: number[]; mat?: 'brick' | 'plain' }
/** Vleugel met nok langs x; ends = [west, oost]. */
function wing(k: Kit, o: Wing) {
  const { len, dep, eave, rise } = o, c = o.color ?? BR, mat = o.mat ?? 'brick', hd = dep / 2, hl = len / 2, t = eave + rise;
  k.box('brick', 0, -1.2, 0, len + 0.1, 1.45, dep + 0.1, 0x7d6455);
  const gab = (g: 'gable' | 'hip'): P2[] => g === 'gable' ? [[-hd, 0], [hd, 0], [hd, eave], [0, t + 0.15], [-hd, eave]] : [[-hd, 0], [hd, 0], [hd, eave], [-hd, eave]];
  k.at(0, 0, hd, 0, () => k.rectWall(mat, len, eave, o.south ?? [], c)); k.at(0, 0, -hd, Math.PI, () => k.rectWall(mat, len, eave, o.north ?? [], c));
  k.at(hl, 0, 0, Math.PI / 2, () => k.wall(mat, gab(o.ends[1]), o.east ?? [], c)); k.at(-hl, 0, 0, -Math.PI / 2, () => k.wall(mat, gab(o.ends[0]), o.west ?? [], c));
  for (const s of [-1, 1]) { k.box('plain', 0, eave - 0.45, s * (hd + 0.12), len + 0.1, 0.25, 0.25, FR); k.box('plain', 0, eave - 0.2, s * (hd + 0.22), len + 0.3, 0.22, 0.45, FR, 0.1); }
  const wx = o.ends[0] === 'hip' ? hd * 0.9 : 0, ex = o.ends[1] === 'hip' ? hd * 0.9 : 0, e = hd + 0.3;
  k.roofFace([[-hl, eave, e], [hl, eave, e], [hl - ex, t, 0], [-hl + wx, t, 0]], TILE); k.roofFace([[hl, eave, -e], [-hl, eave, -e], [-hl + wx, t, 0], [hl - ex, t, 0]], TILE);
  if (ex) k.roofFace([[hl, eave, e], [hl, eave, -e], [hl - ex, t, 0]], TILE); if (wx) k.roofFace([[-hl, eave, -e], [-hl, eave, e], [-hl + wx, t, 0]], TILE);
  // opgemetselde topgevelranden met sneeuw
  o.ends.forEach((g, i) => { if (g !== 'gable') return; const x = (i ? 1 : -1) * hl, L = Math.hypot(hd, rise), nx = rise / L, ny = hd / L;
    k.at(x, 0, 0, Math.PI / 2, () => { for (const s of [-1, 1]) { const a: P2 = [s * hd, eave], b: P2 = [0, t + 0.1], up = (p: P2, q: number): P2 => [p[0] + s * nx * q, p[1] + ny * q];
      k.plate('brick', [a, b, up(b, 0.28), up(a, 0.28)], -0.2, 0.2, BO, [], true); k.plate('snow', [up(a, 0.28), up(b, 0.28), up(b, 0.4), up(a, 0.4)], -0.2, 0.2, undefined, [], true); } }); });
  const dorm = (xs: number[] | undefined, s: number) => (xs ?? []).forEach(x => k.at(x, 0, 0, s > 0 ? 0 : Math.PI, () => { const z = hd * 0.86, y = eave + 0.55;
    k.box('plain', 0, y - 0.3, z - 0.9, 1.35, 1.75, 1.9, FR); k.quad(rnd() < 0.5 ? 'window-lit' : 'glass', [-0.48, y, z + 0.07], [0.48, y, z + 0.07], [0.48, y + 1.2, z + 0.07], [-0.48, y + 1.2, z + 0.07]);
    k.box('plain', 0, y, z + 0.08, 0.05, 1.2, 0.03, FR); k.box('plain', 0, y + 0.58, z + 0.08, 0.96, 0.05, 0.03, FR);
    k.plate('plain', [[-0.8, y + 1.45], [0.8, y + 1.45], [0, y + 1.95]], z - 1.8, z + 0.15, FR); k.plate('snow', [[-0.85, y + 1.5], [0, y + 2.0], [0.85, y + 1.5], [0, y + 2.2]], z - 1.8, z + 0.13); }));
  dorm(o.dormS, 1); dorm(o.dormN, -1);
}
/** Luik naast een venster. */
const shutter = (k: Kit, q: Opening, s: number, color: number) => { k.box('plain', q.x + s * (q.w / 2 + 0.14 + 0.36), q.y, 0.08, 0.62, q.h, 0.08, color); };

/** Maniëristische ingangspoort; doorgang vrij, de rode deuren staan open. */
function gate(k: Kit) {
  const gw = 3.0, h = 4.4;
  k.plate('stone', [[-2.6, 0], [-gw / 2, 0], [-gw / 2, h - gw / 2], ...Array.from({ length: 9 }, (_, i): P2 => { const a = Math.PI - (i + 1) / 10 * Math.PI; return [Math.cos(a) * gw / 2, h - gw / 2 + Math.sin(a) * gw / 2]; }), [gw / 2, h - gw / 2], [gw / 2, 0], [2.6, 0], [2.6, 4.9], [-2.6, 4.9]], -0.45, 0.45, SD, [], true);
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI, r = i % 2 ? 0.5 : 0.62, c = Math.cos(a), s = Math.sin(a), y = h - gw / 2, w = 0.13; // blokkenboog
    const p = (d: number, e: number): P2 => [c * d - s * e, y + s * d + c * e]; for (const z of [0.45, -0.57]) k.plate('stone', [p(gw / 2, -w), p(gw / 2 + r, -w * 1.3), p(gw / 2 + r, w * 1.3), p(gw / 2, w)], z, z + 0.12, i % 2 ? RED + 0x101008 : ST, [], true); }
  for (const s of [-1, 1]) { k.box('stone', s * 2.55, 0, 0, 0.95, 1.3, 1.2, ST); k.box('stone', s * 2.55, 1.3, 0, 0.75, 3.0, 1.0, ST); k.box('stone', s * 2.55, 1.6, 0.5, 0.45, 1.1, 0.1, SD); k.box('stone', s * 2.55, 4.3, 0, 0.95, 0.35, 1.2, ST); k.box('stone', s * 2.55, 4.65, 0, 0.8, 0.45, 1.05, SD);
    k.at(s * gw / 2, 0, -0.4, s * 0.25, () => k.box('plain', 0, 0.05, -0.7, 0.1, 3.0, 1.4, RED));
    pinnacle(k, 'stone', s * 2.55, 5.45, 0, 0.5, 1.5, ST); }
  k.box('stone', 0, 4.9, 0, 5.6, 0.2, 1.1, ST); k.box('stone', 0, 5.1, 0, 6.2, 0.32, 1.4, ST, 0.13);
  k.plate('stone', [[-2.1, 5.42], [2.1, 5.42], [0, 6.75]], -0.35, 0.35, SD, [], true);
  for (const s of [-1, 1]) { const a: P2 = [s * 2.35, 5.42], b: P2 = [0, 6.9]; k.plate('stone', [a, b, [0, 7.15], [s * 2.5, 5.6]], -0.5, 0.5, ST, [], true); k.plate('snow', [[s * 2.5, 5.6], [0, 7.15], [0, 7.28], [s * 2.55, 5.72]], -0.48, 0.48, undefined, [], true); }
  k.plate('metal', [[-0.35, 5.95], [0, 5.6], [0.35, 5.95], [0.35, 6.35], [-0.35, 6.35]], 0.35, 0.44, 0xc79a45); pinnacle(k, 'stone', 0, 7.1, 0, 0.45, 1.0, ST);
}

// plaats en hoek van elke vleugel: [x, z, hoek, lengte, diepte]
type Slot = [number, number, number, number, number];
const MAIN: Slot = [-1.95, -2.1, Math.PI / 2, 26.2, 8.3], WEST: Slot = [-19.8, -9.0, 0.107, 27.2, 9.0], EAST: Slot = [15.6, -10.35, 0, 26.4, 9.6],
  GARDE: Slot = [36.0, -6.8, -0.408, 11.8, 8.6], WHITEW: Slot = [10.7, 12.1, -0.478, 15.0, 6.4];
const GATE: [number, number] = [23.4, 4.6];
const wallA: [number, number] = [18.4, 13.2], wallB: [number, number] = [28.9, -4.9];
const wallAng = Math.atan2(-(wallB[1] - wallA[1]), wallB[0] - wallA[0]) + Math.PI; // buitenzijde naar het Martinikerkhof

export function buildPrinsenhof(quality: 'low' | 'high') {
  const k = new Kit(quality);
  const put = (s: Slot, o: Omit<Wing, 'len' | 'dep'>, extra?: () => void) => k.at(s[0], 0, s[1], s[2], () => { wing(k, { len: s[3], dep: s[4], ...o }); extra?.(); });

  // fraterhuis: nok loodrecht op de tuin. Lokale +x = tuinzijde (-z), +z = voorplein (oost)
  const garden = [W(-1.7, 1.6, 1.4, 3.3, [4, 7], 1), W(1.7, 1.6, 1.4, 3.3, [4, 7], .3), W(-2.7, 6.9, 1.2, 2.1, [3, 4]), W(0, 6.9, 1.2, 2.1, [3, 4]), W(2.7, 6.9, 1.2, 2.1, [3, 4]), W(0, 10.9, 0.75, 1.7, [2, 3], 1), W(-1.6, 10.9, 0.75, 0.9, [2, 2]), W(1.6, 10.9, 0.75, 0.9, [2, 2]), W(-1.7, 0.35, 0.7, 0.55, [2, 1], 0, { sill: false }), W(1.7, 0.35, 0.7, 0.55, [2, 1], 0, { sill: false })];
  put(MAIN, { eave: 11.2, rise: 6.4, color: BO, ends: ['gable', 'gable'], east: garden, west: [W(0, 8.2, 0.9, 1.4, [2, 2]), W(0, 12.3, 0.7, 1, [2, 2])],
    south: [...[-11, -8.2, -5.4, -2.6].flatMap(x => [W(x, 4.6, 1.2, 2.5, [4, 6], 0.7), W(x, 8.0, 1.0, 1.9, [3, 4])]), ...[-11, -8.2].map(x => W(x, 1.0, 1.2, 2.5, [4, 6], 0.8))],
    north: [-10.5, -7.5, -4.5].map(x => W(-x, 8.0, 1.0, 1.9, [3, 4])), dormS: [-10, -6, -2], dormN: [8, 3] }, () => { chimney(k, 12.6, 16.6, 0, 2.6, 0.9); chimney(k, -12.6, 16.6, 0, 2.2, 0.9); });
  // luikjes in de tuingevel
  k.at(MAIN[0], 0, MAIN[1] - MAIN[3] / 2, Math.PI, () => { for (const s of [-1, 1]) k.box('plain', s * 2.35, 10.9, 0.08, 0.5, 0.9, 0.07, 0x7b2a26); });

  // westvleugel (rechts gezien vanuit de tuin)
  put(WEST, { eave: 9.6, rise: 5.3, color: BO, ends: ['hip', 'gable'], north: [...[-11.6, -9.2, -4.6, -2.4, -0.2, 6.6, 9.2].flatMap(x => [W(x, 1.6, 1.3, 2.9, [4, 6], 0.55), W(x, 5.9, 1.3, 2.6, [4, 6])]), { x: -12.6, y: 5.0, w: 0.9, h: 0.9, shape: 'circle', frame: 0.15, frameColor: ST, fill: 'window-lit' }],
    south: row(5, 24, 5.8, 1.2, 2.2, [3, 5]), west: [W(-2, 1.4, 1.2, 2.4, [4, 6]), W(2, 1.4, 1.2, 2.4, [4, 6]), W(-2, 5.8, 1.2, 2.2, [4, 6]), W(2, 5.8, 1.2, 2.2, [4, 6])] },
    () => { chimney(k, -6, 14, 0, 2.3); chimney(k, 5, 14, 0, 2.3);
      k.at(-11.9, 0, -4.5, Math.PI, () => { k.box('stone', 0, 0, 0.05, 1.6, 3.5, 0.15, ST); k.box('plain', 0, 1.1, 0.14, 1.0, 2.0, 0.06, RED); for (let i = 0; i < 6; i++) k.box('stone', 0, 0, 0.3 + (5 - i) * 0.3, 1.7, 0.18 * (i + 1), 0.32, SD, i % 2 ? 0.04 : 0); }); });

  // oostvleugel: tuin met luikjes, voorplein met schuiframen
  const n1 = row(9, 25, 1.3, 1.15, 2.4, [4, 6], 0.5), n2 = row(9, 25, 5.4, 1.15, 2.0, [4, 5], 0.4);
  put(EAST, { eave: 8.7, rise: 5.1, ends: ['gable', 'gable'], north: [...n1, ...n2], south: [...row(7, 25, 1.3, 1.25, 2.6, [4, 6], 0.7), ...row(7, 25, 5.3, 1.2, 2.2, [4, 5], 0.45)], dormS: [-8, 3], dormN: [-7] },
    () => { for (const x of [-0.5, 5.5, 11.6]) chimney(k, x, 13.1, 0, 2.6); k.at(0, 0, -EAST[4] / 2, Math.PI, () => n2.forEach((q, i) => { if (i < 8) { k.box('plain', q.x + 1.39, 5.9, 0.05, 0.75, 0.95, 0.07, 0x24282c); k.box('plain', q.x + 1.39, 6.2, 0.1, 0.3, 0.35, 0.03, FR); } })); });

  // Gardepoort: links een echte doorgang naar de Prinsentuin
  const gx = -GARDE[3] / 2 + 2.2, arch = (x: number): Opening => ({ x, y: 0, w: 2.7, h: 4.0, shape: 'round', depth: 0.4, fill: 'none', sill: false, frame: 0.3, frameColor: ST });
  const up = [-4.4, -2.1, 1.3, 3.9].map(x => W(x, 5.6, 1.15, 2.1, [3, 5], 0.6));
  k.at(GARDE[0], 0, GARDE[1], GARDE[2], () => {
    const d = GARDE[4] / 2;
    wing(k, { len: GARDE[3], dep: GARDE[4], eave: 9.3, rise: 5.6, ends: ['gable', 'gable'], south: [arch(gx), W(-0.7, 1.2, 1.2, 2.9, [4, 7], 0.8), W(1.5, 1.2, 1.35, 2.9, [4, 7], 0.8), W(4.2, 1.2, 1.35, 2.9, [4, 7], 0.8), ...up], north: [arch(-gx), ...[-3.6, -1, 1.6].map(x => W(x, 1.2, 1.2, 2.7, [4, 6])), ...[-4.4, -1.6, 1.6, 4.4].map(x => W(x, 5.6, 1.15, 2.1, [3, 5]))], dormS: [-2.6] });
    k.at(0, 0, d, 0, () => { up.forEach(q => { shutter(k, q, -1, SHUT); if (q.x > 0) shutter(k, q, 1, SHUT); }); for (let i = 0; i < 7; i++) k.box('plain', -5 + i * 1.65, 4.75, 0.06, 0.08, 0.6, 0.06, 0x1d2023); });
    // tongewelf en wanden van de doorgang
    const r = 1.35, sp = 4.0 - r, L = d - 0.35; for (const s of [-1, 1]) { const x = gx + s * r, a: [number, number, number][] = [[x, 0, L], [x, 0, -L], [x, sp, -L], [x, sp, L]]; if (s < 0) k.quad('plain', a[0], a[1], a[2], a[3], WHITE); else k.quad('plain', a[1], a[0], a[3], a[2], WHITE); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI, b = (i + 1) / 10 * Math.PI, X = (t: number) => gx + Math.cos(t) * r, Y = (t: number) => sp + Math.sin(t) * r; k.quad('plain', [X(a), Y(a), -L], [X(a), Y(a), L], [X(b), Y(b), L], [X(b), Y(b), -L], WHITE); }
    k.box('window-lit', gx, 3.35, 0, 0.3, 0.45, 0.3); k.box('plain', gx, 3.8, 0, 0.05, 0.25, 0.05, 0x1d2023);
    chimney(k, -5.5, 13.6, 0, 3.0, 1.05); chimney(k, 5.5, 13.6, 0, 3.0, 1.05);
  });

  // witte vleugel aan het voorplein
  put(WHITEW, { eave: 7.6, rise: 4.4, mat: 'plain', color: WHITE, ends: ['gable', 'hip'], north: [...[-5.6, -2.6, 2.6, 5.6].map(x => W(x, 1.0, 1.35, 2.5, [4, 5], 0.6)), ...[-5.6, -2.6, 0, 2.6, 5.6].map(x => W(x, 4.7, 1.25, 2.0, [4, 4], 0.4)), { x: 0, y: 0.1, w: 1.2, h: 2.6, depth: 0.2, fill: 'door', fillColor: 0x23382f, frame: 0.18, frameColor: FR, frameMat: 'plain', sill: false }], south: row(4, 14, 4.7, 1.2, 2.0, [3, 4]), east: [W(-1.6, 1.0, 1.2, 2.4, [2, 4]), W(1.6, 1.0, 1.2, 2.4, [2, 4], 1), W(-1.6, 4.7, 1.2, 2, [2, 4]), W(1.6, 4.7, 1.2, 2, [2, 4])], dormN: [-4, 3.6] }, () => chimney(k, -7, 11, 0, 1.8, 0.8));

  // serre aan het voorplein: x 2.2-6.4
  k.box('plain', 4.35, -0.5, -0.1, 4.2, 0.8, 10.6, WHITE); k.at(6.45, 0.3, -0.1, Math.PI / 2, () => k.rectWall('plain', 10.6, 3.5, Array.from({ length: 6 }, (_, i): Opening => ({ x: (i - 2.5) * 1.72, y: 0.1, w: 1.45, h: 2.75, depth: 0.12, fill: 'window-lit', bars: [2, 2], barColor: FR, sill: false })), WHITE));
  k.at(4.35, 0.3, 5.2, 0, () => k.rectWall('plain', 4.2, 3.5, [], WHITE)); k.at(4.35, 0.3, -5.4, Math.PI, () => k.rectWall('plain', 4.2, 3.5, [], WHITE)); k.box('plain', 4.35, 3.8, -0.1, 4.6, 0.25, 11.0, FR, 0.3);

  // traptoren en lage achterbebouwing
  k.loft('brick', [{ y: -1, pts: ngon(8, 2.9, -8.9, -2) }, { y: 13.6, pts: ngon(8, 2.9, -8.9, -2) }], BO); k.loft('plain', [{ y: 13.4, pts: ngon(8, 3.1, -8.9, -2) }, { y: 13.75, pts: ngon(8, 3.15, -8.9, -2) }], FR, true, true); k.loft('snow', [{ y: 13.75, pts: ngon(8, 3.1, -8.9, -2) }, { y: 15.4, pts: ngon(8, 0.1, -8.9, -2) }], undefined, true);
  k.at(-19, 0, -0.6, 0, () => wing(k, { len: 14, dep: 7.4, eave: 6.0, rise: 3.6, ends: ['hip', 'gable'], south: row(4, 13, 1.4, 1.2, 2.3, [3, 4]), west: row(2, 6, 1.4, 1.2, 2.3, [3, 4]) }));
  for (const [x0, x1, z0, z1, h] of [[-26, -6.2, 3.1, 8.2, 4.6], [-18.4, -9.2, 8.2, 13.5, 4.4]]) { k.box('brick', (x0 + x1) / 2, -1, (z0 + z1) / 2, x1 - x0, h + 1, z1 - z0, BR); k.box('stone', (x0 + x1) / 2, h, (z0 + z1) / 2, x1 - x0 + 0.2, 0.2, z1 - z0 + 0.2, ST, 0.28); }

  // muur met poort aan het Martinikerkhof
  k.at(GATE[0], 0, GATE[1], wallAng, () => { gate(k); });
  for (const [a, b] of wallParts()) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    k.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-dz, dx), () => { k.box('brick', 0, -1, 0, L, 4.0, 0.5, BR); for (const y of [0.9, 1.5, 2.1]) k.box('stone', 0, y, 0, L, 0.12, 0.54, ST); k.box('stone', 0, 3.0, 0, L, 0.2, 0.75, ST, 0.2); }); }
  // lage tuinmuur langs de Prinsentuin
  for (const [x0, x1] of [[-24, -14.6], [-10.6, 27]]) { k.box('brick', (x0 + x1) / 2, -1, -18.6, x1 - x0, 2.1, 0.45, BO); k.box('brick', (x0 + x1) / 2, 1.1, -18.6, x1 - x0, 0.18, 0.62, 0x8a8a6a, 0.16); }
  for (const x of [-14.6, -10.6]) { k.box('brick', x, -1, -18.6, 0.8, 2.6, 0.8, BO); k.box('stone', x, 1.6, -18.6, 1.0, 0.2, 1.0, ST, 0.18); }
  return k.finish('prinsenhof');
}
function wallParts(): [P2, P2][] {
  const dx = wallB[0] - wallA[0], dz = wallB[1] - wallA[1], L = Math.hypot(dx, dz), u: P2 = [dx / L, dz / L], g = 2.6;
  return [[wallA, [GATE[0] - u[0] * g, GATE[1] - u[1] * g]], [[GATE[0] + u[0] * g, GATE[1] + u[1] * g], wallB]];
}

// ---------- botsing in wereldcoordinaten; poort en Gardepoort blijven open ----------
const world = (x: number, z: number): P2 => [OX + x * Math.cos(PHI) + z * Math.sin(PHI), OZ - x * Math.sin(PHI) + z * Math.cos(PHI)];
const boxC = (cx: number, cz: number, a: number, x0: number, x1: number, z0: number, z1: number): P2[] =>
  ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as P2[]).map(([x, z]) => world(cx + x * Math.cos(a) + z * Math.sin(a), cz - x * Math.sin(a) + z * Math.cos(a)));
const full = (s: Slot) => boxC(s[0], s[1], s[2], -s[3] / 2, s[3] / 2, -s[4] / 2, s[4] / 2);
const G0 = 3.4, solids: [P2[], number][] = [
  [full(MAIN), 17], [full(WEST), 14], [boxC(EAST[0], EAST[1], 0, -13.2, 11.6, -4.8, 4.8), 13], [full(WHITEW), 12],
  [boxC(GARDE[0], GARDE[1], GARDE[2], -5.9 + 3.55, 5.9, -4.3, 4.3), 14], [boxC(GARDE[0], GARDE[1], GARDE[2], -5.9, -5.9 + 0.85, -4.3, 4.3), 14],
  [boxC(4.35, -0.1, 0, -2.1, 2.1, -5.3, 5.3), 4], [boxC(-19, -0.6, 0, -7, 7, -3.7, 3.7), 9], [boxC(-8.9, -2, 0, -2.9, 2.9, -2.9, 2.9), 14], [boxC(-16.1, 5.6, 0, -9.9, 9.9, -2.5, 2.6), 5], [boxC(-13.8, 10.9, 0, -4.6, 4.6, -2.7, 2.6), 5],
  ...([-1, 1].map(s => [boxC(GATE[0], GATE[1], wallAng, s > 0 ? 1.5 : -3.05, s > 0 ? 3.05 : -1.5, -0.6, 0.6), 6] as [P2[], number])),
  ...wallParts().map(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [boxC((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-dz, dx), -L / 2, L / 2, -0.3, 0.3), 3.3] as [P2[], number]; }),
  [boxC(-19.3, -18.6, 0, -4.7, 4.7, -0.3, 0.3), 1.3], [boxC(8.2, -18.6, 0, -18.8, 18.8, -0.3, 0.3), 1.3],
];
export const prinsenhof: Landmark = {
  id: 'prinsenhof', name: 'Prinsenhof', replaces: ['0014100010938866'], position: [OX, G0, OZ], rotationY: PHI,
  build: ({ quality }) => buildPrinsenhof(quality),
  colliders: solids.map(([outer, h]) => ({ outer, y0: G0 - 1, y1: G0 + h })),
};
