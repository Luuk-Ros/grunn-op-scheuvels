import { Kit, noise2, type Cell, type Mat, type V3 } from './props-kit';

const SN: Mat = { c: '#eef2f8', p: 'snow' }, ROPE: Mat = { c: '#a08c67', r: 0.95, p: 'straw', s: false }, TAR: Mat = { c: '#15171a', r: 0.5, p: 'paint' }, VARN: Mat = { c: '#7b4522', r: 0.35, p: 'wood' }, STEEL: Mat = { c: '#8a9097', r: 0.4, m: 0.8 }, WHITE: Mat = { c: '#d9d5c8', r: 0.55, p: 'paint' };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const WIN: Cell[] = ['win0', 'win1', 'win2', 'win3'];

/** Raam met kozijn, roeden, vensterbank en sneeuwrandje; kijkt naar +z van het lokale stelsel. */
function windowAt(k: Kit, x: number, y: number, z: number, w: number, h: number, frame: Mat, lit: number, ry = 0, rx = 0) {
  k.at(x, y, z, () => {
    const c: Cell = lit > 0 ? WIN[Math.floor(k.rand() * 4)] : 'dark'; k.pane(c, w, h, 0, 0, -0.03, { c: '#ffffff', r: 0.12, e: lit, s: false });
    const t = 0.055; for (const s of [-1, 1]) { k.box(t, h + t * 2, 0.07, s * (w / 2 + t / 2), 0, 0, frame, { b: 0.008 }); k.box(w, t, 0.07, 0, s * (h / 2 + t / 2), 0, frame, { b: 0.008 }); }
    if (k.fine) { const n = Math.max(1, Math.round(w / 0.5)); for (let i = 1; i < n; i++) k.box(0.028, h, 0.035, -w / 2 + (w * i) / n, 0, -0.01, frame, { b: 0.005 }); k.box(w, 0.028, 0.035, 0, h * 0.2, -0.01, frame, { b: 0.005 }); k.box(w + 0.2, 0.035, 0.13, 0, -h / 2 - t - 0.01, 0.04, frame, { b: 0.008 }); k.slab(w + 0.16, 0.1, 0.05, 0, -h / 2 - t + 0.005, 0.05, { cell: 0.06, over: 0 }); }
  }, rx, ry);
}

