import * as THREE from 'three';
import { Animator, type CharacterState } from './character-anim';
import { getBody } from './body-store';
import { B, LEN, makeBones, PLAYERS, S, SCARF_A, SCARF_B, type BodySpec, type Who } from './character-body';
import { characterMaterial } from './character-material';
import { tint } from './character-mesh';
import { QUALITY, type Quality } from './quality';
import { shared } from './shared';

export type { CharacterState } from './character-anim';
/** Kleuren als sRGB-hex; wat ontbreekt komt uit de standaardkleding. */
export interface Outfit { coat?: string; trim?: string; trousers?: string; boots?: string; hatA?: string; hatB?: string; scarfA?: string; scarfB?: string; gloves?: string; skin?: string; hair?: string; iris?: string; sock?: string; pack?: string | false; body?: Partial<BodySpec> }
export interface CharacterOptions { /** Een van de twee hoofdpersonen. */ who?: Who; seed?: number; outfit?: Outfit; quality?: Quality; /** Ademwolkjes, standaard aan. */ breath?: boolean }
export interface Character {
  object: THREE.Object3D;
  update(dt: number, state: CharacterState): void;
  /** Wereldposities van zool of ijzer, na update(). */
  feet: { left: THREE.Vector3; right: THREE.Vector3; leftDown: boolean; rightDown: boolean };
  setQuality(q: Quality): void;
  setFade?(alpha: number): void;
  stepOff(): void;
  dispose(): void;
}

export const OUTFIT = { coat: '#28364f', trim: '#1f2a41', trousers: '#5b5148', boots: '#5a3a26', sole: '#1d1916', sock: '#aba290', gloves: '#35241a', hatA: '#0f7a47', hatB: '#c9c6bb', scarfA: '#0f7a47', scarfB: '#c9c6bb', skin: '#d9a583', hair: '#5b3d26', pack: '#9a6b30', strap: '#4a2d1c', wood: '#a8743c', iris: '#5d7f8c' };
/** Kleding van de hoofdpersonen, in het groen en wit van de stad. */
const WARDROBE: Record<Who, Outfit> = {
  man: { coat: '#e4dcc6', trousers: '#4a3d30', sock: '#a89c82', hatA: '#0f6e42', hatB: '#ddd6c2', scarfA: '#0f6e42', scarfB: '#ddd6c2', gloves: '#5a3a24', hair: '#a0602c', pack: '#a8702c' },
  vrouw: { coat: '#0f5a3c', trousers: '#2b2f3d', sock: '#cfc6b0', hatA: '#e4dcc6', hatB: '#0f6e42', scarfA: '#c58a2b', scarfB: '#d9a94c', gloves: '#a86f22', pack: '#7d4a2c', hair: '#e2bb6c', skin: '#e2b08e', iris: '#5b8f79' },
};
export function palette(o: Omit<Outfit, 'body'> & { sole?: string; strap?: string; wood?: string }): THREE.Color[] {
  const c = { ...OUTFIT, ...Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'string')) } as typeof OUTFIT, p: THREE.Color[] = [], set = (i: number, v: string) => (p[i] = new THREE.Color(v));
  set(S.skin, c.skin); set(S.hair, c.hair); set(S.coat, c.coat); set(S.coat2, c.trim); set(S.trousers, c.trousers); set(S.boot, c.boots); set(S.sole, c.sole); set(S.sock, c.sock); set(S.glove, c.gloves); set(S.hatA, c.hatA); set(S.hatB, c.hatB); set(S.scarfA, c.scarfA); set(S.scarfB, c.scarfB);
  set(S.steel, '#d5dbe2'); set(S.pack, c.pack); set(S.strap, c.strap); set(S.eye, '#d9d6d0'); set(S.dark, '#140f0d'); set(S.button, '#3d2c1e'); set(S.lace, '#d8cdb8'); set(S.wood, c.wood); set(S.iris, c.iris); p[S.lips] = new THREE.Color(c.skin).lerp(new THREE.Color('#a8433f'), 0.42); return p;
}

