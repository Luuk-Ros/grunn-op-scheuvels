// Station Groningen Europapark (Movares, Nienke van de Lune en Peter Heideman, 2012): drie perrons met lange stalen kappen boven een brede onderdoorgang.
// Aan beide kanten ligt een verdiept plein; je loopt er gelijkvloers onder het spoor door en gaat met de trap omhoog naar de perrons.
// Plaats van perrons, kappen, trappen en liften uit de BGT, hoogten uit AHN, de indeling van de kappen van de luchtfoto.
// Schatting: de dikte van de kappen, de binnenkant van de tunnel, de banken en borden. Geen huisstijl of logo van een vervoerder.
import * as THREE from 'three';
import { Kit, type MatName, type P2, type P3 } from '../centrum/kit';
import { tube } from '../centrum/parts';
import type { Landmark } from '../centrum/types';
import { O, U, punt } from './spoor';
import { GROND } from './station-data';

type XZ = [number, number];
const VLOER = -1.8, PERRON = 3.5, DEK = 2.42, ONDER = 1.65;                  // hoogten in m NAP
const STEEN = 0xbcb5a6, STEEN2 = 0x9d978a, TEGEL = 0xa9afa3, RAND = 0xc9c9c2, STAAL = 0x33383b, ONDERKANT = 0x8d8a83, HOUT = 0x8a6238, WIT = 0xf2f3f0, RVS = 0xb4babd;
const TREDEN = 30;
/** De wanden van de tunnel staan iets schuin op het spoor. */
const west = (n: number) => 33.5 + (n + 2.5) * 0.131, oost = (n: number) => 49.1 + (n + 2.5) * 0.062;
const vak = (s0: number, s1: number, n0: number, n1: number): XZ[] => [[s0, n1], [s1, n1], [s1, n0], [s0, n0]];

