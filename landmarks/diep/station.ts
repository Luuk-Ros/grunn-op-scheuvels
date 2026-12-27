// Hoofdstation Groningen (I. Gosschalk, 1896), split in three landmarks, plus the horse on the square.
// Model frame: +z is the front (north), x = 0 the middle of the hall, z = 0 the platform wall, y = 0 at 2.7 m NAP.
import * as THREE from 'three';
import { PEERD_AT, PEERD_COLLIDERS, buildPeerd } from './station-peerd';
import { C, Station, UV, type Op } from './station-parts';
import type { P2, P3 } from './kit';
import type { Landmark } from './types';

const GROUND = 2.7;
const ORIGIN: P2 = [124.27, 687.75], DIR: P2 = [0.99749, -0.07086]; // along the platform wall, eastwards
const ROT = Math.atan2(DIR[1], -DIR[0]);
/** Model x, z to local world. */
const world = (x: number, z: number): P2 => [ORIGIN[0] - DIR[0] * x + DIR[1] * z, ORIGIN[1] - DIR[1] * x - DIR[0] * z];

const WING = { x0: 16.9, bay: 4.68, n: 5, front: 17.6, back: 12.1, top: 9.3 };
const HALL = { w: 10.85, front: 20.6, eave: 15.8 };

function hall(): THREE.Group {
  const k = new Station(21), { w: W, front: F, eave: E } = HALL;
  const door = (x: number, w = 1.9): Op => ({ x: x - w / 2, y: 0.03, w, h: 3.9, arch: 0.6, fill: 'lit', cols: 2, rows: 3, sill: null, frame: C.wood });
  const tall = (x: number): Op => ({ x: x - 1.05, y: 9, w: 2.1, h: 4, arch: 0.35, fill: 'lit', cols: 3, rows: 3 });
  // Front: base storey under the canopy, then the banded upper wall with the fan window.
  k.along([-W, F], [W, F], (w) => {
    k.facade(w, -0.6, 7.1, [door(W - 7.4, 1.7), door(W - 3.6, 2.2), door(W, 2.6), door(W + 3.6, 2.2), door(W + 7.4, 1.7)], { bands: 0.75, plinth: 0.9, quoins: 'lr' });
    k.at(0, 0, 0, 0, () => k.cornice(w, 7.1, {}));
    k.facade(w, 7.1, E, [tall(W - 7.6), { x: W - 3, y: 9.1, w: 6, h: 3.4, arch: 3, fill: 'none', depth: 0.45 }, tall(W + 7.6)], { bands: 1.05, quoins: 'lr' });
    fan(k, W, 9.5);
    // The middle bay is framed by stone-toothed pilasters and carries a plaque.
    for (const s of [-1, 1]) {
      const x = W + s * 4.75;
      k.box('brick', C.brick, x, 7.4, 0.12, 0.8, E - 7.4, 0.24, 'sb');
      for (let y = 7.6, i = 0; y < E - 0.5; y += 0.55, i++) if (i % 2 === 0) k.box('plain', C.stone, x, y, 0.13, 0.86, 0.34, 0.28, 's');
    }
    k.box('plain', C.stone, W, 13.7, 0.05, 2.7, 1.25, 0.14, 's');
    k.box('plain', C.stoneDark, W, 14.95, 0.08, 3.1, 0.16, 0.24, 's');
    k.box('snow', C.snow, W, 15.11, 0.08, 3.05, 0.05, 0.23, 'sb');
    for (const s of [-1, 1]) k.box('plain', C.stoneDark, W + s * 3.75, 8.1, 0.12, 0.9, 1.35, 0.3, 's');
    for (let i = 0; i < 7; i++) k.box('brick', i % 2 ? C.stone : C.brickDark, W - 2.55 + i * 0.85, 8.1, 0.05, 0.6, 0.85, 0.12, 's');
    k.cornice(w, E, { big: true });
  });
  // Sides rise above the wings; rear is plain with arched openings.
  for (const s of [-1, 1]) {
    const a: P2 = s > 0 ? [W, F] : [-W, 0], b: P2 = s > 0 ? [W, 0] : [-W, F];
    k.along(a, b, (w) => {
      const pts = [3.2, 7.2, 11.4, 15.6].map((z): Op => ({ x: (s > 0 ? w - z : z) - 0.55, y: 13.35, w: 1.1, h: 1.35, arch: 0.4, fill: 'lit', cols: 2, rows: 1 }));
      k.facade(w, -0.6, E, pts, { bands: 1.05, quoins: s > 0 ? 'l' : 'r' });
      k.cornice(w, E, { big: true });
      for (const z of [6.9, 13.7]) k.pinnacle(s > 0 ? w - z : z, E + 0.3, -0.05, 0.62);
    });
  }
  k.along([W, 0], [-W, 0], (w) => {
    const o: Op[] = [];
    for (let i = 0; i < 5; i++) {
      const x = 2.6 + i * 4.12;
      o.push({ x: x - 1.1, y: 0.03, w: 2.2, h: 4.4, arch: 1.1, fill: 'lit', cols: 2, rows: 3, sill: null, frame: C.wood });
      o.push({ x: x - 0.9, y: 9.2, w: 1.8, h: 3, arch: 0.6, fill: i % 2 ? 'dark' : 'lit', cols: 3, rows: 2 });
    }
    k.facade(w, -0.6, E, o, { bands: 1.1, plinth: 0.9, quoins: 'lr' });
    k.cornice(w, E, { big: true });
  });
  for (const x of [-W + 0.35, W - 0.35]) for (const z of [0.35, F - 0.35]) k.pinnacle(x, E + 0.45, z, 1.1);

  // Mansard, and the steep cross roof that runs into the gable.
  const y0 = E + 0.45, y1 = 21.9, e = 0.2, inset = 3.7;
  k.mansard([[-W + e, F - e], [W - e, F - e], [W - e, e], [-W + e, e]], y0, y1, inset, false);
  const RY = 24.2, hw = 4.4, zr = 5, cut = hw * (1 - (y1 - y0) / (RY - y0)); // half width at the height of the flat roof
  const yF = (x: number) => RY - (Math.abs(x) / hw) * (RY - y0);
  for (const s of [-1, 1]) {
    const z0 = F - 0.5, zt = F - e - inset;
    k.face('tile', C.slate, [[0, RY, z0], [0, RY, zr + 1.2], [s * cut, y1, zr], [s * cut, y1, zt], [s * hw, y0, z0]], [s, 0.5, 0]);
    k.slope([s * cut, y1 + 0.12, zr], [s * cut, y1 + 0.12, zt], [0, RY + 0.02, zt], [0, RY + 0.02, zr + 1.2], [s, 0.5, 0], false);
    // Snow in the valleys next to the gable.
    k.face('snow', C.snow, [[s * hw, y0 + 0.14, z0], [s * (hw - 0.7), yF(hw - 0.7) + 0.06, z0], [s * cut, y1 + 0.08, zt], [s * (cut + 0.25), y1 + 0.02, zt + 0.1]], [s, 0.6, 0]);
    k.crest([[s * (W - e - inset), y1 + 0.1, zt], [s * (W - e - inset), y1 + 0.1, e + inset], [0, y1 + 0.1, e + inset]]);
    k.crest([[s * (W - e - inset), y1 + 0.1, zt], [s * cut, y1 + 0.1, zt]]);
    for (const z of [5.2, 9.4, 15.2]) k.dormer(s * (W - 1.55), 17.9, z, (s * Math.PI) / 2);
    k.dormer(s * 7.2, 17.9, F - 1.55, 0);
    k.dormer(s * 4.6, 17.9, 1.55, Math.PI);
  }
  k.dormer(0, 17.9, 1.55, Math.PI);
  k.face('tile', C.slate, [[-cut, y1, zr], [cut, y1, zr], [0, RY, zr + 1.2]], [0, 0.4, -1]);
  k.crest([[0, RY, zr + 1.2], [0, RY, F - 0.8]]);
  gable(k, F, E);
  canopy(k, F);
  for (const s of [-1, 1]) lancets(k, s);
  return k.build('hoofdstation');
}

