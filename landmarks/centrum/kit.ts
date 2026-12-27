// Bouwdoos voor de herkenningspunten in de binnenstad.
// Alles wordt per materiaal samengevoegd, zodat een gebouw hooguit een handvol draw calls kost.
import * as THREE from 'three';

export type MatName = 'stone' | 'brick' | 'plain' | 'roof' | 'snow' | 'metal' | 'glass' | 'window-lit';
export type P2 = [number, number];
export type P3 = [number, number, number];

// ---------- kleine deterministische ruis ----------
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- texturen (eigen werk, op canvas getekend) ----------
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, n: number) => void, srgb: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grey = (v: number) => `rgb(${v | 0},${v | 0},${v | 0})`;

function speckle(g: CanvasRenderingContext2D, n: number, count: number, r: () => number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const v = r() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    const s = 1 + r() * 5;
    g.fillRect(r() * n, r() * n, s, s);
  }
}
// natuursteen: 2.4 m tegel met blokken van 1.2 x 0.4 m
function drawAshlar(g: CanvasRenderingContext2D, n: number, bump: boolean) {
  const r = rng(7), rows = 6, bw = n / 2, bh = n / rows;
  g.fillStyle = bump ? grey(90) : grey(200); g.fillRect(0, 0, n, n);
  for (let y = 0; y < rows; y++) for (let x = -1; x < 3; x++) {
    const rr = rng(100 + y * 10 + ((x + 2) % 2));
    const v = bump ? 200 + rr() * 30 : 222 + rr() * 33;
    g.fillStyle = grey(v);
    g.fillRect(x * bw + (y % 2) * bw * 0.5 + 1.5, y * bh + 1.5, bw - 3, bh - 3);
  }
  speckle(g, n, 2600, r, bump ? 0.12 : 0.09);
}
// baksteen: 1.0 m tegel, kruisverband-achtig, 16 lagen
function drawBrick(g: CanvasRenderingContext2D, n: number, bump: boolean) {
  const r = rng(11), rows = 16, bw = n / 4.0, bh = n / rows;
  g.fillStyle = bump ? grey(70) : '#d8cfc4'; g.fillRect(0, 0, n, n);
  for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) {
    const rr = rng(500 + y * 8 + ((x + 4) % 4));
    rr();
    const v = bump ? 190 + rr() * 50 : 190 + rr() * 65;
    g.fillStyle = bump ? grey(v) : `rgb(${v | 0},${(v * (0.95 + rr() * 0.05)) | 0},${(v * (0.92 + rr() * 0.08)) | 0})`;
    g.fillRect(x * bw + (y % 2) * bw * 0.5 + 1, y * bh + 1, bw - 2, bh - 2);
  }
  speckle(g, n, 1800, r, 0.1);
}
// leien: 2 m tegel
function drawSlate(g: CanvasRenderingContext2D, n: number, bump: boolean) {
  const r = rng(13), rows = 10, bw = n / 8, bh = n / rows;
  for (let y = 0; y < rows; y++) for (let x = -1; x < 9; x++) {
    const rr = rng(900 + y * 16 + ((x + 8) % 8));
    const v = 170 + rr() * 85, px = x * bw + (y % 2) * bw * 0.5, py = y * bh;
    const gr = g.createLinearGradient(0, py, 0, py + bh);
    gr.addColorStop(0, grey(bump ? 60 : v * 0.8)); gr.addColorStop(1, grey(bump ? 230 : v));
    g.fillStyle = gr; g.fillRect(px + 0.8, py, bw - 1.6, bh - 1);
  }
  speckle(g, n, 900, r, 0.1);
}

let cache: Record<MatName, THREE.Material> | null = null;
export function materials(): Record<MatName, THREE.Material> {
  if (cache) return cache;
  const S = 512;
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const tx = (d: (g: CanvasRenderingContext2D, n: number, b: boolean) => void, metres: number) => {
    const map = canvasTex(S, (g, n) => d(g, n, false), true), bump = canvasTex(S, (g, n) => d(g, n, true), false);
    map.repeat.set(1 / metres, 1 / metres); bump.repeat.copy(map.repeat);
    return { map, bumpMap: bump };
  };
  cache = {
    stone: std({ ...tx(drawAshlar, 2.4), bumpScale: 1.2, vertexColors: true, roughness: 0.92 }),
    brick: std({ ...tx(drawBrick, 1.0), bumpScale: 0.8, vertexColors: true, roughness: 0.95 }),
    roof: std({ ...tx(drawSlate, 2.0), bumpScale: 1.0, vertexColors: true, roughness: 0.8 }),
    plain: std({ vertexColors: true, roughness: 0.75 }),
    snow: std({ color: 0xf1f5fb, roughness: 0.95 }),
    metal: std({ vertexColors: true, roughness: 0.32, metalness: 0.75 }),
    glass: std({ color: 0x1c2733, roughness: 0.12, metalness: 0.35 }),
    'window-lit': std({ color: 0x2a1c10, emissive: 0xffb45a, emissiveIntensity: 1.15, roughness: 0.4 }),
  };
  for (const [k, m] of Object.entries(cache)) m.name = k;
  return cache;
}

