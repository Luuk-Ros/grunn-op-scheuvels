// Martinikerk: hallenschip met vijf dwarskappen, hoog koor met kooromgang, noordelijke sacristie. Maten uit BAG en AHN.
import { Kit, rect, type Opening, type P2, type P3 } from './kit';
import { sides, tube } from './parts';
import type { Landmark } from './types';

const BR = 0xb27e66, BD = 0x9d6e5a, ST = 0xc4b79c, WH = 0xefe9dc, SLATE = 0x4b5058, BAR = 0xd8d2c2;
/** Knik van de lichte vensters: niet alles brandt. */
const lit = (i: number): Opening['fill'] => (i % 3 === 1 ? 'glass' : 'window-lit');

function buttress(k: Kit, x: number, z: number, rot: number, h: number, out = 1.6, w = 1.1) {
  k.at(x, 0, z, rot, () => {
    k.box('brick', 0, -1, out * 0.5, w, h * 0.55 + 1, out, BD); k.box('brick', 0, h * 0.55, out * 0.32, w, h * 0.3, out * 0.64, BD);
    for (const [y, a, b] of [[h * 0.55, out, out * 0.64], [h * 0.85, out * 0.64, 0]] as [number, number, number][]) {
      const t = y + 0.9, q = w / 2 + 0.05;
      k.quad('snow', [-q, y, a + 0.05], [q, y, a + 0.05], [q, t, b], [-q, t, b]);
      k.tri('brick', [w / 2, y, a], [w / 2, y, b], [w / 2, t, b], BD); k.tri('brick', [-w / 2, y, b], [-w / 2, y, a], [-w / 2, t, b], BD);
    }
  });
}
const gothic = (x: number, y: number, w: number, h: number, i: number, cols = 3): Opening => ({ x, y, w, h, shape: 'pointed', depth: 0.55, fill: lit(i), bars: [cols, 6], barColor: BAR, barW: 0.09, tracery: true, frame: 0.16, frameColor: ST });

/** Topgevel van een dwarskap met witgepleisterde spaarnissen. */
function gable(k: Kit, w: number, eave: number, top: number, i: number, transept: boolean, north: boolean) {
  const o: Opening[] = [], n = (x: number, y: number, a: number, h: number): Opening => ({ x, y, w: a, h, shape: 'pointed', depth: 0.2, fill: 'blind', fillColor: WH, sill: false });
  if (transept) {
    for (const x of [-2.6, 0, 2.6]) o.push({ x, y: 7.6, w: 1.25, h: 4.4, shape: 'round', depth: 0.45, fill: lit(i + 2), bars: [2, 4], barColor: BAR, frame: 0.14, frameColor: ST });
    o.push({ x: 0, y: 13.2, w: 1.7, h: 1.7, shape: 'circle', depth: 0.4, frame: 0.2, frameColor: ST }, { x: 0, y: 0, w: 2.6, h: 4.4, shape: 'pointed', depth: 0.7, fill: 'door', fillColor: 0x4d2f22, frame: 0.35, frameColor: ST });
    o.push(n(0, 16, 1.7, 5.4), n(-2.0, 16, 1.4, 2.9), n(2.0, 16, 1.4, 2.9));
  } else {
    o.push(gothic(0, 3.6, 2.7, 10.6, i));
    o.push(n(0, 15.6, 1.35, 5.4), n(-1.75, 15.6, 1.2, 3.3), n(1.75, 15.6, 1.2, 3.3));
  }
  k.wall('brick', [[-w / 2, -1], [w / 2, -1], [w / 2, eave], [0, top], [-w / 2, eave]], o, north ? BD : BR);
  // achterkant en dekstenen met sneeuw
  k.tri('brick', [w / 2, eave, -0.5], [-w / 2, eave, -0.5], [0, top, -0.5], BD);
  for (const s of [-1, 1]) { const a: P3 = [s * (w / 2 + 0.1), eave - 0.1, -0.25], b: P3 = [0, top + 0.15, -0.25]; tube(k, 'stone', [a, b], 0.32, ST);
    const u = (p: P3): P3 => [p[0], p[1] + 0.33, p[2]]; tube(k, 'snow', [u(a), u(b)], 0.22); }
  k.box('stone', 0, 2.9, 0.06, w, 0.22, 0.3, ST, 0.06); k.box('stone', 0, top + 0.1, -0.25, 0.6, 0.9, 0.6, ST, 0.1);
}

