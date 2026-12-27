// Finds the other parts of the project, as far as they exist.
import type { Landmark, LookModule } from './contract';
import { placeholder } from './placeholder';

export async function loadParts(): Promise<{ look: LookModule; landmarks: Landmark[] }> {
  const looks = import.meta.glob<LookModule>('../../look/index.ts');
  const sets = import.meta.glob<{ landmarks: Landmark[] }>('../../landmarks/*/index.ts');
  const landmarks = Promise.all(Object.entries(sets).map(async ([path, load]) => {
    try { return (await load()).landmarks; } catch (e) { console.error(`landmarks uit ${path} niet geladen`, e); return []; }
  }));
  let look: LookModule = placeholder;
  const load = Object.values(looks)[0];
  if (load) try { look = { ...placeholder, ...(await load()) }; } catch (e) { console.error('look niet geladen', e); }
  return { look, landmarks: (await landmarks).flat() };
}