/** The big half-round window: panes and stone tracery in two rings, as in the photo. */
function fan(k: Station, cx: number, cy: number): void {
  const R = 3, z = -0.42, n = 9;
  for (let i = 0; i < 24; i++) {
    const p = (j: number): P2 => [cx + Math.cos((Math.PI * j) / 24) * 3.05, cy + Math.sin((Math.PI * j) / 24) * 3.05];
    const a = p(i), b = p(i + 1), uv = (q: P2): P2 => [(q[0] - cx) / 6.1 + 0.5, (q[1] - cy) / 4.2 + 0.12];
    k.tri('window-lit', i % 5 ? 0xffe2b8 : 0xffd0a0, [cx, cy, z], [a[0], a[1], z], [b[0], b[1], z], [[0.5, 0.12], uv(a), uv(b)]);
  }
  k.box('plain', C.stone, cx, 9.1, -0.2, 6, 0.42, 0.44, 's');
  k.snow(cx, 9.52, -0.1, 5.9, 0.3, 0.09);
  const m = z + 0.1, arc = Math.PI;
  k.hoop(cx, cy, R - 0.06, m, 0.16, 20, arc);
  k.hoop(cx, cy, 1.7, m, 0.16, 16, arc);
  k.hoop(cx, cy, 0.75, m, 0.14, 10, arc);
  for (let i = 1; i < n; i++) {
    const a = (Math.PI * i) / n, c = Math.cos(a), s = Math.sin(a);
    k.bar('plain', C.stone, [cx + c * 1.7, cy + s * 1.7, m], [cx + c * R, cy + s * R, m], 0.11);
    if (i % 2) k.bar('plain', C.stone, [cx + c * 0.75, cy + s * 0.75, m], [cx + c * 1.7, cy + s * 1.7, m], 0.09);
  }
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n;
    k.hoop(cx + Math.cos(a) * 2.5, cy + Math.sin(a) * 2.5, 0.36, m, 0.08, 8);
  }
  k.arch(cx, cy, R, R, 0.55, 23, C.stone, C.stoneDark, 0.12);
  k.arch(cx, cy, R + 0.55, R + 0.55, 0.3, 31, C.stone, C.brickDark, 0.06);
}

