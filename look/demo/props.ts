import * as THREE from 'three'; import { stage } from './stage';
import { createTrees } from '../src/trees'; import { createLamps, lampGeometry } from '../src/lamps';
import { PROPS, createBikeRack, createHouseboat, createInstanced, createProp, createStall, createSteps, createStringLightsMany, type PropKind } from '../src/props';
const s = stage([0, 1.7, 12, 0, 4, 0]);
const snow = new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: 0.9 }), ice = new THREE.MeshStandardMaterial({ color: 0x35506a, roughness: 0.25 });
const flat = (w: number, l: number, x: number, y: number, z: number, m: THREE.Material) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m); g.position.set(x, y, z); g.receiveShadow = true; s.scene.add(g); };
// Kade aan beide kanten van een strook ijs van 24 m; ijs op y=-1,4.
flat(24, 900, 0, -1.4, -300, ice); flat(400, 900, 212, 0, -300, snow); flat(400, 900, -212, 0, -300, snow);
for (const x of [-12, 12]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 900), new THREE.MeshStandardMaterial({ color: 0x4d342b, roughness: 0.9 })); w.position.set(x + Math.sign(x) * 0.2, -0.7, -300); w.receiveShadow = true; s.scene.add(w); }
const spots = []; for (let i = 0; i < 90; i++) for (const x of [-15, 15]) spots.push({ x: x + Math.sin(i * 7) * 0.4, y: 0, z: 20 - i * 9 + (x > 0 ? 4 : 0), h: 10 + ((i * 37 + (x > 0 ? 3 : 0)) % 7) });
if (s.params.has('n')) for (let i = spots.length; i < 3000; i++) spots.push({ x: ((i * 7919) % 2000) - 1000, y: 0, z: ((i * 104729) % 2000) - 1000, h: 9 + (i % 8) });
const trees = createTrees(spots, s.look.quality); s.scene.add(trees.object); s.look.onQuality((q) => trees.setQuality(q));
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), q = s.look.quality, D = q.detail; const put = (o: THREE.Object3D, x: number, y: number, z: number, r = 0) => { o.position.set(x, y, z); o.rotation.y = r; s.scene.add(o); return o; };
const lampAt = []; for (let i = 0; i < 60; i++) for (const x of [-13.2, 13.2]) lampAt.push({ x, y: 0, z: 14 - i * 18, edge: { x: -Math.sign(x), z: 0, d: 1.2 } });
const lamps = createLamps(lampAt, q); s.scene.add(lamps.object);
const bikes = []; for (let i = 0; i < 70; i++) bikes.push({ x: i % 2 ? -17.5 : 17.3, y: 0, z: 9 - i * 2.3, rot: (i % 2 ? 0 : Math.PI) + Math.sin(i * 5) * 0.25, seed: i * 5 });
const fields = [createInstanced('bike', bikes, q), createInstanced('bench', [0, 1, 2, 3, 4].map((i) => ({ x: -14.2, y: 0, z: 2 - i * 13, rot: Math.PI / 2, seed: i })), q), createInstanced('bollard', Array.from({ length: 30 }, (_, i) => ({ x: i % 2 ? -12.5 : 12.5, y: 0, z: 9 - i * 5, seed: i % 3 ? 1 : 0 })), q),
  createInstanced('planter', [0, 1, 2, 3, 4, 5].map((i) => ({ x: 14.1, y: 0, z: 3 - i * 6, rot: Math.PI / 2, seed: i })), q)]; for (const f of fields) s.scene.add(f.object);
put(createHouseboat(0, D), 8.2, -1.4, -14, Math.PI / 2); put(createHouseboat(1, D), 8.2, -1.4, -52, Math.PI / 2); put(createHouseboat(2, D), 8.2, -1.4, -72, Math.PI / 2);
put(createProp('tjalk', 1, D), -9.4, -1.4, -24, Math.PI / 2); put(createProp('tjalk', 2, D), -9.3, -1.4, -50, Math.PI / 2); put(createProp('sloop', 1, D), -10.4, -1.4, -6, Math.PI / 2); put(createProp('sloop', 2, D), 9.9, -1.4, 1, -Math.PI / 2);
put(createStall(0, D), -4.5, -1.4, -1.5, 0.35); put(createProp('chair', 1, D), 1.2, -1.4, 3.2, 0.6); put(createProp('chair', 2, D), 2.6, -1.4, 1.6, -0.5); put(createProp('bales', 2, D), -0.6, -1.4, -2.2, 0.2); put(createProp('bales', 1, D), -7.8, -1.4, 1.6, 1.3); put(createSteps(1.4, 0, D), -11.95, 0, 5.5, Math.PI / 2); put(createBikeRack(1, D), -16.4, 0, 6);
const strings = []; for (let i = 0; i < 5; i++) strings.push({ from: V(-13.2, 3.9, -4 - i * 18), to: V(13.2, 3.9, -4 - i * 18), sag: 0.9 }); s.scene.add(createStringLightsMany(strings));
for (const f of [...fields, lamps]) s.look.onQuality((n) => f.setQuality(n));
s.run((dt) => { trees.update(dt, s.camera.position); lamps.update(dt, s.camera.position); for (const f of fields) f.update(dt, s.camera.position); });
if (s.params.has('stats')) { const tri = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g?.index) n += g.index.count / 3; }); return Math.round(n); }; const out: string[] = []; for (const k of Object.keys(PROPS) as PropKind[]) out.push(`${k} ${tri(createProp(k, 1, 1))}/${tri(createProp(k, 1, 0.2))}`); trees.object.traverse((o) => { if (o instanceof THREE.InstancedMesh) out.push(`boom ${o.geometry.index!.count / 3} x${o.count}`); }); out.push(`lamp ${lampGeometry(1).index!.count / 3}/${lampGeometry(0.2).index!.count / 3}`); console.warn(out.join(' | '));
  s.renderer.info.autoReset = false; const st = (window as any).step; (window as any).step = (dt: number, d: boolean) => { s.renderer.info.reset(); st(dt, d); if (d) { const c: string[] = []; trees.object.traverse((o) => { if (o instanceof THREE.InstancedMesh) c.push(String(o.count)); }); console.warn(`calls ${s.renderer.info.render.calls} tris ${s.renderer.info.render.triangles} boom-instanties ${c}`); } }; }
