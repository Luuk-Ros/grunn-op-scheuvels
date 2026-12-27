import * as THREE from 'three';

/** Gereedschap om organische vormen te bouwen: doorsneden langs een as, zacht versmolten tot één huid. */
export type Sdf = (x: number, y: number, z: number) => number;
export type V3 = [number, number, number];

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Zachte vereniging en zacht verschil. */
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

function h3(x: number, y: number, z: number) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Waarderuis -1..1. */
export function noise3(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a: number, b: number) => lerp(h3(i, j + a, k + b), h3(i + 1, j + a, k + b), u);
  return lerp(lerp(l(0, 0), l(1, 0), v), lerp(l(0, 1), l(1, 1), v), w) * 2 - 1;
}
/** Stofplooi: brede bolle rug, smal dal. 0..1 */
export const ridge = (x: number) => Math.sqrt(Math.abs(Math.sin(x)) + 0.02);

/** Vloeiende tabel door sleutels [t, a, b, ...] (monotone kubisch, vooraf bemonsterd). */
export function table(keys: number[][], n = 96) {
  const m = keys[0].length - 1, t0 = keys[0][0], t1 = keys[keys.length - 1][0], out = new Float32Array((n + 1) * m), K = keys.length;
  const slope: number[][] = keys.map((_, i) => Array.from({ length: m }, (_, c) => {
    if (i === 0 || i === K - 1) return 0;
    const d0 = (keys[i][c + 1] - keys[i - 1][c + 1]) / (keys[i][0] - keys[i - 1][0]), d1 = (keys[i + 1][c + 1] - keys[i][c + 1]) / (keys[i + 1][0] - keys[i][0]);
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
  }));
  for (let j = 0, i = 0; j <= n; j++) {
    const t = lerp(t0, t1, j / n); while (i < K - 2 && t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    for (let c = 0; c < m; c++) out[j * m + c] = (2 * s3 - 3 * s2 + 1) * keys[i][c + 1] + (s3 - 2 * s2 + s) * h * slope[i][c] + (-2 * s3 + 3 * s2) * keys[i + 1][c + 1] + (s3 - s2) * h * slope[i + 1][c];
  }
  return { t0, t1, get(t: number, c = 0) { const f = clamp((t - t0) / (t1 - t0)) * n, i = Math.min(n - 1, f | 0), u = f - i; return out[i * m + c] * (1 - u) + out[i * m + m + c] * u; } };
}

const nrm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Ledemaat: ellipsvormige doorsneden langs een rechte as. rows = [s 0..1, straal voor/achter, straal opzij, verschuiving langs `front`]. */
export function limb(a: V3, b: V3, front: V3, rows: number[][]) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d: V3 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
  const dt = front[0] * d[0] + front[1] * d[1] + front[2] * d[2], f = nrm([front[0] - d[0] * dt, front[1] - d[1] * dt, front[2] - d[2] * dt]), r = cross(d, f), t = table(rows, 64);
  const o = { L, d, f, r, s: 0, u: 0, v: 0, sdf: ((x, y, z) => {
    x -= a[0]; y -= a[1]; z -= a[2]; const s = x * d[0] + y * d[1] + z * d[2], k = s / L;
    const rf = t.get(k, 0), rr = t.get(k, 1), u = x * f[0] + y * f[1] + z * f[2] - t.get(k, 2), v = x * r[0] + y * r[1] + z * r[2];
    o.s = s; o.u = u; o.v = v; // laatst berekende as-coordinaten
    const ov = s < 0 ? s : s > L ? s - L : 0, q = Math.sqrt((u * u) / (rf * rf) + (v * v) / (rr * rr) + (ov * ov) / (rf * rr)), len = Math.sqrt(u * u + v * v + ov * ov);
    return q < 1e-4 ? -Math.min(rf, rr) : (len * (q - 1)) / q;
  }) as Sdf };
  return o;
}
/** Romp: superellipsen gestapeld langs y. rows = [y, rx, rzVoor, rzAchter, middenZ, macht]. */
export function stack(rows: number[][]): Sdf {
  const t = table(rows, 128), e = 0.012;
  return (x, y, z) => {
    const rx = t.get(y, 0), dz = z - t.get(y, 3), rz = t.get(y, dz < 0 ? 1 : 2), n = t.get(y, 4), ax = Math.abs(x);
    const k = Math.pow(Math.pow(ax / rx, n) + Math.pow(Math.abs(dz) / rz, n), 1 / n), len = Math.hypot(ax, dz);
    let d = k < 1e-3 ? -Math.min(rx, rz) : (len * (k - 1)) / k;
    const g = (t.get(y + e, 0) - t.get(y - e, 0)) / (2 * e); d /= Math.sqrt(1 + g * g * 0.8);
    const c = Math.max(t.t0 - y, y - t.t1); return c <= 0 ? Math.max(d, c) : d <= 0 ? c : Math.hypot(d, c);
  };
}
export const ellipsoid = (c: V3, r: V3): Sdf => (x, y, z) => {
  x -= c[0]; y -= c[1]; z -= c[2]; const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
export const roundBox = (c: V3, h: V3, r: number): Sdf => (x, y, z) => {
  x = Math.abs(x - c[0]) - h[0] + r; y = Math.abs(y - c[1]) - h[1] + r; z = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r;
};

/** Eigenschappen van één hoekpunt; `w` = afwisselend bot en gewicht. */
export interface Info { slot: number; shade: number; kind: number; u: number; v: number; w: number[] }
export const info = (): Info => ({ slot: 0, shade: 1, kind: 0, u: 0, v: 0, w: [] });
export type Paint = (x: number, y: number, z: number, nx: number, ny: number, nz: number, o: Info) => void;

/** Verzamelt alle onderdelen in één geometrie. */
export class Builder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; slot: number[] = []; shade: number[] = []; kind: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  get count() { return this.slot.length; }
  constructor(private mirrorBone: (b: number) => number) {}

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, o: Info) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(o.u, o.v); this.slot.push(o.slot); this.shade.push(o.shade); this.kind.push(o.kind);
    const m = new Map<number, number>(); for (let i = 0; i < o.w.length; i += 2) if (o.w[i + 1] > 0.004) m.set(o.w[i], (m.get(o.w[i]) ?? 0) + o.w[i + 1]);
    const e = [...m].sort((p, q) => q[1] - p[1]).slice(0, 4), s = e.reduce((p, q) => p + q[1], 0) || 1;
    for (let i = 0; i < 4; i++) { this.si.push(e[i]?.[0] ?? 0); this.sw.push(e[i] ? e[i][1] / s : 0); }
    return this.slot.length - 1;
  }

  /** Vernet een SDF ("surface nets"), schuift de punten precies op het oppervlak en neemt de normaal uit het veld. */
  sdf(f: Sdf, box: [V3, V3], cell: number, paint: Paint, eps = Math.min(0.005, cell * 0.45)) {
    const B = 4, nb = [0, 1, 2].map((i) => Math.ceil((box[1][i] - box[0][i]) / (cell * B)) + 1), n = nb.map((q) => q * B + 1), [ox, oy, oz] = box[0];
    const val = new Float32Array(n[0] * n[1] * n[2]).fill(1e3), done = new Uint8Array(val.length), id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
    const blocks: number[] = [], lim = cell * B * 0.87 * 1.9;
    for (let k = 0; k < nb[2]; k++) for (let j = 0; j < nb[1]; j++) for (let i = 0; i < nb[0]; i++) {
      if (Math.abs(f(ox + (i + 0.5) * B * cell, oy + (j + 0.5) * B * cell, oz + (k + 0.5) * B * cell)) > lim) continue;
      blocks.push(i, j, k);
      for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
        const q = id(i * B + a, j * B + b, k * B + c); if (!done[q]) { done[q] = 1; val[q] = f(ox + (i * B + a) * cell, oy + (j * B + b) * cell, oz + (k * B + c) * cell); }
      }
    }
    const vid = new Int32Array(val.length).fill(-1), o = info(), c8 = new Float32Array(8);
    const grad = (x: number, y: number, z: number, e: number) => [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    const each = (fn: (i: number, j: number, k: number) => void) => { for (let q = 0; q < blocks.length; q += 3) for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) fn(blocks[q] * B + a, blocks[q + 1] * B + b, blocks[q + 2] * B + c); };
    each((i, j, k) => {
      let mask = 0; for (let c = 0; c < 8; c++) { c8[c] = val[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (c8[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) return;
      let sx = 0, sy = 0, sz = 0, m = 0;
      for (let a = 0; a < 8; a++) for (let ax = 1; ax < 8; ax <<= 1) { const b = a | ax; if (b === a || (c8[a] < 0) === (c8[b] < 0)) continue; const t = c8[a] / (c8[a] - c8[b]);
        sx += (a & 1) + (ax === 1 ? t : 0); sy += ((a >> 1) & 1) + (ax === 2 ? t : 0); sz += (a >> 2) + (ax === 4 ? t : 0); m++; }
      let x = ox + (i + sx / m) * cell, y = oy + (j + sy / m) * cell, z = oz + (k + sz / m) * cell;
      for (let it = 0; it < 2; it++) { const g = grad(x, y, z, 0.002), l2 = (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) / 1.6e-5; if (l2 < 0.05) break; const s = clamp(f(x, y, z) / l2, -cell * 0.5, cell * 0.5) / 0.004; x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; }
      const g = grad(x, y, z, eps), l = Math.hypot(g[0], g[1], g[2]) || 1; o.w.length = 0; o.shade = 1; o.u = o.v = 0; paint(x, y, z, g[0] / l, g[1] / l, g[2] / l, o);
      vid[id(i, j, k)] = this.vert(x, y, z, g[0] / l, g[1] / l, g[2] / l, o);
    });
    const P = this.pos, dist = (a: number, b: number) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) [b, d] = [d, b]; if (dist(a, c) < dist(b, d)) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, b, d, b, c, d); };
    each((i, j, k) => {
      const s = val[id(i, j, k)] < 0;
      if (j && k && s !== val[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
      if (i && k && s !== val[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
      if (i && j && s !== val[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
    });
  }

  /** Raster van doorsneden: f(u,v) geeft de plek, paint de rest. `vs` mag ongelijk verdeeld zijn (harde kleurgrens = twee bijna gelijke waarden). */
  grid(nu: number, vs: number[], f: (u: number, v: number, p: V3) => void, paint: (u: number, v: number, o: Info, p: V3) => void) {
    const p: V3 = [0, 0, 0], a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], o = info(), base = this.count, e = 2e-3, W = nu + 1;
    for (const v of vs) for (let i = 0; i <= nu; i++) {
      const u = i / nu; f(u, v, p); f(u + e, v, a); f(u - e, v, b); const du: V3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; f(u, Math.min(1, v + e), a); f(u, Math.max(0, v - e), b);
      let c = cross(du, [a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
      if (Math.hypot(...c) < 1e-11) { // Pool of dichtgeknepen ring: neem de normaal net ernaast, een nulnormaal geeft NaN in beeld
        const w = v < 0.5 ? v + 0.03 : v - 0.03; f(u + 0.02, w, a); f(u - 0.02, w, b); const d2: V3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; f(u, w + 0.01, a); f(u, w - 0.01, b); c = cross(d2, [a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
      }
      const n = nrm(c); o.w.length = 0; o.shade = 1; paint(u, v, o, p); this.vert(p[0], p[1], p[2], n[0], n[1], n[2], o);
    }
    // Bepaal zelf welke kant buiten is: de normalen horen van het midden van elke ring af te wijzen.
    let out = 0; const P = this.pos, N = this.nor;
    for (let j = 0; j < vs.length; j++) { const c = [0, 0, 0]; for (let i = 0; i < nu; i++) for (let k = 0; k < 3; k++) c[k] += P[(base + j * W + i) * 3 + k] / nu; for (let i = 0; i < nu; i++) for (let k = 0; k < 3; k++) { const q = (base + j * W + i) * 3 + k; out += N[q] * (P[q] - c[k]); } }
    const flip = out < 0; if (flip) for (let q = base * 3; q < N.length; q++) N[q] = -N[q];
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < nu; i++) { const q = base + j * W + i; if (flip) this.idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); else this.idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); }
  }
  /** Buis langs een pad; r(v, u) = straal, plat = verhouding dikte. */
  tube(nu: number, nv: number, c: (v: number, p: V3) => void, side: (v: number) => V3, w: (v: number) => number, h: (v: number) => number, paint: (u: number, v: number, o: Info, p: V3) => void, vs = Array.from({ length: nv + 1 }, (_, i) => i / nv)) {
    const p: V3 = [0, 0, 0], q: V3 = [0, 0, 0], g: V3 = [0, 0, 0];
    this.grid(nu, vs, (u, v, out) => {
      c(v, p); c(Math.min(1, v + 0.01), q); c(Math.max(0, v - 0.01), g); const d = nrm([q[0] - g[0], q[1] - g[1], q[2] - g[2]]), s0 = side(v), k = s0[0] * d[0] + s0[1] * d[1] + s0[2] * d[2], s = nrm([s0[0] - d[0] * k, s0[1] - d[1] * k, s0[2] - d[2] * k]), n = cross(s, d);
      const an = u * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), end = Math.sqrt(clamp(Math.min(v, 1 - v) * nv + 0.001)), W = w(v) * Math.sign(cs) * Math.sqrt(Math.abs(cs)) * end, H = h(v) * Math.sign(sn) * Math.sqrt(Math.abs(sn)) * end;
      for (let i = 0; i < 3; i++) out[i] = p[i] + s[i] * W + n[i] * H;
    }, paint);
  }

  /** Voer `fn` uit en voeg het gespiegelde resultaat (x -> -x) toe. */
  both(fn: () => void) {
    const v0 = this.count, i0 = this.idx.length; fn(); const v1 = this.count, i1 = this.idx.length, d = v1 - v0;
    for (let v = v0; v < v1; v++) {
      this.pos.push(-this.pos[v * 3], this.pos[v * 3 + 1], this.pos[v * 3 + 2]); this.nor.push(-this.nor[v * 3], this.nor[v * 3 + 1], this.nor[v * 3 + 2]); this.uv.push(this.uv[v * 2], this.uv[v * 2 + 1]);
      this.slot.push(this.slot[v]); this.shade.push(this.shade[v]); this.kind.push(this.kind[v]); for (let k = 0; k < 4; k++) { this.si.push(this.mirrorBone(this.si[v * 4 + k])); this.sw.push(this.sw[v * 4 + k]); }
    }
    for (let i = i0; i < i1; i += 3) this.idx.push(this.idx[i] + d, this.idx[i + 2] + d, this.idx[i + 1] + d);
  }

  /** Omgevingsschaduw per punt uit een gezamenlijke vorm. */
  occlude(f: Sdf, from = 0, to = this.count, strength = 1, soft: (i: number) => number = () => 1) {
    const { pos: p, nor: n } = this;
    for (let i = from; i < to; i++) { let a = 0; for (const h of [0.018, 0.045, 0.09]) { const d = f(p[i * 3] + n[i * 3] * h, p[i * 3 + 1] + n[i * 3 + 1] * h, p[i * 3 + 2] + n[i * 3 + 2] * h); a += clamp(1 - d / h) / 3; } this.shade[i] *= 1 - 0.75 * strength * soft(i) * a; }
  }

  build(): { geometry: THREE.BufferGeometry; slots: Uint8Array; shades: Float32Array } {
    const g = new THREE.BufferGeometry(), n = this.count, weights = Uint8Array.from(this.sw, (v) => Math.round(v * 255));
    // Som moet precies 255 zijn, anders schuift het punt millimeters.
    for (let i = 0; i < n; i++) weights[i * 4] += 255 - (weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int16Array.from(this.nor, (v) => Math.round(clamp(v, -1, 1) * 32767)), 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aKind', new THREE.BufferAttribute(Float32Array.from(this.kind), 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(this.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return { geometry: g, slots: Uint8Array.from(this.slot), shades: Float32Array.from(this.shade) };
  }
}

/** Zelfde vorm (gedeelde buffers), eigen kleuren. Kleur wordt als wortel opgeslagen: genoeg stappen in donker. */
export function tint(base: { geometry: THREE.BufferGeometry; slots: Uint8Array; shades: Float32Array }, palette: THREE.Color[]) {
  const g = new THREE.BufferGeometry(); for (const k in base.geometry.attributes) g.setAttribute(k, base.geometry.attributes[k]); g.setIndex(base.geometry.index);
  const c = new Uint8Array(base.slots.length * 4), q = (v: number) => Math.round(255 * Math.sqrt(clamp(v)));
  for (let i = 0; i < base.slots.length; i++) { const p = palette[base.slots[i]]; c[i * 4] = q(p.r); c[i * 4 + 1] = q(p.g); c[i * 4 + 2] = q(p.b); c[i * 4 + 3] = Math.round(255 * clamp(base.shades[i])); }
  g.setAttribute('aTint', new THREE.BufferAttribute(c, 4, true)); return g;
}
