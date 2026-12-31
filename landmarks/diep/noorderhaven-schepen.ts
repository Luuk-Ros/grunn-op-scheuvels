// Ships of the Noorderhaven. Ship frame: +x is the bow, y = 0 is the ice, z = 0 the centre line.
import * as THREE from 'three';
import { Kit, rng, type Opening, type P2, type P3 } from './kit';

export interface Ship {
  bow: P2; stern: P2; beam: number;
  kind: 'barge' | 'luxe' | 'tjalk' | 'tug' | 'cutter' | 'yacht' | 'sloep';
  hull: number; trim: number; house: number; deck: number;
  name?: string;
  mast?: number;            // mast height above the deck
  nomast?: 1; sail?: number; sprit?: 1;
  wh?: 1;                   // houseboat with a wheelhouse
  port?: 1;                 // portholes instead of square windows
  lights?: 1; solar?: 1; plants?: 1;
  white?: 1; red?: 1;       // colour of the window frames
}

const SNOW = 0xf4f8ff, ICE_SNOW = 0xe6eef8, STEEL = 0x2a2d30, WOOD = 0x7a4a28;
const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

let hullMat: THREE.MeshStandardMaterial | undefined;
const hullMaterial = () => (hullMat ??= new THREE.MeshStandardMaterial({ name: 'hull', vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }));

/** Smoothly shaded hulls plus the painted names; the kit itself only makes flat faces. */
export class Yard {
  private p: number[] = []; private n: number[] = []; private c: number[] = [];
  private tp: number[] = []; private tn: number[] = []; private tu: number[] = [];
  private names: { text: string; ink: string; back: string; edge: boolean }[] = [];
  constructor(readonly k: Kit) {}

  /** Grid of points, wound so that (j+1) x (i+1) faces outward; each strip j has its own colour. */
  grid(g: THREE.Vector3[][], colours: number[], flip: boolean): void {
    const normal = (i: number, j: number) => {
      const a = g[Math.max(0, i - 1)][j], b = g[Math.min(g.length - 1, i + 1)][j];
      const q = g[i][Math.max(0, j - 1)], r = g[i][Math.min(g[i].length - 1, j + 1)];
      const v = b.clone().sub(a).cross(r.clone().sub(q)).normalize();
      return flip ? v.negate() : v;
    };
    const N = g.map((s, i) => s.map((_, j) => normal(i, j)));
    for (let j = 0; j < colours.length; j++) {
      const col = new THREE.Color(colours[j]);
      for (let i = 0; i + 1 < g.length; i++) {
        const q: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        for (const t of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
          const [a, b] = q[t], v = g[a][b].clone().applyMatrix4(this.k.m), m = N[a][b].clone().transformDirection(this.k.m);
          this.p.push(v.x, v.y, v.z); this.n.push(m.x, m.y, m.z); this.c.push(col.r, col.g, col.b);
        }
      }
    }
  }

  /** Painted name; `line` runs along the hull from left to right, lower and upper edge. `edge` draws a line around it. */
  name(text: string, ink: string, back: string, line: { lo: THREE.Vector3; hi: THREE.Vector3 }[], edge = text.length > 6): void {
    let row = this.names.findIndex((n) => n.text === text && n.back === back);
    if (row < 0) row = this.names.push({ text, ink, back, edge }) - 1;
    const m = this.k.m;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], u0 = i / (line.length - 1), u1 = (i + 1) / (line.length - 1);
      const nn = b.lo.clone().sub(a.lo).cross(a.hi.clone().sub(a.lo)).normalize().transformDirection(m);
      const v = [a.lo, b.lo, b.hi, a.hi], uv = [[u0, 0], [u1, 0], [u1, 1], [u0, 1]];
      for (const t of [0, 1, 2, 0, 2, 3]) {
        const w = v[t].clone().applyMatrix4(m);
        this.tp.push(w.x, w.y, w.z); this.tn.push(nn.x, nn.y, nn.z); this.tu.push(uv[t][0], row + uv[t][1]);
      }
    }
  }

  finish(id: string): THREE.Group {
    const g = this.k.build(id);
    const add = (p: number[], n: number[], extra: [string, number[], number], mat: THREE.Material, tag: string) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      geo.setAttribute(extra[0], new THREE.Float32BufferAttribute(extra[1], extra[2]));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `${id}-${tag}`; mesh.receiveShadow = true; mesh.castShadow = tag === 'hull';
      g.add(mesh);
    };
    if (this.p.length) add(this.p, this.n, ['color', this.c, 3], hullMaterial(), 'hull');
    if (this.names.length) {
      const c = document.createElement('canvas'), rows = this.names.length;
      c.width = 1024; c.height = 128 * rows;
      const x = c.getContext('2d')!;
      this.names.forEach((n, i) => {
        const y = 128 * (rows - 1 - i);
        x.fillStyle = n.back; x.fillRect(0, y, 1024, 128);
        if (n.edge) { x.strokeStyle = n.ink; x.lineWidth = 5; x.strokeRect(10, y + 10, 1004, 108); }
        x.fillStyle = n.ink; x.font = n.text.length > 6 ? 'bold 84px Georgia, serif' : 'bold 118px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        // The row is stretched over a board of about 11 : 1 or, for the registration number, 4 : 1.
        x.save(); x.translate(512, y + 68); x.scale(n.text.length > 6 ? Math.min(1, 960 / x.measureText(n.text).width) : 2, 1); x.fillText(n.text, 0, 0); x.restore();
      });
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      const uv = this.tu.map((v, i) => (i % 2 ? v / rows : v));
      add(this.tp, this.tn, ['uv', uv, 2], new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), 'names');
    }
    return g;
  }
}

export interface Form {
  L: number; B: number; H: number;   // length, beam, freeboard amidships
  bowL: number; sternL: number;      // length of the curved ends
  bowP: number; sternP: number;      // 0.5 = round, 1 = sharp
  bowRise: number; sternRise: number;
  rakeB: number; rakeS: number;      // how far the ends fall in towards the ice
  flare: number; bulwark: number;
}