/** Renaissance gable: stone base, clock storey between scrolls, brick shaft and the winged wheel. */
function gable(k: Station, F: number, E: number): void {
  const z0 = F - 0.65, z1 = F + 0.2, b = E + 0.48;
  k.box('plain', C.stoneDark, 0, b, F - 0.2, 10.2, 0.95, 1, 'b');
  for (let i = -5; i <= 5; i++) k.box('plain', C.stone, i * 0.9, b + 0.12, F + 0.32, 0.5, 0.62, 0.08, 's');
  k.box('plain', C.stone, 0, b + 0.95, F - 0.2, 10.5, 0.2, 1.2);
  k.snow(0, b + 1.15, F - 0.2, 10.4, 1.15, 0.12);
  // Outline of one half, from the foot of the scroll upwards; the other half is mirrored.
  const scroll = (x0: number, y0: number, x1: number, y1: number): P2[] => {
    const r: P2[] = [];
    for (let i = 0; i <= 7; i++) { const a = (i / 7) * (Math.PI / 2); r.push([x1 + (x0 - x1) * (1 - Math.sin(a)), y0 + (y1 - y0) * (1 - Math.cos(a))]); }
    return r;
  };
  const y = b + 1.15;
  const half: P2[] = [...scroll(4.6, y + 0.35, 2.75, y + 2.5), [2.75, y + 4.1], ...scroll(2.75, y + 4.1, 1.35, y + 5.4), [1.35, y + 7.4]];
  k.slab('brick', C.brick, [[-4.6, y], [4.6, y], ...half, ...half.slice().reverse().map(([a, c]): P2 => [-a, c])], z0, z1);
  for (const s of [-1, 1]) {
    // Pilasters, volutes and obelisks beside the clock.
    k.box('plain', C.stone, s * 2.35, y, z1 + 0.06, 0.55, 3.9, 0.14, 's');
    k.hoop(s * 4.05, y + 0.75, 0.42, z1 + 0.02, 0.2, 12);
    k.hoop(s * 1.95, y + 4.75, 0.28, z1 + 0.02, 0.14, 10);
    k.pinnacle(s * 4.75, y + 0.1, F - 0.2, 0.62);
    k.pinnacle(s * 2.6, y + 4.25, F - 0.2, 0.5);
    for (let j = 0; j < 4; j++) k.box('plain', C.stone, s * 0.98, y + 5.2 + j * 0.62, z1 + 0.02, 0.74 - (j % 2) * 0.3, 0.32, 0.08, 's');
  }
  for (let j = 0; j < 5; j++) if (j !== 2) k.box('plain', C.stone, 0, y + 0.25 + j * 0.8, z1 + 0.01, 4.2, 0.17, 0.06, 's');
  k.box('plain', C.stoneDark, 0, y + 3.95, F - 0.2, 5.9, 0.26, 1.15);
  k.snow(0, y + 4.21, F - 0.2, 5.8, 1.1, 0.1);
  // Clock with a stone ring.
  const cy = y + 2.05, r = 1.12, z = z1 + 0.12;
  k.at(0, cy, z1, 0, () => {
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * i) / 12, c = (Math.PI * (i + 1)) / 12;
      k.tri('plain', C.stoneDark, [0, 0, 0.09], [Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.09], [Math.cos(c) * 1.5, Math.sin(c) * 1.5, 0.09]);
    }
  });
  const q = r * 0.79;
  k.drawn([0.375 + 0.375 * 0.105, 0.625 + 0.375 * 0.105, 0.75 - 0.375 * 0.105, 1 - 0.375 * 0.105], [-q, cy - q, z], [q, cy - q, z], [q, cy + q, z], [-q, cy + q, z]);
  k.hoop(0, cy, 1.32, z1 + 0.13, 0.34, 24);
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; k.box('plain', C.stone, Math.cos(a) * 1.42, cy + Math.sin(a) * 1.42 - 0.2, z1 + 0.18, 0.36, 0.4, 0.3, 's'); }
  // Cap and winged wheel.
  const t = y + 7.4;
  k.box('plain', C.stoneDark, 0, t, F - 0.2, 3.2, 0.24, 1.25);
  k.snow(0, t + 0.24, F - 0.2, 3.1, 1.2, 0.1);
  k.slab('plain', C.stoneDark, [[-1.2, t + 0.24], [1.2, t + 0.24], [0.45, t + 0.95], [-0.45, t + 0.95]], z0 + 0.1, z1 - 0.1, C.stoneDark);
  k.cylinder('metal', C.iron, 0, t + 0.9, F - 0.2, 0.07, 0.7, 6);
  k.hoop(0, t + 2.05, 0.6, F - 0.2, 0.13, 18, Math.PI * 2, 'metal', C.iron);
  for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + 0.5, c = Math.cos(a) * 0.58, s = Math.sin(a) * 0.58; k.bar('metal', C.iron, [-c, t + 2.05 - s, F - 0.2], [c, t + 2.05 + s, F - 0.2], 0.05); }
}

/** Iron canopy with a glazed skirt; slopes and outline follow the height model. */
function canopy(k: Station, F: number): void {
  const x = 9.7, z = 26.9, yb = 6.7, yf = 4.75, at = (u: number, v: number, l = 0): P3 => [u, yb + (yf - yb) * v + l, F + (z - F) * v];
  k.face('metal', 0x77838c, [at(-x, 0), at(x, 0), at(x, 1), at(-x, 1)], [0, 1, 0]);
  k.face('plain', 0xb98466, [at(-x, 0, -0.14), at(x, 0, -0.14), at(x, 1, -0.14), at(-x, 1, -0.14)], [0, -1, 0]);
  for (let i = 0; i <= 26; i++) k.bar('metal', C.lead, at(-x + (i * 2 * x) / 26, 0, 0.05), at(-x + (i * 2 * x) / 26, 1, 0.05), 0.05, 0.1);
  // Snow lies thick near the wall and breaks off in an uneven line.
  const n = 26;
  let p = 0.5;
  for (let i = 0; i < n; i++) {
    const q = 0.34 + k.rand() * 0.24, a = -x + (i * 2 * x) / n, b = a + (2 * x) / n;
    k.quad('snow', C.snow, at(a, p, 0.1), at(b, q, 0.1), at(b, 0, 0.22), at(a, 0, 0.22));
    k.quad('snow', C.snow, at(a, 1, 0.03), at(b, 1, 0.03), at(b, 0.93, 0.12), at(a, 0.93, 0.12));
    p = q;
  }
  // Red wooden frieze with small panes on three sides.
  const skirt = (w: number) => {
    k.box('plain', C.wood, w / 2, yf - 0.16, 0, w, 0.18, 0.2);
    k.box('plain', C.wood, w / 2, yf - 1, 0, w, 0.16, 0.16);
    const m = Math.round(w / 0.8);
    for (let i = 0; i <= m; i++) k.box('plain', C.wood, (i * w) / m, yf - 0.88, 0, 0.09, 0.75, 0.1, 'tb');
    k.quad('window-lit', 0xffd0a0, [0, yf - 0.86, 0], [w, yf - 0.86, 0], [w, yf - 0.16, 0], [0, yf - 0.16, 0]);
    k.quad('window-lit', 0xffd0a0, [w, yf - 0.86, -0.01], [0, yf - 0.86, -0.01], [0, yf - 0.16, -0.01], [w, yf - 0.16, -0.01]);
  };
  k.along([-x, z], [x, z], skirt);
  for (const s of [-1, 1]) {
    k.along(s > 0 ? [x, z] : [-x, F], s > 0 ? [x, F] : [-x, z], (w) => {
      skirt(w);
      const tri: P2[] = s > 0 ? [[0, yf], [w, yf], [w, yb]] : [[0, yf], [w, yf], [0, yb]];
      k.wall('plain', 0x6b2c26, tri);
      for (const f of [0.25, 0.5, 0.75]) k.box('plain', C.wood, w * f, yf, 0.03, 0.1, (yb - yf) * (s > 0 ? f : 1 - f), 0.06, 's');
    });
    k.bar('plain', C.wood, at(s * x, 0, -0.02), at(s * x, 1, -0.02), 0.22, 0.26);
  }
  for (const u of [-9.4, -5.6, -1.9, 1.9, 5.6, 9.4]) {
    k.cylinder('metal', C.iron, u, -0.4, z - 0.3, 0.2, 1.3, 8, 0.13);
    k.cylinder('metal', C.iron, u, 0.9, z - 0.3, 0.09, 2.9, 8);
    for (const s of [-1, 1]) if (Math.abs(u + s) < 9.7) k.bar('metal', C.iron, [u, 2.9, z - 0.3], [u + s * 0.9, 3.75, z - 0.3], 0.07);
    k.bar('metal', C.iron, [u, 2.9, z - 0.3], [u, 4.4, z - 1.9], 0.07);
    k.at(u, 3.6, F + 2.6, 0, () => k.lathe('window-lit', 0xffffff, [[0, 0], [0.17, 0.12], [0.19, 0.24], [0, 0.42]], 8));
    k.cylinder('metal', C.iron, u, 4, F + 2.6, 0.02, 1.7, 4);
  }
  // Lettering stands free above the edge, right of the middle.
  const y = yf + 0.35, zs = z - 0.55;
  k.drawn(UV.sign, [1.2, y, zs], [8.2, y, zs], [8.2, y + 1.7, zs], [1.2, y + 1.7, zs]);
  for (const u of [2, 4.7, 7.4]) k.bar('metal', C.iron, [u, yf + 0.1, zs - 0.06], [u, y + 0.65, zs - 0.06], 0.06);
}

