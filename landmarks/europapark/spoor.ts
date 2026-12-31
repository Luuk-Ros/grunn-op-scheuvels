// Het spoor van de Hereweg tot voorbij het station: vier sporen met bovenleiding, in stukken zodat wat ver weg is niet getekend wordt.
// Ligging uit de BGT. De portalen staan om de 60 m, zoals op de luchtfoto bij het station; verderop is dat een aanname.
import { Kit, type P3 } from '../centrum/kit';
import { tube } from '../centrum/parts';
import type { Landmark } from '../centrum/types';
import { SPOREN } from './station-data';

type XZ = [number, number];
export const O: XZ = [1548, 1330], U: XZ = [0.79005, 0.61304], N: XZ = [-U[1], U[0]];
/** s langs het spoor naar het zuidoosten, n dwars erop naar de Helperzoom. */
export const punt = (s: number, n: number): XZ => [O[0] + U[0] * s + N[0] * n, O[1] + U[1] * s + N[1] * n];
const langs = (x: number, z: number): XZ => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const STAAF = 0x4a4038, KOP = 0xb9bdc0, BED = 0x6d675f, MAST = 0xc3c8c9, DRAAD = 0x23262a;
export const KOPHOOGTE = 0.4;                                              // spoorstaaf boven de grond