export interface Hull {
  f: Form;
  half(x: number): number;           // half breadth of the deck, inside the bulwark
  top(x: number): number;            // height of the gunwale
  deck(x: number): number;
  at(x: number, fy: number, side: number, out?: number): THREE.Vector3; // point on the plating
}

export function makeHull(y: Yard, f: Form, s: Ship, deckSnow = true): Hull {
  const { k } = y, h = f.L / 2;
  const end = (x: number): [number, number] => // [position in the curved end 0..1, +1 bow / -1 stern]
    x > h - f.bowL ? [Math.min(1, (x - h + f.bowL) / f.bowL), 1] : x < -h + f.sternL ? [Math.min(1, (-h + f.sternL - x) / f.sternL), -1] : [0, 0];
  const full = (x: number) => {
    const [d, e] = end(x);
    return (f.B / 2) * Math.pow(Math.max(0, 1 - Math.pow(d, 2.2)), e > 0 ? f.bowP : f.sternP);
  };
  const top = (x: number) => {
    // The sheer line starts rising well before the curved end begins.
    const b = Math.max(0, (x - h * 0.25) / (h * 0.75)), c = Math.max(0, (-x - h * 0.45) / (h * 0.55));
    return f.H + f.bowRise * b * b + f.sternRise * c * c;
  };
  const at = (x: number, fy: number, side: number, out = 0): THREE.Vector3 => {
    const [d, e] = end(x), t = Math.max(0, Math.min(1, fy)), low = (1 - t) * (1 - t);
    const w = full(x) * (1 - f.flare * low * (0.45 + 0.55 * d));
    const rake = e > 0 ? f.rakeB : f.rakeS;
    return new THREE.Vector3(x - e * rake * low * d * d + e * out * d * d, fy * top(x), side * (w + out * (1 - d * d * 0.5)));
  };
  const xs: number[] = [], n = 9;
  for (let i = 0; i <= n; i++) xs.push(-h + f.sternL * (1 - Math.sin((Math.PI / 2) * (1 - i / n))));
  const mid = Math.max(2, Math.round((f.L - f.bowL - f.sternL) / 5)), x0 = -h + f.sternL, x1 = h - f.bowL;
  for (let i = 1; i < mid; i++) xs.push(x0 + ((x1 - x0) * i) / mid);
  for (let i = 0; i <= n; i++) xs.push(x1 + f.bowL * Math.sin((Math.PI / 2) * (i / n)));

  const boot = mix(s.hull, 0x5a1d18, 0.75), dark = mix(s.hull, 0x000000, 0.12);
  const inner = (x: number, side: number, yy: number): P3 => {
    const w = full(x), kx = 1 - 0.13 / h;
    return [x * kx, yy, side * Math.max(0, w - 0.12)];
  };
  const deck = (x: number) => top(x) - f.bulwark;
  const drift = xs.map((_, i) => (i === 0 || i === xs.length - 1 ? 0.2 : 0.13 + 0.16 * k.rand()));
  const reach = xs.map(() => 0.32 + 0.3 * k.rand());
  const w8 = (i: number, side: number, fy: number, out: number) => at(xs[i], fy, side, out);
  for (const side of [1, -1]) {
    const g = xs.map((x) => [at(x, -0.15, side), at(x, 0.16, side), at(x, 0.45, side), at(x, 0.74, side), at(x, 0.76, side, 0.06), at(x, 0.84, side, 0.06), at(x, 0.86, side), at(x, 0.95, side), at(x, 1, side)]);
    y.grid(g, [boot, s.hull, s.hull, dark, dark, dark, s.kind === 'cutter' ? s.trim : s.hull, s.trim], side < 0);
    for (let i = 0; i + 1 < xs.length; i++) {
      const a = xs[i], b = xs[i + 1], A = at(a, 1, side), B = at(b, 1, side), C = inner(a, side, top(a)), D = inner(b, side, top(b));
      const q = (m: 'plain' | 'snow', c: number, p: P3[]) => (side > 0 ? k.quad(m, c, p[0], p[1], p[2], p[3]) : k.quad(m, c, p[3], p[2], p[1], p[0]));
      const up = (v: THREE.Vector3, e: number): P3 => [v.x, v.y + e, v.z];
      q('snow', SNOW, [up(A, 0.05), up(B, 0.05), [D[0], D[1] + 0.07, D[2]], [C[0], C[1] + 0.07, C[2]]]);
      q('snow', SNOW, [up(A, 0), up(B, 0), up(B, 0.05), up(A, 0.05)]);
      // Inside of the bulwark, facing the centre line.
      q('plain', mix(s.hull, 0xffffff, 0.12), [[C[0], C[1] + 0.07, C[2]], [D[0], D[1] + 0.07, D[2]], [D[0], deck(b), D[2]], [C[0], deck(a), C[2]]]);
      // Ridge of snow that has blown against the hull.
const w0 = w8(i, side, 0.08, 0.01), w1 = w8(i + 1, side, 0.08, 0.01), o0 = w8(i, side, 0, reach[i]), o1 = w8(i + 1, side, 0, reach[i + 1]);
      q('snow', ICE_SNOW, [[o0.x, 0.012, o0.z], [o1.x, 0.012, o1.z], [w1.x, drift[i + 1], w1.z], [w0.x, drift[i], w0.z]]);
    }
  }
  if (deckSnow)
    for (let i = 0; i + 1 < xs.length; i++) {
      const a = xs[i], b = xs[i + 1];
      k.quad('snow', 0xe9eff7, inner(a, 1, deck(a)), inner(b, 1, deck(b)), inner(b, -1, deck(b)), inner(a, -1, deck(a)));
    }
  // Stem bar.
  const st = [0, 0.5, 1.02].map((t) => at(h, t, 0));
  for (let i = 0; i < 2; i++) k.bar('plain', dark, [st[i].x, st[i].y, 0], [st[i + 1].x, st[i + 1].y, 0], 0.14, 0.16);
  if (s.name) {
    const red = s.kind !== 'cutter', len = red ? Math.min(3, s.name.length * 0.19) : 1.9, t0 = red ? 0.5 : 0.48, th = red ? 0.2 : 0.24;
    for (const side of [1, -1]) {
      const from = h - f.bowL * 0.42 - (red ? 0.2 : 0), line = [];
      for (let i = 0; i <= 6; i++) {
        const u = side > 0 ? i / 6 : 1 - i / 6, x = from - len * (1 - u);
        line.push({ lo: at(x, t0, side, 0.03), hi: at(x, t0 + th, side, 0.03) });
      }
      y.name(s.name, red ? '#f6efe0' : '#ffffff', red ? '#8e1f1a' : `#${s.hull.toString(16).padStart(6, '0')}`, line);
    }
  }
  return { f, half: (x) => Math.max(0, full(x) - 0.13), top, deck, at };
}

