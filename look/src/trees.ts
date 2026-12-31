import * as THREE from 'three';
import { NOISE_GLSL, rng, shared } from './shared';
import type { Quality } from './quality';
import { BUMP_GLSL, InstanceLod, type LodLevel } from './props-kit';

export interface TreeSpot { x: number; y: number; z: number; /** hoogte in m */ h: number }
interface Limb { p: THREE.Vector3[]; r: number[]; lv: number; ph: number }
interface Twig { p: THREE.Vector3; d: THREE.Vector3; len: number; lv: number; cell: number; ph: number }
interface Style { H: number; clear: number; R: number; r0: number; limbs: number; low: number; top: number; up: number; vase: number; lean: number; kids: [number, number] }
/** Linden (eivormig), iepen (waaiervormig) en een jonge boom. */
const STYLES: Style[] = [
  { H: 13, clear: 0.27, R: 4.5, r0: 0.23, limbs: 13, low: 66, top: 22, up: 0.1, vase: 0, lean: 0.02, kids: [7, 4] },
  { H: 14.5, clear: 0.25, R: 5.8, r0: 0.29, limbs: 11, low: 48, top: 18, up: 0.05, vase: 1, lean: 0.05, kids: [8, 4] },
  { H: 12, clear: 0.3, R: 4.9, r0: 0.25, limbs: 12, low: 72, top: 26, up: 0.14, vase: 0.35, lean: 0.09, kids: [7, 4] },
  { H: 16, clear: 0.24, R: 6, r0: 0.33, limbs: 13, low: 55, top: 20, up: 0.07, vase: 0.75, lean: 0.03, kids: [8, 4] },
  { H: 9, clear: 0.27, R: 2.7, r0: 0.12, limbs: 11, low: 50, top: 18, up: 0.09, vase: 0.15, lean: 0.03, kids: [6, 3] },
];
const UP = new THREE.Vector3(0, 1, 0), GOLD = 2.39996;

