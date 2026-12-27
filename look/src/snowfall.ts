import * as THREE from 'three';
import { shared, rng } from './shared';
import type { Quality } from './quality';

/** Vallende sneeuw in een blok rond de camera; alles gebeurt op de videokaart. */
export class Snowfall {
  readonly points: THREE.Points; private mat: THREE.ShaderMaterial; private max: number;
  constructor(q: Quality, max = 5000) {
    this.max = max; const r = rng(7), pos = new Float32Array(max * 3), seed = new Float32Array(max);
    for (let i = 0; i < max; i++) { pos[i * 3] = r(); pos[i * 3 + 1] = r(); pos[i * 3 + 2] = r(); seed[i] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: shared.uTime, uWind: shared.uWind, uHor: shared.uSkyHorizon, uNight: shared.uNight, uPx: { value: 800 }, uAmount: { value: 1 } },
      vertexShader: /* glsl */ `attribute float seed; uniform float uTime,uPx; uniform vec2 uWind; varying float vA; varying float vS; varying float vF;
        void main(){ vec3 B=vec3(44.,24.,44.); vec3 p=position*B;
          p.y-=uTime*(.75+seed*.75); p.xz+=uWind*uTime*(.7+seed*.5)+vec2(sin(uTime*(.6+seed)+seed*50.),cos(uTime*(.5+seed*.8)+seed*90.))*.45;
          p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;
          vec4 mv=viewMatrix*vec4(p,1.); float d=-mv.z; gl_Position=projectionMatrix*mv;
          float s=uPx*(.018+.024*seed*seed)/max(d,.3); gl_PointSize=clamp(s,1.3,uPx*.022); vS=seed; vF=mix(1.7,.75,smoothstep(3.,14.,s)); // Vlokken vlak voor de camera zijn onscherp en dus doorzichtiger.
          vA=smoothstep(.5,1.8,d)*(1.-smoothstep(14.,22.,d))*min(1.,s*.8); }`,
      fragmentShader: /* glsl */ `uniform vec3 uHor; uniform float uNight,uAmount; varying float vA,vS,vF;
        void main(){ vec2 c=gl_PointCoord-.5; float a=atan(c.y,c.x); float r=length(c)*(1.+.09*sin(a*3.+vS*40.)+.06*sin(a*7.-vS*90.)); float m=smoothstep(.46,.02,r); m*=m*vF;
          if(m*vA<.01) discard; gl_FragColor=vec4(mix(vec3(1.),uHor+.42,.45)*mix(1.05,.72,uNight),m*vA*.85*uAmount);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.name = 'sneeuwval'; this.points.frustumCulled = false; this.points.renderOrder = 2000; this.setQuality(q);
  }
  setQuality(q: Quality) { this.points.geometry.setDrawRange(0, Math.min(this.max, q.snowflakes)); }
  /** 0 = droog, 1 = flinke bui. */
  setAmount(a: number) { this.mat.uniforms.uAmount.value = a; this.points.visible = a > 0.01; }
  resize(heightPx: number, fov: number) { this.mat.uniforms.uPx.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)); }
}
