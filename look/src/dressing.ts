import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { InstanceLod, createHalos, createSteam, propMaterial, type LodLevel, type Placement } from './props-kit';
import { propGeometry, type PropField, type PropKind } from './props';
import { farBoatGeometry } from './props-boats';
import type { Quality } from './quality';
import { WARM, shared } from './shared';

export interface Boat { x: number; z: number; /** waterlijn */ y: number; /** lengte wijst langs +x bij 0; de deur zit aan +z */ rot: number; length: number; width: number; kind: 'woonboot' | 'tjalk' | 'sloep'; seed: number }
/** Eigen maat van elk model, zodat het precies op zijn ligplaats past. */
const FLEET: Record<Boat['kind'], { kind: PropKind; variants: number; size: (v: number) => [number, number]; near: number; far: number }> = {
  woonboot: { kind: 'berth', variants: 6, size: (v) => [v >= 3 ? 9.7 : [15, 13, 16.5][v], 4.4], near: 42, far: 900 },
  tjalk: { kind: 'tjalk', variants: 3, size: (v) => [v % 2 ? 19 : 22, 4.4], near: 42, far: 900 },
  sloep: { kind: 'sloop', variants: 4, size: () => [6.4, 2.2], near: 30, far: 260 },
};
/** Alle boten in het diep, met rook uit de kachels. Per soort en variant één set instanties met twee detailniveaus. */
export function createFleet(boats: Boat[], quality: Quality): PropField {
  const object = new THREE.Group(); object.name = 'boten'; const m = propMaterial(), lods: { lod: InstanceLod; lv: LodLevel[][]; near: number; far: number }[] = [], smoke: Parameters<typeof createSteam>[0] = [], glow: Parameters<typeof createHalos>[0] = [];
  for (const [name, F] of Object.entries(FLEET)) {
    const list = boats.filter((b) => b.kind === name); if (!list.length) continue;
    const variant = (b: Boat) => (b.kind === 'woonboot' ? (b.seed % 3) + (b.length < 11.5 ? 3 : 0) : b.seed % F.variants);
    const at: Placement[] = list.map((b) => { const [L, W] = F.size(variant(b)); return { x: b.x, y: b.y, z: b.z, rot: b.rot, stretch: [b.length / L, b.width / W] }; });
    // Bouwnummer in props-boats.ts: 0-2 lang, 5-7 kort.
    const model = (v: number) => (name === 'woonboot' && v >= 3 ? v + 2 : v);
    const lv = Array.from({ length: F.variants }, (_, v): LodLevel[] => [{ geometry: propGeometry(F.kind, model(v), 1), material: m, from: 0, to: 0, cast: true }, { geometry: propGeometry(F.kind, model(v), 0.2), material: m, from: 0, to: 0, cast: true }, ...(F.kind === 'sloop' ? [] : [{ geometry: farBoatGeometry(name as 'woonboot' | 'tjalk', model(v)), material: m, from: 0, to: 0, cast: false }])]);
    const lod = new InstanceLod(at, (i) => variant(list[i]), lv, 14); lods.push({ lod, lv, near: F.near, far: F.far }); object.add(lod.object);
    if (name === 'woonboot') for (const b of list) {
      const v = variant(b), [L] = F.size(v), s = b.length / L, cab = L - 2.6, c = Math.cos(b.rot), n = Math.sin(b.rot), put = (x: number, z: number): [number, number] => [b.x + x * s * c + z * n, b.z - x * s * n + z * c];
      const [dx, dz] = put(-0.3 + cab * 0.22 + 0.72, 1.8 * (b.width / 4.4)); glow.push({ x: dx, y: b.y + 2.36, z: dz, size: 0.9, power: 0.4 });
      if (b.seed % 3 !== 1) { const [x, z] = put(-0.3 - cab * 0.28, -0.6 * (b.width / 4.4)); smoke.push({ x, y: b.y + 4.2, z, size: 0.55, rise: 3.6, dark: 0.35 }); }
    }
  }
  if (glow.length) object.add(createHalos(glow)); if (smoke.length) object.add(createSteam(smoke, 8));
  const setQuality = (q: Quality) => { for (const { lod, lv, near, far } of lods) { for (const l of lv) { l[0].to = l[1].from = near * (0.2 + 0.8 * q.detail); const end = far * (0.35 + 0.65 * q.detail); if (l[2]) { l[1].to = l[2].from = 60 + 70 * q.detail; l[2].to = end; } else l[1].to = end; } lod.refresh(); } };
  setQuality(quality); return { object, setQuality, update: (_d, f) => { for (const l of lods) l.lod.update(f); } };
}

