// Buildings on the Noorderhaven: the warehouses Engeland and Albion and the corner house Hoek van Ameland.
import * as THREE from 'three';
import type { Landmark } from './types';
import { Kit, type MatName, type Opening, type P2, type P3 } from './kit';

const SNOW = 0xf4f8ff, GREEN = 0x22382e;

/** Text on a flat panel, as one extra mesh. */
function sign(w: number, h: number, pos: P3, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  draw(c.getContext('2d')!, c.width, c.height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.7 }));
  m.position.set(...pos); m.name = 'sign'; m.receiveShadow = true;
  return m;
}

interface Niche { x: number; w: number; y0: number; y1: number; windows: Opening[] }

/** Brick wall with shallow arched recesses that hold their own windows. */
function nicheWall(k: Kit, c: number, outline: P2[], openings: Opening[], niches: Niche[], d = 0.13): void {
  k.wall('brick', c, outline, [...openings, ...niches.map((n): Opening => ({ x: n.x, y: n.y0, w: n.w, h: n.y1 - n.y0, arch: n.w / 2, depth: d, fill: 'none', sill: null }))]);
  for (const n of niches) k.at(0, 0, -d, 0, () => k.wall('brick', new THREE.Color(c).multiplyScalar(0.9).getHex(), [[n.x, n.y0], [n.x + n.w, n.y0], [n.x + n.w, n.y1], [n.x, n.y1]], n.windows));
}

/** Wall in the frame of the building from a to b ([x, z]); the outside is on the right-hand side of a -> b seen from above. */
function side(k: Kit, mat: MatName, c: number, a: P2, b: P2, y0: number, y1: number, open: (len: number) => Opening[] = () => []): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  k.at(a[0], 0, a[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => k.wall(mat, c, [[0, y0], [l, y0], [l, y1], [0, y1]], open(l)));
}

/** Regular grid of windows. */
const rows = (len: number, n: number, ys: number[], w: number, h: number, more: Partial<Opening> = {}, r = Math.random): Opening[] =>
  ys.flatMap((y) => Array.from({ length: n }, (_, i): Opening => ({ x: (len * (i + 0.5)) / n - w / 2, y, w, h, fill: r() < 0.5 ? 'lit' : 'dark', ...more })));

/** Row of small blocks under a cornice. */
function dentils(k: Kit, x0: number, x1: number, y: number, z: number, c: number, step = 0.34): void {
  const n = Math.round((x1 - x0) / step);
  for (let i = 0; i < n; i++) k.box('plain', c, x0 + ((x1 - x0) * (i + 0.5)) / n, y, z, step * 0.5, 0.2, 0.16, 's');
}