// ---------- perrons, in stukken om de trappen en de liften heen ----------
const PERRONS: XZ[][] = [
  // noord (spoor 1), met onder de kap het brede deel en het stuk dat over het plein steekt
  [[-80, -13.4], [30, -13.3], [30, -17.95], [-80, -18.3]], vak(30, 42.1, -17.95, -13.3), vak(42.1, 47.9, -25.9, -13.25), vak(47.9, 49.3, -17.9, -13.25), vak(49.3, 53.3, -17.9, -13.25), vak(53.3, 90.3, -21, -13.25),
  vak(49.3, 90.3, -25.9, -24.1), vak(60.6, 90.3, -24.1, -21), vak(90.3, 140, -17.85, -13.2),
  // midden (spoor 2 en 3): naar de stad toe steeds smaller
  [[-150, 0.55], [-92.5, 2.1], [-12, 4], [-12, -5.95], [-92.5, -6.15], [-150, -6.3]], [[-12, 4], [5, 4.17], [5, -5.9], [-12, -5.95]], [[5, 4.17], [23.8, 4.35], [23.8, -5.85], [5, -5.9]],
  vak(23.8, 52.9, -5.8, -2.55), vak(23.8, 52.9, 1.05, 4.4), [[52.9, 4.6], [68.5, 4.63], [68.5, -5.68], [52.9, -5.7]], [[68.5, 4.63], [140, 4.75], [140, -5.55], [68.5, -5.68]],
  // zuid (spoor 4)
  [[-85, 13.7], [-7.6, 15.6], [-7.6, 11.5], [-85, 9.6]], vak(-7.6, 22, 11.75, 24.4), vak(22, 33.4, 11.9, 17), vak(22, 29.7, 17, 19.8), vak(22, 33.4, 22.9, 24.4), [[33.4, 16.65], [52.7, 16.7], [52.7, 12], [33.4, 11.9]], vak(52.7, 140, 12.05, 16.1),
];
/** Randen langs het spoor: [s0, n0, s1, n1], het spoor ligt rechts als `kant` 1 is. */
const RANDEN: [number, number, number, number, 1 | -1][] = [
  [-80, -13.4, 42.1, -13.3, 1], [42.1, -13.25, 140, -13.2, 1], [-150, -6.3, -12, -5.95, -1], [-12, -5.95, 52.9, -5.8, -1], [52.9, -5.7, 140, -5.55, -1],
  [-150, 0.55, -92.5, 2.1, 1], [-92.5, 2.1, -12, 4, 1], [-12, 4, 23.8, 4.35, 1], [23.8, 4.4, 52.9, 4.4, 1], [52.9, 4.6, 140, 4.75, 1],
  [-85, 9.6, -7.6, 11.5, -1], [-7.6, 11.75, 33.4, 11.9, -1], [33.4, 11.95, 140, 12.05, -1],
];
interface Trap { top: number; voet: number; n0: number; n1: number }
const TRAPPEN: Trap[] = [{ top: 23.8, voet: 34, n0: -2.55, n1: 1.05 }, { top: 22, voet: 32.8, n0: 19.8, n1: 22.9 }, { top: 60.6, voet: 49.8, n0: -24.1, n1: -21 }];
const LIFTEN: [number, number, number, number][] = [[49.3, 52.9, -2.1, 0.7], [29.7, 33.4, 17, 19.6], [49.3, 53.3, -20.9, -17.9]];
/** Kappen: van s0 tot s1, met het midden op n en twee vleugels van `w` breed. */
const KAPPEN = [{ s0: 42.1, s1: 90.3, n: -19.55, w: 6.35, zuil: 1.55, van: 46, stap: 8.6 }, { s0: 6, s1: 67.5, n: -0.7, w: 5.1, zuil: 2.05, van: 8, stap: 8.4 }, { s0: -7.6, s1: 40.6, n: 18.05, w: 6.4, zuil: 1.55, van: -5.5, stap: 8.4 }];
/** Hekken langs de trapgaten en de open randen: [s0, n0, s1, n1]. */
const HEKKEN: XZ[][] = [
  [[34, -2.6], [23.8, -2.6]], [[34, 1.1], [23.8, 1.1]], [[34, -2.6], [49.3, -2.6]], [[34, 1.1], [49.3, 1.1]], [[49.3, 1.1], [49.3, 0.75]],
  [[33.4, 19.75], [22, 19.75]], [[33.4, 22.95], [22, 22.95]], [[33.4, 22.95], [33.4, 24.4]], [[33.4, 24.35], [24.6, 24.35]], [[33.45, 16.6], [52.7, 16.6]],
  [[49.3, -20.95], [60.6, -20.95]], [[49.3, -24.15], [60.6, -24.15]], [[49.3, -25.85], [49.3, -24.15]], [[47.85, -25.85], [47.85, -17.95]], [[47.85, -17.95], [49.3, -17.95]], [[42.15, -25.85], [47.85, -25.85]], [[42.15, -25.85], [42.15, -17.95]], [[42.15, -17.9], [31, -17.95]], [[49.3, -25.85], [62, -25.85]],
  [[52.7, 16.05], [140, 16.05]], [[31, -17.95], [-80, -18.25]], [[-85, 13.65], [-7.7, 15.55]], [[90.4, -17.8], [140, -17.8]],
];
/** Wanden van de tunnel, met de openingen voor de trappen eruit. */
const WANDEN: { a: XZ; b: XZ; hoog: number }[] = [
  { a: [west(-18), -18], b: [west(-2.55), -2.55], hoog: PERRON - 0.1 }, { a: [west(1.05), 1.05], b: [west(16.65), 16.65], hoog: PERRON - 0.1 }, { a: [33.4, 16.65], b: [west(16.65), 16.65], hoog: PERRON - 0.1 },
  { a: [33.4, 22.9], b: [33.4, 24.4], hoog: PERRON - 0.1 }, { a: [oost(-13.2), -17.9], b: [oost(-13.2), -13.2], hoog: ONDER }, { a: [oost(-13.2), -13.2], b: [oost(-2.55), -2.55], hoog: ONDER }, { a: [oost(1.05), 1.05], b: [oost(16.7), 16.7], hoog: PERRON - 0.1 },
  { a: [49.3, -21], b: [49.3, -20.9], hoog: PERRON - 0.1 }, { a: [49.3, -25.9], b: [49.3, -24.1], hoog: PERRON - 0.1 }, { a: [22, 24.4], b: [33.4, 24.4], hoog: PERRON - 0.1 }, { a: [49.3, -25.9], b: [62, -25.9], hoog: PERRON - 0.1 },
];

const wereld = (p: XZ[]) => p.map(([s, n]) => punt(s, n));
const dun = ([a, b]: XZ[], d = 0.12): XZ[] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / l) * d, y = ((b[0] - a[0]) / l) * d; return [[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]; };
const trede = (t: Trap, i: number, n: number) => ({ s0: t.top + ((t.voet - t.top) * i) / n, s1: t.top + ((t.voet - t.top) * (i + 1)) / n, y: PERRON - ((PERRON - VLOER) * (i + 1)) / n });

// ---------- bouwen, in het stelsel van het station: x = s, z = n, y = NAP ----------
const plan = (p: XZ[]): P2[] => { const o = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0); return o < 0 ? p : [...p].reverse(); };
const plak = (k: Kit, m: MatName, p: XZ[], y0: number, y1: number, c?: number, onder = false) => k.loft(m, [{ y: y0, pts: plan(p) }, { y: y1, pts: plan(p) }], c, true, onder);
const beide = (k: Kit, m: MatName, a: P3, b: P3, c: P3, d: P3, kleur?: number) => { k.quad(m, a, b, c, d, kleur); k.quad(m, d, c, b, a, kleur); };