/** Woonboot, ca. 15 x 4,4 m (vanaf seed 5 kort: 9,7 m); zonder loopplank bij quay = 0; lengte langs x, kade aan +z; y = 0 is het ijs, `quay` = kadehoogte erboven. */
export function houseboatGeometry(seed: number, d: number, quay = 1.4) {
  const k = new Kit(d, seed), L = seed >= 5 ? 9.7 : [15, 13, 16.5][seed % 3], B = 4.4, wall: Mat = { r: 0.72, p: 'planks', c: ['#17323a', '#54231d', '#2c3b2a', '#6a6f70', '#23262d'][seed % 5] }, tr: Mat = WHITE, cab = L - 2.6, cw = B - 1.1, h = 2.35, y0 = 0.52, cx = -0.3;
  // Betonnen bak met afgeronde hoeken, stootrand en vuile waterlijn.
  const ring = (u: number, y: number, g: number): V3 => { const a = u * Math.PI * 2, P = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.16); return [P(Math.cos(a)) * (L / 2 + g), y, P(Math.sin(a)) * (B / 2 + g)]; };
  k.grid(k.seg(64, 24), 4, (u, v) => ring(u, mix(-0.25, 0.5, v), 0), { c: '#23262a', r: 0.8, p: 'paint' }, { closeU: true, flip: true }); k.grid(k.seg(64, 24), 4, (u, v) => { const a = v * Math.PI; return ring(u, 0.4 - Math.cos(a) * 0.07, Math.sin(a) * 0.06); }, { c: '#3c2a1c', r: 0.9, p: 'wood' }, { closeU: true, flip: true });
  k.box(L - 0.08, 0.04, B - 0.08, 0, 0.5, 0, { c: '#5a4a3a', r: 0.9, p: 'planks' }); // Sneeuw op het gangboord, rond de opbouw.
  for (const s of [-1, 1]) k.slab(L - 0.1, 0.5, 0.11, 0, 0.51, s * (B / 2 - 0.27), { cell: 0.22, over: 0 }); for (const s of [-1, 1]) { const w = (L - cab) / 2 - s * cx; k.slab(w, B - 0.2, 0.13, s * (L / 2 - w / 2), 0.51, 0, { cell: 0.25, over: 0 }); }
  k.box(cab, h, cw, cx, y0 + h / 2, 0, wall, { b: 0.03 }); for (const X of [-1, 1]) for (const Z of [-1, 1]) k.box(0.13, h, 0.13, cx + X * (cab / 2 - 0.02), y0 + h / 2, Z * (cw / 2 - 0.02), tr, { b: 0.012 });
  k.box(cab + 0.5, 0.17, cw + 0.55, cx, y0 + h + 0.07, 0, tr, { b: 0.03 }); k.box(cab + 0.42, 0.05, cw + 0.47, cx, y0 + h + 0.17, 0, TAR); k.slab(cab + 0.5, cw + 0.55, 0.27, cx, y0 + h + 0.16, 0, { cell: 0.32, over: 0.03, wob: 0.06 });
  // Goot met ijspegels.
  if (k.fine) for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const x = cx + (k.rand() - 0.5) * (cab + 0.4), l = 0.05 + 0.2 * Math.pow(k.rand(), 2.2); k.tube([[x, y0 + h + 0.0, s * (cw / 2 + 0.262)], [x, y0 + h - l, s * (cw / 2 + 0.262)]], (t) => 0.011 * (1 - t) + 0.001, { c: '#c6d8ea', r: 0.12, s: false }, { sides: 5 }); }
  const doorX = cx + cab * 0.22, n = Math.floor(cab / 2.2);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = cx - cab / 2 + ((i + 0.5) * cab) / n; if (s > 0 && Math.abs(x - doorX) < 1.1) continue; const big = (i + seed) % 3 === 0; windowAt(k, x, y0 + 1.36, s * (cw / 2 + 0.05), big ? 1.45 : 1.0, 1.1, tr, k.rand() < 0.76 ? 1.5 : 0, s > 0 ? 0 : Math.PI); }
  windowAt(k, cx + cab / 2 + 0.05, y0 + 1.38, 0.35, 1.7, 1.15, tr, 1.45, Math.PI / 2); windowAt(k, cx - cab / 2 - 0.05, y0 + 1.38, 0, 1.2, 1.1, tr, 1.35, -Math.PI / 2);
  // Voordeur met glas, buitenlampje en mat.
  const door: Mat = { c: ['#a3341f', '#1f4a3a', '#c08a2c'][seed % 3], r: 0.4, p: 'paint' }; k.box(0.98, 2.1, 0.09, doorX, y0 + 1.06, cw / 2 + 0.01, tr, { b: 0.01 }); k.box(0.84, 1.98, 0.07, doorX, y0 + 1.03, cw / 2 + 0.05, door, { b: 0.01 }); windowAt(k, doorX, y0 + 1.5, cw / 2 + 0.122, 0.42, 0.55, door, 1.4); k.rod([doorX + 0.33, y0 + 1.0, cw / 2 + 0.08], [doorX + 0.33, y0 + 1.0, cw / 2 + 0.15], 0.025, STEEL, 8, true);
  k.lathe([[0.05, 0], [0.075, 0.03], [0.065, 0.17], [0.001, 0.22]], doorX + 0.72, y0 + 1.75, cw / 2 + 0.11, { c: '#ffd9a0', r: 0.3, e: 5, s: false }, 10); k.lathe([[0.1, 0.17], [0.02, 0.27], [0.001, 0.28]], doorX + 0.72, y0 + 1.75, cw / 2 + 0.11, TAR, 10);
  // Dak: kachelpijp, luik, fietskrat; achterdek: potten en brandhout.
  const px = cx - cab * 0.28; k.lathe([[0.1, 0], [0.1, 0.85], [0.13, 0.86], [0.13, 0.94], [0.08, 0.95]], px, y0 + h + 0.15, -0.6, STEEL, 12); k.lathe([[0.2, 1.05], [0.02, 1.18], [0.001, 1.19]], px, y0 + h + 0.15, -0.6, STEEL, 12); for (const a of [0, 2.1, 4.2]) k.rod([px + Math.sin(a) * 0.1, y0 + h + 1.05, -0.6 + Math.cos(a) * 0.1], [px + Math.sin(a) * 0.13, y0 + h + 1.21, -0.6 + Math.cos(a) * 0.13], 0.008, STEEL, 3);
  k.box(1.5, 0.42, 1.0, cx + cab * 0.12, y0 + h + 0.35, -0.2, wall, { b: 0.02 }); k.slab(1.6, 1.1, 0.2, cx + cab * 0.12, y0 + h + 0.55, -0.2, { cell: 0.15 });
  for (let i = 0; i < 3; i++) { const x = -L / 2 + 0.55 + i * 0.02, z = -1.2 + i * 0.8; k.lathe([[0.12, 0], [0.18, 0.28], [0.19, 0.3], [0.15, 0.3], [0.001, 0.27]], x, 0.55, z, { c: '#8a4a30', r: 0.9, p: 'paint' }, 12); if (k.fine) for (let b = 0; b < 16; b++) { const a = k.rand() * 6.3, r = 0.08 + k.rand() * 0.16, hh = 0.3 + k.rand() * 0.35; k.tube([[x, 0.8, z], [x + Math.cos(a) * r * 0.4, 0.82 + hh * 0.6, z + Math.sin(a) * r * 0.4], [x + Math.cos(a) * r, 0.82 + hh, z + Math.sin(a) * r]], 0.006, { c: '#33402a', r: 1 }, { steps: 3, sides: 3 }); } }
  if (k.fine) for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - r; i++) k.at(L / 2 - 0.5, 0.65 + r * 0.115, -1.6 + i * 0.13 + r * 0.065, () => k.tube([[-0.2, 0, 0], [0.2, 0, 0]], 0.06, { c: '#6b4c30', r: 0.95, p: 'wood' }, { sides: 7, caps: true }), 0, 0.05 * (k.rand() - 0.5));
  // Loopplank met leuning naar de kade.
  const z0 = B / 2 - 0.35, z1 = B / 2 + 1.5, sl = Math.atan2(quay - 0.58, z1 - z0), pl = Math.hypot(quay - 0.58, z1 - z0) + 0.35;
  if (quay > 0) {
  k.box(0.95, 0.06, pl, doorX, (quay + 0.6) / 2 + 0.03, (z0 + z1) / 2, { c: '#74583c', r: 0.9, p: 'planks' }, { rx: -sl, b: 0.01 }); k.slab(0.86, pl - 0.1, 0.05, doorX, (quay + 0.6) / 2 + 0.06, (z0 + z1) / 2, { rx: -sl, cell: 0.14, over: 0 });
  for (const s of [-1, 1]) { const at = (t: number, up: number): V3 => [doorX + s * 0.5, mix(0.6, quay + 0.03, t) + up, mix(z0, z1, t)]; for (const t of [0.03, 0.5, 0.97]) k.rod(at(t, -0.05), at(t, 0.92), 0.02, STEEL, 6); k.rod(at(0, 0.93), at(1, 0.93), 0.026, VARN, 7, true); if (k.fine) k.rod(at(0, 0.48), at(1, 0.48), 0.012, STEEL, 5); }
  }
  // Fenders en meertouwen.
  for (let i = 0; i < 4; i++) { const x = -L / 2 + 1.8 + (i * (L - 3.4)) / 3; k.at(x, 0.12, B / 2 + 0.1, () => k.tube(Array.from({ length: 13 }, (_, j) => [Math.cos(j * 0.5236) * 0.2, Math.sin(j * 0.5236) * 0.2, 0] as V3), 0.07, { c: '#101113', r: 0.95 }, { sides: 8, closed: true })); k.rod([x, 0.32, B / 2 + 0.06], [x, 0.55, B / 2 - 0.02], 0.01, ROPE, 4); }
  for (const s of [-1, 1]) { k.lathe([[0.06, 0], [0.05, 0.16], [0.09, 0.19], [0.09, 0.22], [0.001, 0.24]], s * (L / 2 - 0.35), 0.52, B / 2 - 0.3, TAR, 10); k.tube([[s * (L / 2 - 0.35), 0.66, B / 2 - 0.3], [s * (L / 2 + 0.25), 0.7, B / 2 + 0.6], [s * (L / 2 + 0.8), quay + 0.12, B / 2 + 1.7]], 0.016, ROPE, { steps: 8, sides: 5 }); }
  k.pane((['name0', 'name1', 'name2'] as Cell[])[seed % 3], 1.5, 0.25, cx - cab * 0.12, y0 + h - 0.12, cw / 2 + 0.035, { c: '#ffffff', r: 0.5, s: false }); return k.build();
}

