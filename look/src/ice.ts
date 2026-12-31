import * as THREE from 'three';
import { rng, shared } from './shared';
import { inject, lowDefine } from './snow';
import type { Quality } from './quality';
import { resolution } from './post';

const SCRATCH_M = 19, BODY_M = 13;
type Poly = { outer: number[][]; holes?: number[][][] };

function sheet(size: number) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  /** Tekent naadloos: herhaalt alles wat buiten de rand steekt. */
  const wrap = (x: number, y: number, r: number, draw: () => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      if (x + dx + r < 0 || x + dx - r > size || y + dy + r < 0 || y + dy - r > size) continue;
      g.save(); g.translate(dx, dy); draw(); g.restore();
    }
  };
  const done = (aniso: number) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace; return t; };
  return { g, wrap, done };
}
const ch = (k: number, a: number) => `rgba(${k === 0 ? 255 : 0},${k === 1 ? 255 : 0},${k === 2 ? 255 : 0},${a})`;

/** Schaatskrassen: R = dicht en fijn, G = losse lange slagen, B = brede vage veegbanen. */
function scratchTexture(size: number) {
  const s = sheet(size), { g } = s, r = rng(41), px = size / SCRATCH_M;
  const stroke = (k: number, x: number, y: number, dir: number, len: number, bend: number, w: number, a: number) => {
    // Een slag begint dun, drukt door en loopt dun uit.
    const n = Math.max(6, Math.ceil(len * 2.2)), P: number[][] = [[x, y]]; let d = dir;
    for (let i = 0; i < n; i++) { d += (bend * len) / n; x += (Math.cos(d) * len * px) / n; y += (Math.sin(d) * len * px) / n; P.push([x, y]); }
    const cx = P[n >> 1][0], cy = P[n >> 1][1];
    s.wrap(cx, cy, len * px * 0.6 + w, () => {
      for (let part = 0; part < 3; part++) {
        g.strokeStyle = ch(k, a * [0.35, 0.4, 0.35][part]); g.lineWidth = w * [1, 0.85, 0.7][part]; const i0 = [0, 0.1, 0.25][part] * n, i1 = [1, 0.85, 0.65][part] * n;
        g.beginPath(); for (let i = Math.floor(i0); i <= i1; i++) i === Math.floor(i0) ? g.moveTo(P[i][0], P[i][1]) : g.lineTo(P[i][0], P[i][1]); g.stroke();
      }
    });
  };
  for (const [k, count, a] of [[0, 1150, 0.55], [1, 190, 0.95]] as const) for (let i = 0; i < count; i++) {
    const x = r() * size, y = r() * size, dir = r() * 6.283, len = 1.5 + r() * r() * 10, sgn = r() < 0.5 ? -1 : 1, bend = (sgn * (0.01 + r() ** 3 * 0.26)) , w = (size / 2048) * (0.8 + r() * 0.9);
    stroke(k, x, y, dir, len, bend, w, a * (0.25 + r() * 0.75));
    if (r() < 0.35) stroke(k, x + (r() - 0.5) * 0.6 * px, y + (r() - 0.5) * 0.6 * px, dir + (r() - 0.5) * 0.12, len * 0.9, bend, w, a * 0.5);
  }
  // Remsporen en draaien: bundels korte evenwijdige bogen.
  for (let i = 0; i < 46; i++) { const x = r() * size, y = r() * size, d = r() * 6.283, b = (r() - 0.5) * 2.4, n = 8 + r() * 16;
    for (let j = 0; j < n; j++) stroke(j % 3 ? 0 : 1, x + Math.cos(d + 1.57) * j * 0.02 * px + r() * 6, y + Math.sin(d + 1.57) * j * 0.02 * px + r() * 6, d + r() * 0.05, 0.4 + r() * 0.8, b, 1.2, 0.15 + r() * 0.35); }
  for (let i = 0; i < 60; i++) { const x = r() * size, y = r() * size, d = r() * 6.283, l = 4 + r() * 8, b = (r() - 0.5) * 0.3; for (let j = 0; j < 5; j++) stroke(2, x, y, d, l, b, (4 + j * 7) * (size / 2048), 0.11); }
  return s.done(16);
}

