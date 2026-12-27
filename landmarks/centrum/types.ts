import type * as THREE from 'three';
export interface Landmark {
  id: string; name: string; replaces: string[];
  position: [number, number, number]; rotationY: number;
  build(ctx: { quality: 'low' | 'high' }): THREE.Object3D;
  colliders?: { outer: [number, number][]; y0: number; y1: number }[];
  bridge?: string;
  walkable?: { outer: [number, number][]; y: number }[];
  /** Low platforms over the ice, such as a pontoon: you walk on them, and climb on and off from the ice like at a quay. */
  jetties?: { outer: [number, number][]; y: number }[];
  /** Where the quay has no wall or edge, because a gangway leads onto the bank there. */
  gaps?: [number, number][][];
  /** Where the height data has a hump that would bury a stair: the ground is brought down to y inside this outline. */
  level?: { outer: [number, number][]; y: number };
}