/** Deck house from x0 to x1 with windows, a cambered roof and a blanket of snow. */
export function house(k: Kit, o: { x0: number; x1: number; w: number; y: number; h: number; c: number; roof?: number; frame?: number; win?: number; ww?: number; wh?: number; sill?: number; port?: boolean; ends?: 'glass' | 'plain' | 'door'; over?: number; lit?: number; snow?: number; rows?: number; cols?: number }): void {
  const L = o.x1 - o.x0, over = o.over ?? 0.1, ww = o.ww ?? 0.8, wh = o.wh ?? 0.55, sill = o.sill ?? o.h * 0.38;
  const strip = (len: number, n: number, w: number): Opening[] => {
    const r: Opening[] = [];
    for (let i = 0; i < n; i++)
      r.push({ x: (len * (i + 0.5)) / n - w / 2, y: sill, w, h: wh, depth: 0.05, sill: null, frame: o.frame ?? 0xe8e4d8, cols: o.cols ?? 1, rows: o.rows ?? 1, fill: k.rand() < (o.lit ?? 0.7) ? 'lit' : 'dark' });
    return r;
  };
  const side = (len: number, n: number, w: number) => {
    k.wall('plain', o.c, [[0, 0], [len, 0], [len, o.h], [0, o.h]], o.port ? [] : strip(len, n, w));
    if (o.port) for (let i = 0; i < n; i++) porthole(k, (len * (i + 0.5)) / n, sill + 0.16, 0.16, k.rand() < 0.75);
  };
  const n = o.win ?? Math.max(1, Math.round(L / 2.2)), nw = Math.max(1, Math.round(o.w / (ww + 0.25)));
  k.at(o.x0, o.y, o.w / 2, 0, () => side(L, n, ww));
  k.at(o.x1, o.y, -o.w / 2, Math.PI, () => side(L, n, ww));
  const cap = () => {
    if (o.ends === 'plain') return void k.wall('plain', o.c, [[0, 0], [o.w, 0], [o.w, o.h], [0, o.h]]);
    const op = strip(o.w, o.ends === 'door' ? 1 : nw, o.ends === 'door' ? 0.75 : (o.w / nw) * 0.78);
    if (o.ends === 'door') Object.assign(op[0], { y: 0.05, h: Math.min(1.8, o.h - 0.15), fill: 'door', color: WOOD });
    k.wall('plain', o.c, [[0, 0], [o.w, 0], [o.w, o.h], [0, o.h]], op);
  };
  k.at(o.x1, o.y, o.w / 2, Math.PI / 2, cap);
  k.at(o.x0, o.y, -o.w / 2, -Math.PI / 2, cap);
  roof(k, o.x0 - over, o.x1 + over, o.w + over * 2, o.y + o.h, 0.05 + o.w * 0.035, o.roof ?? o.c, o.snow ?? 0.1);
}

export function roof(k: Kit, x0: number, x1: number, w: number, y: number, camber: number, c: number, snow = 0.1): void {
  const n = 6, e = 0.07, at = (i: number): P2 => { const u = (i / n) * 2 - 1; return [(-u * w) / 2, camber * (1 - u * u)]; };
  k.box('plain', c, (x0 + x1) / 2, y - 0.01, 0, x1 - x0, e, w, 't');
  const s = y + e, side = Math.min(0.16, w * 0.06), a = x0 + 0.1 + k.rand() * 0.25, b = x1 - 0.1 - k.rand() * 0.25, f = (w - side * 2) / w;
  for (let i = 0; i < n; i++) {
    const [p0, y0] = at(i), [p1, y1] = at(i + 1), T = snow, z0 = p0 * f, z1 = p1 * f;
    k.quad('plain', c, [x0, s + y0, p0], [x1, s + y0, p0], [x1, s + y1, p1], [x0, s + y1, p1]);
    k.quad('plain', c, [x1, s, p0], [x1, s, p1], [x1, s + y1, p1], [x1, s + y0, p0]);
    k.quad('plain', c, [x0, s, p1], [x0, s, p0], [x0, s + y0, p0], [x0, s + y1, p1]);
    // Snow thins out towards the edge.
    const t0 = i === 0 ? T * 0.45 : T, t1 = i === n - 1 ? T * 0.45 : T;
    k.quad('snow', SNOW, [a, s + y0 + t0, z0], [b, s + y0 + t0, z0], [b, s + y1 + t1, z1], [a, s + y1 + t1, z1]);
    k.quad('snow', SNOW, [b, s + y0, z0], [b, s + y1, z1], [b, s + y1 + t1, z1], [b, s + y0 + t0, z0]);
    k.quad('snow', SNOW, [a, s + y1, z1], [a, s + y0, z0], [a, s + y0 + t0, z0], [a, s + y1 + t1, z1]);
  }
  for (const z of [1, -1]) {
    const q: P3[] = [[a, s, (z * w * f) / 2], [b, s, (z * w * f) / 2], [b, s + snow * 0.45, (z * w * f) / 2], [a, s + snow * 0.45, (z * w * f) / 2]];
    if (z > 0) k.quad('snow', SNOW, q[0], q[1], q[2], q[3]); else k.quad('snow', SNOW, q[1], q[0], q[3], q[2]);
  }
}

