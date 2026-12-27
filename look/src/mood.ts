import * as THREE from 'three';
import { Atmosphere, type TimeOfDay } from './atmosphere';
import { Pacer, Post, installToneMapping, resolution } from './post';
import { installCityLight } from './city-light';
import { installPoses } from './poses';
import { QUALITY, type Quality, type QualityName } from './quality';
import { shared } from './shared';
import { Snowfall } from './snowfall';

export interface LookOptions { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; quality?: QualityName; time?: TimeOfDay }

/** Eén ingang voor de sfeer: maak dit vóór de andere materialen en roep per beeld update() en render() aan. */
export class Mood {
  readonly atmosphere: Atmosphere; readonly snowfall: Snowfall; readonly post: Post; quality: Quality;
  private o: LookOptions; private listeners = new Set<(q: Quality) => void>();
  constructor(o: LookOptions) {
    this.o = o; installToneMapping(); installCityLight(); installPoses(); this.quality = QUALITY[o.quality ?? 'high'];
    const r = o.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(Math.min(globalThis.devicePixelRatio ?? 1, this.quality.maxPixelRatio));
    this.atmosphere = new Atmosphere(r, o.scene, this.quality, o.time); this.snowfall = new Snowfall(this.quality); o.scene.add(this.snowfall.points);
    this.post = new Post(r, o.scene, o.camera, this.quality); this.resize();
  }
  update(dt: number, focus: THREE.Vector3) { shared.uTime.value += dt; this.atmosphere.update(dt, focus); }
  /** Stelt de resolutie bij op de echte tijd per beeld; true zolang er nog ruimte omlaag was. */
  readonly pacer = new Pacer();
  pace(real: number) { if (!this.quality.post) return false; if (this.pacer.tick(real)) { this.resize(); return true; } return !this.pacer.exhausted; }
  private fresh = true;
  render() {
    // Oneven beelden: verse schaduw. Even beelden: verse ijsspiegel (ice.ts). Op 'high' in volle scherpte allebei elk beeld.
    const s = this.o.renderer.shadowMap, turns = resolution.takeTurns; s.autoUpdate = !turns; if (!turns || this.fresh || resolution.frame % 2 === 1) s.needsUpdate = true; this.fresh = false; resolution.frame++;
    resolution.takeTurns = this.quality.name !== 'high' || resolution.scale < 0.85;
    this.post.render(this.atmosphere.exposure); }
  setTime(t: TimeOfDay, seconds?: number) { this.atmosphere.setTime(t, seconds); }
  /** Onderdelen die van de kwaliteit afhangen kunnen zich hier aanmelden. */
  onQuality(fn: (q: Quality) => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  setQuality(name: QualityName) {
    this.fresh = true; this.quality = QUALITY[name]; this.pacer.reset(); const q = this.quality; this.o.renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxPixelRatio));
    this.atmosphere.setQuality(q); this.snowfall.setQuality(q); this.post.setQuality(q); this.listeners.forEach((f) => f(q)); this.resize();
  }
  /** Aanroepen na renderer.setSize en na een andere camera.fov. */
  resize() { const s = this.o.renderer.getDrawingBufferSize(new THREE.Vector2()); this.post.resize(); this.snowfall.resize(s.y * (this.quality.post ? resolution.scale : 1), this.o.camera.fov); }
}
