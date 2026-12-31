import * as THREE from 'three';
import type { Collision } from './world/collision';
import type { Input } from './input';
import type { Player } from './player';

/** What the camera needs to know of the player, at the moment that is drawn. */
export interface Seen { pos: THREE.Vector3; heading: number; duck: number; speed: number }

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Below LOW the camera stays where it is, just above the ground, and only looks further up: to the top of a tower. */
const LOW = -0.12, UP = -1.05, DOWN = 1.1;

/** On an upright phone the usual angle shows only a narrow strip of the street: never less than 46 degrees from side to side. */
const upright = (cam: THREE.PerspectiveCamera, fov: number) => Math.max(fov, Math.min(72, (Math.atan(Math.tan((23 * Math.PI) / 180) / cam.aspect) * 360) / Math.PI));

export class FollowCamera {
  private yaw = 0; private orbit = 0; private pitch = 0.2; private dist = 5.2; private want = 5.2; private idle = 9; private y = 0; private snapped = false;
  private readonly eye = new THREE.Vector3(); private readonly aim = new THREE.Vector3();

  constructor(private readonly cam: THREE.PerspectiveCamera, private readonly world: Collision) {}

  snap(p: Seen) { this.yaw = p.heading; this.y = p.pos.y; this.orbit = 0; this.dist = this.want; this.snapped = true; }

  update(dt: number, p: Seen, input: Input) {
    if (input.dragX || input.dragY) {
      this.orbit -= input.dragX * 0.005; this.pitch = THREE.MathUtils.clamp(this.pitch + input.dragY * 0.004, UP, DOWN); this.idle = 0;
      input.dragX = input.dragY = 0;
    }
    if (input.zoom) { this.want = THREE.MathUtils.clamp(this.want + input.zoom * 0.6, 2.4, 12); input.zoom = 0; }
    this.idle += dt;
    // Someone looking up at a tower gets more time before the view swings back.
    if (this.idle > (this.pitch < LOW ? 4 : 1.5) && p.speed > 0.8) { this.orbit = damp(Math.atan2(Math.sin(this.orbit), Math.cos(this.orbit)), 0, 1.8, dt); this.pitch = damp(this.pitch, 0.2, 1, dt); }
    this.yaw = damp(this.yaw, p.heading, 5, dt);
    this.y = damp(this.y, p.pos.y, 10, dt);
    this.aim.set(p.pos.x, this.y + 1.45 - p.duck * 0.5, p.pos.z);
    const a = this.yaw + this.orbit, pitch = Math.max(LOW, this.pitch) * (1 - p.duck * 0.7), up = Math.max(0, LOW - this.pitch), full = this.want + Math.min(2.8, p.speed * 0.17);
    const dx = Math.sin(a) * Math.cos(pitch), dz = Math.cos(a) * Math.cos(pitch), dy = Math.sin(pitch);
    const t = this.world.sight(this.aim.x, this.aim.y, this.aim.z, this.aim.x + dx * full, this.aim.y + dy * full, this.aim.z + dz * full);
    const hit = t < 1;
    const free = hit ? Math.max(0.05, Math.min(full * t - 0.14, Math.max(0.18, full * t - 0.25))) : Math.max(0.6, full - 0.3);
    if (this.snapped) { this.dist = free; this.snapped = false; }
    else {
      this.dist = free < this.dist ? damp(this.dist, free, 25, dt) : damp(this.dist, free, 3, dt); // quickly in, slowly out
      if (hit && this.dist > free) this.dist = free;
      else if (this.dist > free + 0.25) this.dist = free + 0.25;
    }
    this.eye.set(this.aim.x + dx * this.dist, this.aim.y + dy * this.dist, this.aim.z + dz * this.dist);
    // Stay above the floor and below a bridge deck.
    const f = this.world.floor(this.eye.x, this.eye.z, p.pos.y, 0.7);
    this.eye.y = Math.max(this.eye.y, f.y + 0.35);
    if (this.eye.y > f.ceiling - 0.25) this.eye.y = Math.max(f.y + 0.3, f.ceiling - 0.25);
    this.cam.position.copy(this.eye); this.cam.lookAt(this.aim); if (up) this.cam.rotateX(up);
    const fov = damp(this.cam.fov, Math.min(82, upright(this.cam, 58) + Math.min(13, p.speed * 0.85)), 3, dt);
    if (Math.abs(fov - this.cam.fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }

  get distance() { return this.dist; }
}

/** Slowly swaying view for the start screen: the player low on the right, what they look at behind them. */
export function startView(cam: THREE.PerspectiveCamera, world: Collision, p: Player, elapsed: number) {
  const wide = cam.aspect > 1.1, fov = wide ? 54 : upright(cam, 58); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  // On a wide screen the title stands on the left, so look past the player on that side.
  const aside = wide ? Math.atan(Math.tan((fov * Math.PI) / 360) * cam.aspect * 0.4) : 0, sway = Math.sin(elapsed * 0.17) * 0.07, a = p.heading + sway;
  const y = p.pos.y + 1.75, dx = Math.sin(a), dz = Math.cos(a), full = wide ? 8.6 : 8;
  const t = world.sight(p.pos.x, y, p.pos.z, p.pos.x + dx * full, y, p.pos.z + dz * full);
  const d = t < 1 ? Math.max(0.25, full * t - 0.25) : Math.max(1.2, full - 0.3);
  cam.position.set(p.pos.x + dx * d, y + Math.sin(elapsed * 0.23) * 0.08, p.pos.z + dz * d);
  // Upright, the search field, stamps and button fill the lower part: aim lower, so that the player stands above them.
  const look = a + aside; cam.lookAt(cam.position.x - Math.sin(look) * 10, cam.position.y + (wide ? -0.1 : -0.7), cam.position.z - Math.cos(look) * 10);
}