function grow(st: Style, seed: number) {
  const R = rng(seed), limbs: Limb[] = [], twigs: Twig[] = [], j = (a: number) => (R() - 0.5) * 2 * a;
  const perp = (d: THREE.Vector3, az: number) => { const a = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP.clone(); a.addScaledVector(d, -a.dot(d)).normalize(); return a.applyAxisAngle(d, az); };
  /** Kronkelt met kleine knikken; bij zijtakken trekt de groei weer naar het licht. */
  const path = (s: THREE.Vector3, d: THREE.Vector3, len: number, n: number, wig: number, up: number) => { const p = [s.clone()], q = d.clone(); for (let i = 0; i < n; i++) { q.add(new THREE.Vector3(j(wig), j(wig * 0.7) + up * (0.4 + i / n), j(wig))).normalize(); p.push(p[i].clone().addScaledVector(q, len / n)); } return p; };
  const on = (p: THREE.Vector3[], t: number) => { const f = Math.min(p.length - 1.001, t * (p.length - 1)), i = Math.floor(f); return { p: p[i].clone().lerp(p[i + 1], f - i), d: p[i + 1].clone().sub(p[i]).normalize() }; };
  const twig = (p: THREE.Vector3, d: THREE.Vector3, len: number, lv: number, ph: number) => twigs.push({ p, d, len, lv, cell: Math.floor(R() * 4), ph });
  const branch = (s: THREE.Vector3, d: THREE.Vector3, len: number, r: number, lv: number, ph: number) => {
    const n = [0, 8, 5, 3][lv], p = path(s, d, len, n, [0, 0.13, 0.17, 0.2][lv], lv === 1 ? st.up : lv === 2 ? st.up * 0.8 : 0.05), end = [0, 0.22, 0.28, 0.4][lv];
    limbs.push({ p, r: p.map((_, i) => Math.max(0.0035, r * (1 - (1 - end) * Math.pow(i / n, 0.8)))), lv, ph });
    const tip = on(p, 1);
    if (lv === 3) { twig(tip.p, tip.d, 0.75 + R() * 0.5, 3, ph); for (const t of [0.3, 0.62]) { const o = on(p, t + j(0.1)); twig(o.p, o.d.clone().multiplyScalar(0.75).addScaledVector(perp(o.d, R() * 6.3), 0.7).normalize(), 0.65 + R() * 0.5, 3, ph); } return; }
    twig(tip.p, tip.d, 1 + R() * 0.4, lv, ph); const k = st.kids[lv - 1]; let az = R() * 6.3;
    for (let i = 0; i < k; i++) {
      const t = 0.2 + 0.77 * ((i + 0.5 + j(0.3)) / k), o = on(p, t); az += GOLD + j(0.5); const a = THREE.MathUtils.degToRad(34 + R() * 22), side = perp(o.d, az);
      // Zijtakken groeien liever opzij en omhoog dan recht naar beneden.
      if (side.y < -0.3) side.y *= 0.35; const dir = o.d.clone().multiplyScalar(Math.cos(a)).addScaledVector(side.normalize(), Math.sin(a)).normalize();
      const L = lv === 1 ? Math.max(0.9, len * (0.52 - 0.3 * t) * (0.8 + R() * 0.45)) : Math.max(0.55, len * (0.55 - 0.25 * t) * (0.8 + R() * 0.5));
      branch(o.p, dir, L, r * (1 - 0.72 * t) * (0.42 + R() * 0.18), lv + 1, ph + R());
    }
  };
  const lean = R() * 6.3, d0 = new THREE.Vector3(Math.cos(lean) * st.lean, 1, Math.sin(lean) * st.lean).normalize(), N = 14, tp = path(new THREE.Vector3(0, -0.25, 0), d0, st.H * 0.94, N, 0.055, 0.03);
  limbs.push({ p: tp, r: tp.map((_, i) => st.r0 * (i / N < st.clear ? 1 - (0.25 * i) / N / st.clear : 0.75 * Math.pow(1 - (i / N - st.clear) / (1.001 - st.clear), 0.85) + 0.025)), lv: 0, ph: 0 }); twig(on(tp, 1).p, on(tp, 1).d, 1.2, 1, 0);
  let az = R() * 6.3;
  for (let i = 0; i < st.limbs; i++) {
    const f = (i + 0.5 + j(0.35)) / st.limbs, t = st.clear + (1 - st.clear) * Math.max(0, f) * 0.94, o = on(tp, t); az += GOLD + j(0.35);
    const a = THREE.MathUtils.degToRad(st.low + (st.top - st.low) * f + j(7)), oval = Math.sqrt(Math.max(0.05, Math.sin(Math.PI * (0.2 + 0.76 * f)))), vase = f < 0.75 ? 0.95 : 0.95 * (1.05 - f) / 0.3;
    const reach = st.R * (oval * (1 - st.vase) + vase * st.vase) * (0.82 + R() * 0.32), len = Math.min(reach / Math.max(0.45, Math.sin(a)), st.H * 0.6);
    branch(o.p, new THREE.Vector3(Math.cos(az) * Math.sin(a), Math.cos(a), Math.sin(az) * Math.sin(a)), len, st.r0 * (1 - t * 0.75) * (0.46 + R() * 0.16), 1, R() * 6);
  }
  return { limbs, twigs, H: limbs.reduce((m, b) => Math.max(m, ...b.p.map((q) => q.y)), 0) };
}
type Skeleton = ReturnType<typeof grow>;

