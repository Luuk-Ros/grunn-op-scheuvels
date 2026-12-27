import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, type Outfit } from './character';
import { Animator, type AnimOptions, type CharacterState } from './character-anim';
import { makeBones, type Body, type BodySpec } from './character-body';
import { getBody } from './body-store';
import { ContactShadows } from './contact';
import { characterMaterial } from './character-material';
import { tint } from './character-mesh';
import { Poses } from './poses';
import type { Quality } from './quality';
import { beetLightGeometry, beetSledGeometry } from './groningen';
import { propMaterial } from './props-kit';
import { rng } from './shared';

export interface PeoplePath { points: [number, number][]; /** Vaste hoogte, of één per punt. */ y: number | number[]; mode: 'skate' | 'walk'; loop?: boolean; /** Drukte: 1 = gewoon, 4 = vier keer zoveel mensen per meter. */ busy?: number; /** Hoogte om op te staan, of null waar niemand kan staan. */ floor?(x: number, z: number, y: number): number | null }
/** Iemand die blijft staan, kijkend langs yaw (0 = naar -z). */
export interface Bystander { x: number; y: number; z: number; yaw: number; talk?: boolean }
export interface People {
  object: THREE.Object3D;
  update(dt: number, focus: THREE.Vector3): void;
  /** Plek van iedereen (wereld), bijvoorbeeld om botsen te voorkomen. */
  positions: THREE.Vector3[];
  setQuality(q: Quality): void;
  dispose(): void;
}

type Look = Omit<BodySpec, 'detail' | 'pack' | 'skates'> & { pack?: boolean };
const BODIES: Look[] = [
  { top: 'trui', motif: 'peerden', hat: 'muts', hair: 'kort', scarf: 'geen', fem: false, build: 1.02, breeches: true, face: 5 },
  { top: 'mantel', motif: 'torens', hat: 'baret', hair: 'lang', scarf: 'geen', shawl: true, fem: true, build: 0.96, face: 3 },
  { top: 'jas', hat: 'pet', hair: 'kort', scarf: 'vast', fem: false, build: 1.08, beard: 'ring', face: 2 },
  { top: 'trui', motif: 'sterren', hat: 'band', hair: 'knot', scarf: 'vast', fem: true, build: 0.96, breeches: true, face: 4 },
  { top: 'mantel', hat: 'pet', hair: 'kort', scarf: 'vast', fem: false, build: 1.12, beard: 'snor', face: 3 },
  { top: 'trui', motif: 'strepen', hat: 'baret', hair: 'lang', scarf: 'geen', fem: true, build: 1, pack: true, face: 1 },
  { top: 'trui', motif: 'sterren', hat: 'punt', hair: 'kort', scarf: 'vast', fem: true, build: 1.12, breeches: true, face: 6 }, // ook voor kinderen
];
const KID = 6;
// Hoog en middel delen hun vormen, dan hoeft bij het terugschakelen niets opnieuw.
const bodySpec = (i: number, lod: number, q: Quality): BodySpec => ({ pack: false, ...BODIES[i], skates: true, detail: lod === 0 ? 0.45 : q.name === 'low' ? -1.1 : -0.7 });
export const peopleSpecs = (q: Quality) => BODIES.flatMap((_, i) => (q.name === 'low' ? [1] : [0, 1]).map((lod) => bodySpec(i, lod, q)));
const COATS = ['#27406e', '#7a2f2a', '#b8762a', '#ddd4bd', '#2a5a48', '#54365a', '#33507e', '#8a2f3c', '#1e5f6b', '#3b3f46'], KIDCOATS = ['#a8322b', '#2c5f9a', '#c98a1e', '#7a3f86', '#2f7a58', '#ddd4bd'];
const IRISES = ['#5d7f8c', '#6d8f8a', '#7a5a34', '#4a3423', '#66803f'];
const PANTS = ['#2a3344', '#26272b', '#4b443c', '#3a4250', '#5c5449'], KNITS = ['#8c2f2b', '#ab9972', '#34506e', '#b3ada0', '#4b5a3c', '#b8732c', '#2a2b30', '#7f8791', '#0f7a47'], SKINS = ['#e0b092', '#d9a583', '#c78d68', '#a56d49', '#7a4c31', '#553421'], HAIRS = ['#3a261a', '#1b1512', '#8a6236', '#c2a067', '#6b3a20', '#8d8a86'], SHOES = ['#2a2321', '#5a3a26', '#a39f96', '#3c3f45'];