/** Binnenkant van het ijs: R = barsten, G = belletjes, B = witte wolken langs barsten. */
function bodyTexture(size: number) {
  const s = sheet(size), { g } = s, r = rng(97), px = size / BODY_M;
  const crack = (x: number, y: number, d: number, len: number, w: number, depth: number) => {
    const P: number[][] = [[x, y]]; let drift = (r() - 0.5) * 0.02;
    for (let i = 0; i < len * 9; i++) {
      d += (r() - 0.5) * 0.24 + drift; if (r() < 0.05) d += (r() - 0.5) * 0.9; if (r() < 0.05) drift = (r() - 0.5) * 0.05;
      x += (Math.cos(d) * px) / 9; y += (Math.sin(d) * px) / 9; P.push([x, y]);
      if (depth < 2 && r() < 0.035) crack(x, y, d + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7), len * (0.2 + r() * 0.35), w * 0.6, depth + 1);
    }
    s.wrap(P[P.length >> 1][0], P[P.length >> 1][1], len * px, () => {
      for (let i = 1; i < P.length; i++) {
        const t = i / P.length, taper = Math.min(1, 4 * (1 - t)) * Math.min(1, 6 * t + (depth ? 1 : 0)), v = 0.55 + 0.45 * Math.sin(i * 0.31 + x);
        g.beginPath(); g.moveTo(P[i - 1][0], P[i - 1][1]); g.lineTo(P[i][0], P[i][1]);
        g.strokeStyle = ch(0, 0.9 * taper * v); g.lineWidth = w * (0.6 + 0.6 * v); g.stroke();
        g.strokeStyle = ch(0, 0.16 * taper); g.lineWidth = w * 4; g.stroke();
        for (const m of [9, 20, 38]) { g.strokeStyle = ch(2, 0.035 * taper * v); g.lineWidth = m * (size / 2048) * (0.6 + v); g.stroke(); }
      }
    });
  };
  for (let i = 0; i < 9; i++) crack(r() * size, r() * size, r() * 6.283, 5 + r() * 7, (1.5 + r() * 1.3) * (size / 2048), 0);
  for (let i = 0; i < 16; i++) crack(r() * size, r() * size, r() * 6.283, 1 + r() * 2, 1.1 * (size / 2048), 1);
  // Belletjes in groepjes; de grootste zijn platte schijven met een lichte rand.
  for (let c = 0; c < 52; c++) {
    const cx = r() * size, cy = r() * size, spread = (0.15 + r() * 0.8) * px, n = 6 + r() * 34;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, q = Math.sqrt(-2 * Math.log(r() + 1e-4)) * 0.5 * spread, x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q, R = (0.005 + 0.036 * r() ** 4) * px, ell = 0.75 + r() * 0.25;
      s.wrap(x, y, R * 2, () => {
        g.beginPath(); g.ellipse(x, y, R, R * ell, a, 0, 6.283); g.fillStyle = ch(1, 0.12 + 0.35 * (R < 2.2 ? 1 : 0.35)); g.fill();
        if (R > 2) { g.strokeStyle = ch(1, 0.5); g.lineWidth = Math.max(0.8, R * 0.13); g.stroke(); g.beginPath(); g.arc(x, y, R * 0.68, a, a + 1.5); g.strokeStyle = ch(1, 0.35); g.stroke(); }
      });
    }
  }
  return s.done(8);
}

const ICE_PARS = (taps: number) => /* glsl */ `
uniform sampler2D uScr,uBody,uShore,uMirror; uniform vec4 uShoreBox; uniform mat4 uMirrorM; uniform float uMirrorOn,uMirrorLod,uNight,uLamps; uniform vec3 uSunDir,uSunColor;
float iceSnow=0.,iceRough=0.,iceF=0.; vec3 iceN=vec3(0.,1.,0.);
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec3 mirrorAt(vec2 uv,float lod){
#if ${taps} > 0
  return min(textureLod(uMirror,clamp(uv,vec2(.002),vec2(.998)),lod).rgb,vec3(9.));
#else
  return vec3(0.);
#endif
}`;