let bulbs: THREE.MeshBasicMaterial | undefined;
function bulbMaterial() {
  if (bulbs) return bulbs; const m = (bulbs = new THREE.MeshBasicMaterial({ color: WARM.bulb.clone().multiplyScalar(3.4) })); m.name = 'lampjes';
  m.onBeforeCompile = (s) => { s.uniforms.uLamps = shared.uLamps; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamps;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(.42, .41, .39), diffuseColor.rgb, uLamps);'); };
  m.customProgramCacheKey = () => 'lampjes'; return m;
}
export interface Festoon { from: [number, number, number]; to: [number, number, number]; sag: number; /** hangt er een ster in het midden? */ star?: boolean }
/** Lichtsnoeren over de winkelstraten: één mesh voor de draden, één voor de lampjes, één voor de sterren en één voor de gloed. */
export function createFestoons(list: Festoon[]): { object: THREE.Object3D } {
  const g = new THREE.Group(); g.name = 'lichtsnoeren'; if (!list.length) return { object: g };
  const wire: number[] = [], bulb: THREE.Vector3[] = [], stars: { p: THREE.Vector3; a: number }[] = [], glow: Parameters<typeof createHalos>[0] = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  const pushTri = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3) => wire.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
  const pushMount = (center: THREE.Vector3, rx: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3) => {
    const corner = (sx: number, sy: number, sz: number) => center.clone().addScaledVector(rx, sx * 0.045).addScaledVector(up, sy * 0.065).addScaledVector(fwd, sz * 0.045);
    const faces: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
      [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)],
      [corner(1, -1, -1), corner(-1, -1, -1), corner(-1, 1, -1), corner(1, 1, -1)],
      [corner(1, -1, 1), corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1)],
      [corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1)],
      [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)],
      [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)],
    ];
    for (const [v0, v1, v2, v3] of faces) { pushTri(v0, v1, v2); pushTri(v0, v2, v3); }
  };
  const worldUp = new THREE.Vector3(0, 1, 0);
  for (const { from, to, sag, star } of list) {
    a.set(...from); b.set(...to); const L = a.distanceTo(b), at = (t: number) => { const p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); return p; }, n = Math.max(6, Math.ceil(L / 1.1));
    // Draad: een smal driehoekig kokertje van zes driehoeken per stuk.
    const fwd = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(), right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const side = right.clone().multiplyScalar(0.011), up = new THREE.Vector3(0, 0.018, 0), ring = (p: THREE.Vector3) => [p.clone().add(side), p.clone().sub(side), p.clone().add(up)];
    for (let i = 0; i < n; i++) { const P = ring(at(i / n)), Q = ring(at((i + 1) / n)); for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; for (const v of [P[k], Q[k], Q[l], P[k], Q[l], P[l]]) wire.push(v.x, v.y, v.z); } }
    // Gevelbeugels/rozetten op beide ankerpunten.
    pushMount(a, right, worldUp, fwd); pushMount(b, right, worldUp, fwd);
    const c = Math.max(4, Math.round(L / 0.62)); for (let i = 0; i < c; i++) { const t = (i + 0.5) / c; if (star && Math.abs(t - 0.5) * L < 0.7) continue; const p = at(t); p.y -= 0.075; bulb.push(p); if (i % 2 === 0) glow.push({ x: p.x, y: p.y, z: p.z, size: 0.55, power: 0.34 }); }
    if (star) {
      const top = at(0.5), bot = top.clone(); bot.y -= 0.22;
      const dr = right.clone().multiplyScalar(0.008), df = fwd.clone().multiplyScalar(0.008);
      const drop = (q: THREE.Vector3) => [q.clone().add(dr), q.clone().sub(dr), q.clone().add(df)];
      const P = drop(top), Q = drop(bot);
      for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; pushTri(P[k], Q[k], Q[l]); pushTri(P[k], Q[l], P[l]); }
      const p = top.clone(); p.y -= 0.72; stars.push({ p, a: Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2 }); glow.push({ x: p.x, y: p.y, z: p.z, size: 1.7, power: 0.3 });
    }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); g.add(new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: 0x0a0c10 })));
  const M = new THREE.Matrix4(), put = (geo: THREE.BufferGeometry, n: number, f: (i: number) => THREE.Matrix4) => { const m = new THREE.InstancedMesh(geo, bulbMaterial(), n); for (let i = 0; i < n; i++) m.setMatrixAt(i, f(i)); m.computeBoundingSphere(); g.add(m); };
  put(new THREE.SphereGeometry(0.032, 8, 6).scale(1, 1.2, 1), bulb.length, (i) => M.makeTranslation(bulb[i]));
  if (stars.length) put(starGeometry(), stars.length, (i) => M.makeRotationY(stars[i].a).setPosition(stars[i].p));
  g.add(createHalos(glow)); return { object: g };
}
/** Achtpuntige ster van dunne staven met een kleinere ster erin. */
function starGeometry() {
  const parts: THREE.BufferGeometry[] = [], rod = (x0: number, y0: number, x1: number, y1: number) => { const l = Math.hypot(x1 - x0, y1 - y0); parts.push(new THREE.BoxGeometry(l, 0.022, 0.022).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0)); };
  const P = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.2 : i % 4 ? 0.36 : 0.55; return [Math.sin(a) * r, Math.cos(a) * r]; });
  P.forEach((p, i) => { const q = P[(i + 1) % 16]; rod(p[0], p[1], q[0], q[1]); if (i % 2 === 0) rod(0, 0, p[0] * 0.8, p[1] * 0.8); }); return mergeGeometries(parts)!;
}
/** Rook uit schoorstenen. */
export function createSmoke(list: { x: number; y: number; z: number }[]): { object: THREE.Object3D } { return { object: list.length ? createSteam(list.map((l) => ({ ...l, size: 0.8, rise: 6, dark: 0.25 })), 9) : new THREE.Group() }; }
