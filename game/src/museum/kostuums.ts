// Six stage costumes of our own design, on a turntable. Every shape is worked out here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TABLE } from './plan';
import { random } from './textures';

type V3 = [number, number, number];
type Paint = (u: number, v: number) => THREE.ColorRepresentation;
const TAU = Math.PI * 2, R = random(12);
interface Rack { cloth: THREE.BufferGeometry[]; shine: THREE.BufferGeometry[] }
type Slot = keyof Rack;

const C = new THREE.Color();
/** Colours each little face on its own, so patterns have sharp edges. */
function dye(g: THREE.BufferGeometry, paint: (face: number) => THREE.ColorRepresentation, sparkle = 0): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, c = new Float32Array(n * 3); let k = 1;
  for (let i = 0; i < n; i += 3) { if (i % 6 === 0) k = 1 - sparkle * R(); C.set(paint(i / 3)).multiplyScalar(k); for (let j = 0; j < 3; j++) c.set([C.r, C.g, C.b], (i + j) * 3); }
  q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.deleteAttribute('uv'); return q;
}
/** A closed sleeve of cloth: at(u, v) with u around and v along. */
function sheet(nu: number, nv: number, at: (u: number, v: number) => V3, paint: Paint, sparkle = 0): THREE.BufferGeometry {
  const p: number[] = [], ix: number[] = [], g = new THREE.BufferGeometry();
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) p.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + ((i + 1) % nu), c = a + nu, d = b + nu; ix.push(a, d, b, a, c, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  return dye(g, (f) => paint(((Math.floor(f / 2) % nu) + 0.5) / nu, (Math.floor(Math.floor(f / 2) / nu) + 0.5) / nv), sparkle);
}
/** Smooth curve through rows of numbers. */
function through(rows: number[][], t: number): number[] {
  const n = rows.length - 1, x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), f = x - i, a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n, i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
}
/** Trunk or skirt: rows of [y, half width, half depth, z]. u = 0 is the middle of the front (+z). */
const trunk = (rows: number[][], paint: Paint, o: { nu?: number; nv?: number; folds?: number; deep?: (v: number) => number; sparkle?: number } = {}) => sheet(o.nu ?? 40, o.nv ?? 30, (u, v) => { const [y, w, d, z] = through(rows, v), a = u * TAU, k = 1 + (o.deep?.(v) ?? 0) * Math.cos(a * (o.folds ?? 0)); return [Math.sin(a) * w * k, y, Math.cos(a) * d * k + z]; }, paint, o.sparkle);
/** Arm or leg along points, rows of [x, y, z, radius]. */
function limb(rows: number[][], paint: Paint, o: { nu?: number; nv?: number; sparkle?: number; puff?: (v: number) => number } = {}) {
  const D = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  return sheet(o.nu ?? 16, o.nv ?? 22, (u, v) => { const p = through(rows, v), a = through(rows, Math.max(0, v - 0.02)), b = through(rows, Math.min(1, v + 0.02)); D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); X.set(0, 0, 1).addScaledVector(D, -D.z).normalize(); Y.crossVectors(D, X); const r = p[3] * (1 + (o.puff?.(v) ?? 0)), c = Math.cos(u * TAU) * r, s = Math.sin(u * TAU) * r; return [p[0] + X.x * c + Y.x * s, p[1] + X.y * c + Y.y * s, p[2] + X.z * c + Y.z * s]; }, paint, o.sparkle);
}
const one = (c: THREE.ColorRepresentation): Paint => () => c;
const solid = (g: THREE.BufferGeometry, c: THREE.ColorRepresentation, sparkle = 0) => dye(g, () => c, sparkle);
const stand = (r: Rack) => { r.shine.push(solid(new THREE.SphereGeometry(0.055, 16, 12).translate(0, 1.63, 0), '#d9a441'), solid(new THREE.CylinderGeometry(0.05, 0.062, 0.1, 16).translate(0, 1.55, 0), '#141519')); };
const both = (f: (s: number) => void) => { f(-1); f(1); };
const BODY = [[0.86, 0.155, 0.115, 0], [0.98, 0.185, 0.13, -0.005], [1.12, 0.145, 0.105, 0], [1.28, 0.185, 0.13, 0.01], [1.42, 0.2, 0.115, 0], [1.5, 0.12, 0.085, -0.005], [1.54, 0.062, 0.06, 0]];
const wide = (w: number, d = w) => BODY.map((r, i) => (i > 5 ? r : [r[0], r[1] * w, r[2] * d, r[3]]));
const arm = (s: number, r0: number, r1: number, out = 0.13): number[][] => [[s * 0.15, 1.43, 0, r0 * 0.9], [s * 0.23, 1.38, 0, r0], [s * (0.21 + out * 0.7), 1.18, 0.01, r0 * 0.88], [s * (0.21 + out), 1.0, 0.05, (r0 + r1) / 2], [s * (0.2 + out), 0.84, 0.12, r1]];
const leg = (s: number, r0: number, r1: number, r2: number, foot = 0.13): number[][] => [[s * 0.09, 0.93, 0, r0], [s * 0.1, 0.72, 0.01, r0 * 0.93], [s * 0.11, 0.48, 0.015, r1], [s * 0.12, 0.28, 0, (r1 + r2) / 2], [s * 0.125, foot, 0, r2]];
const boot = (s: number, c: THREE.ColorRepresentation, sole = 0.03) => { const k = new THREE.SphereGeometry(1, 18, 12); k.scale(0.055, 0.075, 0.135).translate(s * 0.125, sole + 0.055, 0.05); return solid(k, c); };