interface Track { x: Float32Array; z: Float32Array; s: Float32Array; len: number; loop: boolean; y: Float32Array; mode: 'skate' | 'walk'; floor?: PeoplePath['floor'] }
interface Person { still: boolean; root: THREE.Group; mesh: THREE.SkinnedMesh; anim: Animator; look: number; pal: THREE.Color[]; geo: (THREE.BufferGeometry | undefined)[]; lod: number; track: Track; s: number; dir: number; speed: number; cur: number; lane: number; f: number; scale: number; yaw: number; turn: number; pend: number; tick: number; push: number; lead?: Person; side: number; state: CharacterState; avoid: number; /** 0..1, hoe ver iemand naast het pad kan lopen */ room: number; /** vaste plek van wie stilstaat */ home?: Bystander }

const track = (p: PeoplePath): Track => { const pts = p.loop ? [...p.points, p.points[0]] : p.points, n = pts.length, s = new Float32Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { x: Float32Array.from(pts, (q) => q[0]), z: Float32Array.from(pts, (q) => q[1]), s, len: s[n - 1] || 1, loop: !!p.loop, y: Float32Array.from(pts, (_, i) => (typeof p.y === 'number' ? p.y : p.y[i % p.points.length])), mode: p.mode, floor: p.floor }; };
function height(t: Track, s: number) { let a = 0, b = t.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (t.s[m] <= s) a = m; else b = m; } return t.y[a] + (t.y[b] - t.y[a]) * THREE.MathUtils.clamp((s - t.s[a]) / Math.max(1e-4, t.s[b] - t.s[a]), 0, 1); }
/** Punt op afstand s, met afgeronde hoeken. */
function sample(t: Track, s: number, out: THREE.Vector2) {
  out.set(0, 0); for (const [o, w] of [[-1.4, 0.25], [0, 0.5], [1.4, 0.25]]) { let q = s + o; q = t.loop ? ((q % t.len) + t.len) % t.len : THREE.MathUtils.clamp(q, 0, t.len); let a = 0, b = t.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (t.s[m] <= q) a = m; else b = m; } const k = (q - t.s[a]) / Math.max(1e-4, t.s[b] - t.s[a]); out.x += w * (t.x[a] + (t.x[b] - t.x[a]) * k); out.y += w * (t.z[a] + (t.z[b] - t.z[a]) * k); }
  return out;
}

/** Houten keukenstoel op ijzertjes, om op te leren schaatsen. Rugleuning naar de duwer (z = 0). */
function chair() {
  const g: THREE.BufferGeometry[] = [], col = new THREE.Color(), bar = (a: number[], b: number[], r: number, r2 = r, c = '#7c5230', n = 7) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), k = new THREE.CylinderGeometry(r2, r, D.length(), n, 1); k.translate(0, D.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())).translate(A.x, A.y, A.z); const m = k.attributes.position.count, q = new Float32Array(m * 3); col.set(c); for (let i = 0; i < m; i++) { const f = 0.82 + 0.3 * Math.abs(Math.sin(i * 12.9 + a[0] * 40)); q.set([col.r * f, col.g * f, col.b * f], i * 3); } k.setAttribute('color', new THREE.BufferAttribute(q, 3)); g.push(k); };
  for (const x of [-0.19, 0.19]) { bar([x * 1.06, 0.03, 0.05], [x, 0.46, 0], 0.013, 0.018); bar([x, 0.46, 0], [x * 0.95, 0.98, 0.07], 0.018, 0.013); bar([x * 1.06, 0.03, -0.4], [x, 0.46, -0.36], 0.013, 0.018); bar([x * 1.04, 0.2, 0.03], [x * 1.04, 0.2, -0.38], 0.009); bar([x * 1.06, 0.012, 0.14], [x * 1.06, 0.012, -0.5], 0.008, 0.008, '#9aa2aa', 5); bar([x * 1.06, 0.012, -0.5], [x * 1.06, 0.07, -0.57], 0.008, 0.006, '#9aa2aa', 5); }
  bar([-0.198, 0.27, -0.385], [0.198, 0.27, -0.385], 0.009); bar([-0.2, 0.955, 0.067], [0.2, 0.955, 0.067], 0.021); bar([-0.185, 0.66, 0.027], [0.185, 0.66, 0.027], 0.012); for (const x of [-0.11, -0.037, 0.037, 0.11]) bar([x, 0.66, 0.027], [x, 0.955, 0.067], 0.008);
  const seat = new THREE.CylinderGeometry(0.225, 0.215, 0.026, 28).toNonIndexed(); seat.scale(1, 1, 0.95).translate(0, 0.468, -0.18); const m = seat.attributes.position.count, q = new Float32Array(m * 3); col.set('#8d6138'); for (let i = 0; i < m; i++) q.set([col.r, col.g, col.b], i * 3); seat.setAttribute('color', new THREE.BufferAttribute(q, 3)); return mergeGeometries([...g.map((k) => k.toNonIndexed()), seat])!;
}

