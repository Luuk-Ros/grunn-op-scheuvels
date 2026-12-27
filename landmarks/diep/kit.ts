// Shared modelling kit for the landmarks along the diep. Own work, no external assets.
// Everything is merged per material, so a landmark costs at most seven draw calls.
import * as THREE from 'three';

export type MatName = 'brick' | 'plain' | 'metal' | 'tile' | 'snow' | 'window-lit' | 'glass';
export type P2 = [number, number];
export type P3 = [number, number, number];

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Small deterministic random generator, so every build of a model is identical. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let shared: Record<MatName, THREE.MeshStandardMaterial> | undefined;

/** Materials are created once and shared by every landmark in this folder. */
export function materials(): Record<MatName, THREE.MeshStandardMaterial> {
  if (shared) return shared;
  // 2 x 2 m of brickwork: 32 courses, eight stretchers per course, multiplied by the vertex colour.
  const brick = canvasTexture(1024, (g, s) => {
    const r = rng(7);
    g.fillStyle = '#b9b2a6';
    g.fillRect(0, 0, s, s);
    const h = s / 32, w = s / 8;
    for (let y = 0; y < 32; y++)
      for (let x = -1; x < 8; x++) {
        const v = 205 + r() * 50;
        g.fillStyle = `rgb(${v},${v - r() * 14},${v - r() * 18})`;
        g.fillRect((x + (y % 2) / 2) * w + 2, y * h + 2, w - 4, h - 4);
      }
  });
  // 2 x 2 m of pantiles.
  const tile = canvasTexture(512, (g, s) => {
    const n = 8, w = s / n, h = s / 6;
    for (let x = 0; x < n; x++) {
      const k = g.createLinearGradient(x * w, 0, (x + 1) * w, 0);
      k.addColorStop(0, '#8d8d8d'); k.addColorStop(0.4, '#ffffff'); k.addColorStop(1, '#a2a2a2');
      g.fillStyle = k;
      g.fillRect(x * w, 0, w + 1, s);
    }
    g.fillStyle = 'rgba(0,0,0,.35)';
    for (let y = 0; y < 6; y++) g.fillRect(0, y * h, s, 6);
  });
  // One lit room per unit of uv: warm light, a curtain at both sides and a darker sill.
  const room = canvasTexture(256, (g, s) => {
    const k = g.createRadialGradient(s * 0.5, s * 0.35, 8, s * 0.5, s * 0.45, s * 0.75);
    k.addColorStop(0, '#fff0c0'); k.addColorStop(0.45, '#ffc468'); k.addColorStop(1, '#c9702a');
    g.fillStyle = k; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(120,52,20,.35)';
    g.fillRect(0, 0, s * 0.13, s); g.fillRect(s * 0.87, 0, s * 0.13, s);
    g.fillRect(0, s * 0.8, s, s * 0.2);
  });
  const M = THREE.MeshStandardMaterial;
  shared = {
    brick: new M({ vertexColors: true, map: brick, roughness: 0.92 }),
    plain: new M({ vertexColors: true, roughness: 0.8 }),
    metal: new M({ vertexColors: true, roughness: 0.36, metalness: 0.65 }),
    tile: new M({ vertexColors: true, map: tile, roughness: 0.8 }),
    snow: new M({ vertexColors: true, roughness: 0.95 }),
    'window-lit': new M({ vertexColors: true, map: room, emissiveMap: room, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.5 }),
    glass: new M({ vertexColors: true, roughness: 0.12, metalness: 0.3 }),
  };
  for (const [k, m] of Object.entries(shared)) m.name = k;
  return shared;
}

interface Bucket { p: number[]; n: number[]; u: number[]; c: number[] }

export interface Opening {
  x: number; y: number; w: number; h: number;     // lower left corner and size, wall coordinates
  arch?: number;                                  // rise of an arched head, included in h
  cols?: number; rows?: number;                   // glazing bars
  fill?: 'lit' | 'dark' | 'door' | 'shutter' | 'none';
  frame?: number | null;                          // frame colour, null for no frame
  color?: number;                                 // door or shutter colour
  sill?: number | null;                           // sill colour
  shutters?: number;                              // open shutters beside the window, colour
  depth?: number;                                 // reveal
}

