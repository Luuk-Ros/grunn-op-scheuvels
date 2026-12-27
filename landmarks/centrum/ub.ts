// Universiteitsbibliotheek Groningen (Tauber, 1987): zandkleurige baksteen, donkere erkers, zaagtanddaken.
// Model: +x oost langs de voorgevel, -z is de voorgevel aan de Broerstraat. Nokken en goten uit AHN.
import { Kit, rng, type Opening, type P2, type P3 } from './kit';
import * as THREE from 'three';
import type { Landmark } from './types';

const BR = 0xc09a7a, MET = 0x343b43, GRN = 0x263733, WHT = 0xe6e4dc, CON = 0xbdb6a8, RED = 0xb3202a;
const EAVE = 16, BAY = 7.6;

// 5x7 lettertje voor het gevelopschrift
const FONT: Record<string, string> = { U: '1000110001100011000110001100010111 0', n: '0000000000101101100110001100011000 1', i: '0010000000011000010000100001000111 0', v: '0000000000100011000110001010100010 0', e: '0000000000011101000111111100000111 0', r: '0000000000101101100110000100001000 0', s: '0000000000011111000001110000011111 0', t: '0100001000111100100001000010010011 0', b: '1000010000101101100110001100011111 0', l: '0110000100001000010000100001000111 0', o: '0000000000011101000110001100010111 0', h: '1000010000101101100110001100011000 1', k: '1000010000100101010011000101001001 0' };
function sign(k: Kit, text: string, x: number, y: number, z: number, h: number) {
  const p = h / 7; let cx = x;
  for (const ch of text) { const g = FONT[ch].replace(' ', '');
    for (let r = 0; r < 7; r++) { let c = 0; while (c < 5) { if (g[r * 5 + c] !== '1') { c++; continue; } let e = c; while (e < 5 && g[r * 5 + e] === '1') e++; // doorlopende pixels samen
      const x0 = cx + c * p, x1 = cx + e * p, y0 = y + (6 - r) * p; k.quad('plain', [x0, y0, z], [x1, y0, z], [x1, y0 + p, z], [x0, y0 + p, z], RED); c = e; } }
    cx += p * (ch === 'i' || ch === 'l' ? 5 : 6); }
}

