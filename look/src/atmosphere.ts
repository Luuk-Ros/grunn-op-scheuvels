import * as THREE from 'three';
import { NOISE_GLSL, shared } from './shared';
import { city } from './city-light';
import type { Quality } from './quality';

export type TimeOfDay = 'ochtend' | 'middag' | 'schemer' | 'nacht';
export const TIMES: TimeOfDay[] = ['ochtend', 'middag', 'schemer', 'nacht'];

interface Preset {
  /** Kompasrichting waar de zon staat (graden, 180 = zuid) en hoogte voor licht en schaduw. */
  azimuth: number; elevation: number;
  /** Hoogte van de zichtbare zonneschijf. */
  disc: number;
  sun: string; sunPower: number;
  top: string; mid: string; horizon: string; glow: string;
  cloudLit: string; cloudDark: string; cloud: number;
  hemiSky: string; hemiGround: string; hemiPower: number;
  fog: number; /** grondmist per meter */ mist: number; night: number; lamps: number; stars: number; exposure: number;
}

const PRESETS: Record<TimeOfDay, Preset> = {
  ochtend: { azimuth: 132, elevation: 11, disc: 5, sun: '#ffbd86', sunPower: 3.5, top: '#3f74b4', mid: '#9dbbd8', horizon: '#f2cfae', glow: '#ffae66', cloudLit: '#ffdcbc', cloudDark: '#7f8cab', cloud: 0.5, hemiSky: '#9fc0ea', hemiGround: '#9a9aa6', hemiPower: 1.1, fog: 0.0019, mist: 0.0075, night: 0.12, lamps: 0.5, stars: 0, exposure: 0.92 },
  middag: { azimuth: 200, elevation: 21, disc: 16, sun: '#fff0d8', sunPower: 4.4, top: '#2668b4', mid: '#74aadb', horizon: '#cfe2f0', glow: '#fff1d6', cloudLit: '#ffffff', cloudDark: '#9fb2c8', cloud: 0.42, hemiSky: '#aecdf3', hemiGround: '#b2b7c0', hemiPower: 1.3, fog: 0.0012, mist: 0.0012, night: 0, lamps: 0.15, stars: 0, exposure: 0.8 },
  // Het blauwe uur: de lucht is nog licht en koud, de stad al donker en warm verlicht.
  schemer: { azimuth: 238, elevation: 10, disc: -1.5, sun: '#ff9a66', sunPower: 0.95, top: '#0f2a5c', mid: '#3d659f', horizon: '#e3a688', glow: '#ff8f47', cloudLit: '#f2a184', cloudDark: '#3a5180', cloud: 0.55, hemiSky: '#5f8ad0', hemiGround: '#4c5a74', hemiPower: 1.0, fog: 0.0019, mist: 0.0042, night: 0.7, lamps: 1, stars: 0.2, exposure: 1.12 },
  nacht: { azimuth: 150, elevation: 34, disc: 34, sun: '#9dbcff', sunPower: 0.55, top: '#040a1e', mid: '#0c1a3c', horizon: '#26365c', glow: '#6f8cd0', cloudLit: '#3f5484', cloudDark: '#0c1430', cloud: 0.45, hemiSky: '#3c5ca6', hemiGround: '#2c3858', hemiPower: 1.55, fog: 0.0024, mist: 0.005, night: 1, lamps: 1, stars: 1, exposure: 1.4 },
};

/**
 * Wolken, los van de kleuren: R = dekking, G = hoe zonbeschenen, B = dunne sluier. Ze drijven zo langzaam dat een strook per beeld genoeg is;
 * de lucht zelf kost daardoor bijna niets. Kaart: x,z / (1+y), dus de hele hemel tot iets onder de horizon.
 */
