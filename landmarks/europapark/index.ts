import type { Landmark } from '../centrum/types';
import { leyhoeve } from './leyhoeve';
import { driehoek, masten, trappen } from './omgeving';
import { stadion } from './stadion';
import { torens } from './torens';
export type { Landmark } from '../centrum/types';
export const landmarks: Landmark[] = [stadion, ...torens, trappen, masten, driehoek, leyhoeve];
