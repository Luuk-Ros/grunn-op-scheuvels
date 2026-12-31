// Koek-en-zopie op het ijs of op een plein, en honden die eromheen rennen en onderuitglijden.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHalos, createPools, createSteam } from './props-kit';
import { rng } from './shared';

export interface Spot { x: number; y: number; z: number; rot?: number; /** Op een plein: de hond volgt de straat. */ land?: boolean }

/** Vorm met één kleur per hoekpunt, met een beetje ruis zodat niets egaal is. */
function paint(g: THREE.BufferGeometry, hex: string, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const k = g.index ? g.toNonIndexed() : g; k.deleteAttribute('uv'); k.translate(x, y, z);
  const n = k.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3), P = k.attributes.position;
  for (let i = 0; i < n; i++) { const f = 0.88 + 0.22 * Math.abs(Math.sin(P.getX(i) * 37.1 + P.getY(i) * 91.7 + P.getZ(i) * 53.3)); a.set([c.r * f, c.g * f, c.b * f], i * 3); }
  k.setAttribute('color', new THREE.BufferAttribute(a, 3)); return k;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0: number, r1: number, h: number, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s);

/** Kraam: schraagtafel, gestreept dakje, ketels, mokken en koek. Voorkant naar +z. */
function stallShape(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [], r = rng(12);
  for (let i = 0; i < 4; i++) g.push(paint(box(2.7, 0.19, 0.05), i % 2 ? '#7a5332' : '#6b4729', 0, 0.2 + i * 0.2, 0.72)); // voorschot van planken
  g.push(paint(box(2.9, 0.07, 0.7), '#8d6138', 0, 0.98, 0.45));
  for (const x of [-1.38, 1.38]) for (const z of [-0.55, 0.75]) g.push(paint(cyl(0.045, 0.055, z > 0 ? 2.15 : 2.45, 8), '#4a3220', x, z > 0 ? 1.07 : 1.22, z));
  for (let i = 0; i < 11; i++) g.push(paint(box(0.29, 0.05, 1.75).rotateX(0.22), i % 2 ? '#e8e2d4' : '#9a2b24', -1.45 + i * 0.29, 2.32, 0.15));
  for (let i = 0; i < 11; i++) g.push(paint(new THREE.CircleGeometry(0.145, 10, Math.PI, Math.PI).toNonIndexed(), i % 2 ? '#e8e2d4' : '#9a2b24', -1.45 + i * 0.29, 2.13, 1.04));
  for (const x of [-0.95, -0.45]) { g.push(paint(cyl(0.17, 0.2, 0.34, 16), '#8b9096', x, 1.19, 0.35), paint(cyl(0.04, 0.17, 0.08, 16), '#6e7379', x, 1.4, 0.35), paint(new THREE.TorusGeometry(0.13, 0.014, 6, 16, Math.PI), '#2a2c30', x, 1.36, 0.35)); }
  for (let i = 0; i < 9; i++) g.push(paint(cyl(0.045, 0.04, 0.1, 10), ['#b23a2e', '#2f5d8a', '#e6dfcc'][i % 3], 0.02 + i * 0.13 + r() * 0.02, 1.06, 0.62 - (i % 2) * 0.12));
  for (let i = 0; i < 14; i++) g.push(paint(cyl(0.085, 0.085, 0.028, 14), i % 3 ? '#b9823f' : '#8e5a2a', 0.6 + (i % 5) * 0.18, 1.035 + Math.floor(i / 5) * 0.03, 0.25 + r() * 0.04));
  for (const [x, z] of [[-1.75, 0.1], [1.75, -0.3]]) g.push(paint(box(0.45, 0.4, 0.45), '#6f4d2c', x, 0.2, z), paint(box(0.47, 0.05, 0.47), '#4f3520', x, 0.3, z));
  g.push(paint(box(1.9, 0.46, 0.05), '#2c1c10', 0, 2.68, 0.9));
  return mergeGeometries(g)!;
}
function sign(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d')!;
  g.fillStyle = '#2c1c10'; g.fillRect(0, 0, 512, 112); g.strokeStyle = '#d9b566'; g.lineWidth = 5; g.strokeRect(10, 10, 492, 92);
  g.fillStyle = '#f2e3bd'; g.font = 'bold 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Koek & Zopie', 256, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 0.4), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25, roughness: 0.8 })); m.position.set(0, 2.68, 0.93); return m;
}

