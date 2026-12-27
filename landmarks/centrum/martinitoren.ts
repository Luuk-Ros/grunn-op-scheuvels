// Martinitoren, d'Olle Grieze. Geledingen naar AHN-hoogtes: 14 / 40 / 57 / 70 / 78 / 84, haan (paard) op 96,8 m.
import { Kit, ngon, rect, type Opening, type P2, type P3 } from './kit';
import { arcade, balustrade, clock, cornice, pinnacle, sides, tube } from './parts';
import type { Landmark } from './types';

const ST = 0x9a9180, SD = 0x7c7466, SL = 0xaea591, CU = 0x86b8a4, CD = 0x5f907f, WH = 0xdde4db, GOLD = 0xf0bd3e, BR = 0xb07b64, BRD = 0x916251;
const sq = (r: number) => (g = 0) => rect(0, 0, 2 * (r + g), 2 * (r + g));
const oc = (r: number) => (g = 0) => ngon(8, r + g);

/** Geleding met drie hoge spitsboognissen per zijde; de middelste heeft een galmgat of venster. */
function squareTier(k: Kit, r: number, y0: number, y1: number, middle: (face: number) => Opening['fill'], color: number) {
  const h = y1 - y0, b = 1.35; // breedte van de hoeksteunbeer
  sides(k, sq(r)(), y0, (len, f) => {
    const inner = len - 2 * b, pitch = inner / 3, holes: Opening[] = [];
    for (let i = -1; i <= 1; i++) holes.push({ x: i * pitch, y: 0.9, w: pitch - 0.75, h: h - 2.1, shape: 'pointed', depth: 0.55, fill: 'none', sill: false });
    k.wall('stone', [[-len / 2, 0], [len / 2, 0], [len / 2, h], [-len / 2, h]], holes, color);
    // de nissen: achterwand met daarin een smaller venster
    for (let i = -1; i <= 1; i++) k.at(0, 0, -0.55, 0, () => {
      const o = holes[i + 1], w = o.w, fill = i === 0 ? middle(f) : 'blind';
      const win: Opening = { x: o.x, y: 2.2, w: w * 0.56, h: h - 5.2, shape: 'pointed', depth: i === 0 ? 0.7 : 0.22, fill, fillColor: i === 0 ? 0x4b4a45 : SD, sill: i === 0, frame: 0.13, frameColor: SL, bars: fill === 'window-lit' || fill === 'glass' ? [2, 7] : undefined, barColor: SL, tracery: fill !== 'louvre' && i === 0 };
      k.wall('stone', [[o.x - w / 2, 0.9], [o.x + w / 2, 0.9], [o.x + w / 2, h - 1], [o.x - w / 2, h - 1]], [win], SD);
      if (i !== 0) { // blindtracering: middenstijl en dwarsregels
        k.box('stone', o.x, 2.2, -0.12, 0.16, h - 6.6, 0.2, SL);
        for (let q = 1; q < 4; q++) k.box('stone', o.x, 2.2 + q * (h - 7) / 4, -0.12, w * 0.56, 0.18, 0.2, SL);
      }
    });
    // slanke schalken tussen de nissen
    for (const x of [-1.5, -0.5, 0.5, 1.5]) k.lathe('stone', x * pitch, 0.02, [[0.3, 0], [0.3, 0.8], [0.17, 1.1], [0.17, h - 1.2], [0.32, h - 0.8], [0.32, h - 0.6]], 6, SL);
    // waterlijst
    k.box('stone', 0, 0, 0.12, len, 0.5, 0.4, SL, 0.1);
  });
  // hoeksteunberen: twee overhoekse treden
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = r - 0.55, p = (g: number): P2[] => ngon(8, g, sx * c, sz * c);
    k.loft('stone', [{ y: y0, pts: p(1.0) }, { y: y0 + h * 0.45, pts: p(1.0) }, { y: y0 + h * 0.47, pts: p(0.88) }, { y: y1, pts: p(0.88) }], color);
    k.loft('snow', [{ y: y0 + h * 0.452, pts: p(1.02) }, { y: y0 + h * 0.478, pts: p(0.86) }]);
  }
}
function gallery(k: Kit, plan: (g?: number) => P2[], y: number, out: number, h: number, pin: number, mid: boolean) {
  const t = cornice(k, 'stone', g => plan(g), y - 0.9, [[0.2, 0.3], [0.42, 0.3], [out, 0.3]], SL, 0.12);
  const b = plan(out - 0.18); balustrade(k, 'stone', b, t, h, SL, 0.85);
  b.forEach((p, i) => { const q = b[(i + 1) % b.length]; pinnacle(k, 'stone', p[0], t, p[1], 0.62, pin, ST); if (mid) for (const f of [1 / 3, 2 / 3]) pinnacle(k, 'stone', p[0] + (q[0] - p[0]) * f, t, p[1] + (q[1] - p[1]) * f, 0.36, pin * 0.62, ST); });
}

