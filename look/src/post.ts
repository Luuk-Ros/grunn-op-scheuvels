import * as THREE from 'three';
import type { Quality } from './quality';

/** Filmische kleurcurve: koele, diepe schaduwen, warme lichten, zachte schouder. Ook gebruikt zonder nabewerking. */
const GRADE = /* glsl */ `
vec3 lookGrade(vec3 c){
  c=max(c,0.); float L=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(L),c,.94);
  // Iets kruisen tussen de kanalen: felle lampen lopen uit naar roomwit in plaats van naar citroengeel.
  c=mat3(.93,.035,.035, .045,.92,.035, .03,.06,.91)*c;
  c=(c*(2.51*c+.10))/(c*(2.40*c+.70)+.15);
  c=clamp(c,0.,1.); float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(c,c*vec3(.90,.99,1.10),(1.-smoothstep(0.,.42,l))*.8); c*=mix(vec3(1.),vec3(1.035,1.,.95),smoothstep(.4,.95,l));
  l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.07);
  return clamp(c,0.,1.);
}`;

let patched = false;
/** Zet onze kleurcurve in three's CustomToneMapping, zodat 'low' er hetzelfde uitziet als 'high'. */
export function installToneMapping() {
  if (patched) return; patched = true;
  tameHotspots();
  const k = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  if (!chunk.includes(k)) console.warn('[look] CustomToneMapping niet gevonden in deze three-versie');
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(k, `${GRADE}\nvec3 CustomToneMapping( vec3 color ) { return lookGrade(color*toneMappingExposure); }`);
}
/** Een glimlicht kan honderden keren te fel worden, en de gloed smeert dat uit over het hele beeld. Hier begrensd voor alle materialen. */
function tameHotspots() {
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('vec4( outgoingLight,', 'vec4( clamp( outgoingLight, 0., 9. ),');
}

/** Deel van de beeldresolutie waarop de 3D-wereld wordt getekend; past zich aan de videokaart aan. */
export const resolution = { scale: 1, /** Bij krap rekenwerk (en op 'medium') worden schaduw en ijsspiegel om de beurt ververst, elk om het beeld. */ takeTurns: false, frame: 0 };

const VERT = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const DOWN = /* glsl */ `uniform sampler2D tIn; uniform vec2 uPx; uniform float uFirst; varying vec2 vUv;
vec3 t(float x,float y){ return min(texture2D(tIn,vUv+vec2(x,y)*uPx).rgb,vec3(14.)); }
vec3 karis(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))*uFirst*.6); }
void main(){ vec3 a=t(-1.,-1.),b=t(1.,-1.),c=t(-1.,1.),d=t(1.,1.),e=t(0.,0.),n=t(0.,2.),s=t(0.,-2.),o=t(2.,0.),w=t(-2.,0.),f=t(-2.,-2.),g=t(2.,-2.),h=t(-2.,2.),i=t(2.,2.);
  vec3 r=karis((a+b+c+d)*.25)*.5+(karis((f+s+w+e)*.25)+karis((g+s+o+e)*.25)+karis((h+n+w+e)*.25)+karis((i+n+o+e)*.25))*.125;
  // Zachte drempel: gewone sneeuw en lucht doen nauwelijks mee, lampen en ramen wel.
  if(uFirst>.5){ float l=max(r.r,max(r.g,r.b)); r*=smoothstep(.45,1.5,l)*.93+.07; }
  gl_FragColor=vec4(r,1.); }`;
const UP = /* glsl */ `uniform sampler2D tIn,tLow; uniform vec2 uPx; uniform float uMix; varying vec2 vUv;
vec3 l(float x,float y){ return texture2D(tLow,vUv+vec2(x,y)*uPx).rgb; }
void main(){ vec3 b=(l(-1.,-1.)+l(1.,-1.)+l(-1.,1.)+l(1.,1.)+2.*(l(0.,1.)+l(0.,-1.)+l(1.,0.)+l(-1.,0.))+4.*l(0.,0.))/16.; gl_FragColor=vec4(mix(texture2D(tIn,vUv).rgb,b,uMix),1.); }`;
const FINAL = (glow: boolean) => /* glsl */ `uniform sampler2D tIn,tGlow; uniform float uExposure,uSharp; uniform vec2 uPx; varying vec2 vUv; ${GRADE}
vec3 at(vec2 o){ vec3 c=texture2D(tIn,vUv+o*uPx).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
void main(){
  // Scherpte die ook het opschalen opvangt, begrensd door de buren zodat er geen randen om lampen komen.
  vec3 c=at(vec2(0.)),n=at(vec2(0.,1.)),s=at(vec2(0.,-1.)),e=at(vec2(1.,0.)),w=at(vec2(-1.,0.)); vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));
  c=clamp(c+(c*4.-n-s-e-w)*uSharp,lo,hi); c/=max(1.-max(c.r,max(c.g,c.b)),.02);
  ${glow ? 'c=mix(c,texture2D(tGlow,vUv).rgb,.115);' : ''}
  vec2 d=vUv-.5; float r=dot(d*vec2(1.,.85),d*vec2(1.,.85)); c*=uExposure*(1.-smoothstep(.10,.62,r)*.42);
  gl_FragColor=vec4(lookGrade(c),1.);
  #include <colorspace_fragment>
  // Fijne korrel: voorkomt banden in de avondlucht en geeft het beeld iets van film.
  float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; gl_FragColor.rgb+=g*(1.3/255.+.006*(1.-gl_FragColor.g)); }`;
const LEVELS = 6;

