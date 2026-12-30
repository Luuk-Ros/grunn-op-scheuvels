import * as THREE from 'three';
import type { BikeKind, CharacterState, Mode } from './contract';
import type { Collision, Contact } from './world/collision';

export const RADIUS = 0.35, HEIGHT = 1.8;
export interface Controls { forward: boolean; back: boolean; turn: number; fast: boolean; jump: boolean; step: boolean }

export const BIKE_SPECS: Record<BikeKind, { cruise: number; fast: number; accel: number; turnRate: number; brake: number; drag: number; wheelR: number }> = {
  omafiets:   { cruise: 10.5, fast: 12.5, accel: 5.6, turnRate: 2.0,  brake: 9.5,  drag: 0.015, wheelR: 0.345 },
  stadsfiets: { cruise: 11.5, fast: 13.5, accel: 6.4, turnRate: 2.25, brake: 10.5, drag: 0.013, wheelR: 0.345 },
  bakfiets:   { cruise: 12.5, fast: 14.5, accel: 7.8, turnRate: 1.6,  brake: 9.0,  drag: 0.014, wheelR: 0.33 },
  fatbike:    { cruise: 13.5, fast: 16.0, accel: 9.6, turnRate: 1.95, brake: 11.2, drag: 0.016, wheelR: 0.28 },
};

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Player {
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector2(); // x, z
  heading = 0; // 0 looks to -z (north), positive turns left
  mode: Mode = 'skate';
  duck = 0;
  bikeKind: BikeKind | null = null;
  bikeSeed = 0;
  bikePedal = 0;
  bikeSteer = 0;
  nearBike: BikeKind | null = null;
  /** Where E would take the player now, for the hint on screen. */
  offer: 'up' | 'down' | 'bike' | 'dismount' | null = null;
  /** Called when a teleport or ice transition automatically dismounts the player from a bike. */
  onForceDismount: (() => void) | null = null;
  /** In front of a bridge that is too low. */
  blocked = false;
  private vy = 0; private grounded = true; private footing = 0; private press = 0; private steer = 0; private rate = 0;
  private braking = false; private pushing = false;
  private hop: { t: number; time: number; from: THREE.Vector3; to: THREE.Vector3; mode: Mode } | null = null;

  constructor(private readonly world: Collision) {}

  private clearBike(): boolean {
    if (this.mode !== 'bike' && !this.bikeKind) return false;
    this.bikeKind = null; this.bikePedal = 0; this.bikeSteer = 0;
    return true;
  }

  /** from: the height to look down from; the default finds the lowest floor, below any bridge. */
  place(x: number, z: number, heading: number, from = -5) {
    const wasOnBike = this.clearBike();
    const f = this.world.floor(x, z, from);
    this.pos.set(x, f.y, z); this.vel.set(0, 0); this.vy = 0; this.heading = heading; this.hop = null; this.press = 0; this.grounded = true; this.footing = f.y;
    this.mode = f.kind === 'ice' ? 'skate' : 'walk';
    this.offer = null;
    if (wasOnBike) this.onForceDismount?.();
  }
  /** Mounts a parked bike, aligning heading smoothly to the closer end of the frame. */
  mountBike(kind: BikeKind, bikeRot?: number, seed = 0) {
    this.mode = 'bike';
    this.bikeKind = kind;
    this.bikeSeed = seed;
    this.bikePedal = 0;
    this.bikeSteer = 0;
    if (bikeRot !== undefined) {
      const h = Math.atan2(-Math.cos(bikeRot), Math.sin(bikeRot));
      const d1 = Math.atan2(Math.sin(h - this.heading), Math.cos(h - this.heading));
      const d2 = Math.atan2(Math.sin(h + Math.PI - this.heading), Math.cos(h + Math.PI - this.heading));
      this.heading += Math.abs(d1) <= Math.abs(d2) ? d1 : d2;
    }
    this.vel.set(0, 0);
    this.vy = 0;
    this.hop = null;
    this.press = 0;
    this.offer = null;
    this.nearBike = null;
  }
  /** Steps off the bike onto the current street position while keeping position and heading. */
  dismountBike() {
    if (this.mode !== 'bike') return;
    this.mode = 'walk';
    this.bikeKind = null;
    this.bikePedal = 0;
    this.bikeSteer = 0;
    this.vel.multiplyScalar(0.25);
    this.offer = null;
  }
  /** Closest open spot on the ice around a point. */
  placeOnIce(x: number, z: number, heading: number) {
    for (let r = 0; r < 400; r += 2) for (let a = 0; a < 16; a++) {
      const px = x + Math.cos((a * Math.PI) / 8) * r, pz = z + Math.sin((a * Math.PI) / 8) * r;
      if (this.world.inWater(px, pz) && this.world.free(px, pz, this.world.iceY, 2.5) && this.world.floor(px, pz, this.world.iceY).ceiling === Infinity) return this.place(px, pz, heading);
    }
    this.place(x, z, heading);
  }

  get speed() { return this.vel.length(); }
  get state(): CharacterState {
    return {
      mode: this.mode,
      speed: this.speed,
      turn: this.rate,
      grounded: this.grounded,
      braking: this.braking,
      pushing: this.pushing,
      duck: this.duck,
      climb: this.hop ? this.hop.t : null,
      bike: this.mode === 'bike' && this.bikeKind ? { kind: this.bikeKind, pedal: this.bikePedal, steer: this.bikeSteer } : undefined,
    };
  }

  step(dt: number, c: Controls) {
    this.steer = damp(this.steer, c.turn, 9, dt);
    if (this.hop) return this.stepHop(dt);
    const was = this.heading, fx = -Math.sin(this.heading), fz = -Math.cos(this.heading);
    let along = this.vel.x * fx + this.vel.y * fz, side = this.vel.x * -fz + this.vel.y * fx;
    const v = Math.abs(along);
    this.braking = false; this.pushing = false;
    if (this.mode === 'skate') {
      this.heading += this.steer * (2.5 - 1.1 * Math.min(1, v / 9)) * dt;
      const max = c.fast ? 13 : 8.5;
      if (this.grounded) {
        if (c.forward && !c.back) { if (along < max) along += (c.fast ? 5 : 3.6) * (1 - Math.max(0, along / max) ** 2) * dt; this.pushing = along < max * 0.985; }
        if (c.back) { if (along > 0.05) { along = Math.max(0, along - 6.5 * dt); this.braking = along > 0.5; } else along = Math.max(-1.6, along - 2 * dt); }
        // Long glide, and skates that hold sideways: most of the drift turns into forward speed.
        along -= Math.sign(along) * Math.min(Math.abs(along), (0.1 + 0.012 * along * along * (c.forward ? 0.2 : 1)) * dt);
        const kept = side * Math.exp(-4.5 * dt), lost = side * side - kept * kept;
        along = Math.sign(along || 1) * Math.sqrt(along * along + lost * 0.75); side = kept;
      }
    } else if (this.mode === 'bike') {
      const spec = BIKE_SPECS[this.bikeKind ?? 'stadsfiets'];
      const speedFactor = Math.min(1, v / 15);
      const steerAuth = (v > 0.15 ? 0.5 + 0.5 * Math.min(1, v / 2.8) : 0.45) * (1 - 0.35 * speedFactor);
      this.heading += this.steer * spec.turnRate * steerAuth * dt;
      this.bikeSteer = damp(this.bikeSteer, THREE.MathUtils.clamp(this.steer * 0.42 * (1 - 0.35 * speedFactor), -0.5, 0.5), 11, dt);
      const max = c.fast ? spec.fast : spec.cruise;
      if (this.grounded) {
        if (c.forward && !c.back) {
          if (along < max) along = Math.min(max, along + spec.accel * (1 - 0.65 * Math.max(0, along / max) ** 2) * dt);
          this.pushing = along < max * 0.99;
        }
        if (c.back) {
          if (along > 0.05) {
            along = Math.max(0, along - spec.brake * dt);
            this.braking = along > 0.4;
          } else {
            along = Math.max(-1.4, along - 3.2 * dt);
          }
        }
        const rolling = c.forward ? 0.12 : 0.45;
        along -= Math.sign(along) * Math.min(Math.abs(along), (rolling + spec.drag * along * along * (c.forward ? 0.25 : 1)) * dt);
        side = damp(side, 0, 12, dt);
        if (c.forward && along > 0.2) this.bikePedal += (along / 0.9) * dt;
      }
    } else {
      this.heading += this.steer * 2.7 * dt;
      const want = c.back ? -1.1 : c.forward ? (c.fast ? 8 : 2.3) : 0;
      along = damp(along, want, this.grounded ? 9 : 1.5, dt); side = damp(side, 0, 9, dt);
      this.pushing = want !== 0;
    }
    this.rate = (this.heading - was) / dt;
    const gx = -Math.sin(this.heading), gz = -Math.cos(this.heading);
    // Velocity follows from the old axes; the new heading only shows up as sideways drift next step.
    this.vel.set(along * fx + side * -fz, along * fz + side * fx);
    if (this.mode === 'walk' || this.mode === 'bike') this.vel.set(along * gx, along * gz);

    if (c.jump && this.grounded) { this.vy = 3.1; this.grounded = false; }
    const fromX = this.pos.x, fromZ = this.pos.z;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
    const hits = this.world.resolve(this.pos as { x: number; z: number }, this.pos.y, RADIUS);
    for (const h of hits) {
      const into = this.vel.x * h.nx + this.vel.y * h.nz;
      if (into < 0) { const k = this.mode === 'skate' ? 1.15 : 1; this.vel.x -= into * h.nx * k; this.vel.y -= into * h.nz * k; }
    }
    if (this.mode === 'walk' || this.mode === 'bike') this.keepOff(fromX, fromZ);
    this.stand(dt);
    this.tryHop(dt, c, hits, gx, gz);
  }

  /** On foot nobody walks off a bridge or a quay, or to where the street rises under a house until the head no longer fits: slide along instead. */
  private keepOff(x: number, z: number) {
    const no = (x: number, z: number) => { const y = this.world.floor(x, z, this.pos.y, 1).y; return y < this.footing - 0.8 || this.world.inBuilding(x, z, y); };
    if (!no(this.pos.x, this.pos.z) || no(x, z)) return;
    if (!no(this.pos.x, z)) { this.pos.z = z; this.vel.y = 0; }
    else if (!no(x, this.pos.z)) { this.pos.x = x; this.vel.x = 0; }
    else { this.pos.x = x; this.pos.z = z; this.vel.set(0, 0); }
  }
  private stand(dt: number) {
    const f = this.world.floor(this.pos.x, this.pos.z, this.pos.y, this.mode === 'walk' ? 1 : 0.4);
    if (this.grounded && f.y > this.pos.y - 0.8) this.pos.y = Math.abs(f.y - this.pos.y) < 0.01 ? f.y : damp(this.pos.y, f.y, 16, dt);
    else {
      this.grounded = false; this.vy -= 9.8 * dt; this.pos.y += this.vy * dt;
      if (this.pos.y <= f.y) { this.pos.y = f.y; this.vy = 0; this.grounded = true; }
    }
    if (this.grounded) this.footing = this.pos.y;
    if (this.grounded) {
      if (this.mode === 'bike') {
        if (f.kind === 'ice') {
          this.clearBike();
          this.mode = 'skate';
          this.onForceDismount?.();
        }
      } else {
        this.mode = f.kind === 'ice' ? 'skate' : 'walk';
      }
    }
    // Look a little ahead so the player is down before the bridge is there.
    let room = f.ceiling - this.pos.y;
    for (const t of [0.25, 0.5]) room = Math.min(room, this.world.floor(this.pos.x + this.vel.x * t, this.pos.z + this.vel.y * t, this.pos.y).ceiling - this.pos.y);
    this.duck = damp(this.duck, THREE.MathUtils.clamp((HEIGHT + 0.15 - room) / 0.75, 0, 1), 10, dt);
  }

  private tryHop(dt: number, c: Controls, hits: Contact[], fx: number, fz: number) {
    this.offer = null;
    this.blocked = this.mode === 'skate' && this.world.nearest(this.pos.x, this.pos.z, 9, ['low']) !== null;
    if (this.mode === 'bike') { this.press = 0; this.offer = 'dismount'; return; }
    if (!this.grounded) return;
    const kind = this.mode === 'skate' ? 'quay' : 'edge';
    const near = this.world.nearest(this.pos.x, this.pos.z, 1.3, [kind]);
    const to = near && this.landing(near);
    if (!near || !to) { this.press = 0; return; }
    this.offer = kind === 'quay' ? 'up' : 'down';
    const touching = hits.some((h) => h.wall.kind === kind), facing = -(fx * near.nx + fz * near.nz);
    this.press = touching && c.forward && facing > 0.6 && this.speed < 2.5 ? this.press + dt : 0;
    if (!c.step && this.press < 0.35) return;
    this.press = 0; this.vel.set(0, 0); this.offer = null;
    this.hop = { t: 0, time: kind === 'quay' ? 0.95 : 0.75, from: this.pos.clone(), to, mode: kind === 'quay' ? 'walk' : 'skate' };
  }
  private landing(w: Contact): THREE.Vector3 | null {
    const up = this.mode === 'skate', x = w.px - w.nx * 0.75, z = w.pz - w.nz * 0.75;
    const jetty = up ? this.world.jetty(x, z) : null;
    if (jetty === null && this.world.inWater(x, z) === up) return null;
    if (!up && this.world.nearest(x, z, 3, ['end'])) return null; // not on the far side of the netting
    const high = up ? jetty ?? this.world.groundAt(x, z) : this.pos.y, low = up ? this.pos : { x, z };
    // Not under a bridge: neither the start nor the landing.
    if (this.world.floor(low.x, low.z, this.world.iceY).ceiling < high + HEIGHT) return null;
    const y = up ? high : this.world.iceY;
    if (up && this.world.floor(x, z, y).ceiling < y + HEIGHT) return null;
    if (!this.world.free(x, z, y, RADIUS, ['quay', 'edge'])) return null;
    // Not through a wall: climbing over a railing is fine, a house in between is not.
    const dx = x - this.pos.x, dz = z - this.pos.z, l = Math.hypot(dx, dz);
    if (l > 0.01 && this.world.ray(this.pos.x, this.pos.z, dx / l, dz / l, l, high + 1.6) < Infinity) return null;
    return new THREE.Vector3(x, y, z);
  }
  private stepHop(dt: number) {
    const h = this.hop!; h.t = Math.min(1, h.t + dt / h.time);
    const s = THREE.MathUtils.smoothstep, up = h.to.y > h.from.y;
    const rise = up ? s(h.t, 0, 0.65) : s(h.t, 0.35, 1), move = up ? s(h.t, 0.45, 1) : s(h.t, 0, 0.6);
    this.pos.set(h.from.x + (h.to.x - h.from.x) * move, h.from.y + (h.to.y - h.from.y) * rise, h.from.z + (h.to.z - h.from.z) * move);
    this.offer = null;
    if (h.t >= 1) { this.mode = h.mode; this.grounded = true; this.footing = this.pos.y; this.vy = 0; this.hop = null; }
  }
}