export function createCharacter(opts: CharacterOptions = {}): Character {
  const object = new THREE.Group(); object.name = 'speler'; let q = opts.quality ?? QUALITY.high;
  const who = opts.who ?? 'man', { pack, body, ...colors } = { ...WARDROBE[who], ...opts.outfit }, spec = (): BodySpec => ({ ...PLAYERS[who], ...body, ...(pack === false ? { pack: false } : {}), detail: q.detail });
  const pal = palette({ ...colors, ...(pack ? { pack } : {}) });
  let built = getBody(spec()), mat = characterMaterial(q.detail); const { bones, roots, inverses } = makeBones(built.joints, true), skeleton = new THREE.Skeleton(bones, inverses);
  const mesh = new THREE.SkinnedMesh(tint(built, pal), mat); mesh.name = 'lichaam'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; object.add(...roots, mesh); mesh.bind(skeleton, new THREE.Matrix4());
  const anim = new Animator(bones, built.joints, { seed: opts.seed ?? 1, headScale: 1.06, rest: 'zakken' }), breath = opts.breath === false ? undefined : createBreath(); if (breath) object.add(breath.object);
  const packed = spec().pack, chains = [new Chain(bones, B.scarfA, SCARF_A, LEN.scarfA, 1, packed), new Chain(bones, B.scarfB, SCARF_B, LEN.scarfB, -1, packed)], feet = { left: new THREE.Vector3(), right: new THREE.Vector3(), leftDown: true, rightDown: true };
  // Pompon veert na
  const pv = new THREE.Vector2(), pa = new THREE.Vector2(), last = new THREE.Vector3(), lv = new THREE.Vector3(), v = new THREE.Vector3(), acc = new THREE.Vector3(), fwd = new THREE.Vector3(), wind = new THREE.Vector3(); let first = true, sp = 0, exert = 0, fade = 1;
  return {
    object, feet,
    update(dt, s) {
      anim.update(dt, s); mat.userData.uBlade.value = anim.blade; object.updateMatrixWorld(true);
      sp = THREE.MathUtils.lerp(sp, s.speed, 1 - Math.exp(-6 * dt)); const d = Math.min(dt, 0.05);
      wind.set(shared.uWind.value.x, 0, shared.uWind.value.y).applyQuaternion(object.getWorldQuaternion(QW).invert()); wind.z += sp; wind.x += s.turn * sp * 0.15;
      if (dt > 0) {
        v.setFromMatrixPosition(bones[B.head].matrixWorld); object.worldToLocal(v); if (first) { last.copy(v); lv.set(0, 0, 0); } acc.subVectors(v, last).divideScalar(dt); last.copy(v); const ax = (acc.x - lv.x) / dt, ay = (acc.y - lv.y) / dt, az = (acc.z - lv.z) / dt; lv.copy(acc);
        pv.x += (-pa.x * 190 - pv.x * 9 + THREE.MathUtils.clamp(az, -25, 25) * 2.2 + sp * 1.2 + THREE.MathUtils.clamp(ay, -25, 25) * 0.8) * d; pv.y += (-pa.y * 190 - pv.y * 9 - THREE.MathUtils.clamp(ax, -25, 25) * 2.2) * d; pa.addScaledVector(pv, d); pa.clampLength(0, 0.4); bones[B.pom].rotation.set(pa.x, 0, pa.y);
        for (const c of chains) c.update(d, wind, object, first); first = false;
        exert = THREE.MathUtils.lerp(exert, s.pushing || (s.mode === 'walk' && s.speed > 3) ? 1 : 0, 1 - Math.exp(-0.4 * dt));
        if (breath) { v.set(0, 0.025, -0.115).applyMatrix4(bones[B.head].matrixWorld); object.worldToLocal(v); fwd.set(0, -0.15, -1).transformDirection(bones[B.head].matrixWorld).applyQuaternion(QW); breath.update(d, v, fwd, exert, wind); }
      }
      feet.left.copy(anim.feet.left).applyMatrix4(object.matrixWorld); feet.right.copy(anim.feet.right).applyMatrix4(object.matrixWorld); feet.leftDown = s.grounded && anim.feet.leftDown; feet.rightDown = s.grounded && anim.feet.rightDown;
    },
    setQuality(n) { if (n.detail === q.detail) return; q = n; mesh.geometry.dispose(); built = getBody(spec()); mesh.geometry = tint(built, pal); mat.dispose(); mat = characterMaterial(q.detail, anim.blade); mat.userData.uFade.value = fade; mesh.material = mat; },
    setFade(a) { fade = THREE.MathUtils.clamp(a, 0, 1); mat.userData.uFade.value = fade; },
    stepOff() { anim.stepOff(); },
    dispose() { mesh.geometry.dispose(); mat.dispose(); skeleton.dispose(); breath?.dispose(); },
  };
}