/** Dezelfde woonboot of tjalk van ver: een paar dozen en verlichte ruiten, ca. 200 driehoeken. */
export function farBoatGeometry(kind: 'woonboot' | 'tjalk', seed: number) {
  const k = new Kit(0.05, seed); const boat = kind === 'woonboot', L = boat ? (seed >= 5 ? 9.7 : [15, 13, 16.5][seed % 3]) : seed % 2 ? 18 : 21, B = 4.35;
  if (boat) {
    const cab = L - 2.6, cw = B - 1.05, h = 2.35, y0 = 0.52, cx = -0.3, n = Math.floor(cab / 2.2); k.box(L, 0.75, B, 0, 0.13, 0, { c: '#23262a', r: 0.8, p: 'paint' }); k.box(L - 0.1, 0.1, B - 0.1, 0, 0.56, 0, SN);
    k.box(cab, h, cw, cx, y0 + h / 2, 0, { r: 0.72, p: 'planks', c: ['#17323a', '#54231d', '#2c3b2a', '#6a6f70', '#23262d'][seed % 5] }); k.box(cab + 0.5, 0.17, cw + 0.55, cx, y0 + h + 0.07, 0, WHITE); k.box(cab + 0.5, 0.25, cw + 0.52, cx, y0 + h + 0.28, 0, SN);
    const m: Mat = { c: '#ffffff', r: 0.12, e: 1.45, s: false }; for (const s of [-1, 1]) { for (let i = 0; i < n; i++) k.pane(WIN[(i + seed) % 4], (i + seed) % 3 ? 1 : 1.45, 1.1, cx - cab / 2 + ((i + 0.5) * cab) / n, y0 + 1.36, s * (cw / 2 + 0.03), m, s > 0 ? 0 : Math.PI); k.pane(WIN[(seed + 1) % 4], 1.6, 1.12, cx + s * (cab / 2 + 0.03), y0 + 1.38, 0, m, (s * Math.PI) / 2); }
  } else {
    k.box(L * 0.8, 1.15, B, 0, 0.5, 0, { c: seed % 2 ? '#1c1e1f' : '#1a2a38', r: 0.5, p: 'paint' }); k.box(L * 0.97, 1.1, B * 0.5, 0, 0.62, 0, { c: '#1c1e1f', r: 0.5, p: 'paint' }); k.box(L * 0.78, 0.12, B * 0.92, 0, 1.12, 0, SN); k.box(L * 0.36, 0.5, 2.5, 0, 1.35, 0, SN);
    k.box(L * 0.16, 0.72, 2.4, -L * 0.29, 1.4, 0, VARN); k.box(L * 0.17, 0.14, 2.5, -L * 0.29, 1.82, 0, SN); const mh = seed % 2 ? 12.5 : 14; k.box(0.17, mh - 1, 0.17, L * 0.21, (mh + 1) / 2, 0, VARN); k.box(L * 0.5, 0.4, 0.4, -L * 0.05, 2.75, 0, VARN); k.box(L * 0.5, 0.1, 0.42, -L * 0.05, 2.98, 0, SN);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.pane(WIN[i], 0.46, 0.34, -L * (0.33 - i * 0.07), 1.42, s * 1.22, { c: '#ffffff', r: 0.12, e: 1.6, s: false }, s > 0 ? 0 : Math.PI);
  }
  return k.build();
}

