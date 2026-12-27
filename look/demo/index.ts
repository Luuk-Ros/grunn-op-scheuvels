import * as THREE from 'three';
import { createLook, createCharacter, createTrees, createLamps, createPeople, createHouse, mergeHouses, createTrimMaterial, createInstanced, createStall, createHouseboat, createSteps, createProp, createStringLightsMany, createBikeRack, TIMES, type QualityName, type TimeOfDay } from '../index';
import { rng } from '../src/shared';
// Stukje diep met alles bij elkaar. ?t=schemer&q=high&s=<seconden>&view=achter|voor|zij|kade&shot=1
const P = new URLSearchParams(location.search), shot = P.has('shot'), HW = 11, KY = 1.6, r = rng(11);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: shot, powerPreference: 'high-performance' }); renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1500);
const look = createLook({ renderer, scene, camera, quality: (P.get('q') as QualityName) ?? 'high', time: (P.get('t') as TimeOfDay) ?? 'schemer', iceY: 0 }), M = look.materials;
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cast = false) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
mesh(flat(2 * HW, 460), M.ice, 0, 0, -130);
const boats: [number, number, number][] = [[-8.1, -14, 1], [-8.1, -64, 5], [8, -104, 2]];
look.setShore([{ outer: [[-HW, -360], [HW, -360], [HW, 100], [-HW, 100]], holes: boats.map(([x, z]) => [[x - 2.2, z - 9], [x + 2.2, z - 9], [x + 2.2, z + 9], [x - 2.2, z + 9]] as [number, number][]) }]);
const trim = createTrimMaterial(), houses: THREE.Group[] = [], TREES = [], LAMPS = [];
for (const sd of [-1, 1]) {
  mesh(new THREE.BoxGeometry(0.5, KY + 0.8, 460), M.quay, sd * (HW + 0.25), KY / 2 - 0.4, -130, true);
  mesh(flat(3.2, 460), M.snow, sd * (HW + 2.05), KY + 0.004, -130); mesh(flat(4.4, 460), M.road, sd * (HW + 5.85), KY, -130); for (const kx of [3.72, 7.98]) mesh(new THREE.BoxGeometry(0.16, 0.12, 460), M.quay, sd * (HW + kx), KY + 0.02, -130); mesh(flat(80, 460), M.snow, sd * (HW + 48.05), KY, -130);
  let z = 90; while (z > -340) {
    const big = r() < 0.09, w = big ? 14 + r() * 8 : 5.2 + r() * 3.4, top = big ? 11 + r() * 4 : 7.2 + r() * 5.2;
    const h = createHouse({ width: w, depth: 10, top, seed: r(), wallMaterial: M.wall, roofMaterial: M.roof, trimMaterial: trim, quality: look.quality, dormer: r() < 0.4, chimney: r() < 0.7 });
    h.position.set(sd * (HW + 10.2), KY, sd > 0 ? z - w : z); h.rotation.y = -sd * Math.PI / 2; h.updateMatrixWorld(true); houses.push(h); z -= w + (r() < 0.06 ? 4 : 0);
  }
  for (let k = 0; k < 34; k++) TREES.push({ x: sd * (HW + 1.9), y: KY, z: 78 - k * 12.6 - (sd > 0 ? 5 : 0) + r() * 2, h: 8.5 + r() * 4.5 });
  for (let k = 0; k < 17; k++) LAMPS.push({ x: sd * (HW + 0.9), y: KY, z: 71 - k * 25.2 - (sd > 0 ? 12 : 0), edge: { x: -sd, z: 0, d: 0.6 } });
}
for (let i = 0; i < houses.length; i += 12) scene.add(mergeHouses(houses.slice(i, i + 12)));
// Boogbrug als dicht lichaam.
for (const bz of [-90, -230]) {
  const s = new THREE.Shape(); s.moveTo(-14.5, -0.5); s.lineTo(-14.5, KY + 0.02); s.quadraticCurveTo(0, 6.2, 14.5, KY + 0.02); s.lineTo(14.5, -0.5); s.lineTo(8.4, -0.5); s.lineTo(8.4, 0.3); s.absellipse(0, 0.3, 8.4, 2.7, 0, Math.PI, false); s.lineTo(-8.4, -0.5);
  mesh(new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: false, curveSegments: 40 }), M.bridge, 0, 0, bz - 3.5, true);
  const iron = trim.clone(); iron.vertexColors = false; iron.color.set('#1c2a24');
  for (const e of [-3.3, 3.3]) { const top = (x: number) => { const t = (x + 14.5) / 29; return (1 - t) ** 2 * KY + 2 * t * (1 - t) * 6.2 + t * t * KY; };
    for (const hy of [0.55, 1.05]) mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-12 + i * 2, top(-12 + i * 2) + hy, 0))), 48, hy > 1 ? 0.045 : 0.025, 6), iron, 0, 0, bz + e, true);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.028, 1.05, 6), iron, 25); for (let i = 0; i < 25; i++) posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-12 + i, top(-12 + i) + 0.52, bz + e)); scene.add(posts); }
}
const moving: { update(dt: number, f: THREE.Vector3): void }[] = []; const add = <T extends { object: THREE.Object3D; update(dt: number, f: THREE.Vector3): void }>(o: T) => { scene.add(o.object); moving.push(o); return o; };
add(createTrees(TREES)); add(createLamps(LAMPS));
boats.forEach(([x, z, seed], i) => { const b = i === 1 ? createProp('tjalk', seed) : createHouseboat(seed); b.position.set(x, 0, z); b.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(b); });
{ const st = createStall(2); st.position.set(8.3, 0, -20); st.rotation.y = -Math.PI / 2; scene.add(st); const steps = createSteps(KY, 1); steps.position.set(HW - 0.05, KY, -28); steps.rotation.y = -Math.PI / 2; scene.add(steps); }
const bikes = [], extra = []; for (let k = 0; k < 40; k++) bikes.push({ x: (r() < 0.5 ? -1 : 1) * (HW + 3.1 + r() * 0.4), y: KY, z: 60 - r() * 300, rot: Math.PI / 2 + (r() - 0.5) * 0.5, seed: Math.floor(r() * 9) });
for (let k = 0; k < 14; k++) extra.push({ x: (k % 2 ? 1 : -1) * (HW + 1.7), y: KY, z: 52 - k * 22, rot: k % 2 ? -Math.PI / 2 : Math.PI / 2, seed: k });
add(createInstanced('bike', bikes, look.quality)); add(createInstanced('bench', extra, look.quality)); add(createInstanced('bales', [{ x: 7.4, y: 0, z: -24, seed: 1 }, { x: 7.1, y: 0, z: -16.4, seed: 2, rot: 0.6 }], look.quality)); add(createInstanced('chair', [{ x: 5.9, y: 0, z: -19, rot: 2.2, seed: 3 }], look.quality));
{ const rack = createBikeRack(3); rack.position.set(HW + 3.4, KY, -8); rack.rotation.y = Math.PI / 2; scene.add(rack); }
scene.add(createStringLightsMany([-34, -48, -128, -144].map((z) => ({ from: new THREE.Vector3(-HW - 0.9, KY + 4.1, z), to: new THREE.Vector3(HW + 0.9, KY + 4.1, z - 5), sag: 1 }))));
const oval = (x: number, z0: number, z1: number) => { const l: [number, number, number][] = []; for (let z = z0; z >= z1; z -= 8) l.push([x + Math.sin(z * 0.05), 0, z]); for (let z = z1; z <= z0; z += 8) l.push([-x * 0.35 + Math.sin(z * 0.04), 0, z]); return l; };
add(createPeople([{ line: oval(4.2, 40, -200), mode: 'skate', closed: true }, { line: oval(2.2, 10, -120), mode: 'skate', closed: true }, ...[-1, 1].map((s) => ({ line: [[s * (HW + 5), KY, 60], [s * (HW + 4.6), KY, -60], [s * (HW + 5), KY, -200]] as [number, number, number][], mode: 'walk' as const, closed: false }))], 34));

