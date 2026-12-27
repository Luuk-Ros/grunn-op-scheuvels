// The museum from the inside: puts the halls together, takes the player in and out, and brings the art to life.
import * as THREE from 'three';
import type { Character, Indoor, Look, LookModule, Prop, Quality, XZ } from '../contract';
import type { Player } from '../player';
import { language } from '../ui/i18n';
import type { Collision } from '../world/collision';
import { buildHalls, type Built } from './build';
import { DOOR } from './door';
import { Costumes } from './kostuums';
import { AT, EDGE, GAP, HEAD, HUB, blocks, captions, paintings, passages, room, rooms, round, type RoomId } from './plan';
import { Stage } from './podium';
import { LivingPaintings } from './schilderijen';
import { StarHall } from './sterren';
import { Swarm } from './zwerm';

export interface Around { renderer: THREE.WebGLRenderer; scene: THREE.Scene; look: Look; module: LookModule; quality: Quality; character: Character; collision: Collision; player: Player; breathe: () => Promise<void> }
type Mood = Omit<Indoor, 'environment'>;

/** Light on the player and on everything that is not in the light map, per hall. */
const MOODS: Record<RoomId, Mood> = {
  hal: { sun: '#ffe2b8', sunPower: 1.5, from: [0.25, 1, 0.35], sky: '#fff0dc', ground: '#a8452c', hemi: 1.15, exposure: 1.0, environmentPower: 0.7 },
  zwerm: { sun: '#ffcf85', sunPower: 1.7, from: [0.12, 1, 0.1], sky: '#8f9bff', ground: '#4a3a24', hemi: 0.7, exposure: 1.1, environmentPower: 0.75 },
  leven: { sun: '#ffe0b4', sunPower: 1.9, from: [0.3, 1, 0.25], sky: '#ffe4c4', ground: '#264a4a', hemi: 0.8, exposure: 1.05, environmentPower: 0.75 },
  podium: { sun: '#ffe6bd', sunPower: 2.6, from: [1, 0.72, 0.18], sky: '#8a5cff', ground: '#ff5a3c', hemi: 0.55, exposure: 1.05, environmentPower: 0.5 },
  sterren: { sun: '#ffd9a0', sunPower: 0.35, from: [0.1, 0.7, -1], sky: '#5fffc0', ground: '#0e3038', hemi: 0.32, exposure: 1.15, environmentPower: 0.12 },
};
/** What can be seen from where: the doors lie on two straight lines. */
const SEEN: Record<RoomId, RoomId[]> = { hal: ['hal', 'zwerm', 'sterren'], zwerm: ['hal', 'zwerm', 'leven', 'podium', 'sterren'], leven: ['leven', 'zwerm', 'podium'], podium: ['podium', 'zwerm', 'leven'], sterren: ['sterren', 'zwerm', 'hal'] };
const NAMES: Record<RoomId, [string, string]> = { hal: ['Groninger Museum', 'Groninger Museum'], zwerm: ['Gouden zaal', 'Golden hall'], leven: ['Zijn leven', 'His life'], podium: ['Het podium', 'The stage'], sterren: ['Sterrenzaal', 'Hall of stars'] };

export class Museum {
  readonly object = new THREE.Group();
  /** The hall the player is in, or null outside. */
  hall: RoomId | null = null;
  /** For the sound: how much the audience cheers. */
  cheer = 0;
  private readonly groups = {} as Record<RoomId, THREE.Group>; private readonly mood: Mood & { c: Record<'sun' | 'sky' | 'ground', THREE.Color> };
  private readonly hidden = new Map<THREE.Object3D, boolean>(); private readonly local = new THREE.Vector3(); private readonly label = document.createElement('div'); private told = ''; private beat = 0;
  private readonly twin: THREE.SkinnedMesh | null = null; private body: THREE.SkinnedMesh | null = null;