/** Small block between hall and arcade with two lancets and its own hipped roof. */
function lancets(k: Station, s: number): void {
  const a = 10.6, b = WING.x0, w = b - a, T = WING.top, F = WING.front;
  const l = (x: number): Op => ({ x: x - 0.42, y: 1.9, w: 0.84, h: 4, arch: 0.55, fill: 'lit', cols: 2, rows: 4 });
  k.along([s > 0 ? a : -b, F], [s > 0 ? b : -a, F], () => {
    const c = w / 2 + s * 0.2;
    k.facade(w, -0.6, T, [l(c - 0.95), l(c + 0.95)], { bands: 0.8, plinth: 1.1, quoins: s > 0 ? 'r' : 'l' });
    for (const e of [-0.95, 0.95]) k.hoop(c + e, 7.05, 0.3, 0.06, 0.16, 10);
    k.cornice(w, T, { big: true, l: 0, r: 0 });
  });
  k.box('plain', C.plinth, s * (a + b) / 2, T, 9, w, 0.1, 17.1, 'b');
  const y0 = T + 0.5, y1 = 12.4, X = (x: number) => s * x, f = F - 0.25, i = 1.35;
  k.slope([X(a), y0, f], [X(b - 0.3), y0, f], [X(b - 0.3 - i), y1, f - i], [X(a), y1, f - i], [0, 0.4, 1]);
  k.slope([X(b - 0.3), y0, f], [X(b - 0.3), y0, 12.2], [X(b - 0.3 - i), y1, 12.2], [X(b - 0.3 - i), y1, f - i], [s, 0.4, 0]);
  k.box('snow', C.snow, X((a + b - 0.3 - i) / 2), y1 - 0.02, (f - i + 11) / 2, b - 0.3 - i - a, 0.14, f - i - 11, 'b');
  k.pinnacle(X(b - 0.25), T + 0.4, F - 0.35, 0.6);
  roofBehind(k, Math.min(X(a), X(b)), Math.max(X(a), X(b)));
  rearWall(k, Math.min(X(a), X(b)), Math.max(X(a), X(b)), 1);
}

/** Main roof of the low part: slate slope above the arcade, flat snowy roof to the platform side. */
function roofBehind(k: Station, x0: number, x1: number): void {
  k.box('brick', C.brick, (x0 + x1) / 2, 9.3, 12.2, x1 - x0, 0.8, 0.2, 'bs');
  k.slope([x0, 10.05, 12.35], [x1, 10.05, 12.35], [x1, 13.3, 10.3], [x0, 13.3, 10.3], [0, 0.5, 1], false);
  k.box('snow', C.snow, (x0 + x1) / 2, 13.2, 5.25, x1 - x0, 0.22, 10.1, 'bew');
  k.crest([[x0, 13.4, 10.2], [x1, 13.4, 10.2]]);
}

function rearWall(k: Station, x0: number, x1: number, bays: number): void {
  k.along([x1, 0], [x0, 0], (w) => {
    const o: Op[] = [];
    for (let i = 0; i < bays; i++) {
      const c = ((i + 0.5) * w) / bays;
      o.push({ x: c - 0.95, y: 0.9, w: 1.9, h: 3.4, arch: 0.95, fill: 'lit', cols: 2, rows: 2 });
      o.push({ x: c - 0.8, y: 9.6, w: 1.6, h: 1.9, arch: 0.4, fill: i % 2 ? 'dark' : 'lit', cols: 2, rows: 2 });
    }
    k.facade(w, -0.6, 13.2, o, { bands: 1.1, plinth: 0.7 });
    k.cornice(w, 12.9, { l: 0, r: 0 });
  });
}

