// Der Aa-kerk. Maten uit BAG-omtrek en AHN: goot toren 41,5 m, nok 34 m, goot schip 26 m, zijbeuken 13-19 m, haan ca. 76 m.
// Modelassen: +x oost (koor), +z zuid.
import * as THREE from 'three';
import { Kit, ngon, rect, type Opening, type P2, type P3 } from './kit';
import { arcade, balustrade, clock, cornice, sides, tube } from './parts';
import type { Landmark } from './types';

const BR = 0x86594a, BT = 0x967061, ST = 0xb3a68c, SL = 0x49525f, TR = 0xd9d3c4;
const YE = 0xe0b13a, YD = 0xc3922c, BL = 0x6d7e99, RED = 0xa2322b, NAVY = 0x16223f, GOLD = 0xf2c34a;
const TX = -27.2, TZ = -0.9, TR_ = 5.35, CZ = -0.7; // toren, hartlijn van het schip

/** Muurstuk van p naar q; buitenkant rechts van de looprichting (zuidmuur loopt naar +x). */
function seg(k: Kit, p: P2, q: P2, y: number, fn: (len: number) => void) {
  const dx = q[0] - p[0], dz = q[1] - p[1];
  k.at((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), () => fn(Math.hypot(dx, dz)));
}
const gothic = (x: number, y: number, w: number, h: number, lit: boolean, cols = 2, rows = 5): Opening =>
  ({ x, y, w, h, shape: 'pointed', depth: 0.5, fill: lit ? 'window-lit' : 'glass', bars: [cols, rows], barColor: TR, barW: 0.09, tracery: true, frame: 0.16, frameMat: 'brick', frameColor: 0x70483c });
/** Steunbeer met twee versnijdingen, tegen muur in vlak z=0. */
function buttress(k: Kit, x: number, h: number, d = 1.6, w = 1.0) {
  k.box('brick', x, 0, d / 2, w, h * 0.55, d, BR);
  k.box('brick', x, h * 0.55, d * 0.33, w, h * 0.3, d * 0.66, BR);
  for (const [y, z0, z1] of [[h * 0.55, d * 0.66, d], [h * 0.85, 0, d * 0.66]]) {
    const a = x - w / 2 - 0.06, b = x + w / 2 + 0.06, r = (z1 - z0) * 0.9;
    k.quad('snow', [a, y, z1 + 0.06], [b, y, z1 + 0.06], [b, y + r, z0], [a, y + r, z0]);
    k.tri('snow', [a, y, z0], [a, y, z1 + 0.06], [a, y + r, z0]); k.tri('snow', [b, y, z1 + 0.06], [b, y, z0], [b, y + r, z0]);
  }
}
function eaves(k: Kit, p: P2, q: P2, y: number) { seg(k, p, q, y, len => { k.box('stone', 0, -0.45, 0.12, len + 0.3, 0.45, 0.4, ST); }); }
/** Dakkapelletje met spits. */
function dormer(k: Kit, x: number, y: number, z: number, rot: number) {
  k.at(x, y, z, rot, () => {
    k.box('plain', 0, 0, 0, 0.8, 1.0, 1.4, 0x3f4753); k.box('plain', 0, 0.15, 0.71, 0.5, 0.7, 0.03, 0x20262e);
    k.loft('roof', [{ y: 1, pts: rect(0, 0, 1.1, 1.6) }, { y: 2.3, pts: rect(0, -0.2, 0.05, 0.1) }], SL);
    k.loft('snow', [{ y: 1.06, pts: rect(0, 0, 1.0, 1.5) }, { y: 1.6, pts: rect(0, -0.05, 0.7, 0.98) }, { y: 1.75, pts: rect(0, -0.1, 0.42, 0.6) }], undefined, true);
  });
}