const QW = new THREE.Quaternion(), M = new THREE.Matrix4(), MI = new THREE.Matrix4(), A = new THREE.Vector3(), C = new THREE.Vector3(), DD = new THREE.Vector3(), SD = new THREE.Vector3(), NN = new THREE.Vector3(), QC = new THREE.Quaternion();
/** Los sjaaleind: ketting van punten in het assenstelsel van de speler, met wind en botsing tegen romp en rugzak. */
class Chain {
  private p: THREE.Vector3[] = []; private o: THREE.Vector3[] = []; private rest: THREE.Vector3; private t = 0; private acc = 0;
  constructor(private bones: THREE.Bone[], private first: number, private n: number, private len: number, private side: 1 | -1, private pack: boolean) { this.rest = bones[first].position.clone(); for (let i = 0; i <= n; i++) { this.p.push(new THREE.Vector3()); this.o.push(new THREE.Vector3()); } }
  update(dt: number, air: THREE.Vector3, object: THREE.Object3D, reset: boolean) {
    const chest = this.bones[B.chest], { p, o, len, side } = this; M.copy(object.matrixWorld).invert().multiply(chest.matrixWorld); MI.copy(M).invert();
    // Rust van het bot minus rust van de borst
    A.copy(this.rest).sub(REST_CHEST).applyMatrix4(M); if (reset) for (let i = 0; i <= this.n; i++) { p[i].copy(A); p[i].y -= i * len; C.copy(p[i]).applyMatrix4(MI); C.z = side > 0 ? this.back(C.x, C.y + REST_CHEST.y) : -this.front(C.x, C.y + REST_CHEST.y); if (i) p[i].copy(C.applyMatrix4(M)); o[i].copy(p[i]); }
    this.acc += dt; let guard = 0; const h = 1 / 90;
    while (this.acc >= h && guard++ < 5) {
      this.acc -= h; this.t += h; const t = this.t, w = Math.hypot(air.x, air.z);
      for (let i = 1; i <= this.n; i++) {
        C.subVectors(p[i], o[i]); o[i].copy(p[i]); const k = i / this.n, vx = C.x / h, vy = C.y / h, vz = C.z / h;
        // Luwte vlak achter de rug, wapperen verder naar buiten
        const lee = 0.35 + 0.65 * k, dr = 0.9 + 0.32 * w, fl = Math.min(w, 9) * 1.15 * k, ax = (air.x * lee + Math.sin(t * 8.3 - i * 1.25 + side) * fl * 0.55 + Math.sin(t * 3.1 - i * 0.7) * fl * 0.5 - vx) * dr, ay = (Math.sin(t * 10.7 - i * 1.5) * fl * 0.55 + w * 0.12 * k - vy) * dr, az = (air.z * lee * (side > 0 ? 1 : 0.5) + Math.sin(t * 6.1 - i * 0.9) * fl * 0.3 - vz) * dr;
        p[i].x += C.x * 0.995 + ax * h * h; p[i].y += C.y * 0.995 + (ay - 9.81) * h * h; p[i].z += C.z * 0.995 + az * h * h;
      }
      for (let it = 0; it < 5; it++) {
        p[0].copy(A); for (let i = 0; i < this.n; i++) { DD.subVectors(p[i + 1], p[i]); const l = DD.length() || 1, e = (l - len) / l; if (i === 0) p[1].addScaledVector(DD, -e); else { p[i].addScaledVector(DD, e * 0.5); p[i + 1].addScaledVector(DD, -e * 0.5); } }
        // Buigweerstand: opvolgende schakels niet te scherp knikken
        for (let i = 0; i < this.n - 1; i++) { DD.subVectors(p[i + 2], p[i]); const l = DD.length() || 1, mn = len * 1.72; if (l < mn) { const e = (mn - l) / l * 0.5; if (i > 0) p[i].addScaledVector(DD, -e); p[i + 2].addScaledVector(DD, e); } }
        for (let i = 1; i <= this.n; i++) { C.copy(p[i]).applyMatrix4(MI); const y = C.y + REST_CHEST.y, x = C.x, lim = side > 0 ? this.back(x, y) : -this.front(x, y); if (side > 0 ? C.z < lim : C.z > lim) { C.z = lim; C.applyMatrix4(M); o[i].add(DD.subVectors(C, p[i])); p[i].copy(C); o[i].lerp(p[i], 0.15); } }
      }
    }
    SD.set(1, 0, 0).transformDirection(M);
    for (let i = 0; i < this.n; i++) {
      const b = this.bones[this.first + i]; b.position.copy(p[i]); DD.subVectors(p[i], p[i + 1]).normalize(); const tw = Math.sin(this.t * 5.3 - i * 0.8) * 0.05 * Math.min(6, Math.hypot(air.x, air.z)) * (i / this.n);
      C.copy(SD).addScaledVector(DD, -SD.dot(DD)).normalize(); NN.crossVectors(C, DD); C.addScaledVector(NN, tw).normalize(); NN.crossVectors(C, DD); M2.makeBasis(C, DD, NN); QC.setFromRotationMatrix(M2); b.quaternion.copy(QC);
    }
  }
  /** Diepte (z t.o.v. de borst) van rug plus rugzak. */
  private back(x: number, y: number) { const s = Math.sqrt(Math.max(0, 1 - (x / 0.2) ** 2)); let z = 0.135 * s + 0.012; if (y > 1.4) z = 0.115; if (this.pack && Math.abs(x) < 0.15 && y > 1.09 && y < 1.5) z = Math.max(z, 0.268 - 0.1 * THREE.MathUtils.smoothstep(y, 1.44, 1.5) - 0.03 * THREE.MathUtils.smoothstep(Math.abs(x), 0.09, 0.15)); if (y < 1.0) z += (1 - y) * 0.05; return z - 0.005; }
  private front(x: number, y: number) { const s = Math.sqrt(Math.max(0, 1 - (x / 0.2) ** 2)); return (y > 1.38 ? 0.118 : 0.132) * s + 0.018 + (y < 1.05 ? (1.05 - y) * 0.08 : 0); }
}
const M2 = new THREE.Matrix4(), REST_CHEST = new THREE.Vector3(0, 1.23, 0.015);