/** Round window in the xy plane, facing +z. */
function porthole(k: Kit, x: number, y: number, r: number, lit: boolean): void {
  const n = 8, p = (q: number, i: number, z: number): P3 => [x + Math.cos((i * Math.PI * 2) / n) * q, y + Math.sin((i * Math.PI * 2) / n) * q, z];
  for (let i = 0; i < n; i++) {
    k.tri(lit ? 'window-lit' : 'glass', lit ? 0xffe2b8 : 0x26313d, [x, y, 0.015], p(r, i, 0.015), p(r, i + 1, 0.015), [[0.5, 0.6], [0.4, 0.5], [0.6, 0.5]]);
    k.quad('metal', 0xb89a55, p(r, i, 0.03), p(r * 1.3, i, 0.03), p(r * 1.3, i + 1, 0.03), p(r, i + 1, 0.03));
  }
}

/** Round spar between two points, thinner at the far end. */
export function spar(k: Kit, c: number, a: P3, b: P3, r: number, r2 = r, seg = 7, mat: 'plain' | 'metal' | 'snow' = 'plain'): void {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), ry = Math.atan2(d.x, d.z);
  k.at(a[0], a[1], a[2], ry, () => k.cylinder(mat, c, 0, 0, 0, r, l, seg, r2), Math.acos(d.y / l));
}

/** String of small lamps with a slight sag. */
export function lamps(k: Kit, a: P3, b: P3, sag = 0.3): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(l / 0.55), r = 0.045, uv: [P2, P2, P2] = [[0.5, 0.65], [0.5, 0.65], [0.5, 0.65]];
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
    const e: P3[] = [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]];
    for (let j = 0; j < 4; j++) {
      const p = e[j], q = e[(j + 1) % 4];
      k.tri('window-lit', 0xffffff, q, p, [x, y + r, z], uv);
      k.tri('window-lit', 0xffffff, p, q, [x, y - r, z], uv);
    }
  }
}

export function anchor(k: Kit, H: Hull): void {
  const x = H.f.L / 2 - H.f.bowL * 0.34;
  for (const s of [1, -1]) {
    const p = H.at(x, 0.62, s, 0.05), q = H.at(x, 0.32, s, 0.09);
    k.bar('metal', 0xc9ced2, [p.x, p.y, p.z], [q.x, q.y, q.z], 0.09);
    const a = H.at(x - 0.3, 0.42, s, 0.09), b = H.at(x + 0.3, 0.42, s, 0.09);
    k.bar('metal', 0xc9ced2, [a.x, a.y, a.z], [q.x, q.y, q.z], 0.09);
    k.bar('metal', 0xc9ced2, [q.x, q.y, q.z], [b.x, b.y, b.z], 0.09);
  }
}

/** Bollards, windlass, tyres and mooring gear that every working ship has. */
export function gear(k: Kit, H: Hull, tyres = 0): void {
  const h = H.f.L / 2;
  for (const x of [h - H.f.bowL * 0.75, -h + H.f.sternL * 0.8])
    for (const s of [1, -1]) {
      const z = s * H.half(x) * 0.72, y = H.deck(x);
      k.cylinder('metal', STEEL, x, y, z, 0.09, 0.4, 6); k.cylinder('metal', STEEL, x + 0.32, y, z, 0.09, 0.4, 6);
    }
  const wx = h - H.f.bowL * 0.62, wy = H.deck(wx);
  k.box('plain', STEEL, wx, wy, 0, 0.35, 0.55, 0.9, 'b');
  spar(k, 0x4a4035, [wx, wy + 0.5, -0.62], [wx, wy + 0.5, 0.62], 0.16);
  k.snow(wx, wy + 0.55, 0, 0.45, 0.8, 0.09);
  for (let i = 0; i < tyres; i++)
    for (const s of [1, -1]) {
      const x = -h * 0.6 + (h * 0.9 * i) / Math.max(1, tyres - 1), p = H.at(x, 0.62, s, 0.13), n = 9;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2, b = ((j + 1) / n) * Math.PI * 2;
        k.bar('plain', 0x17181a, [p.x + Math.cos(a) * 0.26, p.y + Math.sin(a) * 0.26, p.z], [p.x + Math.cos(b) * 0.26, p.y + Math.sin(b) * 0.26, p.z], 0.15);
      }
    }
}

export function rail(k: Kit, H: Hull, x0: number, x1: number, h = 0.75): void {
  const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 1.6));
  for (const s of [1, -1]) {
    const p: P3[] = [];
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; p.push([x, H.top(x) + 0.03, s * (H.half(x) + 0.04)]); }
    for (let i = 0; i < n; i++) {
      k.box('metal', 0xb9bdbd, p[i][0], p[i][1], p[i][2], 0.04, h, 0.04, 'tb');
      for (const f of [0.5, 1]) k.bar('metal', 0xb9bdbd, [p[i][0], p[i][1] + h * f, p[i][2]], [p[i + 1][0], p[i + 1][1] + h * f, p[i + 1][2]], 0.035);
    }
  }
}

/** Mast with stays, and lamps along the stays when asked for. */
function mast(k: Kit, H: Hull, x: number, h: number, s: Ship, c = 0x8a5a30, boom = true): void {
  const y = H.deck(x), L2 = H.f.L / 2, t = y + h, r = 0.09 + h * 0.006;
  spar(k, c, [x, y, 0], [x, t, 0], r, r * 0.55, 8);
  spar(k, 0xe8e4d8, [x, t - 0.02, 0], [x, t + 0.55, 0], r * 0.5, 0.03, 6);
  k.box('metal', 0xd2a83a, x, t + 0.55, 0, 0.13, 0.13, 0.13);
  const wire = (b: P3, f = 0.93) => k.bar('metal', 0x35383b, [x, y + h * f, 0], b, 0.035);
  const fore: P3 = [L2 - 0.4, H.top(L2 - 0.4), 0];
  wire(fore);
  if (h > 10) wire([(x + L2) / 2, H.top((x + L2) / 2) + 0.1, 0], 0.68);
  for (const e of [1, -1]) for (const d of h > 10 ? [-0.9, -1.9] : [-1]) wire([x + d, H.top(x + d), e * H.half(x + d)], d < -1.5 ? 0.68 : 0.93);
  if (s.lights) { lamps(k, [x, y + h * 0.93, 0], fore); lamps(k, [x, y + h * 0.93, 0], [-L2 + 1.5, H.top(-L2) + 2.2, 0], 0.9); }
  if (!boom) return;
  // Lowered gaff and boom with the furled sail between them, under a line of snow.
  const len = Math.min(L2 + x - 2.2, h * 0.62), b0: P3 = [x - 0.3, y + 2.15, 0], b1: P3 = [x - len, y + 2.75, 0], cloth = s.sail ?? 0xb9a47c;
  spar(k, c, b0, [b1[0] - 0.6, b1[1] + 0.07, 0], 0.1, 0.07);
  spar(k, cloth, [b0[0], b0[1] + 0.27, 0], [b1[0], b1[1] + 0.22, 0], 0.23, 0.13, 8);
  spar(k, c, [b0[0], b0[1] + 0.55, 0], [b1[0] + 0.8, b1[1] + 0.42, 0], 0.075, 0.05);
  k.bar('snow', SNOW, [b0[0], b0[1] + 0.64, 0], [b1[0] + 0.8, b1[1] + 0.49, 0], 0.13, 0.07);
  k.bar('metal', 0x35383b, [x, y + h * 0.9, 0], b1, 0.03);
  if (s.sprit) spar(k, c, [L2 - 1.2, H.top(L2) + 0.1, 0], [L2 + 2.6, H.top(L2) + 0.75, 0], 0.11, 0.06);
  if (s.sprit) k.bar('metal', 0x35383b, [x, y + h * 0.93, 0], [L2 + 2.5, H.top(L2) + 0.75, 0], 0.035);
}

