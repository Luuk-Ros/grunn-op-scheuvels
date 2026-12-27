import * as THREE from 'three'; import { stage } from './stage'; import { createCharacter, type CharacterState } from '../src/character';
// ?pose=idle|coast|skate|cruise|sprint|turn|brake|plough|jump|walk|run|walkidle|stepoff  &view=achter|zij|voor|schuin  &sheet=8 (contactvel)  &people=1  &pack=0
const p0 = new URLSearchParams(location.search), pose = p0.get('pose') ?? 'skate', view = p0.get('view') ?? 'achter', sheet = +(p0.get('sheet') ?? 0), dist = +(p0.get('d') ?? 3.6);
const dir: Record<string, number[]> = { achter: [0, 0.32, 1], zij: [1, 0.12, 0], voor: [0, 0.08, -1], schuin: [0.75, 0.3, 0.8], schuinvoor: [-0.7, 0.1, -0.8] }, d = dir[view], n = Math.max(1, sheet);
const cam = sheet ? [d[0] * 40, 1 + d[1] * 22, d[2] * 40, 0, 0.95, 0] : [d[0] * dist, 1.15 + d[1] * dist, d[2] * dist, 0, +(p0.get('ty') ?? 0.98), 0];
const s = stage(cam, sheet ? 4 : 32);
const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: pose.startsWith('walk') || pose === 'run' ? 0xdfe6f0 : 0x7d94ab, roughness: pose.startsWith('walk') ? 0.95 : 0.35 })); g.receiveShadow = true; s.scene.add(g);
const at = (t: number): CharacterState => { const o: CharacterState = { mode: 'skate', speed: 0, turn: 0, grounded: true, braking: false, pushing: false }; switch (pose) {
  case 'coast': o.speed = 2.2; break; case 'skate': o.speed = 3 + 1.7 * Math.sin(t * 0.9); o.pushing = true; break; case 'cruise': o.speed = 5; o.pushing = true; break; case 'sprint': o.speed = 8.6; o.pushing = true; break; case 'glide': o.speed = 5; break;
  case 'turn': o.speed = 5.5; o.turn = 0.9; o.pushing = true; break; case 'brake': o.speed = t < 2.5 ? 6 : 4.4; o.braking = t > 2.5; break; case 'plough': o.speed = 2; o.braking = t > 1; break; case 'jump': o.speed = 5; o.grounded = t % 3 < 2.4; break; case 'start': o.speed = Math.max(0, t - 3) * 1.2; o.pushing = t > 3; break;
  case 'walk': o.mode = 'walk'; o.speed = 1.9; break; case 'run': o.mode = 'walk'; o.speed = 4.5; break; case 'walkidle': o.mode = 'walk'; break; case 'stepoff': o.mode = t > 3 ? 'walk' : 'skate'; break; } return o; };