/** Bouwt een boom: far=false met alle takken, far=true met minder zijden en grotere twijgkaarten. */
function mesh(sk: Skeleton, far: boolean, detail: number) {
  const P: number[] = [], N: number[] = [], U: number[] = [], T: number[] = [], I: number[] = [], H = sk.H, sway = (y: number, lv: number) => Math.pow(Math.max(0, y) / H, 2) * (0.35 + 0.3 * lv);
  for (const b of sk.limbs) {
    if (far && b.lv > 2) continue; const sides = far ? [7, 4, 3][b.lv] : [12, 7, 5, 3][b.lv], step = far ? [2, 2, 2][b.lv] : 1; let u: THREE.Vector3 | undefined, len = 0, prev = -1; const idx = b.p.map((_, i) => i).filter((i) => i % step === 0 || i === b.p.length - 1);
    // De voet van de stam krijgt extra ringen voor de wortelaanzet.
    const rows = b.lv === 0 && !far ? [0, 0.12, 0.25, 0.42, 0.65, ...idx.slice(1)] : idx;
    rows.forEach((f, ri) => {
      const i = Math.min(b.p.length - 2, Math.floor(f)), q = b.p[i].clone().lerp(b.p[i + 1], f - i), r0 = b.r[i] + (b.r[i + 1] - b.r[i]) * (f - i), t = b.p[Math.min(b.p.length - 1, i + 1)].clone().sub(b.p[Math.max(0, i - (f > i ? 0 : 1))]).normalize();
      u ??= Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP.clone(); u = u.clone().addScaledVector(t, -u.dot(t)).normalize(); const w = t.clone().cross(u); if (ri) len += Math.max(0.05, q.distanceTo(new THREE.Vector3(P[prev * 3], P[prev * 3 + 1], P[prev * 3 + 2])));
      const base = P.length / 3; prev = base;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); let r = r0 * (far && b.lv === 2 ? 1.25 : 1);
        if (b.lv === 0) { const fl = Math.exp(-Math.max(0, q.y) / 0.28); r *= 1 + fl * (0.55 + 0.32 * Math.cos(a * 5 + 1.3) + 0.15 * Math.cos(a * 3)); }
        // Laagje sneeuw boven op liggende takken: echt iets dikker.
        const flat = 1 - Math.abs(t.y), lift = b.lv && n.y > 0.25 ? Math.min(0.04, r * 0.7 + 0.004) * flat * Math.min(1, (n.y - 0.25) * 1.6) : 0;
        P.push(q.x + n.x * r, q.y + n.y * r + lift, q.z + n.z * r); N.push(n.x, n.y, n.z); U.push(0.5, 0.004); T.push((k / sides) * Math.max(0.12, r0 * 6.28), len + b.ph * 7, Math.max(0.002, r0), sway(q.y, b.lv));
      }
      if (ri) { const s = sides + 1, z = base - s; for (let k = 0; k < sides; k++) I.push(z + k, z + k + 1, base + k, z + k + 1, base + k + 1, base + k); }
    });
  }
  const c = new THREE.Vector3(0, H * 0.55, 0), R = rng(9); let n3 = 0;
  for (const t of sk.twigs) {
    if (far && t.lv === 3 && n3++ % 3) continue; if (!far && t.lv === 3 && detail < 0.5 && n3++ % 3 === 2) continue;
    const L = t.len * (far ? 1.9 : 1.18), start = t.p.clone().addScaledVector(t.d, far && t.lv === 3 ? -L * 0.45 : -0.03), s = UP.clone().addScaledVector(t.d, -t.d.y); if (s.lengthSq() < 0.02) s.set(1, 0, 0); s.normalize().applyAxisAngle(t.d, (R() - 0.5) * 1.9);
    const base = P.length / 3, x = t.cell % 2, y = t.cell >> 1, n = start.clone().addScaledVector(t.d, L * 0.5).sub(c).normalize().addScaledVector(UP, 0.35).normalize(), hw = L * 0.42;
    for (const [a, b] of [[0, -1], [1, -1], [1, 1], [0, 1]]) { P.push(start.x + t.d.x * L * a + s.x * hw * b, start.y + t.d.y * L * a + s.y * hw * b, start.z + t.d.z * L * a + s.z * hw * b); N.push(n.x, n.y, n.z); U.push((x + 0.004 + a * 0.992) / 2, 0.02 + ((y + 0.004 + ((b + 1) / 2) * 0.992) / 2) * 0.98); T.push(t.ph, 0, 0, sway(start.y, t.lv) + a * 0.14); }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // Sneeuwhoopje tegen de stamvoet.
  { const base = P.length / 3, s = far ? 8 : 16, r0 = sk.limbs[0].r[0], rr = [[r0 * 1.1, 0.13], [r0 * 1.9, 0.1], [r0 * 3.1, 0.035], [r0 * 4.4, -0.03]]; rr.forEach(([r, y], i) => { for (let k = 0; k <= s; k++) { const a = (k / s) * 6.2832, w = 1 + 0.18 * Math.sin(a * 2 + 1) + 0.09 * Math.sin(a * 5); P.push(Math.cos(a) * r * (i ? w : 1), y, Math.sin(a) * r * (i ? w : 1)); const nk = [0.45, 0.3, 0.12, 0.03][i]; N.push(Math.cos(a) * nk, 1 - nk * 0.3, Math.sin(a) * nk); U.push(0.5, 0.004); T.push(0, 0, -1, 0); if (i && k < s) { const q = base + i * (s + 1) + k, z = q - s - 1; I.push(z, z + 1, q, z + 1, q + 1, q); } } }); }
  const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', P, 3); f('normal', N, 3); f('uv', U, 2); f('aT', T, 4); g.setIndex(I); g.computeBoundingSphere(); return g;
}