interface HullShape { L: number; B: number; H: number; sheer: number; bluff: number; draft: number; stern: number }
/** Halve breedte en dekhoogte langs de romp; t = -1 (achter) .. 1 (voor). */
function hull(k: Kit, h: HullShape, side: Mat, strake: Mat, o: { clink?: boolean } = {}) {
  const W = (t: number) => { const a = Math.abs(t); return (h.B / 2) * Math.pow(Math.max(0, 1 - Math.pow(a, t > 0 ? h.bluff : h.stern)), 0.5); }, D = (t: number) => h.H + h.sheer * t * t * (t > 0 ? 1.25 : 1), T = (u: number) => Math.sin((u - 0.5) * Math.PI);
  const rake = (t: number, v: number) => t * (h.L / 2) - Math.sign(t) * Math.pow(Math.abs(t), 6) * (1 - v) * 0.5 * h.H, nu = k.seg(40, 18), nv = k.fine ? 9 : 4;
  for (const s of [-1, 1]) {
    k.grid(nu, nv, (u, v) => { const t = T(u), y = mix(-h.draft, D(t), v), full = 0.7 + 0.3 * Math.pow(v, 0.55), lap = o.clink ? ((v * 6) % 1) * -0.022 : 0; return [rake(t, v), y, s * Math.max(0, W(t) * full + lap * Math.min(1, W(t) * 4))]; }, side, { flip: s > 0, gs: [h.L, h.H + h.draft] });
    for (const [y, r] of o.clink ? [[1, 0.035]] : [[1, 0.055], [0.72, 0.07]]) k.tube(Array.from({ length: nu + 1 }, (_, i) => { const t = T(i / nu); return [rake(t, y), mix(-h.draft, D(t), y), s * (W(t) * (0.7 + 0.3 * Math.pow(y, 0.55)) + 0.01)] as V3; }), r, strake, { sides: 6 });
  } return { W, D };
}
/** Vlak of gebold oppervlak binnen de romplijn; `f` = deel van de breedte. */
function deck(k: Kit, h: HullShape, W: (t: number) => number, D: (t: number) => number, a: number, b: number, f: number, y: number, crown: number, m: Mat, lump = 0, sd = 1) {
  k.grid(k.seg(Math.round((b - a) * 22), 6), k.seg(lump ? 14 : 6, 4), (u, v) => { const t = mix(a, b, u), z = (v - 0.5) * 2, e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(z), 6))) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 24))), X = t * (h.L / 2 - 0.06), Z = z * W(t) * f; return [X, D(t) + y + crown * (1 - z * z) + lump * e * (0.6 + 0.7 * noise2(X * 1.3 + 40, Z * 1.3 + 9, sd) + 0.2 * noise2(X * 5, Z * 5 + 9, sd)), Z]; }, m, { flip: true, gs: [(b - a) * h.L * 0.5, h.B] });
}

