// De Stoker en De Brander (Claus en Kaan, 2010-2011): twee slanke woontorens in lichte baksteen, met hun voeten in het Winschoterdiep.
import { Kit, rng, type P2 } from '../centrum/kit';
import { sides } from '../centrum/parts';
import type { Landmark } from '../centrum/types';

type XZ = [number, number];
const STEEN = 0xd8c39a, KOZIJN = 0x5a4c3c;
/** De omtrek komt uit de BAG, de hoogte uit AHN. voet = hoogte van de grond, top = dakrand (NAP). */
function toren(id: string, name: string, pand: string, plan: XZ[], voet: number, top: number, seed: number): Landmark {
  const area = plan.reduce((s, a, i) => { const b = plan[(i + 1) % plan.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), p = area < 0 ? plan : [...plan].reverse();
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length, y0 = 0.2, H = top - y0;
  return {
    id, name, replaces: [pand], position: [cx, y0, cz], rotationY: 0, colliders: [{ outer: p, y0: y0 - 1, y1: top }],
    build({ quality }) {
      const k = new Kit(quality), r = rng(seed), q = p.map(([x, z]): P2 => [x - cx, z - cz]), base = voet - y0 + 3.8, n = 23, fh = (H - base - 1.4) / n;
      k.loft('brick', [{ y: 0, pts: q }, { y: H, pts: q }], STEEN); k.cap('snow', q, H - 0.5);
      sides(k, q, 0, (len) => {
        if (len < 3) return;
        const m = Math.max(1, Math.round((len - 1) / 3.1)), w = (len - 1) / m;
        for (let f = 0; f <= n; f++) k.box('plain', 0, base + f * fh - 0.16, 0.06, len, 0.32, 0.22, 0xe3d3ae, f % 4 === 0 ? 0.05 : 0);
        for (let f = 0; f < n; f++) for (let i = 0; i < m; i++) { const x = -len / 2 + 0.5 + (i + 0.5) * w, y = base + f * fh + 0.55, h = fh - 1.05, mat = r() < 0.42 ? 'window-lit' : 'glass';
          k.quad('plain', [x - w * 0.4, y - 0.08, 0.04], [x + w * 0.4, y - 0.08, 0.04], [x + w * 0.4, y + h + 0.08, 0.04], [x - w * 0.4, y + h + 0.08, 0.04], KOZIJN);
          for (const s of [-1, 1]) k.quad(mat, [x + s * w * 0.19 - w * 0.17, y, 0.08], [x + s * w * 0.19 + w * 0.17, y, 0.08], [x + s * w * 0.19 + w * 0.17, y + h, 0.08], [x + s * w * 0.19 - w * 0.17, y + h, 0.08]); }
        const g = Math.max(1, Math.round(len / 4)); for (let i = 0; i < g; i++) { const x = -len / 2 + (i + 0.5) * len / g; k.quad(r() < 0.7 ? 'window-lit' : 'glass', [x - 1.5, voet - y0 + 0.4, 0.05], [x + 1.5, voet - y0 + 0.4, 0.05], [x + 1.5, base - 0.7, 0.05], [x - 1.5, base - 0.7, 0.05]); }
        k.box('plain', 0, H, -0.15, len, 0.2, 0.4, 0xe3d3ae, 0.1);
      });
      return k.finish(id);
    },
  };
}
export const torens: Landmark[] = [
  toren('stoker', 'De Stoker', '0014100010940730', [[1927.44, 1331.98], [1936.37, 1318.86], [1917.23, 1303.16], [1906.6, 1297.18], [1896.89, 1311.43], [1911.59, 1322.49], [1916.17, 1325.99]], 6.9, 81.4, 10),
  toren('brander', 'De Brander', '0014100010982616', [[1975.91, 1330.28], [1988.58, 1329.84], [2012.48, 1326.04], [2011.08, 1310.38], [1986.35, 1310.39], [1974.33, 1312.51]], 5.0, 81.3, 11),
];
