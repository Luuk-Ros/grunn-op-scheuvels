// Het Uurwerkersplein met de gevels van het grote café: witte velden tussen bakstenen penanten, hoge glaspuien met krijtletters,
// en picknicktafels onder platanen in roestige bakken. Getekend naar foto's van Luuk, die alleen als voorbeeld zijn bekeken.
// Op het bord staat de naam van het plein en geen bedrijfsnaam (docs/BUILDING-RULES.md); klok en letters zijn eigen werk.
import * as THREE from 'three';
import { Builder, rng, V, type Pt, type RGB } from './kit';
import { chain, glazing, rect, wall, type Face } from './oost';
import { binnen, type Tafereel } from './binnenkijk';
import { cafetafel, lantaarn, klimop, muurtje } from './pintelier';
import type { SignStyle } from './textures';

const WIT = 0xe4e2d8, ROOD = 0xa9523c, KOZIJN = 0x23303a, LICHT = 0xdfe3e2, HOUT = 0xb98f55, ROEST = 0x7a4128, WARM: RGB[] = [0xffcf7a, 0xffb25a, 0xffd994];
const krijt: SignStyle = { bg: null, fg: '#f2f4f1', font: 'sans', weight: 800 };

/** Twee openslaande ramen boven elkaar per vak, met een klein bovenlicht in drieën. */
function kamer(b: Builder, holes: Pt[][], u: number, v: number, r: () => number): void {
  const w = 0.98, h = rect(u - w / 2, u + w / 2, v, v + 1.85); holes.push(h);
  glazing(b, h, { frame: LICHT, lit: 0.42, cols: 1, rails: [v + 1.28], depth: 0.13, revealMat: 'trim', reveal: WIT }, r);
  for (const s of [-1, 1]) { b.box('trim', u + s * (w / 2 - 0.1) - 0.045, u + s * (w / 2 - 0.1) + 0.045, v + 0.05, v + 1.25, -0.12, -0.05, KOZIJN); b.box('trim', u + s * 0.15 - 0.015, u + s * 0.15 + 0.015, v + 1.3, v + 1.8, -0.12, -0.08, LICHT); }
  for (const y of [v + 0.09, v + 1.2]) b.box('trim', u - w / 2 + 0.06, u + w / 2 - 0.06, y - 0.045, y + 0.045, -0.12, -0.05, KOZIJN);
  b.box('trim', u - w / 2 - 0.06, u + w / 2 + 0.06, v - 0.07, v, 0, 0.08, 0xc9cac4); b.snow(u - w / 2 - 0.05, u + w / 2 + 0.05, v, 0, 0.08, 0.06);
}
/** Een wijzerplaat van lijnen, als met krijt op het glas getekend. */
function klok(b: Builder, u: number, v: number, R: number, w: number, kleur: RGB, uur = 10.15): void {
  for (const [q, d] of [[R, 0.022], [R * 0.86, 0.012]] as const) { const g = new THREE.TorusGeometry(q, d, 3, 40); g.scale(1, 1, 0.3); g.translate(u, v, w); b.add('trim', g, kleur); }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, k = i % 3 ? 0.76 : 0.66; b.rod('trim', V(u + Math.sin(a) * R * k, v + Math.cos(a) * R * k, w), V(u + Math.sin(a) * R * 0.84, v + Math.cos(a) * R * 0.84, w), i % 3 ? 0.012 : 0.022, kleur, 4); }
  for (const [t, l, d] of [[uur / 12, 0.45, 0.028], [uur % 1, 0.7, 0.018]] as const) { const a = t * Math.PI * 2; b.rod('trim', V(u, v, w + 0.01), V(u + Math.sin(a) * R * l, v + Math.cos(a) * R * l, w + 0.01), d, kleur, 5); }
}
/** Tandwiel in lijnen. */
function rad(b: Builder, u: number, v: number, R: number, n: number, w: number, kleur: RGB): void {
  const p: Pt[] = []; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, q = i % 4 < 2 ? R : R * 0.84; p.push([u + Math.cos(a) * q, v + Math.sin(a) * q]); }
  p.forEach((a, i) => { const c = p[(i + 1) % p.length]; b.rod('trim', V(a[0], a[1], w), V(c[0], c[1], w), 0.012, kleur, 3); }); const g = new THREE.TorusGeometry(R * 0.35, 0.012, 3, 18); g.translate(u, v, w); b.add('trim', g, kleur); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; b.rod('trim', V(u + Math.cos(a) * R * 0.35, v + Math.sin(a) * R * 0.35, w), V(u + Math.cos(a) * R * 0.82, v + Math.sin(a) * R * 0.82, w), 0.012, kleur, 3); }
}