/** For an evening among the stars: quilted silver with orange seams. */
function voyager(r: Rack) {
  const quilt: Paint = (u, v) => ((v * 30) % 5 < 1 ? '#ff6a2a' : Math.floor(u * 40) % 10 === 0 ? '#ff6a2a' : '#cfd6de'), puff = (n: number) => (v: number) => 0.09 * Math.abs(Math.sin(v * Math.PI * n));
  r.shine.push(trunk(wide(1.22, 1.35), quilt, { sparkle: 0.25 })); both((s) => { r.shine.push(limb(arm(s, 0.088, 0.066), (_, v) => (v > 0.94 ? '#ff6a2a' : '#cfd6de'), { puff: puff(6), sparkle: 0.25 }), limb(leg(s, 0.125, 0.1, 0.088), (_, v) => (v > 0.95 ? '#ff6a2a' : '#c3cad3'), { puff: puff(6), sparkle: 0.25 }), boot(s, '#eef1f4')); const k = new THREE.CylinderGeometry(0.1, 0.11, 0.07, 20).translate(s * 0.125, 0.035, 0.03); r.cloth.push(solid(k, '#ff6a2a')); });
  r.shine.push(solid(new THREE.TorusGeometry(0.135, 0.032, 12, 32).rotateX(Math.PI / 2).translate(0, 1.53, 0), '#ff6a2a')); r.cloth.push(solid(new THREE.BoxGeometry(0.17, 0.11, 0.05).translate(0, 1.3, 0.185), '#23262d')); for (const [i, c] of ['#ffd34d', '#37d3c1', '#ff4f7a'].entries()) r.shine.push(solid(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 12).rotateX(Math.PI / 2).translate(-0.05 + i * 0.05, 1.31, 0.215), c));
}
/** Black sequins with a whole sunrise behind the neck. */
function sunrise(r: Rack) {
  const rays = 26, fan: number[] = [], tint: string[] = []; for (let i = 0; i < rays; i++) { const a0 = -1.75 + (3.5 * i) / rays, a1 = -1.75 + (3.5 * (i + 1)) / rays, l = i % 2 ? 0.78 : 0.6, p = (a: number, q: number, z: number): V3 => [Math.sin(a) * q, 1.4 + Math.cos(a) * q, -0.09 - z]; const m = (a0 + a1) / 2, k = l * 0.78; for (const t of [[p(a0, 0.07, 0), p(a1, 0.07, 0), p(a1, k, 0.1)], [p(a0, 0.07, 0), p(a1, k, 0.1), p(a0, k, 0.1)], [p(a0, k, 0.1), p(a1, k, 0.1), p(m, l, 0.13)]]) { fan.push(...t.flat()); tint.push(['#ffb52e', '#ff5a2b', '#ffd977', '#e2264d'][i % 4]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3)); g.computeVertexNormals(); r.shine.push(dye(g, (f) => tint[f]));
  r.shine.push(trunk(BODY, (u, v) => (Math.abs(u < 0.5 ? u : u - 1) < 0.2 * v - 0.05 ? '#ffb52e' : '#1a1a22'), { sparkle: 0.6 })); const tooth: Paint = (u, v) => { const k = (u * 8) % 1; return v > 0.62 + 0.36 * Math.abs(k - 0.5) * 2 ? ['#ff5a2b', '#ffb52e'][Math.floor(u * 8) % 2] : '#1a1a22'; };
  both((s) => { r.shine.push(limb(arm(s, 0.062, 0.05), (_, v) => (v > 0.88 ? '#ffb52e' : '#1a1a22'), { sparkle: 0.6 }), limb([[s * 0.085, 0.93, 0, 0.1], [s * 0.095, 0.7, 0.01, 0.092], [s * 0.115, 0.48, 0.015, 0.088], [s * 0.15, 0.28, 0, 0.15], [s * 0.175, 0.1, 0, 0.235]], tooth, { nu: 48, nv: 40, sparkle: 0.45 }), boot(s, '#e2264d', 0.05)); });
}
/** In the colours of the city, with skates underneath. */
function grunneger(r: Rack) {
  const G = '#0f7a47', W = '#f1efe6', band: Paint = (_, v) => (v < 0.34 || v > 0.7 ? G : W), open = (u: number) => u < 0.028 || u > 0.972;
  r.cloth.push(trunk(wide(1.1, 1.2), (u, v) => (open(u) ? '#1b1d22' : v > 0.52 ? G : v > 0.3 ? W : G), { nu: 72 })); // tails
  r.cloth.push(trunk([[1.13, 0.165, 0.13, 0], [0.95, 0.235, 0.18, -0.01], [0.72, 0.33, 0.27, -0.03], [0.5, 0.42, 0.36, -0.06]], (u, v) => (u < 0.03 + v * 0.05 || u > 0.97 - v * 0.05 ? '#121317' : v < 0.35 ? G : v < 0.68 ? W : G), { nu: 96, folds: 11, deep: (v) => 0.07 * v }));
  both((s) => { r.cloth.push(limb(arm(s, 0.076, 0.062), band), limb(leg(s, 0.09, 0.07, 0.055, 0.2), one('#17191e')), boot(s, '#2a1b12', 0.1)); for (let i = 0; i < 4; i++) r.shine.push(solid(new THREE.SphereGeometry(0.014, 10, 8).translate(s * 0.05, 1.17 + i * 0.075, 0.15 + (i > 1 ? 0.005 : 0)), '#f2c14e')); r.shine.push(solid(new THREE.BoxGeometry(0.008, 0.045, 0.36).translate(s * 0.125, 0.045, 0.06), '#dfe6ee'), solid(new THREE.TorusGeometry(0.035, 0.006, 6, 12, Math.PI).rotateY(Math.PI / 2).translate(s * 0.125, 0.045, 0.25), '#dfe6ee'));
    const e = new THREE.CylinderGeometry(0.085, 0.07, 0.035, 20); e.scale(1.25, 1, 1).translate(s * 0.235, 1.47, 0); r.shine.push(solid(e, '#f2c14e')); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; r.shine.push(solid(new THREE.CylinderGeometry(0.006, 0.006, 0.085, 5).translate(s * 0.235 + Math.cos(a) * 0.1, 1.42, Math.sin(a) * 0.082), '#f2c14e')); } });
  r.cloth.push(solid(new THREE.CylinderGeometry(0.085, 0.1, 0.1, 24, 1, true).translate(0, 1.53, 0), W));
}
/** A suit for the office of a dream: shoulders first, the rest follows. */
function midnight(r: Rack) {
  const P = '#4c2350', stripe = (n: number): Paint => (u) => (Math.floor(u * n) % 6 === 0 ? '#e7c9ee' : P), rows = [[0.8, 0.235, 0.17, 0], [0.98, 0.215, 0.155, 0], [1.13, 0.19, 0.135, 0], [1.3, 0.265, 0.16, 0.01], [1.43, 0.35, 0.13, 0], [1.485, 0.3, 0.1, -0.005], [1.52, 0.12, 0.085, -0.01]];
  r.cloth.push(trunk(rows, (u, v) => { const c = u < 0.5 ? u : 1 - u, lapel = v > 0.45 && c < 0.02 + (v - 0.45) * 0.21; if (lapel && c < (v - 0.45) * 0.1) return c < 0.014 ? '#f4d23c' : '#f3eef4'; return lapel ? '#2c1230' : stripe(144)(u, v); }, { nu: 144 }));
  both((s) => { r.cloth.push(limb([[s * 0.24, 1.44, 0, 0.062], [s * 0.33, 1.4, 0, 0.082], [s * 0.36, 1.18, 0.01, 0.078], [s * 0.36, 1.0, 0.05, 0.072], [s * 0.34, 0.84, 0.12, 0.066]], (u, v) => (v > 0.95 ? '#f3eef4' : stripe(36)(u, v)), { nu: 36 }), limb([[s * 0.1, 0.93, 0, 0.125], [s * 0.115, 0.7, 0.02, 0.135], [s * 0.125, 0.45, 0.02, 0.115], [s * 0.13, 0.25, 0, 0.092], [s * 0.13, 0.11, 0, 0.078]], stripe(42), { nu: 42 }), boot(s, '#f3eef4')); for (let i = 0; i < 3; i++) r.shine.push(solid(new THREE.SphereGeometry(0.013, 10, 8).translate(s * (0.055 + i * 0.012), 0.95 + i * 0.09, 0.165 - i * 0.008), '#f4d23c')); });
}
/** A planet with its ring, to be worn from the shoulders down. */
function planet(r: Rack) {
  const cols = ['#167f8c', '#1fa2a4', '#f0c98a', '#e98a5b', '#1b6c86', '#2bb6ad', '#f6dcaa'], swirl: Paint = (u, v) => cols[Math.floor(v * 13 + 0.7 * Math.sin(u * TAU * 2 + v * 9) + 0.35 * Math.sin(u * TAU * 5)) % cols.length] ?? cols[0];
  r.cloth.push(trunk([[0.52, 0.16, 0.16, 0], [0.6, 0.36, 0.36, 0], [0.8, 0.5, 0.5, 0], [1.02, 0.535, 0.535, 0], [1.24, 0.47, 0.47, 0], [1.42, 0.3, 0.3, 0], [1.51, 0.1, 0.1, 0], [1.55, 0.06, 0.06, 0]], swirl, { nu: 150, nv: 110 }));
  const ring = (a: number, b: number, c: string) => { const g = new THREE.RingGeometry(a, b, 90, 1), h = g.clone(); h.scale(1, 1, -1).translate(0, 0, -0.012); const ix = h.index!; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } h.computeVertexNormals(); for (const q of [g, h]) r.shine.push(solid(q.rotateX(-Math.PI / 2).rotateZ(0.3).rotateX(0.14).translate(0, 1.0, 0), c, 0.35)); }; ring(0.62, 0.72, '#f2c14e'); ring(0.735, 0.8, '#ffe6b0'); ring(0.81, 0.87, '#e98a5b');
  both((s) => { r.cloth.push(limb(leg(s, 0.07, 0.06, 0.045), (_, v) => (Math.floor(v * 24) % 2 ? '#1b2440' : '#f6dcaa'), { nv: 24 }), boot(s, '#e98a5b', 0.06), solid(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 18).translate(s * 0.125, 0.035, 0.04), '#1b2440')); });
}
/** The night itself, down to the floor, with stars sewn on by hand. */
function night(r: Rack) {
  r.cloth.push(trunk([[0.01, 0.5, 0.56, -0.12], [0.2, 0.38, 0.42, -0.07], [0.5, 0.27, 0.27, -0.02], [0.8, 0.2, 0.16, 0], [1.0, 0.175, 0.125, 0], [1.13, 0.14, 0.1, 0], [1.29, 0.185, 0.13, 0.01], [1.43, 0.2, 0.115, 0], [1.5, 0.12, 0.09, -0.01], [1.57, 0.075, 0.075, -0.01], [1.68, 0.13, 0.12, -0.03]], (_, v) => (v > 0.93 ? '#2b3568' : v < 0.3 ? '#0e1330' : '#0a0c1c'), { nu: 96, nv: 60, folds: 13, deep: (v) => 0.1 * Math.max(0, 1 - v * 2.3) }));
  both((s) => r.cloth.push(limb([[s * 0.15, 1.43, 0, 0.055], [s * 0.23, 1.38, 0, 0.062], [s * 0.3, 1.18, 0.01, 0.062], [s * 0.35, 1.0, 0.04, 0.09], [s * 0.38, 0.78, 0.07, 0.17]], (_, v) => (v > 0.9 ? '#2b3568' : '#0a0c1c'), { nu: 24 })));
  const q = random(8), star = (x: number, y: number, z: number, a: number, size: number) => { const g = new THREE.CircleGeometry(size, 10), p = g.attributes.position; for (let i = 1; i < p.count; i++) if (i % 2) p.setXY(i, p.getX(i) * 0.42, p.getY(i) * 0.42); p.setZ(0, size * 0.25); g.computeVertexNormals(); r.shine.push(solid(g.rotateZ(q() * 6).rotateY(a).translate(x, y, z), q() < 0.8 ? '#ffd98a' : '#dfe9ff')); };
  for (let i = 0; i < 74; i++) { const v = q() ** 1.4, y = 0.12 + v * 1.28, a = q() * TAU, k = Math.min(1, y / 1.05), w = 0.475 + (0.17 - 0.475) * Math.pow(k, 0.62) + (y > 1.2 ? 0.02 : 0), d = w * (y > 0.8 ? 0.75 : 1.08); star(Math.sin(a) * w * 1.03, y, Math.cos(a) * d * 1.05 - 0.11 * (1 - k), a, 0.012 + q() * 0.026); }
}

