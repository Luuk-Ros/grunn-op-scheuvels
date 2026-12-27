// Academiegebouw van de Rijksuniversiteit (Broerstraat 5, J.A.W. Vrijman, 1907-1909).
// Modelassen: x langs de Broerstraat, z=0 voorgevel middenrisaliet, y=0 straatniveau. Massa's volgen BAG en AHN.
import { Kit, ngon, rect, rng, type Opening, type P2 } from './kit';
import { balustrade, clock, cornice, pinnacle, sides, tube } from './parts';
import type { Landmark } from './types';

const BR = 0xb57c64, BD = 0x9d6853, ST = 0xc9bea6, SD = 0x9a917f, PL = 0xa9a79f, CU = 0x84b8a2, CD = 0x5d9180, SLT = 0x57616e, WD = 0x3a4048, WIN = 0xece7da, GOLD = 0xf0bd3e;
const rnd = rng(1614);
const lit = (p: number): Opening['fill'] => (rnd() < p ? 'window-lit' : 'glass');

/** Bakstenen gevel met natuurstenen speklagen die de vensters ontwijken. */
function facade(k: Kit, len: number, h: number, o: Opening[], bands: number[], color = BR) {
  k.rectWall('brick', len, h, o, color);
  for (const y of bands) {
    let x = -len / 2;
    const hit = o.filter(q => q.y - 0.3 < y + 0.2 && q.y + q.h + 0.3 > y).sort((a, b) => a.x - b.x);
    const seg = (a: number, b: number) => { if (b - a > 0.15) k.quad('stone', [a, y, 0.03], [b, y, 0.03], [b, y + 0.2, 0.03], [a, y + 0.2, 0.03], ST); };
    for (const q of hit) { const w = q.w / 2 + (q.frame ?? 0); seg(x, q.x - w); x = q.x + w; }
    seg(x, len / 2);
  }
}
/** Kruisvenster met natuurstenen omlijsting; top = fronton of gebogen. */
const win = (x: number, y: number, w: number, h: number, bars: [number, number], p = 0.45, more: Partial<Opening> = {}): Opening =>
  ({ x, y, w, h, bars, barColor: WIN, barW: 0.13, frame: 0.2, frameColor: ST, depth: 0.28, fill: lit(p), ...more });
