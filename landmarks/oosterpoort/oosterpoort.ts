// De Oosterpoort (1972): cultuurcentrum aan de Trompsingel, met het zwarte stalen raamwerk, de ronde entree en de gebogen glasgevel. De kunst op het dak en de gevel is weggelaten.
// Plattegrond uit de BAG, hoogten uit 3DBAG en AHN, gevel naar foto's (zie README). Achterkant en zijkanten zijn een schatting.
// Stelsel: x langs de Trompsingel (rechts voor wie er vanaf de weg naar kijkt), z naar de weg, y boven de stoep.
import * as THREE from 'three';
import { Kit, rng, type Opening, type P2, type P3 } from '../centrum/kit';
import { sides, tube } from '../centrum/parts';
import type { Landmark } from '../centrum/types';
import { blok, ccw, muur, pui, raam, type XZ } from '../winschoterdiep/hulp';

const O: XZ = [887.32, 299], U: XZ = [-0.7227, 0.6912], N: XZ = [-0.6912, -0.7227], G = 3.75;
const wereld = (x: number, z: number): XZ => [O[0] + x * U[0] + z * N[0], O[1] + x * U[1] + z * N[1]];
const vak = (x0: number, x1: number, z0: number, z1: number, h: number) => ({ outer: ccw([wereld(x0, z0), wereld(x1, z0), wereld(x1, z1), wereld(x0, z1)]), y0: G - 1.5, y1: G + h });
const STEEN = 0xbd7a5e, STAAL = 0x2c2b2a, PANEEL = 0x3a3d3c, WIT = 0xe6e8e4, LIMOEN = 0xa9d514, LAAG = 8.3, RAND = 11.4, Z = 1, BAAI = 5.87;
/** Buitenrand (BAG) zonder de gebogen inham en de ronde entree, die apart getekend worden. */
const ACHTER: P2[] = [[47, 0], [47, -30.8], [32.6, -30.8], [32.6, -82.4], [20.6, -82.4], [20.6, -96.3], [40.7, -96.3], [40.8, -132.7], [-1.7, -132.7], [-14.1, -132.2], [-13.6, -114.8], [-25.7, -114.8], [-25.7, -72.7], [-49.7, -72.7], [-52.2, -67.2], [-52.2, -46.6], [-58.3, -46.6], [-58.4, -28.2], [-49.7, -28.2], [-49.8, -18.6], [-37, -18.6]];
const INHAM: P2[] = [[-37, -4], [-34.8, -5.1], [-32, -6.1], [-29, -6.8], [-26, -7.3], [-23, -7.4], [-20, -7.2], [-17, -6.6], [-12.7, -5.2], [-9.9, -4]];
const BINNEN: P2[] = [[32.6, -30.9], [32.6, -50], [13, -50], [13, -30.9]];     // binnentuin, loopt achter de glazen gang door
const TX = -4.4, TZ = -3.3, TR = 5.4;                                       // ronde entree
const PALEN = Array.from({ length: 21 }, (_, i) => 46.6 - i * BAAI);

