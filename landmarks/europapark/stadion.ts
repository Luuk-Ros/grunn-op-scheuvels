// De Euroborg (Wiel Arets, 2006): een laag betonnen achthoek op een plein, met ronde ramen en groene tribunes binnenin.
// Het plein ligt halverwege de tribunes: je loopt vanaf het plein de omloop op en kijkt daar over het veld uit.
// Zonder clublogo of sponsornaam. Maten: BAG-omtrek, AHN-hoogten en de luchtfoto; de indeling van de tribunes is een schatting.
import * as THREE from 'three';
import { Kit, rng, type Opening, type P2, type P3 } from '../centrum/kit';
import { sides, tube } from '../centrum/parts';
import type { Landmark } from '../centrum/types';

type XZ = [number, number];
const OX = 1962.5, OZ = 1181.5, Y = 7.2;                                    // midden van het stadion, hoogte van het plein (NAP)
const FLOOR = 0.25, CEIL = 4.2, EAVE = 14.4, FIELD = 1.4 - Y;               // hoogten ten opzichte van het plein
const BETON = 0xd9d6cc, DONKER = 0x8d8f8c, STAAL = 0x3b4145, GROEN = 0x1f8f4e, GROEN2 = 0x187540, WIT = 0xf0f2ee;

// ---------- plattegrond in wereldcoördinaten; volgorde: vanaf zuidwest tegen de klok in van boven ----------
const GEVEL: XZ[] = [[1862.5, 1221.1], [1921.4, 1280], [2027.4, 1280], [2055.3, 1252.1], [2055.35, 1203.5], [2068.8, 1124.6], [2027.3, 1083.2], [1921.4, 1083.2], [1862.5, 1142.2]];
const DAK: XZ[] = [[1895, 1252.5], [1922, 1279], [2027, 1279], [2054.5, 1251.5], [2054.5, 1112], [2027, 1084.5], [1922.5, 1084.5], [1895, 1112]];
const OPEN: XZ[] = [[1930.5, 1240.5], [1936.5, 1247], [2014, 1247], [2020.8, 1240.5], [2020.8, 1127], [2014, 1120.4], [1937, 1120.4], [1930.5, 1127]];
/** Ring om het veld, d meter achter de eerste rij; de hoeken zijn onder 45 graden afgesneden. */
const ring = (d: number): XZ[] => {
  const a = 1934 - d, b = 2014 + d, n = 1124.5 - d, s = 1238.5 + d, c = 5 + d * (2 - Math.SQRT2);
  return [[a, s - c], [a + c, s], [b - c, s], [b, s - c], [b, n + c], [b - c, n], [a + c, n], [a, n + c]];
};
const VAK = 0.85, ONDER = 13, BOVEN = 20, OMLOOP = ONDER * VAK;             // rijdiepte, rijen per ring, binnenrand van de omloop
/** Een bolle omtrek d meter naar binnen schuiven. */
function inset(p: XZ[], d: number): XZ[] {
  const line = p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: XZ = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return { n, c: n[0] * a[0] + n[1] * a[1] + d }; });
  return p.map((_, i) => { const e = line[(i + p.length - 1) % p.length], f = line[i], D = e.n[0] * f.n[1] - e.n[1] * f.n[0]; return [(e.c * f.n[1] - f.c * e.n[1]) / D, (e.n[0] * f.c - f.n[0] * e.c) / D]; });
}
const GLAS = inset(GEVEL, 5);
/** De strook tussen de gevel en een ring om het veld, in acht stukken. */
const strook = (buiten: XZ[], d: number): XZ[][] => { const r = ring(d), g = buiten;
  return [[g[0], g[1], r[1], r[0]], [g[1], g[2], r[2], r[1]], [g[2], g[3], r[3], r[2]], [g[3], g[4], g[5], r[4], r[3]], [g[5], g[6], r[5], r[4]], [g[6], g[7], r[6], r[5]], [g[7], g[8], r[7], r[6]], [g[8], g[0], r[0], r[7]]]; };
/** Zijden met een open poort in het midden, en hoe breed die is. */
const POORT: Record<number, number> = { 0: 10, 1: 12, 5: 10, 6: 12, 8: 12 };
const KIOSK: XZ[] = [[1885, 1205], [1885, 1158], [1952, 1262], [1998, 1262], [1952, 1100], [1998, 1100], [2046, 1150], [2042, 1215]];