const ICE_BODY = (depthTaps: number) => /* glsl */ `
  vec2 w=W.xz; vec3 R=refract(-V,vec3(0.,1.,0.),1./1.31); vec2 par=R.xz/max(-R.y,.25);
  float reg=texture2D(uNoise,w/83.).r,reg2=texture2D(uNoise,w/47.+.31).g,md=texture2D(uNoise,w/7.3).r;
  // Barsten: dezelfde lijn op oplopende diepte geeft een zichtbaar breukvlak.
  mat2 r1=rot(.61); vec2 b1=r1*w/${BODY_M.toFixed(1)},bp=r1*par/${BODY_M.toFixed(1)}; vec2 b2=rot(2.17)*w/29.7+.43,bq=rot(2.17)*par/29.7;
  float cr=0.,tot=0.; float mixB=smoothstep(.40,.60,reg2);
  for(int i=0;i<${depthTaps};i++){ float f=float(i)/${Math.max(1, depthTaps - 1).toFixed(1)}; float z=f*.20; float k=exp(-f*1.7);
    cr+=k*(texture2D(uBody,b1+bp*z,f*1.7).r*(1.-.75*mixB)+texture2D(uBody,b2+bq*z*1.6,f*2.).r*(.25+.75*mixB)); tot+=k; }
  cr/=tot; float topCr=texture2D(uBody,b1).r*(1.-.75*mixB)+texture2D(uBody,b2).r*(.25+.75*mixB);
  float cloudC=texture2D(uBody,b1+bp*.12).b*(1.-.6*mixB)+texture2D(uBody,b2+bq*.2).b*(.3+.7*mixB);
  float bub=texture2D(uBody,b1.yx*1.23+bp.yx*1.23*.07).g; 
  #if ${depthTaps} > 1
  bub+=.55*texture2D(uBody,b1*.91+.37+bp*.91*.19).g+.35*texture2D(uBody,b2.yx*2.1+bq.yx*2.1*.34).g;
  #endif
  bub*=smoothstep(.34,.56,reg)*1.1+.15;
  // Melkachtige wolken, twee lagen diep.
  float cl=texture2D(uNoise,(w+par*.30)/9.7).g*.6+texture2D(uNoise,(w+par*.55)/3.1+.2).r*.4; float milky=smoothstep(.50,.80,cl+(reg-.5)*.55);
  float deep=texture2D(uNoise,(w+par*1.1)/21.+.7).r;
  vec3 col=mix(vec3(.006,.030,.042),vec3(.014,.094,.104),smoothstep(.3,.75,deep)); col=mix(col,vec3(.075,.215,.245),milky*.8);
  col+=vec3(.42,.60,.68)*(cr*1.25+topCr*.42)+vec3(.22,.36,.42)*cloudC*1.1+vec3(.42,.58,.64)*bub*1.5;
  // Krassen: drie draaiingen, per gebied anders gemengd.
  vec2 warp=vec2(sin(w.y*.071+1.),sin(w.x*.083))*1.4; vec3 s1=texture2D(uScr,rot(.23)*(w+warp)/${SCRATCH_M.toFixed(1)}).rgb,s2=texture2D(uScr,rot(1.93)*(w-warp)/27.3+.27).rgb;
  #if ${depthTaps} > 1
  vec3 s3=texture2D(uScr,rot(4.05)*(w+warp.yx)/6.9+.61).rgb;
  #else
  vec3 s3=vec3(0.);
  #endif
  float busy=smoothstep(.30,.72,reg2+(md-.5)*.3);
  float scr=s1.r*mix(.25,.95,busy)+s2.r*mix(.15,.75,smoothstep(.62,.38,reg))+s3.r*.62*busy+(s1.g*.8+s2.g*.65+s3.g*1.1)*(.45+.55*busy); scr=min(scr,1.6);
  float scuff=(s1.b*.8+s2.b)*busy; float dust=smoothstep(.45,.9,md*.5+texture2D(uNoise,w/1.9).b*.3+scuff*.5+busy*.22);
  col+=vec3(.52,.64,.72)*(scr*.52+scuff*.10+dust*.05);
  // Stuifsneeuw: langgerekt in de windrichting, zachte rand met rafels; meer tegen de kade.
  vec2 q=driftUv(w); vec2 sh=(w-uShoreBox.xy)*uShoreBox.zw; float shore=(sh.x>0.&&sh.y>0.&&sh.x<1.&&sh.y<1.)?texture2D(uShore,sh).r:0.;
  float n0=texture2D(uNoise,q/vec2(118.,37.)+.13).r,n1=texture2D(uNoise,q/vec2(31.,8.3)).g,n2=texture2D(uNoise,q/vec2(6.7,1.7)).r,n3=texture2D(uNoise,q/vec2(1.3,.42)).b;
  float ns=n0*.62+n1*.38+(n2-.5)*.17+(n3-.5)*.055; float th=mix(1.05,.715,clamp(uSnow,0.,1.))-shore*shore*.30;
  float sk=ns-th; float mask=smoothstep(0.,.075,sk); float veil=smoothstep(-.10,.05,sk)*(.35+.9*smoothstep(.42,.7,n2*.6+n3*.4))*.42; iceSnow=clamp(max(mask,veil*(1.-mask)+mask),0.,1.);
  // Ook in de sneeuw is geschaatst: krassen snijden erdoor.
  iceSnow*=1.-clamp((s1.g+s2.g*.8)*.55+scuff*.5,0.,.75)*(1.-smoothstep(.05,.16,sk));
  vec3 sr=snowRelief(w); float thick=smoothstep(0.,.2,sk); vec3 sn=mix(vec3(.56,.67,.80),snowAlbedo(sr.z*.6+.1),thick);
  col=mix(col,sn,iceSnow);
  // Golving van het oppervlak plus rillen van krassen; mips doven alles vanzelf uit.
  vec2 g1=texture2D(uBump,w/5.3).xy/5.3*.010,g2=texture2D(uBump,w/1.17+.2).xy/1.17*.0016; iceN=normalize(vec3(-(g1+g2).x,1.,-(g1+g2).y));
  Nw=normalize(mix(iceN,bend(vec3(0.,1.,0.),sr.xy*.55*thick),iceSnow));
  float edge=mask*(1.-mask)*4.; Nw=bumpWorld(Nw,W,(mask*.035+iceSnow*n3*.008)*smoothstep(35.,8.,dist)); col*=1.-edge*.06;
  iceRough=clamp(.05+.30*milky*.4+scr*.16+scuff*.10+dust*.22+bub*.05,0.,1.);
  diffuseColor.rgb=col*diffuse; roughnessFactor=mix(.17+iceRough*.45,.88,iceSnow);
  float c=clamp(dot(V,iceN),0.,1.); iceF=(.030+.97*pow(1.-c,4.6))*(1.-iceSnow)*(1.-.55*clamp(scr*.4+dust*.5,0.,1.));
  snCover=iceSnow; snGlint=iceSnow*glints(W,V,dist)+(1.-iceSnow)*(scr*.5+dust*.35+.03)*glints(W,V,dist)*2.;`;