function kap(k: Kit, { s0, s1, n, w, zuil, van, stap }: (typeof KAPPEN)[number]) {
  const len = s1 - s0, MID = 1.3, hi = k.quality === 'high';
  for (const z of [-1, 1]) { // twee vleugels die naar het midden toe dikker worden en iets aflopen
    const b = n + z * MID, r = n + z * w, prof: [number, number][] = [[b, 7.66], [r, 7.9], [r, 7.68], [b + z * 1.1, 7.12], [b, 7.12]];
    for (let i = 0; i < prof.length; i++) { const [p, q] = [prof[i], prof[(i + 1) % prof.length]], v: [P3, P3, P3, P3] = [[s0, p[1], p[0]], [s1, p[1], p[0]], [s1, q[1], q[0]], [s0, q[1], q[0]]], c = i === 2 || i === 3 ? ONDERKANT : STAAL; if (z > 0) k.quad('plain', v[3], v[2], v[1], v[0], c); else k.quad('plain', ...v, c); }
    for (const e of [s0, s1]) for (let i = 1; i + 1 < prof.length; i++) { const t = [prof[0], prof[i], prof[i + 1]].map(([a, y]): P3 => [e, y, a]); k.tri('plain', t[0], t[1], t[2], STAAL); k.tri('plain', t[2], t[1], t[0], STAAL); }
    // sneeuw op de vleugel, de rand blijft vrij
    const y = (d: number) => 7.66 + ((d - MID) / (w - MID)) * 0.24, d0 = MID + 0.35, d1 = w - 0.3, S: [P3, P3, P3, P3] = [[s0 + 0.3, y(d0) + 0.16, n + z * d0], [s1 - 0.3, y(d0) + 0.16, n + z * d0], [s1 - 0.3, y(d1) + 0.16, n + z * d1], [s0 + 0.3, y(d1) + 0.16, n + z * d1]];
    const V = S.map(([a, h, c], i): P3 => [a + (i === 1 || i === 2 ? 0.12 : -0.12), h - 0.16, c + (i > 1 ? z : -z) * 0.12]); if (z > 0) k.quad('snow', S[3], S[2], S[1], S[0]); else k.quad('snow', ...S);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (z > 0) k.quad('snow', V[j], V[i], S[i], S[j]); else k.quad('snow', V[i], V[j], S[j], S[i]); }
    // lamellen onder de vleugel, en een lichtlijn langs de middenstrook
    if (hi) for (let s = s0 + 0.6; s < s1 - 0.3; s += 1.2) { const a = b + z * 1.15, e = r - z * 0.25, h = (d: number) => 7.12 + ((Math.abs(d - n) - MID - 1.1) / (w - MID - 1.1)) * 0.56; beide(k, 'plain', [s, h(a) - 0.1, a], [s, h(e) - 0.1, e], [s, h(e), e], [s, h(a), a], 0x5a5a57); }
    for (let s = s0 + 1; s < s1 - 2.4; s += 2.8) k.box('window-lit', s + 1.2, 7.07, b + z * 0.55, 2.3, 0.05, 0.16);
  }
  // glazen middenstrook tussen stalen spanten; de laatste vakken zijn dicht
  for (let s = s0; s < s1 - 0.6; s += 1.2) { const e = Math.min(s1, s + 1.2), rand = s < s0 + 1 || e > s1 - 1; if (rand) continue; beide(k, 'glass', [s, 7.42, n + MID], [e, 7.42, n + MID], [e, 7.42, n - MID], [s, 7.42, n - MID]); k.box('metal', s, 7.4, n, 0.09, 0.14, MID * 2, STAAL); if (!hi) s += 1.2; }
  for (const [a, b] of [[s0, s0 + 1.2], [s1 - 1.2, s1]]) k.box('plain', (a + b) / 2, 7.3, n, b - a, 0.25, MID * 2, STAAL, 0.12);
  // Slanke portalen; waar geen perron is staan ze op het plein.
  for (let s = van; s < s1 - 0.8; s += stap) { for (const z of [-1, 1]) { const m = n + z * zuil, voet = s > 33.4 && s < 41 && n > 15 && z > 0 ? VLOER : PERRON; k.box('plain', s, voet - 0.05, m, 0.26, 7.2 - voet, 0.26, STAAL); } k.box('plain', s, 6.86, n, 0.3, 0.3, zuil * 2 + 2.2, STAAL); }
}