/** Tekent de wereld in een lichtdoel, maakt de gloed (half beeld en kleiner) en zet alles met de kleurcurve op het scherm. */
export class Post {
  private main?: THREE.WebGLRenderTarget; private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []; private q!: Quality; private size = new THREE.Vector2();
  private scene2 = new THREE.Scene(); private quad: THREE.Mesh; private cam = new THREE.Camera();
  private mat = (fragmentShader: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false });
  private mDown = this.mat(DOWN, { tIn: null, uPx: new THREE.Vector2(), uFirst: 0 }); private mUp = this.mat(UP, { tIn: null, tLow: null, uPx: new THREE.Vector2(), uMix: 0.6 });
  private mFinal = this.mat(FINAL(true), { tIn: null, tGlow: null, uExposure: 1, uSharp: 0.12, uPx: new THREE.Vector2() });
  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.Camera, q: Quality) {
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.scene2.add(this.quad); this.setQuality(q);
  }
  setQuality(q: Quality) { this.drop(); this.q = q; this.renderer.toneMapping = q.post ? THREE.NoToneMapping : THREE.CustomToneMapping; this.resize(); }
  private drop() { this.main?.dispose(); for (const t of [...this.down, ...this.up]) t.dispose(); this.main = undefined; this.down = []; this.up = []; }
  /** Aanroepen na renderer.setSize of een andere resolution.scale. */
  resize() {
    if (!this.q.post) return; const s = this.renderer.getDrawingBufferSize(this.size), w = Math.max(16, Math.round(s.x * resolution.scale)), h = Math.max(16, Math.round(s.y * resolution.scale)); if (this.main?.width === w && this.main.height === h) return; this.drop();
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.renderer.getPixelRatio() > 1.4 ? Math.min(2, this.q.msaa) : this.q.msaa });
    // De gloed heeft een vaste maat in beeld, los van de resolutie: niveau 0 is hooguit 540 beeldlijnen hoog.
    const k = Math.min(0.5, 540 / h); for (let i = 0; i < LEVELS; i++) { const o = { type: THREE.HalfFloatType, depthBuffer: false } as const, a = Math.max(2, Math.round((w * k) / 2 ** i)), b = Math.max(2, Math.round((h * k) / 2 ** i)); this.down.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < LEVELS - 1) this.up.push(new THREE.WebGLRenderTarget(a, b, o)); }
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.scene2, this.cam); }
  render(exposure: number) {
    const r = this.renderer, main = this.main; if (!this.q.post || !main) { r.toneMappingExposure = exposure; r.render(this.scene, this.camera); return; }
    r.setRenderTarget(main); r.render(this.scene, this.camera);
    const shadows = r.shadowMap.autoUpdate, needs = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
    let from = main.texture, u = this.mDown.uniforms; this.down.forEach((t, i) => { u.tIn.value = from; u.uFirst.value = i ? 0 : 1; const im = i ? this.down[i - 1] : main; u.uPx.value.set(1 / im.width, 1 / im.height); this.pass(this.mDown, t); from = t.texture; });
    u = this.mUp.uniforms; for (let i = LEVELS - 2; i >= 0; i--) { u.tIn.value = this.down[i].texture; u.tLow.value = from; const im = this.down[i + 1]; u.uPx.value.set(1 / im.width, 1 / im.height); this.pass(this.mUp, this.up[i]); from = this.up[i].texture; }
    u = this.mFinal.uniforms; u.tIn.value = main.texture; u.tGlow.value = from; u.uExposure.value = exposure; u.uPx.value.set(1 / main.width, 1 / main.height); u.uSharp.value = 0.1 + 0.14 * (1 - resolution.scale) * 2; this.pass(this.mFinal, null);
    r.shadowMap.autoUpdate = shadows; r.shadowMap.needsUpdate = needs;
  }
}

/**
 * Houdt het beeld vloeiend door de resolutie bij te stellen, in kleine stappen en zelden. Pas als dat niet genoeg is, kiest het spel een lagere stand.
 * Geeft true terug als er iets is veranderd.
 */
export class Pacer {
  private slow = 0; private fast = 0; private hold = 2; private wall = 2; private patience = 5;
  constructor(readonly min = 0.6) {}
  get exhausted() { return resolution.scale <= this.min + 1e-3; }
  reset(scale = 1) { resolution.scale = scale; this.slow = this.fast = 0; this.hold = 1.5; this.wall = 2; this.patience = 5; }
  tick(real: number): boolean {
    if (real > 0.25 || real <= 0) return false; if ((this.hold -= real) > 0) return false;
    this.slow = real > 1 / 48 ? this.slow + real : Math.max(0, this.slow - real); this.fast = real < 1 / 56 ? this.fast + real : Math.max(0, this.fast - real * 3);
    if (this.slow > 0.7 && !this.exhausted) { this.wall = resolution.scale; return this.set(resolution.scale - (real > 1 / 30 ? 0.2 : 0.1)); }
    // Weer omhoog, maar niet meteen terug naar een stand die net te zwaar bleek.
    if (this.fast > this.patience && resolution.scale < 0.999) { const n = Math.min(1, resolution.scale + 0.1); if (n >= this.wall - 1e-3) { this.patience = Math.min(60, this.patience * 2.5); this.wall = 2; } return this.set(n); }
    return false;
  }
  private set(s: number) { resolution.scale = Math.round(Math.max(this.min, Math.min(1, s)) * 20) / 20; this.slow = this.fast = 0; this.hold = 0.6; return true; }
}