const l2 = (p: XZ[]): P2[] => p.map(([x, z]) => [x - OX, z - OZ]);

/** Ribbelbeton: verticale groeven van 30 cm, zoals op de gevelplaten. */
let ribbel: THREE.Material | undefined;
function beton(): THREE.Material {
  if (ribbel) return ribbel;
  const tex = (bump: boolean) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, r = rng(26);
    for (let i = 0; i < 16; i++) { const v = bump ? 210 : 226 + r() * 24; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * 32, 0, 32, 512); g.fillStyle = bump ? '#303030' : `rgba(70,68,60,${0.3 + r() * 0.15})`; g.fillRect(i * 32, 0, 8, 512); }
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.05})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 5, 8 + r() * 50); }
    g.fillStyle = 'rgba(50,48,44,.35)'; g.fillRect(0, 0, 512, 3);           // voeg tussen de platen
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / 4.8, 1 / 4.8); if (!bump) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  ribbel = new THREE.MeshStandardMaterial({ map: tex(false), bumpMap: tex(true), bumpScale: 1.4, vertexColors: true, roughness: 0.9 }); ribbel.name = 'beton'; return ribbel;
}

function build(quality: 'low' | 'high'): THREE.Object3D {
  const k = new Kit(quality), r = rng(2006), hi = quality === 'high';
  const lit = (p: number) => (r() < p ? 'window-lit' : 'glass') as 'window-lit' | 'glass';
  /** Vierhoek die naar het punt `naar` kijkt, zodat de volgorde van de hoeken niet uitmaakt. */
  const naar = (mat: Parameters<Kit['quad']>[0], a: P3, b: P3, c: P3, d: P3, to: P3, col?: number) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = n[0] * (to[0] - a[0]) + n[1] * (to[1] - a[1]) + n[2] * (to[2] - a[2]);
    if (s > 0) k.quad(mat, a, b, c, d, col); else k.quad(mat, d, c, b, a, col); };
  const IN: P3 = [0, 60, 0];

  // ---------- gevel: betonplaten met ronde ramen, op kolommen, met een glazen onderlaag die terugligt ----------
  sides(k, l2(GEVEL), 0, (len, i) => {
    const o: Opening[] = [], n = Math.floor((len - 5) / 4.6), st = (len - 5) / Math.max(1, n);
    for (let j = 0; j <= n; j++) { const up = j % 2 === 0, d = [1.5, 1.05, 1.5, 0.8][j % 4]; o.push({ x: -len / 2 + 2.5 + j * st, y: (up ? 11.2 : 8.4) - d / 2, w: d, h: d, shape: 'circle', depth: 0.45, fill: lit(0.55), sill: false }); }
    k.wall('brick', [[-len / 2, CEIL], [len / 2, CEIL], [len / 2, EAVE], [-len / 2, EAVE]], o, BETON);
    k.box('plain', 0, EAVE, -0.2, len, 0.35, 0.6, 0xc8c6bd, 0.12);
    const m = Math.max(1, Math.round(len / 8)); for (let j = 0; j < m; j++) k.box('plain', -len / 2 + (j + 0.5) * len / m, -0.4, -0.8, 0.75, CEIL + 0.4, 0.75, BETON);
    if (POORT[i]) { k.box('plain', 0, CEIL - 0.45, 0.6, POORT[i] + 4, 0.45, 2.6, GROEN, 0.14); for (let j = -2; j <= 2; j++) k.box('window-lit', j * 2.2, CEIL - 0.5, 0.9, 1.4, 0.05, 0.5); }
  });
  sides(k, l2(GLAS), 0, (len, i) => {
    const gat = POORT[i] ?? 0, pane = (a: number, b: number) => { const n = Math.max(1, Math.round((b - a) / 2.4)), w = (b - a) / n;
      for (let j = 0; j < n; j++) { const x = a + j * w, m = lit(0.6); k.quad(m, [x, 0, 0], [x + w, 0, 0], [x + w, CEIL, 0], [x, CEIL, 0]); k.quad(m, [x + w, 0, -0.1], [x, 0, -0.1], [x, CEIL, -0.1], [x + w, CEIL, -0.1]); k.box('plain', x, 0, -0.05, 0.12, CEIL, 0.2, STAAL); }
      k.box('plain', (a + b) / 2, 0, -0.05, b - a, 0.35, 0.24, STAAL); };
    if (gat) { pane(-len / 2, -gat / 2); pane(gat / 2, len / 2); for (const s of [-1, 1]) k.box('plain', s * gat / 2, 0, -0.05, 0.4, CEIL, 0.4, STAAL); } else pane(-len / 2, len / 2);
  });
  // vloer van de omloop, plafond erboven en het dak van de buitenste rand
  for (const p of strook(GEVEL, OMLOOP)) { const q = l2(p); k.cap('plain', q, FLOOR, 0xa9aaa6); k.cap('plain', q, CEIL, 0x9b9d99, true); }
  sides(k, l2(GEVEL), 0, (len) => k.box('plain', 0, -1.2, -0.1, len, 1.2 + FLOOR, 0.3, DONKER));
  { const g = l2(GEVEL), d = l2(DAK);
    for (const q of [[g[0], g[1], d[1], d[0]], [g[1], g[2], d[2], d[1]], [g[2], g[3], d[3], d[2]], [g[3], g[4], g[5], d[4], d[3]], [g[5], g[6], d[5], d[4]], [g[6], g[7], d[6], d[5]], [g[7], g[8], d[7], d[6]], [g[8], g[0], d[0], d[7]]]) k.cap('snow', q, EAVE + 0.1); }
  // ---------- het dak: een witte ring die naar het veld toe oploopt ----------
  k.loft('snow', [{ y: EAVE + 0.1, pts: l2(DAK) }, { y: EAVE + 0.6, pts: l2(DAK) }, { y: 18.3, pts: l2(OPEN) }]);
  l2(OPEN).forEach((p, i, a) => { const q = a[(i + 1) % a.length], M = l2(DAK), e = M[i], f = M[(i + 1) % 8];
    naar('plain', [p[0], 17.2, p[1]], [q[0], 17.2, q[1]], [q[0], 18.3, q[1]], [p[0], 18.3, p[1]], [0, 17.7, 0], WIT);
    naar('plain', [e[0], EAVE - 0.6, e[1]], [f[0], EAVE - 0.6, f[1]], [q[0], 17.2, q[1]], [p[0], 17.2, p[1]], [0, -30, 0], GROEN2); });
  if (hi) { const M = l2(DAK), O = l2(OPEN);                                 // spanten onder het dak
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, n = Math.max(1, Math.round(Math.hypot(O[j][0] - O[i][0], O[j][1] - O[i][1]) / 12));
      for (let t = 0; t < n; t++) { const f = (t + 0.5) / n, a: P3 = [M[i][0] + (M[j][0] - M[i][0]) * f, EAVE - 1, M[i][1] + (M[j][1] - M[i][1]) * f], b: P3 = [O[i][0] + (O[j][0] - O[i][0]) * f, 16.9, O[i][1] + (O[j][1] - O[i][1]) * f]; tube(k, 'plain', [a, b], 0.22, WIT); } } }
  // lichtbakken op de dakrand, vier aan elke lange kant
  for (const [x, s] of [[1929, 1], [2022.5, -1]] as const) for (const z of [1145.5, 1162.5, 1202.5, 1217]) k.at(x - OX, 18, z - OZ, s * Math.PI / 2, () => {
    for (const u of [-5, 0, 5]) k.box('metal', u, 0, 0, 0.25, 4.4, 0.25, 0xb9bec2); for (const v of [1.6, 3, 4.3]) k.box('metal', 0, v, 0, 10.2, 0.16, 0.2, 0xb9bec2);
    for (const v of [1.8, 3.2]) for (let u = -4.4; u <= 4.5; u += 1.1) k.box('window-lit', u, v, 0.18, 0.75, 0.75, 0.22); });

  // ---------- tribunes ----------
  const tribune = (d0: number, y0: number, rijen: number, stap: number, wit: number) => {
    for (let q = 0; q < rijen; q++) {
      const A = l2(ring(d0 + q * VAK)), B = l2(ring(d0 + (q + 1) * VAK)), y = y0 + q * stap, up = y + stap;
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, a = A[i], b = A[j], c = B[j], e = B[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        naar(d0 + q * VAK < 3 ? 'snow' : 'plain', [a[0], up, a[1]], [b[0], up, b[1]], [c[0], up, c[1]], [e[0], up, e[1]], IN, 0x9a9c98);
        // stoelen in vakken met een trap ertussen
        const n = Math.max(1, Math.round(L / (hi ? 3.6 : 9))), t = (f: number, v: number): P3 => { const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, m = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, w = 0.3; return [x + (e[0] - a[0]) / m * w, v, z + (e[1] - a[1]) / m * w]; };
        naar('plain', [a[0], y, a[1]], [b[0], y, b[1]], [b[0], up, b[1]], [a[0], up, a[1]], IN, 0x868884);
        for (let s = 0; s < n; s++) { const trap = s % 3 === 2 ? 0.28 : 0.03, col = r() < wit ? WIT : r() < 0.5 ? GROEN : GROEN2; naar('plain', t((s + 0.03) / n, up), t((s + 1 - trap) / n, up), t((s + 1 - trap) / n, up + 0.48), t((s + 0.03) / n, up + 0.48), IN, col); } }
    }
  };
  const voet = FIELD + 0.9;
  tribune(0, voet, ONDER, (FLOOR - voet) / ONDER, 0.16);
  tribune(OMLOOP - 1, CEIL + 0.9, BOVEN, 0.4, 0.05);
  const wandring = (d: number, y0: number, y1: number, col: number, mat: 'plain' | 'glass' = 'plain') => l2(ring(d)).forEach((a, i, p) => { const b = p[(i + 1) % 8]; naar(mat, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [0, (y0 + y1) / 2, 0], col); });
  wandring(0, FIELD, voet, GROEN2);                                           // boarding, zonder reclame
  wandring(OMLOOP - 1, CEIL - 0.3, CEIL + 0.9, GROEN);                        // rand van de bovenste ring
  l2(ring(OMLOOP - 1)).forEach((a, i, p) => { const b = p[(i + 1) % 8], q = l2(ring(OMLOOP)), c = q[(i + 1) % 8], e = q[i]; naar('plain', [a[0], CEIL - 0.3, a[1]], [b[0], CEIL - 0.3, b[1]], [c[0], CEIL, c[1]], [e[0], CEIL, e[1]], [0, -40, 0], 0x9b9d99); });
  wandring(OMLOOP - 1 + BOVEN * VAK, CEIL + 0.9 + BOVEN * 0.4, EAVE + 0.4, 0xb9bbb6);
  // hek langs de omloop
  for (const h of [0.45, 0.8, 1.12]) tube(k, 'metal', l2(ring(OMLOOP + 0.25)).map(([x, z]): P3 => [x, FLOOR + h, z]), 0.03, 0xb9bec2, true);
  sides(k, l2(ring(OMLOOP + 0.25)), FLOOR, (len) => { const n = Math.ceil(len / 2.5); for (let j = 0; j <= n; j++) k.box('metal', -len / 2 + j * len / n, 0, 0, 0.06, 1.12, 0.06, 0xb9bec2); });
  sides(k, l2(ring(OMLOOP + 4)), FLOOR, (len) => { const n = Math.max(1, Math.round(len / 9)); for (let j = 0; j < n; j++) { const x = -len / 2 + (j + 0.5) * len / n; k.box('plain', x, 0, 0, 0.6, CEIL - FLOOR, 0.6, BETON); k.box('window-lit', x, CEIL - FLOOR - 0.12, 2, 1.6, 0.08, 0.25); } });
  for (const [x, z] of KIOSK) k.at(x - OX, FLOOR, z - OZ, Math.atan2(OX - x, OZ - z), () => { k.box('plain', 0, 0, 0, 6, 2.9, 2.6, GROEN2); k.box('window-lit', 0, 1.1, 1.28, 5, 1.2, 0.1); k.box('plain', 0, 0.95, 1.5, 5.4, 0.12, 0.6, WIT); });

  // ---------- veld: dankzij de veldverwarming groen midden in de winter ----------
  const f = l2(ring(0)), M = (x: number, z: number): P2 => [x - OX, z - OZ], X0 = 1940, X1 = 2008, Z0 = 1129, Z1 = 1234, MX = 1974, MZ = 1181.5;
  k.cap('snow', f, FIELD); k.loft('plain', [{ y: FIELD - 0.6, pts: f }, { y: FIELD, pts: f }], DONKER, false, true);
  const vlak = (x0: number, z0: number, x1: number, z1: number, y: number, col: number) => { const a = M(x0, z0), b = M(x1, z1); naar('plain', [a[0], y, a[1]], [b[0], y, a[1]], [b[0], y, b[1]], [a[0], y, b[1]], IN, col); };
  for (let i = 0; i < 18; i++) vlak(X0 - 2, Z0 - 2 + i * 109 / 18, X1 + 2, Z0 - 2 + (i + 1) * 109 / 18, FIELD + 0.04, i % 2 ? 0x3f7d3a : 0x4a8c42);
  const L = FIELD + 0.08, lijn = (x0: number, z0: number, x1: number, z1: number) => vlak(Math.min(x0, x1) - 0.06, Math.min(z0, z1) - 0.06, Math.max(x0, x1) + 0.06, Math.max(z0, z1) + 0.06, L, 0xffffff);
  lijn(X0, Z0, X1, Z0); lijn(X0, Z1, X1, Z1); lijn(X0, Z0, X0, Z1); lijn(X1, Z0, X1, Z1); lijn(X0, MZ, X1, MZ);
  for (const [z, s] of [[Z0, 1], [Z1, -1]] as const) {
    for (const [w, d] of [[20.16, 16.5], [9.16, 5.5]]) { lijn(MX - w, z, MX - w, z + s * d); lijn(MX + w, z, MX + w, z + s * d); lijn(MX - w, z + s * d, MX + w, z + s * d); }
    const p = (x: number, y: number, dz = 0): P3 => [MX + x - OX, FIELD + y, z - s * dz - OZ];
    tube(k, 'plain', [p(-3.66, 0), p(-3.66, 2.44), p(3.66, 2.44), p(3.66, 0)], 0.06, 0xffffff); tube(k, 'plain', [p(-3.66, 2.44), p(-3.66, 0, 2)], 0.03, 0xffffff); tube(k, 'plain', [p(3.66, 2.44), p(3.66, 0, 2)], 0.03, 0xffffff);
  }
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, b = ((i + 1) / 40) * Math.PI * 2, q = (t: number, R: number): P3 => [MX - OX + Math.cos(t) * R, L, MZ - OZ + Math.sin(t) * R]; naar('plain', q(a, 9.09), q(b, 9.09), q(b, 9.21), q(a, 9.21), IN, 0xffffff); }

  const g = k.finish('euroborg'); g.traverse((o) => { if (o instanceof THREE.Mesh && o.name === 'euroborg-brick') { o.material = beton(); o.name = 'euroborg-beton'; } });
  return g;
}