export function buildMartinikerk(quality: 'low' | 'high') {
  const k = new Kit(quality), Z = 15.7, EV = 16.4;
  const cuts = [-35.4, -25.6, -15.6, -5.9, 3.7, 13.4], tops = [23.4, 23.9, 24, 23.7, 23.4];
  for (let i = 0; i < 5; i++) {
    const a = cuts[i], b = cuts[i + 1], c = (a + b) / 2, w = b - a, t = tops[i];
    k.at(c, 0, Z, 0, () => gable(k, w, EV, t, i, i === 4, false)); k.at(c, 0, -Z, Math.PI, () => gable(k, w, EV, t, i + 1, i === 4, true));
    k.at(c, EV, 0, Math.PI / 2, () => k.gableRoof(0, 0, 0, 2 * Z - 1.0, w, t - EV, SLATE, 0, 0.2));
    if (i) for (const s of [1, -1]) buttress(k, a, s * Z, s > 0 ? 0 : Math.PI, 15.5, 1.9, 1.3);
  }
  // langskap over het middenschip
  k.gableRoof(-11, 16.6, 0, 48.6, 16, 7.6, SLATE, 0, 0.2);
  // westgevel met lage beuken naast de toren, oostwand van het schip
  k.at(-35.4, 0, 0, -Math.PI / 2, () => k.wall('brick', [[-Z, -1], [Z, -1], [Z, EV], [8, EV], [0, 23.8], [-8, EV], [-Z, EV]], [gothic(-11.8, 4, 2.4, 9, 1), gothic(11.8, 4, 2.4, 9, 0)], BR));
  k.at(13.4, 0, 0, Math.PI / 2, () => k.wall('brick', [[-Z, -1], [Z, -1], [Z, EV], [8, EV], [0, 24], [-8, EV], [-Z, EV]], [], BD));

  // kooromgang: buitenwanden 12,6 m, lessenaarsdak tot 18 m tegen de lichtbeuk
  const out: P2[] = [[13.4, 12.2], [33.6, 12.2], [39.7, 9.7], [43.4, 5.3], [44.6, -0.5], [42.9, -6.2], [39.2, -10.4], [33.6, -12.2], [13.4, -12.2]];
  const inn: P2[] = [[13.4, 6.6], [33.2, 6.6], [36.2, 5.2], [38.1, 2.9], [38.7, -0.2], [38.0, -3.3], [35.9, -5.5], [33.2, -6.6], [13.4, -6.6]];
  for (let i = 0; i < out.length - 1; i++) {
    const p = out[i], q = out[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]), rot = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
    const long = i === 0 || i === out.length - 2;
    k.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, rot, () => {
      const o: Opening[] = [];
      if (i === 0) { for (let j = 0; j < 4; j++) o.push(j === 2 ? gothic((j - 1.5) * 5.05, 6.4, 2.9, 5.2, j) : gothic((j - 1.5) * 5.05, 3.0, 2.9, 8.6, j)); o.push({ x: 0.5 * 5.05, y: 0, w: 1.7, h: 4.0, shape: 'pointed', depth: 0.6, fill: 'door', fillColor: 0x4d2f22, frame: 0.45, frameColor: ST }); }
      else if (!long) o.push(gothic(0, 3.0, 3.0, 8.6, i));
      k.wall('brick', [[-len / 2, -1], [len / 2, -1], [len / 2, 12.8], [-len / 2, 12.8]], o, long && i ? BD : BR); k.box('stone', 0, 12.6, 0.1, len + 0.2, 0.35, 0.4, ST);
      k.box('stone', 0, 2.3, 0.05, len, 0.2, 0.25, ST, 0.05);
    });
    const a = inn[i], b = inn[i + 1]; k.roofFace([[p[0], 12.9, p[1]], [q[0], 12.9, q[1]], [b[0], 18.2, b[1]], [a[0], 18.2, a[1]]], SLATE, 0.2, 0.3);
    if (!long || i === 0) { const pr = out[i - 1] ?? [p[0] - 1, p[1]], ax = Math.atan2(-(q[1] - pr[1]), q[0] - pr[0]); if (i) buttress(k, p[0], p[1], ax, 12, 1.5); }
    // lichtbeuk
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    k.at((a[0] + b[0]) / 2, 17.6, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
      const o = long ? [0, 1, 2, 3].map(j => gothic((j - 1.5) * 4.9, 1.6, 2.1, 5.6, j + i)) : [gothic(0, 1.6, 1.8, 5.6, i)];
      k.rectWall('brick', L, 8.6, o, BR); k.box('stone', 0, 8.3, 0.12, L + 0.2, 0.45, 0.45, ST);
      if (long) for (const x of [-9.8, -4.9, 0, 4.9]) k.box('brick', x, 0, 0.2, 0.7, 7.6, 0.4, BD, 0.1); });
    const R: P3 = [33, 34.2, 0];
    if (long) { const w0: P3 = [13.4, 34.2, 0]; k.roofFace(i === 0 ? [[a[0], 26.3, a[1]], [b[0], 26.3, b[1]], R, w0] : [[a[0], 26.3, a[1]], [b[0], 26.3, b[1]], w0, R], SLATE, 0.22, 0.3); }
    else k.roofFace([[a[0], 26.3, a[1]], [b[0], 26.3, b[1]], R], SLATE, 0.2, 0.2);
  }
  for (const x of [18.45, 23.5, 28.55]) buttress(k, x, 12.2, 0, 12, 1.5);
  // westelijke topgevel van het koor boven het schip
  k.at(13.4, 0, 0, -Math.PI / 2, () => k.wall('brick', [[-6.6, 16], [6.6, 16], [6.6, 26.3], [0, 34.2], [-6.6, 26.3]], [{ x: 0, y: 26.5, w: 1.1, h: 3, shape: 'pointed', fill: 'louvre' }], BR));
  k.lathe('metal', 33, 0, [[0.12, 34], [0.12, 35.4], [0.35, 35.8], [0.1, 36.2], [0.05, 38.6]], 7, 0x35393c); k.lathe('metal', 33, 0, [[0, 38.4], [0.22, 38.7], [0, 39]], 6, 0xf0bd3e);
  // dakkapelletjes
  for (const [x, y, z, r] of [[18, 28.6, 5.1, 0], [29, 28.6, 5.1, 0], [20, 15.0, 10.4, 0], [31, 15.0, 10.4, 0], [23, 28.6, -5.1, Math.PI]] as [number, number, number, number][]) k.at(x, y, z, r, () => { k.box('plain', 0, 0, 0, 0.9, 1.1, 1.4, 0x3c4248); k.box('window-lit', 0, 0.3, 0.71, 0.5, 0.6, 0.02); k.at(0, 1.1, 0, Math.PI / 2, () => k.gableRoof(0, 0, 0, 1.6, 1.0, 0.6, SLATE, 0.1, 0.08)); });

  // sacristie en librije aan de noordkant
  k.at(23.7, 0, -16.6, 0, () => {
    sides(k, rect(0, 0, 22.6, 8.8), 0, (len, f) => { const o: Opening[] = [];
      if (f !== 0) { const n = f === 2 ? 5 : 2; for (let j = 0; j < n; j++) for (const y of [2.2, 7.6]) o.push({ x: (j - (n - 1) / 2) * (len / (n + 0.2)), y, w: 1.5, h: 2.9, depth: 0.25, fill: (j + y) % 2 < 1 ? 'window-lit' : 'glass', bars: [2, 4], barColor: WH }); }
      k.wall('brick', [[-len / 2, -1], [len / 2, -1], [len / 2, 12.8], [-len / 2, 12.8]], o, BR); k.box('stone', 0, 12.6, 0.1, len + 0.2, 0.3, 0.4, ST); });
    k.hipRoof(0, 12.9, 0, 22.6, 8.8, 6, 17, SLATE, 0.25, 0.2);
  });
  // lage kosterij tegen de zuidwesthoek
  k.at(-25, 0, 18.4, 0, () => { k.at(0, 0, 2.5, 0, () => k.wall('brick', [[-7.4, -1], [7.4, -1], [7.4, 4], [-7.4, 4]], [-5, -1.7, 1.7, 5].map((x, i): Opening => ({ x, y: 1, w: 1.3, h: 2.1, fill: i % 2 ? 'glass' : 'window-lit', bars: [2, 3], barColor: WH })), BR));
    for (const s of [-1, 1]) k.at(s * 7.4, 0, 0, s * Math.PI / 2, () => k.wall('brick', [[-2.6, -1], [2.6, -1], [2.6, s > 0 ? 7 : 4], [-2.6, s > 0 ? 4 : 7]], [], BR));
    k.roofFace([[-7.6, 3.9, 2.8], [7.6, 3.9, 2.8], [7.6, 7.2, -2.6], [-7.6, 7.2, -2.6]], 0x7c4a3a, 0.16); });
  return k.finish('martinikerk');
}
export const martinikerk: Landmark = { id: 'martinikerk', name: 'Martinikerk', replaces: ['0014100010953153'], position: [425, 6.4, -280.3], rotationY: 0.3543, build: ({ quality }) => buildMartinikerk(quality) };