type Pui = 'glas' | 'klok' | 'tied' | 'is' | 'deur' | 'smal' | 'poort';
const PUI = 3.12;
function vak(b: Builder, holes: Pt[][], u0: number, u1: number, soort: Pui): void {
  const h = rect(u0, u1, 0.06, PUI), c = (u0 + u1) / 2, w = u1 - u0; holes.push(h); b.band('trim', h, -0.36, 0, true, LICHT);
  if (soort === 'poort') { // fietsenpoort met een houten hek en een geschilderd rad
    b.poly('trim', h, [], -0.22, 0x6b4a34); for (let u = u0 + 0.1; u < u1; u += 0.2) b.box('trim', u, u + 0.17, 0.1, 2.5, -0.22, -0.18, 0x8a6240); rad(b, c, 1.6, 0.8, 14, -0.16, 0xe6d9b4); rad(b, c + 0.95, 0.95, 0.42, 10, -0.16, 0xd9a14e); return;
  }
  if (soort === 'deur') { // dubbele glazen deuren open, daarachter de bar
    binnen(b, u0, u1, 0.06, PUI, -0.32, 1); b.box('trim', c - 0.95, c + 0.95, 0.08, 1.12, -0.2, -0.1, HOUT); b.box('trim', c - 1.02, c + 1.02, 1.12, 1.19, -0.22, -0.06, 0x3a2a1e);
    for (let i = 0; i < 4; i++) { const u = c - 0.9 + i * 0.6; b.rod('trim', V(u, 2.4, -0.12), V(u, PUI, -0.12), 0.008, 0x191919, 3); b.cylinder('trim', u, 2.26, 2.42, -0.12, 0.15, 0.04, 10, 0x1d1f22); b.bulb(V(u, 2.26, -0.12), 0.05, 0xffd58a); }
    for (const s of [-1, 1]) b.move(c + s * (w / 2 - 0.02), 0, 0.02, s * 1.2, () => { const a = s < 0 ? 0 : -1.05, e = a + 1.05; for (const [p, q, y0, y1] of [[a, a + 0.07, 0.08, 2.75], [e - 0.07, e, 0.08, 2.75], [a, e, 0.08, 0.2], [a, e, 2.65, 2.75]]) b.box('trim', p, q, y0, y1, -0.025, 0.025, LICHT); b.box('glass', a + 0.07, e - 0.07, 0.2, 2.65, -0.008, 0.008, 0x43525c); });
    return;
  }
  binnen(b, u0, u1, 0.06, PUI, -0.32, (Math.round(u0) % 3) as Tafereel, (u0 * 0.3) % 1);
  for (const u of [u0 + 0.04, u1 - 0.04, ...(soort === 'smal' ? [c] : [])]) b.box('trim', u - 0.04, u + 0.04, 0.06, PUI, -0.22, -0.14, LICHT); for (const v of [0.13, PUI - 0.05]) b.box('trim', u0, u1, v - 0.06, v + 0.06, -0.22, -0.14, LICHT);
  if (soort === 'klok') { klok(b, c, 1.75, 0.95, -0.185, 0xeef1ee); rad(b, c + 1.05, 0.85, 0.42, 12, -0.185, 0xdfe4e0); }
  if (soort === 'is') b.sign('’T IS', c, 1.95, 1.25, -0.18, krijt, w - 0.7);
  if (soort === 'tied') b.sign('TIED', c, 1.95, 1.25, -0.18, krijt, w - 0.6);
}

