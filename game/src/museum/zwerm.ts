// The swarm: gilded scales that fly from one shape to the next. Everything moves on the graphics card.
import * as THREE from 'three';
import type { Quality } from '../contract';
import { HUB } from './plan';
import { random } from './textures';

type V3 = [number, number, number];
/** A limb: from a (radius ra) to b (radius rb), flattened in z by `flat`. */
interface Limb { a: V3; b: V3; ra: number; rb: number; flat?: number; share?: number }
const limb = (a: V3, b: V3, ra: number, rb = ra, flat = 1, share = 1): Limb => ({ a, b, ra, rb, flat, share });

/** Spreads n points evenly over the outside of the limbs, leaving out what lies inside another limb. */
function skin(limbs: Limb[], n: number, seed: number): { p: Float32Array; n: Float32Array } {
  const r = random(seed), out = new Float32Array(n * 3), nor = new Float32Array(n * 3), len = limbs.map((l) => Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2])), area = limbs.map((l, i) => (len[i] + l.ra + l.rb) * (l.ra + l.rb + 0.05) * (l.share ?? 1)), sum = area.reduce((s, a) => s + a, 0);
  const A = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Vector3();
  const inside = (l: Limb) => { A.set(...l.a); D.set(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]); const t = THREE.MathUtils.clamp(Q.copy(P).sub(A).dot(D) / Math.max(1e-6, D.lengthSq()), 0, 1); Q.copy(P).sub(A).addScaledVector(D, -t); Q.z /= l.flat ?? 1; return Q.length() < (l.ra + (l.rb - l.ra) * t) * 0.93; };
  for (let i = 0; i < n; ) {
    let k = 0, s = r() * sum; while (k < limbs.length - 1 && (s -= area[k]) > 0) k++; const l = limbs[k];
    A.set(...l.a); D.set(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]).normalize(); U.set(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0).cross(D).normalize(); W.crossVectors(D, U);
    const whole = len[k] + l.ra + l.rb, h = r() * whole - l.ra, a = r() * 6.2832; let rad: number, at: number; // round caps at both ends
    if (h < 0) { at = h; rad = Math.sqrt(Math.max(0, l.ra ** 2 - h * h)); } else if (h > len[k]) { at = h; rad = Math.sqrt(Math.max(0, l.rb ** 2 - (h - len[k]) ** 2)); } else { at = h; rad = l.ra + ((l.rb - l.ra) * h) / Math.max(1e-6, len[k]); }
    N.copy(U).multiplyScalar(Math.cos(a) * rad).addScaledVector(W, Math.sin(a) * rad); if (h < 0) N.addScaledVector(D, h); else if (h > len[k]) N.addScaledVector(D, h - len[k]); P.copy(A).addScaledVector(D, Math.min(len[k], Math.max(0, at))); N.z *= l.flat ?? 1; P.add(N); N.normalize();
    if (limbs.some((o, j) => j !== k && inside(o))) continue; out.set([P.x, P.y, P.z], i * 3); nor.set([N.x, N.y, N.z], i * 3); i++;
  }
  return { p: out, n: nor };
}

/** The Martini tower as square storeys that get narrower, an open lantern and the spire. */
function tower(n: number): { p: Float32Array; n: Float32Array } {
  const r = random(21), p = new Float32Array(n * 3), nor = new Float32Array(n * 3), storeys: [number, number, number, number][] = [[0, 3.4, 1.22, 1.2], [3.4, 5.6, 1.06, 1.04], [5.6, 6.9, 0.82, 0.8], [6.9, 7.9, 0.5, 0.48], [7.9, 8.5, 0.56, 0.2], [8.5, 9.5, 0.17, 0.02]], w = storeys.map(([a, b, h]) => (b - a) * h + 0.2), sum = w.reduce((s, a) => s + a, 0);
  for (let i = 0; i < n; i++) {
    let k = 0, s = r() * sum; while (k < storeys.length - 1 && (s -= w[k]) > 0) k++; const [y0, y1, a, b] = storeys[k]; let t = r(), u = r() * 2 - 1;
    // A third goes to the balustrades and a third to the edges and tall windows, so you can read the architecture.
    const q = r(); let out = 0; if (q < 0.3) { t = 0.985 + r() * 0.03; out = k < 3 ? 0.1 : 0.04; } else if (q < 0.62) u = Math.sign(u) * (0.94 + r() * 0.06); else if (q < 0.86 && k < 3) { u = (r() < 0.5 ? -1 : 1) * (0.42 + (r() < 0.5 ? -0.17 : 0.17)); t = 0.16 + t * 0.66; }
    const h = a + (b - a) * Math.min(1, t) + out, f = Math.floor(r() * 4), c = Math.cos((f * Math.PI) / 2), d = Math.sin((f * Math.PI) / 2); p.set([u * h * c + h * d, y0 + (y1 - y0) * t, -u * h * d + h * c], i * 3); nor.set([d, 0.05, c], i * 3);
  }
  return { p, n: nor };
}

