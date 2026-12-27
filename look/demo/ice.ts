import * as THREE from 'three'; import { stage } from './stage';
import { shared, WARM, rng } from '../src'; import { createIce } from '../src/ice'; import { createSnowMaterials, addSnowCap } from '../src/snow'; import { Tracks } from '../src/tracks';
// Gracht langs z, 22 m breed; ijs op y=0, kade op 1,6 m. Camera standaard op spelerhoogte.
const s = stage([1.5, 2.5, 9, 0, 1.1, -14]), { scene, look } = s, r = rng(3), HW = 11, KY = 1.6;
const M = createSnowMaterials(look.quality, { iceY: 0 }), ice = createIce(s.renderer, scene, s.camera, look.quality, { iceY: 0 }), tracks = new Tracks(look.quality); scene.add(tracks.object); ice.skip(tracks.object);
look.onQuality((q) => { ice.setQuality(q); M.setQuality(q); tracks.setQuality(q); });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
const im = mesh(flat(2 * HW, 400), M.snow, 0, 0, -120, false); ice.add(im); ice.setShore([{ outer: [[-HW, -320], [HW, -320], [HW, 80], [-HW, 80]], holes: [[[-10.5, -17], [-6.5, -17], [-6.5, -1], [-10.5, -1]]] }]);
for (const sd of [-1, 1]) {
  mesh(new THREE.BoxGeometry(0.6, KY + 0.6, 400), M.quay, sd * (HW + 0.3), KY / 2 - 0.2, -120);
  mesh(flat(3, 400), M.snow, sd * (HW + 2.1), KY, -120, false); mesh(flat(5, 400), M.road, sd * (HW + 6.1), KY, -120, false); mesh(flat(60, 400), M.snow, sd * (HW + 38.6), KY, -120, false);
  let z = 60; while (z > -300) {
    const w = 5 + r() * 4, h = 7 + r() * 7, x = sd * (HW + 14), g = new THREE.BoxGeometry(10, h, w), col = new THREE.Color().setHSL(0.01 + r() * 0.06, 0.25 + r() * 0.3, 0.14 + r() * 0.14);
    mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }), x, KY + h / 2, z - w / 2);
    const rg = new THREE.CylinderGeometry(0.01, (w / 2) * 1.414, 3.2, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); rg.scale(10 / w, 1, 1); rg.computeVertexNormals(); mesh(rg, M.roof, x, KY + h + 1.6, z - w / 2);
    for (let y = 1.6; y < h - 1; y += 2.7) for (let k = 0; k < Math.floor(w / 1.7); k++) { const lit = r() < 0.45; const wm = lit ? new THREE.MeshStandardMaterial({ color: 0x111111, emissive: WARM.window, emissiveIntensity: (0.9 + r()) * (0.25 + 0.75 * shared.uLamps.value) }) : new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.15 }); mesh(new THREE.BoxGeometry(0.06, 1.6, 0.95), wm, x - sd * 5.02, KY + y + 0.4, z - 1 - k * 1.7, false); }
    z -= w;
  }
  const pole = addSnowCap(new THREE.MeshStandardMaterial({ color: 0x10140f, roughness: 0.6 })), bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: WARM.bulb, emissiveIntensity: 6 * shared.uLamps.value });
  for (let k = 0; k < 14; k++) { const z = 14 - k * 19 - (sd > 0 ? 8 : 0); mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.6, 8), pole, sd * (HW + 1.1), KY + 1.8, z); mesh(new THREE.SphereGeometry(0.17, 12, 8), bulb, sd * (HW + 1.1), KY + 3.75, z, false); mesh(new THREE.ConeGeometry(0.3, 0.2, 8), pole, sd * (HW + 1.1), KY + 4, z);
    if (k < 3) { const l = new THREE.PointLight(WARM.lamp, 26 * shared.uLamps.value, 16, 2); l.position.set(sd * (HW + 0.8), KY + 3.6, z); scene.add(l); } }
}
// Woonboot, brug en wat ronde vormen met sneeuwkap.
mesh(new THREE.BoxGeometry(4, 2.4, 16), addSnowCap(new THREE.MeshStandardMaterial({ color: 0x14323a, roughness: 0.6 })), -8.5, 0.9, -9);
for (let k = 0; k < 5; k++) mesh(new THREE.BoxGeometry(0.06, 0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0, emissive: WARM.window, emissiveIntensity: 1.6 * shared.uLamps.value }), -6.48, 1.2, -3 - k * 3, false);
{ const sh = new THREE.Shape(); sh.moveTo(-14, 0); sh.lineTo(-14, 2.4); sh.quadraticCurveTo(0, 5.4, 14, 2.4); sh.lineTo(14, 0); sh.lineTo(8, 0); sh.absarc(0, -2.2, 6.2, Math.PI * 0.18, Math.PI * 0.82, false); sh.lineTo(-8, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: 7, bevelEnabled: false, curveSegments: 24 }); mesh(g, M.bridge, 0, 0, -75); }
const knob = addSnowCap(new THREE.MeshStandardMaterial({ color: 0x6b1f18, roughness: 0.5 })); mesh(new THREE.SphereGeometry(0.5, 32, 20), knob, 12.2, KY + 0.5, 1.5); mesh(new THREE.TorusKnotGeometry(0.4, 0.13, 120, 14), knob, 12.2, KY + 0.8, -0.8);
// ?vc: compileertest met vertexkleuren en instancing.
if (s.params.has('vc')) { const V = createSnowMaterials(look.quality, { iceY: 0 }); [V.snow, V.road, V.roof, V.quay, V.bridge, addSnowCap(new THREE.MeshStandardMaterial({ color: 0x335544 }))].forEach((m, i) => { m.vertexColors = true; for (const inst of [0, 1]) { const g = new THREE.CylinderGeometry(0.05, 0.9, 1.2, 4).toNonIndexed(); g.computeVertexNormals(); const c = [0x9a4030, 0x55585f, 0xb0a080][i % 3]; const cc = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < a.length; k += 3) cc.toArray(a, k); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const x = -5 + i * 2, y = 0.6 + inst * 1.5; if (inst) { const im2 = new THREE.InstancedMesh(g, m, 1); im2.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, y, -26)); scene.add(im2); } else mesh(g, m, x, y, -26); } }); }
// Schaatser: afwisselend links en rechts afzetten, dan een remstop.
const L = new THREE.Vector3(), R = new THREE.Vector3();
for (let i = 0; i < 900; i++) { const t = i / 60, z = 9 - t * 4.6, ph = (t * 0.8) % 1, x = 1.6 * Math.sin(t * 0.35) + 0.6, out = (p: number) => 0.1 + 0.75 * Math.pow(Math.max(0, p), 1.6); const l = ph < 0.55, rr = ph > 0.45; L.set(x - out(ph / 0.55), 0, z); R.set(x + out((ph - 0.45) / 0.55), 0, z); tracks.update(L, R, 'skate', l, rr); }
// Wandelaar over de kade en oversteek van de straat.
for (let i = 0; i < 70; i++) { const d = i * 0.36, bx = 12.6 + 1.1 * Math.sin(d * 0.16), bz = 8 - d; L.set(bx - 0.1, KY, bz); R.set(bx + 0.1, KY, bz - 0.36); tracks.update(L, R, 'walk', i % 2 === 0, i % 2 === 1); }
let n = 0; const P = new THREE.Vector3(1.8, 0.0, 2), V = new THREE.Vector3(-2.2, 1.2, -1.6);
(window as any).info = s.renderer.info;
s.run(() => { if (s.params.has('spray') && n++ % 2 === 0) tracks.spray(P, V, 0.7); ice.update(s.focus); });
