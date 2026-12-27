// Groningse spullen onderweg: suikerbieten op de slee en uitgehold als Sint-Maartenlicht.
import * as THREE from 'three';
import { Kit, type Mat, type V3 } from './props-kit';

const WOOD: Mat = { c: '#7a5230', r: 0.8, p: 'wood', s: false };
/** Suikerbiet van een centimeter of 28, met de stompjes van het loof; `glow` = uitgehold met een lichtje erin en een gezicht aan de kant van +z. */
function beet(k: Kit, p: V3, turn: V3, size: number, glow = 0) {
  k.at(...p, () => {
    const c: Mat = { c: glow ? '#c98a3e' : '#c3ad86', r: 0.85, e: glow, s: false };
    k.lathe([[0.001, -0.17], [0.012, -0.12], [0.04, -0.06], [0.075, 0], [0.088, 0.045], [0.078, 0.085], [0.045, 0.105], [0.001, 0.108]], 0, 0, 0, c, glow ? 14 : 9);
    for (let i = 0; i < 4; i++) { const a = i * 1.57; k.rod([Math.cos(a) * 0.02, 0.1, Math.sin(a) * 0.02], [Math.cos(a) * 0.045, 0.15, Math.sin(a) * 0.045], 0.008, { c: '#6f8d47', r: 0.8, s: false }, 4); }
    if (!glow) return;
    const G: Mat = { c: '#ffd27a', r: 0.4, e: 5, s: false }; for (const q of [-1, 1]) k.box(0.032, 0.032, 0.03, q * 0.034, 0.05, 0.076, G, { rz: 0.78 }); k.box(0.074, 0.018, 0.03, 0, -0.004, 0.066, G);
  }, ...turn, size);
}
let light: THREE.BufferGeometry | undefined, sled: THREE.BufferGeometry | undefined;
/** Bietenlicht aan een stok, voor aan de keukenstoel van een kind (zelfde assen als de stoel). */
export function beetLightGeometry() {
  if (light) return light; const k = new Kit(1, 9);
  k.rod([0.19, 0.7, 0.03], [0.2, 1.12, -0.42], 0.011, WOOD, 6, true); k.rod([0.2, 1.12, -0.42], [0.2, 0.93, -0.42], 0.0025, WOOD, 3); beet(k, [0.2, 0.82, -0.42], [0, -2.5, 0], 1.25, 0.32); return (light = k.build());
}
/** Slee met een kist suikerbieten en een melkbus; wijst naar -z, het touw eindigt op heuphoogte bij z = -1,45. */
export function beetSledGeometry() {
  if (sled) return sled; const k = new Kit(1, 4), W: Mat = { c: '#8d6138', r: 0.75, p: 'wood' }, R: Mat = { c: '#1f6a48', r: 0.55, p: 'paint' }, C: Mat = { c: '#b08a58', r: 0.85, p: 'wood', s: false };
  for (const s of [-0.22, 0.22]) { k.tube([[s, 0.03, 0.62], [s, 0.03, -0.4], [s, 0.08, -0.58], [s, 0.24, -0.7], [s, 0.36, -0.66], [s, 0.36, -0.58]], 0.02, R, { steps: 18, sides: 6 }); for (const z of [-0.3, 0.12, 0.5]) k.rod([s, 0.03, z], [s, 0.24, z], 0.015, R); }
  for (const x of [-0.18, -0.06, 0.06, 0.18]) k.box(0.1, 0.022, 1.08, x, 0.25, 0.1, W); k.rod([-0.22, 0.35, -0.6], [0.22, 0.35, -0.6], 0.014, R);
  for (const y of [0.31, 0.41, 0.51]) { for (const z of [0, 0.62]) k.box(0.52, 0.078, 0.018, 0, y, z, C); for (const x of [-0.26, 0.26]) k.box(0.018, 0.078, 0.62, x, y, 0.31, C); }
  for (let i = 0; i < 22; i++) { const x = -0.17 + (i % 4) * 0.113, z = 0.09 + (Math.floor(i / 4) % 4) * 0.145; beet(k, [x + (k.rand() - 0.5) * 0.05, 0.5 + Math.floor(i / 16) * 0.085 + k.rand() * 0.03, z], [1.2 + k.rand() * 0.9, k.rand() * 6.3, 0], 0.8 + k.rand() * 0.3); }
  k.lathe([[0.1, 0], [0.108, 0.02], [0.108, 0.25], [0.06, 0.32], [0.06, 0.36], [0.076, 0.365], [0.076, 0.39], [0.001, 0.4]], 0, 0.262, -0.22, { c: '#8b939b', r: 0.4, m: 0.75 }, 14); k.rod([0, 0.35, -0.6], [0.05, 0.86, -1.45], 0.006, { c: '#c9bfa6', r: 0.9 }); return (sled = k.build());
}