/** Gevel met `n` vakken. `rood`: vanaf welke hoogte de muur van baksteen is. */
function pand(puien: Pui[], H: number, o: { seed: number; rood?: number; bord?: number; tak?: number[] }): Face['draw'] {
  return (b, W) => {
    const r = rng(o.seed), holes: Pt[][] = [], n = puien.length, cel = W / n, P = 0.23, rood = o.rood ?? H;
    puien.forEach((p, i) => { vak(b, holes, cel * i + P, cel * (i + 1) - P, p); for (let v = 4.75; v + 2 < H; v += 2.62) for (const s of [-1, 1]) kamer(b, holes, cel * (i + 0.5) + s * Math.min(0.85, cel * 0.23), v, r); });
    wall(b, W, H, holes, ROOD, 0x55504b);
    b.poly('trim', rect(0, W, 3.3, Math.min(H, rood)), holes, 0.02, WIT); // stucwerk tussen de penanten
    for (let i = 0; i <= n; i++) { const a = i === 0 ? 0 : cel * i - P, e = i === n ? W : cel * i + P; b.box('brick', a, e, -0.2, H - 0.05, 0, 0.1, ROOD); if (i % 2 === 0 || i === n - 1) lantaarn(b, i === 0 ? 0.3 : i === n ? W - 0.3 : cel * i, 2.75, 0.1); }
    b.box('trim', 0, W, PUI, 3.32, -0.05, 0.06, 0xb9bcb8); b.snow(0.05, W - 0.05, 3.32, 0, 0.06, 0.04);
    for (const i of o.tak ?? []) { const c = cel * i; b.at(new THREE.Matrix4().makeTranslation(0, 0, 0.1), () => { klimop(b, 620, o.seed + i, (u, v) => Math.abs(u - c) < 0.24 + 0.45 * Math.max(0, Math.min(1, (v - 1.8) / 1.6)) && v < 4.6, [c - 0.7, c + 0.7, 0.5, 4.5], [[[c, 0], [c - 0.08, 1.2], [c + 0.1, 2.4], [c - 0.1, 3.4], [c + 0.2, 4.2]]], [0x3c5a2e, 0x4c6b34, 0x2f4a28, 0x5d7038]); }); }
    if (o.bord !== undefined) {
      const c = cel * (o.bord + 0.5), w = cel - 2 * P - 0.12; b.box('trim', c - w / 2, c + w / 2, 3.42, 4.5, 0.02, 0.13, 0x9a7c48); for (let i = 1; i < 6; i++) b.box('trim', c - w / 2, c + w / 2, 3.42 + i * 0.18 - 0.005, 3.42 + i * 0.18 + 0.005, 0.13, 0.133, 0x7d6236); b.snow(c - w / 2, c + w / 2, 4.5, 0.02, 0.13, 0.07);
      klok(b, c - w / 2 + 0.52, 3.96, 0.4, 0.145, 0x3c3428, 4.75); b.sign('UURWERKERS', c + 0.48, 4.14, 0.42, 0.137, { bg: null, fg: '#fbfaf4', font: 'sans', weight: 800, neon: true }, w - 1.15); b.sign('PLEIN', c + 0.05, 3.76, 0.42, 0.137, { bg: null, fg: '#fbfaf4', font: 'sans', weight: 800, neon: true }, w - 1.15);
    }
    b.box('trim', -0.02, W + 0.02, H, H + 0.14, -0.35, 0.14, 0x6d6a64); b.snow(0, W, H + 0.14, -0.35, 0.12, 0.13);
  };
}
/** De rode kopgevel aan de westkant, met groen rond de ingang. */
const west = pand(['glas', 'deur'], 8.75, { seed: 520, rood: 3.3, tak: [0, 1, 2] });
const hoek: [number, number][] = [[-63.47, -173.96], [-66.42, -181.72], [-41.85, -191.5], [-38.03, -181.74], [-47.56, -177.8]];
export const uurwerk: Face[] = chain(hoek, [4.55, 4.6, 4.6, 4.58], [
  west, pand(['poort', 'glas', 'klok', 'is', 'tied', 'deur', 'smal'], 11.55, { seed: 521, bord: 5, tak: [2, 3, 4, 7] }),
  pand(['glas', 'glas', 'smal'], 11.55, { seed: 522, rood: 9.6, tak: [0, 1, 2] }), pand(['glas', 'glas', 'glas'], 10.8, { seed: 523 })]);
/** De puien staan in het spel op de rooilijn; volgens de BGT springt de begane grond iets terug. Dit maakt die ruimte dicht. */
export const dicht = hoek.slice(0, -1).map((a, i) => { const c = hoek[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l], p = (q: [number, number], d: number): [number, number] => [q[0] + n[0] * d, q[1] + n[1] * d]; return { outer: [p(a, 0.35), p(c, 0.35), p(c, -1.2), p(a, -1.2)] as [number, number][], y0: 3.5, y1: 16 }; });