function tower(k: Kit) {
  const top = 41.0, R = TR_;
  k.loft('brick', [{ y: -1, pts: rect(0, 0, 2 * R + 0.5, 2 * R + 0.5) }, { y: 1.3, pts: rect(0, 0, 2 * R + 0.5, 2 * R + 0.5) }], BR, true);
  sides(k, rect(0, 0, 2 * R, 2 * R), 0, (len, f) => { // 0 zuid, 1 oost, 2 noord, 3 west
    const o: Opening[] = [], pair = (y: number, w: number, h: number, dx: number, fill: Opening['fill']) => { for (const s of [-1, 1]) o.push({ x: s * dx, y, w, h, shape: 'round', depth: 0.45, fill, fillColor: 0x5b3a30, frame: 0.18, frameMat: 'brick', frameColor: 0x70483c }); };
    pair(32.2, 1.25, 5.2, 1.35, 'louvre');
    if (f !== 1) { pair(23.5, 0.95, 3.4, 1.35, 'louvre'); pair(15.5, 0.95, 3.2, 1.35, 'blind'); }
    if (f === 3) o.push({ x: 0, y: 0, w: 2.6, h: 5.2, shape: 'round', depth: 0.8, fill: 'door', fillColor: 0x4b3022 });
    k.rectWall('brick', len, top, o, BT);
    for (const y of [13.2, 21.6, 30]) k.box('stone', 0, y, 0.06, len, 0.35, 0.28, ST, 0.06);
    if (f === 3) { // geel barokportaal
      for (const s of [-1, 1]) k.column('stone', s * 1.95, 0.3, 0.5, 0.3, 5.0, YE, 10);
      k.box('stone', 0, 5.3, 0.45, 5.2, 0.7, 1.1, YE, 0.1);
      k.at(0, 6.0, 0.35, 0, () => { k.plate('stone', [[-2.4, 0], [2.4, 0], [1.6, 0.9], [0.8, 1.3], [0.6, 2.2], [0, 2.7], [-0.6, 2.2], [-0.8, 1.3], [-1.6, 0.9]], -0.3, 0.2, YE); k.box('plain', 0, 0.4, 0.22, 0.9, 1.1, 0.1, RED); });
      for (let i = 0; i < 2; i++) k.box('stone', 0, -0.2, 0.9 + (1 - i) * 0.4, 4.6, 0.2 + i * 0.2, 0.9, ST, 0.03);
    }
  });
  // hoekpilasters in blokverband over de volle hoogte
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = R - 0.72, n = 34;
    k.box('brick', sx * c, 0, sz * c, 1.75, top, 1.75, BR);
    for (let i = 0; i < n; i++) k.box('stone', sx * c, 1.4 + i * (top - 2) / n, sz * c, 1.98, (top - 2) / n * 0.62, 1.98, i % 2 ? 0xa98a72 : 0x9f7d68); }
  let y = cornice(k, 'stone', g => rect(0, 0, 2 * (R + g), 2 * (R + g)), top - 0.3, [[0.25, 0.35], [0.5, 0.3], [0.8, 0.35]], ST, 0.16);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = (g: number) => ngon(4, g, sx * (R + 0.05), sz * (R + 0.05)); // donkere hoekpinakels
    k.loft('stone', [{ y, pts: p(0.5) }, { y: y + 0.9, pts: p(0.5) }, { y: y + 1.0, pts: p(0.62) }, { y: y + 1.2, pts: p(0.3) }, { y: y + 3.1, pts: p(0.08) }], 0x837c70, true); k.snowBox(sx * (R + 0.05), y + 1.0, sz * (R + 0.05), 1.2, 0.16, 1.2); }

  // taps toelopend achtkant met klok, blauwe leien en gele ribben
  const r0 = 4.95, r1 = 4.05, y0 = y, y1 = 51.3, h = y1 - y0, tilt = Math.atan2(r0 - r1, h);
  k.loft('plain', [{ y: y0, pts: ngon(8, r0 + 0.25) }, { y: y0 + 0.5, pts: ngon(8, r0 + 0.22) }], YE, true);
  k.loft('roof', [{ y: y0, pts: ngon(8, r0) }, { y: y1, pts: ngon(8, r1) }], BL);
  sides(k, ngon(8, r0), y0, (_l, f) => k.with(new THREE.Matrix4().makeRotationX(-tilt), () => {
    const P = (x: number, yy: number, w: number, hh: number, z: number, c: number) => k.box('plain', x, yy, z, w, hh, 0.1, c);
    // luik met boog, twee vensters, en op de vier hoofdzijden een klok
    P(0, 0.75, 1.3, 2.0, 0.04, YE); k.plate('plain', [[-0.45, 0.9], [0.45, 0.9], [0.45, 2.1], [0.32, 2.42], [0, 2.55], [-0.32, 2.42], [-0.45, 2.1]], 0.08, 0.13, RED);
    for (const s of [-1, 1]) { P(s * 0.62, 3.35, 1.0, 1.55, 0.04, YE); k.box(f % 2 ? 'glass' : 'window-lit', s * 0.62, 3.5, 0.08, 0.72, 1.25, 0.06); P(s * 0.62, 3.5, 0.07, 1.25, 0.09, YE); P(s * 0.62, 4.1, 0.72, 0.07, 0.09, YE); }
    if (f % 2 === 0) k.at(0, 0, 0.12, 0, () => clock(k, 0, 6.75, 1.38, GOLD, GOLD, NAVY)); else P(0, 5.6, 1.1, 1.7, 0.03, 0x6d7c93);
  }));
  const ribs = (ra: number, ya: number, rb: number, yb: number, w: number, c = YE) => ngon(8, ra).forEach((p, i) => { const q = ngon(8, rb)[i]; tube(k, 'plain', [[p[0], ya, p[1]], [q[0], yb, q[1]]], w, c); });
  ribs(r0, y0, r1, y1, 0.3);
  y = cornice(k, 'plain', g => ngon(8, r1 + g), y1, [[0.2, 0.22], [0.5, 0.2]], YE, 0.12);
  // gebogen dakje
  const bell: P2[] = [[4.2, y], [3.95, y + 1.1], [3.6, y + 2.1], [3.3, y + 2.9]];
  k.loft('roof', bell.map(([r, yy]) => ({ y: yy, pts: ngon(8, r) })), BL);
  for (let i = 0; i < 3; i++) ribs(bell[i][0], bell[i][1], bell[i + 1][0], bell[i + 1][1], 0.24);
  k.loft('snow', [{ y: y + 0.02, pts: ngon(8, 4.3) }, { y: y + 0.4, pts: ngon(8, 4.17) }, { y: y + 0.45, pts: ngon(8, 4.05) }]);
  y = bell[3][1];
  // twee open lantaarns
  const lantern = (r: number, yb: number, hh: number, ow: number) => {
    k.cap('plain', ngon(8, r + 0.1), yb, YD);
    sides(k, ngon(8, r), yb, len => { arcade(k, 'plain', len, hh, [{ x: 0, y: 0.02, w: ow, h: hh - 0.5, shape: 'round' }], 0.3, YE); k.box('plain', len / 2, 0, 0, 0.42, hh, 0.36, YE); });
    balustrade(k, 'plain', ngon(8, r - 0.12), yb, 0.95, YE, 0.34, false, true);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; k.box('plain', Math.sin(a) * 0.5, yb + 0.3 + i * hh / 8, Math.cos(a) * 0.5, 0.9, 0.12, 0.35, 0x3a3f48); }
    k.lathe('plain', 0, 0, [[0.16, yb], [0.16, yb + hh]], 6, 0x3a3f48);
    return cornice(k, 'plain', g => ngon(8, r + g), yb + hh, [[0.12, 0.2], [0.38, 0.2], [0.5, 0.14]], YE, 0.1);
  };
  y = lantern(3.2, y, 5.3, 2.0);
  balustrade(k, 'plain', ngon(8, 3.5), y, 1.05, YE, 0.36, false, true);
  ribs(3.3, y, 2.45, y + 1.9, 0.18, YD); k.loft('roof', [{ y, pts: ngon(8, 3.0) }, { y: y + 0.7, pts: ngon(8, 2.4) }], BL);
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) tube(k, 'plain', [[sx * 2.4, y + 0.5, sz * 2.4], [sx * 4.1, y + 5.2, sz * 4.1]], 0.06, 0xe8e4da); // vlaggenstokken
  y = lantern(2.3, y + 0.7, 4.9, 1.45);
  // holle spits
  const sp: P2[] = [[2.6, y], [1.85, y + 0.6], [1.3, y + 1.5], [0.95, y + 2.6], [0.75, y + 3.7]];
  k.loft('roof', sp.map(([r, yy]) => ({ y: yy, pts: ngon(8, r) })), BL);
  for (let i = 0; i < 4; i++) ribs(sp[i][0], sp[i][1], sp[i + 1][0], sp[i + 1][1], 0.12);
  k.loft('snow', [{ y: y + 0.05, pts: ngon(8, 2.66) }, { y: y + 0.42, pts: ngon(8, 2.22) }, { y: y + 0.5, pts: ngon(8, 2.0) }]);
  y += 3.7;
  k.loft('plain', [{ y, pts: ngon(8, 0.95) }, { y: y + 0.3, pts: ngon(8, 0.95) }], YE, true, true);
  k.lathe('metal', 0, 0, [[0.5, y + 0.3], [0.28, y + 0.8], [0.12, y + 1.1], [0.38, y + 1.45], [0.12, y + 1.8], [0.24, y + 2.1], [0.06, y + 2.35], [0.05, y + 3.9]], 8, GOLD);
  const cock: P2[] = [[-0.75, 0.45], [-0.6, 0.15], [-0.15, 0], [0.25, 0.05], [0.42, 0.4], [0.45, 0.72], [0.68, 0.76], [0.45, 0.98], [0.28, 0.9], [0.18, 0.5], [-0.2, 0.42], [-0.45, 0.95], [-0.85, 0.85]];
  k.at(0, y + 3.7, 0, 0.5, () => k.plate('metal', cock.map(([a, b]): P2 => [a * 1.2, b * 1.2]), -0.04, 0.04, GOLD, [], true));
}