  static async create(a: Around): Promise<Museum> {
    const built = await buildHalls(a.renderer, a.quality, a.breathe); await a.breathe(); const swarm = new Swarm(a.quality); await a.breathe(); const costumes = new Costumes(); await a.breathe();
    const stage = new Stage(a.quality, new THREE.Vector3(AT.x, AT.y, AT.z)), paint = new LivingPaintings(); await a.breathe(); const stars = new StarHall(a.quality, new THREE.Vector3(AT.x, AT.y, AT.z));
    const m = new Museum(a, built, swarm, costumes, stage, paint, stars); a.scene.add(m.object); m.object.visible = false; await a.look.prepare?.([m.object, ...(m.people ? [m.people.object] : [])]); return m;
  }

  private constructor(private readonly a: Around, private readonly built: Built, private readonly swarm: Swarm, private readonly costumes: Costumes, private readonly stage: Stage, private readonly paint: LivingPaintings, private readonly stars: StarHall) {
    const o = this.object; o.name = 'museum binnen'; o.position.set(AT.x, AT.y, AT.z);
    for (const r of rooms) { const g = (this.groups[r.id] = built.groups[r.id]); o.add(g); }
    this.groups.zwerm.add(swarm.object); this.groups.leven.add(costumes.object, paint.object); this.groups.podium.add(stage.object); this.groups.sterren.add(stars.object);
    // The floor of the round hall is polished: the hall and the swarm again, upside down below it.
    const deep = new THREE.Group(); deep.scale.y = -1; deep.position.y = -0.004; for (const c of built.groups.zwerm.children) if (c.name !== 'zwerm dark' && c.name !== 'letters') { const m = c.clone(false); deep.add(m); } this.groups.zwerm.add(deep);
    this.solids(a.collision); const people = this.visitors(a.module); if (people) this.people = people;
    const body = this.player();
    if (body) {
      // The bones already lie in the world, so the twin only has to be turned over.
      const t = new THREE.SkinnedMesh(body.geometry, body.material); t.bind(body.skeleton, new THREE.Matrix4()); t.bindMode = THREE.DetachedBindMode; t.bindMatrixInverse.identity(); t.frustumCulled = false; t.matrixAutoUpdate = false; t.matrixWorldAutoUpdate = false; t.matrixWorld.makeScale(1, -1, 1).setPosition(0, 2 * AT.y, 0); t.name = 'spiegelbeeld'; this.groups.zwerm.add(t); this.twin = t; this.body = body;
    }
    const s = MOODS.hal; this.mood = { ...s, from: [...s.from], c: { sun: new THREE.Color(s.sun), sky: new THREE.Color(s.sky), ground: new THREE.Color(s.ground) } };
    this.label.id = 'zaaltekst'; this.label.setAttribute('role', 'status'); document.querySelector('#spelbeeld')?.append(this.label);
  }
  private readonly people: Prop | null = null;