function naam(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const g = c.getContext('2d')!;
  g.textBaseline = 'middle'; g.fillStyle = '#eef0ee'; g.lineJoin = 'round';
  const zet = (t: string, font: string, x: number, w: number, y: number) => { g.save(); g.font = font; g.translate(x, y); g.scale(w / g.measureText(t).width, 1); g.lineWidth = font.startsWith('900') ? 15 : 8; g.strokeStyle = 'rgba(20, 24, 28, 0.65)'; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); if (font.startsWith('900')) { g.lineWidth = 7; g.strokeStyle = g.fillStyle; g.strokeText(t, 0, 0); } g.restore(); };
  zet('DE OOSTERPOORT', '900 112px Arial, sans-serif', 10, 1130, 64); zet('GRONINGEN', '700 116px Arial, sans-serif', 1200, 830, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export const oosterpoort: Landmark = {
  id: 'oosterpoort', name: 'De Oosterpoort', replaces: ['0014100010925285', '0014100010939299'], position: [O[0], G, O[1]], rotationY: 0,
  colliders: [
    { outer: ccw([...ACHTER, ...INHAM, [-9.9, 0], [-7.2, 1.5], [-4.4, 2.1], [-1.6, 1.5], [0, 0]].map(([x, z]) => wereld(x, z))), y0: G - 1.5, y1: G + LAAG },
    vak(-73.8, -37.1, -18.6, -0.2, 14.4), vak(-73.8, -60.6, -36, -18.6, 14.4), vak(-44.5, -6, -67.5, -29.7, 19), ...PALEN.map((x) => vak(x - 0.18, x + 0.18, Z - 0.18, Z + 0.18, RAND)),
  ],
  build({ quality }) {
    const k = new Kit(quality), r = rng(1972), ry = Math.atan2(-U[1], U[0]), hi = quality === 'high';
    k.at(0, 0, 0, ry, () => {
      const steen = (len: number, y1: number, o: Opening[] = [], y0 = -1) => muur(k, 'brick', len, y0, y1, o, STEEN);
      // ---------- rechterdeel van de voorgevel: twee lagen glas en donkere panelen met witte roeden ----------
      k.at(0, 0, 0, 0, () => {
        k.quad('plain', [0, -1, -0.25], [47, -1, -0.25], [47, LAAG, -0.25], [0, LAAG, -0.25], PANEEL);
        const n = 32, w = 47 / n;
        for (let i = 0; i < n; i++) {
          const x = i * w, a = x + 0.06, b = x + w - 0.06, groen = i > 5 && i < 30, vol = i === 2 || i === 11 || i === 21 || i === 27;
          k.quad(vol ? 'plain' : r() < 0.62 ? 'window-lit' : 'glass', [a, 0.25, 0], [b, 0.25, 0], [b, 3.05, 0], [a, 3.05, 0], WIT); k.box('plain', x + w / 2, 3.1, 0.02, w, 0.42, 0.1, groen ? LIMOEN : PANEEL);
          const smal = i % 4 === 3; if (!smal) { k.quad(r() < 0.42 ? 'window-lit' : 'glass', [a, 5.25, 0], [b, 5.25, 0], [b, 7.25, 0], [a, 7.25, 0]);
            if (i % 2) for (const [x0, x1, y0, y1] of [[a + 0.2, b - 0.2, 5.3, 5.42], [a + 0.2, b - 0.2, 6.3, 6.42], [a + 0.2, a + 0.32, 5.3, 6.4], [b - 0.32, b - 0.2, 5.3, 6.4]]) k.box('plain', (x0 + x1) / 2, y0, 0.05, x1 - x0, y1 - y0, 0.06, WIT); }
          for (const [y0, y1] of [[0, 3.05], [4.05, 7.9]]) k.box('plain', x, y0, 0.04, 0.07, y1 - y0, 0.08, WIT);
        }
        for (const y of [4.05, 5.2, 7.28]) k.box('plain', 23.5, y, 0.04, 47, 0.07, 0.08, WIT); k.box('plain', 23.5, -0.3, 0.05, 47, 0.5, 0.2, 0x6c6e6b); k.box('plain', 23.5, 7.9, 0, 47.2, 0.45, 0.6, 0xc9cbc6, 0.12);
      });
      // Felgroene hoek van het restaurant.
      k.box('plain', 44.6, 0.1, 0.03, 4.4, 3, 0.12, LIMOEN); for (let i = 0; i < 6; i++) k.box('window-lit', 43.1 + i * 0.6, 1 + (i % 2) * 0.8, 0.1, 0.32, 0.5, 0.05);
      // ---------- ronde entree ----------
      const boog = (R: number, a0: number, a1: number, n: number, fn: (w: number, i: number) => void) => { for (let i = 0; i < n; i++) { const t = a0 + ((a1 - a0) * (i + 0.5)) / n; k.at(TX + Math.sin(t) * R * Math.cos((a1 - a0) / n / 2), 0, TZ + Math.cos(t) * R * Math.cos((a1 - a0) / n / 2), t, () => fn(2 * R * Math.sin((a1 - a0) / n / 2), i)); } };
      boog(TR - 0.9, -1.75, 1.1, 12, (w, i) => { k.quad(i > 3 && i < 9 ? 'window-lit' : 'glass', [-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, 3.3, 0], [-w / 2, 3.3, 0]); k.box('plain', w / 2, 0, 0.03, 0.12, 3.3, 0.14, STAAL); if (i > 3 && i < 9) k.box('plain', 0, 2.3, 0.04, w, 0.12, 0.1, STAAL); });
      boog(TR, -1.85, 1.2, 14, (w, i) => {
        k.quad(r() < 0.6 ? 'window-lit' : 'glass', [-w / 2, 4.5, 0], [w / 2, 4.5, 0], [w / 2, 7.6, 0], [-w / 2, 7.6, 0]); k.box('plain', w / 2, 4.5, 0.02, 0.08, 3.1, 0.12, STAAL);
        k.quad('plain', [-w / 2, 3.3, 0], [w / 2, 3.3, 0], [w / 2, 4.5, 0], [-w / 2, 4.5, 0], PANEEL); k.quad('plain', [-w / 2, 7.6, 0], [w / 2, 7.6, 0], [w / 2, 8.7, 0], [-w / 2, 8.7, 0], PANEEL); k.box('plain', 0, 4.4, 0.03, w, 0.05, 0.08, 0x565a58);
        for (let j = 0; j < 4; j++) k.box('plain', -w / 2 + (j + 0.5) * w / 4, 4.6, 0.03, 0.05, 0.75, 0.04, WIT); k.box('plain', 0, 5.35, 0.03, w, 0.07, 0.05, WIT);
        if (i % 3 === 0) k.box('plain', -w / 2, 0, -0.2, 0.22, 3.4, 0.22, STAAL);
      });
      const cirkel = (R: number) => Array.from({ length: 24 }, (_, i): P2 => [TX + Math.sin((i / 24) * Math.PI * 2) * R, TZ + Math.cos((i / 24) * Math.PI * 2) * R]);
      k.cap('snow', cirkel(TR), 8.70); k.cap('plain', cirkel(TR), 3.3, 0x54504a, true); for (let i = 0; i < 5; i++) k.box('window-lit', TX - 3 + i * 1.4, 3.24, TZ + 4.7 - Math.abs(i - 2) * 0.35, 0.3, 0.05, 0.3);
      // ---------- gebogen glazen inham links van de entree ----------
      for (let i = 0; i + 1 < INHAM.length; i++) { const [a, b] = [INHAM[i], INHAM[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]); k.at(a[0], 0, a[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
        const n = Math.max(1, Math.round(len / 1.1)), w = len / n; for (let j = 0; j < n; j++) for (let f = 0; f < 5; f++) k.quad(f < 4 && r() < 0.62 ? 'window-lit' : 'glass', [j * w, f * 1.5, 0], [(j + 1) * w, f * 1.5, 0], [(j + 1) * w, f * 1.5 + 1.5, 0], [j * w, f * 1.5 + 1.5, 0]);
        for (let j = 0; j <= n; j++) k.box('plain', j * w, 0, 0.03, 0.08, 7.5, 0.1, STAAL); for (let f = 1; f < 5; f++) k.box('plain', len / 2, f * 1.5, 0.03, len, 0.07, 0.08, STAAL); k.box('plain', len / 2, 7.5, 0, len + 0.1, 0.85, 0.4, 0xc9cbc6, 0.1); }); }
      k.box('plain', -9.6, 0, -5.2, 1.6, LAAG, 2.2, PANEEL); k.box('plain', 0.3, 0, -1.6, 0.9, LAAG, 2.6, PANEEL); // aansluiting op de entree
      // ---------- overige buitenmuren, plat dak, hogere zalen ----------
      ACHTER.forEach((a, i) => { const b = ACHTER[i + 1]; if (!b) return; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); k.at(a[0], 0, a[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
        const o: Opening[] = []; if (i > 0 && len > 9) for (let x = 3; x < len - 2; x += 5) for (const y of [1, 4.9]) if (r() < 0.6) o.push(raam(r, x - 1.1, y, x + 1.1, y + 1.7, { barColor: WIT })); steen(len, LAAG, o); k.box('plain', len / 2, LAAG - 0.05, -0.1, len, 0.2, 0.4, 0xaaa9a2, 0.08); }); });
      k.with(new THREE.Matrix4().makeRotationX(-Math.PI / 2), () => k.face('snow', [...ACHTER, ...INHAM, [-8, -0.2], [0, -0.2]].map(([x, z]): P2 => [x, -z]), [BINNEN.map(([x, z]): P2 => [x - 0.2, -z])], LAAG - 0.1));
      sides(k, [...BINNEN].reverse(), 0, (len) => pui(k, r, -len / 2, len / 2, 0, LAAG, 0.01, 2, WIT, 0.1)); k.box('snow', 22.8, -0.2, -40.4, 19.4, 0.3, 19);
      const zaal = (x0: number, x1: number, z0: number, z1: number, h: number) => { blok(k, x0, x1, z0, z1, (len) => { muur(k, 'brick', len, LAAG - 0.3, h, [], STEEN); k.box('plain', len / 2, h - 0.05, -0.1, len + 0.1, 0.35, 0.5, 0xc2b9ab, 0.12); }); k.cap('snow', [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], h - 0.1); };
      zaal(-44.5, -6, -67.5, -29.7, 19.1); zaal(3.8, 37.2, -127.8, -100.5, 11.4);
      for (const [x, z] of [[-41, -33], [-10, -33], [-41, -64]]) { k.box('metal', x, 19, z, 2.6, 1.1, 2.6, 0xa9aeae, 0.1); tube(k, 'metal', [[x, 19, z], [x, 24, z]], 0.06, 0xc3c7c7); } // antennes
      // Dakopbouw met licht metaal en de schuine lichtkap.
      const op: P2[] = [[-31.3, -12.4], [27, -12.4], [27, -25], [-19, -25]]; sides(k, op, LAAG - 0.2, (len) => { k.quad('metal', [-len / 2, 0, 0], [len / 2, 0, 0], [len / 2, 2.2, 0], [-len / 2, 2.2, 0], 0xb7bdbe); if (hi) for (let x = -len / 2; x < len / 2; x += 0.6) k.box('metal', x, 0, 0.02, 0.08, 2.2, 0.05, 0x9aa2a4); k.box('plain', 0, 2.2, -0.1, len, 0.18, 0.4, WIT, 0.1); }); k.cap('snow', op, 10.25);
      { const p1: P2 = [17, -4], p2: P2 = [36, -25.5], h = 12.4, v = (p: P2, y: number): P3 => [p[0], y, p[1]], l1: P2 = [22.2, -3.2], l2: P2 = [37.6, -17], t1: P2 = [17, -11.5], t2: P2 = [29, -25.5];
        k.quad('window-lit', v(l1, LAAG), v(l2, LAAG), v(p2, h), v(p1, h)); k.quad('plain', v(t1, LAAG), v(p1, LAAG), v(p1, h), v(t1, h), WIT); k.quad('plain', v(t2, LAAG), v(t1, LAAG), v(t1, h), v(t2, h), WIT); k.quad('plain', v(p2, LAAG), v(t2, LAAG), v(t2, h), v(p2, h), WIT);
        k.tri('plain', v(p1, LAAG), v(l1, LAAG), v(p1, h), WIT); k.tri('plain', v(l2, LAAG), v(p2, LAAG), v(p2, h), WIT); k.cap('snow', [p1, p2, t2, t1], h + 0.02);
        for (let i = 0; i <= 12; i++) { const f = i / 12, m = (a: P2, b: P2): P2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; tube(k, 'plain', [v(m(l1, l2), LAAG + 0.05), v(m(p1, p2), h + 0.05)], 0.06, WIT); } }
      // ---------- bakstenen kantoorvleugel links ----------
      const vleugel = (len: number, voor: boolean) => {
        const o: Opening[] = [], m = voor ? len - 5 : len, n = Math.max(1, Math.round(m / 2.95)), w = m / n;
        for (let i = 0; i < n; i++) { const x = (i + 0.5) * w; o.push(raam(r, x - w * 0.42, 0.7, x + w * 0.42, 2.9, { bars: [3, 1], barColor: WIT })); for (const y of [4.5, 7.9]) if (i % 4 !== 3) o.push(raam(r, x - 0.85, y, x + 0.85, y + 1.75, { bars: [2, 1], barColor: WIT, barW: 0.12, frame: 0.08, frameColor: WIT })); }
        steen(len, 10.9, o); k.box('plain', len / 2, 3.35, 0.02, len, 0.35, 0.1, 0xd4d0c6);
        if (voor) { pui(k, r, len - 4.6, len - 0.05, 3.6, 14.2, 0.12, 1.1, WIT); for (const y of [4.6, 6.6, 8, 10, 11.8]) k.box('plain', len - 2.3, y, 0.2, 4.6, 0.09, 0.12, WIT); }
        // Glazen bovenverdieping in een licht stalen rooster.
        pui(k, r, 0, len, 10.9, 14.1, -0.5, 1.45, 0xb9c0c0); for (const y of [12, 13.1]) k.box('metal', len / 2, y, -0.45, len, 0.07, 0.12, 0xb9c0c0); k.box('metal', len / 2, 14.1, -0.6, len, 0.3, 0.6, 0xb9c0c0, 0.12); k.box('plain', len / 2, 10.85, -0.25, len, 0.12, 0.6, 0xc9c5ba, 0.06);
      };
      k.at(-73.8, 0, -0.25, 0, () => vleugel(36.7, true));
      k.at(-37.1, 0, -0.25, Math.PI / 2, () => { steen(18.4, 14.2, [2.2, 5, 11, 14].map((x) => raam(r, x, 9.6, x + 1.7, 11.4, { bars: [2, 1], barColor: WIT, barW: 0.12 }))); k.box('plain', 9.2, 14.15, -0.1, 18.4, 0.3, 0.5, 0xc2b9ab, 0.12); });
      k.at(-37.1, 0, -18.6, Math.PI, () => steen(23.5, 14.2, Array.from({ length: 6 }, (_, i) => raam(r, 2 + i * 3.6, 9.6, 3.7 + i * 3.6, 11.4, { barColor: WIT })))); k.at(-60.6, 0, -18.6, Math.PI / 2, () => vleugel(17.4, false)); k.at(-60.6, 0, -36, Math.PI, () => steen(13.2, 14.2)); k.at(-73.8, 0, -36, -Math.PI / 2, () => vleugel(35.75, false));
      k.cap('snow', [[-73.8, -0.3], [-37.1, -0.3], [-37.1, -18.6], [-60.6, -18.6], [-60.6, -36], [-73.8, -36]], 14.2); k.box('metal', -50, 14.1, -9, 17, 2.4, 6, 0xaab0b0, 0.14); k.box('metal', -67.5, 14.1, -24, 3.5, 1.8, 12, 0xd3d6d4, 0.14);

      // ---------- het stalen raamwerk ----------
      const x0 = PALEN[20], x1 = PALEN[0], m = (x0 + x1) / 2, lang = x1 - x0;
      for (const x of PALEN) k.box('plain', x, -0.5, Z, 0.28, RAND + 0.5, 0.3, STAAL);
      for (const [y, h] of [[3.85, 0.26], [7.9, 0.26], [8.95, 0.07], [10.35, 0.1], [RAND, 0.28]]) k.box('plain', m, y, Z, lang + 0.3, h, 0.26, STAAL, h > 0.2 ? 0.05 : 0);
      for (let i = 0; i < 20; i++) for (const f of [1 / 3, 2 / 3]) k.box('plain', PALEN[i] - f * BAAI, 10.4, Z, 0.07, 1, 0.08, STAAL);
      for (const x of PALEN) if (x < 0 && x > -38) { // het dubbele deel voor de inham
        k.box('plain', x + 1.3, 7.9, Z - 2.2, 0.24, 3.2, 0.24, STAAL); k.box('plain', x + 1.3, 10.9, Z - 1.1, 0.24, 0.24, 2.3, STAAL); k.box('plain', x + 0.65, 10.9, Z, 1.4, 0.24, 0.24, STAAL); k.box('plain', x, 7.95, Z - 1.1, 0.2, 0.2, 2.2, STAAL); }
      k.box('plain', -24, 7.95, Z - 2.2, 27, 0.24, 0.24, STAAL); k.box('plain', -24, 8.1, Z - 1.1, 27, 0.05, 2, 0x4a4a48, 0); k.box('snow', -24, 8.15, Z - 1.1, 26.8, 0.10, 1.9); for (const x of PALEN) if (x > 0 || x < -38) k.box('plain', x, 7.9, 0.4, 0.16, 0.2, 1.2, STAAL);
      // Spandoeken, bewust zonder reclame: eigen patroon.
      for (const [i, kleur, vlek] of [[12, 0x7c1f2b, 0xf0c65a], [13, 0x1d4b6b, 0xe9eef0], [11, 0xd08a2c, 0x7c1f2b], [2, 0x1f2a3a, 0xd9552e], [3, 0x9c2020, 0xf1e7d2]]) { const a = PALEN[i] - BAAI + 0.35, b = PALEN[i] - 0.35, c = (a + b) / 2, z = Z + 0.2;
        k.quad('plain', [a, 4.6, z], [b, 4.6, z], [b, 7.8, z], [a, 7.8, z], kleur); k.quad('plain', [b, 4.6, z - 0.03], [a, 4.6, z - 0.03], [a, 7.8, z - 0.03], [b, 7.8, z - 0.03], kleur);
        for (let j = 0; j < 6; j++) { const h = (j / 6) * Math.PI, dx = Math.cos(h) * 1.1, dy = Math.sin(h) * 1.1, nx = -Math.sin(h) * 0.07, ny = Math.cos(h) * 0.07; k.quad('plain', [c - dx - nx, 6.2 - dy - ny, z + 0.02], [c + dx - nx, 6.2 + dy - ny, z + 0.02], [c + dx + nx, 6.2 + dy + ny, z + 0.02], [c - dx + nx, 6.2 - dy + ny, z + 0.02], vlek); } }
    });
    const g = k.finish('oosterpoort'), t = naam(), mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6, emissive: 0xf2f4f0, emissiveMap: t, emissiveIntensity: 0.55 });
    const lt = new THREE.PlaneGeometry(25.2, 1.55); { const [x, z] = wereld(-22.2, Z); lt.rotateY(ry).translate(x - O[0], RAND + 0.95, z - O[1]); }
    const m = new THREE.Mesh(lt, mat); m.name = 'oosterpoort-naam'; g.add(m);
    return g;
  },
};