const CLOUD_FRAG = /* glsl */ `
uniform vec3 uDisc; uniform float uTime; uniform vec2 uWind; varying vec2 vUv;
${NOISE_GLSL}
float bank(vec2 p,vec2 q){ return fbm(p*1.35+q*1.5); }
void main(){
  vec2 s=(vUv*2.-1.)/.92; float r=dot(s,s); vec3 d=vec3(2.*s.x,1.-r,2.*s.y)/(1.+r); float y=max(d.y,0.);
  vec2 p=d.xz/(y+.13)*vec2(.75,1.25)+uWind*uTime*.0016; vec2 q=vec2(fbm(p*1.1),fbm(p*1.1+5.2)); float n=bank(p,q);
  float n2=bank(p+uDisc.xz*.16,q),n3=bank(p+uDisc.xz*.42,q); float fine=fbm(p*7.+q*3.);
  float veil=fbm(d.xz/(y+.22)*vec2(.55,2.6)+q.yx*.8+11.); 
  gl_FragColor=vec4(n+(fine-.5)*.09,clamp(.5+((n-n2)*1.9+(n-n3)*1.1),0.,1.),smoothstep(.42,.86,veil),1.);
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop,uMid,uHor,uGlow,uCloudLit,uCloudDark,uDisc; uniform float uCloud,uStars,uNight,uTime; uniform sampler2D uClouds;
varying vec3 vDir;
${NOISE_GLSL}
void main(){
  vec3 d=normalize(vDir); float h=max(d.y,0.);
  float toward=max(dot(normalize(d.xz+1e-5),normalize(uDisc.xz)),0.);
  vec3 col=mix(uHor,uMid,smoothstep(0.,.21,h)); col=mix(col,uTop,smoothstep(.08,.70,h));
  // De gloed ligt laag en alleen aan de zonkant; ertegenover is de horizon koel, met de schaduw van de aarde eronder.
  float away=(1.-toward)*step(.05,1.-uNight*.9); col=mix(col,mix(uMid,uTop,.25),away*exp(-h*6.)*.78);
  float mu=max(dot(d,uDisc),0.);
  col+=uGlow*(pow(toward,3.)*exp(-h*9.)*.50+pow(mu,24.)*.34)*(1.-uNight*.4);
  if(uStars>0.01){
    vec3 a=abs(d); vec2 s=(a.y>a.x&&a.y>a.z?d.xz/d.y:(a.x>a.z?d.yz/d.x:d.xy/d.z))*130.;
    vec2 c=floor(s); vec2 r=hash22(c); float m=step(.972,hash21(c+7.7));
    float tw=.75+.25*sin(uTime*(1.+r.x*3.)+r.y*40.);
    col+=vec3(.8,.88,1.)*m*tw*smoothstep(.13,.0,length(fract(s)-.25-.5*r))*uStars*smoothstep(.1,.45,h)*(.2+1.2*r.x*r.x);
  }
  float disc=smoothstep(.99972,.99988,dot(d,uDisc));
  vec3 discCol=mix(uGlow*14.,vec3(1.5,1.6,1.8)*(.75+.35*vnoise(d.xy*170.)),step(.95,uNight));
  if(d.y>.004){
    vec4 cl=texture2D(uClouds,d.xz/(1.+d.y)*.46+.5); float cov=smoothstep(.62-.3*uCloud,.92-.22*uCloud,cl.r)*smoothstep(.01,.14,d.y);
    float thick=smoothstep(.70-.3*uCloud,1.02-.22*uCloud,cl.r); float lit=clamp(cl.g+pow(mu,3.)*.4+toward*.16+(1.-h)*.08-thick*.28,0.,1.);
    // Laag boven de zon gloeien de wolken van onderen, hoger en ertegenover worden ze blauwgrijs.
    vec3 warm=mix(mix(uCloudLit,uMid,.42),uCloudLit*1.08,smoothstep(-.1,.9,dot(normalize(d.xz+1e-5),normalize(uDisc.xz))));
    vec3 cc=mix(uCloudDark,warm,lit); cc=mix(cc,mix(uHor,uMid,.35+.4*(1.-toward)),.5*exp(-h*7.));
    col=mix(col,mix(col,warm,.55),cl.b*.34*smoothstep(.05,.3,d.y)*(1.-uNight*.4)); col+=discCol*disc*(1.-cov); col=mix(col,cc,cov*.86);
  } else col+=discCol*disc;
  gl_FragColor=vec4(col,1.);
}`;

const lerpKeys = ['azimuth', 'elevation', 'disc', 'sunPower', 'cloud', 'hemiPower', 'fog', 'mist', 'night', 'lamps', 'stars', 'exposure'] as const;
const colKeys = ['sun', 'top', 'mid', 'horizon', 'glow', 'cloudLit', 'cloudDark', 'hemiSky', 'hemiGround'] as const;
/** Licht binnen een gebouw: vervangt zon, hemel, mist en omgevingskaart zolang het aan staat. */
export interface Indoor { sun: THREE.ColorRepresentation; sunPower: number; /** richting naar de lamp */ from: [number, number, number]; sky: THREE.ColorRepresentation; ground: THREE.ColorRepresentation; hemi: number; exposure: number; environment: THREE.Texture; environmentPower: number }
type State = Record<(typeof lerpKeys)[number], number> & Record<(typeof colKeys)[number], THREE.Color>;