function lift(k: Kit, [s0, s1, n0, n1]: (typeof LIFTEN)[number]) {
  const T = 6.55, ms = (s0 + s1) / 2, mn = (n0 + n1) / 2, a = s0 + 0.08, b = s1 - 0.08, c = n0 + 0.08, d = n1 - 0.08, y = VLOER;
  const ruit = (p: XZ, q: XZ) => beide(k, 'glass', [p[0], y, p[1]], [q[0], y, q[1]], [q[0], T, q[1]], [p[0], T, p[1]]);
  ruit([a, d], [b, d]); ruit([b, c], [a, c]); ruit([b, d], [b, c]); ruit([a, c], [a, d]);
  for (const [s, n] of [[s0 + 0.1, n0 + 0.1], [s1 - 0.1, n0 + 0.1], [s0 + 0.1, n1 - 0.1], [s1 - 0.1, n1 - 0.1]]) k.box('metal', s, y, n, 0.18, T - y, 0.18, RVS);
  for (const h of [ONDER, PERRON, PERRON + 2.3]) { for (const n of [n0 + 0.06, n1 - 0.06]) k.box('metal', ms, h, n, s1 - s0, 0.16, 0.1, RVS); for (const s of [s0 + 0.06, s1 - 0.06]) k.box('metal', s, h, mn, 0.1, 0.16, n1 - n0, RVS); }
  k.box('plain', ms, T, mn, s1 - s0 + 0.1, 0.22, n1 - n0 + 0.1, STAAL, 0.12);
  for (const [s, h] of [[s0 - 0.02, VLOER], [s1 + 0.02, VLOER], [s0 - 0.02, PERRON], [s1 + 0.02, PERRON]]) { k.box('metal', s, h, mn, 0.05, 2.15, 1.5, 0x8f979b); k.box('plain', s, h, mn, 0.07, 2.15, 0.03, 0x2a2e30); k.box('window-lit', s, h + 2.3, mn, 0.06, 0.12, 0.6); }
}

function trap(k: Kit, t: Trap) {
  const w = t.n1 - t.n0, m = (t.n0 + t.n1) / 2, r = Math.sign(t.voet - t.top);
  for (let i = 0; i < TREDEN; i++) {
    const { s0, s1, y } = trede(t, i, TREDEN), a = Math.min(s0, s1), b = Math.max(s0, s1), y1 = y + (PERRON - VLOER) / TREDEN;
    k.quad('plain', [a, y, t.n1], [b, y, t.n1], [b, y, t.n0], [a, y, t.n0], i % 2 ? 0xa9a597 : 0xa19d90);
    k.quad('plain', [s0 + (r > 0 ? 0 : 0), y, r > 0 ? t.n1 : t.n0], [s0, y, r > 0 ? t.n0 : t.n1], [s0, y1, r > 0 ? t.n0 : t.n1], [s0, y1, r > 0 ? t.n1 : t.n0], 0x827e73);
    k.quad('plain', [a, y + 0.006, t.n1], [a + 0.05 * 1, y + 0.006, t.n1], [a + 0.05, y + 0.006, t.n0], [a, y + 0.006, t.n0], WIT);
  }
  for (const n of [t.n0, t.n1]) { // wangen van natuursteen, met een leuning
    beide(k, 'stone', [t.top, VLOER - 0.1, n], [t.voet, VLOER - 0.1, n], [t.voet, PERRON, n], [t.top, PERRON, n], STEEN);
    const z = n + (n === t.n0 ? 0.09 : -0.09); tube(k, 'metal', [[t.top, PERRON + 0.95, z], [t.voet, VLOER + 0.95, z]], 0.025, RVS);
  }
  tube(k, 'metal', [[t.top, PERRON + 0.95, m], [t.voet, VLOER + 0.95, m]], 0.03, RVS); for (let i = 0; i <= 6; i++) { const f = i / 6; k.box('metal', t.top + (t.voet - t.top) * f, PERRON + (VLOER - PERRON) * f, m, 0.05, 0.95, 0.05, RVS); }
  k.box('plain', t.top - r * 0.45, PERRON, m, 0.6, 0.03, w, 0xe6e6df); // ribbeltegels bovenaan
}

