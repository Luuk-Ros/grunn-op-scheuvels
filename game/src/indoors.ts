// What every building you can enter shares: the town steps aside while the player is in, and comes back after.
import * as THREE from 'three';
import type { Character, Look, LookModule, Quality } from './contract';
import type { Player } from './player';
import type { Collision } from './world/collision';

export interface Around { renderer: THREE.WebGLRenderer; scene: THREE.Scene; look: Look; module: LookModule; quality: Quality; character: Character; collision: Collision; player: Player; breathe: () => Promise<void> }

/** A door on the map. */
export interface Door { y: number; at: [number, number]; out: [number, number]; away: number; reached(x: number, y: number, z: number, heading: number): boolean }

/** What the game needs from a building once it has been made. */
export interface Inside {
  /** The room the player is in, or null outside. */ readonly hall: string | null;
  readonly name: string | null;
  /** On the way out, at the door. */ readonly leaving: boolean;
  /** How much an audience cheers, for the sound. */ readonly cheer: number;
  enter(): void;
  /** Goes in through one of several doors. */ through?(door: Door): void;
  /** The door last used, when there are more. */ readonly door?: Door;
  /** With `stay` the player already is somewhere else. */ leave(stay?: boolean): void;
  update(dt: number, shown: THREE.Vector3, beat: number | null): void;
  /** Gives back its geometry and textures. Without it the building stays in memory. */ dispose?(): void;
}

/** Hides the whole town, except the lights, the player and what is in `keep`. Returns what puts it back. */
export function hideTown(scene: THREE.Scene, character: Character, keep: THREE.Object3D[]): () => void {
  const stay = new Set<THREE.Object3D>([character.object, ...keep]), hidden = new Map<THREE.Object3D, boolean>(), hide = (o: THREE.Object3D) => { hidden.set(o, o.visible); o.visible = false; };
  scene.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isLight) { stay.add(o); if (l.target) stay.add(l.target); } });
  for (const o of scene.children) if (!stay.has(o)) hide(o); for (const breath of character.object.getObjectsByProperty('name', 'adem')) hide(breath);
  return () => { for (const [o, was] of hidden) o.visible = was; hidden.clear(); };
}