/** Muur als dunne strook, zodat je er niet doorheen loopt. */
const muur = (a: XZ, b: XZ, y0: number, y1: number, dik = 0.3) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * dik / 2, nz = (b[0] - a[0]) / l * dik / 2;
  return { outer: [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]] as XZ[], y0: Y + y0, y1: Y + y1 }; };
const om = (p: XZ[]): [XZ, XZ][] => p.map((a, i) => [a, p[(i + 1) % p.length]]);
const op = ([a, b]: [XZ, XZ], t: number): XZ => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * (0.5 + t / l), a[1] + (b[1] - a[1]) * (0.5 + t / l)]; };

export const stadion: Landmark = {
  id: 'euroborg', name: 'Euroborg', replaces: ['0014100010953806'], position: [OX, Y, OZ], rotationY: 0,
  build: ({ quality }) => build(quality),
  // Onder de tribunes weet de hoogtekaart niets; zonder dit ligt er een sneeuwhelling over de onderste rijen.
  level: { outer: inset(GEVEL, 7), y: 1.2 },
  walkable: strook(GEVEL, OMLOOP).map((outer) => ({ outer, y: Y + FLOOR })),
  colliders: [
    ...om(GLAS).flatMap((s, i) => (POORT[i] ? [muur(s[0], op(s, -POORT[i] / 2), -2, CEIL), muur(op(s, POORT[i] / 2), s[1], -2, CEIL)] : [muur(...s, -2, CEIL)])),
    ...om(GEVEL).map((s) => muur(...s, CEIL, EAVE, 0.6)),
    ...om(ring(OMLOOP + 0.25)).map((s) => muur(...s, -7, FLOOR + 3)),
    ...KIOSK.map(([x, z]) => { const a = Math.atan2(OX - x, OZ - z), c = Math.cos(a), s = Math.sin(a); return { outer: ([[-3, -1.4], [3, -1.4], [3, 1.6], [-3, 1.6]] as XZ[]).map(([u, v]): XZ => [x + u * c + v * s, z - u * s + v * c]), y0: Y - 1, y1: Y + 3.2 }; }),
  ],
};
