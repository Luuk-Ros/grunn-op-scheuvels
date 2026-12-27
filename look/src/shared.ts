import * as THREE from 'three';

/**
 * Uniforms die alle materialen delen. Verwijs naar hetzelfde object
 * (`shader.uniforms.uNight = shared.uNight`), dan werkt één wijziging overal door.
 */
export const shared = {
  /** Seconden sinds de start. */
  uTime: { value: 0 },
  /** 0 = vol daglicht, 1 = nacht. */
  uNight: { value: 0 },
  /** Hoeveel de kunstverlichting (ramen, lantaarns) brandt, 0..1. */
  uLamps: { value: 1 },
  /** Richting naar de zon of maan (genormaliseerd). */
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  /** Kleur maal sterkte van zon of maan. */
  uSunColor: { value: new THREE.Color() },
  uSkyTop: { value: new THREE.Color() },
  uSkyHorizon: { value: new THREE.Color() },
  /** 0 = geen sneeuw, 1 = dik pak. */
  uSnow: { value: 1 },
  /** Wind in m/s op het xz-vlak. */
  uWind: { value: new THREE.Vector2(1.1, 0.5) },
};

/** Vaste warme lampkleuren (lineair), zodat ramen en lantaarns bij elkaar passen. */
export const WARM = {
  window: new THREE.Color('#ffb257'),
  lamp: new THREE.Color('#ffc987'),
  bulb: new THREE.Color('#ffdba6'),
};

/** Ruisfuncties voor in shaders: hash21, hash22, vnoise, fbm. */
export const NOISE_GLSL = /* glsl */ `
#ifndef LOOK_NOISE
#define LOOK_NOISE
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),u.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*vnoise(p); p=m*p+17.3; a*=.5; } return s; }
#endif
`;

/** Vaste pseudo-toevalsreeks, zodat de stad er elke keer hetzelfde uitziet. */
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