function pediment(k: Kit, x: number, y: number, w: number, h: number, round = false) {
  k.box('stone', x, y, 0.12, w, 0.18, 0.3, ST);
  const c: P2[] = round ? [[x - w / 2, y + 0.18], [x + w / 2, y + 0.18], ...[1, 2, 3, 4, 5].map((i): P2 => [x + Math.cos(i / 6 * Math.PI) * w / 2, y + 0.18 + Math.sin(i / 6 * Math.PI) * h])]
    : [[x - w / 2, y + 0.18], [x + w / 2, y + 0.18], [x, y + 0.18 + h]];
  k.plate('stone', c, 0, 0.22, SD);
  const n = c.length; for (let i = 1; i < n; i++) { const a = c[i], b = c[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / d, ny = -(b[0] - a[0]) / d;
    const up = (p: P2, g: number): P2 => [p[0] + nx * g, p[1] + ny * g];
    k.plate('stone', [a, b, up(b, 0.13), up(a, 0.13)], 0, 0.34, ST); k.plate('snow', [up(a, 0.13), up(b, 0.13), up(b, 0.22), up(a, 0.22)], 0.02, 0.32); }
}
/** Krul: holle flank met een volute onderaan en bovenaan. s = kant (-1 links, 1 rechts), x,y = binnenhoek. */
function scroll(k: Kit, x: number, y: number, w: number, h: number, s: number, z = 0) {
  k.at(0, 0, z, 0, () => {
    const c: P2[] = [[x, y]]; const N = 7;
    for (let i = 0; i <= N; i++) { const t = i / N; c.push([x + s * w * (0.92 - 0.8 * Math.pow(t, 0.55)), y + h * (0.12 + 0.8 * t * t)]); }
    c.push([x, y + h * 0.92]); k.plate('stone', c, -0.3, 0.12, SD, [], true);
    const disc = (cx: number, cy: number, r: number) => { const ring = (q: number): P2[] => Array.from({ length: 12 }, (_, i) => [cx + Math.cos(i / 6 * Math.PI) * q, cy + Math.sin(i / 6 * Math.PI) * q]);
      k.plate('stone', ring(r), -0.3, 0.2, ST, [], true); k.plate('stone', ring(r * 0.5), 0.2, 0.32, SD); k.snowBox(cx, cy + r * 0.88, -0.05, r * 1.1, 0.16, 0.45); };
    disc(x + s * (w - h * 0.17), y + h * 0.17, h * 0.17); disc(x + s * w * 0.24, y + h * 0.84, h * 0.12);
  });
}
function statue(k: Kit, x: number, y: number, z: number, h: number) {
  k.lathe('stone', x, z, [[0.2 * h, y], [0.2 * h, y + 0.06 * h], [0.15 * h, y + 0.08 * h], [0.17 * h, y + 0.3 * h], [0.11 * h, y + 0.52 * h], [0.15 * h, y + 0.74 * h], [0.05 * h, y + 0.82 * h], [0.075 * h, y + 0.9 * h], [0, y + h]], 8, 0xd8cfb9);
}
function niche(k: Kit, x: number, y: number, w: number, h: number) {
  k.box('stone', x - w * 0.62, y, 0.1, 0.2, h, 0.22, ST); k.box('stone', x + w * 0.62, y, 0.1, 0.2, h, 0.22, ST); k.box('stone', x, y + h, 0.12, w * 1.55, 0.2, 0.32, ST, 0.08); k.box('stone', x, y - 0.25, 0.16, w * 1.5, 0.25, 0.4, ST);
  k.quad('plain', [x - w / 2, y, 0.02], [x + w / 2, y, 0.02], [x + w / 2, y + h, 0.02], [x - w / 2, y + h, 0.02], 0x4c463e); statue(k, x, y, 0.2, h * 0.94);
}
const obelisk = (k: Kit, x: number, y: number, z: number, h: number, w = 0.5) => pinnacle(k, 'stone', x, y, z, w, h, SD);

/** Zijrisaliet: gevel met erker, krulgevel en beeldnis. Midden op x, voorvlak z. */
function sideRisalit(k: Kit, x: number, z: number, dep: number) {
  const w = 9.9, H = 16.4;
  k.at(x, 0, z, 0, () => {
    // voorgevel onder, erker ervoor
    facade(k, w, H, [win(-3.9, 0.35, 0.8, 0.9, [2, 1], 0.2, { sill: false }), win(3.9, 0.35, 0.8, 0.9, [2, 1], 0.2, { sill: false })], [3.2, 4.8, 6.4, 9.6, 11.2, 12.8, 14.4]);
    k.box('stone', 0, 0, 0.05, w + 0.1, 1.9, 0.12, PL); k.box('stone', 0, 1.85, 0.1, w + 0.2, 0.25, 0.3, ST, 0.07); k.box('stone', 0, 7.7, 0.06, w + 0.2, 0.35, 0.25, ST, 0.07); k.box('stone', 0, H - 0.3, 0.1, w + 0.4, 0.35, 0.4, ST, 0.1);
    const bay: P2[] = [[-2.35, 0], [-2.35, 1.15], [-1.2, 2.3], [1.2, 2.3], [2.35, 1.15], [2.35, 0]];
    const gb = (g: number): P2[] => [[-2.35 - g, 0], [-2.35 - g, 1.15 + g * 0.4], [-1.2 - g * 0.4, 2.3 + g], [1.2 + g * 0.4, 2.3 + g], [2.35 + g, 1.15 + g * 0.4], [2.35 + g, 0]];
    k.loft('stone', [{ y: 0, pts: gb(0.1) }, { y: 1.95, pts: gb(0.1) }], PL, true);
    sides(k, bay, 0, (len, i) => { if (i === 5) return; const c = i === 2;
      const o = i === 0 || i === 4 ? [win(0, 2.9, 0.6, 4, [1, 2], .5, { frame: undefined }), win(0, 9.2, 0.6, 4.2, [1, 2], .5, { frame: undefined })] : [win(0, 2.9, c ? 1.75 : 0.95, 4.0, [c ? 2 : 1, 2], 0.6, { frame: 0.12 }), win(0, 9.2, c ? 1.75 : 0.95, 4.2, [c ? 2 : 1, 2], 0.6, { frame: 0.12 })];
      k.rectWall('stone', len, 14, o, 0xb3a890);
      if (c || i === 1 || i === 3) pediment(k, 0, 7.05, len * 0.86, 0.45); });
    for (const y of [7.8, 13.6]) k.loft('stone', [{ y, pts: gb(0.18) }, { y: y + 0.35, pts: gb(0.3) }], ST, true, true);
    k.loft('plain', [{ y: 13.95, pts: gb(0.32) }, { y: 14.5, pts: gb(0.15) }, { y: 14.9, pts: gb(-0.45) }, { y: 15.2, pts: gb(-0.6) }], CU, true); k.loft('snow', [{ y: 14.88, pts: gb(-0.42) }, { y: 15.2, pts: gb(-0.55) }, { y: 15.34, pts: gb(-0.8) }], undefined, true);
    // geveltop
    k.at(0, H, 0, 0, () => { const gw = 5.6, gh = 5.0;
      facade(k, gw, gh, [win(0, 0.9, 1.7, 2.7, [2, 2], 0.7)], [0.7, 2.2, 3.8]); pediment(k, 0, 3.85, 2.5, 0.45);
      for (const s of [-1, 1]) { k.box('stone', s * (gw / 2 - 0.25), 0, 0.1, 0.5, gh, 0.35, SD); scroll(k, s * gw / 2, 0, 1.75, 3.6, s); obelisk(k, s * (w / 2 - 0.3), 0.05, 0, 2.6, 0.55); }
      k.box('stone', 0, gh, 0.0, gw + 0.5, 0.35, 0.7, ST, 0.13);
      k.quad('brick', [gw / 2, 0, -0.6], [-gw / 2, 0, -0.6], [-gw / 2, gh, -0.6], [gw / 2, gh, -0.6], BD);
      // aedicula met beeld
      k.box('stone', 0, gh + 0.35, -0.15, 2.2, 2.6, 0.5, SD); niche(k, 0, gh + 0.75, 1.0, 1.8);
      k.at(0, 0, 0.05, 0, () => pediment(k, 0, gh + 2.95, 2.6, 0.7, true)); for (const s of [-1, 1]) { scroll(k, s * 1.1, gh + 0.35, 1.2, 2.2, s); obelisk(k, s * (gw / 2 - 0.1), gh + 0.4, 0, 1.6, 0.42); }
      obelisk(k, 0, gh + 3.8, 0, 1.5, 0.42);
    });
  });
  // zijgevels en achterkant
  for (const s of [-1, 1]) k.at(x + s * w / 2, 0, z - dep / 2, s * Math.PI / 2, () => {
    const outer = Math.sign(x) === s, off = outer ? 0 : -s * (dep / 2 - 1.2) * 0;
    const o: Opening[] = []; if (outer) for (let i = -1; i <= 1; i++) { o.push(win(i * 4.4 + off, 2.7, 1.8, 3.6, [2, 2])); o.push(win(i * 4.4, 9.1, 1.8, 3.9, [2, 2])); }
    facade(k, dep, H, o, [3.2, 4.8, 6.4, 9.6, 11.2, 12.8, 14.4]); if (outer) for (const q of o) pediment(k, q.x, q.y + q.h + 0.25, 2.5, 0.42);
    k.box('stone', 0, 0, 0.05, dep, 1.9, 0.12, PL); k.box('stone', 0, 7.7, 0.06, dep, 0.35, 0.25, ST, 0.07); k.box('stone', 0, H - 0.3, 0.1, dep, 0.35, 0.4, ST);
  });
  k.at(x, 0, z - dep, Math.PI, () => k.rectWall('brick', w, H, [], BD));
  // dak, nok haaks op de straat
  const a = x - w / 2 - 0.1, b = x + w / 2 + 0.1, f = z - 0.35, e = z - dep, t = 22.3;
  k.roofFace([[b, H, f], [b, H, e], [x, t, e + 4.5], [x, t, f]], SLT); k.roofFace([[a, H, e], [a, H, f], [x, t, f], [x, t, e + 4.5]], SLT); k.roofFace([[b, H, e], [a, H, e], [x, t, e + 4.5]], SLT);
}

/** Tussenvleugel: vier traveeen met balustrade en koperen dakkapelletjes. */
function wing(k: Kit, x0: number, x1: number) {
  const len = x1 - x0, cx = (x0 + x1) / 2, H = 15.0, z = -4.2, n = 4, p = len / n;
  k.at(cx, 0, z, 0, () => {
    const o: Opening[] = [];
    for (let i = 0; i < n; i++) { const x = (i - 1.5) * p; o.push(win(x, 2.7, 1.95, 3.5, [2, 2]), win(x, 9.1, 1.95, 3.8, [2, 2]), win(x, 0.5, 1.3, 0.8, [2, 1], 0.3, { sill: false, frame: undefined })); }
    facade(k, len, H, o, [3.2, 4.8, 6.4, 9.6, 11.2, 12.8]);
    for (const q of o) if (q.h > 2) pediment(k, q.x, q.y + q.h + 0.2, 2.5, 0.42, q.y < 5);
    for (const [a, b] of [[-len / 2, -1.5 * p - 0.65], [-1.5 * p + 0.65, -0.5 * p - 0.65], [-0.5 * p + 0.65, 0.5 * p - 0.65], [0.5 * p + 0.65, 1.5 * p - 0.65], [1.5 * p + 0.65, len / 2]]) k.box('stone', (a + b) / 2, 0, 0.04, b - a, 1.9, 0.1, PL);
    for (let i = 0; i < n; i++) { k.box('stone', (i - 1.5) * p, 0, 0.04, 1.3, 0.5, 0.1, PL); k.box('stone', (i - 1.5) * p, 1.3, 0.04, 1.3, 0.6, 0.1, PL); }
    k.box('stone', 0, 1.85, 0.1, len, 0.22, 0.28, ST, 0.07); k.box('stone', 0, 7.7, 0.06, len, 0.3, 0.22, ST, 0.07); k.box('stone', 0, H - 0.55, 0.03, len, 0.55, 0.12, ST); k.box('stone', 0, H, 0.1, len, 0.35, 0.6, ST);
    k.at(0, 0, 0.12, 0, () => { 
      const m = n * 2; for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * (len / m); for (let j = 0; j < 4; j++) k.box('stone', x + (j - 1.5) * 0.45, H + 0.45, 0, 0.17, 0.75, 0.17, ST); }
      k.box('stone', 0, H + 0.35, 0, len, 0.12, 0.26, ST); k.box('stone', 0, H + 1.18, 0, len, 0.17, 0.3, ST, 0.12);
      for (let i = 0; i <= n; i++) { const x = (i - n / 2) * p; if (Math.abs(x) < len / 2 - 0.2) { k.box('stone', x, H + 0.35, 0, 0.5, 1.05, 0.4, ST); obelisk(k, x, H + 1.35, 0, 1.7, 0.4); } } });
  });
  const R = 21.2, zr = -10.4, zb = -16.3;
  k.roofFace([[x0, H + 0.35, z - 0.2], [x1, H + 0.35, z - 0.2], [x1, R, zr], [x0, R, zr]], SLT); k.roofFace([[x1, H + 0.35, zb], [x0, H + 0.35, zb], [x0, R, zr], [x1, R, zr]], SLT);
  for (let i = 0; i < n; i++) { const x = cx + (i - 1.5) * p, y = 17.4, zz = -6.0; // luikjes met klokdakje
    k.box('plain', x, y - 0.3, zz - 0.3, 0.8, 1.5, 1.3, WIN); k.quad('glass', [x - 0.25, y + 0.1, zz + 0.36], [x + 0.25, y + 0.1, zz + 0.36], [x + 0.25, y + 0.95, zz + 0.36], [x - 0.25, y + 0.95, zz + 0.36]);
    k.lathe('plain', x, zz - 0.2, [[0.72, y + 1.15], [0.62, y + 1.45], [0.25, y + 1.7], [0.12, y + 2.1], [0.2, y + 2.25], [0, y + 2.6]], 8, CU); }
  k.at(cx, 0, zb, Math.PI, () => k.rectWall('brick', len, H + 0.35, [], BD));
}

