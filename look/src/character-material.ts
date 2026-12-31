import * as THREE from 'three';
import { NOISE_GLSL, shared } from './shared';
import { KNIT_GLSL } from './knitting';

/**
 * Eén materiaal voor de hele mens: `aKind` kiest de stof, `aTint` de kleur (wortel) en de omgevingsschaduw.
 * De reliëfnormaal komt uit een hoogtefunctie in meters en dooft uit zodra het detail kleiner is dan een beeldpunt.
 */
export interface CharacterMaterial extends THREE.MeshStandardMaterial { userData: { uBlade: { value: number }; uSnowOn: { value: number }; uFade: { value: number } } }

export function characterMaterial(detail = 1, blade = 1): CharacterMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }) as CharacterMaterial, bump = detail > 0.5;
  m.userData = { uBlade: { value: blade }, uSnowOn: { value: 0.55 }, uFade: { value: 1 } };
  if (bump) m.defines = { ...m.defines, CH_BUMP: '' };
  m.customProgramCacheKey = () => `mens-${bump}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBlade: m.userData.uBlade, uSnowOn: m.userData.uSnowOn, uFade: m.userData.uFade, uSnow: shared.uSnow, uNight: shared.uNight });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aKind; attribute vec4 aTint; uniform float uBlade; flat varying float vKind; varying vec4 vTint; varying vec3 vRest,vRestN,vWN; varying vec2 vSeam;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vKind=aKind; vTint=aTint; vRest=position; vRestN=normal; vSeam=uv;
      // IJzers schuiven bij het afstappen de zool in.
      if(position.y<.13&&((aKind>5.5&&aKind<6.5)||(aKind>9.5&&aKind<10.5))) transformed.yz=vec2(mix(.012,transformed.y,uBlade),-.05+(transformed.z+.05)*mix(.55,1.,uBlade));`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vWN=inverseTransformDirection(transformedNormal,viewMatrix);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      float freckle(vec2 p){ p*=210.; vec2 c=floor(p),j=fract(sin(vec2(dot(c,vec2(12.99,78.23)),dot(c,vec2(39.35,11.14))))*4375.5); return j.x*j.y>.18?1.-smoothstep(.10,.26,length(p-c-.3-.4*j)):0.; }
      flat varying float vKind; varying vec4 vTint; varying vec3 vRest,vRestN,vWN; varying vec2 vSeam; uniform float uSnowOn,uSnow,uNight,uFade;
      float bayer4(vec2 p){ vec2 c=mod(floor(p),4.); int i=int(c.x)+int(c.y)*4; float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i]+0.5)/16.; }
      ${NOISE_GLSL}
      ${KNIT_GLSL}
      float gFuzz,gRough,gMetal,gAO; vec3 gFuzzC;
      vec2 restUv(){ vec3 a=abs(vRestN); return a.y>.75?vRest.xz:(a.x>a.z?vRest.zy+3.:vRest.xy); }
      // Hoogte van een gebreide steek; x telt steken, y telt toeren.
      float stitch(vec2 p){ float x=fract(p.x)-.5; float y=fract(p.y+abs(x)*1.1)-.5; float a=1.-smoothstep(.0,.5,abs(abs(x)-.24)*2.); return a*(1.-3.2*y*y); }
      float seamH(vec2 s){ vec2 q=s/.0032; return (1.-smoothstep(.003,.008,length(fwidth(vRest))))*(-exp(-q.x*q.x)-.9*exp(-q.y*q.y)); }
      float relief(int k,vec2 p,vec2 s,float fd){
        if(k==0) return seamH(s)*.0021+(vnoise(p*420.)*.00045+vnoise(p*150.)*.0006)*fd+vnoise(p*46.)*.0009;
        if(k==1) return stitch(s)*.0019*fd;
        if(k==2) return seamH(s)*.0014+sin((p.x*.8+p.y*.6)*1500.)*.00016*fd+vnoise(p*60.)*.0009;
        if(k==3) return seamH(s)*.0016+(vnoise(p*330.)*.0003)*fd+vnoise(p*70.)*.0011;
        if(k==5) return vnoise(vec2(s.x*3.1,s.y*.35))*.0024*fd+vnoise(s*vec2(1.,.15))*.002;
        if(k==7) return seamH(s)*.002+(sin(p.x*1700.)*sin(p.y*1700.))*.0001*fd+vnoise(p*55.)*.0014;
        if(k==8) return seamH(s)*.0024+vnoise(p*95.)*.0011+vnoise(p*40.)*.0014;
        return 0.; }`)
      .replace('#include <color_fragment>', `
      if(uFade<0.999&&bayer4(gl_FragCoord.xy)>uFade) discard;
      int kd=int(vKind+.5); vec2 rp=restUv(); float px=length(fwidth(vRest)); 
      vec3 base=vTint.rgb*vTint.rgb; gAO=vTint.a; gFuzz=0.; gFuzzC=base; gRough=.9; gMetal=0.;
      float mott=vnoise(rp*90.)*.55+vnoise(rp*260.)*.45*(1.-smoothstep(.002,.006,px)); mott=(mott-.5)*2.; float wear=vnoise(rp*14.)-.5;
      if(kd==0){ base*=1.+mott*.3+wear*.18; base+=vec3(.018,.02,.026)*max(mott,0.); gRough=.95; gFuzz=.55; gFuzzC=base*2.2+.03; }
      else if(kd==1){ float f=1.-smoothstep(.35,.9,max(fwidth(vSeam.x),fwidth(vSeam.y))); base*=1.+wear*.12-(1.-stitch(vSeam))*.34*f; gRough=1.; gFuzz=.85; gFuzzC=min(base*1.6+.03,vec3(.6)); }
      else if(kd==2){ base*=1.+mott*.2+wear*.3; gRough=.92; gFuzz=.28; gFuzzC=base*1.6+.015; }
      else if(kd==3){ base*=1.+mott*.14+wear*.5; gRough=.5+wear*.2; }
      else if(kd==4){ base=mix(base,base*vec3(1.08,.58,.52),clamp(vSeam.x,0.,1.)*.85); base*=1.+wear*.08; base*=1.-vec3(.10,.20,.25)*vSeam.y*freckle(vRest.xy)*(1.-smoothstep(.001,.003,px)); gRough=.56; gFuzz=.3; gFuzzC=base*vec3(1.4,.75,.6); }
      else if(kd==5){ float h=vnoise(vec2(vSeam.x*3.1,vSeam.y*.35)); base*=.62+h*.75; gRough=.72; gFuzz=.5; gFuzzC=base*1.8; }
      else if(kd==6){ gRough=.28; gMetal=.7; }
      else if(kd==10){ base*=.8+.4*vnoise(vec2(vRest.x*260.,vRest.z*18.)); gRough=.55; }
      else if(kd>=20){ base=knitwear(kd-20,base,vRest,vRestN); gRough=1.; gFuzz=.8; gFuzzC=min(base*1.5+.03,vec3(.6)); }
      else if(kd==7){ base*=1.+mott*.18+wear*.42; gRough=.8; gFuzz=.12; }
      else if(kd==8){ base*=1.+mott*.06+wear*.12; gRough=.68; gFuzz=.12; }
      else { gRough=.16; }
      if(kd==0||kd==7||kd==2||kd==8||kd==3){ // Naad: donkere gleuf met lichte stiksels ernaast
        vec2 e=abs(vSeam); float w=max(.0018,px*.7),k=min(1.,.0036/w); float sd=max(1.-smoothstep(w*.5,w*1.6,e.x),1.-smoothstep(w*.5,w*1.6,e.y)); base*=1.-.5*sd*k; }
      float up=smoothstep(.5,.98,vRestN.y)*smoothstep(.1,.6,normalize(vWN).y); float sn=0.;
      if(kd!=4&&kd!=6&&kd!=9&&kd!=10){ sn=up*smoothstep(.48,.95,vnoise(vRest.xz*70.+vRest.y*21.)*.5+vnoise(vRest.xz*170.)*.5+up*.16)*uSnow*uSnowOn; base=mix(base,vec3(.8,.85,.92),sn*.8); gRough=mix(gRough,.95,sn); }
      diffuseColor.rgb=base*mix(1.,gAO,.45);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', `
      #ifdef CH_BUMP
      { vec2 dx=dFdx(rp),dy=dFdy(rp),sx=dFdx(vSeam),sy=dFdy(vSeam); float fd=1.-smoothstep(.0012,.0045,px); if(kd==1) fd=1.-smoothstep(.3,.75,max(fwidth(vSeam.x),fwidth(vSeam.y)));
        if(dot(dx,dx)+dot(dy,dy)<.0009){ float h0=relief(kd,rp,vSeam,fd); vec2 dh=vec2(relief(kd,rp+dx,vSeam+sx,fd),relief(kd,rp+dy,vSeam+sy,fd))-h0;
          vec3 q1=dFdx(-vViewPosition),q2=dFdy(-vViewPosition),r1=cross(q2,normal),r2=cross(normal,q1); float det=dot(q1,r1)*faceDirection;
          float lim=.8*length(q1); dh=clamp(dh,-lim,lim); normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2)+normal*1e-9); } }
      #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.),rim=pow(1.-nv,2.6); 
        // Pluisrand: vezels vangen licht langs de omtrek.
        reflectedLight.indirectDiffuse+=gFuzz*rim*gFuzzC*irradiance*.55; reflectedLight.directDiffuse*=1.+gFuzz*rim*.9; }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gAO; reflectedLight.directDiffuse*=mix(1.,gAO,.5);`);
  };
  return m;
}