export class Costumes {
  readonly object = new THREE.Group();
  private turn = 0; private last: number | null = null; private readonly table: THREE.Mesh;
  constructor() {
    this.object.name = 'kostuums'; this.object.position.set(TABLE.x, 0, TABLE.z); const all: Rack = { cloth: [], shine: [] };
    [voyager, sunrise, grunneger, midnight, planet, night].forEach((make, i) => { const r: Rack = { cloth: [], shine: [] }, a = (i * TAU) / 6; make(r); stand(r); for (const s of ['cloth', 'shine'] as Slot[]) for (const g of r[s]) { g.scale(1.12, 1.12, 1.12).rotateY(a).translate(Math.sin(a) * 1.75, TABLE.high, Math.cos(a) * 1.75); all[s].push(g.index ? g.toNonIndexed() : g); } });
    const cloth = new THREE.Mesh(mergeGeometries(all.cloth)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide, envMapIntensity: 0.8 })), shine = new THREE.Mesh(mergeGeometries(all.shine)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.75, side: THREE.DoubleSide, envMapIntensity: 1.7 }));
    this.table = new THREE.Mesh(new THREE.CylinderGeometry(TABLE.r, TABLE.r, 0.06, 72), new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.3 })); this.table.position.y = TABLE.high - 0.03; this.table.receiveShadow = true; for (const m of [cloth, shine]) m.castShadow = m.receiveShadow = true; this.object.add(cloth, shine, this.table);
  }
  /** Turns slowly by itself, and against the player who walks around it, so that everything comes past twice as fast. */
  update(dt: number, p: THREE.Vector3) {
    const dx = p.x - TABLE.x, dz = p.z - TABLE.z, a = Math.atan2(dx, dz); let d = 0; if (this.last !== null && Math.hypot(dx, dz) < 9) { d = a - this.last; d = Math.atan2(Math.sin(d), Math.cos(d)); } this.last = a; this.turn += dt * 0.16 - THREE.MathUtils.clamp(d, -0.1, 0.1); this.object.rotation.y = this.turn;
  }
  dispose() { for (const m of this.object.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