/** Bord met de naam van het station, op één eigen textuur van 1024 bij 128. */
let bordMat: THREE.MeshStandardMaterial | null = null;
function borden(lijst: { s: number; y: number; n: number; w: number; langs: boolean }[]) {
  if (!bordMat) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d')!;
    g.fillStyle = '#1d4a40'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#f4f3ea'; g.font = '700 74px "Rethink Sans Variable", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Groningen Europapark', 512, 68, 960);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; bordMat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 }); bordMat.name = 'stationsbord';
  }
  const p: number[] = [], u: number[] = [], nr: number[] = [];
  for (const b of lijst) for (const kant of [1, -1]) {
    const h = b.w / 8 / 2, hoek = (e: number, f: number): P3 => (b.langs ? [b.s + e * kant * (b.w / 2), b.y + f * h, b.n + kant * 0.07] : [b.s + kant * 0.07, b.y + f * h, b.n - e * kant * (b.w / 2)]);
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(...hoek(e, f)); u.push((e + 1) / 2, (f + 1) / 2); nr.push(...(b.langs ? [0, 0, kant] : [kant, 0, 0])); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  return new THREE.Mesh(geo, bordMat);
}
const BORDEN = [
  ...KAPPEN.flatMap((p) => [0.3, 0.72].map((f) => ({ s: p.s0 + (p.s1 - p.s0) * f, y: 5.95, n: p.n + (p.n < -10 ? 4.6 : p.n > 10 ? -4.6 : 3.6), w: 4.4, langs: true }))),
  { s: 36.6, y: 2.65, n: -18.25, w: 7.5, langs: true }, { s: 43.5, y: 2.65, n: 16.85, w: 7.5, langs: true }, // boven de twee ingangen van de tunnel
  { s: -50, y: 5.4, n: 1.5, w: 3.6, langs: true }, { s: 110, y: 5.4, n: -0.4, w: 3.6, langs: true }, { s: -40, y: 5.4, n: -17.4, w: 3.6, langs: true }, { s: 100, y: 5.4, n: 15.3, w: 3.6, langs: true },
];
const LANTAARNS: XZ[] = [[-28, -17.4], [-56, -17.4], [2, -17.4], [22, -17.4], [105, -17.2], [125, -17.2], [-28, -1], [-56, -1.2], [-84, -1.6], [-112, -2.2], [-138, -2.6], [84, -0.4], [104, -0.4], [128, -0.4], [-28, 14.4], [-56, 13.8], [62, 15.5], [86, 15.5], [110, 15.5], [130, 15.5]];
const BANKEN: [number, number][] = [[-8, -16.6], [18, -16.6], [66, -15.8], [82, -15.8], [-20, -1], [-66, -1.4], [14, -0.7], [60, -0.7], [92, -0.4], [8, 14.4], [18, 14.4], [70, 14.6], [96, 14.6]];

/** Afdakje boven het fietsenrek op het plein aan de kant van het stadion; het rek zelf staat in game/src/dressing.ts. */
const STALLING = { s: 45.7, n: -39.9, y: -1.35, ds: 1.9, dn: 2.8 };
const PALEN = [-1, 1].flatMap((a) => [-1, 1].map((b): XZ => [STALLING.s + a * STALLING.ds, STALLING.n + b * STALLING.dn]));

