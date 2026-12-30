import * as THREE from 'three';
import type { Quality } from './quality';

/** Zachte schaduw waar iets de grond raakt: één draw call voor alle vlekken samen. Zonder deze lijkt een figuur te zweven zodra de zon weg is. */
export class ContactShadows {
  readonly object: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private g = new THREE.InstancedBufferGeometry();
  private strength = { value: 1 };
  constructor(readonly count: number, q?: Quality) {
    if (q) this.setQuality(q);
    const g = this.g; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.instanceCount = count;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3); for (const [k, v] of [['aA', this.a], ['aB', this.b]] as const) { v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, v); }
    const m = new THREE.ShaderMaterial({
      uniforms: { uK: this.strength, uTint: { value: new THREE.Vector3(0.012, 0.02, 0.045) } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5,
      vertexShader: `attribute vec4 aA; attribute vec3 aB; varying vec2 vP; varying float vK; void main(){ vP=position.xz; vec2 l=position.xz*aB.xy; float c=cos(aA.w),s=sin(aA.w); vec3 p=vec3(aA.x+l.x*c+l.y*s,aA.y+.035,aA.z-l.x*s+l.y*c);
        vec4 v=viewMatrix*vec4(p,1.); vK=aB.z*(1.-smoothstep(45.,80.,-v.z)); gl_Position=vK<.01?vec4(2.,2.,2.,1.):projectionMatrix*v; }`,
      // Blauwig zoals schaduw op sneeuw; binnen kiest een gebouw zijn eigen uTint.
      fragmentShader: `varying vec2 vP; varying float vK; uniform float uK; uniform vec3 uTint; void main(){ float r=length(vP); float a=vK*smoothstep(0.,1.,1.-r); gl_FragColor=vec4(uTint,clamp(a,0.,1.)*.86*uK); }`,
    });
    this.object = new THREE.Mesh(g, m); this.object.name = 'contactschaduw'; this.object.frustumCulled = false; this.object.renderOrder = 3;
  }
  /** Zonder nabewerking mengt het scherm in sRGB en valt dezelfde vlek veel donkerder uit. */
  setQuality(q: Quality) { this.strength.value = q.post ? 1 : 0.5; }
  /** Halve breedte w en halve lengte l; k = sterkte. */
  set(i: number, x: number, y: number, z: number, yaw: number, w: number, l: number, k: number) { this.a.setXYZW(i, x, y, z, yaw); this.b.setXYZ(i, w, l, k); }
  hide(i: number) { this.b.setZ(i, 0); }
  flush() { this.a.needsUpdate = this.b.needsUpdate = true; }
  dispose() { this.g.dispose(); (this.object.material as THREE.Material).dispose(); }
}