/** Open arcade of five round arches with alternating voussoirs, and the lit wall behind it. */
function arcade(k: Station, s: number): void {
  const { x0, bay, n, front: F, back: B, top: T } = WING, x1 = x0 + n * bay, a = s > 0 ? x0 : -x1, w = x1 - x0;
  const spring = 5.35, r = 1.85, deep = 0.75;
  // The front and its rear face share one outline; the arches are cut into the lower edge.
  const line: P2[] = [[0, -0.6]];
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * bay;
    line.push([c - r, -0.6]);
    for (let j = 0; j <= 14; j++) { const q = Math.PI * (1 - j / 14); line.push([c + Math.cos(q) * r, spring + Math.sin(q) * r]); }
    line.push([c + r, -0.6]);
  }
  line.push([w, -0.6], [w, T], [0, T]);
  k.at(a, 0, F, 0, () => {
    k.wall('brick', C.brick, line);
    k.at(0, 0, -deep, 0, () => k.face('brick', C.brick, [[0, 7.2, 0], [w, 7.2, 0], [w, T, 0], [0, T, 0]], [0, 0, -1]));
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * bay;
      for (let j = 0; j < 14; j++) {
        const p = (q: number): P2 => [c + Math.cos((Math.PI * q) / 14) * r, spring + Math.sin((Math.PI * q) / 14) * r];
        const u = p(j), v = p(j + 1);
        k.quad('brick', C.brickDark, [u[0], u[1], 0], [v[0], v[1], 0], [v[0], v[1], -deep], [u[0], u[1], -deep]);
      }
      k.arch(c, spring, r, r, 0.62, 21, C.stone, C.brickDark, 0.05);
      k.box('plain', C.stone, c, spring + r + 0.02, 0.08, 0.42, 0.8, 0.22, 's');
      // Spandrel stripes between the arches.
      for (const y of [7.3, 7.75]) for (const e of [-1, 1]) {
        const h = Math.sqrt(Math.max(0, 2.5 ** 2 - (y - spring) ** 2)), l = bay / 2 - h;
        if (l > 0.1) k.box('plain', C.stone, c + e * (h + l / 2), y, 0.02, l, 0.17, 0.04, 's');
      }
    }
    for (let i = 0; i <= n; i++) {
      // Pale stone piers with base, shaft bands and capital; end piers are half as wide.
      const end = i === 0 || i === n, pw = end ? 0.49 : 0.98, c = i === 0 ? pw / 2 : i === n ? w - pw / 2 : i * bay;
      k.box('plain', C.plinth, c, -0.6, -deep / 2, pw + 0.16, 1.5, deep + 0.2, 'b');
      k.box('snow', C.snow, c, 0.9, 0.06, pw + 0.1, 0.05, 0.1, 'sb');
      k.box('plain', C.stone, c, 0.9, -deep / 2, pw + 0.04, 3.9, deep + 0.06, 'tb');
      for (const y of [1.9, 2.9, 3.9]) k.box('plain', C.stoneDark, c, y, -deep / 2, pw + 0.1, 0.2, deep + 0.12, '');
      k.box('plain', C.stoneDark, c, 4.8, -deep / 2, pw + 0.18, 0.26, deep + 0.2);
      k.box('plain', C.stone, c, 5.06, -deep / 2, pw + 0.28, 0.3, deep + 0.3);
      if (!end) k.pinnacle(c, T + 0.95, -0.25, 0.42);
    }
    k.cornice(w, T, { big: true, l: 0, r: 0 });
    // Parapet between the pinnacles.
    k.box('plain', C.stoneDark, w / 2, T + 0.48, -0.25, w, 0.55, 0.3, 'b');
    k.snow(w / 2, T + 1.03, -0.25, w, 0.32, 0.08);
  });
  // Gallery: floor, ceiling, back wall with doors, lamps.
  const m = a + w / 2;
  k.box('plain', C.plinth, m, -0.6, (F + B) / 2, w, 0.62, F - B, 'bs');
  k.box('plain', 0xb9a27c, m, 8.2, (F + B) / 2 - 0.3, w, 1.1, F - B - 0.7, 'nsew');
  k.box('snow', C.snow, m, T, (F + B) / 2, w, 0.16, F - B, 'bnsew');
  k.along([a, B], [a + w, B], () => {
    const o: Op[] = [];
    for (let i = 0; i < n; i++) o.push({ x: (i + 0.5) * bay - 1.05, y: 0.05, w: 2.1, h: 5.4, arch: 1.05, fill: 'lit', cols: 3, rows: 4, sill: null, frame: C.wood });
    k.facade(w, 0, 8.2, o, { bands: 0.9 });
  });
  for (let i = 0; i < n; i++) {
    const c = a + (i + 0.5) * bay;
    k.at(c, 5.6, (F + B) / 2, 0, () => k.lathe('window-lit', 0xffffff, [[0, 0], [0.2, 0.14], [0.22, 0.3], [0, 0.5]], 8));
    k.cylinder('metal', C.iron, c, 6.05, (F + B) / 2, 0.025, 2.15, 4);
  }
  // End walls of the gallery, seen through the outer arches.
  k.along([a, F], [a, B], (l) => k.facade(l, 0, 8.2, [], { bands: 0.9 }));
  k.along([a + w, B], [a + w, F], (l) => k.facade(l, 0, 8.2, [], { bands: 0.9 }));
  roofBehind(k, a, a + w);
  for (let i = 0; i < n; i++) k.dormer(a + (i + 0.5) * bay, 11.7, 11.55, 0, 0.7, 0.6, 1);
  rearWall(k, a, a + w, n);
}

