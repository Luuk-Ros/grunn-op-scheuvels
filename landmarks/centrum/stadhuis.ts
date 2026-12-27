// Stadhuis (Jacob Otten Husly, 1793-1810): hardstenen sokkel, kolossale Corinthische orde, portiek naar de Grote Markt (+x).
import { Kit, ngon, rect, type Opening, type P2, type P3 } from './kit';
import { cornice, sides, tube } from './parts';
import type { Landmark } from './types';

const HS = 0xb4b4ae, BR = 0x92695a, ST = 0xc9bda2, CR = 0xf0ebda, W = 0xf5f3ea, SLATE = 0x474d58;
const B = 4.1, T = 15.2, X0 = -17.8, X1 = 13.2, Z0 = -21.8, Z1 = 16.6, CZ = (Z0 + Z1) / 2;
/** Portiek (tot x = PX, PW breed) met aan weerszijden een bordestrap van STEPS treden. */
const PX = 18.0, PW = 13.6, STEPS = 20, RUN = 7.4;
const AT: [number, number, number] = [305, 7.0, -166], TURN = 0.394;

function capital(k: Kit, x: number, y: number, z: number, r: number) { // Corinthisch: twee bladerkransen en abacus
  k.lathe('stone', x, z, [[r * 0.9, y], [r * 1.12, y + 0.1], [r * 0.9, y + 0.16], [r * 1.25, y + 0.55], [r * 0.98, y + 0.62], [r * 1.5, y + 1.15]], 10, ST);
  k.box('stone', x, y + 1.15, z, r * 2.9, 0.2, r * 2.9, ST);
  if (k.quality === 'high') for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.box('stone', x + Math.sin(a) * r * 1.15, y + 0.3 + (i % 2) * 0.45, z + Math.cos(a) * r * 1.15, 0.16, 0.34, 0.16, 0xd8cdb4); }
}
function pilaster(k: Kit, x: number, w = 1.15) { // in gevelstelsel, z = gevelvlak
  k.box('stone', x, 0, 0.12, w + 0.25, 0.5, 0.5, ST); k.box('stone', x, 0.5, 0.1, w, T - B - 1.9, 0.38, ST);
  const y = T - B - 1.4; k.box('stone', x, y, 0.14, w + 0.1, 0.12, 0.5, ST);
  if (k.quality === 'high') for (let i = -1; i <= 1; i++) { k.box('stone', x + i * w * 0.34, y + 0.15, 0.34, w * 0.26, 0.45, 0.16, 0xd8cdb4); k.box('stone', x + i * w * 0.42, y + 0.6, 0.38, w * 0.26, 0.4, 0.18, 0xd8cdb4); }
  k.box('stone', x, y + 0.12, 0.14, w, 1.0, 0.46, ST); k.box('stone', x, y + 1.12, 0.18, w + 0.45, 0.28, 0.66, ST);
}
export function buildStadhuis(quality: 'low' | 'high') {
  const k = new Kit(quality), plan = (g: number) => rect((X0 + X1) / 2, CZ, X1 - X0 + 2 * g, Z1 - Z0 + 2 * g);
  let n = 0; const lit = (): Opening['fill'] => ((n = (n * 7 + 3) % 11) % 5 < 2 ? 'glass' : 'window-lit');
  sides(k, plan(0), 0, (len, f) => { // 0 zuid, 1 oost (voorgevel), 2 noord, 3 west
    const bays = f % 2 ? 11 : 9, pitch = (len - 1.6) / bays, X = (i: number) => (i - (bays - 1) / 2) * pitch;
    const low: Opening[] = [], up: Opening[] = [];
    for (let i = 0; i < bays; i++) { const mid = f === 1 && Math.abs(i - 5) < 3;
      low.push(mid ? { x: X(i), y: 0, w: 1.5, h: 2.9, shape: 'round', depth: 0.5, fill: i % 2 ? 'door' : 'window-lit', fillColor: 0x2c3a33 } : { x: X(i), y: 1.0, w: 1.35, h: 1.9, depth: 0.35, fill: lit(), bars: [2, 3], barColor: W, sill: false });
      const door = f === 1 && i === 5;
      up.push(door ? { x: X(i), y: 0.05, w: 1.9, h: 4.6, shape: 'round', depth: 0.6, fill: 'door', fillColor: 0x23302b, frame: 0.3, frameColor: ST } : { x: X(i), y: 1.0, w: 1.55, h: 3.6, depth: 0.3, fill: lit(), bars: [2, 4], barColor: W, barW: 0.1, frame: 0.14, frameColor: CR });
      up.push({ x: X(i), y: 6.7, w: 1.55, h: 2.7, depth: 0.3, fill: lit(), bars: [2, 3], barColor: W, barW: 0.1, frame: 0.14, frameColor: CR });
      if (!door) k.at(0, B, 0.05, 0, () => { k.box('stone', X(i), 5.3, 0, 1.5, 0.75, 0.12, ST); k.lathe('stone', X(i), 0.05, [[0.02, 5.45], [0.3, 5.5], [0.3, 5.6], [0.02, 5.65]], 6, 0xded4bd); }); }
    k.wall('stone', [[-len / 2, -1], [len / 2, -1], [len / 2, B], [-len / 2, B]], low, HS);
    k.at(0, B, 0, 0, () => { if (f !== 1) k.rectWall('brick', len, T - B, up, BR);
      else { const m = 2.5 * pitch, h = T - B, part = (mat: 'brick' | 'stone', a: number, b: number, c: number) => k.wall(mat, [[a, 0], [b, 0], [b, h], [a, h]], up.filter(o => o.x > a && o.x < b), c); // achter het portiek lichte zandsteen
        part('brick', -len / 2, -m, BR); part('stone', -m, m, ST); part('brick', m, len / 2, BR); }
      for (let i = 0; i <= bays; i++) if (!(f === 1 && Math.abs(i - 5.5) < 2.6)) pilaster(k, i === 0 ? -len / 2 + 0.7 : i === bays ? len / 2 - 0.7 : X(i) - pitch / 2, i % bays ? 0.95 : 1.4); });
    k.box('stone', 0, B - 0.35, 0.12, len + 0.3, 0.45, 0.5, HS, 0.12);
  });
  // hoofdgestel, dak
  const ent = (p: (g: number) => P2[]) => { cornice(k, 'plain', p, T, [[0.28, 0.75], [0.36, 0.12], [0.24, 0.8], [0.5, 0.2], [0.85, 0.3], [1.1, 0.35]], CR, 0.16); return T + 2.52; };
  const top = ent(plan);
  sides(k, plan(0.62), T + 1.55, len => { const m = Math.floor(len / 0.75); if (k.quality === 'high') for (let i = 0; i <= m; i++) k.box('plain', (i - m / 2) * 0.75, 0, 0, 0.26, 0.28, 0.4, W); });
  const cx = (X0 + X1) / 2, a = rect(cx, CZ, X1 - X0 + 1.6, Z1 - Z0 + 1.6), b = rect(-0.9, CZ, 20, 25.6);
  a.forEach((p, i) => { const j = (i + 1) % 4; k.roofFace([[p[0], top, p[1]], [a[j][0], top, a[j][1]], [b[j][0], 24.2, b[j][1]], [b[i][0], 24.2, b[i][1]]], SLATE, 0.18); });
  k.cap('snow', b, 24.28); k.loft('plain', [{ y: 24, pts: b }, { y: 24.28, pts: b }], SLATE);
  for (const x of [-10.2, 8.4]) for (const z of [CZ - 12.2, CZ + 12.2]) { k.box('brick', x, 23, z, 1.9, 3.0, 1.9, BR); k.box('stone', x, 26, z, 2.3, 0.3, 2.3, ST, 0.14); k.box('plain', x, 26.4, z, 1.0, 0.6, 1.0, 0x3b3b3d); }

  // portiek met vier vrijstaande zuilen
  k.at((X1 + PX) / 2, 0, CZ, Math.PI / 2, () => {
    const D = PX - X1, front = D / 2, col = [-1.5, -0.5, 0.5, 1.5].map(i => i * 4.05);
    k.at(0, 0, front, 0, () => { k.wall('stone', [[-PW / 2 - 0.4, -1], [PW / 2 + 0.4, -1], [PW / 2 + 0.4, B - 0.3], [-PW / 2 - 0.4, B - 0.3]], [-4.05, 0, 4.05].map((x): Opening => ({ x, y: 0, w: 2.1, h: 3.1, shape: 'round', depth: 0.9, fill: 'glass', bars: [3, 4], barColor: 0x2a2d2f, sill: false })), HS); });
    for (const s of [-1, 1]) k.at(s * (PW / 2 + 0.4), 0, 0, s * Math.PI / 2, () => k.wall('stone', [[-D / 2, -1], [D / 2, -1], [D / 2, B - 0.3], [-D / 2, B - 0.3]], [], HS));
    k.box('stone', 0, B - 0.3, 0, PW + 1.4, 0.3, D + 0.5, HS); k.box('snow', 0, B, 0.6, PW - 2, 0.05, D - 1.6);
    for (const x of col) { const h = T - B - 1.35, z = front - 0.8; k.column('stone', x, B, z, 0.62, h + 0.3, ST, 14); capital(k, x, B + h, z, 0.54); }
    // hek tussen de zuilen
    for (const x of [-4.05, 0, 4.05]) { tube(k, 'plain', [[x - 1.3, B + 1.05, front - 0.6], [x + 1.3, B + 1.05, front - 0.6]], 0.05, 0x22282a); for (let i = -4; i <= 4; i++) k.box('plain', x + i * 0.29, B, front - 0.6, 0.05, 1.05, 0.05, 0x22282a); }
    // hoofdgestel en fronton
    const pp = (g: number) => rect(0, 0.0, PW + 2 * g, D + 2 * g); ent(g => pp(g));
    k.at(0, top, front + 0.35, 0, () => { const w = PW / 2 + 0.9, h = 3.6;
      k.plate('plain', [[-w + 0.6, 0], [w - 0.6, 0], [0, h - 0.4]], -0.7, -0.35, CR);
      for (const s of [-1, 1]) { const u: P3 = [s * (w + 0.25), 0.1, -0.1], v: P3 = [0, h + 0.1, -0.1]; tube(k, 'plain', [u, v], 0.3, CR); tube(k, 'snow', [[u[0], u[1] + 0.34, -0.1], [0, h + 0.44, -0.1]], 0.2); }
      const c: P2[] = Array.from({ length: 20 }, (_, i) => [Math.cos(i / 10 * Math.PI) * 0.95, 1.45 + Math.sin(i / 10 * Math.PI) * 0.95]); k.plate('plain', c, -0.35, -0.2, 0x3e6f9c); // uurwerk
      k.ringFace(c.map(([x, y]): P2 => [x * 1.12, 1.45 + (y - 1.45) * 1.12]), c, -0.18, 0xe6c15a, 0, 'metal');
      const hand = (t: number, l: number, q: number) => { const S = Math.sin(t), C = Math.cos(t), P = (d: number, e: number): P3 => [S * d + C * e, 1.45 + C * d - S * e, -0.15]; k.quad('metal', P(-0.1, -q), P(-0.1, q), P(l, q), P(l, -q), 0xf0c34e); }; hand(Math.PI / 3, 0.8, 0.045); hand(-1, 0.52, 0.06);
      k.at(0, 0, -0.4 - 6, Math.PI / 2, () => k.gableRoof(0, 0, 0, 12.4, 2 * w, h, SLATE, 0.1, 0.18)); });
    // windvaan
    k.at(0, top + 3.7, front - 1.4, 0, () => { k.box('plain', 0, 0, 0, 0.9, 0.9, 0.9, 0x2c3134, 0.08); k.lathe('plain', 0, 0, [[0.5, 0.9], [0.18, 1.6], [0.08, 2.0], [0.05, 5]], 7, 0x2c3134); k.lathe('metal', 0, 0, [[0, 2.5], [0.24, 2.75], [0, 3]], 7, 0xf0bd3e);
      k.at(0, 4.3, 0, 0.5, () => k.plate('metal', [[-0.9, 0], [-0.2, 0.15], [0.6, 0], [0.9, 0.35], [0.6, 0.75], [-0.1, 0.5], [-0.8, 0.8]], -0.04, 0.04, 0xf0bd3e, [], true)); });
    // dubbele bordestrap langs de gevel
    for (const s of [-1, 1]) { const N = STEPS, run = RUN, x0 = PW / 2 + 0.4;
      for (let i = 0; i < N; i++) k.box('stone', s * (x0 + run - (i + 0.5) * run / N), -1, -0.5, run / N, 1 + (i + 1) * (B - 0.1) / N, 2.7, HS, 0.03);
      const w0: P3 = [s * (x0 + run), 0.9, 0.95], w1: P3 = [s * x0, B + 0.95, 0.95]; tube(k, 'plain', [w0, w1], 0.05, 0x22282a);
      for (let i = 0; i <= 12; i++) { const q = i / 12; k.box('plain', w0[0] + (w1[0] - w0[0]) * q, w0[1] + (w1[1] - w0[1]) * q - 1.0, 0.95, 0.05, 1.0, 0.05, 0x22282a); }
      k.box('stone', s * (x0 + run + 0.2), -1, 0.95, 0.5, 2.1, 0.5, HS, 0.1); }
  });
  // siervazen/ankers laten we weg; wel een sneeuwrand op de lijst van de sokkel
  k.loft('snow', [{ y: B + 0.1, pts: plan(0.36) }, { y: B + 0.2, pts: plan(0.05) }]);
  void ngon; return k.finish('stadhuis');
}
// Lopen: de twee trappen en het bordes erboven. In de coördinaten van het gebouw, x naar de Grote Markt.
const spot = (x: number, z: number): [number, number] => [AT[0] + x * Math.cos(TURN) + z * Math.sin(TURN), AT[2] - x * Math.sin(TURN) + z * Math.cos(TURN)];
const box = (x0: number, z0: number, x1: number, z1: number) => [spot(x0, z0), spot(x1, z0), spot(x1, z1), spot(x0, z1)];
const wall = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => ({ outer: box(x0, z0, x1, z1), y0: AT[1] + y0, y1: AT[1] + y1 });
const MID = (X1 + PX) / 2 - 0.5, FOOT = PW / 2 + 0.4; // hart van de trap (x), en hoe ver zijn top van de as ligt
const stairs = [-1, 1].flatMap((s) => Array.from({ length: STEPS }, (_, i) => {
  const a = CZ + s * (FOOT + RUN - (i * RUN) / STEPS), b = CZ + s * (FOOT + RUN - ((i + 1) * RUN) / STEPS);
  return { z0: Math.min(a, b) - 0.02, z1: Math.max(a, b) + 0.02, y: ((i + 1) * B) / STEPS };
}));
const walkable = [
  ...stairs.map((t) => ({ outer: box(MID - 1.35, t.z0, MID + 1.35, t.z1), y: AT[1] + t.y })),
  { outer: box(X1, CZ - PW / 2 - 0.45, PX + 0.2, CZ + PW / 2 + 0.45), y: AT[1] + B },
];
const colliders = [
  wall(X0 - 0.3, Z0 - 0.3, X1 + 0.1, Z1 + 0.3, -1.5, 24),
  wall(X1, CZ - PW / 2 - 0.5, PX + 0.1, CZ + PW / 2 + 0.5, -1.5, B - 0.45), // onder het bordes
  ...stairs.map((t) => wall(MID + 1.25, t.z0, MID + 1.45, t.z1, -1.5, t.y + 1)), // de leuning, dus ook niet onder de trap door
  ...[-1.5, -0.5, 0.5, 1.5].map((i) => wall(PX - 1.35, CZ - i * 4.05 - 0.55, PX - 0.25, CZ - i * 4.05 + 0.55, B - 0.3, 15)), // zuilen
  ...[-1, 0, 1].map((i) => wall(PX - 0.65, CZ - i * 4.05 - 1.4, PX - 0.55, CZ - i * 4.05 + 1.4, B - 0.3, B + 1.05)), // hek
];
export const stadhuis: Landmark = { id: 'stadhuis', name: 'Stadhuis', replaces: ['0014100010934570'], position: AT, rotationY: TURN, colliders, walkable, build: ({ quality }) => buildStadhuis(quality) };