function rudder(k: Kit, H: Hull, c: number, trim: number, tiller: boolean): void {
  const x = -H.f.L / 2, t = H.top(x);
  k.box('plain', c, x - 0.38, -0.1, 0, 0.75, t * 0.8, 0.09);
  k.box('plain', trim, x - 0.3, t * 0.8 - 0.1, 0, 0.55, t * 0.2 + 0.32, 0.11);
  k.box('snow', SNOW, x - 0.3, t + 0.22, 0, 0.55, 0.06, 0.13, 'b');
  if (tiller) k.bar('plain', WOOD, [x - 0.4, t + 0.2, 0], [x + 2.1, t + 0.45, 0], 0.09, 0.11);
}

/** Leeboard: a fan of oak hanging on the side of a flat-bottomed ship. */
function leeboards(k: Kit, H: Hull, x: number, c: number): void {
  for (const s of [1, -1]) {
    const z = s * (H.f.B / 2 + 0.13), t = H.top(x) - 0.08, r: P2[] = [[0.28, t], [-0.28, t]];
    for (let i = 0; i <= 5; i++) r.push([-2.5 + i * 0.15 - 0.6 * Math.sin((i / 5) * Math.PI) * 0.4, 0.95 - i * 0.16]);
    k.at(x, 0, z, 0, () => {
      const n = r.length;
      for (let i = 1; i + 1 < n; i++) {
        const a = r[0], b = r[i], d = r[i + 1];
        k.tri('plain', c, [a[0], a[1], 0.04], [b[0], b[1], 0.04], [d[0], d[1], 0.04]);
        k.tri('plain', c, [a[0], a[1], -0.04], [d[0], d[1], -0.04], [b[0], b[1], -0.04]);
      }
      r.forEach((p, i) => { const q = r[(i + 1) % n]; k.quad('plain', mix(c, 0, 0.3), [p[0], p[1], -0.04], [q[0], q[1], -0.04], [q[0], q[1], 0.04], [p[0], p[1], 0.04]); });
    });
  }
}

function chimney(k: Kit, x: number, y: number, z: number, h = 0.8): void {
  k.cylinder('metal', 0x26282a, x, y, z, 0.085, h, 7);
  k.cylinder('metal', 0x3a3d40, x, y + h, z, 0.15, 0.12, 7, 0.04);
}

function wheelhouse(k: Kit, x: number, y: number, w: number, l: number, c: number, s: Ship, h = 2.05): void {
  house(k, { x0: x - l / 2, x1: x + l / 2, w, y, h, c, frame: mix(c, 0xffffff, 0.35), win: 2, ww: (l / 2) * 0.72, wh: 0.78, sill: h - 0.95, ends: 'glass', over: 0.2, lit: 0.92, roof: s.kind === 'cutter' ? 0xf0ece0 : mix(c, 0x222222, 0.35) });
  k.bar('metal', 0xd8dcdc, [x, y + h + 0.1, 0], [x, y + h + 1.5, 0], 0.045);
}

const FORMS: Record<Ship['kind'], (L: number, B: number) => Form> = {
  barge: (L, B) => ({ L, B, H: 1.25, bowL: B * 0.95, sternL: B * 0.8, bowP: 0.6, sternP: 0.5, bowRise: 0.75, sternRise: 0.35, rakeB: 0.5, rakeS: 0.5, flare: 0.1, bulwark: 0.3 }),
  luxe: (L, B) => ({ L, B, H: 1.2, bowL: B * 1.45, sternL: B * 0.95, bowP: 0.8, sternP: 0.5, bowRise: 1.3, sternRise: 0.65, rakeB: 0.25, rakeS: 0.95, flare: 0.16, bulwark: 0.4 }),
  tjalk: (L, B) => ({ L, B, H: 1.0, bowL: B * 0.95, sternL: B * 0.85, bowP: 0.5, sternP: 0.5, bowRise: 1.05, sternRise: 0.75, rakeB: 0.45, rakeS: 0.4, flare: 0.14, bulwark: 0.4 }),
  tug: (L, B) => ({ L, B, H: 0.95, bowL: B * 1.5, sternL: B * 0.9, bowP: 0.75, sternP: 0.5, bowRise: 1.25, sternRise: 0.35, rakeB: 0.2, rakeS: 0.8, flare: 0.18, bulwark: 0.45 }),
  cutter: (L, B) => ({ L, B, H: 1.45, bowL: B * 1.35, sternL: B * 0.8, bowP: 0.8, sternP: 0.55, bowRise: 1.7, sternRise: 0.55, rakeB: 0.8, rakeS: 0.8, flare: 0.3, bulwark: 0.65 }),
  yacht: (L, B) => ({ L, B, H: 1.0, bowL: B * 1.7, sternL: B * 0.5, bowP: 0.9, sternP: 0.35, bowRise: 0.7, sternRise: 0.15, rakeB: 0.9, rakeS: 0.2, flare: 0.25, bulwark: 0.12 }),
  sloep: (L, B) => ({ L, B, H: 0.42, bowL: B * 1.2, sternL: B * 0.45, bowP: 0.8, sternP: 0.3, bowRise: 0.28, sternRise: 0.1, rakeB: 0.35, rakeS: 0.1, flare: 0.3, bulwark: 0.2 }),
};

