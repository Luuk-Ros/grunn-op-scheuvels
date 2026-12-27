// Korenbeurs (1865). Voorgevel (oost, +x) aan de Vismarkt; hal met lichtbeuk en halfronde westkant.
// Maten uit BAG-omtrek en AHN: voorhuis 13 m, lage beuk 6-7 m, lichtbeuk tot 12 m, nok 14,3 m.
import { Kit, rect, type Opening, type P2, type P3 } from './kit';
import { cornice, sides, tube } from './parts';
import type { Landmark } from './types';

const BR = 0x9c6551, WH = 0xe9e5d8, PI = 0xb0a58f, BASE = 0x77736b, ZN = 0x55605b, IR = 0xe4d7a6, RF = 0x6b737a, FR = 0xeeece4;

function seg(k: Kit, p: P2, q: P2, y: number, fn: (len: number) => void) {
  const dx = q[0] - p[0], dz = q[1] - p[1];
  k.at((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), () => fn(Math.hypot(dx, dz)));
}
/** Zinken beeld, voorkant naar +z. arm: attribuut in de rechterhand. */
function statue(k: Kit, x: number, y: number, z: number, h: number, kind: 'mercurius' | 'ceres' | 'neptunus') {
  k.at(x, y, z, 0, () => {
    const m = 'plain' as const;
    if (kind === 'ceres') k.lathe(m, 0, 0, [[0.3, 0], [0.24, 0.5], [0.17, 1.02], [0.21, 1.3], [0.17, 1.46], [0.06, 1.55]], 8, ZN);
    else { tube(k, m, [[-0.1, 0, 0.05], [-0.11, 0.5, 0.08], [-0.08, 0.95, 0]], 0.075, ZN); tube(k, m, [[0.17, 0, -0.08], [0.12, 0.5, 0], [0.08, 0.95, 0]], 0.075, ZN);
      k.lathe(m, 0, 0, [[0.12, 0.86], [0.18, 0.96], [0.14, 1.12], [0.21, 1.36], [0.16, 1.48], [0.06, 1.54]], 8, ZN); }
    k.lathe(m, 0, 0.02, [[0.05, 1.5], [0.1, 1.6], [0.115, 1.7], [0.08, 1.8], [0, 1.83]], 8, ZN);
    tube(k, m, [[-0.19, 1.42, 0], [-0.32, 1.15, 0.05], [-0.3, 0.92, 0.2]], 0.05, ZN);
    if (kind === 'mercurius') { tube(k, m, [[0.19, 1.42, 0], [0.36, 1.2, 0], [0.3, 1.0, 0.12]], 0.05, ZN);
      k.lathe(m, 0, 0.02, [[0.19, 1.72], [0.1, 1.78], [0, 1.86]], 8, ZN); for (const s of [-1, 1]) k.box(m, s * 0.15, 1.78, 0, 0.12, 0.12, 0.03, ZN);
      tube(k, m, [[-0.3, 0.45, 0.2], [-0.3, 1.25, 0.2]], 0.02, ZN); k.box(m, -0.3, 1.15, 0.2, 0.24, 0.1, 0.03, ZN); k.box(m, 0.05, 0, -0.16, 0.34, 0.5, 0.2, ZN); }
    else if (kind === 'neptunus') { tube(k, m, [[0.19, 1.42, 0], [0.42, 1.35, 0.08], [0.45, 1.6, 0.12]], 0.05, ZN); tube(k, m, [[0.45, 0, 0.12], [0.45, 2.0, 0.12]], 0.022, ZN);
      k.box(m, 0.45, 1.98, 0.12, 0.3, 0.04, 0.04, ZN); for (const s of [-1, 0, 1]) k.box(m, 0.45 + s * 0.13, 2, 0.12, 0.03, 0.22, 0.03, ZN); k.lathe(m, 0, 0.1, [[0.02, 1.38], [0.09, 1.52], [0.1, 1.62]], 6, ZN); }
    else { tube(k, m, [[0.19, 1.42, 0], [0.34, 1.2, 0.1], [0.24, 1.1, 0.24]], 0.05, ZN); k.lathe(m, 0.24, 0.24, [[0.03, 1.0], [0.12, 1.3], [0.16, 1.5], [0, 1.55]], 6, ZN); }
    k.snowBox(0, 1.8, 0, 0.22, 0.05, 0.22); k.snowBox(0, 1.46, 0, 0.44, 0.05, 0.2);
  }, h / 1.86);
}
const GL: Record<string, P2[][]> = { // eenvoudige letters op een raster van 1 x 1
  D: [[[0, 0], [0, 1], [.5, 1], [.8, .75], [.8, .25], [.5, 0], [0, 0]]], E: [[[.7, 0], [0, 0], [0, 1], [.7, 1]], [[0, .52], [.55, .52]]], K: [[[0, 0], [0, 1]], [[.7, 1], [0, .45]], [[.25, .62], [.75, 0]]],
  O: [[[.25, 0], [0, .3], [0, .7], [.25, 1], [.6, 1], [.85, .7], [.85, .3], [.6, 0], [.25, 0]]], R: [[[0, 0], [0, 1], [.5, 1], [.7, .85], [.7, .65], [.5, .5], [0, .5]], [[.4, .5], [.75, 0]]],
  N: [[[0, 0], [0, 1], [.75, 0], [.75, 1]]], B: [[[0, 0], [0, 1], [.5, 1], [.68, .85], [.68, .65], [.5, .53], [0, .53]], [[.5, .53], [.75, .38], [.75, .15], [.55, 0], [0, 0]]],
  U: [[[0, 1], [0, .25], [.2, 0], [.55, 0], [.75, .25], [.75, 1]]], S: [[[.7, .85], [.5, 1], [.2, 1], [0, .8], [.1, .6], [.6, .42], [.7, .2], [.5, 0], [.2, 0], [0, .15]]],
};
function lettering(k: Kit, text: string, y: number, h: number, z: number, color: number) {
  const adv = 1.12 * h; let x = -text.length * adv / 2; const t = h * 0.075;
  for (const c of text) { for (const line of GL[c] ?? []) for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * t, ny = dx / l * t, ex = dx / l * t * .8, ey = dy / l * t * .8;
    const P = (p: P2, s: number, e: number): P3 => [x + p[0] * h + nx * s + ex * e, y + p[1] * h + ny * s + ey * e, z]; k.quad('plain', P(a, -1, -1), P(b, -1, 1), P(b, 1, 1), P(a, 1, -1), color); } x += adv; }
}
/** Gecanneleerd-ogende zuil of pilaster met korinthisch kapiteel. */
function capital(k: Kit, x: number, y: number, z: number, w: number) {
  k.loft('stone', [{ y, pts: rect(x, z, w * 0.92, w * 0.92) }, { y: y + 0.25, pts: rect(x, z, w * 1.12, w * 1.12) }, { y: y + 0.3, pts: rect(x, z, w * 0.98, w * 0.98) }, { y: y + 0.65, pts: rect(x, z, w * 1.32, w * 1.32) }], PI);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('stone', x + sx * w * 0.58, y + 0.5, z + sz * w * 0.58, 0.2, 0.3, 0.2, PI);
  k.box('stone', x, y + 0.8, z, w * 1.36, 0.14, w * 1.36, PI);
}