export function buildAakerk(quality: 'low' | 'high') {
  const k = new Kit(quality);
  k.at(TX, 0, TZ, 0, () => tower(k));
  const NW = CZ - 5.4, SW = CZ + 5.4, EAVE = 26, RIDGE = 34.2;

  // ---- zijbeuken van het schip (zadelloos lessenaarsdak) ----
  for (const s of [1, -1] as const) {
    const out = s > 0 ? 14.2 : -15.9, inn = s > 0 ? SW : NW, x0 = -31.8, x1 = -5.6;
    const a: P2 = s > 0 ? [x0, out] : [x1, out], b: P2 = s > 0 ? [x1, out] : [x0, out];
    seg(k, a, b, 0, len => { const o = [-1, 0, 1].map(i => gothic(i * 8.6, 3.2, 3.5, 8.6, i === 0, 3, 5));
      if (s > 0) o.push({ x: -11.6, y: 0, w: 1.3, h: 2.4, shape: 'round', depth: 0.3, fill: 'door', fillColor: 0x26402f });
      k.rectWall('brick', len, 13, o, BR); for (const x of [-12.6, -4.3, 4.3, 12.6]) buttress(k, x, 11.8, 1.7);
      k.box('stone', 0, 2.6, 0.03, len, 0.22, 0.16, ST, 0.04); });
    eaves(k, a, b, 13);
    // kopse westmuur
    const w: P2[] = s > 0 ? [[x0, SW], [x0, out]] : [[x0, out], [x0, NW]];
    seg(k, w[0], w[1], 0, len => k.wall('brick', s > 0 ? [[-len / 2, 0], [len / 2, 0], [len / 2, 13], [-len / 2, 19.2]] : [[-len / 2, 0], [len / 2, 0], [len / 2, 19.2], [-len / 2, 13]], [gothic(0, 4, 2.6, 7.5, false, 2, 5)], BR));
    const e: P3[] = [[x0 - 0.2, 13, out + s * 0.35], [x1, 13, out + s * 0.35], [x1, 19.3, inn], [x0 - 0.2, 19.3, inn]];
    k.roofFace(s > 0 ? e : [e[1], e[0], e[3], e[2]], SL);
    for (const x of [-24.5, -16, -10]) dormer(k, x, 15.2, out - s * 4, s > 0 ? 0 : Math.PI);
    // lichtbeuk
    const c: P2[] = s > 0 ? [[-21.8, SW], [-5.6, SW]] : [[-5.6, NW], [-21.8, NW]];
    seg(k, c[0], c[1], 18.6, len => k.rectWall('brick', len, EAVE - 18.6, [-5.4, 0, 5.4].map((x, i) => gothic(x, 1.4, 1.9, 5.0, i === 1, 2, 4)), BR)); eaves(k, c[0], c[1], EAVE);
  }
  // schipdak
  const SO = 0.3;
  k.roofFace([[-22, EAVE, SW + SO], [-3, EAVE, SW + SO], [-0.3, RIDGE, CZ], [-22, RIDGE, CZ]], SL); k.roofFace([[-3, EAVE, NW - SO], [-22, EAVE, NW - SO], [-22, RIDGE, CZ], [-0.3, RIDGE, CZ]], SL);

  // ---- dwarsschip ----
  const tx0 = -5.9, tx1 = 5.1, tz0 = -16.7, tz1 = 14.7, tc = -0.4;
  sides(k, [[tx0, tz1], [tx1, tz1], [tx1, tz0], [tx0, tz0]], 0, (len, f) => {
    const end = f % 2 === 0;
    const o: Opening[] = end ? [gothic(0, 7, 4.2, 15.5, f === 0, 3, 8)]
      : [-1, 1].map(s => ({ x: s * (f === 1 ? 11.2 : 11.0), y: 15, w: 4.2, h: 8.6, shape: 'pointed' as const, depth: 0.45, fill: 'blind' as const, fillColor: 0x70483c, sill: false }));
    if (end) o.push({ x: 0, y: 0, w: 2.4, h: 4.0, shape: 'segment', depth: 0.6, fill: 'door', fillColor: 0x4b3022, frame: 0.3, frameColor: ST });
    k.rectWall('brick', len, EAVE, o, BR);
    k.box('stone', 0, EAVE - 0.45, 0.12, len + 0.4, 0.45, 0.4, ST);
    if (end) { for (const s of [-1, 1]) buttress(k, s * (len / 2 - 0.55), 22, 1.8, 1.1); k.box('stone', 0, 5.6, 0.04, len, 0.25, 0.2, ST, 0.05); }
  });
  { const a = tx0 - 0.3, b = tx1 + 0.3, n = tz0 - 0.3, z = tz1 + 0.3, hz = 3.7, R = RIDGE + 0.05;
    k.roofFace([[a, EAVE, z], [b, EAVE, z], [tc, R, z - hz]], SL); k.roofFace([[b, EAVE, n], [a, EAVE, n], [tc, R, n + hz]], SL);
    k.roofFace([[b, EAVE, z], [b, EAVE, n], [tc, R, n + hz], [tc, R, z - hz]], SL); k.roofFace([[a, EAVE, n], [a, EAVE, z], [tc, R, z - hz], [tc, R, n + hz]], SL);
    for (const [zz, y] of [[11, 28], [8, 30], [-9, 28.2], [-12, 29.8]]) { dormer(k, tc + (RIDGE - y) * 0.7 + 0.2, y - 0.3, zz, Math.PI / 2); dormer(k, tc - (RIDGE - y) * 0.7 - 0.2, y - 0.3, zz, -Math.PI / 2); }
    k.lathe('metal', tc, z - hz, [[0.12, R], [0.22, R + 0.4], [0.05, R + 0.7], [0.04, R + 2]], 6, GOLD); k.lathe('metal', tc, n + hz, [[0.12, R], [0.22, R + 0.4], [0.05, R + 0.7], [0.04, R + 2]], 6, GOLD); }

  // ---- koor met kooromgang ----
  const hc: P2[] = [[5, SW], [23.2, SW], [27.2, SW - 3.1], [28.7, CZ], [27.2, NW + 3.1], [23.2, NW], [5, NW]];
  hc.slice(0, -1).forEach((p, i) => { const q = hc[i + 1];
    seg(k, p, q, 17, len => { const long = len > 10, xs = long ? [-6.6, -2.2, 2.2, 6.6] : [0];
      k.rectWall('brick', len, EAVE - 17, xs.map((x, j) => gothic(x, 2.6, long ? 1.8 : 1.6, 5.6, (i * 3 + j) % 4 === 1, 2, 4)), BR);
      for (const x of long ? [-4.4, 0, 4.4, 8.9] : [len / 2]) k.box('brick', x, 0, 0.12, 0.6, EAVE - 17.6, 0.4, BR, 0.05); });
    eaves(k, p, q, EAVE); });
  const o = (p: P2): P3 => { const l = p[0] > 23.3 ? 1.06 : 1; return [23.2 + (p[0] - 23.2) * l + (p[0] === 5 ? -3 : 0), EAVE, CZ + (p[1] - CZ) * 1.055]; }, apex: P3 = [23.0, RIDGE, CZ];
  k.roofFace([o(hc[0]), o(hc[1]), apex, [-0.3, RIDGE, CZ]], SL); k.roofFace([o(hc[5]), o(hc[6]), [-0.3, RIDGE, CZ], apex], SL);
  for (let i = 1; i < 5; i++) k.roofFace([o(hc[i]), o(hc[i + 1]), apex], SL, 0.16, 0.25);
  k.lathe('metal', 23, CZ, [[0.15, RIDGE], [0.3, RIDGE + 0.5], [0.06, RIDGE + 0.9], [0.05, RIDGE + 3]], 6, GOLD);
  for (const s of [1, -1]) for (const x of [9.5, 14.5, 19.5]) dormer(k, x, 27.6, CZ + s * 3.9, s > 0 ? 0 : Math.PI);
  dormer(k, 26.0, 27.4, CZ + 1.6, Math.PI / 2 - 0.5); dormer(k, 26.0, 27.4, CZ - 1.6, Math.PI / 2 + 0.5);

  const am: P2[] = [[5, 11.4], [24.9, 11.4], [29.6, 7.5], [32.5, 2.2], [32.5, -3.9], [29.8, -9.3], [24.8, -12.5], [5, -12.5]];
  am.slice(0, -1).forEach((p, i) => { const q = am[i + 1];
    seg(k, p, q, 0, len => { const long = len > 10, xs = long ? [-6.8, -1.2, 4.2] : [0];
      k.rectWall('brick', len, 12.8, xs.map((x, j) => gothic(x, i === 0 ? 6.8 : 4.4, 3.0, i === 0 ? 4.8 : 7.0, (i + j) % 3 === 0, 3, 4)), BR);
      for (const x of long ? [-4, 1.5, 7, len / 2] : [len / 2]) buttress(k, x, 11.4, 1.3, 0.85);
      k.box('stone', 0, 3.8, 0.03, len, 0.22, 0.16, ST, 0.04); });
    eaves(k, p, q, 12.8); });
  const ip: P2[] = [[5, SW], [23.2, SW], [27.2, SW - 3.1], [28.7, CZ + 0.9], [28.7, CZ - 0.9], [27.2, NW + 3.1], [23.2, NW], [5, NW]];
  for (let i = 0; i < 7; i++) { const g = (p: P2): P3 => [p[0] + (p[0] > 24 ? (p[0] - 23) * 0.035 : 0), 12.8, p[1] * 1.03], t = (p: P2): P3 => [p[0], 18.2, p[1]];
    k.roofFace([g(am[i]), g(am[i + 1]), t(ip[i + 1]), t(ip[i])], SL, 0.16, 0.28); }
  for (const s of [1, -1]) for (const x of [10, 17]) dormer(k, x, 14.6, s > 0 ? 9 : -9.8, s > 0 ? 0 : Math.PI);
  dormer(k, 29.4, 14.5, 2.8, 1.2); dormer(k, 29.4, 14.5, -4.6, 1.95);

  // ---- lage aanbouwen: sacristie noord, consistorie en portaal zuid ----
  const low = (x: number, z: number, w: number, d: number, h: number, ridge: number, dir: number, n: number) => {
    sides(k, rect(x, z, w, d), 0, (len, f) => k.rectWall('brick', len, h, f === dir ? Array.from({ length: n }, (_, i): Opening => ({ x: (i - (n - 1) / 2) * (len / n), y: 1.3, w: 1.3, h: 2.6, fill: i % 2 ? 'glass' : 'window-lit', bars: [2, 4], barColor: 0xf0eee6, frame: 0.12, frameMat: 'plain', frameColor: 0xf0eee6 })) : [], 0x7e4c3e));
    k.box('plain', x, h - 0.3, z, w + 0.6, 0.35, d + 0.6, 0xe8e3d4); k.hipRoof(x, h + 0.05, z, w, d, ridge, Math.max(0.5, w - d), SL); };
  low(9.5, -15.5, 8.8, 6.0, 4.4, 2.6, 2, 3); low(17.6, 13.2, 14.2, 3.8, 4.0, 2.2, 0, 5);
  low(7.4, 14.9, 6.1, 7.0, 8.2, 2.6, 0, 2);
  return k.finish('aakerk');
}
export const aakerk: Landmark = {
  id: 'aakerk', name: 'Der Aa-kerk', replaces: ['0014100010932088'], position: [-0.14, 4.1, 64.85], rotationY: 0.3281,
  build: ({ quality }) => buildAakerk(quality),
};