/** Canvas naar textuur: R = sneeuw, G = basttint, A = dekking; onder alpha 0 staat gewoon bast, dus geen witte randen. */
function toTexture(cv: HTMLCanvasElement, strip: number) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d')!.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, solid = y < strip; out[o] = solid || !src[s + 3] ? 0 : src[s]; out[o + 1] = solid || !src[s + 3] ? 128 : src[s + 1]; out[o + 2] = 0; out[o + 3] = solid ? 255 : src[s + 3]; }
  const t = new THREE.DataTexture(out, w, h); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const BARK = 'rgb(0,128,0)', SNOWC = 'rgb(255,128,0)';

/** Vier verschillende twijgen, 2x2; de steel loopt van links naar rechts, boven = sneeuwkant. */
function twigCanvas() {
  const S = 1024, C = S / 2, cv = canvas(S, S), x = cv.getContext('2d')!; x.lineCap = 'round'; x.lineJoin = 'round';
  for (let c = 0; c < 4; c++) {
    const R = rng(301 + c * 17), snow: [number, number, number, number, number][] = [], j = (a: number) => (R() - 0.5) * 2 * a; x.save(); x.beginPath(); x.rect((c % 2) * C, (c >> 1) * C, C, C); x.clip(); x.translate((c % 2) * C, (c >> 1) * C + C / 2); x.strokeStyle = x.fillStyle = BARK;
    const go = (px: number, py: number, a: number, len: number, w: number, lv: number) => {
      const n = lv === 0 ? 9 : lv === 1 ? 6 : 4; let side = R() > 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const t = i / n; a += j(0.13) - a * (lv ? 0.035 : 0.06); const qx = px + (Math.cos(a) * len) / n, qy = py + (Math.sin(a) * len) / n, lw = Math.max(1.5, w * (1 - 0.7 * t)); x.lineWidth = lw; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke();
        if (Math.cos(a) > 0.45 && R() < 0.4) snow.push([px, py, qx, qy, lw]);
        if (lv < 2 && i > 0) { side = -side; const s = lv === 0 ? 0.52 : 0.5; if (lv === 0 || R() < 0.8) go(qx, qy, a + side * (0.5 + R() * 0.35), len * s * (1.05 - 0.6 * t) * (0.7 + R() * 0.55), lw * 0.68, lv + 1); }
        else if (lv === 2 || R() < 0.4) { x.beginPath(); x.ellipse(qx + side * 2, qy, 2.7, 1.5, a, 0, 7); x.fill(); side = -side; }
        px = qx; py = qy;
      }
      x.beginPath(); x.ellipse(px, py, 3.6, 1.9, a, 0, 7); x.fill();
    };
    go(0, 0, 0, C * 0.93, 7, 0); x.strokeStyle = SNOWC; for (const [a, b, d, e, w] of snow) { x.lineWidth = Math.max(1.4, w * 0.62); x.beginPath(); x.moveTo(a, b - w * 0.45); x.lineTo(d, e - w * 0.45); x.stroke(); } x.restore();
  }
  return cv;
}
const FW = 384, FH = 448, FM = 1.13;
/** Tekent elk skelet plat op een kaart voor de verte, zodat silhouetten kloppen met de echte boom. */
function farCanvas(sks: Skeleton[], twig: HTMLCanvasElement) {
  const cv = canvas(FW * sks.length, FH), x = cv.getContext('2d')!; x.lineCap = 'round'; x.imageSmoothingQuality = 'high'; const q = canvas(128, 128), qx = q.getContext('2d')!; qx.imageSmoothingQuality = 'high';
  sks.forEach((sk, i) => {
    const k = FH / (sk.H * FM); x.save(); x.beginPath(); x.rect(i * FW, 0, FW, FH); x.clip(); x.translate(i * FW + FW / 2, FH);
    for (let c = 0; c < 4; c++) { qx.clearRect(0, 0, 128, 128); qx.drawImage(twig, (c % 2) * 512, (c >> 1) * 512, 512, 512, 0, 0, 128, 128); for (const t of sk.twigs) if (t.cell === c) { const L = t.len * 1.18 * k, l = Math.hypot(t.d.x, t.d.y); if (l < 0.15) continue; x.save(); x.translate(t.p.x * k, -t.p.y * k); x.rotate(Math.atan2(-t.d.y, t.d.x)); if (t.d.x < 0) x.scale(1, -1); x.globalAlpha = 0.6; x.drawImage(q, 0, -L * 0.42, L * l, L * 0.84); x.restore(); } }
    for (const pass of [0, 1]) for (const b of sk.limbs) { x.strokeStyle = pass ? SNOWC : BARK; for (let s = 0; s < b.p.length - 1; s++) { const a = b.p[s], c = b.p[s + 1], w = (b.r[s] + b.r[s + 1]) * k, fl = Math.abs(c.x - a.x) / (a.distanceTo(c) + 1e-4); if (pass && (fl < 0.35 || !b.lv)) continue; x.lineWidth = pass ? Math.max(0.35, w * 0.45) : Math.max(0.3, w); const o = pass ? w * 0.35 : 0; x.beginPath(); x.moveTo(a.x * k, -a.y * k - o); x.lineTo(c.x * k, -c.y * k - o); x.stroke(); } }
    x.restore();
  });
  return cv;
}

