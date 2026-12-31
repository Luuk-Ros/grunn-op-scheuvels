// De Pintelier from the inside: takes the player in and out, and keeps the lamps, the guests and the light alive.
import * as THREE from 'three';
import type { Indoor, Prop, XZ } from '../contract';
import { hideTown, type Around, type Door, type Inside } from '../indoors';
import type { Collision } from '../world/collision';
import { build, type Built } from './build';
import { LANE, TERRACE } from './door';
import { AT, BAR_EDGE, BLOCKS, DOORWAY, H, L, SIDE, W } from './plan';

/** Light on the player and the guests; the room itself carries its lamps in its colours. */
const MOOD: Omit<Indoor, 'environment'> = { sun: '#ffd09a', sunPower: 1.5, from: [-0.25, 1, 0.3], sky: '#ffe0bc', ground: '#b98a62', hemi: 1.9, exposure: 1.0, environmentPower: 0.6 };
/** Worlds that already have the walls: they cannot be taken away, and stay when the pub is cleared. */
const walled = new WeakSet<Collision>();

export class Pub implements Inside {
  hall: 'kroeg' | null = null; /** the way in, and so the way out */ door: Door = TERRACE; readonly cheer = 0;
  private restore: (() => void) | null = null; private time = 0; private readonly people: Prop | null; private readonly M = new THREE.Matrix4();
  private readonly flames: XZ3[] = []; private readonly light: Indoor;

  static async create(a: Around): Promise<Pub> {
    const built = await build(a.renderer, a.breathe); await a.breathe(); const p = new Pub(a, built); await a.look.prepare?.([p.object, ...(p.people ? [p.people.object] : [])]); return p;
  }
  get object() { return this.built.object; }

  private constructor(private readonly a: Around, private readonly built: Built) {
    this.light = { ...MOOD, environment: built.environment }; const o = built.object; o.position.set(AT.x, AT.y, AT.z); o.visible = false; a.scene.add(o); if (!walled.has(a.collision)) { walled.add(a.collision); solids(a.collision); }
    const f = built.flames as THREE.InstancedMesh, v = new THREE.Vector3(); for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, this.M); v.setFromMatrixPosition(this.M); this.flames.push([v.x, v.y, v.z]); }
    // The barkeeper, people at the barrel, by the pillar and between the tables.
    const to = (x: number, z: number, tx: number, tz: number, talk = true) => ({ x: AT.x + x, y: AT.y, z: AT.z + z, yaw: Math.atan2(x - tx, z - tz), talk }), line: [number, number, number][] = [[AT.x - 1, AT.y, AT.z - 13.6], [AT.x + 1, AT.y, AT.z - 13.6]];
    this.people = a.module.createPeople?.([{ line, mode: 'walk', closed: false }], [to(2.75, -7.2, 0.7, -7.3), to(2.05, -13.15, 3.1, -12.9), to(2.75, -13.75, 3.1, -12.9), to(0.05, -5.6, 1.2, -5.9), to(0.05, -9.3, 1.3, -9.0), to(-0.9, -12.3, -1.6, -11.9), to(-1.65, -11.8, -0.9, -12.3), to(3.3, -1.4, 2.5, -2.2), to(2.4, -2.35, 3.3, -1.4)], 0) ?? null;
    // Nobody keeps snow on their coat in here, and shadows are brown instead of blue.
    this.people?.object.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m?.userData.uSnowOn) m.userData.uSnowOn.value = 0; if (o.name === 'contactschaduw') m!.uniforms.uTint.value.set(0.03, 0.014, 0.006); });
    if (this.people) { this.people.object.visible = false; a.scene.add(this.people.object); } // their bones count from the middle of the world
  }
  get name() { return this.hall ? 'De Pintelier' : null; }
  get leaving() {
    if (!this.hall) return false; const { x, z } = this.a.player.pos, front = z - AT.z > -0.7 && Math.abs(x - AT.x - DOORWAY.x) < DOORWAY.w / 2 + 0.1, side = x - AT.x < 0.7 - W && Math.abs(z - AT.z - SIDE.z) < SIDE.w / 2;
    if (front) this.door = TERRACE; else if (side) this.door = LANE; return front || side;
  }
  through(door: Door) { if (door === LANE) this.enter(1.5 - W, SIDE.z, -Math.PI / 2); else this.enter(); this.door = door; }

  enter(x = DOORWAY.x, z = -1.9, heading = 0) {
    const { a } = this; a.player.place(AT.x + x, AT.z + z, heading, AT.y); if (this.hall) return; this.hall = 'kroeg'; const own = [this.object, ...(this.people ? [this.people.object] : [])];
    this.restore = hideTown(a.scene, a.character, own); for (const o of own) o.visible = true; a.look.setIndoor?.(this.light);
  }
  leave(stay = false) {
    if (!this.hall) return; this.hall = null; this.restore?.(); this.restore = null; this.object.visible = false; if (this.people) this.people.object.visible = false; this.a.look.setIndoor?.(null); if (!stay) this.a.player.place(this.door.out[0], this.door.out[1], this.door.away, this.door.y);
  }
  update(dt: number, shown: THREE.Vector3) {
    if (!this.hall) return; if (shown.y < AT.y - 20) return this.leave(true); // went somewhere else on the map
    this.a.look.setIndoor?.(this.light); this.time += dt; const f = this.built.flames as THREE.InstancedMesh, t = this.time; this.flames.forEach(([x, y, z], i) => { const k = 1 + 0.05 * Math.sin(t * 9 + i * 2.1) + 0.04 * Math.sin(t * 15.7 + i); f.setMatrixAt(i, this.M.makeScale(2 - k, k, 2 - k).setPosition(x, y, z)); }); f.instanceMatrix.needsUpdate = true;
    this.people?.update?.(dt, shown);
  }
  dispose() { this.leave(true); this.a.scene.remove(this.object); if (this.people) { this.a.scene.remove(this.people.object); (this.people as Prop & { dispose?(): void }).dispose?.(); } this.built.dispose(); }
}
type XZ3 = [number, number, number];

function solids(c: Collision) {
  const at = ([x, z]: XZ): XZ => [AT.x + x, AT.z + z], room: XZ[] = [[-W, -L], [W, -L], [W, 0], [-W, 0]], y0 = AT.y - 1;
  c.addRoom(room.map(at), AT.y, H); room.forEach((p, i) => c.addWall(at(p), at(room[(i + 1) % 4]), y0, AT.y + H + 1));
  // High enough that nobody jumps on the tables; the camera looks over tables, but stops at the bar.
  const low = (r: XZ[], kind: 'building' | 'object' = 'object') => r.forEach((p, i) => c.addWall(at(p), at(r[(i + 1) % r.length]), y0, AT.y + 3, kind));
  low(BAR_EDGE, 'building'); for (const [x0, z0, x1, z1] of BLOCKS) low([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
}
