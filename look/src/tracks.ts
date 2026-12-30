import * as THREE from 'three';
import { shared } from './shared';
import { ContactShadows } from './contact';
import { inject } from './snow';
import type { Quality } from './quality';

const CUTS = 3600, PRINTS = 420, SPRAY = 900;
type Foot = { on: boolean; from: THREE.Vector3; last: THREE.Vector3; slot: number; run: number; dir: THREE.Vector2 };

function quads(n: number, attrs: Record<string, number>) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.instanceCount = 0;
  for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  return g;
}
/** Alleen de gewijzigde plek naar de videokaart; meerdere plekken per beeld worden losse stukjes. */
function touch(g: THREE.BufferGeometry, name: string, i: number, v: number[]) { const a = g.getAttribute(name) as THREE.InstancedBufferAttribute; a.array.set(v, i * a.itemSize); a.addUpdateRange(i * a.itemSize, a.itemSize); a.needsUpdate = true; }

/** Verse schaatssneden, voetstappen en opspattend ijs: 3 draw calls, alles in ringbuffers. */
export class Tracks {
  readonly object = new THREE.Group();
  private cuts: THREE.Mesh; private prints: THREE.Mesh; private spr: THREE.Points;
  private cutHead = 0; private printHead = 0; private sprHead = 0; private uHead = { value: 0 }; private uPrintHead = { value: 0 }; private uPx = { value: 0.002 }; private uPt = { value: 800 };
  private feet: Foot[] = [0, 1].map(() => ({ on: false, from: new THREE.Vector3(), last: new THREE.Vector3(), slot: -1, run: 0, dir: new THREE.Vector2() }));
  private contact = new ContactShadows(3); private heading = new THREE.Vector2(0, -1); private mid = new THREE.Vector3(NaN, 0, 0); private mode = '';

