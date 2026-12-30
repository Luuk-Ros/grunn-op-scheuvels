import * as THREE from 'three';
import { ROOM_GLSL } from './facade';
import { wallLayout, trait } from './facade-traits';
import type { LightSource } from './city-light';
import type { Quality } from './quality';
import { NOISE_GLSL, WARM, shared } from './shared';

/**
 * Verlichte ramen van herkenningspunten. De bouwers leveren alleen vlakke, gele ruiten (`window-lit`); hier krijgt elke ruit een plaats en maat,
 * en tekent de shader er een kamer, een café, een kerkraam of een lampje in, met weerkaatsing van de lucht.
 * aPane = plaats in het raam (langs, omhoog) en halve maat, aRoom = toevalsgetal en soort: 0 lampje, 1 kamer, 2 etalage of café, 3 glas in lood.
 */
const enum Kind { lamp, room, shop, leaded }

const FRAG = /* glsl */ `
varying vec4 vPane; flat varying vec2 vRoom; varying vec3 vPW,vPN; uniform float uLamps,uNight; uniform vec3 uWarm,uSkyTop,uSkyHorizon;
${NOISE_GLSL}
#define SOFT(p) vnoise(p)
${ROOM_GLSL}
vec3 leaded(vec2 q,vec2 f,float S,vec3 tint){
  vec2 g=vec2(q.x+q.y*.62,q.x-q.y*.62)/.17; vec2 fg=(f.x+f.y*.62)/vec2(.17); vec2 i=floor(g),k=abs(fract(g)-.5); float near=1.-smoothstep(.25,.9,fg.x);
  float lood=smoothstep(.5-.06-fg.x,.5-.04,max(k.x,k.y))*near; float h=hash21(i+S*91.),h2=hash21(i.yx+S*33.);
  // Kleurvlakken: grote, trage banen met hier en daar een fel ruitje.
  float baan=vnoise(q*vec2(1.7,.8)+S*40.); vec3 c=mix(vec3(.95,.55,.22),vec3(1.,.78,.45),h); c=mix(c,vec3(.75,.13,.06),smoothstep(.56,.66,baan)*.75); c=mix(c,vec3(.10,.22,.50),smoothstep(.40,.30,baan)*.7); c=mix(c,vec3(.2,.5,.25),step(.94,h2)*near);
  float glow=.45+.55*vnoise(vec2(q.x*.5,q.y*.35)+S*7.); return c*tint*glow*(.8+.4*mix(.5,h2,near))*(1.-.85*lood); }
void pane(vec3 tint,out vec3 dif,out vec3 emi,out float rough){
  float lamps=clamp(uLamps,0.,1.),kind=vRoom.y; dif=vec3(.02,.022,.026); rough=.3;
  if(kind<.5){ dif=tint*.3; emi=tint*1.5*(.25+.75*lamps); return; }
  vec3 N=normalize(vec3(vPN.x,0.,vPN.z)+vec3(1e-5,0.,0.)),T=vec3(N.z,0.,-N.x),rd=normalize(vPW-cameraPosition),rt=normalize(vec3(dot(rd,T),rd.y,max(-dot(rd,N),.02)));
  vec2 q=vPane.xy,h=vPane.zw,f=max(fwidth(vPane.xy),vec2(1e-4)); float S=vRoom.x;
  if(kind>2.5){ emi=leaded(q,f,S,tint)*(.12+.75*lamps)*mix(.75,1.,uNight); rough=.45; return; }
  // Brede of hoge puien bestaan uit meer kamers en verdiepingen.
  vec2 n=vec2(max(1.,floor(h.x*2./(kind>1.5?4.4:2.7)+.5)),h.y*2.>4.4?floor(h.y*2./3.3+.5):1.); vec2 u=(q/h*.5+.5)*n,id=clamp(floor(u),vec2(0.),n-1.); h/=n; q=((u-id)*2.-1.)*h;
  vec4 r=vec4(hash22(id+S*vec2(613.,97.)),hash22(id.yx*3.1+S*vec2(41.,277.)+5.)); r.w*=.8; bool shop=kind>1.5; float dim=n.x*n.y>3.?mix(.18,1.,step(.25,hash21(id+S*19.))):1.;
  vec2 fr_=1.-smoothstep(vec2(.012),vec2(.03)+f,h-abs(q)); vec3 e=flatRoom(q,h,r);
#ifdef W_INTERIOR
  float kn=1.-smoothstep(.06,.10,max(f.x*.6,f.y)); if(kn>0.) e=mix(e,room(q,h,rt,r,S+id.x*.13,f,shop),kn);
#endif
  e*=mix(vec3(1.),tint/max(max(tint.r,tint.g),max(tint.b,.05)),.35)*dim*(.12+.88*lamps);
  vec2 wob=(hash22(floor(q/.9)+S*37.)-.5)*.03; vec3 sky=skyGlass(rt,T,N,wob,.05); float lampOn=.12+.88*lamps; emi=e*.95+sky*(1.-.65*lampOn*dim);
  emi*=mix(.6,1.,smoothstep(0.,.14,min(h.y-q.y,h.x-abs(q.x)))); if(max(n.x,n.y)>1.5) emi*=1.-.85*max(fr_.x,fr_.y);
}`;

function paneMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }); m.name = 'window-lit';
  m.onBeforeCompile = (s) => {
    for (const k of ['uLamps', 'uNight', 'uSkyTop', 'uSkyHorizon'] as const) s.uniforms[k] = shared[k]; s.uniforms.uWarm = { value: WARM.window };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPane; attribute vec2 aRoom; varying vec4 vPane; flat varying vec2 vRoom; varying vec3 vPW,vPN;')
      .replace('#include <project_vertex>', 'vPane=aPane; vRoom=aRoom; vPW=(modelMatrix*vec4(transformed,1.)).xyz; vPN=mat3(modelMatrix)*objectNormal;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`)
      .replace('#include <color_fragment>', 'vec3 pD,pE; float pR; pane(vColor.rgb,pD,pE,pR); diffuseColor.rgb=pD;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=pE;');
  };
  return m;
}
const setDefines = (m: THREE.MeshStandardMaterial, q: Quality) => { const rooms = q.detail >= 0.5; m.defines = { STANDARD: '', ...(rooms ? { W_INTERIOR: 1 } : {}) }; m.customProgramCacheKey = () => `ruit-${rooms ? 1 : 0}`; m.needsUpdate = true; };

const fr = (x: number) => x - Math.floor(x);
export class Windows {
  private material = paneMaterial();
  constructor(q: Quality) { setDefines(this.material, q); }
  setQuality(q: Quality) { setDefines(this.material, q); }

  dress(o: THREE.Object3D, groundAt: (x: number, z: number) => number, wall: THREE.Material): LightSource[] {
    const out: LightSource[] = []; o.updateWorldMatrix(true, true); const names: string[] = []; for (let p: THREE.Object3D | null = o; p; p = p.parent) names.push(p.name);
    const church = /kerk|toren|academie|synagoge/i.test(names.join(' '));
    o.traverse((c) => {
      const m = c as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material)) return;
      if (m.material === wall) { shops(m, out); return; }
      if ((m.material as THREE.Material).name === 'bulb') { bulbs(m, groundAt, out); return; }
      const mat = m.material as THREE.MeshStandardMaterial; if (mat.name !== 'window-lit' || mat === this.material || mat.alphaTest > 0 || !mat.isMeshStandardMaterial) return;
      m.geometry = this.panes(m, mat, church, groundAt, out); m.material = this.material; m.castShadow = false;
    });
    // Een plein vol etalages en lampjes mag niet overbelicht raken: een herkenningspunt kan zijn eigen licht temperen.
    const k = o.userData.licht as number | undefined; if (k !== undefined) for (const s of out) s.power *= k;
    return out;
  }

  /** Voegt aangrenzende driehoeken in één vlak samen tot een ruit en schrijft plaats en maat per hoekpunt. */
  private panes(m: THREE.Mesh, mat: THREE.MeshStandardMaterial, church: boolean, groundAt: (x: number, z: number) => number, out: LightSource[]): THREE.BufferGeometry {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, n = P.count, tris = n / 3;
    const up = Int32Array.from({ length: tris }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map<string, number>(), r = (v: number) => Math.round(v * 200);
    for (let i = 0; i < n; i++) {
      const k = `${r(P.getX(i))},${r(P.getY(i))},${r(P.getZ(i))},${Math.round(N.getX(i) * 20)},${Math.round(N.getY(i) * 20)},${Math.round(N.getZ(i) * 20)}`, t = find(Math.floor(i / 3)), was = seen.get(k);
      if (was === undefined) seen.set(k, t); else up[t] = find(was);
    }
    const box = new Map<number, [number, number, number, number]>(), along = (i: number) => { const x = N.getX(i), z = N.getZ(i), l = Math.hypot(x, z) || 1; return (P.getX(i) * z - P.getZ(i) * x) / l; };
    for (let i = 0; i < n; i++) { const t = find(Math.floor(i / 3)), a = along(i), y = P.getY(i), b = box.get(t); if (!b) box.set(t, [a, a, y, y]); else { b[0] = Math.min(b[0], a); b[1] = Math.max(b[1], a); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); } }
    const pane = new Float32Array(n * 4), room = new Float32Array(n * 2), kinds = new Map<number, [number, Kind]>(), v = new THREE.Vector3(), w = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
    for (const [t, [a0, a1, y0, y1]] of box) {
      const i = t * 3, W = a1 - a0, H = y1 - y0, ny = Math.abs(N.getY(i)), a = (a0 + a1) / 2; let kind = Kind.lamp;
      // Ook smalle ruiten in een deur en bovenlichten: anders zijn dat egaal witte vlakken. Lantaarnglas is kleiner.
      if (ny < 0.35 && ((W > 0.42 && H > 0.22) || (W > 0.24 && H > 0.7))) {
        // Midden van de ruit in de wereld: van het eerste hoekpunt opschuiven langs de muur.
        const x = N.getX(i), z = N.getZ(i), l = Math.hypot(x, z) || 1, d = a - along(i); v.set(P.getX(i) + (z / l) * d, (y0 + y1) / 2, P.getZ(i) - (x / l) * d).applyMatrix4(m.matrixWorld); w.set(x, 0, z).applyMatrix3(nm).normalize();
        const low = v.y - H / 2 - groundAt(v.x + w.x * 1.5, v.z + w.z * 1.5);
        kind = church && (H > 3.4 || H / W > 3.2) ? Kind.leaded : low < 1.7 && low > -1.5 && W > 1.25 && H > 0.5 ? Kind.shop : Kind.room;
        if (low < 4.2 && low > -1.5 && W * H > 0.7) { const size = Math.min(W * H, 9); out.push({ x: v.x + w.x * 0.8, y: Math.min(v.y, v.y - H / 2 + 1.6), z: v.z + w.z * 0.8, power: (kind === Kind.leaded ? 0.12 : 0.34) * Math.sqrt(size), reach: 5 + Math.sqrt(size) * 1.8 }); }
      }
      kinds.set(t, [fr(Math.abs(P.getX(i) * 12.9898 + y0 * 78.233 + P.getZ(i) * 37.719) * 0.137), kind]);
    }
    for (let i = 0; i < n; i++) { const t = find(Math.floor(i / 3)), [a0, a1, y0, y1] = box.get(t)!, [s, k] = kinds.get(t)!; pane.set([along(i) - (a0 + a1) / 2, P.getY(i) - (y0 + y1) / 2, (a1 - a0) / 2, (y1 - y0) / 2], i * 4); room[i * 2] = s; room[i * 2 + 1] = k; }
    if (!g.attributes.color) { const c = mat.emissive, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    g.setAttribute('aPane', new THREE.BufferAttribute(pane, 4)); g.setAttribute('aRoom', new THREE.BufferAttribute(room, 2)); g.computeBoundingSphere(); return g;
  }
}

