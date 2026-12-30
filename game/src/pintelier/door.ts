// Where the door of De Pintelier is on the map, and where the pub itself is kept. Small and separate, because the game always needs it.
import type { XZ } from '../contract';

/** The end wall on the Uurwerkersplein: `n` points out on to the square. The door is behind the terrace, under the awning. */
const n: XZ = [-0.3675, -0.93], at: XZ = [-53.74, -174.16], along: XZ = [-n[1], n[0]];
export const DOOR = {
  /** Height of the terrace. */ y: 4.56,
  /** On the map. */ at, /** where you come out */ out: [at[0] + n[0] * 1.7, at[1] + n[1] * 1.7] as XZ, /** heading away from the door */ away: Math.atan2(-n[0], -n[1]),
  /** Close to the door, and walking towards it: people who pass by stay outside. */
  reached(x: number, y: number, z: number, heading: number) {
    const dx = x - at[0], dz = z - at[1], off = dx * n[0] + dz * n[1], side = dx * along[0] + dz * along[1];
    return off > -0.3 && off < 0.95 && Math.abs(side) < 0.8 && y > 3.9 && y < 6 && Math.sin(heading) * n[0] + Math.cos(heading) * n[1] > 0.35;
  },
};
