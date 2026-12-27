// Groninger Museum island (Mendini, De Lucchi, Starck, Coop Himmelb(l)au, 1994) with the H.N. Werkmanbrug.
import type { Landmark } from './types';
import { brug } from './museum-brug';
import { oost } from './museum-oost';
import { plein } from './museum-plein';
import { toren } from './museum-toren';
import { west } from './museum-west';

export const landmarks: Landmark[] = [toren, west, oost, plein, brug];