const ICE_AFTER = (taps: number) => /* glsl */ `
  { vec3 V=normalize(cameraPosition-vSnW); float dist=distance(cameraPosition,vSnW); vec3 R=reflect(-V,iceN); R.y=abs(R.y); vec3 sky=mix(uSkyHorizon,uSkyTop,smoothstep(0.,.62,R.y));
    vec3 refl=sky;
  #if ${taps} > 0
    if(uMirrorOn>.5){
      vec4 m=uMirrorM*vec4(vSnW,1.); vec2 uv=m.xy/m.w; float graze=1.-clamp(V.y,0.,1.);
      // Zwart ijs trekt spiegelbeelden verticaal uit en laat ze licht slingeren.
      vec2 wv=texture2D(uNoise,vSnW.xz/vec2(2.3,2.3)).rg-.5+(texture2D(uNoise,vSnW.xz/.71).gr-.5)*.45; 
      float amp=.012/(1.+dist*.03); uv+=wv*vec2(amp,amp*2.6)+iceN.xz*vec2(.10,.24);
      float sp=(.006+iceRough*.085)*mix(.55,1.,graze); float lod=uMirrorLod+iceRough*4.6; vec3 acc=vec3(0.); float tw=0.;
      float jit=hash21(gl_FragCoord.xy)-.5;
      for(int i=0;i<${taps};i++){ float f=(float(i)+.5+jit*.8)/float(${taps})*2.-1.; float k=1.-.75*f*f; acc+=k*mirrorAt(uv+vec2(sin(float(i)*2.4)*sp*.10,f*sp),lod); tw+=k; }
      refl=acc/tw;
      // Lampen en verlichte ramen branden door het zwarte ijs heen; de rest van het spiegelbeeld blijft rustig.
      float li=dot(refl,vec3(.45,.4,.15)); refl*=1.+1.5*smoothstep(.30,1.1,li)*step(refl.b,refl.r);
    }
  #else
    // Zonder spiegelbeeld: donkere gevelstrook laag boven de horizon met warme, uitgerekte lichtvlekken.
    float bank=smoothstep(.34,.10,R.y+.12*(vnoise(vec2(atan(R.x,R.z)*9.,0.))-.5)); vec2 a=vec2(atan(R.x,R.z)*26.+(vnoise(vSnW.xz*.9)-.5)*.8,R.y*7.);
    float win=smoothstep(.76,.95,vnoise(a))*bank*uLamps; refl=mix(sky,mix(uSkyHorizon,uSkyTop,.6)*.32,bank*.8)+vec3(1.,.48,.17)*win*.40;
  #endif
    vec3 ice=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
    outgoingLight=ice*(1.-iceF)+reflectedLight.directSpecular*mix(.55,1.,iceSnow)+reflectedLight.indirectSpecular*iceSnow+refl*iceF+totalEmissiveRadiance; }`;