const COL = /* glsl */ `vec3 treeBark(float s){ return mix(vec3(.034,.028,.025),vec3(.092,.08,.068),s); } const vec3 treeSnow=vec3(.70,.745,.82);`;
/** 1 = doel heeft MSAA (zachte randen via dekking), 0 = harde drempel; per tekenbeurt gezet. */
const uMs = { value: 1 };
function treeMaterial(map: THREE.Texture, fade: THREE.Vector4) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide, alphaTest: 0.4 }); m.alphaToCoverage = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uFade = { value: fade }; s.uniforms.uMs = uMs; s.uniforms.uTime = shared.uTime; s.uniforms.uWind = shared.uWind; s.uniforms.uSnow = shared.uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aT; uniform float uTime; uniform vec2 uWind; uniform vec4 uFade; varying vec4 vT; varying vec3 vWP; varying float vNy; varying vec3 vWN; varying vec2 vFade; varying float vTint;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 tO=vec3(0.); mat3 tR=mat3(1.);
#ifdef USE_INSTANCING
tO=instanceMatrix[3].xyz; tR=mat3(instanceMatrix);
#endif
vT=aT; vNy=normal.y; vWN=tR*normal; vTint=fract(sin(dot(tO.xz,vec2(12.98,78.23)))*43758.5);
float gu=.6+.4*sin(uTime*.37+tO.x*.021+tO.z*.017); vec2 sw=uWind*gu*aT.w*(.045*sin(uTime*1.15+vTint*6.3+position.y*.12)+.022*sin(uTime*2.7+aT.x*3.+position.x)+.03);
transformed+=vec3(sw.x,0.,sw.y)*tR; vWP=(modelMatrix*vec4(tO+tR*transformed,1.)).xyz;
float tD=distance((modelMatrix*vec4(tO,1.)).xz,cameraPosition.xz); vFade=vec2(uFade.y>uFade.x?smoothstep(uFade.x,uFade.y,tD):1.,1.-smoothstep(uFade.z,uFade.w,tD));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uSnow,uMs; varying vec4 vT; varying vec3 vWP; varying float vNy; varying vec3 vWN; varying vec2 vFade; varying float vTint; ${NOISE_GLSL} ${BUMP_GLSL} ${COL}`)
      .replace('#include <map_fragment>', `