/** End pavilion: L-shaped mass with mansard, gable over a bay window and three stained-glass windows. */
function pavilion(k: Station, s: number): void {
  // Outer side, inner side of the front part, inner side; from the BAG outline. East (left) is slightly larger.
  const xo = s > 0 ? 58.2 : 57.5, xf = s > 0 ? 47.5 : 45.8, xi = WING.x0 + 5 * WING.bay, F = 18.3, S = 12.6, E = 14.3;
  const X = (x: number) => s * x;
  const pair = (c: number, y = 9.5, w = 0.92): Op[] => [-1, 1].map((e) => ({ x: c + e * 0.62 - w / 2, y, w, h: 3, arch: 0.46, fill: k.rand() > 0.35 ? 'lit' : 'dark', cols: 1, rows: 3 } as Op));
  const base = (c: number, w = 1.9): Op => ({ x: c - w / 2, y: 0.55, w, h: 0.75, fill: 'lit', cols: 3, rows: 1, surround: false, sill: null });
  const fw = xo - xf, cs = [fw * 0.215, fw * 0.5, fw * 0.785];
  const sides = { bands: 1.1, plinth: 1.45 };

  k.along([Math.min(X(xo), X(xf)), F], [Math.max(X(xo), X(xf)), F], (w) => {
    const g = (c: number): Op => ({ x: c - 1.02, y: 2.2, w: 2.04, h: 5.3, arch: 1.1, gothic: true });
    k.facade(w, -0.6, E, [...cs.map(g), ...cs.map((c) => base(c)), ...pair(cs[0]), ...pair(cs[2])], { ...sides, quoins: 'lr' });
    k.cornice(w, 8.55, {});
    k.cornice(w, E, { big: true });
    bay(k, cs[1], E);
  });
  // Outer side.
  k.along(s > 0 ? [xo, F] : [-xo, 0], s > 0 ? [xo, 0] : [-xo, F], (w) => {
    const z = (v: number) => (s > 0 ? w - v : v);
    k.facade(w, -0.6, E, [...pair(z(15.6)), ...pair(z(11.4)), ...pair(z(15.6), 1.8, 0.7).map((o) => ({ ...o, h: 1.7 })), ...pair(z(11.4), 1.8, 0.7).map((o) => ({ ...o, h: 1.7 }))], { ...sides, quoins: s > 0 ? 'l' : 'r' });
    k.cornice(w, 8.55, {});
    k.cornice(w, E, { big: true });
  });
  // Return of the front part and the set-back front above the low corner block.
  k.along(s > 0 ? [xf, S] : [-xf, F], s > 0 ? [xf, F] : [-xf, S], (w) => {
    k.facade(w, -0.6, E, [{ x: w / 2 - 0.6, y: 10.2, w: 1.2, h: 2.4, arch: 0.4, fill: 'lit', cols: 2, rows: 3 }], sides);
    k.cornice(w, E, { big: true, l: s > 0 ? -1 : 1, r: s > 0 ? 1 : -1 });
  });
  k.along([Math.min(X(xi), X(xf)), S], [Math.max(X(xi), X(xf)), S], (w) => {
    k.facade(w, 8.8, E, pair(w / 2, 10.1).map((o) => ({ ...o, h: 2.5 })), { bands: 1.1 });
    k.cornice(w, E, { big: true, l: s > 0 ? 1 : -1, r: s > 0 ? -1 : 1 });
  });
  k.along(s > 0 ? [xi, 0] : [-xi, S], s > 0 ? [xi, S] : [-xi, 0], (w) => {
    k.facade(w, 8.8, E, [], { bands: 1.1 });
    k.cornice(w, E, { big: true });
  });
  k.along([Math.max(X(xi), X(xo)), 0], [Math.min(X(xi), X(xo)), 0], (w) => {
    const o: Op[] = [];
    for (let i = 0; i < 4; i++) {
      const c = ((i + 0.5) * w) / 4;
      o.push({ x: c - 0.95, y: 1.7, w: 1.9, h: 3.4, arch: 0.95, fill: 'lit', cols: 2, rows: 2 });
      o.push({ x: c - 0.7, y: 9.6, w: 1.4, h: 2.8, arch: 0.5, fill: i % 2 ? 'lit' : 'dark', cols: 2, rows: 3 });
    }
    k.facade(w, -0.6, E, o, sides);
    k.cornice(w, E, { big: true });
  });
  // Low corner block, in line with the arcade, with one large two-light window.
  k.along([Math.min(X(xi), X(xf)), WING.front], [Math.max(X(xi), X(xf)), WING.front], (w) => {
    const ww = Math.min(3.1, w - 1.5);
    k.facade(w, -0.6, WING.top, [{ x: w / 2 - ww / 2, y: 2.2, w: ww, h: 4.6, fill: 'lit', cols: 2, rows: 3 }], { bands: 0.8, plinth: 1.45, quoins: 'lr' });
    k.cornice(w, WING.top, { big: true, l: 0, r: 0 });
    k.box('plain', C.stoneDark, w / 2, WING.top + 0.48, -0.25, w, 0.55, 0.3, 'b');
    k.snow(w / 2, WING.top + 1.03, -0.25, w, 0.32, 0.08);
  });
  k.box('snow', C.snow, X((xi + xf) / 2), WING.top, (S + WING.front) / 2, Math.abs(xf - xi), 0.16, WING.front - S, 'bnsew');

  // Mansard on the L-shaped outline.
  const e = 0.15, y0 = E + 0.42, y1 = 19;
  const L: P2[] = s > 0
    ? [[xi + e, S - e], [xf + e, S - e], [xf + e, F - e], [xo - e, F - e], [xo - e, e], [xi + e, e]]
    : [[-xo + e, F - e], [-xf - e, F - e], [-xf - e, S - e], [-xi - e, S - e], [-xi - e, e], [-xo + e, e]];
  k.mansard(L, y0, y1, 2.3);
  for (const z of [11.2, 15.3]) k.dormer(X(xo - 0.95), 15.8, z, (s * Math.PI) / 2, 1.05, 1.15, 1.2);
  k.dormer(X((xi + xf) / 2), 15.8, S - 0.95, 0, 1.05, 1.15, 1.2);
  for (const f of [0.25, 0.5, 0.75]) k.dormer(X(xi + (xo - xi) * f), 15.8, 0.95, Math.PI, 1.05, 1.15, 1.2);
  for (const [x, z] of [[xo - 0.3, F - 0.3], [xf + 0.3, F - 0.3], [xi + 0.3, S - 0.3], [xi + 0.3, 0.3]]) k.pinnacle(X(x), E + 0.4, z, 0.85);
  // Roof lantern and chimney, both visible on the aerial photo.
  const lx = X(xo - 5.1);
  k.box('metal', C.iron, lx, y1, 9.2, 1.9, 0.7, 3.8, 'b');
  for (const q of [-1, 1]) k.face('window-lit', 0xffd0a0, [[lx + q * 0.95, y1 + 0.7, 7.3], [lx + q * 0.95, y1 + 0.7, 11.1], [lx, y1 + 1.5, 11.1], [lx, y1 + 1.5, 7.3]], [q, 1, 0]);
  for (const z of [7.3, 11.1]) k.face('metal', C.lead, [[lx - 0.95, y1 + 0.7, z], [lx + 0.95, y1 + 0.7, z], [lx, y1 + 1.5, z]], [0, 0, z - 9.2]);
  for (let i = 0; i <= 4; i++) for (const q of [-1, 1]) k.bar('metal', C.lead, [lx + q * 0.95, y1 + 0.72, 7.3 + i * 0.95], [lx, y1 + 1.52, 7.3 + i * 0.95], 0.07);
  const cx = X(xf - 0.2), cz = 9.6;
  k.box('brick', C.brick, cx, y1, cz, 1.6, 2.1, 1.3, 'bt');
  k.box('plain', C.stoneDark, cx, y1 + 2.1, cz, 1.85, 0.25, 1.55);
  k.snow(cx, y1 + 2.35, cz, 1.8, 1.5, 0.12);

  if (s > 0) turret(k, xo + 0.75, 3.2, E); else sideGable(k, xo, E);
}