function centre(k: Kit) {
  const W = 21.2, D = 16.3, H = 17.0, FL = 2.1, bay = 4.05;
  // --- loggia (0-8,3) ---
  const front = [-2, -1, 0, 1, 2].map((i): Opening => ({ x: i * bay, y: FL, w: 2.9, h: 5.0, shape: 'round', depth: 0.7, fill: 'none', sill: false, frame: 0.38, frameColor: ST }));
  const side = (s: number) => k.at(s * W / 2, 0, -2.1, s * Math.PI / 2, () => { k.rectWall('brick', 4.2, 8.3, [{ x: 0, y: FL, w: 2.5, h: 4.8, shape: 'round', depth: 0.6, fill: 'none', sill: false, frame: 0.35, frameColor: ST }], BR); k.box('stone', 0, 0, 0.05, 4.2, FL, 0.12, PL); });
  k.rectWall('brick', W, 8.3, front, BR); side(-1); side(1);
  k.box('stone', 0, 0, 0.05, W + 0.1, FL, 0.14, PL);
  for (let i = -2; i <= 2; i++) { k.box('stone', i * bay, FL + 4.95, 0.2, 0.5, 0.75, 0.35, ST); } // sluitstenen
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * bay; // gebandeerde pijlers
    k.box('stone', x, FL - 0.05, 0.15, 1.35, 0.55, 0.55, ST); k.lathe('stone', x, 0.12, [[0.52, FL + 0.5], [0.5, FL + 0.9], [0.5, FL + 3.1]], 10, ST); k.box('stone', x, FL + 1.1, 0.13, 1.12, 0.4, 0.92, SD); k.box('stone', x, FL + 2.1, 0.13, 1.12, 0.4, 0.92, SD); k.box('stone', x, FL + 3.1, 0.14, 1.3, 0.4, 0.75, ST); }
  k.quad('stone', [-W / 2, FL, 0], [W / 2, FL, 0], [W / 2, FL, -4.2], [-W / 2, FL, -4.2], PL); // vloer
  k.quad('plain', [-W / 2, 7.9, -4.2], [W / 2, 7.9, -4.2], [W / 2, 7.9, 0], [-W / 2, 7.9, 0], 0xd9cdb4);
  k.at(0, FL, -4.2, 0, () => { const o = [-2, -1, 0, 1, 2].map((i): Opening => ({ x: i * bay, y: 0.02, w: 2.2, h: 4.4, shape: 'round', depth: 0.3, fill: 'window-lit', bars: [3, 4], barColor: 0x2c2f33, barW: 0.1, frame: 0.25, frameColor: ST, sill: false })); k.rectWall('brick', W, 5.8, o, BR); });
  // --- bordestrap ---
  for (let i = 0; i < 12; i++) k.box('stone', 0, 0, 0.4 + (11 - i) * 0.17 + 0.17, 15.5 + 0.0 * i, (i + 1) * FL / 12, 0.36 + 0, 0xb9b3a4, i % 3 === 0 ? 0.03 : 0);
  for (const s of [-1, 1]) { k.box('stone', s * 8.1, 0, 1.6, 0.8, FL + 0.1, 3.0, PL, 0.14); k.box('stone', s * 8.1, 0, 3.1, 1.0, FL - 0.4, 1.0, PL, 0.12); k.lathe('stone', s * 8.1, 3.1, [[0.3, FL - 0.35], [0.45, FL], [0.3, FL + 0.4], [0, FL + 0.5]], 8, ST); }
  // --- balkon ---
  k.box('stone', 0, 8.3, 0.75, 12.8, 0.35, 1.7, ST); k.box('stone', 0, 8.65, 1.5, 12.6, 1.05, 0.2, SD, 0); k.box('stone', 0, 9.65, 1.5, 12.8, 0.18, 0.36, ST, 0.13);
  for (const s of [-1, 1]) { k.box('stone', s * 6.25, 8.65, 0.8, 0.2, 1.05, 1.4, SD); k.box('stone', s * 6.25, 9.65, 0.8, 0.36, 0.18, 1.4, ST, 0.13); }
  for (let i = -1; i <= 2; i++) { const x = (i - 0.5) * bay; k.plate('stone', [[x - 0.3, 6.6], [x + 0.3, 6.6], [x + 0.35, 8.3], [x - 0.35, 8.3]], 0, 0.7, SD); k.box('stone', x, 7.5, 0.7, 0.62, 0.8, 0.9, ST); k.box('stone', x, 8.65, 1.5, 0.4, 1.1, 0.34, ST); k.lathe('stone', x, 1.5, [[0.12, 9.83], [0.27, 10.1], [0.12, 10.38], [0, 10.42]], 8, SD); }
  for (let i = 0; i < 24; i++) { const x = -5.9 + i * 0.513; k.box('stone', x, 8.85, 1.62, 0.3, 0.6, 0.06, ST); } // rankwerk
  // --- hoofdverdieping ---
  k.at(0, 8.3, 0, 0, () => { const o = [-2, -1, 0, 1, 2].map(i => i ? win(i * bay, 1.1, 2.1, 6.1, [3, 4], 0.75) : win(0, 4.0, 2.1, 3.2, [3, 2], 0.9)); o.push({ x: 0, y: 0.4, w: 1.3, h: 2.6, shape: 'round', fill: 'window-lit', bars: [2, 3], frame: 0.3, frameColor: ST, sill: false });
    facade(k, W, H - 8.3, o, [0.9, 2.5, 4.1, 5.7]); for (const q of o) if (q.w > 2) pediment(k, q.x, q.y + q.h + 0.2, 2.6, 0.5, true); });
  k.box('stone', 0, 8.1, 0.06, W, 0.3, 0.2, ST);
  for (const s of [-1, 1]) k.at(s * W / 2, 8.3, -D / 2, s * Math.PI / 2, () => facade(k, D, H - 8.3, [win(s * 6.0, 1.1, 2.1, 6.1, [3, 4], 0.7)], [0.9, 2.5, 4.1, 5.7]));
  k.at(0, 0, -D, Math.PI, () => k.rectWall('brick', W, H, [], BD)); // rug
  const plan = (g = 0): P2[] => rect(0, -D / 2, W + 2 * g, D + 2 * g);
  k.loft('stone', [{ y: H - 0.7, pts: plan(0.06) }, { y: H, pts: plan(0.06) }], SD); cornice(k, 'stone', plan, H, [[0.2, 0.15], [0.42, 0.2]], ST, 0.1);
  const Y = H + 0.35;
  for (let i = 0; i < 16; i++) k.box('metal', -9.75 + i * 1.3, H - 0.5, 0.08, 0.3, 0.3, 0.06, 0xb89a55);
  // balustrades links en rechts van de geveltop en opzij
  for (const s of [-1, 1]) { const ln = (ax: number, az: number, bx: number, bz: number) => { const L = Math.hypot(bx - ax, bz - az), m = Math.round(L / 0.5); for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; k.box('stone', ax + (bx - ax) * t, Y, az + (bz - az) * t, 0.18, 0.95, 0.18, ST); } k.box('stone', (ax + bx) / 2, Y + 0.95, (az + bz) / 2, Math.abs(bx - ax) + 0.28, 0.17, Math.abs(bz - az) + 0.28, ST, 0.12); };
    ln(s * 7.2, 0.2, s * 10.6, 0.2); ln(s * 10.7, 0.0, s * 10.7, -10); obelisk(k, s * 10.6, Y + 1.1, 0.2, 2.2, 0.5); obelisk(k, s * 10.7, Y + 1.1, -5, 1.9, 0.45); }
  // --- grote geveltop ---
  k.at(0, Y, 0.1, 0, () => {
    const w1 = 13.4, h1 = 4.6, w2 = 6.4, h2 = 3.4;
    facade(k, w1, h1, [win(0, 0.95, 2.4, 2.9, [3, 2], 1)], [0.6, 2.0, 3.4]); pediment(k, 0, 4.0, 3.2, 0.55);
    for (const x of [-6.45, -3.0, 3.0, 6.45]) k.box('stone', x, 0, 0.1, 0.5, h1, 0.35, SD);
    for (const s of [-1, 1]) { niche(k, s * 4.7, 0.9, 1.15, 2.4); scroll(k, s * w1 / 2, 0, 1.6, 3.4, s); obelisk(k, s * 8.0, 0, 0, 2.6, 0.55); obelisk(k, s * (w1 / 2 - 0.25), h1 + 0.4, 0, 2.3, 0.5); }
    k.box('stone', 0, h1, 0, w1 + 0.4, 0.4, 0.75, ST, 0.14);
    k.at(0, h1 + 0.4, 0, 0, () => { facade(k, w2, h2, [], []); // wapen van Stad en universiteit
      k.plate('stone', [[-2.2, 0.35], [2.2, 0.35], [2.5, 1.4], [1.5, 2.7], [0, 3.1], [-1.5, 2.7], [-2.5, 1.4]], 0, 0.14, SD); k.plate('metal', [[-0.6, 1.2], [0, 0.65], [0.6, 1.2], [0.6, 2.2], [-0.6, 2.2]], 0.14, 0.26, 0xd8b45a); for (const s of [-1, 1]) statue(k, s * 1.4, 0.6, 0.25, 1.7);
      for (const s of [-1, 1]) { k.box('stone', s * (w2 / 2 - 0.2), 0, 0.1, 0.42, h2, 0.32, SD); scroll(k, s * w2 / 2, 0, 2.6, 3.0, s); obelisk(k, s * (w2 / 2 - 0.2), h2 + 0.35, 0, 1.8, 0.42); }
      k.box('stone', 0, h2, 0, w2 + 0.4, 0.35, 0.7, ST, 0.13);
      k.at(0, h2 + 0.35, 0, 0, () => { k.box('stone', 0, 0, -0.15, 2.4, 2.9, 0.5, SD); niche(k, 0, 0.4, 1.1, 2.0); for (const s of [-1, 1]) scroll(k, s * 1.2, 0, 1.35, 2.4, s); k.at(0, 0, 0.05, 0, () => pediment(k, 0, 2.9, 2.9, 0.75, true)); statue(k, 0, 3.8, 0, 1.4); }); });
    // rug van de top
    k.quad('brick', [w1 / 2, 0, -0.6], [-w1 / 2, 0, -0.6], [-w1 / 2, h1, -0.6], [w1 / 2, h1, -0.6], BD); k.quad('brick', [w2 / 2, h1, -0.6], [-w2 / 2, h1, -0.6], [-w2 / 2, h1 + h2, -0.6], [w2 / 2, h1 + h2, -0.6], BD);
  });
  // --- daken: schilddak met daarvoor het dak van de geveltop ---
  k.hipRoof(0, Y, -D / 2 - 0.3, W - 1.2, D - 1.2, 10.2, 7, SLT, 0);
  const t = Y + 8.0, zf = -0.5, zb = -7.6; k.roofFace([[6.4, Y, zf], [6.4, Y, zb], [0, t, zb], [0, t, zf]], SLT); k.roofFace([[-6.4, Y, zb], [-6.4, Y, zf], [0, t, zf], [0, t, zb]], SLT);
  for (const s of [-1, 1]) k.lathe('plain', s * 3.5, -D / 2 - 0.3, [[0.25, Y + 10], [0.3, Y + 10.5], [0.08, Y + 10.9], [0.03, Y + 13]], 6, CD);
  // --- hoektorentjes met ui ---
  for (const s of [-1, 1]) { const x = s * 11.1, z = -4.4;
    k.lathe('stone', x, z, [[0.2, 12.2], [0.7, 13.1], [1.05, 14.2], [1.2, 14.3]], 12, SD); k.lathe('brick', x, z, [[1.1, 14.3], [1.1, 22.0]], 14, BR); for (const y of [16.8, 19.4, 21.6]) k.lathe('stone', x, z, [[1.1, y], [1.24, y + 0.06], [1.24, y + 0.3], [1.1, y + 0.36]], 14, ST);
    k.lathe('plain', x, z, [[1.45, 22.0], [1.35, 22.3], [0.6, 22.7], [0.7, 23.0], [1.2, 23.7], [1.15, 24.4], [0.6, 25.1], [0.2, 25.7], [0.1, 27.2], [0.22, 27.4], [0.03, 27.7], [0.03, 29.6]], 12, CU); k.lathe('snow', x, z, [[1.17, 24.3], [0.72, 25.05], [0.25, 25.6]], 10); }
}