export const station: Landmark = {
  id: 'station-europapark', name: 'Station Groningen Europapark', replaces: [], position: [O[0], 0, O[1]], rotationY: Math.atan2(-U[1], U[0]), ground: GROND,
  walkable: [
    ...PERRONS.map((p) => ({ outer: wereld(p), y: PERRON })), { outer: wereld([[west(-18.3), -18.3], [49.8, -18.3], [oost(17), 17], [west(17), 17]]), y: VLOER },
    ...[vak(26, 57, -13.4, -5.7), vak(26, 57, 4.3, 12.1)].map((p) => ({ outer: wereld(p), y: DEK })),
    ...TRAPPEN.flatMap((t) => Array.from({ length: TREDEN / 2 }, (_, i) => { const q = trede(t, i, TREDEN / 2); return { outer: wereld(vak(Math.min(q.s0, q.s1), Math.max(q.s0, q.s1), t.n0, t.n1)), y: q.y }; })),
  ],
  colliders: [
    ...WANDEN.map((w) => ({ outer: wereld(dun([w.a, w.b])), y0: VLOER - 1, y1: w.hoog - 0.05 })),
    ...TRAPPEN.flatMap((t) => [t.n0 - 0.05, t.n1 + 0.05].map((n) => ({ outer: wereld(dun([[t.top, n], [t.voet, n]], 0.05)), y0: VLOER - 1, y1: PERRON - 0.1 }))),
    ...LIFTEN.map(([a, b, c, d]) => ({ outer: wereld(vak(a, b, c, d)), y0: VLOER - 1, y1: 6.6 })),
    ...HEKKEN.map((h) => ({ outer: wereld(dun(h, 0.05)), y0: PERRON - 0.2, y1: PERRON + 1.05 })),
    ...KAPPEN.flatMap((p) => { const uit: { outer: XZ[]; y0: number; y1: number }[] = []; for (let s = p.van; s < p.s1 - 0.8; s += p.stap) for (const z of [-1, 1]) { const n = p.n + z * p.zuil, laag = s > 33.4 && s < 41 && p.n > 15 && z > 0; uit.push({ outer: wereld(vak(s - 0.15, s + 0.15, n - 0.15, n + 0.15)), y0: laag ? VLOER : PERRON, y1: 7.2 }); } return uit; }),
    ...PALEN.map(([s, n]) => ({ outer: wereld(vak(s - 0.08, s + 0.08, n - 0.08, n + 0.08)), y0: -3, y1: 1 })),
    ...BANKEN.map(([s, n]) => ({ outer: wereld(vak(s - 1.25, s + 1.25, n - 0.3, n + 0.3)), y0: PERRON, y1: PERRON + 0.85 })),
    ...LANTAARNS.map(([s, n]) => ({ outer: wereld(vak(s - 0.1, s + 0.1, n - 0.1, n + 0.1)), y0: PERRON, y1: PERRON + 4 })),
  ],
  // Reizigers op de perrons: ze kijken naar het spoor.
  stands: ([[4, -16, 1], [30, -15.2, 1], [58, -15, 1], [70, -15.4, 1], [84, -15, 1], [12, -4.2, -1], [30, -4.5, -1], [20, 3, 1], [47, 3.2, 1], [62, 2.8, 1], [0, 13.6, -1], [16, 13.4, -1], [31, 13.6, -1]] as [number, number, 1 | -1][]).map(([s, n, kant]) => { const [x, z] = punt(s, n); return { x, y: PERRON, z, yaw: Math.atan2(-kant * -U[1], -kant * U[0]) }; }),
  build({ quality }) {
    const k = new Kit(quality), hi = quality === 'high';
    // Perrons en het dek onder de sporen. Onder een kap is geveegd, daarbuiten ligt sneeuw tot aan de rand.
    for (const p of PERRONS) {
      const s = p.map((q) => q[0]), n = p.map((q) => q[1]), a = Math.min(...s), b = Math.max(...s), c = Math.min(...n), d = Math.max(...n), boven = b > 26 && a < 57, open = a >= 68 || b <= 5 || (a > 52 && c > 5) || (b === 30 && c < -10);
      plak(k, 'stone', p, boven ? ONDER : 1.6, PERRON, open ? TEGEL : 0xc9ccc0, boven);
      if (open) { // sneeuw, met een strook vrij langs de rand
        const m = n.reduce((x, y) => x + y) / n.length, q = p.map(([x, z]): XZ => [x, z + (z < m ? 0.95 : -0.95)]); k.cap('snow', plan(q), PERRON + 0.035);
      }
    }
    for (const q of [vak(26, 57, -13.4, -5.7), vak(26, 57, 4.3, 12.1)]) plak(k, 'plain', q, ONDER, DEK, 0xa7a49b, true);
    for (const [s0, n0, s1, n1, z] of RANDEN) { // randtegels en een onderbroken witte lijn
      const f = (s: number, d: number, y: number): P3 => [s, y, n0 + ((n1 - n0) * (s - s0)) / (s1 - s0) - z * d], q = (a: number, b: number, d0: number, d1: number, y: number, c: number) => { const v: [P3, P3, P3, P3] = [f(a, d0, y), f(b, d0, y), f(b, d1, y), f(a, d1, y)]; if (z > 0) k.quad('plain', ...v, c); else k.quad('plain', v[3], v[2], v[1], v[0], c); };
      q(s0, s1, 0, 0.4, PERRON + 0.012, RAND); const st = hi ? 1.6 : 4; for (let s = s0; s < s1 - st; s += st) q(s, s + st * 0.62, 0.66, 0.78, PERRON + 0.02, WIT);
    }
    // Vloer van de tunnel, met het fietspad in rood asfalt, en de wanden van natuursteen.
    const vloer = (a: (n: number) => number, b: (n: number) => number, n0: number, n1: number, y: number, c: number, m: MatName = 'plain') => k.quad(m, [a(n1), y, n1], [b(n1), y, n1], [b(n0), y, n0], [a(n0), y, n0], c);
    vloer(west, oost, -18.3, 17, VLOER, 0xdad4c6, 'stone'); vloer((n) => 47.9 + 0 * n, () => 49.8, -24.1, -17.9, VLOER, 0xdad4c6, 'stone'); const pad = (v: number) => (n: number) => 42.7 + (n + 0.65) * 0.105 + v; vloer(pad(-1.75), pad(1.75), -18.3, 17, VLOER + 0.012, 0x8f5a4c); for (let n = -17; n < 15; n += 3) vloer(pad(-0.05), pad(0.05), n, n + 1.4, VLOER + 0.02, WIT);
    for (const { a, b, hoog } of WANDEN) beide(k, 'stone', [a[0], VLOER - 0.3, a[1]], [b[0], VLOER - 0.3, b[1]], [b[0], hoog, b[1]], [a[0], hoog, a[1]], 0xd8d0be);
    for (const { a, b } of WANDEN.slice(0, 7)) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 5) continue; for (let i = 0; i < l / 1.7 - 1; i++) { const f = ((i + 0.5) * 1.7) / l, s = a[0] + (b[0] - a[0]) * f, n = a[1] + (b[1] - a[1]) * f, uit = a[0] < 42 ? 0.05 : -0.05; if (i % 3 !== 1) k.box('stone', s + uit, VLOER + 0.6 + (i % 2) * 0.8, n, 0.1, 0.38, 1.1, STEEN2); } } // uitstekende stenen
    for (const s of [37.5, 41.2, 45.6]) for (const [n0, n1] of [[-12.6, -6.4], [5, 11.4], [-5.2, -3.1], [1.6, 3.9], [-17, -14]]) k.box('window-lit', s, ONDER - 0.05, (n0 + n1) / 2, 0.16, 0.05, n1 - n0);
    // Kopse randen boven de twee ingangen, met sneeuw erop.
    k.box('plain', 39.8, ONDER - 0.02, -18.02, 17, PERRON - ONDER + 0.02, 0.14, 0x6e726f, 0.05); k.box('plain', 43.2, ONDER - 0.02, 16.74, 14.8, PERRON - ONDER + 0.02, 0.14, 0x6e726f, 0.05);
    for (const t of TRAPPEN) trap(k, t); for (const l of LIFTEN) lift(k, l); for (const c of KAPPEN) kap(k, c);
    for (const [a, b] of HEKKEN) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / (hi ? 1.6 : 3.2))), p = (f: number, y: number): P3 => [a[0] + (b[0] - a[0]) * f, PERRON + y, a[1] + (b[1] - a[1]) * f]; tube(k, 'metal', [p(0, 1.05), p(1, 1.05)], 0.028, RVS); for (const y of hi ? [0.3, 0.55, 0.8] : [0.55]) tube(k, 'metal', [p(0, y), p(1, y)], 0.012, RVS); for (let i = 0; i <= n; i++) { const [s, y, m] = p(i / n, 0); k.box('metal', s, y, m, 0.05, 1.05, 0.05, RVS); } }
    for (const [s, n] of BANKEN) { for (const d of [-0.18, 0, 0.18]) k.box('plain', s, PERRON + 0.42, n + d, 2.4, 0.06, 0.15, HOUT); for (const d of [-0.9, 0.9]) k.box('plain', s + d, PERRON, n, 0.1, 0.42, 0.42, STAAL); }
    for (const [s, n] of LANTAARNS) { k.box('metal', s, PERRON, n, 0.12, 4.2, 0.12, STAAL); k.box('metal', s, PERRON + 4.2, n, 1.9, 0.09, 0.2, STAAL, 0.04); k.box('window-lit', s, PERRON + 4.15, n, 1.6, 0.05, 0.14); }
    for (const b of BORDEN) { const p = b.langs ? [b.w, 0.1] : [0.1, b.w]; k.box('plain', b.s, b.y - b.w / 16 - 0.05, b.n, p[0] + 0.1, b.w / 8 + 0.1, p[1], 0x14332c, b.y > 5 && (b.s < -7 || b.s > 91) ? 0.06 : 0); if (b.y > 5) for (const e of [-0.42, 0.42]) { const buiten = b.s < -7 || b.s > 91; k.box('metal', b.s + e * b.w, buiten ? PERRON : b.y + b.w / 16, b.n, 0.07, buiten ? b.y - PERRON : 7.2 - b.y, 0.07, STAAL); } }
    for (const [s, n] of PALEN) k.box('metal', s, STALLING.y - 0.6, n, 0.1, 3.1, 0.1, STAAL);
    { const { s, n, y, ds, dn } = STALLING; k.box('plain', s, y + 2.5, n, ds * 2 + 0.8, 0.12, dn * 2 + 0.8, STAAL, 0.14); for (const d of [-1, 1]) k.box('window-lit', s + d * 0.9, y + 2.45, n, 0.12, 0.05, 4); }
    const g = k.finish('station-europapark'); g.add(borden(BORDEN)); return g;
  },
};