/** Bay window on a corbel with the pointed brick gable above it; frame of the front wall. */
function bay(k: Station, c: number, E: number): void {
  const w = 3.3, d = 0.55, y0 = 8.3;
  // Carved corbel under the bay.
  for (let i = 0; i < 4; i++) k.box('plain', i % 2 ? C.stone : C.stoneDark, c, y0 - 0.28 * (i + 1), (d - i * 0.13) / 2, w - i * 0.3, 0.28, d - i * 0.13, 's');
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) k.box('plain', C.stone, c + e * (1.5 - i * 0.03), 7.1 - i * 0.55, 0.2 - i * 0.03, 0.42 - i * 0.05, 0.5, 0.4 - i * 0.07, 's');
  k.at(c - w / 2, 0, d, 0, () => {
    k.facade(w, y0, E, [{ x: 0.6, y: 9.8, w: w - 1.2, h: 2.7, fill: 'lit', cols: 3, rows: 2 }], { bands: 1.1, quoins: 'lr' });
    k.cornice(w, E, { big: true, corbels: false });
  });
  for (const e of [-1, 1]) k.box('brick', C.brick, c + e * (w / 2 - 0.05), y0, d / 2, 0.1, E - y0, d - 0.02, e > 0 ? 'nsw' : 'nse');
  const y = E + 0.48, half: P2[] = [[1.62, y], [1.62, y + 1], [1.45, y + 1.5], [1.18, y + 2.3], [0.98, y + 3.2], [0.8, y + 3.9], [0.62, y + 4.2], [0.62, y + 5]];
  k.at(c, 0, 0, 0, () => {
    k.slab('brick', C.brick, [...half, ...half.slice().reverse().map(([a, b]): P2 => [-a, b])], -0.15, d - 0.1, C.stone,
      [{ x: -0.85, y: y + 0.35, w: 1.7, h: 1.7, arch: 0.3, fill: 'lit', cols: 2, rows: 2, sill: C.stone, frame: C.frame, depth: 0.16 }]);
    k.box('plain', C.stone, 0, y + 2.2, d - 0.06, 2.1, 0.22, 0.14, 's');
    k.box('plain', C.stone, 0, y + 3.4, d - 0.06, 1.7, 0.18, 0.12, 's');
    k.hoop(0, y + 4.5, 0.3, d - 0.08, 0.14, 10);
    k.box('plain', C.stoneDark, 0, y + 5, 0.15, 1.6, 0.18, 0.9);
    k.slab('plain', C.stoneDark, [[-0.7, y + 5.18], [0.7, y + 5.18], [0.4, y + 5.6], [0, y + 5.8], [-0.4, y + 5.6]], -0.1, 0.4, C.stoneDark);
    k.at(0, y + 5.75, 0.15, 0, () => k.lathe('plain', C.stoneDark, [[0.1, 0], [0.16, 0.25], [0.05, 0.45], [0, 1]], 6));
    for (const e of [-1, 1]) {
      k.pinnacle(e * 1.75, y, 0.05, 0.5);
      // Slate roof from the gable back into the mansard.
      k.face('tile', C.slate, [[e * 1.55, y, -0.1], [e * 0.1, y + 3.7, -0.1], [e * 0.1, y + 3.7, -2.2], [e * 1.55, y, -0.6]], [e, 0.4, 0]);
      k.face('snow', C.snow, [[e * 0.75, y + 2.05, -0.1], [0, y + 3.9, -0.1], [0, y + 3.9, -2.3], [e * 0.75, y + 2.05, -1.4]], [e, 0.4, 0]);
    }
  });
}

/** Octagonal stair turret at the rear corner of the west pavilion. */
function turret(k: Station, x: number, z: number, E: number): void {
  const R = 1.95, side = 2 * R * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4, b = a + Math.PI / 4;
    const p = (q: number): P2 => [x + Math.sin(q) * R, z + Math.cos(q) * R];
    if (x + Math.sin((a + b) / 2) * R < 58.3) continue; // inside the pavilion
    k.along(p(a), p(b), () => {
      k.facade(side, -0.6, E + 2.4, [3, 7.2, 11.4].map((y): Op => ({ x: side / 2 - 0.24, y, w: 0.48, h: 1.5, arch: 0.24, fill: 'lit', cols: 1, rows: 2 })), { bands: 1.1, plinth: 1.45 });
      k.cornice(side, 8.55, { l: 0.4, r: 0.4 });
    });
  }
  const y = E + 2.4;
  k.at(x, y, z, Math.PI / 8, () => {
    k.lathe('brick', C.brick, [[R, -2.4], [R, 0]], 8);
    k.lathe('plain', C.stone, [[R, -0.2], [R + 0.3, 0.1], [R + 0.3, 0.3], [R, 0.35]], 8);
    k.lathe('tile', C.slate, [[R + 0.2, 0.35], [R - 0.35, 1.4], [0.55, 3.4], [0, 4.4]], 8);
    k.lathe('snow', C.snow, [[R + 0.26, 0.4], [R - 0.05, 0.98], [R - 0.12, 0.9]], 8);
    k.lathe('metal', C.iron, [[0.09, 4.2], [0.2, 4.45], [0.05, 4.7], [0, 5.6]], 6);
  });
}