// ---------------------------------------------------------------- in de steeg: de witte buurman met bollampen
export const steegwand: Face[] = chain([[-41.64, -165.44], [-28.69, -171.98]], [4.4], [(b, W) => {
  const r = rng(531), holes: Pt[][] = [], H = 6.4, n = 5, cel = W / n;
  for (let i = 0; i < n; i++) { const c = cel * (i + 0.5), h = rect(c - 1.0, c + 1.0, 3.75, 5.65); holes.push(h); glazing(b, h, { frame: 0x2b3238, lit: 0.55, cols: 2, depth: 0.14, revealMat: 'trim', reveal: WIT }, r); b.box('trim', c - 1.05, c + 1.05, 3.68, 3.75, 0, 0.08, 0xc9cac4); b.snow(c - 1.04, c + 1.04, 3.75, 0, 0.08, 0.06);
    const q = rect(c - 1.15, c + 1.15, 0.5, 2.7); holes.push(q); b.band('trim', q, -0.36, 0, true, 0x2c2c2e); binnen(b, c - 1.12, c + 1.12, 0.53, 2.67, -0.3, (i % 3) as Tafereel);
    for (const u of [-1.11, -0.37, 0.37, 1.11]) b.box('trim', c + u - 0.035, c + u + 0.035, 0.5, 2.7, -0.2, -0.13, 0x2f5a3c); for (const v of [0.54, 2.15, 2.66]) b.box('trim', c - 1.15, c + 1.15, v - 0.035, v + 0.035, -0.2, -0.13, 0x2f5a3c); }
  wall(b, W, H, holes, WIT, 0x2c2c2e); b.poly('trim', rect(0, W, 0, 3.0), holes, 0.03, 0x3a393b); b.poly('trim', rect(0, W, 3.0, H), holes, 0.03, WIT);
  b.box('trim', -0.02, W + 0.02, 2.98, 3.12, -0.1, 0.1, 0xc9cac4); b.snow(0, W, 3.12, 0, 0.1, 0.05); b.box('trim', -0.02, W + 0.02, H, H + 0.12, -0.35, 0.12, 0x8b8d8c); b.snow(0, W, H + 0.12, -0.35, 0.1, 0.12);
  for (const u of [-0.01, W + 0.01]) b.box('trim', u - 0.015, u + 0.015, 0, H, -0.36, 0.03, WIT);
  // bollampen aan buizen boven de steeg
  for (let i = 0; i < 5; i++) { const u = 1.6 + i * 2.7, v = 4.05 + (i % 2) * 0.35, l = 1.5; b.rod('trim', V(u, v + 0.45, 0), V(u, v + 0.45, l + 0.15), 0.03, 0xc3c7c8, 6); b.rod('trim', V(u, v + 0.45, l), V(u, v + 0.3, l), 0.01, 0x222222, 3); const g = new THREE.SphereGeometry(0.36, 22, 15); g.translate(u, v - 0.06, l); b.add('trim', g, 0xffe6c4); b.cylinder('trim', u, v + 0.27, v + 0.34, l, 0.05, 0.03, 8, 0x6a5a48); for (const s of [-1, 1]) b.move(u, v - 0.06, l, s * Math.PI / 2, () => { b.sign('MOI', 0, 0, 0.2, 0.365, { bg: null, fg: '#1f3a2e', font: 'sans' }, 0.42); }); b.box('snow', u - 0.03, u + 0.03, v + 0.48, v + 0.52, 0.1, l + 0.12); }
}]);

// ---------------------------------------------------------------- op het plein
/** s loopt langs de noordgevel van west naar oost, t van de gevel af. */
const O: [number, number] = [-66.42, -181.72], D: [number, number] = [0.9291, -0.3698], ROT = Math.atan2(-D[1], D[0]);
export const plek = (s: number, t: number): [number, number] => [O[0] + D[0] * s - D[1] * t, O[1] + D[1] * s + D[0] * t];
export const VLOER = 4.56;

