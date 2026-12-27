import type { Landmark } from './types';
import { landmarks as bruggen } from './bruggen';
import { landmarks as museum } from './museum';
import { landmarks as noorderhaven } from './noorderhaven';
import { landmarks as pakhuizen } from './pakhuizen';
import { landmarks as station } from './station';

export type { Landmark } from './types';

export const landmarks: Landmark[] = [...museum, ...station, ...pakhuizen, ...noorderhaven, ...bruggen];
