// Where the front door of the museum is on the map. Small and separate, because the game always needs it.
import type { XZ } from '../contract';

/** Axis of the entrance on the museum island: u runs away from the footbridge, v across. */
const RY = 0.083, C = Math.cos(RY), S = Math.sin(RY), AXIS = -2.15;
export const onIsland = (u: number, v: number): XZ => [240 + u * C + v * S, 530 - u * S + v * C];
export const DOOR = {
  /** Height of the forecourt. */ y: 4.5,
  /** On the map. */ at: onIsland(6.4, AXIS), /** where you come out */ out: onIsland(5.0, AXIS), /** heading away from the door */ away: Math.atan2(C, -S),
  /** Inside the porch, close to the doors. */
  reached(x: number, y: number, z: number) { const dx = x - 240, dz = z - 530, u = dx * C - dz * S, v = dx * S + dz * C; return u > 7.25 && u < 8.6 && Math.abs(v - AXIS) < 1.7 && y > 3.8 && y < 6; },
};
