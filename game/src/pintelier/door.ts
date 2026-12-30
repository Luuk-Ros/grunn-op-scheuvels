// Where the doors of De Pintelier are on the map. Small and separate, because the game always needs them.
import type { XZ } from '../contract';
import type { Door } from '../indoors';

/** `n` points out of the wall; `deep` is how far in front of the wall the door begins to work. */
const door = (y: number, at: XZ, n: XZ, deep: number, half: number, straight: number): Door => ({
  y, at, out: [at[0] + n[0] * (deep + 0.75), at[1] + n[1] * (deep + 0.75)], away: Math.atan2(-n[0], -n[1]),
  // Only for someone walking towards it: people who pass by stay outside.
  reached(x, height, z, heading) {
    const dx = x - at[0], dz = z - at[1], off = dx * n[0] + dz * n[1], side = dz * n[0] - dx * n[1];
    return off > -0.3 && off < deep && Math.abs(side) < half && Math.abs(height - y) < 1 && Math.sin(heading) * n[0] + Math.cos(heading) * n[1] > straight;
  },
});
/** On the Uurwerkersplein, behind the terrace and under the awning. */
export const TERRACE = door(4.56, [-53.74, -174.16], [-0.3675, -0.93], 0.95, 0.8, 0.35);
/** In the lane, round the corner of the gable: up the doorstep between the lanterns. */
export const LANE = door(4.42, [-45.23, -167.04], [0.9162, -0.4007], 1.45, 1.2, 0.4);
export const DOORS = [TERRACE, LANE];