interface Portaal { a: XZ; b: XZ; y: number }
/** Loop over het langste spoor en meet om de 60 m hoe breed de bundel daar is. */
const portalen: Portaal[] = (() => {
  const lijnen = SPOREN.flatMap((l) => l.slice(1).map((q, i) => [l[i], q] as const)), as = [...SPOREN].sort((a, b) => lengte(b) - lengte(a))[0], uit: Portaal[] = [];
  const dekt = (x: number, z: number, nx: number, nz: number) => lijnen.flatMap(([p, q]) => {
    const dx = q[0] - p[0], dz = q[1] - p[1], det = nx * dz - nz * dx; if (Math.abs(det) < 1e-6) return [];
    const t = ((p[0] - x) * dz - (p[1] - z) * dx) / det, v = ((p[0] - x) * nz - (p[1] - z) * nx) / det; return v >= 0 && v <= 1 && Math.abs(t) < 24 ? [t] : [];
  });
  // Bij het station liggen de portalen vast op s = 12,8 en 72,8; vandaar tel ik beide kanten op.
  const afstand = (d: number) => { let r = d; for (let i = 1; i < as.length; i++) { const a = as[i - 1], b = as[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (r <= l) return { x: a[0] + ((b[0] - a[0]) * r) / l, z: a[1] + ((b[1] - a[1]) * r) / l, y: a[2] + ((b[2] - a[2]) * r) / l, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; r -= l; } return null; };
  let nul = 0; for (let d = 0, best = 1e9; d < lengte(as); d += 1) { const p = afstand(d)!, e = Math.abs(langs(p.x, p.z)[0] - 12.8); if (e < best) { best = e; nul = d; } }
  for (let d = nul % 60; d < lengte(as); d += 60) {
    const p = afstand(d); if (!p) continue; const t = dekt(p.x, p.z, p.nx, p.nz); if (!t.length) continue;
    const s = langs(p.x, p.z)[0], bij = s > -90 && s < 141, m0 = Math.min(...t) - (bij ? 5 : 3), m1 = Math.max(...t) + (bij ? 6 : 3);
    uit.push({ a: [p.x + p.nx * m0, p.z + p.nz * m0], b: [p.x + p.nx * m1, p.z + p.nz * m1], y: p.y });
  }
  return uit;
})();
function lengte(l: [number, number, number][]) { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; }

const GRENS = [655, 1010, 1365, 1740, 2085];
export const spoor: Landmark[] = GRENS.slice(1).map((x1, deel) => {
  const x0 = GRENS[deel], mid = (x: number) => x >= x0 && x < x1, stukken = SPOREN.flatMap((l) => l.slice(1).map((q, i) => [l[i], q] as const)).filter(([p, q]) => mid((p[0] + q[0]) / 2)), hier = portalen.filter((p) => mid((p.a[0] + p.b[0]) / 2));
  const C: XZ = [(x0 + x1) / 2, stukken.reduce((s, [p]) => s + p[1], 0) / Math.max(1, stukken.length)];
  return {
    id: `spoor-${deel + 1}`, name: 'Spoor', replaces: [], position: [C[0], 0, C[1]], rotationY: 0,
    colliders: hier.flatMap((p) => [p.a, p.b].map(([x, z]) => ({ outer: [[x - 0.2, z + 0.2], [x + 0.2, z + 0.2], [x + 0.2, z - 0.2], [x - 0.2, z - 0.2]] as XZ[], y0: p.y - 3, y1: p.y + 8 }))),
    build({ quality }) {
      const k = new Kit(quality), hi = quality === 'high';
      for (const [p, q] of stukken) {
        const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, bij = Math.abs(langs((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)[0]) < 150;
        const at = (e: readonly number[], d: number, h: number): P3 => [e[0] + nx * d - C[0], e[2] + h, e[1] + nz * d - C[1]];
        const strook = (m: 'plain' | 'snow' | 'metal', d0: number, h0: number, d1: number, h1: number, c?: number) => k.quad(m, at(p, d1, h1), at(q, d1, h1), at(q, d0, h0), at(p, d0, h0), c);
        strook('plain', -1.5, 0.2, 1.5, 0.2, BED); strook('snow', -2.3, -0.25, -1.5, 0.2); strook('snow', 1.5, 0.2, 2.3, -0.25); strook('snow', -0.42, 0.25, 0.42, 0.25);
        for (const r of [-0.75, 0.75]) { strook('metal', r - 0.036, KOPHOOGTE, r + 0.036, KOPHOOGTE, KOP); strook('plain', r - 0.075, 0.2, r - 0.036, KOPHOOGTE, STAAF); strook('plain', r + 0.036, KOPHOOGTE, r + 0.075, 0.2, STAAF); }
        // Dwarsliggers alleen bij het station: daar kijk je er van het perron op neer.
        if (hi && bij) for (let i = 0; i < l / 0.65; i++) { const f = (i * 0.65) / l, m = [p[0] + dx * f, p[1] + dz * f, p[2] + (q[2] - p[2]) * f], v = [m[0] + (dx / l) * 0.25, m[1] + (dz / l) * 0.25, m[2]]; k.quad('plain', at(m, 1.28, 0.23), at(v, 1.28, 0.23), at(v, -1.28, 0.23), at(m, -1.28, 0.23), 0x9b978e); }
        tube(k, 'plain', [at(p, 0, 5.9), at(q, 0, 5.9)], 0.011, DRAAD); if (hi) tube(k, 'plain', [at(p, 0, 7.05), at(q, 0, 7.05)], 0.011, DRAAD);
      }
      for (const { a, b, y } of hier) {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        k.at(a[0] - C[0], y, a[1] - C[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => { // x loopt van mast naar mast
          for (const x of [0, l]) k.box('metal', x, -1.5, 0, 0.26, 9.3, 0.26, MAST, 0.06);
          for (const h of [6.95, 7.6]) k.box('metal', l / 2, h, 0, l, 0.13, 0.22, MAST, h > 7 ? 0.05 : 0);
          const n = Math.round(l / (hi ? 1.2 : 2.4)); for (let i = 0; i < n; i++) { const x = (i * l) / n, e = ((i + 1) * l) / n; tube(k, 'metal', [[x, i % 2 ? 7.6 : 7.05, 0], [e, i % 2 ? 7.05 : 7.6, 0]], 0.035, MAST); }
        });
      }
      return k.finish(`spoor-${deel + 1}`);
    },
  };
});
