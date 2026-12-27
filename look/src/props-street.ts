import { Kit, noise2, type Mat, type V3 } from './props-kit';

const STEEL: Mat = { c: '#8b9198', r: 0.35, m: 0.85 }, BLACK: Mat = { c: '#14161a', r: 0.38, m: 0.2, p: 'paint' }, RUBBER: Mat = { c: '#101113', r: 0.85 }, LEATHER: Mat = { c: '#3a2216', r: 0.6 };
const OAK: Mat = { c: '#7a5637', r: 0.8, p: 'wood' }, GREYWOOD: Mat = { c: '#6d655b', r: 0.88, p: 'wood' }, IRON: Mat = { c: '#1b2024', r: 0.55, m: 0.4, p: 'paint' };

/** Omafiets, 1,85 m lang langs x, voorkant +x, zadel op 0,95 m; staat op de standaard iets scheef. */
export function bikeGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), f = k.fine, wr = 0.345, bx = -0.56, fx = 0.57, col = k.pick(['#14161a', '#14161a', '#16302a', '#2a3a55', '#5c1f22', '#c9c2b2']), P: Mat = { ...BLACK, c: col }, steer = 0.12 + k.rand() * 0.45;
  const wheel = () => {
    k.tube(Array.from({ length: (f ? 28 : 12) + 1 }, (_, i, ) => { const a = (i / (f ? 28 : 12)) * Math.PI * 2; return [Math.cos(a) * wr, Math.sin(a) * wr, 0] as V3; }), 0.021, RUBBER, { sides: f ? 6 : 3, closed: true });
    if (f) k.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * 0.318, Math.sin(a) * 0.318, 0] as V3; }), 0.013, STEEL, { sides: 4, closed: true });
    k.at(0, 0, 0, () => k.lathe([[0.012, -0.05], [0.02, -0.035], [0.02, 0.035], [0.012, 0.05]], 0, 0, 0, STEEL, 8), Math.PI / 2);
    const n = f ? 24 : 8; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + s * 0.42; k.rod([Math.cos(b) * 0.02, Math.sin(b) * 0.02, s * (f ? 0.028 : 0)], [Math.cos(a) * 0.315, Math.sin(a) * 0.315, 0], f ? 0.0016 : 0.0022, { ...STEEL, s: false }, 3); }
  };
  const fender = (a0: number, a1: number) => k.grid(f ? 16 : 6, f ? 4 : 1, (u, v) => { const a = a0 + (a1 - a0) * u, c = (v - 0.5) * 2, r = 0.392 - c * c * 0.014; return [Math.cos(a) * r, Math.sin(a) * r, c * 0.032]; }, P);
  k.at(0, 0, 0, () => {
    k.at(bx, wr, 0, () => { wheel(); fender(-0.25 + Math.PI, 0.55);
      // Jasbeschermer: het herkenbare zwarte vlak achter.
      if (f) for (const s of [-1, 1]) k.grid(10, 2, (u, v) => { const a = Math.PI * 0.97 - u * 2.1, r = 0.385 - v * 0.24; return [Math.cos(a) * r, Math.sin(a) * r, s * (0.036 + v * 0.012)]; }, { ...P, c: '#17181b', r: 0.55, p: 'cloth', s: false });
      k.lathe([[0.024, -0.02], [0.024, 0.02]], 0, 0, 0.05, STEEL, 8); });
    const crank: V3 = [-0.1, 0.29, 0], seatT: V3 = [-0.27, 0.8, 0], headT: V3 = [0.36, 0.93, 0], headB: V3 = [0.41, 0.7, 0], t = f ? 0.0155 : 0.017;
    // Lage instap: twee evenwijdige gebogen buizen van balhoofd naar trapas en zitbuis.
    k.tube([headB, [0.24, 0.47, 0], [0.06, 0.32, 0], crank], 0.018, P, { steps: 9 }); k.tube([[0.375, 0.86, 0], [0.22, 0.62, 0], [0.02, 0.47, 0], [-0.175, 0.5, 0]], t, P, { steps: 9 });
    k.rod(crank, seatT, 0.017, P); k.rod(headB, headT, 0.021, P, 8);
    for (const s of [-1, 1]) { k.rod([-0.12, 0.29, s * 0.03], [bx, wr, s * 0.055], 0.009, P, 5); k.rod([-0.25, 0.73, s * 0.02], [bx, wr, s * 0.055], 0.0075, P, 5); }
    k.rod(seatT, [-0.3, 0.9, 0], 0.013, STEEL);
    // Gesloten kettingkast.
    k.grid(f ? 20 : 8, 1, (u, v) => { const a = u * Math.PI * 2, c = Math.cos(a), x = c > 0 ? -0.1 + c * 0.125 : bx + 0.02 + c * 0.075, y = c > 0 ? 0.29 : 0.34, r = c > 0 ? 0.12 : 0.07; return [x, y + Math.sin(a) * r, 0.045 + v * 0.035]; }, { ...P, r: 0.45 }, { closeU: true, flip: true });
    k.at(0, 0, 0.081, () => { const n = f ? 20 : 8, p: V3[] = [[-0.33, 0.315, 0]]; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a); p.push([c > 0 ? -0.1 + c * 0.125 : bx + 0.02 + c * 0.075, (c > 0 ? 0.29 : 0.34) + Math.sin(a) * (c > 0 ? 0.12 : 0.07), 0]); } const id: number[] = []; for (let i = 1; i <= n; i++) id.push(0, i, i + 1); k.raw(p.flat(), p.flatMap(() => [0, 0, 1]), id, { ...P, r: 0.45 }, p.flatMap((q) => [q[0], q[1]])); });
    if (f) { const ca = k.rand() * 6; for (const s of [0, 1]) { const a = ca + s * Math.PI, z = s ? -0.06 : 0.1, ex = -0.1 + Math.cos(a) * 0.17, ey = 0.29 + Math.sin(a) * 0.17; k.rod([-0.1, 0.29, z], [ex, ey, z], 0.009, STEEL, 5); k.box(0.09, 0.022, 0.07, ex, ey, z + (s ? -0.045 : 0.045), RUBBER, { b: 0.005 }); } }
    // Bagagedrager met binten en achterlicht.
    for (const s of [-1, 1]) { k.rod([-0.88, 0.775, s * 0.06], [-0.3, 0.775, s * 0.05], 0.0065, P, 5); k.rod([-0.76, 0.775, s * 0.06], [bx, wr, s * 0.065], 0.005, P, 4); } if (f) for (const x of [-0.86, -0.7, -0.54, -0.38]) k.rod([x, 0.775, -0.06], [x, 0.775, 0.06], 0.005, P, 4); k.box(0.02, 0.035, 0.07, -0.93, 0.62, 0, { c: '#a01712', r: 0.3 });
    // Zadel met veren en sneeuw.
    k.at(-0.31, 0.93, 0, () => { const sd = (th: number, m: Mat, y: number, g: number) => k.grid(f ? 10 : 5, f ? 8 : 4, (u, v) => { const X = (u - 0.42) * 0.28, w = (0.024 + 0.086 * Math.pow(1 - u, 1.4)) * Math.min(1, Math.sqrt(u * 9 + 0.05)) * g * Math.min(1, Math.sqrt((1 - u) * 12)), a = v * Math.PI; return [X, y + Math.sin(a) * th * (0.55 + 0.45 * Math.min(1, u * 5) * Math.min(1, (1 - u) * 5)) + (u < 0.2 ? 0.01 : 0), -Math.cos(a) * w]; }, m, { flip: true }); sd(0.045, LEATHER, 0, 1); sd(0.055, { c: '#eef2f8', p: 'snow' }, 0.024, 0.98); if (f) for (const s of [-1, 1]) k.tube(Array.from({ length: 25 }, (_, i) => [-0.09 + Math.cos(i * 1.05) * 0.014, -0.055 + i * 0.0024, s * 0.05 + Math.sin(i * 1.05) * 0.014] as V3), 0.0028, STEEL, { sides: 3 }); });
    // Voorvork en stuur draaien samen.
    k.at(0.385, 0, 0, () => {
      for (const s of [-1, 1]) k.tube([[0.03, 0.7, s * 0.03], [0.075, 0.55, s * 0.045], [0.12, 0.42, s * 0.048], [fx - 0.385, wr, s * 0.05]], 0.0095, P, { steps: 5, sides: 5 }); k.box(0.05, 0.03, 0.09, 0.028, 0.71, 0, P);
      k.at(fx - 0.385, wr, 0, () => { wheel(); fender(2.75, 0.35); }); k.rod([-0.03, 0.92, 0], [-0.055, 1.07, 0], 0.012, STEEL);
      for (const s of [-1, 1]) { k.tube([[-0.055, 1.06, 0], [-0.03, 1.09, s * 0.12], [-0.06, 1.11, s * 0.25], [-0.2, 1.09, s * 0.3], [-0.31, 1.075, s * 0.3]], 0.0105, STEEL, { steps: 10 }); k.rod([-0.34, 1.07, s * 0.3], [-0.22, 1.088, s * 0.3], 0.017, { c: '#1a1512', r: 0.8 }, 7, true); }
      k.at(0.06, 0.86, 0, () => k.lathe([[0.008, -0.05], [0.03, -0.03], [0.036, 0.02], [0.03, 0.03]], 0, 0, 0, STEEL, 10), 0, 0, -Math.PI / 2 + 0.1); k.pane('port', 0.05, 0.05, 0.092, 0.86, 0, { c: '#fff2d0', r: 0.2, e: 0.5, s: false }, Math.PI / 2);
      if (seed % 3 === 1) { // Krat voorop, met een laagje sneeuw erin.
        const c = k.pick(['#8a2a1e', '#2f5a3c', '#76603f', '#30548a']); k.at(0.2, 0.8, 0, () => { const W: Mat = { c, r: 0.7, p: 'paint' }; k.box(0.32, 0.015, 0.42, 0, 0, 0, W); for (const y of [0.05, 0.13, 0.21]) { for (const s of [-1, 1]) { k.box(0.32, 0.055, 0.012, 0, y, s * 0.21, W, { b: 0.004 }); k.box(0.012, 0.055, 0.42, s * 0.16, y, 0, W, { b: 0.004 }); } } k.slab(0.3, 0.4, 0.09, 0, 0.04, 0, { cell: 0.08, over: 0 }); });
        k.rod([0.1, 0.795, 0], [0.18, wr, 0.05], 0.006, P, 4);
      }
    }, 0, -steer);
    k.rod([-0.17, 0.27, -0.04], [-0.24, 0.01, -0.17], 0.009, STEEL, 5); if (seed % 3 === 2 && f) for (const s of [-1, 1]) k.grid(6, 5, (u, v) => [-0.8 + u * 0.36, 0.77 - v * 0.29, s * (0.075 + 0.075 * Math.sin(Math.PI * Math.min(1, v * 1.1)) * Math.sin(Math.PI * (0.15 + 0.7 * u)))], { c: '#6b5236', r: 0.9, p: 'cloth' }, { flip: s > 0 });
  }, -0.06);
  return k.build();
}
/** Parkbank: gietijzeren zijkanten, houten latten; 1,8 m langs x, zit naar +z. */
export function benchGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), W: Mat = { ...k.pick([OAK, GREYWOOD, { ...OAK, c: '#2c4636', p: 'paint' } as Mat]) };
  for (const x of [-0.72, 0.72]) { k.tube([[x, 0, 0.24], [x, 0.24, 0.17], [x, 0.41, 0.23], [x, 0.43, 0], [x, 0.44, -0.2], [x, 0.88, -0.32]], 0.022, IRON, { steps: 14, flat: 1.3 }); k.tube([[x, 0, -0.34], [x, 0.22, -0.2], [x, 0.44, -0.18]], 0.022, IRON, { steps: 6 }); k.tube([[x, 0.62, -0.24], [x, 0.67, 0.02], [x, 0.64, 0.2], [x, 0.55, 0.23], [x, 0.43, 0.2]], 0.017, IRON, { steps: 10 }); }
  for (let i = 0; i < 5; i++) k.box(1.8, 0.032, 0.082, 0, 0.455, 0.2 - i * 0.095, W, { b: 0.008 }); for (let i = 0; i < 3; i++) k.box(1.8, 0.09, 0.03, 0, 0.575 + i * 0.125, -0.232 - i * 0.034, W, { rx: -0.26, b: 0.008 });
  k.slab(1.76, 0.42, 0.085, 0, 0.468, 0.02, { cell: 0.09 }); k.slab(1.8, 0.05, 0.05, 0, 0.865, -0.31, { cell: 0.08, over: 0.005 }); return k.build();
}
/** Oneven = gietijzeren meerpaal, even = hardstenen stoeppaal. */
export function bollardGeometry(seed: number, d: number) {
  const k = new Kit(d, seed);
  if (seed % 2) { k.lathe([[0.24, 0], [0.24, 0.04], [0.15, 0.08], [0.125, 0.2], [0.12, 0.34], [0.16, 0.4], [0.2, 0.43], [0.2, 0.48], [0.15, 0.52], [0.001, 0.54]], 0, 0, 0, IRON, 16); k.tube(Array.from({ length: 34 }, (_, i) => { const a = i * 0.62, r = 0.145 + (i % 2) * 0.004; return [Math.cos(a) * r, 0.14 + i * 0.0042, Math.sin(a) * r] as V3; }), 0.016, { c: '#8d7a58', r: 0.95, p: 'straw' }, { sides: 5 }); cap(k, 0.19, 0.47, 0.13); }
  else { const g: Mat = { c: '#6f7174', r: 0.85, p: 'paint' }; k.lathe([[0.15, 0], [0.145, 0.62], [0.13, 0.7], [0.135, 0.72], [0.135, 0.78], [0.09, 0.86], [0.001, 0.88]], 0, 0, 0, g, 12); cap(k, 0.155, 0.755, 0.17); }
  return k.build();
}
export function cap(k: Kit, r: number, y: number, h: number, x = 0, z = 0) {
  const s = Math.floor(k.rand() * 99); k.grid(k.seg(14, 6), k.fine ? 5 : 2, (u, v) => { const a = u * Math.PI * 2, c = Math.pow(1 - v, 0.55) * r * (1 + 0.09 * (noise2(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, s) - 0.3)); return [x + Math.sin(a) * c, y + h * Math.pow(v, 0.7) * (0.9 + 0.2 * noise2(a, 0, s)), z + Math.cos(a) * c]; }, { c: '#eef2f8', p: 'snow' }, { closeU: true });
}
/** Keukenstoel om achter te leren schaatsen; rugleuning aan -z, 0,95 m hoog. */
export function chairGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), W: Mat = k.pick([{ ...OAK, c: '#8a5b34' }, { ...OAK, c: '#a5301f', p: 'paint' }, { ...OAK, c: '#3e6a7d', p: 'paint' }] as Mat[]);
  for (const x of [-0.19, 0.19]) { k.rod([x * 1.08, 0, 0.21], [x, 0.45, 0.17], 0.018, W, 8); k.tube([[x * 1.08, 0, -0.24], [x, 0.45, -0.18], [x, 0.72, -0.21], [x * 1.02, 0.95, -0.27]], 0.018, W, { steps: 8, sides: 8, caps: true }); k.rod([x, 0.2, 0.19], [x, 0.2, -0.21], 0.01, W); }
  k.rod([-0.2, 0.25, 0.19], [0.2, 0.25, 0.19], 0.01, W); k.box(0.43, 0.034, 0.42, 0, 0.46, 0, W, { b: 0.012 }); k.box(0.38, 0.09, 0.022, 0, 0.88, -0.25, W, { rx: -0.22, b: 0.009 }); for (const y of [0.62, 0.74]) k.box(0.38, 0.045, 0.016, 0, y, -0.195 - (y - 0.62) * 0.15, W, { rx: -0.1, b: 0.006 });
  k.slab(0.4, 0.38, 0.05, 0, 0.475, 0.0, { cell: 0.05, over: 0 }); return k.build();
}
/** Houten trap van kade (y = 0, z = 0) naar het ijs op y = -drop, loopt naar +z; 1,1 m breed met één leuning. */
export function stepsGeometry(seed: number, d: number, drop = 1.4) {
  const k = new Kit(d, seed), n = Math.max(3, Math.round(drop / 0.2)), run = n * 0.27, W: Mat = { ...OAK, c: '#836447' }, a = Math.atan2(drop, run), L = Math.hypot(drop, run);
  for (const x of [-0.52, 0.52]) k.box(0.05, 0.24, L + 0.12, x, -drop / 2 - 0.05, run / 2 + 0.02, W, { rx: a, b: 0.008 });
  for (let i = 0; i < n; i++) { const y = -((i + 0.35) * drop) / n, z = (i + 0.5) * 0.27; k.box(1.0, 0.04, 0.27, 0, y, z, W, { b: 0.008 }); if (i % 3 !== 1) k.slab(0.96, 0.24, 0.045 + k.rand() * 0.03, 0, y + 0.015, z, { cell: 0.09, over: 0 }); }
  k.box(1.2, 0.05, 0.5, 0, 0.02, -0.18, W); k.slab(1.1, 0.4, 0.05, 0, 0.04, -0.2, { cell: 0.1 });
  for (const t of [0.04, 0.5, 0.96]) k.box(0.06, 1.0, 0.06, 0.56, -drop * t + 0.42, run * t, W, { b: 0.01 }); k.box(0.06, 0.05, L + 0.2, 0.56, -drop / 2 + 0.93, run / 2, W, { rx: a, b: 0.014 }); k.tube([[0.56, 0.93, -0.05], [0.56, 0.96 - drop / 2, run / 2], [0.56, 0.97 - drop, run + 0.05]], 0.027, { c: '#eef2f8', p: 'snow' }, { steps: 10, sides: 6 });
  // Kokosmat tegen het uitglijden.
  k.box(1.3, 0.02, 0.9, 0, -drop + 0.01, run + 0.5, { c: '#5b4327', r: 1, p: 'straw', s: false }); return k.build();
}
/** Haagje in een bak (even) of losse buxusbollen in potten (oneven). */
export function planterGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), G: Mat = { c: '#1d3019', r: 0.95, p: 'straw' }, sd = seed * 7;
  const bush = (w: number, h: number, l: number, y: number, x = 0) => {
    const f = (u: number, v: number, g: number): V3 => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, e = 0.45, S = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), e), n = 1 + (noise2(u * 26, v * 14, sd) - 0.5) * 0.16 + (noise2(u * 60 + 9, v * 32, sd) - 0.5) * 0.12; return [x + S(Math.cos(a)) * S(Math.cos(b)) * w * 0.5 * n * g, y + h / 2 + S(Math.sin(b)) * h * 0.5 * n * g, S(Math.sin(a)) * S(Math.cos(b)) * l * 0.5 * n * g]; };
    k.grid(k.seg(44, 10), k.seg(18, 6), (u, v) => f(u, v, 1), G, { closeU: true, flip: true }); if (k.fine) for (let i = 0; i < 130; i++) { const p = f(k.rand(), 0.25 + k.rand() * 0.6, 1), q: V3 = [p[0] + (p[0] - x) * 0.12 + (k.rand() - 0.5) * 0.05, p[1] + 0.02 + k.rand() * 0.05, p[2] * 1.14]; k.rod(p, q, 0.0035, G, 3); }
    k.grid(k.seg(24, 8), k.fine ? 6 : 3, (u, v) => { const p = f(u, 0.66 + v * 0.34, 1.0), n = noise2(p[0] * 6 + 3, p[2] * 6 + 3, sd); return [p[0] * (1 - v * 0.04) + x * v * 0.04, p[1] + 0.02 + 0.075 * Math.min(1, v * 4) * (0.6 + n), p[2]]; }, { c: '#eef2f8', p: 'snow' }, { closeU: true, flip: true });
  };
  if (seed % 2 === 0) { const c: Mat = k.pick([{ c: '#4a4f54', r: 0.8, p: 'paint' }, { ...OAK, p: 'planks' }] as Mat[]); for (const s of [-1, 1]) { k.box(1.5, 0.42, 0.05, 0, 0.23, s * 0.225, c); k.box(0.05, 0.42, 0.4, s * 0.725, 0.23, 0, c); } k.box(1.4, 0.02, 0.42, 0, 0.4, 0, { c: '#2b211a', r: 1 }); bush(1.42, 0.62, 0.44, 0.38); }
  else { const c: Mat = k.pick([{ c: '#8c4a30', r: 0.85, p: 'paint' }, { c: '#3c4a56', r: 0.45, p: 'paint' }] as Mat[]); k.lathe([[0.16, 0], [0.23, 0.34], [0.25, 0.35], [0.25, 0.41], [0.21, 0.41], [0.2, 0.36], [0.001, 0.36]], 0, 0, 0, c, 18); bush(0.52, 0.52, 0.52, 0.36); }
  return k.build();
}
/** Stapel strobalen als zitplek of afzetting. */
export function balesGeometry(seed: number, d: number) {
  const k = new Kit(d, seed), S: Mat = { c: '#b08d4c', r: 1, p: 'straw' }, T: Mat = { c: '#9c3b22', r: 0.8, s: false };
  const bale = (x: number, y: number, z: number, ry: number) => k.at(x, y, z, () => {
    const sd = Math.floor(k.rand() * 999); k.grid(k.seg(24, 8), k.seg(12, 5), (u, v) => { const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, P = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.22), X = P(Math.cos(b)) * P(Math.cos(a)), Y = P(Math.cos(b)) * P(Math.sin(a)), Z = P(Math.sin(b)), pinch = 1 - 0.07 * (Math.exp(-Math.pow((Z - 0.42) * 9, 2)) + Math.exp(-Math.pow((Z + 0.42) * 9, 2))), n = 1 + (noise2(u * 18, v * 12, sd) - 0.5) * 0.09; return [Z * 0.46 * (0.97 + 0.06 * noise2(u * 9, 3, sd)), 0.2 + Y * 0.195 * n * pinch, X * 0.24 * n * pinch]; }, S, { closeU: true, gs: [0.8, 1.4] });
    if (k.fine) { for (const X of [-0.19, 0.19]) k.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2, P = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.3); return [X, 0.2 + P(Math.sin(a)) * 0.183, P(Math.cos(a)) * 0.226] as V3; }), 0.004, T, { sides: 3 }); for (let i = 0; i < 90; i++) { const X = (k.rand() - 0.5) * 0.9, s = k.rand() < 0.5 ? -1 : 1, Y = 0.03 + k.rand() * 0.34; k.rod([X, Y, s * 0.215], [X + (k.rand() - 0.5) * 0.12, Y + (k.rand() - 0.6) * 0.07, s * (0.245 + k.rand() * 0.035)], 0.0018, { ...S, c: '#cfae68', s: false }, 3); } }
    k.slab(0.86, 0.42, 0.06, 0, 0.375, 0, { cell: 0.08, over: 0 });
  }, 0, ry);
  bale(-0.5, 0, 0, 0.04); bale(0.5, 0, 0.03, -0.06); if (seed % 3) bale(0.02, 0.4, 0, 0.12); if (seed % 3 === 2) { bale(1.35, 0, 0.12, 1.3); } return k.build();
}
