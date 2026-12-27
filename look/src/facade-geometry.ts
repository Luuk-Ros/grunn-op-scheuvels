import * as THREE from 'three';
import type { Quality } from './quality';
import { rng, shared } from './shared';
import { BRICKS, PLASTERS, facadeColor, trait, wallLayout } from './facade-traits';

type V3 = [number, number, number]; type P2 = [number, number];

/** Verzamelt driehoeken voor één samengevoegde mesh met hoekpuntkleuren. */
export class TrimBuilder {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  get triangles() { return this.i.length / 3; }
  quad(a: V3, b: V3, c: V3, d: V3, col: THREE.Color) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((x) => x / l);
    const o = this.p.length / 3; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(n[0], n[1], n[2]); this.c.push(col.r, col.g, col.b); }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** Balk in een gevelstelsel: o = oorsprong, T = langs de gevel, N = naar buiten; x/y/z-bereik in meters. */
  box(f: Frame, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: THREE.Color, back = false) {
    const P = (x: number, y: number, z: number) => f.at(x, y, z);
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col); this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), col);
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col); this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), col);
    this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), col); if (back) this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), col);
  }
  /** Profiel [uitsteek, hoogte] van onder naar boven, langs de gevel getrokken, met dichte koppen. */
  sweep(f: Frame, x0: number, x1: number, y: number, prof: P2[], col: THREE.Color) {
    for (let k = 0; k < prof.length - 1; k++) { const [z0, h0] = prof[k], [z1, h1] = prof[k + 1]; this.quad(f.at(x0, y + h0, z0), f.at(x1, y + h0, z0), f.at(x1, y + h1, z1), f.at(x0, y + h1, z1), col);
      if (z0 > 0.001 || z1 > 0.001) { this.quad(f.at(x0, y + h0, 0), f.at(x0, y + h0, z0), f.at(x0, y + h1, z1), f.at(x0, y + h1, 0), col); this.quad(f.at(x1, y + h0, z0), f.at(x1, y + h0, 0), f.at(x1, y + h1, 0), f.at(x1, y + h1, z1), col); } }
  }
  /** Gevuld vlak (convex of niet) in het gevelstelsel, op diepte z; flip = achterkant. */
  shape(f: Frame, pts: P2[], z: number, col: THREE.Color, flip = false) {
    const v = pts.map(([x, y]) => new THREE.Vector2(x, y)), cw = THREE.ShapeUtils.isClockWise(v), o = this.p.length / 3, n = f.dir(0, 0, flip ? -1 : 1);
    for (const [x, y] of pts) { this.p.push(...f.at(x, y, z)); this.n.push(...n); this.c.push(col.r, col.g, col.b); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(cw ? v.slice().reverse() : v, [])) { const m = (q: number) => o + (cw ? pts.length - 1 - q : q); if (flip) this.i.push(m(a), m(c), m(b)); else this.i.push(m(a), m(b), m(c)); }
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}
/** Assenstelsel van een gevel: oorsprong linksonder (van buiten gezien), x langs de muur, z naar buiten. */
export class Frame {
  readonly len: number; private t: P2;
  constructor(readonly x0: number, readonly z0: number, x1: number, z1: number, readonly y: number) { this.len = Math.hypot(x1 - x0, z1 - z0) || 1e-6; this.t = [(x1 - x0) / this.len, (z1 - z0) / this.len]; }
  at(x: number, y: number, z: number): V3 { const [a, b] = this.t; return [this.x0 + a * x - b * z, this.y + y, this.z0 + b * x + a * z]; }
  dir(x: number, y: number, z: number): V3 { const [a, b] = this.t; return [a * x - b * z, y, b * x + a * z]; }
}

const col = (h: string) => new THREE.Color(h);
const CREAM = col('#d2c9b4'), STONE = col('#8d8a84'), ZINC = col('#565a5f'), SAND = col('#c9b68f'), IRON = col('#1c1d1f'), GLASS = col('#0d1118');

