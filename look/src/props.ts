import * as THREE from 'three';
import type { Quality } from './quality';
import { InstanceLod, Kit, createHalos, createPools, createSteam, propMaterial, type Glow, type LodLevel, type Mat, type Placement } from './props-kit';
import { balesGeometry, benchGeometry, bikeGeometry, bikeRackGeometry, bakfietsGeometry, bollardGeometry, chairGeometry, fatbikeGeometry, planterGeometry, stadsfietsGeometry, stepsGeometry } from './props-street';
import { houseboatGeometry, sloopGeometry, tjalkGeometry } from './props-boats';
import { STALL, stallGeometry } from './props-stall';

export { createHalos, createPools, createSteam, propMaterial, type Placement, type Glow } from './props-kit';
export type PropKind = 'bike' | 'stadsfiets' | 'bakfiets' | 'fatbike' | 'bikerack' | 'bench' | 'bollard' | 'chair' | 'steps' | 'planter' | 'bales' | 'houseboat' | 'berth' | 'tjalk' | 'sloop' | 'stall';
interface Def { make: (seed: number, detail: number) => THREE.BufferGeometry; variants: number; /** straal, voor zicht */ r: number; /** afstand waarop de grove vorm het overneemt */ near: number; far: number }
/**
 * Maten in meters, y = 0 is de grond (boten: het ijs), lengte langs x. Voorkant: bank, stoel, kraam en trap kijken naar +z;
 * fiets en boten wijzen met de voorkant naar +x, de loopplank van de woonboot ligt aan +z.
 */
export const PROPS: Record<PropKind, Def> = {
  bike: { make: bikeGeometry, variants: 6, r: 1.2, near: 16, far: 130 }, stadsfiets: { make: stadsfietsGeometry, variants: 5, r: 1.2, near: 16, far: 130 }, bakfiets: { make: bakfietsGeometry, variants: 4, r: 1.6, near: 18, far: 145 }, fatbike: { make: fatbikeGeometry, variants: 4, r: 1.2, near: 16, far: 130 }, bikerack: { make: bikeRackGeometry, variants: 2, r: 2.6, near: 20, far: 140 },
  bench: { make: benchGeometry, variants: 3, r: 1.2, near: 25, far: 220 }, bollard: { make: bollardGeometry, variants: 2, r: 0.7, near: 18, far: 160 },
  chair: { make: chairGeometry, variants: 3, r: 0.8, near: 20, far: 180 }, steps: { make: stepsGeometry, variants: 2, r: 2.5, near: 30, far: 300 }, planter: { make: planterGeometry, variants: 4, r: 1.2, near: 18, far: 200 }, bales: { make: balesGeometry, variants: 3, r: 2, near: 20, far: 220 },
  houseboat: { make: houseboatGeometry, variants: 5, r: 11, near: 50, far: 900 }, berth: { make: (s, d) => houseboatGeometry(s, d, 0), variants: 10, r: 11, near: 50, far: 900 }, tjalk: { make: tjalkGeometry, variants: 4, r: 16, near: 50, far: 900 }, sloop: { make: sloopGeometry, variants: 4, r: 4, near: 35, far: 400 }, stall: { make: stallGeometry, variants: 3, r: 3, near: 40, far: 400 },
};
const cache = new Map<string, THREE.BufferGeometry>();
export function propGeometry(kind: PropKind, seed = 0, detail = 1) { const D = PROPS[kind], v = Math.abs(Math.floor(seed)) % D.variants, id = `${kind}${v}${detail >= 0.5 ? 'h' : 'l'}`; let g = cache.get(id); if (!g) cache.set(id, (g = D.make(v, detail >= 0.5 ? 1 : 0.2))); return g; }
/** Eén los voorwerp als enkele mesh. */
export function createProp(kind: PropKind, seed = 0, detail = 1) { const m = new THREE.Mesh(propGeometry(kind, seed, detail), propMaterial()); m.castShadow = m.receiveShadow = true; m.name = kind; return m; }

export interface PropField { object: THREE.Object3D; update(dt: number, focus: THREE.Vector3): void; setQuality(q: Quality): void; setPlacement(i: number, p: Placement | null): void }
/** Veel exemplaren tegelijk: hoogstens 2 draw calls per variant, ongeacht het aantal. */
export function createInstanced(kind: PropKind, list: Placement[], quality: Quality, near = PROPS[kind].near, far = PROPS[kind].far): PropField {
  const D = PROPS[kind], n = Math.min(D.variants, Math.max(1, list.length)), m = propMaterial(), v = (i: number) => Math.abs(Math.floor(list[i].seed ?? i * 7 + 3)) % n;
  const lv: LodLevel[][] = Array.from({ length: n }, (_, s) => [{ geometry: propGeometry(kind, s, 1), material: m, from: 0, to: 0, cast: true }, { geometry: propGeometry(kind, s, 0.2), material: m, from: 0, to: 0, cast: D.r > 2 }]);
  const lod = new InstanceLod(list, v, lv, D.r * 1.3); lod.object.name = kind; const setQuality = (q: Quality) => { const a = near * (0.25 + 0.75 * q.detail), b = far * (0.4 + 0.6 * q.detail); for (const l of lv) { l[0].to = l[1].from = a; l[1].to = b; } lod.refresh(); };
  setQuality(quality); return { object: lod.object, setQuality, setPlacement: (i, p) => lod.setPlacement(i, p), update: (_d, f) => { lod.update(f); } };
}