function toState(p: Preset): State {
  const s = {} as State;
  for (const k of lerpKeys) s[k] = p[k];
  for (const k of colKeys) s[k] = new THREE.Color(p[k]);
  return s;
}
function direction(az: number, el: number, out: THREE.Vector3) {
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

/** Lucht, zon of maan, hemellicht, mist en omgevingskaart, per moment van de dag. */
export class Atmosphere {
  readonly sun = new THREE.DirectionalLight();
  readonly hemi = new THREE.HemisphereLight();
  readonly sky: THREE.Mesh;
  readonly fog = new THREE.FogExp2(0xffffff, 0.002);
  time: TimeOfDay;
  exposure = 1;
  private cur: State; private from: State; private to: State;
  private t = 1; private duration = 0; private envAge = 0;
  private pmrem: THREE.PMREMGenerator; private envRT?: THREE.WebGLRenderTarget;
  private envScene = new THREE.Scene(); private skyMat: THREE.ShaderMaterial;
  private clouds!: THREE.WebGLRenderTarget; private cloudScene = new THREE.Scene(); private cloudCam = new THREE.Camera(); private strip = 0;
  private lightDir = new THREE.Vector3(); private radius: number;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, quality: Quality, time: TimeOfDay = 'schemer') {
    this.time = time; this.cur = toState(PRESETS[time]); this.from = toState(PRESETS[time]); this.to = toState(PRESETS[time]);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
      uniforms: {
        uTop: shared.uSkyTop, uHor: { value: new THREE.Color() }, uTime: shared.uTime, uClouds: { value: null }, uNight: shared.uNight,
        uMid: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
        uDisc: { value: new THREE.Vector3() }, uCloud: { value: 0 }, uStars: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: SKY_FRAG.replace('gl_FragColor=vec4(col,1.);', 'gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>'),
    });
    this.skyMat.toneMapped = true;
    const geo = new THREE.SphereGeometry(1, 48, 32);
    this.sky = new THREE.Mesh(geo, this.skyMat); this.sky.name = 'lucht'; this.sky.frustumCulled = false; this.sky.renderOrder = 1000;
    this.envScene.add(new THREE.Mesh(geo, this.skyMat));
    const cm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uTime: shared.uTime, uWind: shared.uWind, uDisc: this.skyMat.uniforms.uDisc }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: CLOUD_FRAG });
    const cq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cm); cq.frustumCulled = false; this.cloudScene.add(cq);
    this.radius = quality.shadowRadius;
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06; this.sun.shadow.radius = 3;
    scene.add(this.sky, this.sun, this.sun.target, this.hemi); scene.fog = this.fog;
    this.setQuality(quality); this.apply(); this.drawClouds(); this.updateEnvironment();
  }

  setQuality(q: Quality) {
    this.radius = q.shadowRadius; const c = this.sun.shadow.camera;
    c.left = c.bottom = -q.shadowRadius; c.right = c.top = q.shadowRadius; c.near = 1; c.far = 420; c.updateProjectionMatrix();
    this.sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    const n = q.name === 'high' ? 1536 : q.name === 'medium' ? 1024 : 640; if (this.clouds?.width !== n) { const first = !this.clouds; this.clouds?.dispose(); this.clouds = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false }); this.skyMat.uniforms.uClouds.value = this.clouds.texture; if (!first) this.drawClouds(); }
  }
  /** De hele kaart, of alleen de volgende strook. */
  private drawClouds(all = true) {
    const r = this.renderer, t = this.clouds, old = r.getRenderTarget(), auto = r.autoClear, tm = r.toneMapping, sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, rows = 32, h = Math.ceil(t.height / rows);
    t.scissorTest = !all; t.scissor.set(0, this.strip * h, t.width, h); if (!all) this.strip = (this.strip + 1) % rows;
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.setRenderTarget(t); r.render(this.cloudScene, this.cloudCam); r.setRenderTarget(old); r.autoClear = auto; r.toneMapping = tm; r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need;
  }

  setTime(time: TimeOfDay, seconds = 4) {
    this.time = time; this.to = toState(PRESETS[time]);
    const c = this.cur; this.from = { ...c }; for (const k of colKeys) this.from[k] = c[k].clone();
    this.duration = seconds; this.t = seconds > 0 ? 0 : 1; this.envAge = 0;
    if (this.t === 1) { this.blend(1); this.apply(); this.drawClouds(); this.updateEnvironment(); }
  }

  private indoor: Indoor | null = null;
  /** Roep dit elk beeld aan als het licht binnen meebeweegt; null zet het buitenlicht terug. */
  setIndoor(o: Indoor | null) {
    const was = this.indoor; this.indoor = o;
    if (!o) { if (was) { this.apply(); this.scene.environment = this.envRT!.texture; this.scene.environmentIntensity = 0.4; } return; }
    this.lightDir.set(...o.from).normalize(); this.sun.color.set(o.sun); this.sun.intensity = o.sunPower; this.hemi.color.set(o.sky); this.hemi.groundColor.set(o.ground); this.hemi.intensity = o.hemi;
    this.fog.density = 0; this.exposure = o.exposure; this.scene.environment = o.environment; this.scene.environmentIntensity = o.environmentPower;
  }

  /** Schuift schaduw en overgang bij; `focus` is meestal de speler. */
  update(dt: number, focus: THREE.Vector3) {
    if (dt > 0 && !this.indoor) this.drawClouds(false);
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.duration); this.blend(this.t * this.t * (3 - 2 * this.t)); this.apply(); if (this.indoor) this.setIndoor(this.indoor);
      this.envAge += dt; if (this.t === 1 || this.envAge > 0.5) { this.envAge = 0; this.updateEnvironment(); }
    }
    // Klik het schaduwvlak vast op hele texels, anders trillen de randen tijdens het schaatsen.
    const texel = (2 * this.radius) / this.sun.shadow.mapSize.x, s = this.sun;
    s.target.position.copy(focus); s.position.copy(focus).addScaledVector(this.lightDir, 210);
    s.updateMatrixWorld(); s.target.updateMatrixWorld();
    const m = new THREE.Matrix4().lookAt(s.position, s.target.position, THREE.Object3D.DEFAULT_UP), inv = m.clone().invert();
    const p = focus.clone().applyMatrix4(inv); const off = new THREE.Vector3(Math.round(p.x / texel) * texel - p.x, Math.round(p.y / texel) * texel - p.y, 0).applyMatrix4(m);
    s.position.add(off); s.target.position.add(off); s.target.updateMatrixWorld();
  }

  private blend(k: number) {
    for (const n of lerpKeys) this.cur[n] = THREE.MathUtils.lerp(this.from[n], this.to[n], k);
    for (const n of colKeys) this.cur[n].lerpColors(this.from[n], this.to[n], k);
  }
  private apply() {
    const s = this.cur, u = this.skyMat.uniforms;
    direction(s.azimuth, s.elevation, this.lightDir); direction(s.azimuth, s.disc, u.uDisc.value);
    u.uMid.value.copy(s.mid); u.uGlow.value.copy(s.glow); u.uCloudLit.value.copy(s.cloudLit); u.uCloudDark.value.copy(s.cloudDark);
    u.uCloud.value = s.cloud; u.uStars.value = s.stars;
    shared.uSkyTop.value.copy(s.top); this.skyMat.uniforms.uHor.value.copy(s.horizon); shared.uSkyHorizon.value.copy(s.horizon).lerp(s.mid, 0.55); shared.uNight.value = s.night; shared.uLamps.value = s.lamps;
    shared.uSunDir.value.copy(this.lightDir); shared.uSunColor.value.copy(s.sun).multiplyScalar(s.sunPower);
    this.sun.color.copy(s.sun); this.sun.intensity = s.sunPower;
    this.hemi.color.copy(s.hemiSky); this.hemi.groundColor.copy(s.hemiGround); this.hemi.intensity = s.hemiPower;
    this.fog.color.copy(s.horizon).lerp(s.mid, 0.7); city.uFogSun.value.copy(s.horizon).lerp(s.glow, 0.25 * (1 - s.night * 0.5)); city.uCityPar.value.z = s.mist; this.fog.density = s.fog; this.exposure = s.exposure;
  }
  private updateEnvironment() {
    const old = this.envRT, tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping;
    this.envRT = this.pmrem.fromScene(this.envScene, 0.01, 0.1, 10); this.renderer.toneMapping = tm;
    if (!this.indoor) { this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = 0.4; } old?.dispose();
  }
}