// De schaatser rijdt vanzelf heen en weer; de camera volgt.
const me = createCharacter(), pos = new THREE.Vector3(); scene.add(me.object); const view = P.get('view') ?? 'achter'; let t = 0, yaw = 0, elapsed = 0;
const path = (q: number, o: THREE.Vector3) => { const L = 150, a = (q / L) % 2, k = a < 1 ? a : 2 - a; void k; const u = (q % (2 * L)) / L * Math.PI; return o.set(0.4 + 2.4 * Math.sin(u * 2) + 1.4 * (1 - Math.cos(u)), 0, 6 - (L / 2) * (1 - Math.cos(u)) * 1.1); };
const nxt = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(); let started = false;
function step(dt: number, draw = true) {
  t += dt; elapsed += dt; const speed = 5.2, d0 = 8 + t * speed; path(d0, pos); path(d0 + 0.5, nxt); const want = Math.atan2(-(nxt.x - pos.x), -(nxt.z - pos.z)); let dy = want - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (!started) { yaw = want; dy = 0; } else yaw += dy;
  me.object.position.copy(pos); me.object.rotation.y = yaw; me.update(dt, { mode: 'skate', speed, turn: dt ? dy / dt : 0, grounded: true, braking: false, pushing: t % 9 < 6.5, duck: 0, climb: null }); look.tracks.update(me.feet, 'skate');
  const off = view === 'voor' ? [0.9, 1.7, -3.6, 1.1] : view === 'zij' ? [3.6, 1.5, -0.6, 1] : view === 'kade' ? [0, 0, 0, 0] : [0.35, 2.15, 4.3, 1.45];
  if (view === 'kade') { eye.set(HW + 3.6, KY + 1.7, 2); aim.set(HW + 1.2, KY + 1.6, -22); } else { const c = Math.cos(yaw), s = Math.sin(yaw); eye.set(pos.x + off[0] * c + off[2] * s, off[1], pos.z - off[0] * s + off[2] * c); const ah = view === 'achter' ? -7 : 0; aim.set(pos.x + ah * s, off[3], pos.z + ah * c); }
  if (P.has('cam')) { const c = P.get('cam')!.split(',').map(Number); eye.set(c[0], c[1], c[2]); aim.set(c[3], c[4], c[5]); }
  if (!started) camera.position.copy(eye); else camera.position.lerp(eye, 1 - Math.exp(-6 * dt)); started = true; camera.lookAt(aim);
  for (const m of moving) m.update(dt, pos); look.update(dt, elapsed, pos); if (draw) look.render();
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); look.resize(); });
Object.assign(window, { step, look, info: renderer.info, ready: true });
if (!shot) {
  const bar = document.createElement('div'); bar.id = 'bar'; document.body.append(bar); const names = { ochtend: 'Ochtend', middag: 'Middag', schemer: 'Schemer', nacht: 'Nacht' };
  const mark = (now: TimeOfDay) => TIMES.forEach((n, i) => (bar.childNodes[i] as HTMLElement).setAttribute('aria-pressed', String(n === now))); for (const n of TIMES) { const b = document.createElement('button'); b.textContent = names[n]; b.onclick = () => { look.setTime(n, 4); mark(n); }; bar.append(b); } mark((P.get('t') as TimeOfDay) ?? 'schemer');
  let q: QualityName = look.quality.name; const Q: [QualityName, string][] = [['high', 'Mooi'], ['medium', 'Gemiddeld'], ['low', 'Licht']], qb = document.createElement('button'), fps = document.createElement('span'); fps.style.cssText = 'color:#aab4da;padding:9px 10px;min-width:58px;font-variant-numeric:tabular-nums';
  const label = () => { qb.textContent = 'Beeld: ' + Q.find((k) => k[0] === q)![1]; }; label(); let auto = !P.has('q'), slow = 0; qb.onclick = () => { auto = false; q = Q[(Q.findIndex((k) => k[0] === q) + 1) % 3][0]; look.setQuality(q); label(); }; bar.append(qb, fps); let fr = 0, ft = performance.now(); const tick = () => { fr++; const n = performance.now(); if (n - ft > 1000) { fps.textContent = `${Math.round((fr * 1000) / (n - ft))} fps`; const f = (fr * 1000) / (n - ft); slow = f < 28 ? slow + 1 : 0; if (auto && slow >= 4 && q !== 'low') { slow = 0; q = q === 'high' ? 'medium' : 'low'; look.setQuality(q); label(); } fr = 0; ft = n; } };
  let last = performance.now(); renderer.setAnimationLoop((n) => { const dt = Math.min(0.05, (n - last) / 1000); last = n; step(dt); tick(); });
}
