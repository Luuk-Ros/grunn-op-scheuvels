import type * as THREE from 'three';

/** Same shape as the Landmark interface in ../../docs/ARCHITECTUUR.md. */
export interface Landmark {
  id: string;
  name: string;
  replaces: string[];
  position: [number, number, number];
  rotationY: number;
  build(ctx: { quality: 'low' | 'high' }): THREE.Object3D;
  colliders?: { outer: [number, number][]; y0: number; y1: number }[];
  bridge?: string;
  walkable?: { outer: [number, number][]; y: number }[];
  /** Low platforms over the ice, such as a pontoon: you walk on them, and climb on and off from the ice like at a quay. */
  jetties?: { outer: [number, number][]; y: number }[];
  /** Where the quay has no wall or edge, because a gangway leads onto the bank there. */
  gaps?: [number, number][][];
}
