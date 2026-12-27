// Goudkantoor (1635): rode baksteen met zandstenen banden, schelpen boven de vensters, rolwerkgevels naar oost (deur, +x) en noord (-z).
import { Kit, type Opening, type P2, type P3 } from './kit';
import { tube } from './parts';
import type { Landmark } from './types';

const BR = 0xb47560, BD = 0x9a6350, ST = 0xd2a764, SH = 0xe8cf96, LU = 0x7c2a2c, IR = 0x23211f, GRN = 0x55603f, TILE = 0x3b424d;
const R = 4.95, F1 = 5.3, F2 = 9.7, RIDGE = 16.6;

function shell(k: Kit, x: number, y: number, w: number) { // schelp in de boogtrommel
  const n = 8, r = w / 2, a = (i: number, q: number): P2 => { const t = Math.PI * (i / n); return [x - Math.cos(t) * r * q, y + Math.sin(t) * r * 0.62 * q]; };
  for (let i = 0; i < n; i++) { const m = i + 0.5; k.tri('stone', [x, y, 0.06], [...a(i + 1, 1), 0.06], [...a(m, 1.06), 0.24], SH); k.tri('stone', [x, y, 0.06], [...a(m, 1.06), 0.24], [...a(i, 1), 0.06], SH); }
}
function anchor(k: Kit, x: number, y: number) { const z = 0.1; for (const [w, h, dy] of [[0.1, 1.3, 0], [0.62, 0.1, 0.45], [0.62, 0.1, 0.8], [0.34, 0.34, 0.5]]) k.box('plain', x, y + dy, z, w, h, 0.1, IR); }
function curl(k: Kit, x: number, y: number, s: number, w: number, h: number) { // klauwstuk: krul onder, kleine krul boven
  const spiral = (cx: number, cy: number, r: number, t0: number, dir: number): P3[] => Array.from({ length: 12 }, (_, i) => { const q = i / 11, t = t0 + dir * q * 4.6, a = r * (1 - q * 0.75); return [x + s * (cx + Math.cos(t) * a), y + cy + Math.sin(t) * a, 0.1]; });
  const body: P2[] = [[0, 0], [w, 0], [w * 1.02, h * 0.25], [w * 0.72, h * 0.45], [w * 0.42, h * 0.62], [w * 0.32, h * 0.9], [0, h]];
  k.plate('stone', body.map(([a, b]): P2 => [x + s * a, y + b]), -0.35, 0.05, ST, [], true);
  tube(k, 'stone', spiral(w * 0.62, h * 0.27, h * 0.25, Math.PI / 2, -s * s), 0.1, SH); tube(k, 'stone', spiral(w * 0.2, h * 0.82, h * 0.15, -Math.PI / 2, 1), 0.07, SH);
  k.snowBox(x + s * w * 0.75, y + h * 0.5, -0.12, w * 0.5, 0.12, 0.4);
}
function obelisk(k: Kit, x: number, y: number, h: number) { k.box('stone', x, y, -0.1, 0.4, h * 0.3, 0.4, ST); k.lathe('stone', x, -0.1, [[0.12, y + h * 0.3], [0.24, y + h * 0.42], [0.1, y + h * 0.55], [0.14, y + h * 0.7], [0, y + h]], 7, SH); }