// ---------- openingen in een muur ----------
export type Shape = 'rect' | 'round' | 'pointed' | 'circle' | 'segment';
export interface Opening {
  x: number; y: number; w: number; h: number;      // midden onderkant, breedte, totale hoogte
  shape?: Shape;
  depth?: number;                                   // negge
  fill?: 'glass' | 'window-lit' | 'none' | 'louvre' | 'door' | 'blind';
  fillColor?: number;                               // voor louvre/door/blind
  bars?: [number, number];                          // roeden: aantal kolommen, rijen
  barColor?: number; barW?: number;
  tracery?: boolean;                                // gotische maaswerkkop
  frame?: number; frameColor?: number; frameMat?: MatName; // omlijsting: breedte
  sill?: boolean;                                   // dorpel met sneeuw
}
export function outline(o: Opening, grow = 0, seg = 7): P2[] {
  const w = o.w / 2 + grow, x = o.x, y0 = o.y - (o.shape === 'circle' ? grow : 0), top = o.y + o.h + grow;
  const s = o.shape ?? 'rect', pts: P2[] = [];
  if (s === 'rect') return [[x - w, y0], [x + w, y0], [x + w, top], [x - w, top]];
  if (s === 'circle') {
    const cy = o.y + o.h / 2, ry = o.h / 2 + grow;
    for (let i = 0; i < seg * 3; i++) { const a = (i / (seg * 3)) * Math.PI * 2; pts.push([x + Math.cos(a) * w, cy + Math.sin(a) * ry]); }
    return pts;
  }
  pts.push([x - w, y0], [x + w, y0]);
  if (s === 'round' || s === 'segment') {
    const rise = s === 'round' ? w : w * 0.3, sp = top - rise;
    for (let i = 0; i <= seg * 2; i++) { const a = (i / (seg * 2)) * Math.PI; pts.push([x + Math.cos(a) * w, sp + Math.sin(a) * rise]); }
  } else {
    // spitsboog: cirkelbogen met straal 2w vanuit de geboortepunten
    const rise = w * Math.sqrt(3), sp = top - rise;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * (Math.PI / 3); pts.push([x - w + Math.cos(a) * 2 * w, sp + Math.sin(a) * 2 * w]); }
    for (let i = seg - 1; i >= 0; i--) { const a = (i / seg) * (Math.PI / 3); pts.push([x + w - Math.cos(a) * 2 * w, sp + Math.sin(a) * 2 * w]); }
  }
  return pts;
}

interface Buf { p: number[]; n: number[]; u: number[]; c: number[] }

export class Kit {
  private bufs = new Map<MatName, Buf>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private col = new THREE.Color();
  constructor(public quality: 'low' | 'high' = 'high') {}