/** Rij fietsen in een rek, over z verdeeld; de wielen staan in de beugels. */
export function createBikeRack(seed = 0, detail = 1) {
  const g = new THREE.Group(), k = new Kit(detail, seed), S: Mat = { c: '#8b9198', r: 0.4, m: 0.8 }, n = 7, w = n * 0.55; for (const x of [0.32, 0.72]) k.rod([x, 0.05, -w / 2], [x, 0.05, w / 2], 0.022, S);
  for (let i = 0; i < n; i++) { const z = -w / 2 + 0.275 + i * 0.55; for (const s of [-0.04, 0.04]) k.tube([[0.32, 0.05, z + s], [0.36, 0.42, z + s], [0.52, 0.56, z + s], [0.68, 0.42, z + s], [0.72, 0.05, z + s]], 0.009, S, { steps: 8, sides: 5 }); }
  const rack = new THREE.Mesh(k.build(), propMaterial()); rack.castShadow = rack.receiveShadow = true; g.add(rack);
  for (let i = 0; i < n; i++) { if (k.rand() < 0.22) continue; const b = createProp('bike', Math.floor(k.rand() * 6), detail); b.position.set(-0.05 + k.rand() * 0.06, 0, -w / 2 + 0.275 + i * 0.55); b.rotation.set(0.06, (k.rand() - 0.5) * 0.08, 0); g.add(b); } return g;
}
/** Alle eierballenkramen samen, elk met lampen en een dampende ketel. */
export function createStalls(list: Placement[]) {
  const object = new THREE.Group(); object.name = 'kramen'; for (const p of list) { const s = createStall(1); s.position.set(p.x, p.y, p.z); s.rotation.y = p.rot ?? 0; object.add(s); } return { object };
}
/** Kraam met licht, gloed, lichtvlek en dampende ketel (4 draw calls). */
export function createStall(seed = 0, detail = 1) {
  const g = new THREE.Group(); g.name = 'eierballenkraam'; g.add(createProp('stall', seed, detail), createHalos(STALL.lamps.map(([x, y, z]) => ({ x, y, z, size: 0.9, power: 0.35 }))), createPools([{ x: 0, y: 0, z: 1.9, r: 4.5, power: 0.6 }]), createSteam([{ x: STALL.kettle[0] - 0.25, y: STALL.kettle[1], z: STALL.kettle[2], size: 0.15, rise: 0.75 }]));
  g.userData.light = new THREE.Vector3(0, 1.9, 1); return g;
}
/** Woonboot met rook uit de kachelpijp en een gloed bij de deur. */
export function createHouseboat(seed = 0, detail = 1) {
  const g = new THREE.Group(), v = seed % 5, L = [15, 13, 16.5][v % 3], cab = L - 2.6; g.name = 'woonboot'; g.add(createProp('houseboat', seed, detail), createHalos([{ x: -0.3 + cab * 0.22 + 0.72, y: 2.36, z: 1.8, size: 0.9, power: 0.5 }]), createSteam([{ x: -0.3 - cab * 0.28, y: 4.2, z: -0.6, size: 0.55, rise: 3.6, dark: 0.35 }], 12)); return g;
}

/** Eén of meer lichtsnoeren tussen twee punten; `sag` in meters. Alles samen 2 draw calls. */
export function createStringLightsMany(list: { from: THREE.Vector3; to: THREE.Vector3; sag: number }[], spacing = 0.7) {
  const k = new Kit(1, 5), WIRE: Mat = { c: '#101214', r: 0.8, s: false }, glow: Glow[] = [];
  for (const { from, to, sag } of list) {
    const L = from.distanceTo(to), at = (t: number) => { const p = from.clone().lerp(to, t); p.y -= sag * 4 * t * (1 - t); return p; }, n = Math.max(4, Math.ceil(L / 1.2)); k.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n)), 0.007, WIRE, { sides: 3 });
    const b = Math.max(1, Math.floor(L / spacing)); for (let i = 0; i < b; i++) { const p = at((i + 0.5) / b); k.lathe([[0.012, -0.05], [0.014, 0.004]], p.x, p.y, p.z, WIRE, 5, { hard: true }); k.lathe([[0.001, -0.135], [0.024, -0.12], [0.031, -0.095], [0.026, -0.068], [0.012, -0.05]], p.x, p.y, p.z, { c: '#ffdba6', r: 0.25, e: 6, s: false }, 7); glow.push({ x: p.x, y: p.y - 0.09, z: p.z, size: 0.36, power: 0.55 }); }
  }
  const g = new THREE.Group(); g.name = 'lichtsnoer'; const m = new THREE.Mesh(k.build(), propMaterial()); g.add(m, createHalos(glow)); return g;
}
export function createStringLights(from: THREE.Vector3, to: THREE.Vector3, sag = 0.8) { return createStringLightsMany([{ from, to, sag }]); }
/** Trap van kade naar ijs met de juiste hoogte. */
export function createSteps(drop = 1.4, seed = 0, detail = 1) { const m = new THREE.Mesh(stepsGeometry(seed, detail, drop), propMaterial()); m.castShadow = m.receiveShadow = true; m.name = 'trap'; return m; }