  private solids(c: Collision) {
    const at = ([x, z]: XZ): XZ => [AT.x + x, AT.z + z], y0 = AT.y - 1, wall = (a: XZ, b: XZ) => c.addWall(at(a), at(b), y0, AT.y + 14);
    for (const r of rooms) {
      c.addRoom(r.ring.map(at), AT.y, r.high);
      r.ring.forEach((a, i) => {
        const b = r.ring[(i + 1) % r.ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: XZ = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], d = r.doors.find((q) => Math.abs((q.at[0] - a[0]) * -u[1] + (q.at[1] - a[1]) * u[0]) < 0.05 && !(r.id === 'hal' && q.at[1] === 0));
        if (!d) return wall(a, b); const t = (d.at[0] - a[0]) * u[0] + (d.at[1] - a[1]) * u[1], p = (s: number): XZ => [a[0] + u[0] * s, a[1] + u[1] * s]; wall(a, p(t - GAP / 2)); wall(p(t + GAP / 2), b);
      });
    }
    for (const [x0, z0, x1, z1] of passages) { c.addRoom([[x0 - 0.05, z0 - 0.05], [x1 + 0.05, z0 - 0.05], [x1 + 0.05, z1 + 0.05], [x0 - 0.05, z1 + 0.05]].map((p) => at(p as XZ)), AT.y, HEAD); if (x0 === -GAP / 2) { wall([x0, z0], [x0, z1]); wall([x1, z0], [x1, z1]); } else { wall([x0, z0], [x1, z0]); wall([x0, z1], [x1, z1]); } }
    const low = (a: XZ, b: XZ, h: number) => c.addWall(at(a), at(b), y0, AT.y + h, 'object');
    for (const { box: [x0, z0, x1, z1], high } of blocks) { const r: XZ[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; r.forEach((p, i) => low(p, r[(i + 1) % 4], high)); }
    for (const r of round) c.addRound(AT.x + r.x, AT.y, AT.z + r.z, r.r, r.high);
    const s = room('podium').ring; low([EDGE - 0.3, s[0][1]], [EDGE - 0.3, s[2][1]], 3);
  }
  private visitors(module: LookModule): Prop | null {
    const to = (x: number, z: number, tx: number, tz: number) => ({ x: AT.x + x, y: AT.y, z: AT.z + z, yaw: Math.atan2(x - tx, z - tz) }), line: [number, number, number][] = [[AT.x - 3, AT.y, AT.z - 3], [AT.x + 3, AT.y, AT.z - 3]];
    const p = module.createPeople?.([{ line, mode: 'walk', closed: false }], [to(-4.7, -7.3, -6, -7.3), to(4.2, -8.6, 5, -12), to(5.1, -8.4, 5, -12), to(-6.4, -30.2, 0, -26), to(-28.6, -20.4, -28.4, -17), to(-27.7, -20.6, -27.7, -17), to(-18.6, -31.2, -18.4, -35)], 0) ?? null; if (p) { p.object.visible = false; this.a.scene.add(p.object); } return p; // their bones count from the middle of the world
  }

  /** The body of the main character that is out. */
  private player(): THREE.SkinnedMesh | null { let b: THREE.SkinnedMesh | null = null; this.a.character.object.traverseVisible((o) => { if (o.name === 'lichaam' && (o as THREE.SkinnedMesh).isSkinnedMesh) b = o as THREE.SkinnedMesh; }); return b; }
  private show(on: boolean) { this.object.visible = on; if (this.people) this.people.object.visible = on; }
  /** Where the player would be in the halls. */
  private place(x: number, z: number): RoomId {
    if (z > -13.5) return 'hal'; if (z < -38.5 && Math.abs(x) < 12) return 'sterren'; return x < -12.5 ? 'leven' : x > 12.5 ? 'podium' : 'zwerm';
  }
  get name() { return this.hall ? NAMES[this.hall][language() === 'en' ? 1 : 0] : null; }
  /** Beside the front door on the way out. */
  get leaving() { const p = this.a.player.pos; return this.hall !== null && p.z - AT.z > -0.72 && Math.abs(p.x - AT.x) < GAP / 2 + 0.2; }

  enter(x = 0, z = -2.6, heading = 0) {
    const { a } = this; a.player.place(AT.x + x, AT.z + z, heading, AT.y); if (this.hall) return;
    this.hall = this.place(x, z); this.hidden.clear(); const keep = new Set<THREE.Object3D>([this.object, a.character.object, ...(this.people ? [this.people.object] : [])]); a.scene.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isLight) { keep.add(o); if (l.target) keep.add(l.target); } });
    for (const o of a.scene.children) if (!keep.has(o)) { this.hidden.set(o, o.visible); o.visible = false; } for (const adem of a.character.object.getObjectsByProperty('name', 'adem')) { this.hidden.set(adem, adem.visible); adem.visible = false; }
    this.show(true); this.settle(1); this.label.hidden = false;
  }
  /** Back to the street. With `stay` the player already is somewhere else. */
  leave(stay = false) {
    const { a } = this; if (!this.hall) return; this.hall = null; for (const [o, was] of this.hidden) o.visible = was; this.hidden.clear(); this.show(false); a.look.setIndoor?.(null); this.cheer = 0; this.say(''); this.label.hidden = true; if (!stay) a.player.place(DOOR.out[0], DOOR.out[1], DOOR.away, DOOR.y);
  }
  /** Turns the light towards that of the hall the player is in. */
  private settle(k: number) {
    const m = this.mood, to = MOODS[this.hall!]; for (const c of ['sun', 'sky', 'ground'] as const) { m.c[c].lerp(T.set(to[c]), k); m[c] = m.c[c]; } for (const n of ['sunPower', 'hemi', 'exposure', 'environmentPower'] as const) m[n] += (to[n] - m[n]) * k; for (let i = 0; i < 3; i++) m.from[i] += (to.from[i] - m.from[i]) * k;
    let { hemi, sunPower } = m; if (this.hall === 'sterren') hemi *= 0.6 + 1.3 * this.stars.stillness; if (this.hall === 'podium') { hemi *= 0.7 + 0.5 * Math.exp(-(this.beat % 1) * 4); sunPower *= THREE.MathUtils.clamp((this.local.x - 13) / 3, 0.3, 1); }
    this.a.look.setIndoor?.({ ...m, hemi, sunPower, environment: this.built.environment });
  }

  /** Once per drawn frame while inside; `shown` is the player as drawn. */
  update(dt: number, shown: THREE.Vector3, beat: number | null) {
    if (!this.hall) return; if (shown.y < AT.y - 20) return this.leave(true); // went somewhere else on the map
    const p = this.local.set(shown.x - AT.x, shown.y - AT.y, shown.z - AT.z); this.hall = this.place(p.x, p.z); this.beat = beat ?? this.beat + (dt * 112) / 60; this.settle(Math.min(1, dt * 2.2));
    const see = SEEN[this.hall]; for (const r of rooms) this.groups[r.id].visible = see.includes(r.id);
    if (this.twin && this.body) { this.body = this.player() ?? this.body; this.twin.skeleton = this.body.skeleton; this.twin.geometry = this.body.geometry; this.twin.material = this.body.material; this.twin.visible = Math.hypot(p.x - HUB[0], p.z - HUB[1]) < 16; }
    this.swarm.update(dt, p); if (see.includes('leven')) { this.costumes.update(dt, p); this.paint.update(dt, p); } if (see.includes('podium')) { const c = this.stage.update(dt, p, this.beat, 1); this.cheer = this.hall === 'podium' ? c : 0; }
    if (see.includes('sterren')) { this.stars.update(dt, shown, this.hall === 'sterren' ? this.a.character.feet : undefined); this.stars.render(this.a.renderer); } this.people?.update?.(dt, shown); this.tell(p);
  }
  private tell(p: THREE.Vector3) {
    const l = language(); let best = 1, text: readonly string[] | null = null;
    for (const q of paintings) { const s = Math.abs((p.x - q.x) * q.nz - (p.z - q.z) * q.nx), d = (p.x - q.x) * q.nx + (p.z - q.z) * q.nz; if (this.hall === 'leven' && d > 0 && d < 4.8 && s < q.w / 2 + 0.6 && d / 5.5 < best) { best = d / 5.5; text = [`${q[l][0]}, ${q.year}`, q[l][1]]; } }
    if (!text) for (const c of captions) { const d = Math.hypot(p.x - c.at[0], p.z - c.at[1]) / c.reach; if (c.room === this.hall && d < best) { best = d; text = c[l]; } }
    this.say(text ? text.join('\n') : '');
  }
  private say(text: string) {
    if (text === this.told) return; this.told = text; const e = this.label; e.classList.toggle('aan', text !== ''); if (!text) return; const [a, b] = text.split('\n'), h = document.createElement('b'), t = document.createElement('span'); h.textContent = a; t.textContent = b; e.replaceChildren(h, t); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
  }
  /** For pictures and tests: everything at a fixed moment. */
  pose(o: { shape?: number; beat?: number; awake?: boolean; calm?: number }) {
    const p = this.local; if (o.shape !== undefined) this.swarm.update(0, p, o.shape); if (o.awake) this.paint.update(0, p, true); if (o.beat !== undefined) { this.beat = o.beat; this.stage.update(0.5, p, o.beat, 1); } if (o.calm !== undefined) { this.stars.update(0, new THREE.Vector3(AT.x + p.x, AT.y, AT.z + p.z), undefined, o.calm); this.stars.render(this.a.renderer); }
  }
}
const T = new THREE.Color();