// ---------- een stilstaande trein aan spoor 1, in een verzonnen groene kleur ----------
export const trein: Landmark = {
  id: 'europapark-trein', name: 'Trein op station Europapark', replaces: [], position: [O[0], 0, O[1]], rotationY: Math.atan2(-U[1], U[0]),
  colliders: [{ outer: wereld(vak(46, 100, -12.9, -10)), y0: 2.4, y1: 6.6 }],
  build({ quality }) {
    const k = new Kit(quality), Z = -11.42, GROEN = 0x1f5c4a, ROOM = 0xeee9da, B = 1.42, y0 = 3.15, doos: P2[] = [[-B, 0.15], [-B + 0.12, 0], [B - 0.12, 0], [B, 0.15], [B, 2.75], [B - 0.25, 3.25], [B - 0.8, 3.45], [-B + 0.8, 3.45], [-B + 0.25, 3.25], [-B, 2.75]]; // z, y
    const ring = (s: number, sch: number, dak = 0): P3[] => doos.map(([z, y]) => [s, y0 + (y > 1 ? y - dak * (y / 3.45) : y), Z + z * sch]);
    const huid = (a: P3[], b: P3[]) => a.forEach((p, i) => { const j = (i + 1) % a.length, c = i >= 5 && i <= 7 ? 0x5d6461 : i === 4 || i === 8 ? ROOM : i <= 2 ? 0x33393a : GROEN; k.quad('plain', p, b[i], b[j], a[j], c); });
    for (const [a, b] of [[48.6, 63.6], [64.2, 81.6], [82.2, 97.4]]) {
      huid(ring(a, 1), ring(b, 1)); for (const s of [a, b]) k.box('plain', s, y0 + 0.1, Z, 0.05, 3.2, 2.7, 0x23282a);
      for (const z of [-1, 1]) {
        const v = (m: MatName, s0: number, s1: number, h0: number, h1: number, d: number, c?: number) => { const q: [P3, P3, P3, P3] = [[s0, y0 + h0, Z + z * (B + d)], [s1, y0 + h0, Z + z * (B + d)], [s1, y0 + h1, Z + z * (B + d)], [s0, y0 + h1, Z + z * (B + d)]]; if (z > 0) k.quad(m, ...q, c); else k.quad(m, q[1], q[0], q[3], q[2], c); };
        v('plain', a, b, 0.62, 0.78, 0.008, ROOM); v('plain', a, b, 1.05, 2.2, 0.01, 0x1a2022);
        const deur = [a + 3.4, b - 3.4]; for (let s = a + 0.5; s < b - 1.7; s += 1.9) if (!deur.some((d) => Math.abs(d - s - 0.8) < 1.5)) v('window-lit', s, s + 1.6, 1.15, 2.1, 0.02);
        for (const d of deur) { v('plain', d - 0.75, d + 0.75, 0.2, 2.45, 0.02, ROOM); for (const e of [-0.36, 0.36]) v('window-lit', d + e - 0.25, d + e + 0.25, 0.95, 2.15, 0.03); v('plain', d - 0.015, d + 0.015, 0.2, 2.45, 0.035, 0x22282a); }
      }
      for (const s of [a + 2.4, b - 2.4]) { k.box('plain', s, 3, Z, 2.9, 0.45, 2.1, 0x22262a); for (const e of [-0.9, 0.9]) for (const z of [-0.78, 0.78]) k.at(s + e, 3.32, Z + z, 0, () => k.plate('metal', Array.from({ length: 12 }, (_, i): P2 => [Math.cos((i / 6) * Math.PI) * 0.42, Math.sin((i / 6) * Math.PI) * 0.42]), -0.06, 0.06, 0x565b5e, [], true)); }
      k.box('plain', (a + b) / 2, y0 + 3.4, Z, 5, 0.32, 1.5, 0x767c79, 0.1); k.box('snow', (a + b) / 2, y0 + 3.43, Z, b - a - 0.4, 0.09, 1.25);
    }
    for (const s of [63.9, 81.9]) k.box('plain', s, y0 + 0.15, Z, 0.7, 3.0, 2.4, 0x2a2d2f); // vouwbalgen
    for (const [a, b, r] of [[48.6, 46.2, -1], [97.4, 99.8, 1]]) { // aflopende neuzen met een grote voorruit
      const R = [ring(a, 1), ring(a + (b - a) * 0.6, 0.95, 0.35), ring(b, 0.8, 1.25)]; for (let i = 0; i < 2; i++) if (r > 0) huid(R[i], R[i + 1]); else huid(R[i + 1], R[i]);
      const e = R[2], v = R[1]; for (let i = 1; i + 1 < e.length; i++) if (r > 0) k.tri('plain', e[0], e[i + 1], e[i], GROEN); else k.tri('plain', e[0], e[i], e[i + 1], GROEN); if (r > 0) k.tri('plain', e[0], e[i0(e)], e[1], GROEN);
      const h = y0 + 1.15, p = (s: number, y: number, z: number): P3 => [s + r * 0.03, y + 0.02, Z + z]; beide(k, 'glass', p(b, h, -0.98), p(b, h, 0.98), p(b, e[5][1], 0.8), p(b, e[5][1], -0.8)); beide(k, 'glass', p(b, e[6][1], -0.55), p(b, e[6][1], 0.55), p(v[6][0], v[6][1], 0.6), p(v[6][0], v[6][1], -0.6));
      for (const z of [-0.75, 0.75]) k.box('window-lit', b + r * 0.03, y0 + 0.55, Z + z, 0.06, 0.16, 0.34); k.box('plain', b + r * 0.12, y0 - 0.1, Z, 0.3, 0.25, 1.9, 0x23282a, 0.05);
    }
    return k.finish('europapark-trein');
  },
};
const i0 = (e: P3[]) => e.length - 1;