const T0 = +(p0.get('time') ?? 4), span = +(p0.get('span') ?? 1.6), across = new THREE.Vector3(d[2], 0, -d[0]).normalize();
const t1 = performance.now(), chars = Array.from({ length: n }, () => createCharacter({ quality: s.look.quality, outfit: p0.get('pack') === '0' ? { pack: false } : {} })); const ms = (performance.now() - t1) / n;
let tris = 0; chars[0].object.traverse((o) => { if (o instanceof THREE.Mesh) tris += o.geometry.index!.count / 3; }); console.warn(`bouw ${ms.toFixed(0)} ms, ${tris} driehoeken`);
chars.forEach((c, i) => { c.object.position.copy(across).multiplyScalar((i - (n - 1) / 2) * 1.25); c.object.rotation.y = +(p0.get('ry') ?? 0); s.scene.add(c.object); let t = 0; const end = T0 + (sheet ? (i * span) / n : 0); while (t < end) { t += 1 / 60; c.update(1 / 60, at(t)); } c.object.userData.t = t; });
s.run((dt) => { if (s.params.has('shot')) return; for (const c of chars) { c.object.userData.t += dt; c.update(dt, at(c.object.userData.t)); } });
// &people=N: opstelling van voorbijgangers (&row=1 = stilstaande rij om te keuren)
import { createPeople } from '../src/people'; import { QUALITY } from '../src/quality';
if (p0.has('people')) {
  const N = +p0.get('people')!, row = p0.has('row'), t2 = performance.now(), pp = createPeople(row ? [{ points: [[-60, 0], [60, 0]], y: 0, mode: (p0.get('mode') as 'walk') ?? 'skate' }] : [{ points: [[-14, -6], [14, -9], [16, -16], [-15, -20]], y: 0, mode: 'skate', loop: true }, { points: [[-3, 4], [-5, -40]], y: 0, mode: 'skate' }, { points: [[5, 2], [7, -30]], y: 0, mode: 'walk' }], N, s.look.quality, +(p0.get('seed') ?? 7));
  console.warn(`mensen ${(performance.now() - t2).toFixed(0)} ms`); s.scene.add(pp.object); chars.forEach((c) => (c.object.visible = !row)); const f = new THREE.Vector3(0, 50, 0); for (let i = 0; i < 60 * T0; i++) pp.update(1 / 60, f);
  if (row) { // zet ze naast elkaar voor de camera
    pp.object.children.forEach((o, i) => { o.position.set((i - (N - 1) / 2) * 1.05, 0, 0); o.rotation.y = +(p0.get('ry') ?? 0); o.visible = true; o.matrixWorldAutoUpdate = true; }); }
  let tr = 0; pp.object.traverse((o) => { if (o instanceof THREE.Mesh && o.visible) tr += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; }); console.warn(`${tr / N | 0} driehoeken per persoon`);
  const old = (window as any).step; if (!row) (window as any).step = (dt: number, draw: boolean) => { pp.update(dt, f); old(dt, draw); };
}
{ let bad = 0; s.scene.traverse((o) => { const n = o instanceof THREE.SkinnedMesh && o.geometry.attributes.normal; if (n) for (let i = 0; i < n.count; i++) if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5) bad++; }); if (bad) console.warn('nulnormalen', bad); }
// &test=1: voetglijden (m/s t.o.v. de grond terwijl de voet plat staat), grootste sprong per beeld en rekentijd
if (p0.has('test')) {
  const c = chars[0]; const bone = (n: string) => { let r: THREE.Bone[] = []; c.object.traverse((o) => { if (o instanceof THREE.SkinnedMesh) r = o.skeleton.bones; }); return r[{ L: 15, R: 19, H: 4, hl: 8, hr: 12 }[n]!]; };
  for (const v of [0.8, 1.4, 2, 3, 4.5]) { const st: CharacterState = { mode: 'walk', speed: v, turn: 0, grounded: true, braking: false, pushing: false }; c.object.position.set(0, 0, 0); for (let i = 0; i < 180; i++) c.update(1 / 60, st);
    const a = new THREE.Vector3(), b = new THREE.Vector3(); let sum = 0, mx = 0, n = 0, was = false, miss = 0; for (let i = 0; i < 400; i++) { c.object.position.z -= v / 60; c.update(1 / 60, st); const foot = bone('L'); b.setFromMatrixPosition(foot.matrixWorld); const flat = c.feet.leftDown && b.y < 0.1 && b.y > 0.09; miss = Math.max(miss, c.feet.leftDown ? Math.abs(Math.min(0, b.y - 0.09)) : 0); if (flat && was) { const d = Math.abs(b.z - a.z) * 60; sum += d; n++; mx = Math.max(mx, d); } was = flat; a.copy(b); }
    console.warn(`lopen ${v} m/s: glijden gem ${(sum / Math.max(1, n)).toFixed(3)} max ${mx.toFixed(3)} m/s over ${n} beelden, door grond ${miss.toFixed(3)}`); }
  // Willekeurige toestanden: niets mag springen
  const st: CharacterState = { mode: 'skate', speed: 0, turn: 0, grounded: true, braking: false, pushing: false }; c.object.position.set(0, 0, 0); let vv = 0, worst: Record<string, [number, string]> = {}; const prev: Record<string, THREE.Vector3> = {}; let sd = 5; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60 * 120; i++) { if (i % 45 === 0) { st.pushing = rr() < 0.6; st.braking = rr() < 0.15; st.turn = (rr() - 0.5) * 3 * +(rr() < 0.5); st.grounded = rr() > 0.1; if (rr() < 0.08) st.mode = st.mode === 'walk' ? 'skate' : 'walk'; } const top = st.mode === 'walk' ? 4.5 : 9; vv += ((st.pushing ? top : 0.5) - vv) * 0.012; st.speed = st.braking ? (vv *= 0.96) : vv; c.update(1 / 60, st);
    for (const k of ['L', 'R', 'H', 'hl', 'hr']) { const p = new THREE.Vector3().setFromMatrixPosition(bone(k).matrixWorld); if (!isFinite(p.x + p.y + p.z)) { console.warn('NaN', k, i); i = 1e9; break; } if (prev[k]) { const d = p.distanceTo(prev[k]) * 60; if (d > (worst[k]?.[0] ?? 0)) worst[k] = [d, `t=${(i / 60).toFixed(2)} ${JSON.stringify(st)}`]; } prev[k] = p; } }
  for (const k in worst) console.warn('snelste beweging', k, worst[k][0].toFixed(1), 'm/s', worst[k][1]);
  let t0 = performance.now(); for (let i = 0; i < 1000; i++) c.update(1 / 60, st); console.warn(`speler ${(performance.now() - t0).toFixed(0)} us per beeld`);
  const pp = createPeople([{ points: [[-30, 0], [30, 0]], y: 0, mode: 'skate' }], 40, s.look.quality); const f = new THREE.Vector3(); t0 = performance.now(); for (let i = 0; i < 500; i++) pp.update(1 / 60, f); console.warn(`40 mensen dichtbij ${((performance.now() - t0) * 2).toFixed(0)} us per beeld`);
  for (const n of ['low', 'medium', 'high'] as const) { c.setQuality(QUALITY[n]); pp.setQuality(QUALITY[n]); c.update(1 / 60, st); pp.update(1 / 60, f); let k = 0; c.object.traverse((o) => { if (o instanceof THREE.SkinnedMesh) k = o.geometry.index!.count / 3; }); let m = 0, dc = 0; pp.object.traverse((o) => { if (o instanceof THREE.Mesh) { dc++; m += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } }); console.warn(n, 'speler', k, 'mensen gem', m / 40 | 0, 'meshes', dc); } s.scene.add(pp.object);
}