function tower(k: Kit) {
  const oc = (r: number) => (g = 0) => ngon(8, r + g);
  k.at(-31.0, 0, -19.6, 0, () => {
    k.lathe('stone', 0, 0, [[4.25, 0], [4.25, 1.8], [4.1, 2.0]], 24, PL); k.lathe('brick', 0, 0, [[4.0, 1.9], [4.0, 27.7]], 28, BR);
    for (const y of [7.7, 15, 21, 27.2]) k.lathe('stone', 0, 0, [[4.0, y], [4.2, y + 0.1], [4.2, y + 0.4], [4.0, y + 0.55]], 28, ST);
    for (let i = 0; i < 8; i++) k.at(0, 0, 0, i * Math.PI / 4, () => { const y = 4 + (i * 2.6) % 17; k.box('stone', 0, y, 3.95, 1.0, 1.9, 0.3, ST, 0.06); k.quad(i % 3 ? 'window-lit' : 'glass', [-0.33, y + 0.25, 4.12], [0.33, y + 0.25, 4.12], [0.33, y + 1.65, 4.12], [-0.33, y + 1.65, 4.12]); });
    // achtkant
    sides(k, oc(3.95)(), 27.7, len => { facade(k, len, 6.8, [win(0, 2.4, 1.5, 2.3, [2, 2], 0.6)], [1.0, 5.6]); pediment(k, 0, 4.95, 2.1, 0.45); k.box('stone', len / 2, 0, 0, 0.4, 6.8, 0.3, SD); });
    let y = cornice(k, 'stone', oc(3.95), 34.2, [[0.25, 0.3], [0.65, 0.3], [1.15, 0.3]], SD, 0.1);
    balustrade(k, 'plain', oc(4.9)(), y, 1.15, 0x76808a, 0.45, false); for (const p of oc(4.9)()) pinnacle(k, 'plain', p[0], y + 1.1, p[1], 0.26, 2.1, 0x76808a);
    // leien klokkenstoel met wijzerplaten
    sides(k, oc(3.6)(), y, (len, i) => { k.quad('roof', [-len / 2, 0, 0], [len / 2, 0, 0], [len / 2 * 0.93, 5.0, -0.25], [-len / 2 * 0.93, 5.0, -0.25], 0x4a5464); k.box('plain', len / 2, 0, -0.05, 0.3, 5.0, 0.25, WD);
      if (i % 2 === 0) { k.box('plain', 0, 1.0, 0.0, 2.5, 2.7, 0.3, WD); k.at(0, 0, 0.12, 0, () => clock(k, 0, 2.35, 1.12, 0xe2b84c, 0xffd76a, 0x243a78)); k.at(0, 3.75, 0, 0, () => k.plate('plain', [[-1.4, 0], [1.4, 0], [0, 0.75]], -0.2, 0.25, WD)); }
      else { const ring = (r: number): P2[] => Array.from({ length: 12 }, (_, j) => [Math.cos(j / 6 * Math.PI) * r, 2.5 + Math.sin(j / 6 * Math.PI) * r * 1.2]); k.plate('plain', ring(0.6), -0.1, 0.1, WIN); k.at(0, 0, 0.11, 0, () => k.face('window-lit', ring(0.36))); } });
    y += 5.0; // ca. 38
    const oct = (m: [number, number][], c = CU, snow = true) => { k.loft('plain', m.map(([r, h]) => ({ y: y + h, pts: oc(r)() })), c, true); if (snow) for (let i = 1; i + 1 < m.length; i++) if (m[i + 1][0] < m[i][0] - 0.25 && m[i + 1][1] - m[i][1] < 1.2) k.loft('snow', [{ y: y + m[i][1] + 0.05, pts: oc(m[i][0] - 0.03)() }, { y: y + m[i + 1][1] + 0.1, pts: oc(m[i + 1][0] + 0.02)() }]); };
    oct([[3.7, 0], [3.95, 0.35], [3.9, 1.0], [3.5, 1.65], [2.85, 2.0], [2.7, 2.6]]); y += 2.6; oct([[2.75, 0], [3.0, 0.4], [2.85, 1.0], [2.2, 1.5], [1.85, 1.9], [1.8, 2.4]]); y += 2.4; // 43
    for (let i = 0; i < 4; i++) k.at(0, 0, 0, i * Math.PI / 2, () => { k.box('plain', 0, y - 4.0, 3.25, 0.75, 1.2, 0.9, WIN); k.loft('plain', [{ y: y - 2.8, pts: rect(0, 3.25, 1.0, 1.1) }, { y: y - 1.9, pts: rect(0, 3.2, 0.06, 0.2) }], CD); });
    for (const p of oc(1.6)()) k.loft('plain', [{ y, pts: ngon(4, 0.2, ...p) }, { y: y + 3.0, pts: ngon(4, 0.2, ...p) }], CD);
    balustrade(k, 'plain', oc(1.6)(), y, 0.8, CD, 0.4, false, false); k.lathe('metal', 0, 0, [[0.62, y + 1.1], [0.5, y + 1.4], [0.35, y + 2.0], [0, y + 2.2]], 10, 0x8d7440);
    y += 3.0; oct([[1.6, 0], [2.15, 0.2], [2.15, 0.5], [1.5, 0.7], [1.55, 1.0], [2.1, 1.7], [2.0, 2.4], [1.3, 3.0], [0.75, 3.4], [0.6, 4.2]]); y += 4.2;
    oct([[0.62, 0], [1.0, 0.45], [1.05, 0.9], [0.7, 1.4], [0.25, 1.8]]); y += 1.8; // ca. 53
    k.lathe('plain', 0, 0, [[0.22, y - 0.1], [0.12, y + 2.5], [0.3, y + 2.7], [0.1, y + 2.95], [0.06, y + 5], [0.04, 60.6]], 6, WD);
    k.plate('metal', [[0.05, 59.2], [1.5, 59.35], [1.5, 60.0], [0.05, 60.15]], -0.03, 0.03, GOLD, [], true); tube(k, 'metal', [[0, 59.6, 0], [-1.0, 59.6, 0]], 0.05, GOLD); k.lathe('metal', 0, 0, [[0, 60.5], [0.14, 60.7], [0, 60.95]], 6, GOLD);
  });
}