export function buildUb(quality: 'low' | 'high') {
  const k = new Kit(quality), rnd = rng(1987);
  const lit = (p = 0.55) => (rnd() < p ? 'window-lit' : 'glass') as 'window-lit' | 'glass';
  const pane = (x: number, y: number, w: number, h: number): Opening => ({ x, y, w, h, depth: 0.2, fill: lit(), bars: [1, 1], barColor: WHT, barW: 0.09, sill: true, frameColor: CON });
  /** Baksteenvak: smalle en brede ramen door elkaar, met lichte latei. */
  const combos: [number, number][][] = [[[-2.7, 1.35], [-0.8, 1.35], [1.0, 0.75], [2.0, 0.6], [2.9, 0.6]], [[-2.8, 0.7], [-1.5, 1.35], [0.3, 1.35], [1.7, 0.7], [2.8, 0.7]], [[-2.4, 1.4], [-0.9, 0.65], [1.0, 0.7], [2.5, 1.4]]];
  const bay = (cx: number, floors: number[], pick: number): Opening[] => floors.flatMap((y, f) => combos[(pick + f) % 3].map(([x, w]) => pane(cx + x, y, w, 2.35)));
  const lintels = (o: Opening[]) => o.forEach(q => k.box('plain', q.x, q.y + q.h, 0.03, q.w + 0.12, 0.16, 0.08, WHT));
  const brick = (len: number, y0: number, y1: number, o: Opening[]) => { k.wall('brick', [[-len / 2, y0], [len / 2, y0], [len / 2, y1], [-len / 2, y1]], o, BR); lintels(o); };
  /** Donkere kozijnpui die uit de gevel steekt. */
  const curtain = (cx: number, w: number, y0: number, y1: number, cols: number, rws: number, out: number, p: number) => {
    k.at(cx, 0, 0, 0, () => {
      const cw = w / cols, rh = (y1 - y0) / rws;
      for (let c = 0; c < cols; c++) for (let r = 0; r < rws; r++) { const a = -w / 2 + c * cw, b = y0 + r * rh; k.quad(lit(p), [a, b, out], [a + cw, b, out], [a + cw, b + rh, out], [a, b + rh, out]); }
      for (let c = 0; c <= cols; c++) k.box('plain', -w / 2 + c * cw, y0, out, 0.13, y1 - y0, 0.24, GRN);
      for (let r = 0; r <= rws; r++) k.box('plain', 0, y0 + r * rh - 0.08, out, w + 0.1, 0.16, 0.18, GRN, r === 0 ? 0.05 : 0);
      if (out > 0.1) { for (const s of [-1, 1]) k.box('plain', s * w / 2, y0, out / 2, 0.12, y1 - y0, out, GRN); k.box('plain', 0, y0 - 0.2, out / 2, w + 0.12, 0.2, out + 0.1, GRN); }
    });
  };
  const pipe = (x: number) => k.box('plain', x, 4.6, 0.1, 0.13, EAVE - 4.6, 0.13, 0x22272b);
  /** Glaspui op de begane grond tussen gemetselde penanten. */
  const shop = (len: number, n: number, door = -1) => { const u = len / n;
    for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * u; k.box('brick', x - u / 2 + 0.45, 0, -0.3, 0.9, 4.4, 0.7, BR);
      k.at(0, 0, -0.45, 0, () => curtain(x + 0.45, u - 0.9, 0.15, 4.3, Math.max(2, Math.round(u / 1.5)), i === door ? 1 : 2, 0, 0.85)); }
    k.box('brick', len / 2 - 0.25, 0, -0.3, 0.5, 4.4, 0.7, BR);
    k.quad('plain', [-len / 2, -1.5, 0.06], [len / 2, -1.5, 0.06], [len / 2, 0.15, 0.06], [-len / 2, 0.15, 0.06], 0x6b6a66); };
  const fascia = (len: number, out: number, y0 = 15, y1 = 16.3) => { k.box('plain', 0, y0, out / 2, len, y1 - y0, out, MET); if (k.quality === 'high') for (let x = -len / 2; x <= len / 2; x += 0.75) k.box('plain', x, y0, out + 0.02, 0.05, y1 - y0, 0.05, 0x454d56); };

  // ---- voorgevel (noord); in dit stelsel loopt x van oost (-32,2) naar west (+30,6)
  k.at(0, 0, -23.5, Math.PI, () => {
    k.at(-0.8, 0, 0, 0, () => shop(62.8, 9, 2));
    const o: Opening[] = [pane(-28.2, 9.0, 1.6, 2.5), pane(-26.6, 9.0, 0.7, 2.5), ...[-31, -29.4, -28.1, -26.4].map((x, i) => pane(x, 5.7, i === 1 ? 0.7 : 1.15, 2.5))];
    const bays = [0, 1, 2].map(i => -24.6 + (i + 0.5) * BAY), west = [0, 1].map(i => 14.6 + (i + 0.5) * BAY);
    bays.forEach((c, i) => o.push(...bay(c, [5.7, 9.0], i))); west.forEach((c, i) => o.push(...bay(c, [5.7, 9.0], i + 1)));
    k.wall('brick', [[-32.2, 4.4], [30.6, 4.4], [30.6, EAVE], [-32.2, EAVE]], o, BR); lintels(o);
    for (const c of [...bays, ...west]) { curtain(c, BAY - 0.5, 12.3, 15, 7, 1, 0.75, 0.6); pipe(c - BAY / 2); }
    // tweemaal een glazen erker over drie verdiepingen
    for (const c of [2.0, 10.6]) curtain(c, 7.6, 5.0, 15, 8, 3, 0.95, 0.55);
    k.at(-0.8, 0, 0, 0, () => fascia(62.8, 0.55)); k.at(3.0, 0, 0, 0, () => fascia(55.2, 1.1));
    // luifel met opschrift bij de ingang
    k.box('plain', -16.5, 4.35, 0.8, 31.4, 0.35, 2.0, MET, 0.12);
    sign(k, 'Universiteitsbibliotheek', -25.2, 4.95, 0.2, 1.08);
    for (const x of [-15.7, -13.2]) { k.lathe('plain', x, 0.9, [[1.05, 0.05], [1.05, 0.35]], 14, MET); k.lathe('plain', x, 0.9, [[1.1, 3.0], [1.1, 3.4], [0, 3.45]], 14, MET); k.lathe('window-lit', x, 0.9, [[1.0, 0.35], [1.0, 3.0]], 14); for (let a = 0; a < 6; a++) k.box('plain', x + Math.sin(a) * 1.03, 0.35, 0.9 + Math.cos(a) * 1.03, 0.09, 2.7, 0.09, MET); }
  });

  // ---- oostgevel; x loopt hier van zuid (-14,9) naar noord (+23,5)
  k.at(32.2, 0, 0, Math.PI / 2, () => {
    k.at(4.3, 0, 0, 0, () => shop(38.4, 6));
    const o: Opening[] = [pane(18.6, 5.7, 1.7, 2.5), pane(20.1, 5.7, 0.7, 2.5), pane(17, 9, 0.75, 2.5), pane(18.6, 9, 1.0, 2.5), pane(18.9, 12.4, 1.0, 2.2), pane(21, 12.4, 0.9, 2.2)];
    for (const y of [5.7, 9, 12.3]) o.push(pane(10.3, y, 1.3, 2.4), pane(12.1, y, 0.65, 2.4), pane(13.6, y, 0.8, 2.4));
    for (const [i, c] of [-11, -3.6].entries()) o.push(...bay(c, [5.7, 9.0], i));
    k.wall('brick', [[-14.9, 4.4], [23.5, 4.4], [23.5, EAVE], [-14.9, EAVE]], o, BR); lintels(o);
    for (const c of [-11, -3.6]) curtain(c, 6.8, 12.3, 15, 6, 1, 0.7, 0.6);
    curtain(4.8, 6.0, 4.8, 15, 6, 4, 0.9, 0.55); pipe(15.2); pipe(8.6);
    k.at(0.15, 0, 0, 0, () => fascia(30.1, 0.9));
    // met zink beklede topgevel op de noordoosthoek
    const gable: P2[] = [[14.6, 15.0], [24.4, 15.0], [24.4, 16.2], [23.2, 17.0], [19.5, 22.0], [15.8, 17.0], [14.6, 16.2]];
    const gw: P2[] = [[18.4, 15.6], [20.6, 15.6], [20.6, 19.0], [19.5, 20.0], [18.4, 19.0]];
    k.plate('plain', gable, 0, 0.35, MET, [gw]); k.face('window-lit', gw, [], 0.12); k.box('plain', 19.5, 15.6, 0.2, 0.1, 4.2, 0.1, GRN); k.box('plain', 19.5, 17.4, 0.2, 2.2, 0.1, 0.1, GRN);
    for (const s of [-1, 1]) { k.box('glass', 19.5 + s * 1.9, 15.6, 0.33, 1.0, 1.9, 0.08); for (let i = 0; i < 6; i++) k.box('plain', 19.5 + s * 1.9, 15.65 + i * 0.31, 0.38, 1.0, 0.1, 0.08, 0x59626b); }
  });
  // lage tuinmuur met fietsenkelder, BAG-uitbouw van 1,7 m
  k.box('brick', 33.05, 0, -9.5, 1.7, 3.6, 11.4, BR, 0.15);

  // ---- zuid en west: zelfde baksteen, rustiger ramen
  const plainSide = (x: number, z: number, rot: number, len: number, y0 = 0, y1 = EAVE) => k.at(x, 0, z, rot, () => {
    const n = Math.floor(len / 3.2), o: Opening[] = [];
    for (const y of [1.6, 5.7, 9, 12.3]) if (y > y0 && y + 2.6 < y1) for (let i = 0; i < n; i++) o.push(pane((i - (n - 1) / 2) * (len / n), y, i % 3 === 1 ? 0.7 : 1.3, 2.3));
    brick(len, y0 ? y0 : -1.5, y1, o); if (y1 === EAVE) fascia(len, 0.4); });
  plainSide(26.8, 23.65, Math.PI / 2, 17.5); plainSide(14.3, 32.4, 0, 25); plainSide(1.8, 23.65, -Math.PI / 2, 17.5); plainSide(29.5, 14.9, 0, 5.4);
  plainSide(-12.75, 14.9, 0, 29.1);
  // westelijke aanbouw, plat dak op 16 en 18 m, en het lage deel op 8 m
  const flat = (x0: number, x1: number, z0: number, z1: number, h: number) => { const w = x1 - x0, d = z1 - z0; k.box('plain', (x0 + x1) / 2, h - 0.4, (z0 + z1) / 2, w + 0.3, 0.55, d + 0.3, MET, 0.18); };
  plainSide(-35.45, -21.9, Math.PI, 9.7); plainSide(-40.3, -13.4, -Math.PI / 2, 17); plainSide(-37.3, 11, -Math.PI / 2, 13, 0, 18); plainSide(-32.3, 17.4, 0, 10, 0, 18); plainSide(-27.3, 16.15, Math.PI / 2, 2.5, 0, 18);
  plainSide(-44.8, 6.5, -Math.PI / 2, 22.4, 0, 8.2); plainSide(-41, 17.6, 0, 7.5, 0, 8.2); plainSide(-42.6, -5, Math.PI, 4.8, 0, 8.2);
  flat(-40.3, -30.6, -22, 6, 16); flat(-37.3, -23, 4.6, 17.4, 18); flat(-44.8, -37.3, -5, 17.6, 8.2);

  // ---- daken: zaagtand van zadeldaken, nok oost-west
  const S = 0x4a4f57;
  const ridge = (x0: number, x1: number, z: number, y: number, hs: number, ys: number, hn: number, yn: number) => { // naar zuid zakt hij tot ys, naar noord tot yn
    k.roofFace([[x0, ys, z + hs], [x1, ys, z + hs], [x1, y, z], [x0, y, z]], S, 0.14, 0.45); k.roofFace([[x1, yn, z - hn], [x0, yn, z - hn], [x0, y, z], [x1, y, z]], S, 0.14, 0.45);
    k.tri('plain', [x0, yn, z - hn], [x0, ys, z + hs], [x0, y, z], MET); k.tri('plain', [x1, ys, z + hs], [x1, yn, z - hn], [x1, y, z], MET); };
  ridge(-30.6, 32.4, -19.5, 21.7, 3.0, 18.4, 5.1, 16.2);
  ridge(-30.6, 26, -13.4, 22.6, 3.6, 18.6, 3.1, 18.4); ridge(-30.6, 26, -5.9, 22.6, 4.2, 18.6, 3.9, 18.6);
  ridge(-23.5, 26, 2.1, 22.6, 4.3, 18.6, 3.8, 18.6); ridge(-23.5, 26, 10.3, 22.3, 4.6, EAVE, 3.9, 18.6);
  ridge(1.6, 26.8, 18.6, 22.3, 4, 18.6, 4, 18.2); ridge(1.6, 26.8, 26.2, 22.3, 6.4, 16, 3.6, 18.6);
  // blinde wand onder de zaagtand (binnen de schilddaken)
  k.box('plain', -27, EAVE - 1, -9, 7, 2.6, 26, MET); k.box('plain', 0, EAVE - 1, -4, 52, 2.6, 36, MET);
  k.box('plain', 14.2, EAVE - 1, 23.6, 24.6, 2.4, 17, MET);
  // oostvleugel met nok noord-zuid
  k.roofFace([[33.2, 16.2, 14.9], [33.2, 16.2, -15.6], [28.8, 21.2, -15.6], [28.8, 21.2, 14.9]], S, 0.14, 0.45);
  k.roofFace([[24.4, 19.6, -15.6], [24.4, 19.6, 14.9], [28.8, 21.2, 14.9], [28.8, 21.2, -15.6]], S, 0.14, 0.45);
  k.at(0, 0, 14.9, 0, () => k.face('plain', [[24.4, 16], [33.2, 16.2], [28.8, 21.2], [24.4, 19.6]], [], 0, MET));
  k.at(18, 0, 7, 0, () => k.box('plain', 0, 19, 0, 5, 4.6, 4.5, 0x8c949a, 0.16));
  for (let i = 0; i < 9; i++) { const x = -26 + i * 6; k.with(roofM([x, 19.0, -22.05], 5.5 / 5.1), () => k.box('window-lit', 0, 0, 0, 1.1, 0.12, 1.6)); }
  return k.finish('ub');
}

/** Stelsel op het voorste dakvlak (helling naar -z) voor de dakramen. */
const roofM = (p: P3, slope: number) => new THREE.Matrix4().makeRotationX(-Math.atan(slope)).setPosition(p[0], p[1] + 0.12, p[2]);

export const ub: Landmark = {
  id: 'ub', name: 'Universiteitsbibliotheek', replaces: ['0014100010917719'],
  position: [53.7, 6.5, -193.7], rotationY: 0.4154,
  build: ({ quality }) => buildUb(quality),
};