/** A star with five points, thick in the middle, on one of its tips' sides. */
function star(n: number): { p: Float32Array; n: Float32Array } {
  const r = random(33), p = new Float32Array(n * 3), nor = new Float32Array(n * 3), tip = (i: number) => { const a = (i * Math.PI) / 5, q = i % 2 ? 1.95 : 4.7; return new THREE.Vector3(Math.sin(a) * q, 4.5 + Math.cos(a) * q, 0); }, A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const k = Math.floor(r() * 10), side = r() < 0.5 ? 1 : -1, a = tip(k), b = tip(k + 1), m = new THREE.Vector3(0, 4.5, side * 1.25); let u = Math.sqrt(r()), v = r(); if (r() < 0.3) v = r() < 0.5 ? r() * 0.04 : 1 - r() * 0.04; else if (r() < 0.2) u = 1 - r() * 0.03;
    A.subVectors(a, m); B.subVectors(b, m); N.crossVectors(A, B).normalize(); if (N.z * side < 0) N.negate(); const x = m.addScaledVector(A, u * (1 - v)).addScaledVector(B, u * v); p.set([x.x, x.y, x.z], i * 3); nor.set([N.x, N.y, N.z], i * 3);
  }
  return { p, n: nor };
}
/** A rocket the way children draw it, on its own fire. */
const rocket: Limb[] = [
  limb([0, 3.0, 0], [0, 4.9, 0], 0.85, 1.32), limb([0, 4.9, 0], [0, 6.7, 0], 1.32, 1.0), limb([0, 6.7, 0], [0, 8.9, 0], 1.0, 0.08), limb([0, 8.9, 0], [0, 9.6, 0], 0.06, 0.04, 1, 2), limb([0, 2.55, 0], [0, 2.95, 0], 0.62, 0.78),
  ...[0, 1, 2, 3].flatMap((i): Limb[] => { const c = Math.cos((i * Math.PI) / 2 + 0.4), s = Math.sin((i * Math.PI) / 2 + 0.4); return [limb([c * 1.0, 4.4, s * 1.0], [c * 2.1, 2.7, s * 2.1], 0.2, 0.17, 1, 2), limb([c * 2.1, 2.7, s * 2.1], [c * 2.25, 1.55, s * 2.25], 0.17, 0.12, 1, 2), limb([c * 0.95, 3.4, s * 0.95], [c * 2.1, 2.3, s * 2.1], 0.14, 0.12, 1, 2)]; }),
  limb([0, 5.7, 1.05], [0, 5.7, 1.3], 0.42, 0.42, 1, 2), limb([0, 1.9, 0], [0, 0.2, 0], 0.5, 0.05), limb([0.35, 1.7, 0.2], [0.6, 0.7, 0.3], 0.2, 0.04), limb([-0.35, 1.7, -0.2], [-0.6, 0.6, -0.3], 0.2, 0.04),
];
/** A saxophone, the first instrument he learned to play. */
const sax: Limb[] = (() => {
  const way: V3[] = [[-2.75, 7.7, 0], [-2.2, 8.25, 0], [-1.45, 8.45, 0], [-0.95, 8.1, 0], [-0.75, 7.4, 0], [-0.55, 5.9, 0], [-0.35, 4.3, 0], [-0.1, 2.6, 0], [0.25, 1.5, 0], [0.95, 0.95, 0], [1.75, 1.25, 0], [2.2, 2.1, 0], [2.4, 3.2, 0], [2.6, 4.3, 0]], wide = [0.1, 0.13, 0.16, 0.2, 0.24, 0.32, 0.41, 0.52, 0.6, 0.66, 0.7, 0.76, 0.88, 1.3];
  const l = way.slice(1).map((b, i) => limb(way[i], b, wide[i], wide[i + 1])); l.push(limb([-3.15, 7.45, 0], [-2.75, 7.7, 0], 0.17, 0.14, 1, 2));
  for (let i = 0; i < 9; i++) { const y = 6.9 - i * 0.56, x = -0.72 + (6.9 - y) * 0.125; l.push(limb([x, y, 0.3 + i * 0.03], [x, y, 0.45 + i * 0.03], 0.2, 0.2, 1, 1.6)); } l.push(limb([-0.3, 6.6, 0.42], [0.35, 2.6, 0.66], 0.05, 0.05, 1, 3), limb([0.35, 3.2, 0], [1.75, 3.4, 0], 0.07, 0.07, 1, 2)); return l;
})();