// Frame: origin at the middle of the front, ground level, +z towards the harbour.
function albion(): THREE.Object3D {
  const k = new Kit(41), B = 0xa4573a, W = 5.6, D = 32, E = 17, K: P2 = [4.2, 20.2], T = 23, white = 0xe8e6df, zinc = 0x9ba3a8;
  const small = (x: number, y: number): Opening => ({ x: x - 0.33, y: y - 0.4, w: 0.66, h: 0.8, cols: 1, rows: 1, fill: k.rand() < 0.45 ? 'lit' : 'dark', frame: 0xf0ede4 });
  const tall = (x: number, y: number): Opening => ({ x: x - 0.52, y: y - 1.0, w: 1.04, h: 2.0, cols: 2, rows: 3, fill: k.rand() < 0.6 ? 'lit' : 'dark', frame: 0x2c4a3c, sill: 0xe4e0d4 });
  const R = [5.3, 8.2, 10.7, 13.3, 15.7];
  // Ground floor in white plaster with four arched openings.
  k.wall('plain', white, [[-W, -0.5], [W, -0.5], [W, 3.4], [-W, 3.4]], [
    { x: -4.7, y: 0.5, w: 1.3, h: 2.2, arch: 0.25, fill: 'lit', cols: 2, rows: 3, frame: GREEN }, { x: -2.1, y: 0.5, w: 1.3, h: 2.2, arch: 0.25, fill: 'dark', cols: 2, rows: 3, frame: GREEN },
    { x: 0.6, y: 0.02, w: 1.5, h: 2.75, arch: 0.3, fill: 'lit', cols: 2, rows: 3, frame: GREEN, sill: null }, { x: 2.8, y: 0.02, w: 1.9, h: 2.7, arch: 0.3, fill: 'door', color: 0x24292a, frame: 0x24292a }]);
  k.box('plain', white, 0, 3.32, 0.05, W * 2 + 0.1, 0.16, 0.14, 's'); k.snow(0, 3.48, 0.05, W * 2 + 0.1, 0.14, 0.05);
  nicheWall(k, B, [[-W, 3.4], [W, 3.4], [W, E], K, [0.75, T - 0.2], [-0.75, T - 0.2], [-K[0], K[1]], [-W, E]],
    [...[-2.75, 2.5].flatMap((x) => [...R, 18.7].filter((y) => !(x < 0 && y === 8.2)).map((y) => tall(x, y))),
      { x: -3.27, y: 7.5, w: 1.04, h: 2.1, fill: 'door', color: GREEN, frame: 0xf0ede4 },
      { x: -1.35, y: 18.5, w: 2.5, h: 1.25, arch: 1.25, fill: 'lit', cols: 4, rows: 1, frame: 0xf4f2ea }],
    [{ x: -4.95, w: 1.05, y0: 3.9, y1: 17, windows: R.map((y) => small(-4.42, y)) }, { x: -1.5, w: 1.25, y0: 3.9, y1: 17.6, windows: R.map((y) => small(-0.88, y)) },
      { x: -0.1, w: 1.25, y0: 3.9, y1: 17.6, windows: R.map((y) => small(0.52, y)) }, { x: 3.9, w: 1.05, y0: 3.9, y1: 17, windows: R.map((y) => small(4.42, y)) }]);
  k.box('plain', 0xf4f2ea, -0.1, 18.5, -0.03, 0.22, 1.25, 0.1);
  // Two white hoist housings.
  for (const x of [-3.05, 2.35]) { k.box('plain', 0xeeeeea, x, 20.1, 0.4, 0.8, 0.75, 0.8, 's'); k.snow(x, 20.85, 0.4, 0.8, 0.8, 0.1); k.bar('metal', 0x333638, [x, 20.1, 0.5], [x, 19.75, 0.5], 0.06); }
  // Coping on the gable and the chimney on top.
  const edge: P2[] = [[-W - 0.05, E], [-K[0], K[1]], [-0.75, T - 0.15], [0.75, T - 0.15], K, [W + 0.05, E]];
  for (let i = 0; i + 1 < edge.length; i++) { k.bar('plain', 0x8d4a33, [edge[i][0], edge[i][1] + 0.08, -0.12], [edge[i + 1][0], edge[i + 1][1] + 0.08, -0.12], 0.4, 0.18); k.bar('snow', SNOW, [edge[i][0], edge[i][1] + 0.2, -0.12], [edge[i + 1][0], edge[i + 1][1] + 0.2, -0.12], 0.36, 0.09); }
  k.box('brick', B, 0, T - 0.2, -0.5, 1.15, 1.9, 0.95, 'b'); k.box('plain', 0x8d4a33, 0, T + 1.7, -0.5, 1.3, 0.14, 1.1); k.snow(0, T + 1.84, -0.5, 1.2, 1, 0.12);
  for (const s of [1, -1]) k.at(s * W, 0, 0, 0, () => { k.box('plain', 0xd8d2c2, s * 0.1, E - 0.1, -0.1, 0.5, 0.3, 0.6); k.snow(s * 0.1, E + 0.2, -0.1, 0.5, 0.6, 0.08); });
  // Long side walls: plaster below, brick with five storeys above.
  for (const s of [1, -1]) {
    const a: P2 = s > 0 ? [W, 0] : [-W, -D], b: P2 = s > 0 ? [W, -D] : [-W, 0];
    side(k, 'plain', 0xb9b8b2, a, b, -0.5, 3.4, (l) => rows(l, 7, [0.9], 1.1, 1.6, { sill: null }, k.rand));
    side(k, 'brick', B, a, b, 3.4, E, (l) => rows(l, 9, R.map((y) => y - 0.95), 1.15, 1.75, { cols: 2, rows: 2, frame: 0x2c4a3c }, k.rand));
    // Mansard: steep dark slates, then a gentler slope under snow.
    const q = (m: MatName, c: number, p: P2, r: P2, z0: number, z1: number) => { const v: P3[] = [[s * p[0], p[1], z0], [s * p[0], p[1], z1], [s * r[0], r[1], z1], [s * r[0], r[1], z0]]; if (s > 0) k.quad(m, c, v[0], v[1], v[2], v[3]); else k.quad(m, c, v[1], v[0], v[3], v[2]); };
    q('tile', 0x3d434b, [W + 0.15, E], K, -0.3, -D);
    q('tile', 0x3d434b, [K[0] + 0.06, K[1]], [0, T], -0.3, -D);
    q('snow', SNOW, [K[0] - 0.1, K[1] + 0.2], [0, T + 0.16], -0.45, -D);
    q('snow', SNOW, [K[0] - 0.1, K[1] + 0.05], [K[0] - 0.1, K[1] + 0.2], -0.45, -D);
    k.box('plain', 0xd9d6cc, s * (W + 0.18), E - 0.12, -D / 2, 0.36, 0.2, D - 0.4); k.snow(s * (W + 0.18), E + 0.08, -D / 2, 0.36, D - 0.4, 0.08);
    for (let i = 0; i < 7; i++) {
      const z = -3.2 - i * 4.3, x = s * (W - 0.55);
      k.box('plain', 0x4a5158, x, E + 0.35, z, 1.5, 2.35, 1.5, 'b' + (s > 0 ? 'e' : 'w'));
      side(k, 'plain', 0x4a5158, s > 0 ? [W + 0.2, z + 0.75] : [-W - 0.2, z - 0.75], s > 0 ? [W + 0.2, z - 0.75] : [-W - 0.2, z + 0.75], E + 0.35, E + 2.7, () => [{ x: 0.2, y: E + 0.65, w: 1.1, h: 1.8, fill: k.rand() < 0.6 ? 'lit' : 'dark', sill: null }]);
      k.snow(x, E + 2.7, z, 1.6, 1.6, 0.14);
    }
  }
  // Balconies along the east side.
  for (const y of R.slice(0, 4).map((v) => v - 1.05)) {
    k.box('plain', 0x4a4d4e, W + 0.75, y, -19, 1.5, 0.18, 21); k.snow(W + 0.8, y + 0.18, -19, 1.3, 20.8, 0.06);
    k.railing([[W + 0.05, y + 0.18, -8.55], [W + 1.45, y + 0.18, -8.55], [W + 1.45, y + 0.18, -29.4]], { color: 0x33383a, step: 1.9, rails: 4 });
  }
  // Block of flats behind, standing across the warehouse.
  const H = 30.9, t: P2[] = [[-13.5, -D], [4.9, -D], [4.9, -37.5], [-13.5, -37.5]];
  t.forEach((a, i) => {
    const b = t[(i + 1) % 4], n = i % 2 ? 2 : 7;
    side(k, 'brick', 0xa86246, a, b, -0.5, H, (l) => rows(l, n, [3, 6, 9, 12, 15, 18, 21, 24, 27], 1.5, 1.4, { cols: 2, rows: 1 }, k.rand).filter((o) => i !== 0 || o.x < 6.2 || o.y > 22));
  });
  k.box('plain', 0x8f9496, -4.3, H, -D - 2.75, 18.6, 0.25, 5.7); k.snow(-4.3, H + 0.25, -D - 2.75, 18.4, 5.5, 0.18);
  k.prism('brick', 0xa86246, [[-14.4, -49.3], [0.6, -49.6], [9.5, -50.9], [9.8, -35.7], [4.9, -35.7], [4.9, -37.5], [-13.5, -37.5]], -0.5, 19, { bottom: false, topMat: 'snow', topColor: SNOW });
  // Stair and lift tower on the quay with the overhead bridge.
  const tx = -2.3, tw = 2.7, tz0 = 7.4, tz1 = 10.5, th = 9.95;
  k.at(tx - tw / 2, 0, tz1, 0, () => k.wall('plain', zinc, [[0, -0.5], [tw, -0.5], [tw, th - 0.35], [tw / 2, th], [0, th - 0.35]], [0, 1, 2, 3].map((i) => ({ x: 0.16, y: 0.25 + i * 2.32, w: tw - 0.32, h: 2.2, cols: 2, rows: 1, fill: i % 2 ? 'dark' : 'lit', frame: 0xe8eaea, sill: null, depth: 0.08 }))));
  side(k, 'plain', zinc, [tx + tw / 2, tz1], [tx + tw / 2, tz0], -0.5, th - 0.35);
  side(k, 'plain', zinc, [tx - tw / 2, tz0], [tx - tw / 2, tz1], -0.5, th - 0.35);
  side(k, 'plain', zinc, [tx + tw / 2, tz0], [tx - tw / 2, tz0], -0.5, th - 0.35);
  for (let i = 0; i < 8; i++) for (const s of [1, -1]) k.box('metal', 0xaab1b5, tx + s * (tw / 2 + 0.02), -0.4, tz0 + 0.25 + i * 0.38, 0.05, th, 0.05, 'tb');
  for (const s of [1, -1]) { const a: P3 = [tx + s * 1.45, th - 0.32, tz1 + 0.1], b: P3 = [tx + s * 1.45, th - 0.32, tz0 - 0.1], c: P3 = [tx, th + 0.1, tz0 - 0.1], d: P3 = [tx, th + 0.1, tz1 + 0.1]; if (s > 0) k.quad('snow', SNOW, a, b, c, d); else k.quad('snow', SNOW, b, a, d, c); }
  k.box('metal', zinc, tx, 6.75, tz0 / 2, 2.3, 0.75, tz0, 'ns'); k.box('plain', 0x6d7376, tx, 6.7, tz0 / 2, 1.9, 0.08, tz0, 'ns'); k.snow(tx, 7.5, tz0 / 2, 2.2, tz0, 0.08);
  for (const s of [1, -1]) k.railing([[tx + s * 1.1, 7.5, 0.05], [tx + s * 1.1, 7.5, tz0]], { color: 0x8d9599, step: 1.2, rails: 4 });
  const g = k.build('pakhuis-albion');
  g.add(sign(3.5, 1.15, [-0.1, 20.75, 0.03], (c, w, h) => {
    c.fillStyle = '#f6f2e6'; c.font = `bold ${h * 0.5}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    // Letters follow the arch of the window below.
    [...'ALBION'].forEach((l, i) => { const a = (i - 2.5) * 0.235; c.save(); c.translate(w / 2 + Math.sin(a) * w * 0.68, h * 0.42 + (1 - Math.cos(a)) * w * 0.68); c.rotate(a); c.fillText(l, 0, 0); c.restore(); });
  }));
  return g;
}

// Frame: origin at the left end of the front (seen from the harbour), +x to the tower.
function engeland(): THREE.Object3D {
  const k = new Kit(42), B = 0x96452f, TB = 0x9c4630, M = 10.1, W = 15.4, dark = 0x262b2a, yellow = 0xd8c48a;
  const big = (x: number, y: number, h = 1.85): Opening => ({ x: x - 0.7, y, w: 1.4, h, arch: 0.22, cols: 2, rows: 3, fill: k.rand() < 0.65 ? 'lit' : 'dark', frame: dark, sill: 0x8a4a35 });
  const tiny = (x: number, y: number): Opening => ({ x: x - 0.27, y, w: 0.54, h: 0.8, arch: 0.27, cols: 1, rows: 1, fill: k.rand() < 0.5 ? 'lit' : 'dark', frame: dark, sill: null });
  const ys = [1.3, 4.3, 6.8, 9.2], F = [0.35, 3.85, 6.3, 8.75];
  nicheWall(k, B, [[0, -0.5], [M, -0.5], [M, 11.3], [8.25, 11.3], [8.25, 13.6], [1.95, 13.6], [1.95, 11.3], [0, 11.3]],
    [...[3.17, 7.17].flatMap((x) => F.map((y, i) => big(x, y, i ? 1.85 : 2.35))), ...[2.95, 7.35].map((x): Opening => ({ x: x - 0.45, y: 11.85, w: 0.9, h: 1.05, fill: 'dark', frame: dark, sill: null }))],
    [1.2, 5.17, 9.05].map((x, i) => ({ x: x - 0.42, w: 0.84, y0: 0.7, y1: i === 1 ? 12.7 : 10.9, windows: [...ys, ...(i === 1 ? [11.3] : [])].map((y) => tiny(x, y)) })));
  // Open iron shutters beside every loading door, and the hoist hatches standing out at the top.
  for (const x of [3.17, 7.17]) F.forEach((y, i) => { for (const s of [1, -1]) { const h = i ? 1.8 : 2.3; k.box('plain', dark, x + s * 1.12, y, 0.06, 0.76, h, 0.06, 's'); for (const f of [0.2, 0.75]) k.box('metal', 0x3c4241, x + s * 1.12, y + h * f, 0.1, 0.7, 0.06, 0.02, 's'); } });
  for (const x of [2.5, 3.4, 6.9, 7.8]) k.box('plain', dark, x, 11.85, 0.42, 0.06, 1.05, 0.8);
  k.box('plain', yellow, 5.1, 13.6, 0.1, 6.6, 0.24, 0.5); k.snow(5.1, 13.84, 0.1, 6.6, 0.5, 0.1); dentils(k, 1.95, 8.25, 13.38, 0.09, yellow);
  for (const [a, b] of [[-0.12, 1.95], [8.25, M]]) { k.box('plain', yellow, (a + b) / 2, 11.3, 0.1, b - a, 0.22, 0.45); k.snow((a + b) / 2, 11.52, 0.1, b - a, 0.45, 0.08); dentils(k, a + 0.1, b, 11.08, 0.09, yellow); }
  // Mansard with orange tiles; the raised part of the front stands in it as a wide dormer.
  const z1 = -8.5, top = 14.2, a: P3 = [0, 11.5, 0], b: P3 = [M, 11.5, 0], c: P3 = [M, top, -1.4], d: P3 = [1.4, top, -1.4];
  k.quad('tile', 0xa8542f, a, b, c, d); k.quad('tile', 0xa8542f, [0, 11.5, z1], a, d, [1.4, top, z1]);
  k.box('brick', B, 5.1, 11.3, -0.85, 6.3, 2.3, 1.7, 'nb'); k.snow(5.1, 13.6, -0.75, 6.2, 1.4, 0.16);
  for (const x of [1.35, 9.1]) { k.box('plain', 0x34393a, x, 11.75, -0.85, 0.85, 1.75, 1.3, 'nb'); k.at(x - 0.425, 11.75, -0.2, 0, () => k.wall('plain', 0x34393a, [[0, 0], [0.85, 0], [0.85, 1.75], [0, 1.75]], [{ x: 0.1, y: 0.15, w: 0.65, h: 1.45, cols: 1, rows: 1, fill: 'lit', frame: 0x222627, sill: null }])); k.snow(x, 13.5, -0.8, 0.95, 1.3, 0.1); }
  k.quad('snow', SNOW, [1.4, top + 0.14, -1.4], [M, top + 0.14, -1.4], [M, top + 0.14, z1], [1.4, top + 0.14, z1]); k.quad('snow', SNOW, [1.4, top, -1.4], [M, top, -1.4], [M, top + 0.14, -1.4], [1.4, top + 0.14, -1.4]);
  side(k, 'brick', B, [0, z1], [0, 0], -0.5, 11.5, (l) => rows(l, 3, [4.3, 6.8, 9.2], 0.8, 1.2, { arch: 0.2 }, k.rand));
  side(k, 'brick', B, [M, z1], [0, z1], -0.5, top + 0.14);
  // White steel roof house and the glass link to the tower.
  const h0 = 3.3, h1 = 7.5, zf = -4, zb = -12, e = 18.6, r = 20.9, hm = (h0 + h1) / 2, steel = 0xd9dcdc;
  k.at(0, 0, zf, 0, () => k.wall('plain', steel, [[h0, top], [h1, top], [h1, e], [hm, r], [h0, e]], [{ x: 4.9, y: 14.6, w: 0.8, h: 0.8, cols: 1, rows: 1, fill: 'dark', frame: 0x44494b, sill: null }, { x: 5.9, y: 17.3, w: 0.95, h: 0.8, cols: 1, rows: 1, fill: 'lit', frame: 0x44494b, sill: null }]));
  for (let x = h0 + 0.12; x < h1; x += 0.3) if (Math.abs(x - 5.3) > 0.5 && Math.abs(x - 6.37) > 0.6) k.box('plain', 0xb4b8b8, x, top, zf + 0.02, 0.06, (x < hm ? e + ((x - h0) / (hm - h0)) * (r - e) : r - ((x - hm) / (h1 - hm)) * (r - e)) - top, 0.05, 'sb');
  side(k, 'plain', steel, [h1, zf], [h1, zb], top, e); side(k, 'plain', steel, [h0, zb], [h0, zf], top - 11, e);
  k.at(0, 0, zb, Math.PI, () => k.wall('plain', steel, [[-h1, 3], [-h0, 3], [-h0, e], [-hm, r], [-h1, e]]));
  k.at(hm, 0, 0, 0, () => k.gableRoof(h1 - h0, zb - 0.1, zf + 0.12, e, r, 0x9ba0a0, 0.08));
  k.at(h1, 0, zf - 0.8, 0, () => k.wall('plain', 0x5b6164, [[0, top], [M - h1, top], [M - h1, 17.2], [0, 17.2]], [{ x: 0.15, y: top + 0.2, w: M - h1 - 0.3, h: 2.2, cols: 2, rows: 1, fill: 'lit', frame: 0x5b6164, sill: null }]));
  k.box('plain', 0x5b6164, (h1 + M) / 2, 17.2, zf - 2.9, M - h1, 0.2, 4.6); k.snow((h1 + M) / 2, 17.4, zf - 2.9, M - h1, 4.6, 0.12);
  // Silo tower: closed brick, four slits at the top, gate and sign below.
  const H = 17.95, slits: Opening[] = [1.25, 2.2, 3.15, 4.1].map((x) => ({ x: x - 0.25, y: 13.3, w: 0.5, h: 3.4, cols: 1, rows: 4, fill: 'lit', frame: 0x3a4042, sill: null, depth: 0.2 }));
  k.at(M, 0, 0.1, 0, () => {
    const w = W - M;
    k.wall('brick', TB, [[0, -0.5], [w, -0.5], [w, H], [0, H]], [...slits, { x: 0.7, y: 0.02, w: 3.4, h: 2.75, cols: 4, rows: 2, fill: 'dark', frame: 0x2b3031, sill: null, depth: 0.35 }]);
    k.box('metal', 0x2a2d2e, 2.68, 4.3, 0.08, 0.13, 9.3, 0.13, 'b'); for (const y of [6.8, 9.6, 12.4]) k.box('metal', 0x2a2d2e, 2.68, y, 0.08, 0.3, 0.25, 0.16);
    k.box('plain', 0x2c3031, w / 2, 3.0, 0.14, w - 0.1, 1.25, 0.26, 's'); k.snow(w / 2, 4.25, 0.14, w - 0.1, 0.26, 0.08);
    for (let i = 0; i < 9; i++) k.box('plain', 0x7f3724, w / 2, 16.95 + i * 0.1, 0.02, w, 0.05, 0.05, 's');
  });
  side(k, 'brick', TB, [W, 0.1], [W + 0.3, -15], -0.5, H, (l) => rows(l, 5, [4, 7, 10, 13.3], 0.9, 1.5, {}, k.rand));
  side(k, 'brick', TB, [M, -15], [M, 0.1], -0.5, H); side(k, 'brick', TB, [W + 0.3, -15], [M, -15], -0.5, H);
  k.box('plain', 0xe9e4d2, (M + W) / 2 + 0.1, H, -7.4, W - M + 0.65, 0.4, 15.6); k.snow((M + W) / 2 + 0.1, H + 0.4, -7.4, W - M + 0.6, 15.5, 0.18);
  // Low part in the middle and the block at the back.
  k.box('brick', B, M / 2, -0.5, -13.2, M - 0.05, 3.9, 9.4, 'bns'); k.snow(M / 2, 3.4, -13.2, M - 0.1, 9.4, 0.14);
  k.prism('brick', 0x8a4a38, [[0.2, -17.6], [15.8, -17.6], [16, -27.7], [5.8, -28.3], [0.6, -28.4]], -0.5, 14.1, { bottom: false, topMat: 'snow', topColor: SNOW });
  const g = k.build('pakhuis-engeland');
  g.add(sign(5.1, 0.98, [(M + W) / 2, 3.62, 0.39], (x, w, h) => { x.fillStyle = '#f3f0e6'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f2324'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold ${h * 0.68}px Arial Narrow, Arial, sans-serif`; [...'ENGELAND'].forEach((l, i) => x.fillText(l, w * (0.145 + i * 0.1015), h * 0.54)); }));
  return g;
}