const FIT: Record<Ship['kind'], (y: Yard, H: Hull, s: Ship) => void> = {
  // Living ship: a long cabin on a steel hull, with a row of windows.
  barge({ k }, H, s) {
    const { L, B, bowL, sternL } = H.f, x0 = -L / 2 + sternL + (s.wh ? 1.9 : 0.5), x1 = L / 2 - bowL * 1.05, y = H.deck(0), w = B - 0.95, h = 1.55;
    const frame = s.white ? 0xf4f4ee : s.red ? 0xa8322a : mix(s.house, 0xffffff, 0.55);
    house(k, { x0, x1, w, y, h, c: s.house, roof: s.deck, frame, port: !!s.port, ww: 0.95, wh: 0.6, sill: s.port ? 0.75 : 0.72, win: Math.round((x1 - x0) / 2.5), ends: s.wh ? 'plain' : 'door', lit: 0.72, snow: 0.13 });
    k.box('plain', s.trim, (x0 + x1) / 2, y + 0.42, w / 2 + 0.012, x1 - x0, 0.06, 0.03, 's'); k.box('plain', s.trim, (x0 + x1) / 2, y + 0.42, -w / 2 - 0.012, x1 - x0, 0.06, 0.03, 'n');
    if (s.wh) wheelhouse(k, x0 - 1.05, y, w * 0.85, 2.1, k.rand() < 0.5 ? 0x6b3a22 : s.house, s, 2.35);
    const top = y + h + 0.3;
    for (let x = x0 + 2.2; x < x1 - 1.5; x += 4.2) {
      // Skylights keep themselves clear of snow; solar panels are covered.
      if (s.solar) for (const z of [-0.75, 0.75]) { k.box('metal', 0x1c2a44, x, top - 0.02, z, 2.6, 0.08, 1.05); k.snow(x, top + 0.06, z, 2.5, 0.95, 0.07); }
      else { k.box('plain', 0xd8d8d0, x, top - 0.05, 0, 1.3, 0.2, 0.9, 'b'); k.quad('window-lit', 0xffd9a0, [x - 0.55, top + 0.16, 0.36], [x + 0.55, top + 0.16, 0.36], [x + 0.55, top + 0.16, -0.36], [x - 0.55, top + 0.16, -0.36], [[0.2, 0.3], [0.8, 0.3], [0.8, 0.8], [0.2, 0.8]]); }
    }
    chimney(k, x0 + (x1 - x0) * 0.3, top - 0.1, w * 0.3); chimney(k, x0 + (x1 - x0) * 0.72, top - 0.1, -w * 0.3, 0.6);
    if (s.lights) {
      const a = x0 + 0.3, b = x1 - 0.3, m = top + 2.6;
      for (const x of [a, b]) spar(k, 0x5a4630, [x, top - 0.2, 0], [x, m, 0], 0.05, 0.035, 6);
      const N = 3;
      for (let i = 0; i < N; i++) lamps(k, [a + ((b - a) * i) / N, i ? m - 0.45 : m, 0], [a + ((b - a) * (i + 1)) / N, i < N - 1 ? m - 0.45 : m, 0], 0.35);
    }
    gear(k, H, 3); rudder(k, H, s.hull, s.trim, false); anchor(k, H);
  },

  // Luxe motor: straight stem, long hatches, wheelhouse and living cabin aft.
  luxe({ k }, H, s) {
    const { L, B, bowL, sternL } = H.f, h = L / 2, y = H.deck(0), w = B - 1.15;
    const cab0 = -h + sternL * 0.62, cab1 = cab0 + 2.4, wh1 = cab1 + 2.3, x1 = h - bowL * 1.02;
    house(k, { x0: cab0, x1: cab1, w: w * 0.8, y, h: 1.15, c: s.house, port: true, win: 2, sill: 0.45, ends: 'plain', roof: s.deck });
    wheelhouse(k, cab1 + 1.15, y, w * 0.88, 2.3, s.house, s, 2.4);
    // Coaming with hatch boards, cross beams and snow.
    const c0 = wh1 + 0.25;
    house(k, { x0: c0, x1, w, y, h: 0.95, c: mix(s.hull, 0x808080, 0.25), roof: s.deck, port: !!s.port, ww: 0.7, wh: 0.4, sill: s.port ? 0.4 : 0.36, win: Math.round((x1 - c0) / 2.3), ends: 'plain', lit: 0.65, over: 0.06, snow: 0.12, frame: mix(s.trim, 0xffffff, 0.3) });
    for (let x = c0 + 1.2; x < x1 - 0.6; x += 2.4) for (const e of [1, -1]) k.box('plain', s.deck, x, y + 0.05, e * (w / 2 + 0.03), 0.1, 0.93, 0.08, 'b');
    if (s.plants) for (let x = c0 + 1; x < x1; x += 1.7) { k.cylinder('plain', 0x9a5a3c, x, y + 1.2, (k.rand() - 0.5) * w * 0.7, 0.2, 0.34, 7, 0.27); k.at(x, y + 1.5, 0, 0, () => k.lathe('plain', 0x2c4a30, [[0.05, 0], [0.4, 0.25], [0.28, 0.6], [0, 0.95]], 7)); }
    chimney(k, cab0 + 0.6, y + 1.35, 0.4);
    // Lifebuoy on the wheelhouse.
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, z = w * 0.44 + 0.09; k.bar('plain', i % 4 < 2 ? 0xd8481f : 0xf0ede4, [cab1 + 1.15 + Math.cos(a) * 0.28, y + 0.95 + Math.sin(a) * 0.28, z], [cab1 + 1.15 + Math.cos(b) * 0.28, y + 0.95 + Math.sin(b) * 0.28, z], 0.11); }
    const mx = h - bowL * 1.02 + 0.45;
    if (s.mast) mast(k, H, mx, s.mast, s, 0xb98a45);
    else { spar(k, 0xe4e2da, [mx, y, 0], [mx, y + 4.2, 0], 0.07, 0.05); k.box('window-lit', 0xffffff, mx, y + 4.2, 0, 0.16, 0.2, 0.16); if (s.lights) lamps(k, [mx, y + 4.2, 0], [cab1 + 2, y + 2.6, 0], 0.6); }
    gear(k, H, 3); rail(k, H, -h + 0.5, wh1); rudder(k, H, s.hull, s.trim, false); anchor(k, H);
  },

  // Tjalk: round ends, leeboards, big rudder with tiller, low cabin aft.
  tjalk({ k }, H, s) {
    const { L, B, bowL, sternL } = H.f, h = L / 2, y = H.deck(0), w = B - 1.0, r0 = -h + sternL * 0.95, r1 = r0 + 3.4, mx = h * 0.34;
    house(k, { x0: r0, x1: r1, w: w * 0.95, y, h: 1.2, c: s.house, ww: 0.55, wh: 0.42, sill: 0.5, win: 3, ends: 'door', roof: s.deck, lit: 0.9, frame: s.trim });
    house(k, { x0: r1 + 0.35, x1: mx - 0.5, w, y, h: 0.7, c: mix(s.hull, 0x9a7a50, 0.3), port: true, sill: 0.2, win: Math.max(2, Math.round((mx - r1) / 1.9)), ends: 'plain', roof: s.deck, over: 0.05 });
    house(k, { x0: mx + 0.55, x1: Math.max(mx + 1.6, h - bowL * 1.05), w: w * 0.85, y, h: 0.72, c: s.house, port: true, win: 1, sill: 0.25, ends: 'plain', roof: s.deck, over: 0.05 });
    chimney(k, r0 + 0.7, y + 1.4, 0.5);
    if (!s.nomast) mast(k, H, mx, s.mast ?? 12, s);
    if (L > 13) leeboards(k, H, mx - 0.5, mix(s.house, 0x4a3018, 0.4));
    gear(k, H); rudder(k, H, s.hull, s.trim, true); anchor(k, H);
  },

  // Sleper: high bow, low working deck aft with a towing hook, funnel behind the wheelhouse.
  tug({ k }, H, s) {
    const { L, B, bowL } = H.f, h = L / 2, y = H.deck(0), w = B - 1.15, f = h - bowL * 0.95, wx = f - 2.6;
    house(k, { x0: wx + 1.15, x1: f, w: w * 0.9, y, h: 1.3, c: s.house, port: true, win: 1, sill: 0.6, ends: 'plain', roof: s.deck });
    wheelhouse(k, wx, y, w * 0.92, 2.2, mix(s.house, WOOD, 0.35), s, 2.55);
    house(k, { x0: wx - 4.4, x1: wx - 1.2, w: w * 0.9, y, h: 1.05, c: s.house, port: true, win: 2, sill: 0.45, ends: 'plain', roof: s.deck });
    k.cylinder('metal', 0x1e2022, wx - 2.3, y + 1.2, 0, 0.36, 1.7, 12, 0.32); k.cylinder('plain', s.trim, wx - 2.3, y + 2.2, 0, 0.365, 0.3, 12, 0.35);
    k.cylinder('snow', SNOW, wx - 2.3, y + 2.9, 0, 0.3, 0.06, 10, 0.2);
    const hx = wx - 4.9;
    k.box('metal', STEEL, hx, y, 0, 0.4, 0.8, 0.5); k.bar('metal', 0x8c9296, [hx, y + 0.65, 0], [hx - 0.65, y + 0.75, 0], 0.12);
    for (const q of [-0.62, -0.42]) if (h * q < hx - 0.3) { const x = h * q; k.bar('metal', STEEL, [x, H.top(x) + 0.35, -H.half(x)], [x, H.top(x) + 0.35, H.half(x)], 0.09); }
    spar(k, 0xe4e2da, [wx + 0.4, y + 2.5, 0], [wx + 0.4, y + 6, 0], 0.07, 0.04);
    if (s.mast) mast(k, H, f + 0.4, s.mast, s);
    gear(k, H, 5); rail(k, H, f, h - 0.9, 0.7); anchor(k, H);
  },

  // KW 37: fishing cutter with flared bow, yellow wheelhouse aft, derrick and gallows.
  cutter({ k }, H, s) {
    const { L, B } = H.f, h = L / 2, y = H.deck(0), w = B - 1.7, wx = -h * 0.36;
    house(k, { x0: wx - 3.6, x1: wx - 1.25, w: w * 0.95, y, h: 1.7, c: s.house, port: true, win: 2, sill: 0.95, ends: 'door', roof: 0xf0ece0 });
    wheelhouse(k, wx, y, w, 2.5, s.house, s, 3.0);
    k.box('plain', 0x7a2c20, wx, y + 0.05, w / 2 + 0.02, 2.5, 0.22, 0.03, 's'); k.box('plain', 0x7a2c20, wx, y + 0.05, -w / 2 - 0.02, 2.5, 0.22, 0.03, 'n');
    house(k, { x0: h * 0.02, x1: h * 0.32, w: w * 0.75, y, h: 0.8, c: 0x8c5a34, port: true, win: 1, sill: 0.35, ends: 'plain', roof: s.deck });
    // Winch in front of the wheelhouse.
    spar(k, 0x6a7074, [wx + 1.75, y + 0.55, -1.1], [wx + 1.75, y + 0.55, 1.1], 0.26, 0.26, 9, 'metal');
    const Y = 0xe2b02c, mx = h * 0.4, my = H.deck(mx), T = my + 8.6;
    spar(k, Y, [mx, my, 0], [mx, T, 0], 0.17, 0.1, 9); k.box('window-lit', 0xffffff, mx, T, 0, 0.2, 0.22, 0.2);
    spar(k, Y, [mx - 0.1, my + 1.9, 0], [wx + 1.4, y + 6.4, 0], 0.11, 0.07);
    for (const e of [1, -1]) {
      k.bar('metal', 0x35383b, [mx, T - 0.3, 0], [mx - 1.2, H.top(mx - 1.2), e * H.half(mx - 1.2)], 0.04);
      spar(k, Y, [mx + 0.5, my + 0.2, e * 1.05], [mx, my + 5.2, 0], 0.08, 0.06);  // A-frame
      const gx = -h * 0.78, gz = e * H.half(gx) * 0.85; spar(k, Y, [gx, H.deck(gx), gz], [gx, H.deck(gx) + 2.6, gz * 0.7], 0.09, 0.09);
    }
    { const gx = -h * 0.78, g = H.half(gx) * 0.6; spar(k, Y, [gx, H.deck(gx) + 2.6, -g], [gx, H.deck(gx) + 2.6, g], 0.09); }
    k.bar('metal', 0x35383b, [mx, T - 0.2, 0], [h - 0.4, H.top(h), 0], 0.04); k.bar('metal', 0x35383b, [mx, T - 0.2, 0], [wx + 1.4, y + 6.4, 0], 0.04); k.bar('metal', 0x35383b, [mx, T - 0.2, 0], [wx, y + 4.6, 0], 0.035);
    lamps(k, [mx, T - 0.2, 0], [h - 0.4, H.top(h), 0]); lamps(k, [mx, T - 0.2, 0], [-h * 0.78, H.deck(-h * 0.78) + 2.7, 0], 0.5);
    gear(k, H, 4); rail(k, H, -h * 0.85, wx + 1); rudder(k, H, s.hull, s.trim, false); anchor(k, H);
  },

  yacht({ k }, H, s) {
    const { L, B, bowL } = H.f, h = L / 2, y = H.deck(0), w = B * 0.72, a = -h + L * 0.3, b = h - bowL * 0.85;
    house(k, { x0: a, x1: b, w, y, h: 0.75, c: s.house, ww: 0.85, wh: 0.34, sill: 0.25, win: Math.max(2, Math.round((b - a) / 1.7)), ends: 'plain', roof: s.house, lit: 0.55, frame: 0xc9ccc9, snow: 0.1 });
    house(k, { x0: a + 0.2, x1: a + 2.6, w: w * 0.92, y: y + 0.75, h: 1.05, c: s.house, ww: 0.95, wh: 0.62, sill: 0.25, win: 2, ends: 'glass', roof: s.house, lit: 0.6, frame: 0xc9ccc9 });
    // Winter cover over the cockpit.
    roof(k, -h + 0.35, a - 0.05, w, y + 0.55, 0.35, s.trim, 0.07); k.box('plain', s.trim, (-h + 0.35 + a) / 2, y, 0, a + h - 0.45, 0.56, w - 0.1, 'tb');
    rail(k, H, b - 0.3, h - 0.5, 0.65); rail(k, H, -h + 0.3, a, 0.6);
    if (s.mast) mast(k, H, a + 3.4, s.mast, { ...s, sprit: undefined }, 0xd5d8d8, true);
    else k.bar('metal', 0xd8dcdc, [a + 1, y + 1.9, 0], [a + 1, y + 3.2, 0], 0.05);
  },

  // Open boat: full of snow, thwarts just showing.
  sloep({ k }, H, s) {
    const { L } = H.f;
    for (const x of [-L * 0.24, L * 0.05, L * 0.26]) { const w = H.half(x) * 2; k.box('plain', s.trim, x, H.top(x) - 0.14, 0, 0.24, 0.05, w, 'ew'); k.snow(x, H.top(x) - 0.09, 0, 0.24, w, 0.05); }
    if (k.rand() < 0.6) { k.box('plain', 0x1c1e20, -L / 2 - 0.12, 0.35, 0, 0.3, 0.5, 0.28); k.snow(-L / 2 - 0.12, 0.85, 0, 0.32, 0.3, 0.07); }
  },
};