float tI=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(tI<1.-vFade.x||tI>=vFade.y) discard;
float tH=0.,tS=0.; bool card=vT.z==0.;
if(card){ vec4 tx=texture2D(map,vMapUv); vec2 dx=dFdx(vMapUv)*1024.,dy=dFdy(vMapUv)*1024.; float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  float sh=clamp((tx.a-.45)/max(fwidth(tx.a),.001)+.5,0.,1.), ca=mix(sh,min(1.,tx.a*(1.+lod*.2)),clamp(lod,0.,1.)); diffuseColor.a=ca; if(uMs>.5?ca<.06:tx.a*(1.+lod*.45)<.42) discard; if(uMs<.5) diffuseColor.a=1.; tS=tx.r*uSnow*.7; diffuseColor.rgb=mix(treeBark(.35+.4*vTint)*1.15,treeSnow,tS);
}else if(vT.z<0.){ diffuseColor=vec4(treeSnow,1.); tH=vnoise(vWP.xz*7.)*.01; }
else{ float w=fwidth(vT.x)+fwidth(vT.y), f=1.-smoothstep(.02,.09,w), big=smoothstep(.02,.12,vT.z);
  float r1=vnoise(vec2(vT.x*26.,vT.y*3.2)), r2=vnoise(vec2(vT.x*70.+r1*2.,vT.y*11.)), ridge=mix(.5,smoothstep(.25,.75,r1*.7+r2*.3),f);
  vec3 b=treeBark(ridge*.8+.2*vTint)*(.8+.4*vnoise(vWP.xz*1.3+vWP.y*.8)); b=mix(b,vec3(.07,.082,.05),.45*big*smoothstep(.5,.8,vnoise(vWP.xz*3.+vWP.y*1.1))); tH=ridge*.012*big*f;
  float n=vnoise(vWP.xz*9.+vWP.y*6.)*.65+vnoise(vWP.xz*31.+vWP.y*23.)*.35; tS=smoothstep(.36,.6,vNy+(n-.5)*.55);
  // Stuifsneeuw plakt aan de windkant van de stam.
  float side=dot(normalize(vWN).xz,vec2(-.85,-.5)), nn=vnoise(vec2(vT.x*18.,vT.y*5.))*.5+vnoise(vec2(vT.x*70.,vT.y*24.))*.5; tS=max(tS,big*smoothstep(.68,.9,side*.5+nn*.6-ridge*.12)*.75*(1.-smoothstep(2.,7.,vT.y))); tS*=uSnow;
  diffuseColor=vec4(mix(b,treeSnow,tS),1.); }`)
      .replace('#include <alphatest_fragment>', '').replace('#include <normal_fragment_maps>', `if(card) normal=normalize(vNormal); else normal=kitBump(normal,-vViewPosition,tH);`);
  };
  m.customProgramCacheKey = () => 'look-boom'; return m;
}
function farMaterial(map: THREE.Texture, fade: THREE.Vector4) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFade = { value: fade }; s.uniforms.uSnow = shared.uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aSpot; attribute vec3 aVar; uniform vec4 uFade; varying float vF; varying float vTint;`)
      .replace('#include <uv_vertex>', 'vMapUv=vec2((aVar.x+uv.x)/5.,uv.y); vTint=aVar.z;')
      .replace('#include <beginnormal_vertex>', 'vec3 fP=(modelMatrix*vec4(aSpot.xyz,1.)).xyz; vec2 fC=normalize(cameraPosition.xz-fP.xz+1e-4); vec3 objectNormal=normalize(vec3(fC.x,.75,fC.y));')
      .replace('#include <project_vertex>', `vec3 fW=fP+vec3(fC.y,0.,-fC.x)*position.x*aVar.y*aSpot.w; fW.y+=position.y*aSpot.w; vec4 mvPosition=viewMatrix*vec4(fW,1.);
float fD=distance(cameraPosition.xz,fP.xz); vF=smoothstep(uFade.x,uFade.y,fD); gl_Position=vF>0.?projectionMatrix*mvPosition:vec4(2.,2.,2.,1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uSnow; varying float vF,vTint; ${COL}`)
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv); diffuseColor=vec4(mix(treeBark(.1+.3*vTint),treeSnow,tx.r*uSnow*.9),min(1.,tx.a*1.15)*vF); if(diffuseColor.a<.004) discard;`);
  };
  m.customProgramCacheKey = () => 'look-boom-ver'; return m;
}

export interface TreeField { object: THREE.Object3D; update(dt: number, focus: THREE.Vector3): void; setQuality(q: Quality): void }
/** Kale winterbomen. `focus` = speler of camera (wereldcoördinaten). Verre bomen zijn samen één draw call. */
export function createTrees(list: TreeSpot[], quality: Quality): TreeField {
  const object = new THREE.Group(); object.name = 'bomen'; const sks = STYLES.map((s, i) => grow(s, 41 + i * 101)), tc = twigCanvas(), twig = toTexture(tc, 12), far = toTexture(farCanvas(sks, tc), 0);
  const fN = new THREE.Vector4(), fM = new THREE.Vector4(), fF = new THREE.Vector4(), mN = treeMaterial(twig, fN), mM = treeMaterial(twig, fM), hash = (t: TreeSpot, k: number) => { const s = Math.sin(t.x * 12.9898 + t.z * 78.233 + k * 37.7) * 43758.5453; return s - Math.floor(s); };
  const pick = list.map((t) => (t.h < 9.7 ? (hash(t, 0) < 0.7 ? 4 : 0) : Math.floor(hash(t, 0) * 4)));
  const variants: LodLevel[][] = sks.map((s) => [{ geometry: mesh(s, false, quality.detail), material: mN, from: 0, to: 0, cast: true }, { geometry: mesh(s, true, quality.detail), material: mM, from: 0, to: 0, cast: true }]);
  const lod = new InstanceLod(list.map((t, i) => ({ x: t.x, y: t.y, z: t.z, rot: hash(t, 1) * 6.283, scale: t.h / sks[pick[i]].H })), (i) => pick[i], variants, 20, 9); object.add(lod.object);
  const g = new THREE.InstancedBufferGeometry(), asp = (FW / FH) * FM * 0.5; g.setAttribute('position', new THREE.Float32BufferAttribute([-asp, 0, 0, asp, 0, 0, asp, FM, 0, -asp, FM, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new Float32Array(list.length * 4), va = new Float32Array(list.length * 3); list.forEach((t, i) => { spot.set([t.x, t.y, t.z, t.h], i * 4); va.set([pick[i], hash(t, 2) < 0.5 ? -1 : 1, hash(t, 3)], i * 3); });
  g.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spot, 4)); g.setAttribute('aVar', new THREE.InstancedBufferAttribute(va, 3)); g.instanceCount = list.length;
  const fm = farMaterial(far, fF); fm.side = THREE.DoubleSide; const farMesh = new THREE.Mesh(g, fm); farMesh.frustumCulled = false; farMesh.renderOrder = 5; farMesh.name = 'bomen-ver'; object.add(farMesh);
  // In een bos staan zes keer zoveel bomen als langs een straat. Daar gaan ze eerder over op de eenvoudige vorm, zodat er nooit meer uitgewerkte bomen staan dan op de drukste plek in de stad.
  let full = [0, 0], cap = [0, 0]; const at = new THREE.Vector3(1e9, 0, 0);
  const thin = (focus: THREE.Vector3) => {
    if (Math.hypot(focus.x - at.x, focus.z - at.z) < 2.5) return; at.copy(focus);
    const d: number[] = []; for (const t of list) { const r = Math.hypot(t.x - focus.x, t.z - focus.z); if (r < full[1]) d.push(r); }
    d.sort((p, q) => p - q);
    const a = Math.min(full[0], Math.max(6, d[cap[0]] ?? Infinity)), b = Math.min(full[1], Math.max(a + 8, d[cap[1]] ?? Infinity));
    if (a === fN.z && b === fM.z) return;
    fN.set(0, 0, a, a + 6); fM.set(a, a + 6, b, b + 14); fF.set(b, b + 14, 0, 0);
    for (const v of variants) { v[0].to = a + 6; v[1].from = a; v[1].to = b + 14; } lod.refresh();
  };
  const setQuality = (q: Quality) => {
    const a = q.name === 'high' ? 42 : q.name === 'medium' ? 26 : 7, b = q.name === 'high' ? 150 : q.name === 'medium' ? 90 : 48; fN.set(0, 0, a, a + 6); fM.set(a, a + 6, b, b + 14); fF.set(b, b + 14, 0, 0);
    full = [a, b]; cap = q.name === 'high' ? [48, 130] : q.name === 'medium' ? [34, 95] : [9, 65]; at.set(1e9, 0, 0);
    for (const v of variants) { v[0].to = a + 6; v[1].from = a; v[1].to = b + 14; } lod.object.traverse((o) => { if (!(o instanceof THREE.InstancedMesh)) return; o.onBeforeRender = (r) => { const t = r.getRenderTarget(); uMs.value = (t ? t.samples > 0 : r.getContext().getContextAttributes()?.antialias) ? 1 : 0; }; o.castShadow = q.name !== 'low' || o.material === mN; }); lod.refresh();
  };
  setQuality(quality); return { object, setQuality, update: (_dt, focus) => { thin(focus); lod.update(focus); } };
}
