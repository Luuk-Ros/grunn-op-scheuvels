// A dark hall without walls: the northern lights over the flat land, mirrored in black ice that lights up under your feet.
import * as THREE from 'three';
import type { Quality } from '../contract';
import { room } from './plan';

const HALL = room('sterren'), STEPS = 10;
const HASH = `float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return vn(p)*.55+vn(p*2.03+5.)*.3+vn(p*4.1+9.)*.15; }`;
/** The curtains of light for the whole sky, in a small picture seen from below: x,z / (1+y). */
const AURORA = `precision highp float; varying vec2 vUv; uniform float uT,uPower,uCalm; uniform vec2 uWho; ${HASH}
void main(){ vec2 s=vUv*2.-1.; float r=dot(s,s); vec3 d=vec3(2.*s.x,1.-r,2.*s.y)/(1.+r); vec3 c=vec3(0.); if(d.y>.015){
  // Through a dozen layers, from the sharp lower edge up into the thin red.
  for(int i=0;i<LAYERS;i++){ float k=(float(i)+h21(vUv*917.)*.9)/float(LAYERS); float h=1.+k*1.35; vec2 p=d.xz/(d.y+.10)*h; p-=uWho*.05;
    vec2 q=p*.42+vec2(uT*.018,uT*.011); q+=vec2(fb(q*1.3+uT*.02),fb(q*1.3+4.-uT*.017))*1.5-.75; float line=abs(fract(q.x*.62+.33*sin(q.y*1.3+uT*.05))-.5); float band=smoothstep(.17,.0,line); float ray=.45+.75*vn(vec2(q.y*13.+q.x*5.,uT*.35))*vn(vec2(q.y*31.,uT*.6+3.)); float gate=smoothstep(.34,.72,fb(p*.22+vec2(-uT*.013,uT*.008)));
    vec3 col=mix(vec3(.10,1.,.42),vec3(.12,.55,.95),smoothstep(.15,.6,k)); col=mix(col,vec3(.85,.16,.62),smoothstep(.5,1.,k)); c+=col*band*ray*gate*exp(-k*2.3)*(k<.06?k/.06:1.); }
  c*=5.2/float(LAYERS)*smoothstep(.015,.16,d.y)*(1.-.35*smoothstep(.8,1.,d.y)); } gl_FragColor=vec4(c*uPower*(.40+uCalm*.95),1.); }`;
const SKY = `${HASH}
uniform sampler2D uSky; uniform float uT,uCalm; vec3 polar(vec3 d,float soft){
  float y=d.y; vec3 up=vec3(d.x,abs(y),d.z); vec3 c=mix(vec3(.012,.026,.060),vec3(.003,.006,.018),smoothstep(0.,.7,up.y)); c+=vec3(.02,.09,.07)*exp(-up.y*9.)*(.3+.5*uCalm);
  c+=texture2D(uSky,up.xz/(1.+up.y)*.5+.5).rgb*.9; if(soft<.5){ vec3 a=abs(d); vec2 s=(a.y>a.x&&a.y>a.z?d.xz/d.y:(a.x>a.z?d.yz/d.x:d.xy/d.z))*95.; vec2 i=floor(s); float r=h21(i); vec2 o=vec2(h21(i+3.),h21(i+7.))*.6+.2; c+=vec3(.85,.93,1.)*step(.955,r)*smoothstep(.12,.0,length(fract(s)-o))*(.5+.5*sin(uT*2.+r*400.)*.4)*smoothstep(.02,.2,y)*1.3; }
  // One star more than there used to be. It gets brighter for whoever stands still.
  vec3 o=vec3(up.x-.10,up.y-.24,0.)*step(0.,-up.z); float sr=length(o.xy)+step(0.,up.z)*9.; float sa=atan(o.x,o.y); c+=vec3(1.,.86,.58)*(.0016/(sr*sr+.0002)*(.25+uCalm*.75)+.012*uCalm/(sr+.02)*(.35+.65*pow(abs(cos(sa*2.5)),18.)));
  // Land on the horizon: dykes, trees, a church on its mound and a farm with the light on.
  float a=atan(d.x,-d.z)*57.3; float land=.008+.010*fb(vec2(a*.11,2.))+.012*smoothstep(.62,.72,vn(vec2(a*.35,8.)))*vn(vec2(a*2.3,1.)); float e=abs(a+9.); float mound=.016*smoothstep(9.,0.,e); land=max(land,.007+mound); if(e<1.7) land=max(land,.045-.004*e); float t=abs(a+11.4); if(t<.62) land=max(land,.066+max(0.,.034*(1.-t/.62))); float f=abs(a-24.); if(f<2.6) land=max(land,.032-.007*max(0.,f-1.2)); float g=abs(a-118.); if(g<3.) land=max(land,.030-.006*max(0.,g-1.5)); float m=abs(a+96.); if(m<.7) land=max(land,.055-.012*m);
  if(up.y<land&&soft<.5) { c=vec3(.004,.007,.012); vec2 w=vec2(a-23.2,up.y-.014); if(abs(w.x)<.22&&abs(w.y)<.0036||abs(w.x-1.1)<.22&&abs(w.y)<.0036||abs(a+9.)<.13&&abs(up.y-.030)<.006) c=vec3(2.2,1.15,.36); } else if(up.y<land) c=vec3(.006,.010,.016);
  return c; }`;