const middle = (s: Ship): { c: P2; ry: number; L: number } => {
  const dx = s.bow[0] - s.stern[0], dz = s.bow[1] - s.stern[1];
  return { c: [(s.bow[0] + s.stern[0]) / 2, (s.bow[1] + s.stern[1]) / 2], ry: Math.atan2(-dz, dx), L: Math.hypot(dx, dz) };
};

/** Middle of a group, used as its origin. */
export function centre(ships: Ship[]): P2 {
  const m = ships.map((s) => middle(s).c);
  return [0, 1].map((i) => Math.round(m.reduce((t, c) => t + c[i], 0) / m.length)) as P2;
}

export function buildShips(id: string, ships: Ship[], seed: number): THREE.Group {
  const y = new Yard(new Kit(seed)), [ox, oz] = centre(ships), r = rng(seed + 99);
  for (const s of ships) {
    const m = middle(s), f = FORMS[s.kind](m.L, s.beam);
    f.H *= 0.95 + r() * 0.12; // no two ships float equally deep
    y.k.at(m.c[0] - ox, 0, m.c[1] - oz, m.ry, () => FIT[s.kind](y, makeHull(y, f, s), s));
  }
  return y.finish(id);
}

/** Outline of the hull at deck level in world coordinates. */
export function shipCollider(s: Ship): { outer: [number, number][]; y0: number; y1: number } {
  const m = middle(s), f = FORMS[s.kind](m.L, s.beam), h = m.L / 2, b = s.beam / 2, c = Math.cos(m.ry), q = Math.sin(m.ry);
  const p: P2[] = [[-h, -b * 0.35], [-h + f.sternL * 0.5, -b * 0.93], [h - f.bowL * 0.8, -b], [h - f.bowL * 0.3, -b * 0.68], [h, 0], [h - f.bowL * 0.3, b * 0.68], [h - f.bowL * 0.8, b], [-h + f.sternL * 0.5, b * 0.93], [-h, b * 0.35]];
  return { outer: p.map(([x, z]) => [+(m.c[0] + x * c + z * q).toFixed(2), +(m.c[1] - x * q + z * c).toFixed(2)]), y0: 0, y1: s.kind === 'sloep' ? 1.1 : 2.5 };
}