export function buildKorenbeurs(quality: 'low' | 'high') {
  const k = new Kit(quality), H = 10.3, F = 0.75; // onderkant hoofdgestel, vloerhoogte
  const win = (x: number, y: number, w: number, h: number, lit: boolean, bars: [number, number] = [2, 3]): Opening => ({ x, y, w, h, depth: 0.3, fill: lit ? 'window-lit' : 'glass', bars, barColor: FR, barW: 0.09, frame: 0.05, frameMat: 'plain', frameColor: 0xcfc7b4, sill: true });

  // ---- voorhuis: x 17.7..30.4, z -12.5..12.5 ----
  const X0 = 17.7, X1 = 30.2, W = 12.4, P = 5.2;
  seg(k, [X1, W], [X1, P], 0, len => k.rectWall('brick', len, H, [-1, 1].flatMap(s => [win(s * 1.7 - 0.25, 1.6, 1.6, 3.4, s > 0), win(s * 1.7 - 0.25, 6.7, 1.6, 2.6, s < 0)]), BR));
  seg(k, [X1, -P], [X1, -W], 0, len => k.rectWall('brick', len, H, [-1, 1].flatMap(s => [win(s * 1.7 + 0.25, 1.6, 1.6, 3.4, s < 0), win(s * 1.7 + 0.25, 6.7, 1.6, 2.6, s > 0)]), BR));
  for (const [a, b, s] of [[[X0, W], [X1, W], 1], [[X1, -W], [X0, -W], -1]] as [P2, P2, number][]) seg(k, a, b, 0, len => {
    k.rectWall('brick', len, H, [-1, 0, 1].flatMap(i => [win(i * 3.4, 1.6, 1.3, 3.4, i === 0), win(i * 3.4, 6.7, 1.3, 2.6, i === s)]), BR); });
  seg(k, [X0, -W], [X0, W], 0, len => k.rectWall('brick', len, H, [], BR));
  // plint en hoekpilasters
  sides(k, rect((X0 + X1) / 2, 0, X1 - X0, 2 * W), 0, (len, f) => { if (f === 1) for (const s of [-1, 1]) k.box('stone', s * (W + P) / 2, -0.8, 0.05, W - P, 1.7, 0.25, BASE, 0.05); else k.box('stone', 0, -0.8, 0.05, len, 1.7, 0.25, BASE, 0.05); });
  const pil = (x: number, z: number, w: number) => { k.box('stone', x, 0.3, z, w * 1.18, 0.7, w * 1.18, PI); k.box('stone', x, 1.0, z, w, H - 1.9, w, PI); capital(k, x, H - 0.94, z, w); };
  for (const s of [-1, 1]) { pil(X1 - 0.3, s * (W - 0.35), 1.05); pil(X0 + 0.45, s * (W - 0.35), 1.0); pil(X1 - 0.15, s * (P - 0.1), 1.1); }
  for (const z of [-1.75, 1.75]) { // vrijstaande zuilen
    k.box('stone', X1 - 0.15, F - 0.05, z, 1.35, 0.35, 1.35, PI);
    k.lathe('stone', X1 - 0.15, z, [[0.66, 1.05], [0.66, 1.25], [0.54, 1.4], [0.54, 4.2], [0.46, H - 0.94]], 18, PI); capital(k, X1 - 0.15, H - 0.94, z, 0.95); }
  // portiek: vloer, trap, achterwand met deur, deuren en beelden
  k.box('stone', X1 - 1.6, -0.8, 0, 4.4, F + 0.8, 2 * P, BASE); for (let i = 0; i < 4; i++) k.box('stone', X1 + 0.7 + (3 - i) * 0.34, -0.6, 0, 0.36, 0.6 + (i + 1) * F / 5, 8.6, 0x8b867c, 0.03);
  const XB = X1 - 3.4;
  seg(k, [XB, P], [XB, -P], F, len => { k.rectWall('brick', len, H - F, [
      { x: 0, y: 0, w: 2.2, h: 4.6, depth: 0.5, fill: 'window-lit', bars: [2, 3], barColor: 0x4a3a2c, barW: 0.14, frame: 0.42, frameMat: 'plain', frameColor: WH, sill: false },
      ...[-1, 1].flatMap(s => [win(s * 3.45, 5.95, 1.5, 2.6, s > 0), { x: s * 3.45, y: 0, w: 1.4, h: 3.0, depth: 0.3, fill: 'door' as const, fillColor: 0x2d4a3c, frame: 0.22, frameMat: 'plain' as const, frameColor: WH }])], 0x84503f);
    k.box('plain', 0, 5.0, 0.3, 3.8, 0.35, 0.7, WH, 0.05); });
  for (const s of [-1, 1]) { seg(k, s > 0 ? [X1 - 0.6, P] : [XB, -P], s > 0 ? [XB, P] : [X1 - 0.6, -P], F, len => k.rectWall('brick', len, H - F, [], 0x84503f));
    k.box('stone', XB + 1.0, F, s * 1.75, 1.0, 1.0, 1.0, PI); }
  k.at(XB + 1.0, F + 1.0, 0, Math.PI / 2, () => { statue(k, -1.75, 0, 0, 2.3, 'ceres'); statue(k, 1.75, 0, 0, 2.3, 'neptunus'); });
  k.quad('plain', [XB, H, -P], [X1, H, -P], [X1, H, P], [XB, H, P], 0xd8d2c2);

  // hoofdgestel met tandlijst
  const plan = (g: number) => rect((X0 + X1) / 2, 0, X1 - X0 + 0.35 + 2 * g, 2 * W + 0.4 + 2 * g);
  const top = cornice(k, 'plain', plan, H, [[0, 0.6], [0.06, 0.95], [0.18, 0.18]], WH, 0);
  sides(k, plan(0.2), top, len => { const n = Math.round(len / 0.42); for (let i = 0; i < n; i++) k.box('plain', (i + 0.5 - n / 2) * len / n, 0, 0, 0.2, 0.24, 0.42, WH); });
  const ct = cornice(k, 'plain', plan, top + 0.24, [[0.62, 0.2], [0.82, 0.24]], WH, 0.14);
  seg(k, [X1, P], [X1, -P], 0, () => { lettering(k, 'DE KORENBEURS', H + 0.72, 0.56, 0.42, 0x3b3a36); });
  // fronton
  seg(k, [X1 + 1.0, P], [X1 + 1.0, -P], ct, () => { const w = P + 1.2, h = 2.35;
    k.plate('plain', [[-w, 0], [w, 0], [0, h]], -3.6, -0.45, WH);
    for (const s of [-1, 1]) { const l = Math.hypot(w, h), a: P2 = [s * (w + 0.25), 0], b: P2 = [0, h + 0.1], nx = s * h / l * 0.38, ny = w / l * 0.38;
      const q: P2[] = [a, b, [b[0], b[1] + 0.42], [a[0] + nx, a[1] + ny]]; k.plate('plain', q, -3.6, 0.05, WH);
      const up = (p: P2, d: number, z: number): P3 => [p[0], p[1] + d, z]; const c = q[3], d = q[2];
      const S: P3[] = s > 0 ? [up(c, 0.16, 0.05), up(c, 0.16, -3.6), up(d, 0.16, -3.6), up(d, 0.16, 0.05)] : [up(d, 0.16, 0.05), up(d, 0.16, -3.6), up(c, 0.16, -3.6), up(c, 0.16, 0.05)];
      k.quad('snow', S[0], S[1], S[2], S[3]);
      k.quad('snow', ...(s > 0 ? [up(d, 0, 0.07), up(c, 0, 0.07), up(c, 0.16, 0.05), up(d, 0.16, 0.05)] : [up(c, 0, 0.07), up(d, 0, 0.07), up(d, 0.16, 0.05), up(c, 0.16, 0.05)]) as [P3, P3, P3, P3]);
      for (let i = 1; i < 12; i++) { const t = i / 12.5; k.box('plain', a[0] * (1 - t), b[1] * t - 0.24, -0.3, 0.2, 0.22, 0.4, WH); } }
    const c = (r: number): P2[] => Array.from({ length: 20 }, (_, i) => [Math.cos(i / 10 * Math.PI) * r, 0.95 + Math.sin(i / 10 * Math.PI) * r]);
    k.plate('plain', c(0.62), -0.45, -0.36, 0xc9c6bb); k.plate('plain', c(0.52), -0.36, -0.32, 0x9db0b8); k.box('plain', 0, 0.95, -0.3, 0.05, 0.42, 0.04, 0x26282b); k.box('plain', 0.14, 0.93, -0.3, 0.3, 0.05, 0.04, 0x26282b);
    k.box('stone', 0, h + 0.4, -0.9, 1.0, 0.55, 1.0, PI, 0.06); statue(k, 0, h + 0.95, -0.9, 2.9, 'mercurius'); });
  // flauw schilddak, schoorstenen en glazen opbouw
  k.hipRoof((X0 + X1) / 2, ct - 0.05, 0, X1 - X0 + 0.6, 2 * W + 0.6, 1.5, 0.6, RF, 0.2, 0.18);
  for (const s of [-1, 1]) { k.box('brick', 25, ct, s * 6.2, 1.5, 2.4, 1.2, BR); k.box('stone', 25, ct + 2.4, s * 6.2, 1.8, 0.22, 1.5, PI, 0.12); }

  // ---- hal ----
  const arc = (cx: number, r: number, n = 14): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 - i / n * Math.PI; return [cx + Math.cos(a) * r, Math.sin(a) * r] as P2; }); // noord -> west -> zuid
  const R = 11.3, CX = -19.6, low: P2[] = [[X0, -R], ...arc(CX, R), [X0, R]];
  low.slice(0, -1).forEach((p, i) => { const q = low[i + 1];
    seg(k, p, q, 0, len => { const long = len > 10, xs = long ? [-15.5, -9.3, -3.1, 3.1, 9.3, 15.5] : i % 3 === 2 ? [0] : [];
      k.rectWall('brick', len, 5.6, xs.map((x, j) => win(x, 1.4, 1.35, 3.2, (i + j) % 2 === 0 || !long, [2, 4])), BR);
      k.box('stone', 0, -0.8, 0.03, len + 0.06, 1.3, 0.2, 0xa9a08c, 0.04); k.box('plain', 0, 5.35, 0.08, len + 0.12, 0.4, 0.4, WH); k.box('plain', 0, 5.75, 0.15, len + 0.2, 0.22, 0.62, WH, 0.1); }); });
  const r2 = 5.85, cx2 = -18.7, high: P2[] = [[X0, -r2], ...arc(cx2, r2), [X0, r2]];
  high.slice(0, -1).forEach((p, i) => { const q = high[i + 1], a = low[i], b = low[i + 1];
    k.roofFace([[a[0], 5.95, a[1]], [b[0], 5.95, b[1]], [q[0], 7.1, q[1]], [p[0], 7.1, p[1]]], RF, 0.14, 0.12);
    // lichtbeuk: ijzeren stijlen met glas en boogjes
    seg(k, p, q, 7.0, len => { const n = len > 10 ? 18 : 1, u = len / n;
      const os: Opening[] = Array.from({ length: n }, (_, j) => ({ x: (j + 0.5 - n / 2) * u, y: 0.45, w: u - 0.3, h: 4.0, shape: n > 1 ? 'round' : 'segment', depth: 0.12, fill: 'window-lit', bars: [2, 4], barColor: 0x8a8569, barW: 0.05, sill: false }) as Opening);
      k.rectWall('plain', len, 4.9, os, IR); if (k.quality === 'high') for (let j = 0; j <= n; j++) k.lathe('plain', (j - n / 2) * u, 0.08, [[0.11, 0.2], [0.08, 3.4], [0.16, 3.7]], 5, IR);
      k.box('plain', 0, 4.8, 0.15, len + 0.15, 0.3, 0.55, WH, 0.08); }); });
  const y0 = 12.1, y1 = 14.3, m: P3 = [cx2, y1, 0];
  const ov = (p: P2): P3 => p[0] === X0 ? [X0 + 0.2, y0, p[1] * 1.05] : [cx2 + (p[0] - cx2) * 1.05, y0, p[1] * 1.05];
  high.slice(0, -1).forEach((p, i) => { const q = high[i + 1]; if (p[0] === X0) k.roofFace([ov(p), ov(q), m, [X0, y1, 0]], RF); else if (q[0] === X0) k.roofFace([ov(p), ov(q), [X0, y1, 0], m], RF); else k.roofFace([ov(p), ov(q), m], RF, 0.14, 0.12); });
  for (const x of [cx2, 3.5]) k.lathe('plain', x, 0, [[0.75, y1 - 0.3], [0.75, y1 + 1.4], [1.05, y1 + 1.5], [0.95, y1 + 1.75], [0, y1 + 1.95]], 10, 0x7c8078);
  k.box('glass', 20.6, ct + 0.8, 0.3, 6, 2.0, 4.6); for (let i = 0; i <= 6; i++) k.box('plain', 17.6 + i, ct + 0.8, 0.3, 0.08, 2.05, 4.7, 0xc9ced0); k.snowBox(20.6, ct + 2.85, 0.3, 6.1, 0.14, 4.7);
  return k.finish('korenbeurs');
}
// Lopen: de treden op en het portiek in. De plattegrond is die van het pand (BAG), met het portiek eruit.
const AT: [number, number, number] = [64.68, 4.3, 36.03], TURN = 0.4433;
const spot = (x: number, z: number): [number, number] => [AT[0] + x * Math.cos(TURN) + z * Math.sin(TURN), AT[2] - x * Math.sin(TURN) + z * Math.cos(TURN)];
const box = (x0: number, z0: number, x1: number, z1: number) => [spot(x0, z0), spot(x1, z0), spot(x1, z1), spot(x0, z1)];
const solid = (outer: [number, number][]) => ({ outer, y0: AT[1] - 1.5, y1: AT[1] + 11 });
const OUTLINE: [number, number][] = [[30.6, 12.6], [30.5, 11.2], [30.3, 11.2], [30.3, 5.2], [26.8, 5.2], [26.8, -5.2], [30.3, -5.2], [30.3, -11.1], [30.5, -11.1], [30.5, -12.5], [29.2, -12.5], [29.2, -12.2], [19, -12.3], [19.1, -12.5], [17.7, -12.5], [17.7, -11.4], [-20.1, -11.5], [-20.1, -11], [-21.2, -10.9], [-22.6, -10.6], [-23.9, -10.2], [-25.3, -9.5], [-26.6, -8.6], [-28.2, -7], [-28.9, -6.1], [-29.5, -5.1], [-30, -4.1], [-30.3, -3.1], [-30.7, -0.9], [-30.7, 0.8], [-30.4, 2.5], [-30, 3.8], [-29.5, 5], [-28.8, 6.2], [-28, 7.2], [-27, 8.2], [-25.8, 9], [-24.6, 9.7], [-23.3, 10.3], [-22.1, 10.6], [-20.1, 10.9], [-20.1, 11.3], [17.6, 11.4], [17.7, 12.5], [19, 12.6], [19, 12.3], [29.2, 12.3], [29.2, 12.6]];
const colliders = [
  solid(OUTLINE.map(([x, z]) => spot(x, z))),
  ...[-1.75, 1.75].flatMap((z) => [solid(box(29.45, z - 0.6, 30.65, z + 0.6)), solid(box(27.3, z - 0.5, 28.3, z + 0.5))]), // zuilen en beelden
  ...[-5.1, 5.1].map((z) => solid(box(29.5, z - 0.55, 30.65, z + 0.55))),
];
const walkable = [{ outer: box(26.7, -5.2, 30.9, 5.2), y: AT[1] + 0.75 }];
export const korenbeurs: Landmark = {
  id: 'korenbeurs', name: 'Korenbeurs', replaces: ['0014100010923298'], position: AT, rotationY: TURN, colliders, walkable,
  build: ({ quality }) => buildKorenbeurs(quality),
};
