import type { Landmark } from '../centrum/types';
import { stadion } from './stadion';
import { torens } from './torens';
export type { Landmark } from '../centrum/types';
export const landmarks: Landmark[] = [stadion, ...torens];