function win(x: number, y: number, w: number, h: number, lit: boolean): Opening { return { x, y, w, h, depth: 0.24, fill: lit ? 'window-lit' : 'glass', bars: [2, 2], barColor: ST, barW: 0.14, frame: 0.08, frameColor: ST }; }
/** Sierlijke gevel; n = vensters per laag. */
function facade(k: Kit, n: number, door: boolean) {
  const X = (i: number) => (i - (n - 1) / 2) * (9.0 / n), ww = door ? 1.75 : 1.4, o: Opening[] = [];
  for (let i = 0; i < n; i++) { const mid = door && i === 1;
    if (mid) o.push({ x: 0, y: 0.7, w: 1.35, h: 2.4, depth: 0.5, fill: 'door', fillColor: 0x2f2019, frame: 0.22, frameColor: ST }); else o.push(win(X(i), 1.5, ww, 2.75, i !== 2));
    o.push(win(X(i), F1 + 0.55, ww, 2.55, i !== 0)); }
  k.wall('brick', [[-R, -1], [R, -1], [R, F2], [-R, F2]], o, BR);
  for (const y of [0.7, 2.2, 3.4, 6.5, 7.6]) for (const [a, b] of gaps(o.filter(q => y > q.y - 0.3 && y < q.y + q.h + 0.1), R)) k.box('stone', (a + b) / 2, y, 0, b - a, 0.2, 0.09, ST);
  for (const [y, h, d] of [[F1 - 0.25, 0.32, 0.4], [F2 - 0.3, 0.4, 0.5]]) k.box('stone', 0, y, 0.12, 2 * R + 0.3, h, d, ST, 0.1);
  for (let i = 0; i < n; i++) { if (!(door && i === 1)) shell(k, X(i), 4.38, ww); shell(k, X(i), F1 + 3.2, ww); }
  for (let i = 0; i <= n; i++) { const x = (i - n / 2) * (9.0 / n) * 0.985; anchor(k, x, 3.7); anchor(k, x, F1 + 2.5); }
  // luiken op de onderste helft
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (!(door && i === 1)) shutter(k, X(i) + s * (ww / 2 + 0.05), 1.5, s, 1.35, 0.55); shutter(k, X(i) + s * (ww / 2 + 0.05), F1 + 0.55, s, 1.15, 0.5); }
  if (door) { k.plate('stone', [[-1.2, 3.35], [1.2, 3.35], [1.35, 3.6], [0.9, 3.8], [0.95, 4.5], [0.45, 4.75], [0, 5.0], [-0.45, 4.75], [-0.95, 4.5], [-0.9, 3.8], [-1.35, 3.6]], 0, 0.22, ST); k.plate('metal', [[-0.32, 3.75], [0.32, 3.75], [0.32, 4.3], [0, 4.55], [-0.32, 4.3]], 0.22, 0.32, 0xe3b63c);
    for (let i = 0; i < 4; i++) k.box('stone', 0, -0.9, 0.2 + (3 - i) * 0.3, 2.4, 1.05 + i * 0.18, 0.32, 0xaaa69c, 0.03); }
  // geveltop: geleding met venster(s) tussen klauwstukken, daarboven zandstenen top met wapen
  k.at(0, F2 + 0.1, 0, 0, () => {
    const q: Opening[] = door ? [win(0, 0.55, 1.6, 2.35, true)] : [win(-1.05, 0.55, 1.15, 2.35, true), win(1.05, 0.55, 1.15, 2.35, false)];
    k.wall('brick', [[-2.75, 0], [2.75, 0], [2.75, 3.9], [-2.75, 3.9]], q, BR); k.quad('brick', [2.75, 0, -0.4], [-2.75, 0, -0.4], [-2.75, 3.9, -0.4], [2.75, 3.9, -0.4], BD);
    for (const y of [1.6, 3.35]) for (const [a, b] of gaps(q.filter(w => y > w.y && y < w.y + w.h), 2.75)) k.box('stone', (a + b) / 2, y, 0, b - a, 0.18, 0.09, ST);
    for (const w of q) { shell(k, w.x, 2.98, w.w); for (const s of [-1, 1]) if (door || Math.sign(w.x) === s) shutter(k, w.x + s * (w.w / 2 + 0.05), 0.55, s, 1.05, 0.5); }
    for (const s of [-1, 1]) { k.box('stone', s * 2.6, 0, 0, 0.35, 3.9, 0.25, ST); curl(k, s * 2.77, 0, s, 1.75, 2.9); obelisk(k, s * (R - 0.25), 0, 1.5); anchor(k, s * 1.75, 2.45); }
    k.box('stone', 0, 3.8, 0.02, 6.1, 0.35, 0.65, ST, 0.1);
    k.at(0, 4.15, 0, 0, () => { k.box('stone', 0, 0, -0.18, 2.9, 2.25, 0.4, ST); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box('stone', s * 1.05, 0.12 + i * 0.52, 0.06, 0.6, 0.36, 0.12, SH);
      k.plate('stone', Array.from({ length: 12 }, (_, i): P2 => [Math.cos(i / 6 * Math.PI) * 0.62, 1.1 + Math.sin(i / 6 * Math.PI) * 0.72]), 0.02, 0.1, LU); k.plate('metal', [[-0.3, 0.75], [0.3, 0.75], [0.3, 1.35], [0, 1.6], [-0.3, 1.35]], 0.1, 0.2, 0xe3b63c);
      for (const s of [-1, 1]) { curl(k, s * 1.45, 0, s, 1.05, 1.9); obelisk(k, s * 2.7, 0, 1.1); }
      k.box('stone', 0, 2.2, -0.1, 3.4, 0.28, 0.7, ST, 0.08); k.plate('stone', [[-1.3, 2.48], [1.3, 2.48], [0.85, 2.75], [0.5, 3.2], [0, 3.4], [-0.5, 3.2], [-0.85, 2.75]], -0.35, 0.05, ST, [], true); obelisk(k, 0, 3.25, 1.5); });
  });
}
/** Vrije muurstukken tussen openingen, voor de zandstenen banden. */
function gaps(o: Opening[], r: number): P2[] { const out: P2[] = []; let a = -r; for (const w of [...o].sort((p, q) => p.x - q.x)) { const l = w.x - w.w / 2 - 0.1; if (l > a + 0.05) out.push([a, l]); a = w.x + w.w / 2 + 0.1; } if (r > a) out.push([a, r]); return out; }
function shutter(k: Kit, x: number, y: number, s: number, h: number, w: number) { k.at(x, y, 0.04, -s * 0.45, () => { k.box('plain', s * w / 2, 0, 0.02, w, h, 0.06, LU); k.box('plain', s * w / 2, h * 0.12, 0.07, w * 0.7, h * 0.32, 0.04, 0x92393a); k.box('plain', s * w / 2, h * 0.56, 0.07, w * 0.7, h * 0.32, 0.04, 0x92393a); k.box('snow', s * w / 2, h, 0.02, w, 0.05, 0.1); }); }