export function createPeople(paths: PeoplePath[], count: number, quality: Quality, stands: Bystander[] = [], seed = 7): People {
  const object = new THREE.Group(); object.name = 'mensen'; const R = rng(seed), pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)], lines = paths.filter((p) => p.points.length > 1), tracks = lines.map(track), weight = tracks.map((t, i) => t.len * (lines[i].busy ?? 1)), share = { skate: 0, walk: 0 }; tracks.forEach((t, i) => { share[t.mode] += weight[i]; });
  // Alleen gebruikte lichamen worden gebouwd; ieders kleur is een kleine extra buffer op dezelfde vorm.
  let q = quality, bodies = new Map<string, Body>(); 
  const body = (i: number, lod: number) => { const k = `${i}/${lod}`; let b = bodies.get(k); if (!b) bodies.set(k, (b = getBody(bodySpec(i, lod, q)))); return b; };
  const mats = { skate: characterMaterial(0.4, 1), walk: characterMaterial(0.4, 0) }; const list: Person[] = [], positions: THREE.Vector3[] = []; let chairGeo: THREE.BufferGeometry | undefined; const chairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const thin = new Map<Body, THREE.BufferAttribute>(), sparse = (b: Body) => { let i = thin.get(b); if (!i) thin.set(b, (i = thinned(b, 0.05))); return i; };
  // Niveau 2 deelt alle punten met niveau 1 en slaat alleen driehoeken over.
  const geo = (p: Person, lod: number): THREE.BufferGeometry => { if (p.geo[lod]) return p.geo[lod]!; if (lod < 2) return (p.geo[lod] = tint(body(p.look, lod), p.pal)); const near = geo(p, 1), g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(near.attributes)) g.setAttribute(k, a); g.setIndex(sparse(body(p.look, 1))); return (p.geo[2] = g); };

  const poses = new Poses();
  const add = (t: Track, s: number, dir: number, o: { kid?: boolean; hold?: AnimOptions['hold']; rest?: AnimOptions['rest']; lead?: Person; side?: number; sled?: boolean }) => {
    const look = o.kid ? KID : Math.floor(R() * KID), knit = pick(KNITS), knit2 = pick(KNITS), coat = pick(o.kid ? KIDCOATS : COATS);
    const c: Outfit = { sock: pick(['#2b2c30', '#6d675c', '#a39a88', '#4a2a28', knit]), coat, trim: R() < 0.5 ? '#6d5b48' : '#24262b', trousers: pick(PANTS), boots: pick(SHOES), hatA: knit, hatB: knit2, scarfA: knit, scarfB: R() < 0.5 ? knit : knit2, gloves: pick(['#26221f', '#5b3a24', knit]), skin: pick(SKINS), hair: pick(HAIRS), iris: pick(IRISES), pack: pick(['#39424f', '#6b4a2c', '#5a2a2a']) };
    const scale = o.kid ? 0.62 + R() * 0.14 : (BODIES[look].fem ? 0.93 : 0.985) + (R() - 0.5) * 0.08, b = body(look, 1), { bones, roots, inverses } = makeBones(b.joints, false), root = new THREE.Group(); root.scale.setScalar(scale);
    const p = { look, pal: palette(c).map((k, i) => (i === 0 ? k : k.lerp(GREY.setScalar(k.r * 0.21 + k.g * 0.72 + k.b * 0.07), 0.1))), geo: [], lod: 1 } as unknown as Person, sd = Math.floor(R() * 1e4); const mesh = new THREE.SkinnedMesh(geo(p, 1), mats[t.mode]); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); mesh.receiveShadow = true; root.add(...roots, mesh); mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4()); poses.add(mesh);
    const base = t.mode === 'skate' ? (o.kid ? 1.6 : 2.3) + R() * (o.kid ? 1.2 : 3) : 1 + R() * 0.65;
    Object.assign(p, { root, mesh, anim: new Animator(bones, b.joints, { seed: o.lead ? 3 : sd, scale, headScale: o.kid ? 1.27 : 1.06, hold: o.hold, rest: o.rest ?? 'zakken' }), still: false, track: t, s, dir, speed: o.hold === 'stoel' ? Math.min(base, 1.8) : base, cur: base, lane: (R() - 0.5) * (t.mode === 'skate' ? 2.6 : 0.9), f: 0.05 + R() * 0.09, scale, yaw: 0, turn: 0, pend: 0, tick: Math.floor(R() * 6), push: R() * 12, lead: o.lead, side: o.side ?? 0, avoid: 0, room: 1, state: { mode: t.mode, speed: base, turn: 0, grounded: true, braking: false, pushing: true } } satisfies Partial<Person>);
    if (o.hold === 'stoel') { const m = new THREE.Mesh((chairGeo ??= chair()), chairMat); m.position.z = -0.53; m.castShadow = true; root.add(m); if (o.kid) { const l = new THREE.Mesh(beetLightGeometry(), propMaterial()); l.position.z = -0.53; root.add(l); } }
    if (o.sled) { const m = new THREE.Mesh(beetSledGeometry(), propMaterial()); m.position.set(0.12, 0, 1.6); m.castShadow = true; root.add(m); }
    sample(t, s, V2); root.position.set(V2.x, height(t, s), V2.y); object.add(root); list.push(p); positions.push(root.position); return p;
  };
  if (tracks.length) while (list.length < count) {
    // Twee op de drie lopen door de stad, de rest schaatst.
    const mode = share.skate && (list.length % 3 === 2 || !share.walk) ? 'skate' : 'walk'; let r = R() * share[mode], t = tracks[0]; for (const [i, k] of tracks.entries()) { if (k.mode !== mode) continue; t = k; if ((r -= weight[i]) <= 0) break; }
    const s = R() * t.len, dir = R() < 0.5 ? 1 : -1, kind = R();
    if (kind < 0.16 && t.mode === 'skate') add(t, s, dir, { kid: R() < 0.7, hold: 'stoel' });
    else if (kind < 0.26 && list.length + 1 < count) { const a = add(t, s, dir, { hold: 'rechts' }), b = add(t, s, dir, { hold: 'links', lead: a, side: 1, kid: false }); a.speed = Math.min(a.speed, 3); b.speed = a.speed; b.f = a.f; }
    else if (kind < 0.36 && t.mode === 'skate') { const p = add(t, s, dir, { sled: true }); p.speed = Math.min(p.speed, 2.6); }
    else add(t, s, dir, { kid: R() < 0.22 });
  }

  // Plekken om opnieuw te beginnen: elke 9 m pad, drukke straten vaker. Wie ver achterblijft duikt buiten beeld op bij de speler in de buurt, zo is het overal levendig met weinig figuren.
  const again: Record<'skate' | 'walk', { t: Track; s: number; x: number; z: number }[]> = { skate: [], walk: [] };
  tracks.forEach((t, i) => { const step = 9 / (lines[i].busy ?? 1); for (let s = step / 2; s < t.len; s += step) { sample(t, s, V2); again[t.mode].push({ t, s, x: V2.x, z: V2.y }); } });
  let settled = false; const was = new THREE.Vector2(NaN, 0); // na een sprong van de speler (kaart, startplek) mogen mensen meteen dichtbij staan
  const recycle = (p: Person, focus: THREE.Vector3, tries: number, min: number, max: number) => {
    const l = again[p.track.mode]; for (let k = 0; k < tries && l.length; k++) { const c = l[Math.floor(R() * l.length)], d = Math.hypot(c.x - focus.x, c.z - focus.z); if (d < min || d > max) continue; p.track = c.t; p.s = c.s; p.pend = 0; p.avoid = 0; p.room = 0; p.dir = R() < 0.5 ? 1 : -1; sample(c.t, c.s, V2); p.root.position.set(V2.x, height(c.t, c.s), V2.y); return true; }
    return false;
  };
  // Mensen die stilstaan: een klein groepje figuren bezet steeds de dichtstbijzijnde plekken.
  const crowd: Person[] = [], places = stands.map((s) => ({ ...s, by: -1, d: 0 })), walkway = tracks.find((t) => t.mode === 'walk'); let recount = 0;
  if (walkway) for (let i = 0; i < Math.min(stands.length, quality.name === 'low' ? 12 : 20); i++) { const p = add(walkway, 0, 1, { rest: i % 2 ? 'praat' : 'zakken' }); p.still = true; p.cur = p.state.speed = 0; p.state.pushing = false; p.root.visible = false; p.anim.blade = 0; crowd.push(p); }
  const seat = (focus: THREE.Vector3) => {
    for (const s of places) s.d = Math.hypot(s.x - focus.x, s.z - focus.z); const near = [...places].sort((a, b) => a.d - b.d).slice(0, crowd.length), want = new Set(near); for (const s of places) if (s.by >= 0 && !want.has(s)) s.by = -1;
    const busy = new Set(near.map((s) => s.by)), idle = crowd.map((_, i) => i).filter((i) => !busy.has(i));
    for (const s of near) if (s.by < 0) { s.by = idle.pop()!; const p = crowd[s.by]; p.home = s; p.cur = 0; p.root.position.set(s.x, s.y, s.z); p.yaw = s.yaw; p.root.rotation.y = s.yaw; }
  };
  // Wie stilstaat doet een stap opzij als de speler vlakbij komt, en gaat daarna terug.
  const yieldTo = (p: Person, dt: number, focus: THREE.Vector3) => {
    const h = p.home, pos = p.root.position; if (!h || !dt) return; let tx = h.x, tz = h.z;
    if (Math.abs(focus.y - h.y) < 1.5) { let dx = h.x - focus.x, dz = h.z - focus.z, d = Math.hypot(dx, dz); if (d < 0.95) { if (d < 0.01) { dx = Math.cos(h.yaw); dz = -Math.sin(h.yaw); d = 1; } tx = focus.x + (dx / d) * 0.95; tz = focus.z + (dz / d) * 0.95; } }
    const mx = tx - pos.x, mz = tz - pos.z, m = Math.hypot(mx, mz), step = Math.min(m, m * dt * 7, 2.6 * dt); if (m > 1e-3) { pos.x += (mx / m) * step; pos.z += (mz / m) * step; }
    p.cur += (step / dt - p.cur) * Math.min(1, dt * 10); p.state.speed = p.cur > 0.15 ? p.cur : 0;
  };
  poses.finish();
  const shade = new ContactShadows(Math.max(1, list.length), q); object.add(shade.object);

  const move = (p: Person, dt: number, focus: THREE.Vector3, time: number) => {
    const t = p.track, pos = p.root.position, ox = pos.x, oz = pos.z;
    if (p.lead) { // Hand in hand: naast de ander, zelfde slag
      const l = p.lead, w = 0.31 * (p.scale + l.scale) * 1.03, tx = l.root.position.x + Math.cos(l.yaw) * w, tz = l.root.position.z - Math.sin(l.yaw) * w; const at = l.root.position, y = l.track.floor ? l.track.floor(tx, tz, at.y) : at.y;
      // Geen plaats ernaast: dan even achter de ander aan.
      p.room = THREE.MathUtils.clamp(p.room + (y === null ? -3 : 1.5) * dt, 0, 1); const back = (1 - p.room) * 0.75, x = at.x + (tx - at.x) * p.room + Math.sin(l.yaw) * back, z = at.z + (tz - at.z) * p.room + Math.cos(l.yaw) * back; pos.set(x, l.track.floor?.(x, z, at.y) ?? at.y, z); p.yaw = l.yaw; p.turn = l.turn; p.cur = l.cur; p.state.pushing = l.state.pushing; p.anim.phase = l.anim.phase;
    } else {
      const end = p.dir > 0 ? t.len - p.s : p.s, ease = t.loop ? 1 : THREE.MathUtils.clamp(Math.min(end, t.len - end + 0.6) / 3.5, 0.18, 1); p.cur += (p.speed * ease * (1 + 0.12 * Math.sin(time * 0.31 + p.f * 90)) - p.cur) * Math.min(1, dt * 1.4); p.s += p.dir * p.cur * dt;
      if (t.loop) p.s = ((p.s % t.len) + t.len) % t.len; else if (p.s > t.len) { p.s = t.len; p.dir = -1; } else if (p.s < 0) { p.s = 0; p.dir = 1; }
      sample(t, p.s, V2); sample(t, p.s + p.dir * 0.8, V3); V3.sub(V2); if (V3.lengthSq() < 1e-6) { sample(t, p.s - p.dir * 0.8, V3); V3.sub(V2).negate(); } V3.normalize();
      // Rustig slingeren en de speler ruimte geven
      const weave = p.lane + (t.mode === 'skate' ? 0.9 : 0.25) * Math.sin(time * p.f * 6.3 + p.f * 200), dx = focus.x - pos.x, dz = focus.z - pos.z, dd = Math.hypot(dx, dz); let want = 0; if (dd < 4 && dd > 0.01 && Math.abs(focus.y - pos.y) < 1.5) { const lat = dx * -V3.y + dz * V3.x; want = (lat > 0 ? -1 : 1) * Math.max(0, 1.3 - Math.abs(lat)); } p.avoid += (want - p.avoid) * Math.min(1, dt * 1.6);
      // Naast het pad staat soms een muur, een boom of de kaderand: dan terug naar het midden, waar altijd plaats is.
      const line = height(t, p.s), off = weave * p.dir + p.avoid; if (t.floor) p.room = THREE.MathUtils.clamp(p.room + (t.floor(V2.x - V3.y * off, V2.y + V3.x * off, line) === null ? -3 : 0.7) * dt, 0, 1);
      const x = V2.x - V3.y * off * p.room, z = V2.y + V3.x * off * p.room, y = t.floor?.(x, z, line) ?? line; pos.set(x, p.pend && Math.abs(y - pos.y) < 1 ? pos.y + (y - pos.y) * Math.min(1, dt * 12) : y, z);
      const vx = pos.x - ox, vz = pos.z - oz; if (p.pend++ === 0) p.yaw = Math.atan2(-V3.x, -V3.y); else if (dt > 0 && Math.hypot(vx, vz) > 1e-4) { let d = Math.atan2(-vx, -vz) - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const st = d * Math.min(1, dt * 3.5); p.yaw += st; p.turn += (st / dt - p.turn) * Math.min(1, dt * 4); }
      p.push += dt; p.state.pushing = p.push % 13 < 8.5;
    }
    p.root.rotation.y = p.yaw; p.state.speed = p.cur; p.state.turn = p.turn;
  };

  let time = 0, frame = 0; const far = () => (q.name === 'low' ? 90 : q.name === 'medium' ? 100 : 115);
  const api: People = {
    object, positions,
    update(dt, focus) {
      time += dt; frame++; const F = far(); if (!(Math.hypot(focus.x - was.x, focus.z - was.y) < 30)) settled = false; was.set(focus.x, focus.z);
      if (crowd.length && (recount -= dt) <= 0) { recount = 0.5; seat(focus); }
      for (const [i, p] of list.entries()) {
        if (!p.still) { if (!p.lead && (!settled || Math.hypot(p.root.position.x - focus.x, p.root.position.z - focus.z) > F + 15)) recycle(p, focus, settled ? 6 : 200, settled ? F * 0.55 : 9, settled ? F : F * 0.85); move(p, dt, focus, time); } else yieldTo(p, dt, focus);
        const d = Math.hypot(p.root.position.x - focus.x, p.root.position.z - focus.z), vis = d < F; p.root.visible = vis; if (d < 70 && vis) shade.set(i, p.root.position.x, p.root.position.y, p.root.position.z, p.yaw, 0.6 * p.scale, 0.66 * p.scale, p.track.mode === 'skate' ? 0.75 : 1); else shade.hide(i); if (!vis) { p.tick = 0; continue; }
        const lod = q.name !== 'low' && d < (p.lod ? 10 : 12) ? 0 : d < (p.lod === 2 ? 26 : 29) * (q.name === 'low' ? 0.7 : 1) ? 1 : 2; if (lod !== p.lod) { p.lod = lod; p.mesh.geometry = geo(p, lod); } p.mesh.castShadow = d < (q.name === 'low' ? 15 : 24);
        // Ver weg minder vaak de houding bijwerken
        const every = d < 35 ? 1 : d < 80 ? 2 : d < 140 ? 4 : 7; (p as Person & { acc?: number }).acc = ((p as Person & { acc?: number }).acc ?? 0) + dt; if ((frame + p.tick) % every && frame > 1) continue; const a = (p as Person & { acc: number }).acc; (p as Person & { acc: number }).acc = 0; p.anim.update(a, p.state);
      }
      settled = true; poses.flush(); shade.flush();
    },
    setQuality(n) { if (n.name === q.name) return; q = n; shade.setQuality(q); for (const p of list) { p.geo.forEach((g) => g?.dispose()); p.geo = []; } bodies.forEach((b) => b.geometry.dispose()); bodies = new Map(); thin.clear(); prebuild(); for (const p of list) p.mesh.geometry = geo(p, (p.lod = 1)); },
    dispose() { for (const p of list) { p.geo.forEach((g) => g?.dispose()); p.mesh.skeleton.dispose(); } bodies.forEach((b) => b.geometry.dispose()); mats.skate.dispose(); mats.walk.dispose(); shade.dispose(); poses.dispose(); chairGeo?.dispose(); chairMat.dispose(); },
  };
  // Vooraf bouwen, zodat het spel later niet hapert als iemand dichtbij komt.
  const prebuild = () => { for (const i of new Set(list.map((p) => p.look))) for (const lod of q.name === 'low' ? [1] : [0, 1]) body(i, lod); for (const p of list) sparse(body(p.look, 1)); }; prebuild();
  return api;
}
/** Grovere driehoeken over dezelfde punten: alles wat in één vakje van `cell` meter valt, bij hetzelfde bot en kledingstuk, wordt één punt. */
function thinned(b: Body, cell: number): THREE.BufferAttribute {
  const g = b.geometry, P = g.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight, at = new Map<string, number>(), to = new Uint32Array(P.count), out: number[] = [];
  for (let i = 0; i < P.count; i++) {
    let m = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, m)) m = k;
    const k = `${Math.round(P.getX(i) / cell)},${Math.round(P.getY(i) / cell)},${Math.round(P.getZ(i) / cell)},${b.slots[i]},${S.getComponent(i, m)}`, f = at.get(k); if (f === undefined) { at.set(k, i); to[i] = i; } else to[i] = f;
  }
  const n = g.index ? g.index.count : P.count, v = (i: number) => to[g.index ? g.index.getX(i) : i], seen = new Set<string>();
  for (let i = 0; i < n; i += 3) { const x = v(i), y = v(i + 1), z = v(i + 2); if (x === y || y === z || z === x) continue; const k = [x, y, z].sort().join(); if (seen.has(k)) continue; seen.add(k); out.push(x, y, z); }
  return new THREE.BufferAttribute(P.count < 65536 ? new Uint16Array(out) : new Uint32Array(out), 1);
}
const GREY = new THREE.Color(), V2 = new THREE.Vector2(), V3 = new THREE.Vector2();
