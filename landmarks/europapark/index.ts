import type { Landmark } from '../centrum/types';
import { leyhoeve } from './leyhoeve';
import { driehoek, masten, trappen } from './omgeving';
import { spoor } from './spoor';
import { stadion } from './stadion';
import { station, trein } from './station';
import { torens } from './torens';
export type { Landmark } from '../centrum/types';
export const landmarks: Landmark[] = [stadion, ...torens, trappen, masten, driehoek, leyhoeve, station, trein, ...spoor];