function picknick(b: Builder, seed: number): void {
  const r = rng(seed), L = 1.95, plank = (v: number, w0: number, w1: number, n: number) => { for (let i = 0; i < n; i++) { const a = w0 + (w1 - w0) * i / n; b.box('trim', -L / 2, L / 2, v - 0.04, v, a + 0.006, a + (w1 - w0) / n - 0.006, i % 2 ? HOUT : 0xad8249); } };
  plank(0.76, -0.38, 0.38, 5); plank(0.46, -0.84, -0.56, 2); plank(0.46, 0.56, 0.84, 2);
  for (const u of [-0.68, 0.68]) { for (const s of [-1, 1]) b.rod('trim', V(u, -0.08, s * 0.72), V(u, 0.73, s * 0.24), 0.04, 0x9a7340, 4); b.box('trim', u - 0.03, u + 0.03, 0.33, 0.42, -0.84, 0.84, 0x9a7340); b.box('trim', u - 0.03, u + 0.03, 0.66, 0.72, -0.37, 0.37, 0x9a7340); }
  // sneeuw die deels is weggeveegd
  const a = -L / 2 + 0.03, e = L / 2 - 0.03, m = a + (0.35 + r() * 0.4) * (e - a); b.snow(a, m, 0.76, -0.36, 0.36, 0.07); b.snow(a, e, 0.46, -0.83, -0.57, 0.08); if (r() < 0.6) b.snow(m - 0.3, e, 0.46, 0.57, 0.83, 0.07);
  for (let i = 0; i < 3; i++) { const u = m + 0.12 + r() * Math.max(0.05, e - m - 0.25), w = (r() - 0.5) * 0.5; b.cylinder('trim', u, 0.76, 0.9, w, 0.035, 0.042, 8, i % 2 ? 0xd99a30 : 0x8a4a20); b.cylinder('snow', u, 0.9, 0.925, w, 0.042, 0.036, 8); } b.cylinder('bulb', m + 0.1, 0.76, 0.85, 0.05, 0.04, 0.045, 8, 0xffa050);
}
function ton(b: Builder): void {
  b.cylinder('trim', 0, -0.08, 0.45, 0, 0.27, 0.33, 14, 0x3a2a20); b.cylinder('trim', 0, 0.45, 1.0, 0, 0.33, 0.27, 14, 0x3a2a20); for (const v of [0.12, 0.34, 0.62, 0.86]) b.cylinder('trim', 0, v, v + 0.05, 0, 0.325, 0.325, 14, 0x6d7072, true);
  b.box('trim', -0.46, 0.46, 1.0, 1.05, -0.46, 0.46, 0xd2b27c); b.snow(-0.44, 0.1, 1.05, -0.43, 0.43, 0.06); b.cylinder('trim', 0.27, 1.05, 1.2, 0.12, 0.034, 0.042, 8, 0xd99a30); b.cylinder('snow', 0.27, 1.2, 1.225, 0.12, 0.042, 0.036, 8); b.cylinder('bulb', 0.25, 1.05, 1.13, -0.2, 0.035, 0.04, 8, 0xffa050);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72; b.cylinder('trim', x, 0.7, 0.75, z, 0.17, 0.17, 12, 0x2a1c14); b.cylinder('snow', x, 0.75, 0.8, z, 0.16, 0.13, 10); for (let k = 0; k < 4; k++) { const c = k * Math.PI / 2 + 0.4; b.rod('trim', V(x + Math.cos(c) * 0.12, 0.7, z + Math.sin(c) * 0.12), V(x + Math.cos(c) * 0.2, -0.08, z + Math.sin(c) * 0.2), 0.014, 0x2a1c14, 4); } }
}
/** Plataan met een breed, plat geleid scherm van takken, in een bak van roestig staal. */
function plataan(b: Builder, seed: number): void {
  const r = rng(seed), bark = 0x8a7d68; b.cylinder('trim', 0, -0.15, 0.82, 0, 0.44, 0.44, 20, ROEST); b.cylinder('trim', 0, 0.8, 0.86, 0, 0.47, 0.47, 20, 0x8c5030); b.cylinder('snow', 0, 0.84, 0.93, 0, 0.41, 0.25, 16); for (let i = 0; i < 6; i++) b.box('trim', 0.435, 0.45, 0.1 + i * 0.12, 0.115 + i * 0.12, -0.06, 0.06, 0x3a1f14);
  b.cylinder('trim', 0, 0.8, 3.3, 0, 0.11, 0.075, 8, bark);
  const tak = (p: THREE.Vector3, a: number, up: number, l: number, d: number, diep: number) => {
    const q = p.clone().add(V(Math.cos(a) * Math.cos(up) * l, Math.sin(up) * l, Math.sin(a) * Math.cos(up) * l)); b.rod('trim', p, q, d, diep > 1 ? bark : 0x6a5d4c, diep > 1 ? 5 : 3);
    if (diep > 1) { const s = p.clone().add(V(0, d * 0.8, 0)), e = q.clone().add(V(0, d * 0.8, 0)); b.rod('snow', s, e, d * 0.72, undefined, 3); }
    if (diep < 2 && r() < 0.16) b.bulb(q.clone().add(V(0, -0.04, 0)), 0.04, WARM[Math.floor(r() * 3)]);
    if (diep) for (let i = 0; i < 3; i++) tak(p.clone().lerp(q, i === 2 ? 1 : 0.4 + i * 0.3), a + (i - 1) * 0.75 + (r() - 0.5) * 0.5, up * 0.4 + (r() - 0.3) * 0.45, l * (0.45 + r() * 0.22), d * 0.52, diep - 1);
  };
  for (let i = 0; i < 7; i++) tak(V(0, 2.6 + (i % 3) * 0.3, 0), i * Math.PI * 2 / 7 + r() * 0.3, 0.45 - (i % 3) * 0.12, 0.95 + r() * 0.3, 0.042, 3);
}

