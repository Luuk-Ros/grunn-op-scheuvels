// The floor plan: metres, the front door at z = 0, walking in towards -z. Bar on the right, windows on the left.
import type { XZ } from '../contract';

/** Far from the map, beside the museum. */
export const AT = { x: 0, y: 100, z: 3200 };
export const W = 4.2, L = 17, H = 4.3;
export const DOORWAY = { x: -0.7, w: 1.5, h: 2.7 };
/** The side door to the lane, in the left wall. */
export const SIDE = { z: -13.55, w: 1.2, h: 2.6 };
/** Front edge of the bar, from the side wall past the cut corner to the far end. */
export const BAR: XZ[] = [[W, -3.5], [2.25, -3.5], [1.35, -4.4], [1.35, -11], [2.3, -11]];
export const BAR_H = 1.12, STOOLS = Array.from({ length: 10 }, (_, i) => -4.85 - i * 0.62), STOOL_X = 0.72;
export const PILLAR = { x: 1.55, z: -11.55, r: 0.3 };
/** Tables against the windows, and in front of the bench at the back: middle, and which way the chairs stand. */
export const TABLES: { x: number; z: number; along: 'x' | 'z'; bench?: boolean }[] = [
  { x: -3.45, z: -3.9, along: 'z' }, { x: -3.45, z: -6.35, along: 'z' }, { x: -3.45, z: -8.8, along: 'z' }, { x: -3.45, z: -11.25, along: 'z' },
  { x: -2.7, z: -15.65, along: 'x', bench: true }, { x: -0.5, z: -15.65, along: 'x', bench: true }, { x: 2.5, z: -15.65, along: 'x', bench: true },
];
export const BARREL = { x: 3.15, z: -12.9, r: 0.42 };
export const WINDOWS = [-3.9, -6.35, -8.8, -11.25], WIN = { w: 1.75, y0: 0.95, y1: 3.75 };
/** Carved post with a screen beside the entrance. */
export const SCREEN = { x: -1.95, z: -2.1 };
/** What stands in the way: x0, z0, x1, z1. */
export const BLOCKS: [number, number, number, number][] = [
  ...TABLES.map((t): [number, number, number, number] => (t.bench ? [t.x - 0.42, t.z - 1.4, t.x + 0.42, t.z + 0.85] : [-W, t.z - 0.95, t.x + 0.42, t.z + 0.95])),
  [-W, -L, W, -L + 0.6], [-W, SCREEN.z - 0.1, SCREEN.x + 0.14, SCREEN.z + 0.1], [BARREL.x - 0.8, BARREL.z - 0.5, W, BARREL.z + 0.5],
];
/** The bar with its stools; the way behind it is closed. */
export const BAR_EDGE: XZ[] = [[W, -3.4], [2.2, -3.4], [1.2, -4.35], [0.45, -4.55], [0.45, -10.75], [1.2, -11.05], [1.2, -11.9], [1.9, -11.9], [1.9, -11.1], [W, -11.1]];