/** Hout, steen en zink van lijsten, dorpels en stoepen; vlakken die omhoog wijzen krijgen sneeuw. */
export function createTrimMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }); m.name = 'gevellijst';
  m.onBeforeCompile = (s) => {
    s.uniforms.uSnow = shared.uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vTP;')
      .replace('#include <project_vertex>', 'vUp=normalize(mat3(modelMatrix)*objectNormal).y; vTP=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vUp; varying vec3 vTP; uniform float uSnow;
      float th(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float tn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(th(i),th(i+vec3(1,0,0)),f.x),mix(th(i+vec3(0,1,0)),th(i+vec3(1,1,0)),f.x),f.y),mix(mix(th(i+vec3(0,0,1)),th(i+vec3(1,0,1)),f.x),mix(th(i+vec3(0,1,1)),th(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float n=tn(vTP*vec3(3.,1.2,3.)),k=tn(vTP*11.); diffuseColor.rgb*=.8+.2*n+.12*k; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.635,.70),smoothstep(.45,.75,vUp+.25*(n-.5))*uSnow); }`);
  };
  m.customProgramCacheKey = () => 'gevellijst'; return m;
}

/** Muren rond een plattegrond (ring in x,z; draairichting maakt niet uit). ground/top in wereldhoogte. */
export function createWallGeometry(footprint: P2[], opts: { ground: number; top: number; seed: number; color?: THREE.ColorRepresentation }): THREE.BufferGeometry {
  let a = 0; footprint.forEach(([x, z], i) => { const [x2, z2] = footprint[(i + 1) % footprint.length]; a += x * z2 - x2 * z; });
  const ring = a > 0 ? footprint.slice().reverse() : footprint, H = opts.top - opts.ground, w = new WallBuilder();
  ring.forEach(([x, z], i) => { const [x2, z2] = ring[(i + 1) % ring.length], L = Math.hypot(x2 - x, z2 - z); if (L > 0.01) w.face(new Frame(x, z, x2, z2, opts.ground), [[0, 0], [L, 0], [L, H], [0, H]], opts.seed, H, L, opts.color); });
  return w.build();
}

/** Bouwt muurvlakken met alle attributen die createWallMaterial nodig heeft. */
export class WallBuilder {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; s: number[] = []; t: number[] = []; l: number[] = []; i: number[] = [];
  /** pts in gevelmaten, tegen de klok in van buiten gezien; mag boven top uitsteken (topgevel). */
  face(f: Frame, pts: P2[], seed: number, top: number, len: number, color?: THREE.ColorRepresentation, z = 0) {
    const cl = color === undefined ? facadeColor(seed) : new THREE.Color(color), o = this.p.length / 3, n = f.dir(0, 0, 1);
    for (const [x, y] of pts) { this.p.push(...f.at(x, y, z)); this.n.push(...n); this.uv.push(x, y); this.c.push(cl.r, cl.g, cl.b); this.s.push(seed); this.t.push(top); this.l.push(len); }
    for (const t of THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), [])) this.i.push(o + t[0], o + t[1], o + t[2]);
  }
  build() {
    const g = new THREE.BufferGeometry(), F = (k: string, a: number[], s: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.uv, 2); F('color', this.c, 3); F('aSeed', this.s, 1); F('aTop', this.t, 1); F('aLen', this.l, 1); g.setIndex(this.i); return g;
  }
}

const CORNICE_HI: P2[] = [[0, 0], [0.05, 0], [0.07, 0.05], [0.07, 0.12], [0.1, 0.15], [0.1, 0.32], [0.17, 0.36], [0.3, 0.4], [0.34, 0.44], [0.36, 0.5], [0, 0.56]];
const CORNICE_LO: P2[] = [[0, 0], [0.08, 0], [0.1, 0.32], [0.34, 0.42], [0.36, 0.5], [0, 0.56]];
function addCornice(b: TrimBuilder, f: Frame, H: number, seed: number, rich: boolean) {
  const l = wallLayout(seed, H, f.len), ext = 0.04;
  if (l.kind === 'modern') { b.sweep(f, -0.02, f.len + 0.02, H - 0.24, [[0, 0], [0.06, 0], [0.06, 0.26], [0, 0.27]], ZINC); return; }
  if (!l.cornice) { b.sweep(f, 0, f.len, H - 0.1, rich ? [[0, 0], [0.12, 0.02], [0.17, 0.07], [0.17, 0.12], [0, 0.13]] : [[0, 0], [0.17, 0.05], [0.17, 0.12], [0, 0.13]], ZINC); return; }
  b.sweep(f, -ext, f.len + ext, H - 0.5, rich ? CORNICE_HI : CORNICE_LO, CREAM);
  if (rich) { const n = Math.max(2, Math.round(f.len / 0.85)); for (let k = 0; k <= n; k++) { const x = 0.12 + ((f.len - 0.24) * k) / n; b.box(f, x - 0.06, x + 0.06, H - 0.34, H - 0.13, 0.08, 0.24, CREAM); } }
}

export interface TrimWall { x0: number; z0: number; x1: number; z1: number; ground: number; top: number; seed: number }
/**
 * Echte lijsten en goten voor een reeks muren, één mesh. Van (x0,z0) naar (x1,z1) loopt van links naar rechts,
 * gezien van buiten; top = goothoogte in wereldmaat. Ongeveer 40 (high) of 14 (low) driehoeken per muur plus klossen.
 */
export function createTrim(walls: TrimWall[], quality: Quality, material: THREE.Material = createTrimMaterial()): THREE.Mesh {
  const b = new TrimBuilder(); for (const w of walls) { const f = new Frame(w.x0, w.z0, w.x1, w.z1, w.ground); if (f.len >= 1.5 && w.top - w.ground > 2.4) addCornice(b, f, w.top - w.ground, w.seed, quality.detail >= 0.9); }
  const m = new THREE.Mesh(b.build(), material); m.name = 'gevellijsten'; m.castShadow = quality.detail >= 0.5; m.receiveShadow = true; return m;
}

export type GableType = 'lijst' | 'hals' | 'trap' | 'tuit' | 'modern';
export interface HouseOptions {
  width: number; depth?: number;
  /** Goothoogte boven maaiveld. */
  top: number; seed: number; color?: THREE.ColorRepresentation; gable?: GableType;
  wallMaterial: THREE.Material; roofMaterial: THREE.Material; trimMaterial?: THREE.Material; quality: Quality;
  dormer?: boolean; chimney?: boolean;
}
/** Omtrek van de topgevel boven de goot, van rechts naar links. */
function gableOutline(type: GableType, w: number, H: number): { pts: P2[]; apex: number } {
  if (type === 'trap') { const n = w < 5.5 ? 4 : 5, sw = (w * 0.5 - 0.45) / n, sh = Math.min(0.78, (w * 0.62) / n), p: P2[] = [[w, H], [w, H + 0.35]]; for (let i = 1; i <= n; i++) { p.push([w - sw * i, H + 0.35 + sh * (i - 1)], [w - sw * i, H + 0.35 + sh * i]); } return { pts: [...p, ...p.slice().reverse().map(([x, y]): P2 => [w - x, y])], apex: H + 0.35 + sh * n }; }
  if (type === 'hals') { const nw = w * 0.23, h = Math.min(3.1, w * 0.55), c = w / 2; return { pts: [[w, H], [w, H + 0.3], [c + nw, H + 0.3], [c + nw, H + h], [c - nw, H + h], [c - nw, H + 0.3], [0, H + 0.3], [0, H]], apex: H + h }; }
  if (type === 'tuit') { const h = w * 0.56, c = w / 2; return { pts: [[w, H], [w, H + 0.35], [w - 0.35, H + 0.35], [c + 0.4, H + h], [c + 0.4, H + h + 0.55], [c - 0.4, H + h + 0.55], [c - 0.4, H + h], [0.35, H + 0.35], [0, H + 0.35], [0, H]], apex: H + h + 0.55 }; }
  return { pts: [[w, H], [0, H]], apex: H };
}

/**
 * Los huis met voorgevel op z=0 naar +z, x van 0 tot width, maaiveld y=0. Drie meshes: muur, dak, lijstwerk.
 * Ongeveer 400 tot 900 driehoeken. Zet meer huizen met dezelfde materialen gerust samen via mergeHouses.
 */
export function createHouse(o: HouseOptions): THREE.Group {
  const { width: w, top: H, seed } = o, D = o.depth ?? 9, rich = o.quality.detail >= 0.9, r = rng(Math.floor(seed * 1e6)), l = wallLayout(seed, H, w);
  const type: GableType = o.gable ?? (l.kind === 'modern' ? 'modern' : l.cornice ? 'lijst' : (['hals', 'trap', 'tuit'] as const)[Math.floor(trait(seed, 5) * 3)]);
  const W = new WallBuilder(), b = new TrimBuilder(), R = new RoofBuilder();
  const front = new Frame(0, 0, w, 0, 0), right = new Frame(w, 0, w, -D, 0), back = new Frame(w, -D, 0, -D, 0), left = new Frame(0, -D, 0, 0, 0);
  const color = o.color ?? facadeColor(seed), sandy = l.plaster ? CREAM : SAND;
  const { pts, apex } = gableOutline(type, w, H); W.face(front, [[0, 0], [w, 0], ...pts], seed, H, w, color);
  const pitch = 0.95; // ongeveer 44 graden
  if (type === 'lijst' || type === 'modern') {
    const rise = type === 'modern' ? 0 : (D / 2) * pitch, side = (f: Frame) => W.face(f, rise ? [[0, 0], [D, 0], [D, H], [D / 2, H + rise], [0, H]] : [[0, 0], [D, 0], [D, H], [0, H]], seed, H, 1.4, color);
    side(right); side(left); W.face(back, [[0, 0], [w, 0], [w, H], [0, H]], seed, H, w, color); addCornice(b, front, H, seed, rich); addCornice(b, back, H, seed, false);
    if (rise) { R.plane([-0.02, H + 0.02, 0.3], [w + 0.02, H + 0.02, 0.3], [w + 0.02, H + rise + 0.05, -D / 2], [-0.02, H + rise + 0.05, -D / 2]); R.plane([w + 0.02, H + 0.02, -D - 0.2], [-0.02, H + 0.02, -D - 0.2], [-0.02, H + rise + 0.05, -D / 2], [w + 0.02, H + rise + 0.05, -D / 2]);
      if (o.dormer ?? r() < 0.75) { // dakkapel: houten front met raam, plat zinken dakje
        const c = w * (w > 6.5 ? 0.3 + 0.4 * r() : 0.5), dw = 0.8, y0 = H + 0.72, y1 = y0 + 1.45, z = -0.55, f = new Frame(0, 0, w, 0, 0);
        b.box(f, c - dw, c + dw, y0, y1, z - 1.6, z, CREAM); b.sweep(new Frame(0, z, w, z, 0), c - dw - 0.12, c + dw + 0.12, y1, [[0, 0], [0.1, 0], [0.16, 0.1], [0.16, 0.16], [0, 0.18]], CREAM); b.box(f, c - dw - 0.12, c + dw + 0.12, y1 + 0.02, y1 + 0.17, z - 1.75, z, ZINC);
        for (const s of [-1, 1]) { const x = c + s * 0.36; b.box(f, x - 0.29, x + 0.29, y0 + 0.2, y1 - 0.13, z, z + 0.012, GLASS); b.box(f, x - 0.012, x + 0.012, y0 + 0.2, y1 - 0.13, z, z + 0.035, CREAM); b.box(f, x - 0.29, x + 0.29, y0 + 0.78, y0 + 0.81, z, z + 0.035, CREAM); }
        b.box(f, c - dw + 0.04, c + dw - 0.04, y0 + 0.1, y0 + 0.17, z, z + 0.09, STONE);
      } } else { R.plane([0, H - 0.12, 0], [w, H - 0.12, 0], [w, H - 0.12, -D], [0, H - 0.12, -D]); if (r() < 0.7) b.box(front, w * 0.55, w * 0.55 + 2.2, H - 0.1, H + 1.1, -D * 0.6, -D * 0.6 + 1.6, ZINC, true); }
  } else {
    const rise = (w / 2) * pitch; W.face(right, [[0, 0], [D, 0], [D, H], [0, H]], seed, H, 1.4, color); W.face(left, [[0, 0], [D, 0], [D, H], [0, H]], seed, H, 1.4, color); W.face(back, [[0, 0], [w, 0], [w, H], [w / 2, H + rise], [0, H]], seed, H, w, color);
    R.plane([w + 0.12, H - 0.08, -0.3], [w + 0.12, H - 0.08, -D - 0.1], [w / 2, H + rise + 0.03, -D - 0.1], [w / 2, H + rise + 0.03, -0.3]); R.plane([-0.12, H - 0.08, -D - 0.1], [-0.12, H - 0.08, -0.3], [w / 2, H + rise + 0.03, -0.3], [w / 2, H + rise + 0.03, -D - 0.1]);
    // Topgevel krijgt dikte: rug, dagkanten en een deksteen langs de omtrek.
    const th = 0.32, bc = new THREE.Color(color).multiplyScalar(0.8); b.shape(front, pts, -th, bc, true);
    for (let k = 0; k < pts.length - 1; k++) { const [xa, ya] = pts[k], [xb, yb] = pts[k + 1], L = Math.hypot(xb - xa, yb - ya); if (L < 0.01) continue; b.quad(front.at(xa, ya, 0), front.at(xa, ya, -th), front.at(xb, yb, -th), front.at(xb, yb, 0), bc);
      if (Math.abs(xb - xa) > 0.05) { // dekstenen op alles wat niet loodrecht staat
        const ux = (xb - xa) / L, uy = (yb - ya) / L, nx = uy, ny = -ux, q = 0.09, e = 0.05, P = (s: number, h: number, z: number) => front.at(xa + ux * s + nx * h, ya + uy * s + ny * h, z);
        const s0 = -e, s1 = L + e; b.quad(P(s1, 0, e), P(s0, 0, e), P(s0, q, e), P(s1, q, e), sandy); b.quad(P(s1, q, e), P(s0, q, e), P(s0, q, -th - e), P(s1, q, -th - e), sandy); b.quad(P(s0, 0, -th - e), P(s1, 0, -th - e), P(s1, q, -th - e), P(s0, q, -th - e), sandy);
        b.quad(P(s0, 0, e), P(s0, 0, -th - e), P(s0, q, -th - e), P(s0, q, e), sandy); b.quad(P(s1, 0, -th - e), P(s1, 0, e), P(s1, q, e), P(s1, q, -th - e), sandy); b.quad(P(s0, 0, e), P(s1, 0, e), P(s1, 0, -th - e), P(s0, 0, -th - e), sandy);
      } }
    if (type === 'hals') { // zandstenen klauwstukken met krul en een gebogen fronton
      const c = w / 2, nw = w * 0.23, y0 = H + 0.39, hh = apex - y0 - 0.25, bw = w / 2 - nw - 0.12, seg = rich ? 14 : 7;
      for (const s of [-1, 1]) { const curve: P2[] = []; for (let k = 0; k <= seg; k++) { const t = k / seg, x = bw * (1 - t) + 0.05 * t, y = hh * Math.pow(t, 1.9) + 0.16 * Math.sin(t * Math.PI * 2.1) * (1 - t) + 0.1; curve.push([c + s * (nw + x), y0 + y]); }
        const poly: P2[] = [[c + s * nw, y0], [c + s * (nw + bw), y0], ...curve, [c + s * nw, y0 + hh]]; b.shape(front, poly, 0.05, sandy); b.shape(front, poly, -0.2, sandy, true);
        for (let k = 0; k < curve.length - 1; k++) { const [xa, ya] = curve[k], [xb, yb] = curve[k + 1]; if (s > 0) b.quad(front.at(xa, ya, 0.05), front.at(xa, ya, -0.2), front.at(xb, yb, -0.2), front.at(xb, yb, 0.05), sandy); else b.quad(front.at(xb, yb, 0.05), front.at(xb, yb, -0.2), front.at(xa, ya, -0.2), front.at(xa, ya, 0.05), sandy); }
        const v: P2[] = []; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; v.push([c + s * (nw + bw - 0.16) + Math.cos(a) * 0.17, y0 + 0.2 + Math.sin(a) * 0.17]); } b.shape(front, v, 0.1, sandy); }
      const ped: P2[] = [[c + nw + 0.14, apex + 0.09]]; for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI; ped.push([c + Math.cos(a) * (nw + 0.08), apex + 0.09 + Math.sin(a) * nw * 0.62]); } ped.push([c - nw - 0.14, apex + 0.09]);
      b.shape(front, ped, 0.07, sandy); b.shape(front, ped, -0.3, sandy, true); for (let k = 1; k < ped.length - 2; k++) b.quad(front.at(...ped[k], 0.07), front.at(...ped[k], -0.3), front.at(...ped[k + 1], -0.3), front.at(...ped[k + 1], 0.07), sandy);
    }
    if (l.cornice) addCornice(b, front, H, seed, rich);
    if (rich) for (const x of [w * 0.28, w * 0.72]) b.box(front, x - 0.03, x + 0.03, H - 0.32, H + 0.22, 0, 0.05, IRON); // muurankers
  }
  // Tastbaar reliëf op ooghoogte: dorpels, stoep, regenpijp.
  for (const q of l.windows) if (rich || q.storey === 0) { const e = l.kind === 'modern' ? 0.04 : 0.09, x0 = q.x - q.w / 2 - e, x1 = q.x + q.w / 2 + e; b.sweep(front, x0, x1, q.y - 0.071, [[0, 0], [0.075, 0], [0.085, 0.055], [0, 0.075]], STONE); }
  for (const d of l.doors) { b.box(front, d.x - 0.72, d.x + 0.72, 0, 0.24, 0, 0.42, STONE); b.box(front, d.x - 0.72, d.x + 0.72, 0, 0.12, 0.42, 0.74, STONE); }
  if (l.kind !== 'modern' && w > 3) { const x = w - 0.09, s = 0.045; b.box(front, x - s, x + s, 0.02, H - 0.5, 0.03, 0.12, ZINC); for (let y = 1.4; y < H - 1; y += 2.4) b.box(front, x - s - 0.02, x + s + 0.02, y, y + 0.05, 0, 0.135, IRON); }
  if (o.chimney ?? (type !== 'modern' && r() < 0.8)) { const cx = type === 'lijst' ? (r() < 0.5 ? 0.4 : w - 0.4) : w * 0.5 + 0.7, cz = type === 'lijst' ? -D / 2 - 0.4 : -D * 0.65, y1 = H + (type === 'lijst' ? (D / 2) * pitch : (w / 2) * pitch) + 0.95, f = new Frame(cx - 0.36, cz, cx + 0.36, cz, 0), bc = new THREE.Color(l.plaster ? BRICKS[1] : color).multiplyScalar(0.9);
    b.box(f, 0, 0.72, H, y1, -0.55, 0, bc, true); b.box(f, -0.06, 0.78, y1, y1 + 0.1, -0.61, 0.06, STONE, true); b.box(f, 0.12, 0.3, y1 + 0.1, y1 + 0.42, -0.37, -0.19, col('#7a4a36'), true); b.box(f, 0.42, 0.6, y1 + 0.1, y1 + 0.36, -0.37, -0.19, col('#7a4a36'), true); }
  const g = new THREE.Group(); g.name = `huis-${type}`; g.userData = { gable: type, layout: l, apex };
  for (const [geo, mat, n] of [[W.build(), o.wallMaterial, 'gevel'], [R.build(), o.roofMaterial, 'dak'], [b.build(), o.trimMaterial ?? createTrimMaterial(), 'lijst']] as const) { const m = new THREE.Mesh(geo, mat); m.name = n; m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
export { PLASTERS as PLASTER_COLORS };

/** Dakvlakken met uv in meters (u langs de goot, v langs de helling). */
class RoofBuilder {
  p: number[] = []; n: number[] = []; uv: number[] = []; i: number[] = [];
  plane(a: V3, b: V3, c: V3, d: V3) {
    const A = new THREE.Vector3(...a), u = new THREE.Vector3(...b).sub(A), w = new THREE.Vector3(...d).sub(A), n = u.clone().cross(w).normalize(), o = this.p.length / 3; u.normalize(); const v = n.clone().cross(u);
    for (const q of [a, b, c, d]) { const P = new THREE.Vector3(...q).sub(A); this.p.push(...q); this.n.push(n.x, n.y, n.z); this.uv.push(P.dot(u), P.dot(v)); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(this.p.length).fill(1), 3)); g.setIndex(this.i); return g; }
}

/** Voegt huizen met dezelfde materialen samen tot drie meshes (muur, dak, lijstwerk). */
export function mergeHouses(houses: THREE.Group[]): THREE.Group {
  const out = new THREE.Group(); out.name = 'huizenrij';
  for (const name of ['gevel', 'dak', 'lijst']) {
    const parts: THREE.Mesh[] = []; for (const h of houses) { h.updateMatrixWorld(true); h.traverse((m) => { if (m.name === name && (m as THREE.Mesh).isMesh) parts.push(m as THREE.Mesh); }); } if (!parts.length) continue;
    const g = new THREE.BufferGeometry(), idx: number[] = []; let off = 0; const geos = parts.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld));
    for (const q of geos) { for (const i of q.index!.array) idx.push(i + off); off += q.attributes.position.count; }
    for (const k of Object.keys(geos[0].attributes)) { const s = geos[0].attributes[k].itemSize, a = new Float32Array(off * s); let o = 0; for (const q of geos) { a.set(q.attributes[k].array as Float32Array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, s)); }
    g.setIndex(idx); const m = new THREE.Mesh(g, parts[0].material); m.name = name; m.castShadow = m.receiveShadow = true; out.add(m); geos.forEach((q) => q.dispose());
  }
  return out;
}