/** Tjalk (oneven seed) of slankere klipper (even), ca. 19 m; opgelegd voor de winter. Boeg +x. */
export function tjalkGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), klip = seed % 2 === 0, h: HullShape = klip ? { L: 21, B: 4.4, H: 1.05, sheer: 0.75, bluff: 2.6, draft: 0.2, stern: 5 } : { L: 18, B: 4.3, H: 1.05, sheer: 0.55, bluff: 7, draft: 0.2, stern: 8 };
  const side: Mat = { c: klip ? '#1a2a38' : '#1c1e1f', r: 0.5, p: 'paint' }, trim: Mat = klip ? { c: '#cfc6ae', r: 0.6, p: 'paint' } : { c: '#6a3d1f', r: 0.5, p: 'wood' }, { W, D } = hull(k, h, side, trim), X = (t: number) => t * (h.L / 2);
  deck(k, h, W, D, -0.985, 0.985, 0.98, -0.14, 0.06, { c: '#4c5a4c', r: 0.8, p: 'paint', s: false }); deck(k, h, W, D, -0.97, 0.97, 0.95, -0.12, 0.05, SN, 0.11, seed);
  // Luikenkap over het ruim: gewelfd, met dekkleed en dikke sneeuw.
  const lid = (a: number, b: number, w: number, hh: number, m: Mat, snow: number) => { const xa = X(a), xb = X(b), y = 1.0; for (const s of [-1, 1]) k.box(xb - xa, hh, 0.06, (xa + xb) / 2, y + hh / 2, s * w, m); for (const x of [xa, xb]) k.box(0.06, hh + 0.1, w * 2, x, y + hh / 2 + 0.03, 0, m); k.grid(k.seg((xb - xa) * 2, 5), 10, (u, v) => { const z = v * 2 - 1; return [mix(xa - 0.06, xb + 0.06, u), y + hh + 0.24 * (1 - z * z), z * (w + 0.06)]; }, m, { flip: true, gs: [xb - xa, w * 2] }); k.grid(k.seg((xb - xa) * 3.4, 6), k.seg(14, 6), (u, v) => { const z = v * 2 - 1, x = mix(xa - 0.05, xb + 0.05, u), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(z), 5))) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 26))); return [x, y + hh + 0.24 * (1 - z * z) + 0.01 + snow * e * (0.65 + 0.6 * noise2(x * 1.4 + 50, z * 3 + 9, seed)), z * (w + 0.05 - 0.05 * (1 - e))]; }, SN, { flip: true }); };
  lid(-0.36, 0.36, 1.25, 0.42, { c: '#5b4a30', r: 0.85, p: 'planks' }, 0.17); const roef: Mat = klip ? { c: '#d3cdbb', r: 0.5, p: 'paint' } : { c: '#6d3e20', r: 0.4, p: 'planks' }; lid(-0.74, -0.42, 1.2, 0.72, roef, 0.17); lid(0.52, 0.64, 0.5, 0.35, roef, 0.1);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) windowAt(k, X(-0.68 + i * 0.1), 1.42, s * 1.268, 0.46, 0.34, { ...VARN, c: '#8a5228' }, i === seed % 3 ? 0 : 1.6, s > 0 ? 0 : Math.PI); windowAt(k, X(-0.74) - 0.068, 1.42, 0.45, 0.4, 0.34, VARN, 1.5, -Math.PI / 2);
  // Mast met giek en gaffel; het zeil opgedoekt en ingepakt.
  const mx = X(0.42), mh = klip ? 14 : 12.5; k.tube([[mx, 0.9, 0], [mx, mh * 0.6, 0], [mx, mh, 0]], (t) => mix(0.13, 0.055, t), { c: '#9a6334', r: 0.4, p: 'wood' }, { sides: 10, caps: true }); k.lathe([[0.02, 0], [0.09, 0.05], [0.09, 0.11], [0.001, 0.2]], mx, mh, 0, { c: '#c49a3c', r: 0.35, m: 0.7 }, 10); k.box(0.42, 0.55, 0.5, mx, 1.15, 0, trim, { b: 0.03 });
  const be: V3 = [X(-0.62), 3.0, 0], bs: V3 = [mx - 0.14, 2.35, 0]; k.rod(bs, be, 0.07, VARN, 8, true); const sail = (a: V3, b: V3, r: number) => { k.tube(Array.from({ length: k.seg(34, 10) + 1 }, (_, i, ) => { const t = i / k.seg(34, 10); return [mix(a[0], b[0], t), mix(a[1], b[1], t) + r * 0.95, 0.03 * Math.sin(t * 31)] as V3; }), (t) => r * (0.86 + 0.16 * Math.abs(Math.sin(t * Math.PI * 9))) * Math.min(1, 0.45 + 4 * Math.min(t, 1 - t)), { c: '#6d2f1d', r: 0.95, p: 'cloth' }, { sides: 10, caps: true }); };
  sail([bs[0] - 0.3, bs[1] + 0.08, 0], [mix(bs[0], be[0], 0.93), mix(bs[1], be[1], 0.93) + 0.06, 0], 0.2); k.tube([[bs[0] - 0.4, bs[1] + 0.55, 0], [mix(bs[0], be[0], 0.5), mix(bs[1], be[1], 0.5) + 0.53, 0.02], [mix(bs[0], be[0], 0.9), be[1] + 0.35, 0]], 0.085, VARN, { steps: 8, sides: 7 });
  // Want en stagen.
  const top: V3 = [mx, mh - 1.2, 0], wire: Mat = { c: '#22252a', r: 0.6, s: false }; for (const s of [-1, 1]) for (const dx of [0, 0.5, 1]) k.rod(top, [mx - 0.1 - dx, 1.0, s * (W(0.38) - 0.05)], 0.011, wire, 3); k.rod(top, [X(0.985), D(1), 0], 0.013, wire, 3); k.rod([mx, mh, 0], be, 0.008, wire, 3); k.rod([be[0], be[1], 0], [be[0] - 0.4, 1.1, 0], 0.01, ROPE, 3);
  if (klip) k.tube([[X(0.9), D(0.9) + 0.1, 0], [X(1.12), D(1) + 0.35, 0], [X(1.24), D(1) + 0.55, 0]], (t) => mix(0.09, 0.05, t), VARN, { steps: 6, sides: 8, caps: true });
  // Zwaarden: grote waaiervormige borden aan beide kanten, opgetrokken.
  for (const s of [-1, 1]) k.at(X(0.2), 1.12, s * (h.B / 2 + 0.1), () => { const n = 14, pr: V3[] = []; for (let i = 0; i <= n; i++) { const a = mix(-0.42, 0.42, i / n), r = 2.7 + 0.12 * Math.cos(a * 4); pr.push([-Math.cos(a) * r, Math.sin(a) * r * 0.95, 0]); } const id: number[] = [], p: number[] = [], nn: number[] = [], g: number[] = []; for (const z of [0.035, -0.035]) { const b = p.length / 3; p.push(0.15, 0, z); nn.push(0, 0, z); g.push(0, 0); pr.forEach((q) => { p.push(q[0], q[1], z); nn.push(0, 0, z); g.push(q[0], q[1]); }); for (let i = 1; i <= n; i++) if (z > 0) id.push(b, b + i + 1, b + i); else id.push(b, b + i, b + i + 1); } k.raw(p, nn, id, { ...VARN, c: '#6e4224', p: 'planks', s: false }, g); k.tube([[0.15, 0.02, 0], ...pr, [0.15, -0.02, 0]], 0.045, { ...TAR, p: 'paint' }, { sides: 5 }); k.lathe([[0.12, -0.06], [0.12, 0.06], [0.001, 0.07]], 0, 0, 0, STEEL, 10); }, 0, 0, 0.2);
  // Roer met helmstok, bolders, ankerlier.
  k.box(0.75, 1.5, 0.09, X(-1) - 0.4, 0.95, 0, { ...VARN, p: 'planks' }, { b: 0.03 }); k.tube([[X(-1) - 0.6, 1.72, 0], [X(-0.93), 1.95, 0.05], [X(-0.79), 1.95, 0.3]], 0.05, VARN, { steps: 6, sides: 7, caps: true }); k.at(X(0.76), 1.5, 0, () => { k.rod([0, 0, -0.55], [0, 0, 0.55], 0.12, { c: '#3a2a1c', r: 0.8, p: 'wood' }, 8, true); for (const s of [-1, 1]) k.box(0.1, 0.75, 0.1, 0, -0.05, s * 0.45, VARN); });
  for (const t of [-0.86, 0.84]) for (const s of [-1, 1]) k.lathe([[0.06, -0.2], [0.055, 0.2], [0.09, 0.23], [0.001, 0.29]], X(t), D(t), s * W(t) * 0.72, TAR, 8); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.at(X(-0.45 + i * 0.42), 0.55, s * (h.B / 2 + 0.17), () => k.tube([[0, -0.3, 0], [0, 0.3, 0]], (t) => 0.1 * Math.pow(Math.sin(Math.PI * mix(0.12, 0.88, t)), 0.4), { c: '#d8d3c4', r: 0.6, p: 'paint' }, { sides: 9, caps: true }));
  k.pane((['name0', 'name1', 'name2'] as Cell[])[seed % 3], 1.1, 0.18, X(-0.6), 0.88, h.B / 2 + 0.02, { c: '#fff', r: 0.5, s: false }); return k.build();
}