/** Collects triangles per material; `push`/`pop` move the drawing frame. */
export class Kit {
  private buckets = new Map<MatName, Bucket>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  readonly rand: () => number;
  constructor(seed = 1) { this.rand = rng(seed); }

  get m(): THREE.Matrix4 { return this.stack[this.stack.length - 1]; }

  /** Run `fn` in a frame moved by x, y, z and turned by `ry` around y (then `rx`, `rz`). */
  at(x: number, y: number, z: number, ry: number, fn: () => void, rx = 0, rz = 0): this {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    this.stack.push(this.m.clone().multiply(m));
    fn();
    this.stack.pop();
    return this;
  }

  tri(mat: MatName, color: number, a: P3, b: P3, c: P3, uv?: [P2, P2, P2]): void {
    let k = this.buckets.get(mat);
    if (!k) this.buckets.set(mat, (k = { p: [], n: [], u: [], c: [] }));
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c);
    const n = B.clone().sub(A).cross(C.clone().sub(A));
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    if (!uv) {
      // Planar uv in metres, chosen from the dominant axis of the local normal. The textures cover 2 m.
      const f = (v: THREE.Vector3): P2 =>
        Math.abs(n.y) > 0.8 ? [v.x / 2, v.z / 2] : Math.abs(n.z) >= Math.abs(n.x) ? [v.x / 2, v.y / 2] : [v.z / 2, v.y / 2];
      uv = [f(A), f(B), f(C)];
    }
    n.transformDirection(this.m);
    const col = new THREE.Color(color);
    // Brick read from photos turns too red once lit and tone mapped, so it is greyed a little here.
    if (mat === 'brick') col.offsetHSL(0.012, -0.16, 0.035);
    [A, B, C].forEach((v, i) => {
      v.applyMatrix4(this.m);
      k!.p.push(v.x, v.y, v.z); k!.n.push(n.x, n.y, n.z);
      k!.u.push(uv![i][0], uv![i][1]); k!.c.push(col.r, col.g, col.b);
    });
  }

  /** Corners counter-clockwise seen from the front. */
  quad(mat: MatName, color: number, a: P3, b: P3, c: P3, d: P3, uv?: [P2, P2, P2, P2]): void {
    this.tri(mat, color, a, b, c, uv && [uv[0], uv[1], uv[2]]);
    this.tri(mat, color, a, c, d, uv && [uv[0], uv[2], uv[3]]);
  }

  /** Box centred on x and z, standing on y. `skip` drops hidden faces: t b n(+z) s(-z) e(+x) w(-x). */
  box(mat: MatName, color: number, x: number, y: number, z: number, w: number, h: number, d: number, skip = ''): void {
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2;
    if (!skip.includes('n')) this.quad(mat, color, [a, y, g], [b, y, g], [b, e, g], [a, e, g]);
    if (!skip.includes('s')) this.quad(mat, color, [b, y, f], [a, y, f], [a, e, f], [b, e, f]);
    if (!skip.includes('e')) this.quad(mat, color, [b, y, g], [b, y, f], [b, e, f], [b, e, g]);
    if (!skip.includes('w')) this.quad(mat, color, [a, y, f], [a, y, g], [a, e, g], [a, e, f]);
    if (!skip.includes('t')) this.quad(mat, color, [a, e, g], [b, e, g], [b, e, f], [a, e, f]);
    if (!skip.includes('b')) this.quad(mat, color, [a, y, f], [b, y, f], [b, y, g], [a, y, g]);
  }

  /** Square bar between two points. */
  bar(mat: MatName, color: number, a: P3, b: P3, t: number, h = t): void {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length();
    this.at(a[0], a[1], a[2], Math.atan2(-d.z, d.x), () => this.box(mat, color, l / 2, -h / 2, 0, l, h, t), 0, Math.asin(d.y / l));
  }

  /** Upright polygon prism; `pts` are [x, z] in any winding. Always closed unless a cap is switched off. */
  prism(mat: MatName, color: number, pts: P2[], y0: number, y1: number, o: { top?: boolean; bottom?: boolean; topMat?: MatName; topColor?: number; holes?: P2[][] } = {}): void {
    const outer = pts.map(([x, z]) => new THREE.Vector2(x, z));
    const holes = (o.holes ?? []).map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
    if (THREE.ShapeUtils.area(outer) < 0) outer.reverse();
    for (const h of holes) if (THREE.ShapeUtils.area(h) > 0) h.reverse();
    for (const ring of [outer, ...holes]) {
      let u = 0;
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], l = p.distanceTo(q);
        this.quad(mat, color, [q.x, y0, q.y], [p.x, y0, p.y], [p.x, y1, p.y], [q.x, y1, q.y],
          [[(u + l) / 2, y0 / 2], [u / 2, y0 / 2], [u / 2, y1 / 2], [(u + l) / 2, y1 / 2]]);
        u += l;
      });
    }
    const all = [outer, ...holes].flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
      const a = all[i], b = all[j], c = all[k];
      if (o.top !== false) this.tri(o.topMat ?? mat, o.topColor ?? color, [a.x, y1, a.y], [c.x, y1, c.y], [b.x, y1, b.y]);
      if (o.bottom !== false) this.tri(mat, color, [a.x, y0, a.y], [b.x, y0, b.y], [c.x, y0, c.y]);
    }
  }

  /** Surface of revolution around y, profile is [radius, y] from bottom to top. */
  lathe(mat: MatName, color: number, profile: P2[], seg = 24, a0 = 0, a1 = Math.PI * 2): void {
    for (let s = 0; s < seg; s++) {
      const p = a0 + ((a1 - a0) * s) / seg, q = a0 + ((a1 - a0) * (s + 1)) / seg;
      const at = (a: number, [r, y]: P2): P3 => [Math.sin(a) * r, y, Math.cos(a) * r];
      for (let i = 0; i + 1 < profile.length; i++) {
        const lo = profile[i], hi = profile[i + 1], R = Math.max(lo[0], hi[0]);
        this.quad(mat, color, at(p, lo), at(q, lo), at(q, hi), at(p, hi),
          [[(p * R) / 2, lo[1] / 2], [(q * R) / 2, lo[1] / 2], [(q * R) / 2, hi[1] / 2], [(p * R) / 2, hi[1] / 2]]);
      }
    }
  }

  cylinder(mat: MatName, color: number, x: number, y: number, z: number, r: number, h: number, seg = 12, r2 = r): void {
    this.at(x, y, z, 0, () => this.lathe(mat, color, [[0, 0], [r, 0], [r2, h], [0, h]], seg));
  }

  /**
   * Wall in the local xy plane, facing +z, with real openings. `outline` is counter-clockwise [x, y].
   * Windows sit back in a reveal and have frames and glazing bars.
   */
  wall(mat: MatName, color: number, outline: P2[], openings: Opening[] = []): void {
    const v = (p: P2) => new THREE.Vector2(p[0], p[1]);
    const outer = outline.map(v);
    if (THREE.ShapeUtils.area(outer) < 0) outer.reverse();
    const rings = openings.map((o) => openingRing(o).map(v));
    const holes = rings.map((r) => r.slice().reverse());
    const all = [outer, ...holes].flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outer, holes))
      this.tri(mat, color, [all[i].x, all[i].y, 0], [all[j].x, all[j].y, 0], [all[k].x, all[k].y, 0]);
    openings.forEach((o, n) => this.opening(mat, color, o, rings[n]));
  }

  private opening(mat: MatName, color: number, o: Opening, ring: THREE.Vector2[]): void {
    const d = o.depth ?? 0.14, fill = o.fill ?? 'dark';
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      this.quad(mat, color, [p.x, p.y, 0], [q.x, q.y, 0], [q.x, q.y, -d], [p.x, p.y, -d]);
    });
    if (fill === 'none') return;
    const pane: MatName = fill === 'lit' ? 'window-lit' : fill === 'dark' ? 'glass' : 'plain';
    const c = fill === 'lit' ? [0xffffff, 0xffe2b8, 0xffd0a0][Math.floor(this.rand() * 3)] : fill === 'dark' ? 0x26313d : o.color ?? 0x2f4a3a;
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) {
      const uv = [ring[i], ring[j], ring[k]].map((p) => [(p.x - o.x) / o.w, (p.y - o.y) / o.h] as P2) as [P2, P2, P2];
      this.tri(pane, c, [ring[i].x, ring[i].y, -d], [ring[j].x, ring[j].y, -d], [ring[k].x, ring[k].y, -d], uv);
    }
    const f = o.frame === undefined ? 0xf1ede2 : o.frame;
    if (f !== null) {
      const t = 0.07, z = -d + 0.03, top = o.h - (o.arch ?? 0);
      const b = (x: number, y: number, w: number, h: number) => this.box('plain', f, x, y, z, w, h, 0.06, 's');
      b(o.x + t / 2, o.y, t, top); b(o.x + o.w - t / 2, o.y, t, top); b(o.x + o.w / 2, o.y, o.w, t);
      if (!o.arch) b(o.x + o.w / 2, o.y + o.h - t, o.w, t);
      const cols = o.cols ?? 2, rows = o.rows ?? 2;
      if (fill !== 'door' && fill !== 'shutter') {
        for (let i = 1; i < cols; i++) b(o.x + (o.w * i) / cols, o.y, 0.045, o.arch ? headAt(o, (o.w * i) / cols) : o.h);
        for (let i = 1; i < rows; i++) b(o.x + o.w / 2, o.y + (top * i) / rows, o.w, 0.045);
      }
    }
    const s = o.sill === undefined ? 0xcfc8b8 : o.sill;
    if (s !== null && fill !== 'door') {
      this.box('plain', s, o.x + o.w / 2, o.y - 0.09, 0.03, o.w + 0.16, 0.09, 0.14, 's');
      this.box('snow', 0xf4f8ff, o.x + o.w / 2, o.y, 0.03, o.w + 0.12, 0.05, 0.13, 'sb');
    }
    if (o.shutters !== undefined)
      for (const e of [-1, 1]) {
        const w = o.w / 2, x = o.x + o.w / 2 + e * (o.w / 2 + w / 2 + 0.03);
        this.box('plain', o.shutters, x, o.y, 0.035, w, o.h, 0.06, 's');
        for (const y of [0.18, 0.78]) this.box('metal', 0x24221f, x, o.y + o.h * y, 0.07, w * 0.92, 0.05, 0.02, 's');
      }
  }

  /** Snow lying on a flat rectangle, with slightly drawn-in edges so it does not look like a slab. */
  snow(x: number, y: number, z: number, w: number, d: number, h = 0.12): void {
    const i = Math.min(h, w / 4, d / 4), a = x - w / 2, b = x + w / 2, f = z - d / 2, g = z + d / 2, t = y + h, c = 0xf4f8ff;
    this.quad('snow', c, [a + i, t, g - i], [b - i, t, g - i], [b - i, t, f + i], [a + i, t, f + i]);
    this.quad('snow', c, [a, y, g], [b, y, g], [b - i, t, g - i], [a + i, t, g - i]);
    this.quad('snow', c, [b, y, f], [a, y, f], [a + i, t, f + i], [b - i, t, f + i]);
    this.quad('snow', c, [b, y, g], [b, y, f], [b - i, t, f + i], [b - i, t, g - i]);
    this.quad('snow', c, [a, y, f], [a, y, g], [a + i, t, g - i], [a + i, t, f + i]);
  }

  /** Gable roof, ridge along z, eaves at x = +-w/2. Snow covers it except for a strip at the eaves. */
  gableRoof(w: number, z0: number, z1: number, eave: number, ridge: number, color = 0xa5482f, over = 0.15): void {
    const s = (ridge - eave) / (w / 2), at = (x: number) => ridge - Math.abs(x) * s, e = w / 2 + over;
    for (const k of [-1, 1]) {
      const strip = (m: MatName, c: number, x0: number, x1: number, lift: number) => {
        const l0 = Math.hypot(x0, x0 * s), l1 = Math.hypot(x1, x1 * s);
        const a: P3 = [k * x1, at(x1) + lift, z1], b: P3 = [k * x1, at(x1) + lift, z0], q: P3 = [k * x0, at(x0) + lift, z0], r: P3 = [k * x0, at(x0) + lift, z1];
        const U: P2[] = [[z1 / 2, -l1 / 2], [z0 / 2, -l1 / 2], [z0 / 2, -l0 / 2], [z1 / 2, -l0 / 2]];
        if (k > 0) this.quad(m, c, a, b, q, r, [U[0], U[1], U[2], U[3]]);
        else this.quad(m, c, b, a, r, q, [U[1], U[0], U[3], U[2]]);
      };
      strip('tile', color, 0, e, 0.02);
      strip('snow', 0xf4f8ff, 0, e * 0.9, 0.12);
      // Lower edge of the snow blanket and underside of the overhang.
      const x = e * 0.9, lo = at(x) + 0.02, hi = at(x) + 0.12;
      if (k > 0) this.quad('snow', 0xf4f8ff, [x, lo, z1], [x, lo, z0], [x, hi, z0], [x, hi, z1]);
      else this.quad('snow', 0xf4f8ff, [-x, lo, z0], [-x, lo, z1], [-x, hi, z1], [-x, hi, z0]);
    }
  }

  /** Railing along a polyline of [x, y, z]. */
  railing(line: P3[], o: { h?: number; step?: number; color?: number; rails?: number; t?: number; snow?: boolean } = {}): void {
    const h = o.h ?? 1.05, col = o.color ?? 0x2c3a35, rails = o.rails ?? 3, t = o.t ?? 0.05;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / (o.step ?? 1.6)));
      for (let r = 1; r <= rails; r++) {
        const y = (h * r) / rails;
        this.bar('metal', col, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], r === rails ? t * 1.5 : t * 0.7);
      }
      if (o.snow !== false) this.bar('snow', 0xf4f8ff, [a[0], a[1] + h + 0.07, a[2]], [b[0], b[1] + h + 0.07, b[2]], t * 1.4, 0.05);
      for (let k = 0; k < n + (i + 2 === line.length ? 1 : 0); k++) {
        const f = k / n;
        this.box('metal', col, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, t, h, t, 'tb');
      }
    }
  }

  triangles(): number {
    let n = 0;
    for (const b of this.buckets.values()) n += b.p.length / 9;
    return n;
  }

  build(name: string): THREE.Group {
    const g = new THREE.Group(), mats = materials();
    g.name = name;
    for (const [k, b] of this.buckets) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      const mesh = new THREE.Mesh(geo, mats[k]);
      mesh.name = `${name}-${k}`;
      mesh.castShadow = k !== 'window-lit' && k !== 'glass';
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }
}

/** Height of an arched head above the bottom of the opening, at `x` from its left side. */
function headAt(o: Opening, x: number): number {
  const a = o.arch ?? 0, u = (x / o.w) * 2 - 1;
  return o.h - a + a * Math.sqrt(Math.max(0, 1 - u * u));
}

function openingRing(o: Opening): P2[] {
  if (!o.arch) return [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]];
  const r: P2[] = [[o.x, o.y], [o.x + o.w, o.y]], n = 10;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n;
    r.push([o.x + (o.w / 2) * (1 + Math.cos(a)), o.y + o.h - o.arch + Math.sin(a) * o.arch]);
  }
  return r;
}