export function buildMartinitoren(quality: 'low' | 'high') {
  const k = new Kit(quality);
  // plint en portaalzone (0-14 m)
  k.loft('brick', [{ y: -1, pts: sq(8.55)() }, { y: 1.1, pts: sq(8.55)() }, { y: 1.5, pts: sq(8.3)() }], BRD);
  k.loft('snow', [{ y: 1.12, pts: sq(8.58)() }, { y: 1.52, pts: sq(8.3)() }]);
  sides(k, sq(8.15)(), 1.5, (len, f) => { // zijde 0 zuid, 1 oost (kerk), 2 noord, 3 west
    const h = 12.5, holes: Opening[] = [];
    if (f !== 1) {
      const portal = f === 3 || f === 0;
      holes.push({ x: 0, y: portal ? -0.0 : 1, w: 4.6, h: portal ? 10.4 : 9.6, shape: 'pointed', depth: 1.0, fill: 'none', sill: false });
      if (f !== 0) for (const s of [-1, 1]) holes.push({ x: s * 4.7, y: 1.2, w: 2.2, h: 9.4, shape: 'pointed', depth: 0.45, fill: 'blind', fillColor: BRD, sill: true, frame: 0.18, frameColor: SL });
      k.wall('brick', [[-len / 2, 0], [len / 2, 0], [len / 2, h], [-len / 2, h]], holes, BR);
      k.at(0, 0, -1.0, 0, () => {
        const ins: Opening[] = portal ? [{ x: 0, y: 0, w: 2.3, h: 3.6, shape: 'segment', depth: 0.5, fill: 'door', fillColor: 0x5a3524, frame: 0.25, frameColor: SL }, { x: 0, y: 4.9, w: 3.0, h: 4.6, shape: 'pointed', depth: 0.35, fill: 'window-lit', bars: [3, 3], barColor: SL, tracery: true, frame: 0.15, frameColor: SL }]
          : [{ x: 0, y: 2.2, w: 3.0, h: 7.2, shape: 'pointed', depth: 0.35, fill: 'glass', bars: [3, 4], barColor: SL, tracery: true, frame: 0.15, frameColor: SL }];
        k.wall('brick', [[-2.4, 0], [2.4, 0], [2.4, 10.6], [-2.4, 10.6]], ins, BRD);
        if (f === 3) for (const x of [-0.95, 0, 0.95]) { k.lathe('stone', x, 0.18, [[0.22, 4.0], [0.24, 4.3], [0.2, 4.9], [0.13, 5.2], [0.13, 5.45], [0, 5.55]], 7, SL); } // Bernlef, Sint-Maarten en Agricola
      });
      if (portal) for (let i = 0; i < 8; i++) k.box('stone', 0, -1.6, 0.2 + (7 - i) * 0.32, 5 , 0.2 + i * 0.2, 0.34, SL, 0.04);
    } else k.rectWall('brick', len, h, [], BR);
    k.box('stone', 0, 11.9, 0.1, len + 0.3, 0.6, 0.5, SL, 0.14);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = 7.5, p = (g: number) => ngon(8, g, sx * c, sz * c);
    k.loft('brick', [{ y: 0, pts: p(1.35) }, { y: 7, pts: p(1.35) }, { y: 7.6, pts: p(1.15) }, { y: 14, pts: p(1.15) }], BR); k.loft('snow', [{ y: 7.03, pts: p(1.37) }, { y: 7.63, pts: p(1.15) }]); }

  squareTier(k, 7.85, 14, 39, () => 'louvre', ST);
  gallery(k, sq(7.85), 39.8, 0.75, 1.25, 3.4, true);
  squareTier(k, 6.75, 39.8, 56.4, f => (f === 0 ? 'louvre' : 'window-lit'), ST);
  // zonnewijzer aan de zuidkant
  k.at(0, 43.0, 6.75, 0, () => { k.box('plain', 0, 0, 0.12, 2.5, 3.2, 0.14, 0xe9e2cd); k.box('plain', 0, 0.15, 0.2, 2.2, 2.9, 0.04, 0x5d7f9e);
    k.tri('metal', [-0.8, 0.5, 0.24], [0.8, 0.5, 0.24], [0, 2.7, 0.24], GOLD); tube(k, 'metal', [[0, 2.6, 0.25], [0, 1.2, 0.9]], 0.03, GOLD); });
  gallery(k, sq(6.75), 57.3, 0.7, 1.2, 3.0, true);

  // achtkant met uurwerk (57-70 m)
  sides(k, oc(5.1)(), 57.3, (len, f) => {
    const h = 11.6, card = f % 2 === 0;
    const o: Opening = { x: 0, y: 1.2, w: len - 1.0, h: h - 2.0, shape: 'pointed', depth: 0.5, fill: 'none', sill: false, frame: 0.16, frameColor: SL };
    k.wall('stone', [[-len / 2, 0], [len / 2, 0], [len / 2, h], [-len / 2, h]], [o], ST);
    k.at(0, 0, -0.5, 0, () => k.wall('stone', [[-o.w / 2, 1.2], [o.w / 2, 1.2], [o.w / 2, h - 0.6], [-o.w / 2, h - 0.6]], [{ x: 0, y: 1.8, w: o.w * 0.66, h: h - 3.9, shape: 'pointed', depth: 0.3, fill: card ? 'window-lit' : 'blind', fillColor: SD, bars: [2, 5], barColor: SL, tracery: true, frame: 0.12, frameColor: SL }], SD));
    if (card) k.at(0, 0, 0.35, 0, () => clock(k, 0, 5.2, 1.75));
    k.lathe('stone', len / 2, 0, [[0.42, 0], [0.42, 5.5], [0.3, 6], [0.3, h]], 6, SL);
  });
  gallery(k, oc(5.1), 69.8, 0.55, 1.1, 1.9, false);

  // groene houten lantaarn: twee open achtkanten
  const lantern = (r: number, y: number, h: number, ow: number) => {
    k.loft('plain', [{ y, pts: oc(r + 0.12)() }, { y: y + 0.7, pts: oc(r + 0.12)() }], CD, true);
    sides(k, oc(r)(), y + 0.7, len => { arcade(k, 'plain', len, h - 0.7, [-1, 1].map(s => ({ x: s * len * 0.235, y: 0.25, w: ow, h: h - 2.0, shape: 'round' as const })), 0.28, CU);
      k.box('plain', len / 2, 0, 0.0, 0.36, h - 0.7, 0.3, WH); k.box('plain', 0, 0.25, 0.04, 0.14, h - 2.6, 0.14, WH); });
    k.lathe('plain', 0, 0, [[0.55, y], [0.55, y + h]], 8, CD); // spil met trap
    return cornice(k, 'plain', g => oc(r)(g), y + h, [[0.15, 0.2], [0.4, 0.18], [0.72, 0.22]], CD, 0.1);
  };
  let y = lantern(3.75, 69.9, 7.3, 0.92);
  let b = oc(3.75 + 0.55)(); balustrade(k, 'plain', b, y, 0.95, WH, 0.5, false);
  for (const p of b) k.loft('plain', [{ y, pts: ngon(4, 0.17, ...p) }, { y: y + 1.1, pts: ngon(4, 0.17, ...p) }, { y: y + 1.15, pts: ngon(4, 0.24, ...p) }, { y: y + 2.5, pts: ngon(4, 0.03, ...p) }], WH, true);
  y = lantern(2.55, y, 5.0, 0.6);
  b = oc(2.55 + 0.5)(); balustrade(k, 'plain', b, y, 0.75, WH, 0.45, false);
  // open kroon
  k.loft('plain', [{ y, pts: oc(1.6)() }, { y: y + 0.9, pts: oc(1.15)() }, { y: y + 1.5, pts: oc(1.0)() }], CU, true);
  const prof: P2[] = [[1.05, 1.3], [1.75, 1.75], [2.25, 2.5], [2.38, 3.2], [2.1, 4.0], [1.5, 4.55], [0.75, 4.85], [0.3, 5.3]];
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; tube(k, 'plain', prof.map(([r, h]): P3 => [Math.sin(a) * r, y + h, Math.cos(a) * r]), 0.15, CU);
    if (i % 2) k.snowBox(Math.sin(a) * 1.4, y + 4.72, Math.cos(a) * 1.4, 0.35, 0.12, 0.35); }
  for (const [r, h] of [[2.3, 2.75], [1.95, 4.12]] as P2[]) tube(k, 'plain', Array.from({ length: 16 }, (_, i): P3 => [Math.sin(i / 8 * Math.PI) * r, y + h, Math.cos(i / 8 * Math.PI) * r]), 0.06, CD, true);
  k.lathe('plain', 0, 0, [[0.16, y + 1.4], [0.16, y + 5.2], [0.35, y + 5.3], [0.28, y + 6.1]], 8, CU);
  y += 6; const g = (m: P2[], c = GOLD) => k.lathe('metal', 0, 0, m, 10, c);
  g([[0.1, y], [0.45, y + 0.3], [0.52, y + 0.6], [0.4, y + 0.95], [0.1, y + 1.1]]); g([[0.35, y + 1.1], [0.62, y + 1.75], [0.5, y + 1.8], [0.12, y + 2.0]], 0x9c4a2c);
  g([[0.1, y + 2], [0.24, y + 2.25], [0.1, y + 2.55], [0.07, y + 3.2], [0.17, y + 3.4], [0.05, y + 3.6], [0.04, 95.9]]);
  // het paardje
  const horse: P2[] = [[-1.15, .55], [-1.0, .3], [-.75, .5], [-.55, .1], [-.42, .1], [-.4, .5], [.2, .5], [.35, .05], [.5, .05], [.5, .6], [.62, .95], [.95, .85], [1.0, 1.0], [.72, 1.3], [.5, 1.32], [.25, .98], [-.45, .95], [-.7, 1.0], [-.95, .85]];
  k.at(0, 95.6, 0, 0.7, () => k.plate('metal', horse.map(([a, c]): P2 => [a * 0.95, c * 0.95]), -0.05, 0.05, GOLD, [], true));
  return k.finish('martinitoren');
}
export const martinitoren: Landmark = {
  id: 'martinitoren', name: 'Martinitoren', replaces: ['0014100010924795'], position: [383.9, 6.8, -265.2], rotationY: 0.3543,
  build: ({ quality }) => buildMartinitoren(quality),
};