  get m() { return this.stack[this.stack.length - 1]; }
  /** Voer fn uit in een verschoven/gedraaid stelsel. */
  at(x: number, y: number, z: number, rotY: number, fn: () => void, scale = 1) {
    const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(scale, scale, scale));
    this.stack.push(this.m.clone().multiply(t)); fn(); this.stack.pop();
  }
  with(mat: THREE.Matrix4, fn: () => void) { this.stack.push(this.m.clone().multiply(mat)); fn(); this.stack.pop(); }

  private buf(m: MatName) { let b = this.bufs.get(m); if (!b) this.bufs.set(m, (b = { p: [], n: [], u: [], c: [] })); return b; }

  /** Driehoek; zonder uv wordt een vlakprojectie in meters gebruikt. */
  tri(mat: MatName, a: P3, b: P3, c: P3, color = 0xffffff, uv?: [P2, P2, P2], normals?: [P3, P3, P3]) {
    const B = this.buf(mat), M = this.m;
    const A = [a, b, c].map(v => new THREE.Vector3(...v).applyMatrix4(M));
    const N = new THREE.Vector3().crossVectors(A[1].clone().sub(A[0]), A[2].clone().sub(A[0]));
    if (N.lengthSq() < 1e-12) return;
    N.normalize();
    this.col.setHex(color);
    let U = uv;
    if (!U) {
      if (Math.abs(N.y) > 0.95) U = A.map(v => [v.x, v.z] as P2) as [P2, P2, P2];
      else {
        const t = new THREE.Vector3(0, 1, 0).cross(N).normalize(), s = N.clone().cross(t);
        U = A.map(v => [v.dot(t), v.dot(s)] as P2) as [P2, P2, P2];
      }
    }
    for (let i = 0; i < 3; i++) {
      B.p.push(A[i].x, A[i].y, A[i].z);
      if (normals) { const q = new THREE.Vector3(...normals[i]).transformDirection(M); B.n.push(q.x, q.y, q.z); } else B.n.push(N.x, N.y, N.z);
      B.u.push(U[i][0], U[i][1]); B.c.push(this.col.r, this.col.g, this.col.b);
    }
  }
  /** Vierhoek, tegen de klok in gezien vanaf de buitenkant. */
  quad(mat: MatName, a: P3, b: P3, c: P3, d: P3, color?: number) { this.tri(mat, a, b, c, color); this.tri(mat, a, c, d, color); }

  /** Vlakke veelhoek in het xy-vlak (normaal +z) met gaten. */
  face(mat: MatName, outer: P2[], holes: P2[][] = [], z = 0, color?: number, flip = false) {
    const area = (r: P2[]) => THREE.ShapeUtils.area(r.map(p => new THREE.Vector2(...p)));
    const o = area(outer) < 0 ? [...outer].reverse() : outer;
    const hs = holes.map(h => (area(h) > 0 ? [...h].reverse() : h));
    const all = [o, ...hs].flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(o.map(p => new THREE.Vector2(...p)), hs.map(h => h.map(p => new THREE.Vector2(...p))))) {
      const v = (q: number): P3 => [all[q][0], all[q][1], z];
      if (flip) this.tri(mat, v(i), v(k), v(j), color); else this.tri(mat, v(i), v(j), v(k), color);
    }
  }
  /** Omtrek in xy uittrekken van z0 naar z1 (z1 > z0), met voorvlak. */
  plate(mat: MatName, outer: P2[], z0: number, z1: number, color?: number, holes: P2[][] = [], back = false) {
    this.face(mat, outer, holes, z1, color); if (back) this.face(mat, outer, holes, z0, color, true);
    const area = THREE.ShapeUtils.area(outer.map(p => new THREE.Vector2(...p)));
    const ring = area < 0 ? [...outer].reverse() : outer;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; this.quad(mat, [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], color); });
    for (const h of holes) {
      const r = THREE.ShapeUtils.area(h.map(p => new THREE.Vector2(...p))) > 0 ? [...h].reverse() : h;
      r.forEach((p, i) => { const q = r[(i + 1) % r.length]; this.quad(mat, [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], color); });
    }
  }
  /** Doos met midden onderkant op x,y,z. snow = dikte van het sneeuwlaagje erop. */
  box(mat: MatName, x: number, y: number, z: number, w: number, h: number, d: number, color?: number, snow = 0) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h;
    this.quad(mat, [a, y, f], [b, y, f], [b, t, f], [a, t, f], color); this.quad(mat, [b, y, e], [a, y, e], [a, t, e], [b, t, e], color);
    this.quad(mat, [b, y, f], [b, y, e], [b, t, e], [b, t, f], color); this.quad(mat, [a, y, e], [a, y, f], [a, t, f], [a, t, e], color);
    this.quad(mat, [a, t, f], [b, t, f], [b, t, e], [a, t, e], color); this.quad(mat, [a, y, e], [b, y, e], [b, y, f], [a, y, f], color);
    if (snow > 0) this.snowBox(x, t, z, w, snow, d);
  }
  /** Sneeuwkussentje: afgeschuinde plak. */
  snowBox(x: number, y: number, z: number, w: number, h: number, d: number) {
    const i = Math.min(h * 0.8, w * 0.3, d * 0.3);
    this.loft('snow', [
      { y, pts: rect(x, z, w, d) }, { y: y + h * 0.55, pts: rect(x, z, w, d) }, { y: y + h, pts: rect(x, z, w - 2 * i, d - 2 * i) }], undefined, true);
  }
  /** Ringen (xz-plan, tegen de klok in van boven gezien met +z naar je toe) op hoogte y verbinden. */
  loft(mat: MatName, rings: { y: number; pts: P2[] }[], color?: number, capTop = false, capBottom = false) {
    for (let r = 0; r + 1 < rings.length; r++) {
      const A = rings[r], B = rings[r + 1], n = A.pts.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.quad(mat, [A.pts[i][0], A.y, A.pts[i][1]], [A.pts[j][0], A.y, A.pts[j][1]], [B.pts[j][0], B.y, B.pts[j][1]], [B.pts[i][0], B.y, B.pts[i][1]], color);
      }
    }
    if (capTop) this.cap(mat, rings[rings.length - 1].pts, rings[rings.length - 1].y, color);
    if (capBottom) this.cap(mat, rings[0].pts, rings[0].y, color, true);
  }
  cap(mat: MatName, pts: P2[], y: number, color?: number, down = false) {
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], -p[1])), [])) {
      const v = (q: number): P3 => [pts[q][0], y, pts[q][1]];
      // orientatie via normaal controleren
      const up = (pts[j][0] - pts[i][0]) * -(pts[k][1] - pts[i][1]) - -(pts[j][1] - pts[i][1]) * (pts[k][0] - pts[i][0]) > 0;
      if (up !== down) this.tri(mat, v(i), v(j), v(k), color); else this.tri(mat, v(i), v(k), v(j), color);
    }
  }
  /** Omwentelingslichaam rond x,z. profile = [straal, y]. smooth normals. */
  lathe(mat: MatName, x: number, z: number, profile: P2[], seg = 12, color?: number) {
    const nrm = profile.map((_, i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)];
      const l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as P2;
    });
    for (let s = 0; s < seg; s++) {
      const t0 = (s / seg) * Math.PI * 2, t1 = ((s + 1) / seg) * Math.PI * 2;
      const P = (i: number, t: number): P3 => [x + Math.sin(t) * profile[i][0], profile[i][1], z + Math.cos(t) * profile[i][0]];
      const N = (i: number, t: number): P3 => [Math.sin(t) * nrm[i][0], nrm[i][1], Math.cos(t) * nrm[i][0]];
      for (let i = 0; i + 1 < profile.length; i++) {
        const r = Math.max(profile[i][0], profile[i + 1][0]), u0 = t0 * r, u1 = t1 * r, v0 = profile[i][1], v1 = profile[i + 1][1];
        this.tri(mat, P(i, t0), P(i, t1), P(i + 1, t1), color, [[u0, v0], [u1, v0], [u1, v1]], [N(i, t0), N(i, t1), N(i + 1, t1)]);
        this.tri(mat, P(i, t0), P(i + 1, t1), P(i + 1, t0), color, [[u0, v0], [u1, v1], [u0, v1]], [N(i, t0), N(i + 1, t1), N(i + 1, t0)]);
      }
    }
  }
  /** Zuil met basis en kapiteel. */
  column(mat: MatName, x: number, y: number, z: number, r: number, h: number, color?: number, seg = 14) {
    this.box(mat, x, y, z, r * 2.7, r * 0.5, r * 2.7, color);
    this.lathe(mat, x, z, [[r * 1.3, y + r * 0.5], [r * 1.3, y + r * 0.8], [r, y + r], [r * 0.98, y + h * 0.35], [r * 0.84, y + h - r * 0.9], [r * 1.15, y + h - r * 0.45]], seg, color);
    this.box(mat, x, y + h - r * 0.45, z, r * 2.5, r * 0.45, r * 2.5, color);
  }

  /** Muur in het vlak z=0 (naar +z gekeerd), omtrek in xy, met openingen. */
  wall(mat: MatName, contour: P2[], openings: Opening[], color?: number) {
    this.face(mat, contour, openings.map(o => outline(o)), 0, color);
    for (const o of openings) this.opening(mat, o, color);
  }
  rectWall(mat: MatName, w: number, h: number, openings: Opening[], color?: number) {
    this.wall(mat, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], openings, color);
  }
  opening(mat: MatName, o: Opening, wallColor?: number) {
    const d = o.depth ?? 0.25, ring = outline(o), hi = this.quality === 'high';
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; this.quad(mat, [p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], -d], [p[0], p[1], -d], wallColor); });
    const fill = o.fill ?? 'glass';
    if (fill === 'glass' || fill === 'window-lit') this.face(fill, ring, [], -d);
    else if (fill === 'door' || fill === 'blind') this.face(fill === 'door' ? 'plain' : mat, ring, [], -d, o.fillColor ?? wallColor);
    else if (fill === 'louvre') {
      this.face('plain', ring, [], -d, 0x15181b);
      const top = o.shape === 'pointed' ? o.y + o.h - o.w * 0.75 : o.shape === 'round' ? o.y + o.h - o.w * 0.4 : o.y + o.h;
      const n = Math.max(3, Math.round((top - o.y) / 0.55));
      for (let i = 0; i < n; i++) { const y = o.y + (i + 0.15) * ((top - o.y) / n); this.quad('plain', [o.x - o.w / 2, y, -d * 0.35], [o.x + o.w / 2, y, -d * 0.35], [o.x + o.w / 2, y + 0.38, -d * 0.95], [o.x - o.w / 2, y + 0.38, -d * 0.95], o.fillColor ?? 0x4a4f52); }
    }
    if (o.bars && hi) {
      const [nx, ny] = o.bars, bw = o.barW ?? 0.07, c = o.barColor ?? 0xe9e6dc, zb = -d + 0.05;
      const side = o.w / 2, rise = o.shape === 'pointed' ? side * Math.sqrt(3) : o.shape === 'round' ? side : o.shape === 'segment' ? side * 0.3 : 0;
      const sp = o.y + o.h - rise;
      const topAt = (x: number) => { const dx = Math.abs(x - o.x);
        if (o.shape === 'pointed') return sp + Math.sqrt(Math.max(0, 4 * side * side - (side + dx) ** 2));
        if (o.shape === 'round') return sp + Math.sqrt(Math.max(0, side * side - dx * dx));
        return o.y + o.h - (o.shape === 'segment' ? rise * (dx / side) ** 2 : 0); };
      const strip = (x0: number, y0: number, x1: number, y1: number) => this.quad('plain', [x0, y0, zb], [x1, y0, zb], [x1, y1, zb], [x0, y1, zb], c);
      if (o.shape !== 'circle') {
        const gx = o.tracery ? sp - o.w * 0.05 : null;
        for (let i = 0; i <= nx; i++) { const x = o.x - side + (i / nx) * o.w, e = i === 0 ? bw / 2 : i === nx ? -bw / 2 : 0; strip(x + e - bw / 2, o.y, x + e + bw / 2, (i === 0 || i === nx) ? sp : gx ?? topAt(x)); }
        for (let i = 0; i <= ny; i++) { const y = o.y + (i / ny) * (sp - o.y), e = i === 0 ? bw / 2 : (i === ny && rise === 0) ? -bw / 2 : 0; strip(o.x - side, y + e - bw / 2, o.x + side, y + e + bw / 2); }
        if (o.tracery) { // spitsboogjes per vak en een cirkel in de kop
          const cw = o.w / nx;
          for (let i = 0; i < nx; i++) { const a: Opening = { x: o.x - side + (i + 0.5) * cw, y: sp - cw * 0.9, w: cw - bw, h: cw * 1.0, shape: 'pointed' };
            this.ringFace(outline(a, bw * 0.9, 4), outline(a, 0, 4), zb, c, 2); }
          const cr = side * 0.42; const ci: Opening = { x: o.x, y: sp + rise * 0.2, w: cr * 2, h: cr * 2, shape: 'circle' };
          this.ringFace(outline(ci, bw * 1.2, 5), outline(ci, 0, 5), zb, c);
        }
      }
    }
    if (o.frame) {
      const g = outline(o, o.frame), fz = 0.09, fm = o.frameMat ?? 'stone', fc = o.frameColor ?? 0xd9cfb8;
      for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; if (o.shape !== 'circle' && i === 0) continue;
        const a = ring[i], b = ring[j], A = g[i], B = g[j];
        this.quad(fm, [A[0], A[1], fz], [B[0], B[1], fz], [b[0], b[1], fz], [a[0], a[1], fz], fc);
        this.quad(fm, [A[0], A[1], 0], [B[0], B[1], 0], [B[0], B[1], fz], [A[0], A[1], fz], fc);
        this.quad(fm, [a[0], a[1], fz], [b[0], b[1], fz], [b[0], b[1], 0], [a[0], a[1], 0], fc); }
    }
    if (o.sill !== false && o.shape !== 'circle' && fill !== 'door') this.box('stone', o.x, o.y - 0.14, 0.02, o.w + 0.24, 0.14, 0.3, o.frameColor ?? 0xcfc6b2, 0.07);
  }
  /** Vlakke band tussen twee gelijke omtrekken. skip = aantal eerste segmenten overslaan. */
  ringFace(outer: P2[], inner: P2[], z: number, color: number, skip = 0, mat: MatName = 'plain') {
    for (let i = skip; i < outer.length; i++) { const j = (i + 1) % outer.length; if (skip && j === 0) continue;
      this.quad(mat, [outer[i][0], outer[i][1], z], [outer[j][0], outer[j][1], z], [inner[j][0], inner[j][1], z], [inner[i][0], inner[i][1], z], color); }
  }

  /** Dakvlak (vierhoek of driehoek, tegen de klok in van buiten) met een sneeuwdeken erop die de rand vrijlaat. */
  roofFace(pts: P3[], color = 0x4c535c, snow = 0.16, inset = 0.35) {
    const v = pts.map(p => new THREE.Vector3(...p));
    const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
    for (let i = 1; i + 1 < v.length; i++) this.tri('roof', pts[0], pts[i], pts[i + 1], color);
    if (snow <= 0) return;
    const c = v.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(v.length);
    const inn = v.map(p => { const d = c.clone().sub(p), l = d.length(); return p.clone().addScaledVector(d.normalize(), Math.min(inset * 1.4, l * 0.3)); });
    const top = inn.map(p => p.clone().addScaledVector(n, snow)), base = inn.map((p, i) => p.clone().lerp(v[i], 0.4));
    const a3 = (p: THREE.Vector3): P3 => [p.x, p.y, p.z];
    for (let i = 1; i + 1 < top.length; i++) this.tri('snow', a3(top[0]), a3(top[i]), a3(top[i + 1]));
    top.forEach((p, i) => { const j = (i + 1) % top.length; this.quad('snow', a3(base[i]), a3(base[j]), a3(top[j]), a3(p)); });
  }
  /** Zadeldak, nok langs x. gables: topgevels in dit materiaal. */
  gableRoof(x: number, y: number, z: number, len: number, wid: number, rise: number, color?: number, over = 0.3, snow = 0.16) {
    const a = x - len / 2, b = x + len / 2, w = wid / 2 + over, dy = (over * rise) / (wid / 2);
    this.roofFace([[a, y - dy, z + w], [b, y - dy, z + w], [b, y + rise, z], [a, y + rise, z]], color, snow);
    this.roofFace([[b, y - dy, z - w], [a, y - dy, z - w], [a, y + rise, z], [b, y + rise, z]], color, snow);
  }
  /** Schilddak; ridge = noklengte langs x (0 = tentdak). */
  hipRoof(x: number, y: number, z: number, w: number, d: number, rise: number, ridge: number, color?: number, over = 0.35, snow = 0.16) {
    const a = x - w / 2 - over, b = x + w / 2 + over, e = z - d / 2 - over, f = z + d / 2 + over, r = ridge / 2, t = y + rise;
    const L: P3 = [x - r, t, z], R: P3 = [x + r, t, z];
    if (ridge > 0) { this.roofFace([[a, y, f], [b, y, f], R, L], color, snow); this.roofFace([[b, y, e], [a, y, e], L, R], color, snow); }
    else { this.roofFace([[a, y, f], [b, y, f], R], color, snow); this.roofFace([[b, y, e], [a, y, e], L], color, snow); }
    this.roofFace([[b, y, f], [b, y, e], R], color, snow); this.roofFace([[a, y, e], [a, y, f], L], color, snow);
  }

  finish(name: string): THREE.Group {
    const g = new THREE.Group(); g.name = name; const M = materials();
    for (const [k, b] of this.bufs) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      const mesh = new THREE.Mesh(geo, M[k]); mesh.name = `${name}-${k}`; mesh.castShadow = k !== 'glass' && k !== 'window-lit'; mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }
}

// ---------- plattegrondjes (xz, tegen de klok in van boven met +z naar de kijker) ----------
export function rect(x: number, z: number, w: number, d: number): P2[] {
  return [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
}
/** Regelmatige n-hoek; r = straal tot het midden van een zijde. Zijde 0 kijkt naar +z. */
export function ngon(n: number, r: number, x = 0, z = 0): P2[] {
  const R = r / Math.cos(Math.PI / n), pts: P2[] = [];
  for (let i = 0; i < n; i++) { const a = ((i - 0.5) / n) * Math.PI * 2; pts.push([x + Math.sin(a) * R, z + Math.cos(a) * R]); }
  return pts;
}