/** Ademwolkjes; ook los te gebruiken. Posities in het assenstelsel van de ouder. */
export function createBreath(count = 14) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), al = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2); at.setUsage(THREE.DynamicDrawUsage); al.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', at); g.setAttribute('aFade', al); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uCol: shared.uSkyHorizon }, vertexShader: `attribute vec4 aPos; attribute vec2 aFade; varying vec2 vP,vF; void main(){ vP=position.xy; vF=aFade; vec4 p=modelViewMatrix*vec4(aPos.xyz,1.); p.xy+=position.xy*aPos.w; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vP,vF; void main(){ float a=atan(vP.y,vP.x),r=length(vP)*(1.+.07*sin(a*3.+vF.y)+.04*sin(a*5.-vF.y*2.)); gl_FragColor=vec4(mix(uCol,vec3(.75,.8,.9),.55),vF.x*pow(max(0.,1.-r),1.6)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'adem';
  const P = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, life: 1 })); let t = 0, next = 0, k = 0;
  return {
    object: mesh, dispose() { g.dispose(); m.dispose(); },
    update(dt: number, mouth: THREE.Vector3, dir: THREE.Vector3, exertion: number, air: THREE.Vector3) {
      t += dt; const T = 3.4 - 1.7 * exertion, on = t % T < T * 0.3; next -= dt;
      if (on && next <= 0) { const q = P[k++ % count]; next = (T * 0.3) / 5; q.p.copy(mouth); q.v.copy(dir).multiplyScalar(0.55 + 0.3 * exertion).addScaledVector(air, 0.25); q.v.y += 0.05; q.age = 0; q.life = 0.9 + 0.5 * Math.random(); }
      P.forEach((q, i) => { q.age += dt; const f = q.age / q.life; q.v.lerp(air, 1 - Math.exp(-2.4 * dt)); q.p.addScaledVector(q.v, dt); q.p.y += 0.12 * dt; at.setXYZW(i, q.p.x, q.p.y, q.p.z, f < 1 ? 0.03 + 0.13 * f : 0); al.setXY(i, f < 1 ? 0.2 * Math.min(1, f * 7) * (1 - f) ** 1.5 : 0, i * 2.4); }); at.needsUpdate = al.needsUpdate = true;
    },
  };
}