/** Moves every edge i -> i+1 of a polygon inwards by d[i]. */
function inset(p: P2[], d: number[]): P2[] {
  const n = p.length, area = p.reduce((s, a, i) => s + a[0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * a[1], 0), w = Math.sign(area);
  const line = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { o: [a[0] - u[1] * d[i] * w, a[1] + u[0] * d[i] * w] as P2, u }; });
  return p.map((_, i) => { const a = line[(i + n - 1) % n], b = line[i], c = a.u[0] * b.u[1] - a.u[1] * b.u[0], t = ((b.o[0] - a.o[0]) * b.u[1] - (b.o[1] - a.o[1]) * b.u[0]) / c; return [a.o[0] + a.u[0] * t, a.o[1] + a.u[1] * t]; });
}

const HX = -325, HZ = -243;
// Frame: world axes, origin inside the house, ground level.
function ameland(): THREE.Object3D {
  const k = new Kit(43), white = 0xe6e8ea, line = 0xf4f4f0, black = 0x2c3037, E = 11;
  const p = ([[-320.75, -251.47], [-328.63, -244.99], [-330.01, -240.75], [-328.28, -237.01], [-318.7, -244.05]] as P2[]).map(([x, z]): P2 => [x - HX, z - HZ]);
  const len = (i: number) => Math.hypot(p[(i + 1) % 5][0] - p[i][0], p[(i + 1) % 5][1] - p[i][1]);
  const win = (l: number, n: number, w: number): Opening[] => ([[0.45, 2.55], [3.75, 2.5], [7.65, 2.2]] as P2[]).flatMap(([y, h]) => Array.from({ length: n }, (_, i): Opening => ({ x: (l * (i + 0.5)) / n - w / 2, y, w, h, cols: 2, rows: 4, frame: 0x39434a, sill: 0x4a5257, depth: 0.12, fill: k.rand() < 0.62 ? 'lit' : 'dark' })));
  [5, 2, 2].forEach((n, i) => {
    const l = len(i);
    side(k, 'plain', white, p[i], p[i + 1], -0.5, E, () => {
      const o = win(l, n, i ? 1.12 : 1.02);
      if (i === 2) { o[1] = { ...o[1], y: 0.05, h: 2.15, fill: 'door', color: 0x24292d, frame: line, sill: null }; o.push({ x: o[1].x, y: 2.35, w: o[1].w, h: 0.7, cols: 2, rows: 1, fill: 'lit', frame: 0x39434a, sill: null, depth: 0.12 }); }
      return o;
    });
    k.at(p[i][0], 0, p[i][1], Math.atan2(-(p[i + 1][1] - p[i][1]), p[i + 1][0] - p[i][0]), () => {
      for (const [y, h, d] of [[-0.4, 0.62, 0.1], [3.3, 0.14, 0.12], [7.1, 0.14, 0.12], [10.45, 0.1, 0.12], [E - 0.28, 0.3, 0.6]]) { k.box('plain', y < 0 ? 0xb9bec2 : line, l / 2, y, d / 2, l + d * 0.8, h, d, 's'); if (y > 0) k.snow(l / 2, y + h, d / 2, l + d * 0.7, d, Math.min(0.09, d / 2)); }
      if (i !== 1) return;
      // Pediment with the double eagle.
      const w = l + 0.5, x0 = -0.25, y0 = E + 0.02, y1 = E + 1.75;
      k.at(0, 0, 0.3, 0, () => {
        k.wall('plain', white, [[x0, y0], [x0 + w, y0], [l / 2, y1]]);
        for (const s of [0, 1]) { const q: P3 = [s ? x0 + w + 0.1 : x0 - 0.1, y0, 0.05], t: P3 = [l / 2, y1 + 0.05, 0.05]; k.bar('plain', line, q, t, 0.36, 0.2); k.bar('snow', SNOW, [q[0], q[1] + 0.14, 0.05], [t[0], t[1] + 0.14, 0.05], 0.38, 0.09); }
        for (const s of [0, 1]) { const q: P3[] = [[l / 2, y1, 0], [l / 2, y1, -3], [s ? x0 + w : x0, y0, -3], [s ? x0 + w : x0, y0, 0]]; if (s) k.quad('tile', black, q[3], q[2], q[1], q[0]); else k.quad('tile', black, q[0], q[1], q[2], q[3]); }
        for (const s of [1, -1]) for (let j = 0; j < 5; j++) k.bar('plain', 0x23262a, [l / 2 + s * 0.12, y0 + 0.62, 0.05], [l / 2 + s * (0.95 - j * 0.12), y0 + 0.62 - j * 0.12, 0.05], 0.08, 0.11);
        k.at(l / 2, y0 + 0.62, 0.02, 0, () => k.lathe('metal', 0xd9b23c, [[0, 0], [0.3, 0], [0.27, 0.12], [0, 0.14]], 8), Math.PI / 2); k.box('metal', 0xd9b23c, l / 2, y0 + 0.92, 0.08, 0.3, 0.22, 0.08);
      });
    });
  });
  side(k, 'brick', 0x8c4a38, p[3], p[4], -0.5, E + 0.1); side(k, 'brick', 0x8c4a38, p[4], p[0], -0.5, E, (l) => rows(l, 2, [4, 7.6], 1, 1.8, {}, k.rand));
  // Hipped roof with black glazed pantiles and a flat top.
  const out = inset(p, [-0.3, -0.3, -0.3, 0, -0.1]), inn = inset(p, [1.9, 1.9, 1.9, 0, 1.2]), T = E + 2.6;
  p.forEach((_, i) => {
    const j = (i + 1) % 5, a = out[i], b = out[j], c = inn[j], d = inn[i];
    const mixp = (u: P2, v: P2, y0: number, y1: number, t: number, up = 0): P3 => [u[0] + (v[0] - u[0]) * t, y0 + (y1 - y0) * t + up, u[1] + (v[1] - u[1]) * t];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, l0 = Math.hypot(d[0] - a[0], d[1] - a[1]) / 2;
    k.quad('tile', black, mixp(a, d, E, T, 0), mixp(b, c, E, T, 0), mixp(b, c, E, T, 1), mixp(a, d, E, T, 1), [[0, 0], [l, 0], [l * 0.85, l0], [l * 0.15, l0]]);
    if (i === 3) return;
    k.quad('snow', SNOW, mixp(a, d, E, T, 0.02, 0.07), mixp(b, c, E, T, 0.02, 0.07), mixp(b, c, E, T, 0.27, 0.05), mixp(a, d, E, T, 0.27, 0.05));
    // Pale hip ridges, as on the photo.
    if (i === 1 || i === 2) k.bar('plain', 0xb9bec2, mixp(a, d, E, T, 0, 0.05), mixp(a, d, E, T, 1, 0.05), 0.2, 0.12);
    k.bar('plain', 0xaab0b4, [d[0], T, d[1]], [c[0], T, c[1]], 0.22, 0.2);
  });
  k.prism('snow', SNOW, inn, T - 0.05, T + 0.13, { bottom: false });
  // Dormer and chimney on the long side.
  k.at(p[0][0], 0, p[0][1], Math.atan2(-(p[1][1] - p[0][1]), p[1][0] - p[0][0]), () => {
    const x = 6.4;
    k.box('plain', line, x, E + 0.55, -1.35, 1.9, 1.6, 1.8, 'nb'); k.at(x - 0.95, E + 0.55, -0.45, 0, () => k.wall('plain', line, [[0, 0], [1.9, 0], [1.9, 1.6], [0, 1.6]], [{ x: 0.2, y: 0.2, w: 1.5, h: 1.15, cols: 3, rows: 2, fill: 'lit', frame: 0x39434a, sill: null }]));
    k.box('plain', line, x, E + 2.15, -1.2, 2.2, 0.14, 1.9); k.snow(x, E + 2.29, -1.2, 2.2, 1.9, 0.12);
    k.box('brick', 0x8c4a38, 4.2, E + 0.2, -0.9, 0.95, 3.4, 0.8, 'b'); k.box('plain', 0x9a5a45, 4.2, E + 3.6, -0.9, 1.1, 0.16, 0.95); k.snow(4.2, E + 3.76, -0.9, 1, 0.85, 0.1);
    for (const s of [-0.22, 0.22]) k.cylinder('plain', 0xa8593c, 4.2 + s, E + 3.8, -0.9, 0.13, 0.45, 7, 0.1);
  });
  k.prism('brick', 0x8c4a38, ([[-319.9, -250.35], [-316.46, -245.7], [-313.9, -242.25], [-314.64, -241.8], [-317.71, -246.88], [-319.55, -245.75]] as P2[]).map(([x, z]): P2 => [x - HX, z - HZ]), -0.5, 8.6, { bottom: false, topMat: 'snow', topColor: SNOW });
  return k.build('hoek-van-ameland');
}