export function buildGoudkantoor(quality: 'low' | 'high') {
  const k = new Kit(quality), face = (rot: number, fn: () => void) => k.at(Math.sin(rot) * R, 0, Math.cos(rot) * R, rot, fn);
  face(Math.PI / 2, () => facade(k, 3, true)); face(Math.PI, () => facade(k, 4, false));
  // sobere zuid- en westgevel
  const plain = (gable: boolean) => { const o: Opening[] = [win(-2.4, 1.6, 1.4, 2.5, false), win(2.2, F1 + 0.6, 1.4, 2.3, true), win(-2.4, F1 + 0.6, 1.4, 2.3, true)];
    if (gable) o.push({ x: 0, y: F2 + 1.0, w: 1.2, h: 2.2, shape: 'round', fill: 'blind', fillColor: 0xd9d3c4 });
    k.wall('brick', gable ? [[-R, -1], [R, -1], [R, F2], [0, RIDGE + 0.3], [-R, F2]] : [[-R, -1], [R, -1], [R, F2], [-R, F2]], o, BD);
    for (const y of [2.2, 3.4, 6.5]) for (const [a, b] of gaps(o.filter(q => y > q.y - 0.3 && y < q.y + q.h + 0.1), R)) k.box('stone', (a + b) / 2, y, 0, b - a, 0.18, 0.08, ST);
    k.box('stone', 0, F1 - 0.2, 0.05, 2 * R, 0.22, 0.25, ST, 0.06); for (const x of [-4, 0, 4]) anchor(k, x, F1 + 2.4);
    if (gable) { k.quad('brick', [R, F2, -0.4], [-R, F2, -0.4], [0, RIDGE + 0.3, -0.4], [0, RIDGE + 0.3, -0.4], BD); for (const s of [-1, 1]) { tube(k, 'stone', [[s * R, F2, -0.2], [0, RIDGE + 0.4, -0.2]], 0.2, ST); tube(k, 'snow', [[s * R, F2 + 0.25, -0.2], [0, RIDGE + 0.65, -0.2]], 0.15); } k.box('brick', 0, RIDGE, -0.4, 1.0, 1.4, 0.8, BD); k.box('stone', 0, RIDGE + 1.4, -0.4, 1.3, 0.2, 1.1, ST, 0.1); } };
  face(0, () => plain(true)); face(-Math.PI / 2, () => plain(false));
  // kruiskap: nok noord-zuid, met een arm naar de oostgevel
  k.at(0, F2, 0, Math.PI / 2, () => k.gableRoof(0, 0, 0, 2 * R - 0.6, 2 * R, RIDGE - F2, TILE, 0.15, 0.15));
  k.gableRoof(R / 2 - 0.15, F2, 0, R - 0.3, 2 * R - 0.4, RIDGE - F2 - 0.1, TILE, 0, 0.15);
  // hijsluik in het westelijke dakvlak
  k.at(-R + 0.1, F2 - 0.1, 0, -Math.PI / 2, () => { k.wall('brick', [[-1.4, 0], [1.4, 0], [1.4, 2.6], [0, 4.0], [-1.4, 2.6]], [{ x: 0, y: 0.75, w: 1.2, h: 2.0, shape: 'round', fill: 'door', fillColor: LU }], BD);
    for (const s of [-1, 1]) k.at(s * 1.4, 0, 0, s * Math.PI / 2, () => k.quad('brick', s > 0 ? [0, 0, 0] : [-3, 0, 0], s > 0 ? [3, 0, 0] : [0, 0, 0], s > 0 ? [3, 2.6, 0] : [0, 2.6, 0], s > 0 ? [0, 2.6, 0] : [-3, 2.6, 0], BD));
    k.at(0, 2.6, -1.6, Math.PI / 2, () => k.gableRoof(0, 0, 0, 3.6, 2.8, 1.4, TILE, 0.15, 0.12)); k.box('plain', 0, 3.1, 0.6, 0.2, 0.2, 1.2, IR); });
  void GRN; return k.finish('goudkantoor');
}
export const goudkantoor: Landmark = { id: 'goudkantoor', name: 'Goudkantoor', replaces: ['0014100010938867'], position: [256.7, 6.8, -163.7], rotationY: 0.5061, build: ({ quality }) => buildGoudkantoor(quality) };