  constructor(q?: Quality) {
    this.object.name = 'sporen'; const buf = new THREE.Vector2();
    const cutGeo = quads(CUTS, { aA: 4, aB: 4 });
    const cutMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    cutMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uPx: this.uPx, uHead: this.uHead });
      // Lijn blijft minstens ~1 beeldpunt breed en wordt dan doorzichtiger, zo flikkert hij niet.
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aA,aB; uniform float uPx,uHead; varying vec4 vCut; varying float vFade;`)
        .replace('#include <begin_vertex>', `vec2 A=aA.xz,B=aB.xy; vec2 d=B-A; float L=max(length(d),1e-4); d/=L; vec2 n=vec2(d.y,-d.x); float t=position.z*.5+.5;
          vec3 c=vec3(mix(A.x,B.x,t),aA.y+.004,mix(A.y,B.y,t)); vec3 toC=cameraPosition-c; float D=length(toC); vec2 hv=normalize(toC.xz+1e-5);
          float px=uPx*D*mix(1.,D/max(toC.y,.1),abs(dot(n,hv))); float wd=.030; float W=max(wd,px*1.3); 
          vec3 transformed=c+vec3(n.x,0.,n.y)*position.x*W; vCut=vec4(position.x*W/wd,aA.w+t*L,W/wd,t); float age=mod(uHead-float(gl_InstanceID)+${CUTS}.,${CUTS}.)/${CUTS}.;
          vFade=mix(aB.z,aB.w,t)*(1.-smoothstep(.75,.98,age))*(.62+.38*exp(-age*22.));`);
      inject(sh, {}, /* glsl */ `
        float x=vCut.x; float g1=texture2D(uNoise,vec2(vCut.y/.9,x*.05)).b,g2=texture2D(uNoise,vec2(vCut.y/.13,x*.21+.4)).b;
        float wide=max(vCut.z,1.); float core=1.-smoothstep(.06,.08+.24*wide,abs(x+(g1-.5)*.10)); float px2=(abs(x)-.34)/.30; float powder=exp(-px2*px2)*smoothstep(.38,.85,g1*.6+g2*.4);
        float a=mix(max(core*.92,powder*.5)*(.72+.5*g1),.42/wide*(1.-smoothstep(.55,1.,abs(x)/wide)),smoothstep(1.,2.6,wide));
        diffuseColor=vec4(vec3(.86,.92,.98),clamp(a*vFade,0.,1.)); snGlint=.8*glints(W,V,dist);`, { pars: 'varying vec4 vCut; varying float vFade;' });
    };
    cutMat.customProgramCacheKey = () => 'look-sneden';
    this.cuts = new THREE.Mesh(cutGeo, cutMat);

    const pGeo = quads(PRINTS, { aP: 4, aQ: 4 });
    const pMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    pMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uHead: this.uPrintHead });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP,aQ; uniform float uHead; varying vec4 vPr; varying float vFade; varying vec2 vDir;')
        .replace('#include <begin_vertex>', `vec2 f=aQ.xy,s=vec2(f.y,-f.x); vec2 l=vec2(position.x*.13,position.z*.225); vec2 o=s*l.x+f*l.y;
          vec3 transformed=vec3(aP.x+o.x,aP.y+.012,aP.z+o.y); vPr=vec4(l.x*aP.w,l.y,aQ.z,aP.w); vDir=f; float age=mod(uHead-float(gl_InstanceID)+${PRINTS}.,${PRINTS}.)/${PRINTS}.; vFade=1.-smoothstep(.8,.99,age);`);
      inject(sh, {}, /* glsl */ `
        vec2 p=vPr.xy; float rag=(texture2D(uNoise,W.xz/.21).r-.5)*.012+(texture2D(uNoise,W.xz/.07).b-.5)*.006; vec2 fd=vDir,sd=vec2(vDir.y,-vDir.x)*vPr.w; vec2 e=vec2(.004,0.);
        float h0=bootH(p,rag),hx=bootH(p+e.xy,rag),hy=bootH(p+e.yx,rag); vec2 g=vec2(hx-h0,hy-h0)/e.x*smoothstep(26.,6.,dist);
        Nw=bend(Nw,(sd*g.x+fd*g.y)*.85); float dep=clamp(-h0/.045,0.,1.),rim=clamp(h0/.010,0.,1.);
        // In de afdruk valt minder hemellicht en is de sneeuw aangedrukt: donkerder en blauwer.
        vec3 col=mix(snowAlbedo(.15),vec3(.33,.43,.62),dep*.88); col*=1.-.16*step(.03,-h0)*(.5+.5*texture2D(uNoise,W.xz/.05).b);
        float a=max(smoothstep(.02,.45,dep),rim*.75)*vFade*vPr.z; diffuseColor=vec4(col,a); snGlint=.5*(1.-dep)*glints(W,V,dist);`, { pars: /* glsl */ `varying vec4 vPr; varying float vFade; varying vec2 vDir;
        /** Hoogte van een laarsafdruk (m): zool en hak met profiel, opgedrukt randje eromheen. */
        float bootH(vec2 p,float rag){ float y=clamp(p.y,-.105,.10); float cx=.010*sin((p.y+.12)*13.); float py=(p.y+.025)/.03; float r=mix(.034,.047,smoothstep(-.09,.07,p.y))-.006*exp(-py*py);
          float d=length(vec2(p.x-cx,p.y-y))-r+rag; float in_=smoothstep(.007,-.012,d); float arch=smoothstep(.022,.008,abs(p.y+.035));
          float tread=(smoothstep(-.35,.35,sin(p.y*190.+abs(p.x-cx)*70.))-.5)*.008*smoothstep(-.004,-.016,d);
          float dr=(d-.016)/.011; return -in_*(.045-.014*arch)+tread*in_+.010*exp(-dr*dr); }` });
    };
    pMat.customProgramCacheKey = () => 'look-stappen';
    this.prints = new THREE.Mesh(pGeo, pMat);

    const sg = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['aV', 3], ['aT', 3]] as const) { const a = new THREE.BufferAttribute(new Float32Array(SPRAY * n), n); a.setUsage(THREE.DynamicDrawUsage); if (k === 'aT') (a.array as Float32Array).fill(-99); sg.setAttribute(k, a); }
    // Baan volledig op de videokaart: startplek, snelheid, geboortetijd, levensduur, maat.
    this.spr = new THREE.Points(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uPt: this.uPt, uTop: shared.uSkyTop, uHor: shared.uSkyHorizon, uSun: shared.uSunColor, uWind: shared.uWind },
      vertexShader: /* glsl */ `attribute vec3 aV,aT; uniform float uTime,uPt; uniform vec2 uWind; varying float vA; varying vec2 vR;
        void main(){ float t=uTime-aT.x; float k=t/aT.y; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vA=0.; vR=vec2(0.); return; }
          float puff=step(.05,aT.z); float dr=mix(1.6,4.5,puff); float e=(1.-exp(-dr*t))/dr; vec3 p=position+aV*e; p+=puff*k*.35*(fract(vec3(aT.x*71.+aV.x*9.,aV.y*13.,aV.z*17.))-.5); p.xz+=uWind*t*t*.25*puff; p.y+=-mix(4.2,.25,puff)*t*t; p.y=max(p.y,position.y-.03);
          vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float s=aT.z*(1.+puff*k*2.6); float px=uPt*s/max(-mv.z,.2); gl_PointSize=clamp(px,1.2,uPt*.5); vR=vec2(puff,fract(aT.x*91.+aV.x*13.));
          vA=mix(.95*(1.-k*k),.07*(1.-k)*smoothstep(0.,.08,k),puff)*min(1.,px/1.2)*smoothstep(.25,.9,-mv.z); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop,uHor,uSun; varying float vA; varying vec2 vR;
        void main(){ vec2 c=gl_PointCoord-.5; float r=length(c)*(1.+.18*sin(atan(c.y,c.x)*3.+vR.y*20.)*(1.-vR.x)); float m=mix(smoothstep(.5,.2,r),smoothstep(.5,.0,r),vR.x); if(m*vA<.004) discard;
          gl_FragColor=vec4(uHor*.62+uTop*.35+uSun*.14+.10+.25*(1.-vR.x)*(uHor+.1),m*vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.cuts.receiveShadow = this.prints.receiveShadow = true; this.cuts.renderOrder = 2; this.prints.renderOrder = 2; this.spr.renderOrder = 3;
    for (const o of [this.cuts, this.prints, this.spr]) { o.frustumCulled = false; this.object.add(o); }
    this.object.add(this.contact.object);
    this.cuts.onBeforeRender = this.spr.onBeforeRender = (r, _s, c) => { r.getCurrentViewport(vp); buf.set(vp.z, vp.w); const f = (c as THREE.PerspectiveCamera).projectionMatrix.elements[5]; this.uPx.value = 2 / (buf.y * f); this.uPt.value = (buf.y * f) / 2; };
    const vp = new THREE.Vector4(); if (q) this.setQuality(q);
  }
  private max = SPRAY;
  setQuality(q: Quality) { this.contact.setQuality(q); this.max = Math.round(SPRAY * (0.35 + 0.65 * q.detail)); }

  /** Donkere vlek onder elke voet en een ruime, zwakke onder het lijf. floor = hoogte van de grond onder de speler. */
  private ground(left: THREE.Vector3, right: THREE.Vector3, mode: 'skate' | 'walk' | 'bike', floor: number) {
    const yaw = Math.atan2(this.heading.x, this.heading.y), ice = mode === 'skate' ? 0.72 : 1;
    if (mode === 'bike') {
      const mx = (left.x + right.x) / 2, mz = (left.z + right.z) / 2, hx = this.heading.x, hz = this.heading.y;
      this.contact.set(0, mx - hx * 0.56, floor, mz - hz * 0.56, yaw, 0.2, 0.44, 0.92);
      this.contact.set(1, mx + hx * 0.56, floor, mz + hz * 0.56, yaw, 0.2, 0.44, 0.92);
      this.contact.set(2, mx, floor, mz, yaw, 0.58, 1.15, 0.78);
      this.contact.flush();
      return;
    }
    [left, right].forEach((p, i) => { const h = Math.max(0, p.y - floor), k = 1 / (1 + h * 9); this.contact.set(i, p.x, floor, p.z, yaw, 0.17 + h * 0.35, 0.33 + h * 0.35, 1.05 * k * k * ice); });
    const h = Math.max(0, Math.min(left.y, right.y) - floor), k = 1 / (1 + h * 1.6); this.contact.set(2, (left.x + right.x) / 2, floor, (left.z + right.z) / 2, yaw, 0.62 + h * 0.2, 0.7 + h * 0.2, 0.8 * k * ice); this.contact.flush();
  }
  /** Voetposities (wereld) en of ze de grond raken; elk beeld aanroepen. */
  update(left: THREE.Vector3, right: THREE.Vector3, mode: 'skate' | 'walk' | 'bike', leftDown: boolean, rightDown: boolean, floor = Math.min(left.y, right.y)) {
    this.ground(left, right, mode, floor);
    const mx = (left.x + right.x) / 2, mz = (left.z + right.z) / 2, dx = mx - this.mid.x, dz = mz - this.mid.z, l = Math.hypot(dx, dz);
    // Sprong (spawn, teleport): niets verbinden.
    const jump = !(l < 3); if (jump || mode !== this.mode) this.feet.forEach((f) => { f.on = false; f.slot = -1; }); this.mode = mode;
    if (jump) this.mid.set(mx, 0, mz); else if (l > 0.04) { const k = Math.min(1, l * 5); this.heading.lerp(new THREE.Vector2(dx / l, dz / l), k); if (this.heading.lengthSq() < 1e-4) this.heading.set(dx / l, dz / l); this.heading.normalize(); this.mid.set(mx, 0, mz); }
    if (mode === 'bike') {
      this.bikeCenter.set(mx, floor, mz);
      this.cut(this.feet[0], this.bikeCenter, !jump);
      this.feet[1].on = false; this.feet[1].slot = -1;
      return;
    }
    [left, right].forEach((p, i) => { const down = i ? rightDown : leftDown; if (mode === 'skate') this.cut(this.feet[i], p, down); else this.step(this.feet[i], p, down, i ? 1 : -1); });
  }
  private bikeCenter = new THREE.Vector3();
  private step(f: Foot, p: THREE.Vector3, down: boolean, side: number) {
    if (down && !f.on && p.distanceTo(f.last) > 0.12) {
      const i = this.printHead, a = side * 0.1, h = this.heading, x = h.x * Math.cos(a) - h.y * Math.sin(a), z = h.x * Math.sin(a) + h.y * Math.cos(a), g = this.prints.geometry as THREE.InstancedBufferGeometry;
      touch(g, 'aP', i, [p.x, p.y, p.z, side]); touch(g, 'aQ', i, [x, z, 0.92 + Math.random() * 0.08, 0]);
      this.uPrintHead.value = i; this.printHead = (i + 1) % PRINTS; g.instanceCount = Math.max(g.instanceCount, i + 1); f.last.copy(p);
    } f.on = down;
  }
  private cut(f: Foot, p: THREE.Vector3, down: boolean) {
    if (!down) { if (f.on && f.slot >= 0) this.write(f, p, 0); f.on = false; f.slot = -1; return; }
    if (!f.on) { f.on = true; f.from.copy(p); f.last.copy(p); f.slot = -1; f.run = 0; return; }
    const dx = p.x - f.from.x, dz = p.z - f.from.z, len = Math.hypot(dx, dz); if (len < 0.02) return;
    if (f.slot < 0) { f.slot = this.cutHead; this.uHead.value = f.slot; this.cutHead = (f.slot + 1) % CUTS; f.dir.set(dx / len, dz / len); const g = this.cuts.geometry as THREE.InstancedBufferGeometry; g.instanceCount = Math.max(g.instanceCount, f.slot + 1); }
    this.write(f, p, 1);
    // Recht stuk mag lang zijn; in de bocht vaker een nieuw stukje.
    if (len > 0.45 || (len > 0.07 && (dx * f.dir.x + dz * f.dir.y) / len < 0.9985)) { f.run += len; f.from.copy(p); f.slot = -1; }
    f.last.copy(p);
  }
  private write(f: Foot, p: THREE.Vector3, end: number) {
    const g = this.cuts.geometry, s = Math.min(1, 0.15 + f.run * 1.2), len = Math.hypot(p.x - f.from.x, p.z - f.from.z);
    touch(g, 'aA', f.slot, [f.from.x, f.from.y, f.from.z, f.run % 50]); touch(g, 'aB', f.slot, [p.x, p.z, s, end * Math.min(1, 0.15 + (f.run + len) * 1.2)]);
  }

  /** IJsgruis bij remmen of afzetten. `amount` 0..1 per aanroep; `velocity` = richting en kracht (m/s). */
  spray(position: THREE.Vector3, velocity: THREE.Vector3, amount: number) {
    const n = Math.min(80, Math.ceil(amount * 34)), g = this.spr.geometry, sp = velocity.length(), R = Math.random;
    for (let k = 0; k < n; k++) {
      const i = this.sprHead, puff = R() < 0.16, j = () => (R() - 0.5) * sp * 0.55, m = 0.35 + R() * 0.8; this.sprHead = (i + 1) % this.max;
      touch(g, 'position', i, [position.x + (R() - 0.5) * 0.22, position.y + 0.02 + R() * 0.03, position.z + (R() - 0.5) * 0.22]);
      touch(g, 'aV', i, [velocity.x * m + j(), Math.max(0.2, velocity.y * m + R() * (0.5 + sp * 0.42)), velocity.z * m + j()]);
      touch(g, 'aT', i, [shared.uTime.value, puff ? 0.7 + R() * 0.7 : 0.3 + R() * 0.45, puff ? 0.12 + R() * 0.16 : 0.012 + R() * R() * 0.03]);
    }
  }
  clear() { (this.cuts.geometry as THREE.InstancedBufferGeometry).instanceCount = 0; (this.prints.geometry as THREE.InstancedBufferGeometry).instanceCount = 0; this.cutHead = this.printHead = 0; this.feet.forEach((f) => { f.on = false; f.slot = -1; }); }
  dispose() { for (const o of [this.cuts, this.prints, this.spr]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.object.removeFromParent(); }
}