export class StarHall {
  readonly object = new THREE.Group();
  private readonly sky: THREE.WebGLRenderTarget; private readonly paint: THREE.Mesh; private readonly scene = new THREE.Scene(); private readonly cam = new THREE.Camera();
  private readonly u = { uSky: { value: null as THREE.Texture | null }, uT: { value: 40 }, uPower: { value: 1 }, uCalm: { value: 0 }, uWho: { value: new THREE.Vector2() }, uSteps: { value: Array.from({ length: STEPS }, () => new THREE.Vector4(0, 0, 99, 0)) }, uMiddle: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() } };
  private step = 0; private calm = 0; private down = { left: false, right: false }; private readonly was = new THREE.Vector3();
  get stillness() { return this.calm; }

  constructor(quality: Quality, origin: THREE.Vector3) {
    this.object.name = 'sterrenzaal'; const n = quality === 'low' ? 256 : quality === 'medium' ? 384 : 512; this.sky = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false }); this.u.uSky.value = this.sky.texture;
    this.paint = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { LAYERS: quality === 'low' ? 8 : 14 }, uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: AURORA })); this.paint.frustumCulled = false; this.scene.add(this.paint);
    const xs = HALL.ring.map((p) => p[0]), zs = HALL.ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); this.u.uMiddle.value.set(origin.x + (x0 + x1) / 2, origin.y + 1.5, origin.z + (z0 + z1) / 2);
    const vs = 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    const walls = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: `${SKY} varying vec3 vW; void main(){ gl_FragColor=vec4(polar(normalize(vW-cameraPosition),0.),1.);${tail}}` });
    const floor = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: `${SKY} varying vec3 vW; uniform vec4 uSteps[${STEPS}]; void main(){ vec3 d=normalize(vW-cameraPosition); vec3 n=vec3((fb(vW.xz*1.7)-.5)*.045,1.,(fb(vW.zx*1.7+7.)-.5)*.045); float w=0.,glow=0.;
      for(int i=0;i<${STEPS};i++){ vec4 s=uSteps[i]; if(s.z>5.) continue; vec2 q=vW.xz-s.xy; float r=length(q),k=r-s.z*1.35; float a=exp(-k*k*26.)*exp(-s.z*.95)*s.w; w+=a; n.xz+=q/max(r,.05)*a*k*.9; float b=atan(q.x,q.y)+s.x*7.; float e=r*(1.+.55*cos(b*5.)); glow+=smoothstep(.30,.10,e)*exp(-s.z*.55)*s.w; }
      vec3 r=reflect(d,normalize(n)); r.y=abs(r.y); float f=.16+.84*pow(1.-max(-d.y,0.),4.); vec3 c=polar(r,1.)*f*1.35; float crack=smoothstep(.022,.0,abs(fb(vW.xz*.55+3.)-.5))*.5+smoothstep(.014,.0,abs(fb(vW.zx*.9+11.)-.5))*.3; c+=vec3(.05,.16,.16)*crack*(.35+uCalm*.6); c+=vec3(.10,.95,.55)*w*.4+vec3(1.,.78,.36)*glow*1.1;
      gl_FragColor=vec4(c,1.);${tail}}` });
    const h = HALL.high, d = HALL.doors[0], g: THREE.BufferGeometry[] = [], quad = (w: number, k: number, x: number, y: number, z: number, ry: number, rx = 0) => { const q = new THREE.PlaneGeometry(w, k); q.rotateX(rx).rotateY(ry).translate(x, y, z); g.push(q); }, W = x1 - x0, D = z1 - z0, side = (W - 3.6) / 2;
    quad(W, h, 0, h / 2, z0, 0); quad(D, h, x0, h / 2, (z0 + z1) / 2, Math.PI / 2); quad(D, h, x1, h / 2, (z0 + z1) / 2, -Math.PI / 2); quad(side, h, x0 + side / 2, h / 2, z1, Math.PI); quad(side, h, x1 - side / 2, h / 2, z1, Math.PI); quad(3.6, h - d.high, 0, (h + d.high) / 2, z1, Math.PI); quad(W, D, 0, h, (z0 + z1) / 2, 0, Math.PI / 2);
    for (const q of g) this.object.add(new THREE.Mesh(q, walls)); const f = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), floor); f.position.set(0, 0.002, (z0 + z1) / 2); this.object.add(f);
  }

  /** p: the player in the world; feet light up the ice where they come down. */
  update(dt: number, p: THREE.Vector3, feet?: { left: THREE.Vector3; right: THREE.Vector3; leftDown: boolean; rightDown: boolean }, calm?: number) {
    const u = this.u, v = dt > 0 ? this.was.distanceTo(p) / dt : 0; this.was.copy(p); this.calm = calm ?? THREE.MathUtils.clamp(this.calm + (v < 0.25 ? dt * 0.24 : -dt * Math.min(1.6, v * 0.45)), 0, 1);
    u.uCalm.value += (this.calm * this.calm * (3 - 2 * this.calm) - u.uCalm.value) * (calm === undefined ? Math.min(1, dt * 2.5) : 1); u.uT.value += dt * (1 + 1.6 * u.uCalm.value); const m = u.uMiddle.value; u.uWho.value.lerp(new THREE.Vector2(p.x - m.x, p.z - m.z), Math.min(1, dt * 0.8));
    for (const s of u.uSteps.value) s.z += dt;
    if (feet) for (const k of ['left', 'right'] as const) { const on = k === 'left' ? feet.leftDown : feet.rightDown; if (on && !this.down[k] && v > 0.3) { const s = u.uSteps.value[this.step++ % STEPS]; s.set(feet[k].x, feet[k].z, 0, Math.min(1, 0.55 + v * 0.12)); } this.down[k] = on; }
  }
  /** Paints the sky; once per frame is enough. */
  render(r: THREE.WebGLRenderer) {
    const old = r.getRenderTarget(), tone = r.toneMapping, sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.setRenderTarget(this.sky); r.render(this.scene, this.cam); r.setRenderTarget(old); r.toneMapping = tone; r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need;
  }
  dispose() { this.sky.dispose(); this.object.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); (this.paint.material as THREE.Material).dispose(); }
}