export const panden: Landmark[] = [
  { id: 'pakhuis-engeland', name: 'Pakhuis Engeland', replaces: ['0014100010911031'], position: [-210.34, 2.85, -391.84], rotationY: Math.atan2(7.36, 13.49), build: engeland },
  {
    id: 'pakhuis-albion', name: 'Pakhuis Albion', replaces: ['0014100010935165'], position: [-233.35, 2.74, -379.3], rotationY: Math.atan2(0.465, 0.885), build: albion,
    // You can walk below the overhead bridge, so its footprint is left out.
    colliders: [
      { outer: [[-260.12, -401.13], [-253.85, -404.94], [-243.4, -386.18], [-238.26, -376.72], [-228.37, -381.92], [-245.54, -413.14], [-241.27, -415.49], [-248.59, -428.81], [-255.93, -423.5], [-269.18, -416.21]], y0: 2.2, y1: 25 },
      { outer: [[-233.1, -371.5], [-230.7, -372.8], [-229.25, -370.05], [-231.65, -368.8]], y0: 2.2, y1: 12.7 },
    ],
  },
  { id: 'hoek-van-ameland', name: 'Hoek van Ameland', replaces: ['0014100010916330'], position: [HX, 2.1, HZ], rotationY: 0, build: ameland },
];