/** Eenvoudig achterblok met vlak of licht hellend besneeuwd dak. skip: zijden 0 zuid 1 oost 2 noord 3 west zonder vensters. */
function block(k: Kit, x0: number, x1: number, z0: number, z1: number, h: number, floors: number, skip: number[] = [], pitch = 4.2) {
  const pl = rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z0 - z1);
  sides(k, pl, 0, (len, i) => { const o: Opening[] = []; if (!skip.includes(i)) { const n = Math.floor((len - 1) / pitch), fh = (h - 1.2) / floors; for (let a = 0; a < n; a++) for (let f = 0; f < floors; f++) o.push({ x: (a - (n - 1) / 2) * (len / n), y: 1.3 + f * fh, w: 1.7, h: Math.min(2.6, fh * 0.62), depth: 0.18, fill: lit(0.35), bars: [2, 2], barColor: WIN, sill: false }); }
    k.rectWall('brick', len, h, o, BD); k.box('stone', 0, h - 0.05, 0.05, len + 0.2, 0.4, 0.35, ST); });
  k.snowBox((x0 + x1) / 2, h + 0.1, (z0 + z1) / 2, x1 - x0 - 0.3, 0.35, z0 - z1 - 0.3); k.cap('snow', pl, h + 0.12);
}

/** Plint onder het bordespeil: het maaiveld loopt naar achteren 2,5 m af. */
function footing(k: Kit) {
  for (const [x0, x1, z0, z1] of [[-37, 37, -1.4, -16], [-28.4, 27.9, -16, -30], [-28.4, -6.3, -30, -34], [-25.9, -8, -34, -89.1], [-33.5, -26, -84, -91.2], [-8, 38.9, -82.1, -88.4]])
    k.loft('stone', [{ y: -2.9, pts: rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z0 - z1) }, { y: 0.02, pts: rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z0 - z1) }], PL);
}
export function buildAcademiegebouw(quality: 'low' | 'high') {
  const k = new Kit(quality);
  footing(k); centre(k); wing(k, 10.6, 27.05); wing(k, -27.05, -10.6);
  sideRisalit(k, 31.95, -1.85, 14.8); sideRisalit(k, -32.0, -1.9, 14.2);
  tower(k);
  block(k, -6.2, 13.2, -16.2, -30, 17, 3, [0]); block(k, 13.2, 23, -16.2, -29.5, 13.3, 3, [0, 3]); block(k, 23, 28, -16.2, -20.6, 13.3, 3, [0, 3]);
  block(k, -28.5, -12.5, -16, -34, 13.3, 3, [0]); block(k, -12.5, -6.2, -16.2, -33, 7, 2, [0, 1, 3]);
  block(k, -26, -7.9, -34, -89.2, 16.9, 4, [0]); block(k, -33.6, -26, -84, -91.3, 5, 1, [1]); block(k, -7.9, 39, -82, -88.5, 3, 1, [3]);
  block(k, -3, 12, -30, -31, 5, 1, [0, 1, 3]);
  return k.finish('academiegebouw');
}
// Lopen: de bordestrap op en de loggia in. De plattegrond is die van het pand (BAG), zonder de open loggia.
const AT: [number, number, number] = [44.5, 7.1, -243.4], TURN = 0.448, FLOOR = 2.1;
const spot = (x: number, z: number): [number, number] => [AT[0] + x * Math.cos(TURN) + z * Math.sin(TURN), AT[2] - x * Math.sin(TURN) + z * Math.cos(TURN)];
const box = (x0: number, z0: number, x1: number, z1: number) => [spot(x0, z0), spot(x1, z0), spot(x1, z1), spot(x0, z1)];
const solid = (outer: [number, number][], y0: number, y1: number) => ({ outer, y0: AT[1] + y0, y1: AT[1] + y1 });
const OUTLINE: [number, number][] = [[-8.4, -92.1], [-8.6, -89.1], [-14.1, -89.2], [-14, -89.4], [-16.8, -89.5], [-16.8, -89.3], [-23.4, -89.5], [-23.3, -91.1], [-33.4, -91.4], [-33.9, -84.3], [-33.2, -84.2], [-33.2, -83.8], [-24.7, -83.5], [-26, -39.6], [-27.6, -41.1], [-32.1, -36.4], [-28.6, -33], [-28.5, -22.3], [-29.5, -23.3], [-33.2, -23.1], [-35.5, -20.1], [-35.3, -17.3], [-34.1, -16.1], [-36.9, -16.1], [-36.9, -1.9], [-34.3, -1.9], [-34.3, -0.7], [-33.3, 0.4], [-30.9, 0.4], [-29.8, -0.8], [-29.8, -1.9], [-27.2, -1.9], [-27.2, -4.2], [-10.6, -4.2], [10.6, -4.2], [27, -4.1], [27, -1.8], [29.6, -1.8], [29.6, -0.7], [30.8, 0.4], [33.1, 0.4], [34.3, -0.7], [34.3, -1.8], [36.9, -1.8], [36.9, -16.6], [28, -16.7], [28, -20.6], [23.1, -20.5], [23, -29.5], [13.3, -29.5], [13.3, -30.8], [2.3, -30.7], [2.3, -33.2], [-9.1, -33.1], [-7.7, -83.8], [34.8, -79.6], [35, -82], [38, -81.7], [38, -82], [39.6, -82], [39.7, -87.9], [-3.6, -91.7], [-6.7, -92.1]];
const colliders = [
  solid(OUTLINE.map(([x, z]) => spot(x, z)), -3, 17),
  solid(box(-10.6, -4.3, 10.6, 0.3), -3, FLOOR - 0.45), // onder de loggia
  ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => solid(box(i * 4.05 - 0.6, -0.3, i * 4.05 + 0.6, 0.45), FLOOR - 0.45, 8)), // pijlers
  ...[-8.1, 8.1].map((x) => solid(box(x - 0.4, 0.1, x + 0.4, 3.1), -3, FLOOR + 0.6)), // de wangen van de trap
];
const walkable = [
  { outer: box(-10.7, -4.3, 10.7, 0.42), y: AT[1] + FLOOR },
  ...Array.from({ length: 12 }, (_, i) => ({ outer: box(-7.75, 0.38 + (11 - i) * 0.17, 7.75, 0.6 + (11 - i) * 0.17), y: AT[1] + ((i + 1) * FLOOR) / 12 })),
];
export const academiegebouw: Landmark = {
  id: 'academiegebouw', name: 'Academiegebouw', replaces: ['0014100010960215'], position: AT, rotationY: TURN, colliders, walkable,
  level: { outer: box(-15, -6, 15, 6), y: AT[1] },
  build: ({ quality }) => buildAcademiegebouw(quality),
};
