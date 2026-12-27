import * as THREE from 'three';
import type { Quality } from './quality';
import { InstanceLod, Kit, createHalos, propMaterial, type LodLevel, type Mat, type Pool } from './props-kit';

export interface LampSpot { x: number; y: number; z: number; rot?: number; /** hoogte van het licht boven y, voor een lantaarn die ergens aan hangt: wel gloed, geen mast */ head?: number; /** kap de lichtvlek af bij een rand: d meter in richting (x,z) */ edge?: Pool['edge'] }
const GREEN: Mat = { c: '#16291f', r: 0.48, m: 0.25, p: 'paint' }, GLASS: Mat = { c: '#b9ab8c', r: 0.3, e: 1, p: 'glass', s: false };

/** Gietijzeren gracht-lantaarn: achtkantige voet, slanke geribde schacht, zeskantige kap; 4,15 m hoog. */
export function lampGeometry(detail = 1) {
  const k = new Kit(detail, 3), f = k.fine, n = f ? 14 : 6;
  k.lathe([[0.2, -0.1], [0.2, 0.1], [0.165, 0.13], [0.165, 0.5], [0.185, 0.53], [0.185, 0.58], [0.12, 0.66]], 0, 0, 0, GREEN, 8, { hard: f, rot: Math.PI / 8 });
  k.lathe([[0.12, 0.66], [0.078, 0.76], [0.07, 0.9], [0.092, 0.93], [0.092, 0.98], [0.062, 1.02], [0.048, 2.5], [0.044, 2.9], [0.07, 2.93], [0.07, 2.98], [0.045, 3.02], [0.04, 3.2], [0.085, 3.27], [0.085, 3.3]], 0, 0, 0, GREEN, n);
  if (f) {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.tube([[Math.sin(a) * 0.062, 1.03, Math.cos(a) * 0.062], [Math.sin(a) * 0.045, 2.88, Math.cos(a) * 0.045]], 0.009, GREEN, { sides: 3 }); }
    // Dwarsstang voor de ladder van de lantaarnopsteker, met bolletjes.
    k.rod([-0.3, 3.08, 0], [0.3, 3.08, 0], 0.013, GREEN, 6); for (const s of [-1, 1]) k.lathe([[0.001, -0.026], [0.02, -0.018], [0.026, 0], [0.02, 0.018], [0.001, 0.026]], s * 0.31, 3.08, 0, GREEN, 8);
    k.box(0.12, 0.2, 0.012, 0, 0.32, 0.158, { ...GREEN, c: '#20382b' });
  }
  // Kap: onder smal, boven breed; zes ruiten met roeden.
  const P = (r: number, y: number, i: number): [number, number, number] => { const a = (i / 6) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  k.lathe([[0.03, 3.28], [0.135, 3.31], [0.135, 3.345]], 0, 0, 0, GREEN, 6, { hard: true });
  for (let i = 0; i < 6; i++) {
    const a = P(0.122, 3.345, i), b = P(0.122, 3.345, i + 1), c = P(0.205, 3.82, i), d = P(0.205, 3.82, i + 1);
    k.grid(1, 1, (u, v) => [0, 1, 2].map((q) => (a[q] * (1 - u) + b[q] * u) * (1 - v) + (c[q] * (1 - u) + d[q] * u) * v) as [number, number, number], GLASS);
    k.rod(P(0.125, 3.34, i), P(0.209, 3.83, i), f ? 0.011 : 0.014, GREEN, 4); if (f) k.rod(P(0.183, 3.67, i), P(0.183, 3.67, i + 1), 0.006, GREEN, 3);
  }
  k.lathe([[0.2, 3.8], [0.245, 3.815], [0.245, 3.85], [0.215, 3.87], [0.1, 3.99], [0.1, 4.03], [0.115, 4.04], [0.075, 4.09], [0.02, 4.12]], 0, 0, 0, GREEN, 6, { hard: true });
  if (f) k.lathe([[0.012, 4.1], [0.012, 4.17], [0.028, 4.19], [0.012, 4.22], [0.001, 4.26]], 0, 0, 0, GREEN, 8);
  // Dikke muts sneeuw, iets scheef gewaaid.
  k.grid(f ? 18 : 6, f ? 6 : 2, (u, v) => { const a = u * Math.PI * 2, w = 1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7), r = Math.max(0.03, 0.25 * Math.pow(1 - v, 0.6)) * w; return [Math.sin(a) * r + 0.012 * v, 3.835 + 0.235 * Math.pow(v, 0.62) + 0.035 * Math.min(1, v * 6) + 0.01 * Math.sin(a * 2), Math.cos(a) * r]; }, { c: '#eef2f8', p: 'snow' }, { closeU: true });
  return k.build();
}

/** Voor in de verte: dezelfde omtrek in een fractie van de driehoeken. */
function distantLamp() {
  const k = new Kit(0.2, 3); k.lathe([[0.19, -0.1], [0.165, 0.5], [0.075, 0.76], [0.045, 2.9], [0.045, 3.25], [0.13, 3.34]], 0, 0, 0, GREEN, 4);
  k.lathe([[0.125, 3.34], [0.205, 3.82]], 0, 0, 0, GLASS, 6, { hard: true }); k.lathe([[0.245, 3.82], [0.23, 3.93], [0.1, 4.08], [0.02, 4.16]], 0, 0, 0, { c: '#eef2f8', p: 'snow' }, 6);
  return k.build();
}

export interface LampField { object: THREE.Object3D; update(dt: number, focus: THREE.Vector3): void; setQuality(q: Quality): void }
/** Lantaarns met gloed. Hun licht op straat en gevels zit in de lichtkaart van de stad (city-light.ts). */
export function createLamps(list: LampSpot[], quality: Quality): LampField {
  const object = new THREE.Group(); object.name = 'lantaarns'; const m = propMaterial();
  const lv: LodLevel[] = [{ geometry: lampGeometry(1), material: m, from: 0, to: 0, cast: true }, { geometry: lampGeometry(0.2), material: m, from: 0, to: 0, cast: false }, { geometry: distantLamp(), material: m, from: 0, to: 0, cast: false }];
  const lod = new InstanceLod(list.filter((l) => l.head === undefined).map((l, i) => ({ ...l, rot: l.rot ?? (i * 2.4) % 6.28 })), () => 0, [lv], 5); object.add(lod.object);
  object.add(createHalos(list.map((l) => ({ x: l.x, y: l.y + (l.head ?? 3.62), z: l.z, size: 1.5, power: 0.34 }))));
  const setQuality = (q: Quality) => { lv[0].to = lv[1].from = q.name === 'high' ? 32 : q.name === 'medium' ? 20 : 10; lv[1].to = lv[2].from = q.name === 'low' ? 40 : 75; lv[2].to = q.name === 'low' ? 160 : 420; lod.refresh(); };
  setQuality(quality); return { object, update: (_dt, focus) => { lod.update(focus); }, setQuality };
}