/** Sloep van 6 m onder een winterzeil; boeg +x. */
export function sloopGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), h: HullShape = { L: 6, B: 2.1, H: 0.62, sheer: 0.24, bluff: 2.4, draft: 0.15, stern: 9 }, { W, D } = hull(k, h, { c: ['#e0dccd', '#24425a', '#5b2a20', '#2e4a3b'][seed % 4], r: 0.45, p: 'paint' }, VARN, { clink: true }), cloth: Mat = { c: ['#2f4a63', '#4d5a45', '#6d6a62'][seed % 3], r: 0.85, p: 'cloth', s: false };
  // Zeil over een nok; het zakt door tussen de spanten en trekt strak bij de touwtjes.
  const f = (u: number, v: number, lift: number): V3 => { const t = mix(-0.97, 0.93, u), z = v * 2 - 1, a = Math.abs(z), w = W(t) + 0.11, ridge = 0.62 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3.2)), 0.7) + 0.05, sag = 0.11 * Math.sin(u * Math.PI * 5) ** 2 * Math.sin(a * Math.PI), over = a > 0.86 ? (a - 0.86) / 0.14 : 0, scal = 0.05 * Math.abs(Math.sin(u * Math.PI * 11)); return [t * 3, D(t) + 0.03 + ridge * Math.pow(1 - Math.min(1, a / 0.9), 0.85) - sag - over * (0.2 - scal) + 0.012 * Math.sin(u * 90 + z * 8) * a + lift, Math.sign(z) * (over > 0 ? w + 0.012 * Math.sin(u * 70) : (a / 0.86) * w)]; };
  k.grid(k.seg(66, 16), k.seg(22, 8), (u, v) => f(u, v, 0), cloth, { flip: true, gs: [6, 2.6] });
  k.grid(k.seg(44, 12), k.seg(16, 6), (u, v) => { const U = mix(0.03, 0.96, u), V = mix(0.13, 0.87, v), p = f(U, V, 0), n = noise2(p[0] * 1.5 + 20, p[2] * 2 + 20, seed), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 4))) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 10))); return [p[0], p[1] - 0.012 + e * (0.035 + 0.13 * n), p[2] * (1 + 0.04 * (n - 0.5))]; }, SN, { flip: true });
  if (k.fine) for (const s of [0, 1]) for (let i = 1; i < 11; i++) { const p = f(i / 11, s, 0); k.rod([p[0], p[1] + 0.02, p[2]], [p[0], p[1] - 0.22, p[2] * 0.93], 0.006, ROPE, 3); } k.tube([[2.85, 0.85, 0], [3.3, 0.55, 0.4], [3.7, 0.95, 1.3], [3.9, 1.45, 2]], 0.013, ROPE, { steps: 10, sides: 4 });
  k.box(0.3, 0.55, 0.26, -3.13, 0.62, 0, { c: '#2b2f36', r: 0.4, p: 'paint' }, { b: 0.06 }); k.slab(0.28, 0.25, 0.09, -3.13, 0.88, 0, { cell: 0.06 }); return k.build();
}