export interface IceOptions {
  /** Hoogte van het ijsvlak; alle ijsmeshes liggen hierop. */
  iceY?: number;
  /** Objecten die niet in de spiegeling horen (sneeuwval gaat vanzelf op naam). */
  skip?: THREE.Object3D[];
}
export interface Ice {
  material: THREE.MeshStandardMaterial;
  /** Geeft de mesh het ijsmateriaal en neemt hem mee in de zichtbaarheidstoets. */
  add(mesh: THREE.Mesh): void; remove(mesh: THREE.Mesh): void;
  /** Verberg dit object in de spiegeling. */
  skip(o: THREE.Object3D): void;
  /** Verwijder dit object uit de lijst van verborgen objecten in de spiegeling. */
  unskip(o: THREE.Object3D): void;
  /** Waterpolygonen (water.json) voor extra sneeuw langs kades en boten. */
  setShore(polys: Poly[]): void;
  setIceY(y: number): void;
  /** Elk beeld, ná het zetten van de camera en vóór look.render(). Tekent de spiegeling. */
  update(focus?: THREE.Vector3): void;
  setQuality(q: Quality): void; dispose(): void;
}

export function createIce(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality, opt: IceOptions = {}): Ice {
  let q = quality, iceY = opt.iceY ?? 0, rt: THREE.WebGLRenderTarget | undefined, first = true;
  const meshes = new Set<THREE.Mesh>(), skips = new Set<THREE.Object3D>(opt.skip ?? []);
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true;
  const size = quality.name === 'low' ? 1024 : 2048, scr = scratchTexture(size), body = bodyTexture(size);
  const u = {
    uScr: { value: scr as THREE.Texture }, uBody: { value: body as THREE.Texture }, uShore: { value: none as THREE.Texture }, uShoreBox: { value: new THREE.Vector4(0, 0, 0, 0) },
    uMirror: { value: none as THREE.Texture }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uMirrorLod: { value: 0 },
    uNight: shared.uNight, uLamps: shared.uLamps, uSunDir: shared.uSunDir, uSunColor: shared.uSunColor,
  };
  const taps = () => (q.reflectionScale <= 0 ? 0 : q.name === 'high' ? 7 : 5), depthTaps = () => (q.name === 'high' ? 6 : q.name === 'medium' ? 4 : 1);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.2 }); material.name = 'ijs';
  material.onBeforeCompile = (sh) => inject(sh, u, ICE_BODY(depthTaps()), { pars: ICE_PARS(taps()), after: ICE_AFTER(taps()) });
  material.customProgramCacheKey = () => `look-ijs-${taps()}-${depthTaps()}`;

  lowDefine(material, q);

  const cam = new THREE.PerspectiveCamera(), frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), buf = new THREE.Vector2();
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), qv = new THREE.Vector4(), rm = new THREE.Matrix4();

  const last = new THREE.Matrix4();
  function mirror() {
    renderer.getDrawingBufferSize(buf); const k = q.reflectionScale * resolution.scale, w = Math.max(2, Math.round(buf.x * k)), h = Math.max(2, Math.round(buf.y * k));
    if (!rt) { rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); u.uMirror.value = rt.texture; } else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    // Gespiegelde camera: zelfde lens, onder het ijs.
    camera.updateMatrixWorld(); pos.setFromMatrixPosition(camera.matrixWorld); rm.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rm).add(pos); up.set(0, 1, 0).applyMatrix4(rm); pos.y = 2 * iceY - pos.y; look.y = 2 * iceY - look.y; up.y = -up.y; up.negate();
    cam.position.copy(pos); cam.up.copy(up); cam.lookAt(look); cam.near = camera.near; cam.far = Math.min(camera.far, q.reflectionFar); cam.fov = camera.fov; cam.aspect = camera.aspect; cam.zoom = camera.zoom; cam.layers.mask = camera.layers.mask;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    u.uMirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // Scheef voorvlak (Lengyel) op het ijs, zodat niets van onder het ijs meespiegelt; geen extra shaders nodig.
    plane.setComponents(0, 1, 0, -(iceY + 0.01)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = cam.projectionMatrix.elements; qv.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); clip.multiplyScalar(2 / clip.dot(qv));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    const hidden: THREE.Object3D[] = []; const hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; hidden.push(o); } };
    meshes.forEach(hide); skips.forEach(hide); const flakes = scene.getObjectByName('sneeuwval'); if (flakes) hide(flakes);
    const old = { rt: renderer.getRenderTarget(), face: renderer.getActiveCubeFace(), mip: renderer.getActiveMipmapLevel(), tm: renderer.toneMapping, sh: renderer.shadowMap.autoUpdate, need: renderer.shadowMap.needsUpdate, xr: renderer.xr.enabled, clear: renderer.autoClear };
    try {
      renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
      if (!first) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; }
      renderer.setRenderTarget(rt); renderer.render(scene, cam); first = false;
    } finally {
      renderer.xr.enabled = old.xr; renderer.toneMapping = old.tm; renderer.autoClear = old.clear; renderer.shadowMap.autoUpdate = old.sh; renderer.shadowMap.needsUpdate = old.need;
      renderer.setRenderTarget(old.rt, old.face, old.mip); hidden.forEach((o) => { o.visible = true; });
    }
    u.uMirrorLod.value = Math.max(0, Math.log2(q.reflectionScale * 2)); u.uMirrorOn.value = 1;
  }

  return {
    material,
    add(m) { meshes.add(m); m.material = material; m.receiveShadow = true; m.castShadow = false; },
    remove(m) { meshes.delete(m); },
    skip(o) { skips.add(o); },
    unskip(o) { skips.delete(o); },
    setIceY(y) { iceY = y; },
    setShore(polys) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const p of polys) for (const [x, z] of p.outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      if (!(x1 > x0)) return; x0 -= 2; z0 -= 2; x1 += 2; z1 += 2;
      const S = 2048, W = Math.min(S, Math.ceil((x1 - x0) * 3)), H = Math.min(S, Math.ceil((z1 - z0) * 3)), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })!;
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.setTransform(W / (x1 - x0), 0, 0, H / (z1 - z0), (-x0 * W) / (x1 - x0), (-z0 * H) / (z1 - z0)); g.lineJoin = 'round';
      // Steeds smaller en lichter: goedkope afstand tot de oever, tot 4,5 m.
      for (let i = 0; i < 14; i++) { const f = (i + 1) / 14; g.strokeStyle = `rgb(${Math.round(f * 255)},0,0)`; g.lineWidth = 9 * (1 - i / 14); for (const p of polys) for (const ring of [p.outer, ...(p.holes ?? [])]) { g.beginPath(); ring.forEach(([x, z], k) => (k ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.stroke(); } }
      const px = g.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H); for (let i = 0; i < d.length; i++) d[i] = px[i * 4];
      const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.unpackAlignment = 1; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
      if (u.uShore.value !== none) u.uShore.value.dispose(); u.uShore.value = t; u.uShoreBox.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
    },
    update() {
      const fresh = u.uMirrorOn.value > 0; u.uMirrorOn.value = 0; if (q.reflectionScale <= 0) return; camera.updateMatrixWorld();
      if (camera.matrixWorld.elements[13] <= iceY + 0.02) return;
      frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const m of meshes) if (m.visible && (!m.frustumCulled || frustum.intersectsObject(m))) {
        // 'medium': om het beeld verversen. De matrix hoort bij het beeld, dus het spiegelbeeld blijft op zijn plek; na een sprong wel direct.
        const a = camera.matrixWorld.elements, b = last.elements, jump = Math.abs(a[12] - b[12]) + Math.abs(a[13] - b[13]) + Math.abs(a[14] - b[14]) > 1 || a[8] * b[8] + a[9] * b[9] + a[10] * b[10] < 0.996;
        if (resolution.takeTurns && fresh && rt && !jump && resolution.frame % 2 === 1) { u.uMirrorOn.value = 1; return; }
        last.copy(camera.matrixWorld); mirror(); return;
      }
    },
    setQuality(n) { q = n; if (q.reflectionScale <= 0) { rt?.dispose(); rt = undefined; u.uMirror.value = none; u.uMirrorOn.value = 0; } lowDefine(material, q); },
    dispose() { rt?.dispose(); scr.dispose(); body.dispose(); if (u.uShore.value !== none) u.uShore.value.dispose(); none.dispose(); material.dispose(); meshes.clear(); },
  };
}