const HOLD = 9, FLY = 4.2;
export class Swarm {
  readonly object: THREE.Mesh;
  private readonly u = { uA: { value: 0 }, uB: { value: 1 }, uMix: { value: 0 }, uT: { value: 0 }, uTurn: { value: 0 }, uWho: { value: new THREE.Vector3(0, -99, 0) }, uStir: { value: 0 } };
  private clock = 0; private readonly order = [0, 1, 2, 0, 3, 4]; private readonly seen = new THREE.Vector3(); private turn = 0;

  constructor(quality: Quality) {
    const n = quality === 'low' ? 1700 : 3200, r = random(5), g = new THREE.InstancedBufferGeometry();
    // A slightly folded scale, so that it always catches a lamp somewhere.
    const s = quality === 'low' ? 0.125 : 0.1, P = [0, s * 1.3, 0, -s * 0.8, 0, -s * 0.34, 0, -s * 1.3, 0, s * 0.8, 0, -s * 0.34], a = new THREE.Vector3(-s * 0.8, 0, -s * 0.34).cross(new THREE.Vector3(0, s, 0)).normalize(), k = a.z < 0 ? -1 : 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute([...P.slice(0, 9), ...P.slice(0, 3), ...P.slice(6, 9), ...P.slice(9, 12)], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([a.x * k, 0, a.z * k, a.x * k, 0, a.z * k, a.x * k, 0, a.z * k, -a.x * k, 0, a.z * k, -a.x * k, 0, a.z * k, -a.x * k, 0, a.z * k], 3)); g.instanceCount = n;
    // Resting shape: a slow whirl below the ceiling, seen from underneath as a flower of rings.
    const cloud = new Float32Array(n * 3), up = new Float32Array(n * 3), seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const t = i / n, q = 1.2 + 7.2 * Math.sqrt(t), b = i * 2.39996; cloud.set([Math.cos(b) * q, 7.6 + 1.5 * Math.sin(q * 1.35) + 0.5 * Math.sin(b * 5), Math.sin(b) * q], i * 3); up.set([Math.cos(b) * 0.4, -1, Math.sin(b) * 0.4], i * 3); seed.set([r(), r()], i * 2); }
    const lift = (o: { p: Float32Array; n: Float32Array }, size: number, y: number) => { for (let i = 0; i < n; i++) { o.p[i * 3] *= size; o.p[i * 3 + 1] = o.p[i * 3 + 1] * size + y; o.p[i * 3 + 2] *= size; } return o; };
    const shapes = [{ p: cloud, n: up }, lift(star(n), 0.98, 2.7), lift(skin(rocket, n, 31), 0.98, 2.5), lift(skin(sax, n, 41), 1.0, 2.6), lift(tower(n), 0.98, 2.6)];
    // Vertices can carry few attributes on phones, so shapes lie in one texture: a row for every place and every direction.
    const W = 128, rows = Math.ceil(n / W), tex = new Float32Array(W * rows * 10 * 4); shapes.forEach((o, j) => { for (let i = 0; i < n; i++) { tex.set([o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2], 0], (j * 2 * rows * W + i) * 4); tex.set([o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2], 0], ((j * 2 + 1) * rows * W + i) * 4); } });
    const map = new THREE.DataTexture(tex, W, rows * 10, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 2)); g.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
    const m = new THREE.MeshStandardMaterial({ color: '#f0b440', metalness: 1, roughness: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.9, emissive: '#7a3d08', emissiveIntensity: 0.35 });
    m.onBeforeCompile = (o) => {
      Object.assign(o.uniforms, this.u, { uMap: { value: map } });
      o.vertexShader = o.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aSeed; attribute float aId; uniform highp sampler2D uMap; uniform float uA,uB,uMix,uT,uTurn,uStir; uniform vec3 uWho;
        vec3 swarmAt(float shape,float part){ int i=int(aId+.5),j=int(shape*2.+part+.5)*${rows}; return texelFetch(uMap,ivec2(i%${W},i/${W}+j),0).xyz; }
        vec3 turned(vec3 p,float shape){ float a=shape<.5?uT*.07:uTurn; float c=cos(a),s=sin(a); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }
        vec3 gPlace; mat3 gFrame;
        void fly(){
          float e=clamp(uMix*1.75-aSeed.x*.75,0.,1.); float k=e*e*(3.-2.*e),air=4.*e*(1.-e);
          vec3 a=turned(swarmAt(uA,0.),uA),b=turned(swarmAt(uB,0.),uB); vec3 p=mix(a,b,k); float t=uT*(.6+aSeed.y);
          p+=air*vec3(sin(t*1.7+aSeed.x*40.+p.y*.5),.6*sin(t*1.3+aSeed.y*30.)+.5,cos(t*1.5+aSeed.y*50.+p.y*.4))*1.15; p+=.035*vec3(sin(t*2.+aSeed.x*60.),sin(t*2.3+aSeed.y*70.),cos(t*1.9+aSeed.x*80.));
          // Whoever walks underneath pushes them up and aside.
          vec3 d=p-uWho; float r=length(d*vec3(1.,.55,1.)),push=smoothstep(3.1,.4,r); p+=normalize(d+vec3(.001,.6,0.))*push*(1.5+uStir); p.y=max(p.y,.4);
          vec3 n=normalize(mix(turned(swarmAt(uA,1.),uA),turned(swarmAt(uB,1.),uB),k)+.001); float w=(air*3.+push*2.5+.16)*1.; n=normalize(n+w*vec3(sin(t*3.1+aSeed.x*90.),cos(t*2.7+aSeed.y*80.),sin(t*3.7+aSeed.y*60.))*.6);
          vec3 x=normalize(cross(vec3(.02,1.,.03),n)),y=cross(n,x); float s=aSeed.y*1.2-.6+air*t; gFrame=mat3(x*cos(s)+y*sin(s),y*cos(s)-x*sin(s),n); gPlace=p; }`)
        .replace('#include <beginnormal_vertex>', 'fly(); vec3 objectNormal=gFrame*normal;').replace('#include <begin_vertex>', 'vec3 transformed=gFrame*(position*(.75+.6*aSeed.x))+gPlace;');
    };
    this.object = new THREE.Mesh(g, m); this.object.name = 'zwerm'; this.object.frustumCulled = false; this.object.position.set(HUB[0], 0, HUB[1]); this.texture = map;
  }
  private readonly texture: THREE.Texture;
  /** p: the player in the local metres of the halls. Jumps to the middle of a shape with `at`, for pictures. */
  update(dt: number, p: THREE.Vector3, at?: number) {
    this.clock += dt; const round = HOLD + FLY; if (at !== undefined) this.clock = at * round + HOLD * 0.5; const i = Math.floor(this.clock / round) % this.order.length, t = this.clock % round, u = this.u;
    u.uA.value = this.order[i]; u.uB.value = this.order[(i + 1) % this.order.length]; u.uMix.value = Math.max(0, (t - HOLD) / FLY); u.uT.value += dt;
    // The shapes turn to and fro, so that they show their side longest to whoever comes in.
    this.turn += dt; u.uTurn.value = 0.55 * Math.sin(this.turn * 0.23) + 0.25; const v = dt > 0 ? this.seen.distanceTo(p) / dt : 0; this.seen.copy(p); u.uStir.value += (Math.min(1.6, v * 0.25) - u.uStir.value) * Math.min(1, dt * 3);
    const w = u.uWho.value; w.lerp(new THREE.Vector3(p.x - HUB[0], p.y + 1.4, p.z - HUB[1]), at === undefined ? Math.min(1, dt * 5) : 1);
  }
  dispose() { this.object.geometry.dispose(); (this.object.material as THREE.Material).dispose(); this.texture.dispose(); }
}