/** Winkels in gewone gevels: dezelfde indeling als de shader maakt, dus het licht valt precies voor de etalage op straat. */
function shops(m: THREE.Mesh, out: LightSource[]) {
  const g = m.geometry, I = g.index, P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal, S = g.attributes.aSeed, T = g.attributes.aTop, L = g.attributes.aLen; if (!I || !U || !S || !T || !L) return;
  for (let t = 0; t < I.count; t += 3) {
    const a = I.getX(t), len = L.getX(a), top = T.getX(a), seed = S.getX(a); if (len <= 4 || len >= 16 || top <= 5.5 || trait(seed, 3) >= 0.2) continue;
    let left = -1, right = -1; for (let k = 0; k < 3; k++) { const i = I.getX(t + k); if (Math.abs(U.getY(i)) > 0.6) continue; if (U.getX(i) < 0.05) left = i; else if (U.getX(i) > len - 0.05) right = i; }
    if (left < 0 || right < 0 || !wallLayout(seed, top, len).shop || fr(Math.fround(seed) * 171.3) >= 0.8) continue;
    const n = Math.max(1, Math.round(len / 5)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; out.push({ x: P.getX(left) + (P.getX(right) - P.getX(left)) * f + N.getX(left) * 0.9, y: P.getY(left) + 2.1, z: P.getZ(left) + (P.getZ(right) - P.getZ(left)) * f + N.getZ(left) * 0.9, power: 1.15, reach: 9.5 }); }
  }
}

/** Feestlampjes op de pleinen: per vak van 3 m één lichtbron, sterker naarmate er meer lampjes hangen. */
function bulbs(m: THREE.Mesh, groundAt: (x: number, z: number) => number, out: LightSource[]) {
  const g = m.geometry, P = g.attributes.position, cells = new Map<string, [number, number, number, number]>(), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 24) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); const k = `${Math.round(v.x / 3)},${Math.round(v.z / 3)}`, c = cells.get(k); if (!c) cells.set(k, [v.x, v.y, v.z, 1]); else { c[0] += v.x; c[1] += v.y; c[2] += v.z; c[3]++; } }
  for (const [x, y, z, n] of cells.values()) { const h = y / n - groundAt(x / n, z / n); if (h > 0.5 && h < 9) out.push({ x: x / n, y: y / n, z: z / n, power: Math.min(1.5, 0.22 * Math.sqrt(n) * 1.4) / (1 + h * 0.08), reach: 9 }); }
}