/** Een hond van ronde vormen, neus naar +z. Romp, kop en vier poten die apart bewegen. */
function dog(coat: string, ear: string, scarf: string, mat: THREE.Material) {
  const root = new THREE.Group(), body = new THREE.Group(), cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 12);
  const trunk = [paint(cap(0.15, 0.34).rotateX(Math.PI / 2), coat, 0, 0, 0), paint(cap(0.085, 0.14).rotateX(0.75), coat, 0, 0.1, 0.27), paint(new THREE.SphereGeometry(0.12, 14, 10), coat, 0, 0.21, 0.36), paint(cap(0.055, 0.08).rotateX(Math.PI / 2), coat, 0, 0.18, 0.47),
    paint(new THREE.SphereGeometry(0.028, 8, 6), '#17110d', 0, 0.2, 0.555), ...[-1, 1].flatMap((s) => [paint(new THREE.SphereGeometry(0.018, 8, 6), '#120d0a', s * 0.055, 0.25, 0.46), paint(cap(0.035, 0.09).rotateZ(s * 0.5), ear, s * 0.115, 0.23, 0.33)]),
    paint(new THREE.TorusGeometry(0.095, 0.032, 8, 18).rotateX(-0.75), scarf, 0, 0.12, 0.29), paint(box(0.06, 0.16, 0.025), scarf, 0.07, 0.03, 0.34)];
  body.add(new THREE.Mesh(mergeGeometries(trunk)!, mat));
  const tail = new THREE.Mesh(paint(cap(0.032, 0.2), ear, 0, 0.11, 0), mat); tail.position.set(0, 0.07, -0.29); tail.rotation.x = -0.7; body.add(tail);
  const legs = [[-0.1, 0.19], [0.1, 0.19], [-0.1, -0.19], [0.1, -0.19]].map(([x, z]) => { const leg = new THREE.Mesh(mergeGeometries([paint(cap(0.042, 0.2), coat, 0, -0.13, 0), paint(new THREE.SphereGeometry(0.052, 8, 6), ear, 0, -0.27, 0.02)])!, mat); leg.position.set(x, -0.04, z); body.add(leg); return leg; });
  body.position.y = 0.36; root.add(body); root.traverse((o) => { o.castShadow = true; }); return { root, body, legs, tail };
}

/** Kramen op hun plek, met bij elke kraam een hond ervoor. */
export function zopie(list: Spot[], ground?: (x: number, z: number) => number) {
  const object = new THREE.Group(); object.name = 'koek-en-zopie';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), side = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), shape = stallShape();
  const dogs: { d: ReturnType<typeof dog>; cx: number; cz: number; y: number; a: number; t: number; land: boolean }[] = [];
  list.forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.rot ?? 0;
    const m = new THREE.Mesh(shape, side); m.castShadow = m.receiveShadow = true;
    g.add(m, sign(), createHalos([-0.9, 0, 0.9].map((x) => ({ x, y: 2.08, z: 0.95, size: 0.7, power: 0.35 }))), createPools([{ x: 0, y: 0, z: 1.8, r: 4.2, power: 0.55 }]), createSteam([{ x: -0.95, y: 1.45, z: 0.35, size: 0.14, rise: 0.7 }, { x: -0.45, y: 1.45, z: 0.35, size: 0.12, rise: 0.6 }]));
    object.add(g);
    // De hond draait zijn rondjes vóór de kraam.
    const rot = p.rot ?? 0, cx = p.x + Math.sin(rot) * 4.2, cz = p.z + Math.cos(rot) * 4.2;
    const d = dog(['#a5713d', '#2b2622', '#d8c7a4'][i % 3], ['#6e4522', '#d9d2c4', '#8a5a2e'][i % 3], ['#1f6b46', '#9a2b24', '#2c4f8a'][i % 3], mat);
    object.add(d.root); dogs.push({ d, cx, cz, y: p.y, a: i * 2.1, t: i * 3.7, land: Boolean(p.land) });
  });
  return {
    object,
    update(dt: number, focus: THREE.Vector3) {
      for (const o of dogs) {
        const near = Math.hypot(o.cx - focus.x, o.cz - focus.z) < 70; o.d.root.visible = near; if (!near) continue;
        o.t += dt; const u = o.t % 9, slip = u > 6.6 ? u - 6.6 : -1; // elke negen tellen glijdt hij uit
        const speed = slip < 0 ? 1.7 : Math.max(0, 1.7 - slip * 1.6); o.a += (speed * dt) / 1.8;
        const x = o.cx + Math.cos(o.a) * 1.8, z = o.cz + Math.sin(o.a) * 1.3, yaw = Math.atan2(-Math.sin(o.a) * 1.8, Math.cos(o.a) * 1.3);
        const spin = slip < 0 ? 0 : Math.sin(Math.min(1, slip / 1.3) * Math.PI * 0.5) * Math.PI * 2; // en tolt een keer rond
        o.d.root.position.set(x, o.land && ground ? ground(x, z) : o.y, z); o.d.root.rotation.y = yaw + spin;
        const flat = slip < 0 ? 0 : THREE.MathUtils.smoothstep(slip, 0, 0.25) * (1 - THREE.MathUtils.smoothstep(slip, 1.7, 2.3));
        o.d.body.position.y = 0.36 - 0.2 * flat + (slip < 0 ? Math.abs(Math.sin(o.t * 9)) * 0.035 : 0); o.d.body.rotation.z = flat * 0.12;
        o.d.legs.forEach((leg, k) => { const sx = k % 2 ? 1 : -1, sz = k < 2 ? 1 : -1; leg.rotation.x = Math.sin(o.t * 13 + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.7 * (slip < 0 ? 1 : 0.35) * (1 - flat) - sz * flat * 1.25; leg.rotation.z = sx * flat * 0.65; });
        o.d.tail.rotation.z = Math.sin(o.t * 11) * 0.4;
      }
    },
  };
}