interface Ding { x: number; z: number; r: number; w: number; d: number; h: number; draw: (b: Builder) => void }
const ding = (s: number, t: number, r: number, w: number, d: number, h: number, draw: (b: Builder) => void): Ding => { const [x, z] = plek(s, t); return { x, z, r: ROT + r, w, d, h, draw }; };
const PIC: [number, number, number][] = [[4.3, 2.7, 0.05], [10.9, 2.7, -0.04], [18.0, 3.0, 0.04], [11.4, 5.6, 0.1], [17.6, 5.9, Math.PI / 2 - 0.08], [22.6, 5.6, Math.PI / 2 + 0.06]], BOOM: [number, number][] = [[7.55, 3.2], [15.1, 3.4], [23.4, 2.9]];
export const plein: Ding[] = [
  ...PIC.map(([s, t, r], i) => ding(s, t, r, 1.95, 1.7, 0.75, (b) => picknick(b, 40 + i))), ...BOOM.map(([s, t], i) => ding(s, t, 0, 0.85, 0.85, 3, (b) => plataan(b, 60 + i))),
  ding(4.2, 5.4, 0.3, 0.95, 0.95, 1, ton), ding(7.6, 6.0, 1.1, 0.95, 0.95, 1, ton)];
/** Lichtsnoeren van de gevel naar de bomen. */
export function snoeren(b: Builder, o: [number, number, number]): void {
  const at = (s: number, t: number, h: number) => { const [x, z] = plek(s, t); return V(x - o[0], VLOER + h - o[1], z - o[2]); };
  for (const [a, c] of [[[3.8, 0.55, 3.25], [7.55, 3.2, 3.1]], [[7.55, 3.2, 3.1], [11.3, 0.55, 3.25]], [[11.3, 0.55, 3.25], [15.1, 3.4, 3.1]], [[15.1, 3.4, 3.1], [18.8, 0.55, 3.25]], [[7.55, 3.2, 3.1], [15.1, 3.4, 3.1]], [[15.1, 3.4, 3.1], [23.4, 2.9, 3.1]], [[23.4, 2.9, 3.1], [25.8, 5.5, 3.25]]] as [number, number, number][][]) b.lights(at(a[0], a[1], a[2]), at(c[0], c[1], c[2]), 0.28, 0.5, [0xffcf7a, 0xffb25a, 0x7fa8ff, 0xffd994], 0.04);
}
// het terras van De Pintelier: twee cafétafels voor de ramen en het schuine muurtje op de hoek
export const pintTerras: Ding[] = [ding(12.65, 10.35, 0, 1.9, 1.7, 0.75, (b) => cafetafel(b, 81)), ding(10.95, 10.1, 0.8, 1.7, 1.7, 0.75, (b) => cafetafel(b, 82)), ding(13.72, 11.28, Math.PI, 0, 0, 0, (b) => muurtje(b, 2.0)), ding(13.72, 10.28, 0, 0.34, 2.0, 1.2, () => {})];
/** Wie er buiten staat: plaats en waar ze naar kijken. */
const kijk = (s: number, t: number, ns: number, nt: number) => { const [x, z] = plek(s, t), [u, v] = plek(ns, nt); return { x, y: VLOER, z, yaw: Math.atan2(x - u, z - v) }; };
export const gasten = [kijk(4.2, 6.35, 4.2, 5.4), kijk(3.4, 4.9, 4.2, 5.4), kijk(8.5, 6.1, 7.6, 6), kijk(11.2, 4.2, 11, 2.7), kijk(19.3, 2.9, 18, 3), kijk(21.3, 5.4, 22.6, 5.6), kijk(9.2, 8.7, 10, 8.3), kijk(10.0, 8.3, 9.2, 8.7)];