/** Stepped gable of the annex on the outer side of the east pavilion. */
function sideGable(k: Station, xo: number, E: number): void {
  const x1 = -xo - 2.9, D = 6.9, T = E + 0.3;
  const w = (x: number, y: number, ww: number, h: number, fill: 'lit' | 'dark' = 'lit'): Op => ({ x: x - ww / 2, y, w: ww, h, arch: 0.3, fill, cols: 2, rows: 3 });
  k.along([x1, 0], [x1, D], (l) => {
    k.facade(l, -0.6, T, [w(1.9, 10, 1.1, 2.6), w(5, 10, 1.1, 2.6, 'dark'), w(l / 2, 2.6, 1.8, 3.6)], { bands: 1.1, plinth: 1.45, quoins: 'lr' });
    k.cornice(l, 8.55, {});
    const st: P2[] = [[D, T], [D, T + 1], [5.9, T + 1], [5.9, T + 2.1], [5.1, T + 2.1], [5.1, T + 3.2], [4.3, T + 3.2], [4.3, T + 5]];
    k.slab('brick', C.brick, [...st, ...st.slice().reverse().map(([a, b]): P2 => [D - a, b])], -0.5, 0.02, C.stone, [w(D / 2, T + 0.5, 1, 2.1)]);
    for (const [a, b] of [[1.7, 1.75], [2.6, 2.85], [2.6, 3.7]]) k.box('plain', C.stone, D / 2, T + a * 0.95 + b * 0.05 + 0.1, 0.03, (4.7 - a) * 1.6, 0.16, 0.05, 's');
    k.pinnacle(D / 2, T + 5, -0.25, 0.9);
    k.pinnacle(0.4, T + 1, -0.25, 0.5); k.pinnacle(D - 0.4, T + 1, -0.25, 0.5);
  });
  k.along([x1, D], [-xo, D], (l) => {
    k.facade(l, -0.6, T, [w(l / 2 - 0.55, 10.6, 0.75, 1.5, 'dark'), w(l / 2 + 0.55, 10.6, 0.75, 1.5), w(l / 2, 5.6, 1.3, 1.4)], { bands: 0.8, plinth: 1.45, quoins: 'l' });
    k.cornice(l, 8.55, { r: 0 }); k.cornice(l, T, { r: 0 });
    // Slate porch.
    k.face('tile', C.slate, [[0.4, 3.4, 1.3], [l, 3.4, 1.3], [l, 4.9, 0], [0.4, 4.9, 0]], [0, 1, 1]);
    k.face('snow', C.snow, [[0.45, 3.6, 1.2], [l, 3.6, 1.2], [l, 4.95, 0.05], [0.45, 4.95, 0.05]], [0, 1, 1]);
    k.box('brick', C.brick, (l + 0.6) / 2, -0.6, 0.55, l - 0.6, 4, 1.1, 'sb');
  });
  k.along([-xo, 0], [x1, 0], (l) => { k.facade(l, -0.6, T, [w(l / 2, 10, 1.1, 2.4)], { bands: 1.1, plinth: 1.45 }); k.cornice(l, T, { l: 0 }); });
  const m = D / 2, ry = T + 3.5, inner = -xo + 2.2;
  for (const q of [-1, 1]) k.slope([x1 + 0.4, T + 0.2, m + q * (m - 0.1)], [inner, T + 0.2, m + q * (m - 0.1)], [inner, ry, m], [x1 + 0.4, ry, m], [0, 0.6, q], false);
  k.crest([[x1 + 0.5, ry, m], [inner, ry, m]]);
}

function wing(s: number, name: string): THREE.Group {
  const k = new Station(s > 0 ? 33 : 34);
  arcade(k, s);
  pavilion(k, s);
  return k.build(name);
}

/** The arcade is open to walk through, so only its piers and the low corner block collide. */
function wingColliders(s: number): NonNullable<Landmark['colliders']> {
  const y0 = GROUND - 0.6, y1 = GROUND + WING.top, r: NonNullable<Landmark['colliders']> = [];
  for (let i = 0; i <= WING.n; i++) {
    const x = s * (WING.x0 + i * WING.bay), h = 0.57, a = WING.front - 0.85, b = WING.front + 0.1;
    r.push({ outer: [world(x - h, a), world(x + h, a), world(x + h, b), world(x - h, b)], y0, y1 });
  }
  return r;
}

const at: P3 = [ORIGIN[0], GROUND, ORIGIN[1]];

export const landmarks: Landmark[] = [
  { id: 'hoofdstation', name: 'Hoofdstation', replaces: ['0014100010938997'], position: at, rotationY: ROT, build: hall },
  { id: 'hoofdstation-oost', name: 'Hoofdstation, oostvleugel', replaces: [], position: at, rotationY: ROT, build: () => wing(-1, 'hoofdstation-oost'), colliders: wingColliders(-1) },
  { id: 'hoofdstation-west', name: 'Hoofdstation, westvleugel', replaces: [], position: at, rotationY: ROT, build: () => wing(1, 'hoofdstation-west'), colliders: wingColliders(1) },
  { id: 'peerd-van-ome-loeks', name: "'t Peerd van Ome Loeks", replaces: [], position: PEERD_AT, rotationY: 0, build: buildPeerd, colliders: PEERD_COLLIDERS },
];
