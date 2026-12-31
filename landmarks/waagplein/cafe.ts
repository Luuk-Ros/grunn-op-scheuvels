// Grand café aan het Waagplein (Adolfo Natalini, 1996): bruine baksteen met grote boogpuien van zwart staal, een zandstenen hoek naar het
// stadhuis en een kroonlijst die als een kelk naar buiten buigt. Omtrek uit de BAG, dakvorm uit 3DBAG, gevels naar foto's (zie README).
import { Kit, rng, type MatName, type Opening, type P2, type P3 } from '../centrum/kit';
import { tube } from '../centrum/parts';
import type { Landmark } from '../centrum/types';
import { ccw, letters, type XZ } from '../winschoterdiep/hulp';

const G = 6.56;
// Hoekpunten, rond het gebouw: zuidhoek, oosthoek, noordoosthoek (stadhuis), binnenhoek, en de kop onder de glazen kap.
const Z: XZ = [276.91, -122.09], OZ: XZ = [294.11, -133.52], NO: XZ = [291.34, -139.8], B: XZ = [280.59, -135.35], KN: XZ = [273.86, -146.08], KW: XZ = [265.26, -140.69];
const lok = (p: XZ): P2 => [p[0] - Z[0], p[1] - Z[1]];
const STEEN = 0xa57a68, NATUUR = 0xf0c795, LICHT = 0xebdfc4, ZWART = 0x1b1d1f, KOZIJN = 0xc6cac7, METAAL = 0x6b625c;
const LIJST = 14, DAK = 15.3, LAAG = 11.8, NOK = 17.9, TOP = 6.7, KNIK = 5.75;

/** Boog tussen x0 en x1: van links naar rechts over de bovenkant. `half`: de top ligt op de hoek van het gebouw. */
function boog(x0: number, x1: number, half?: 'links' | 'rechts'): P2[] {
  const c = half === 'links' ? x0 : half === 'rechts' ? x1 : (x0 + x1) / 2, w = half ? x1 - x0 : (x1 - x0) / 2, h = TOP - KNIK, R = (w * w + h * h) / (2 * h), n = half ? 6 : 12;
  return Array.from({ length: n + 1 }, (_, i): P2 => { const x = x0 + ((x1 - x0) * i) / n; return [x, TOP - R + Math.sqrt(R * R - (x - c) ** 2)]; });
}
interface Wand {
  a: XZ; b: XZ; /** Hele bogen, van x tot x. */ bogen: [number, number][]; /** Breedte van de halve boog op de hoek links en rechts. */ links?: number; rechts?: number;
  /** Middens van de ramen op de verdiepingen. */ ramen: number[]; /** Het stuk met het lage dak: van x tot x. */ laag?: [number, number];
  steen?: boolean; deur?: number; gevel?: [number, number, number]; hoekL?: boolean; hoekR?: boolean;
}
const rij = (x0: number, n: number, stap = 2.6) => Array.from({ length: n }, (_, i) => x0 + i * stap);
const WANDEN: Wand[] = [
  { a: Z, b: OZ, bogen: [[3.1, 6.6], [8.35, 11.9], [13.65, 17.2]], links: 1.4, rechts: 1.65, ramen: rij(1.3, 8), deur: 0, gevel: [2.9, 5, 7.1], hoekL: true, hoekR: true },
  { a: OZ, b: NO, bogen: [], links: 1.9, rechts: 1.9, ramen: [1.15, 3.43, 5.71], steen: true },
  { a: NO, b: B, bogen: [[3.2, 6.75], [8.2, 10.9]], links: 1.4, ramen: rij(1.6, 4), hoekL: true },
  { a: B, b: KN, bogen: [[1.4, 4.95], [6.9, 10.45]], ramen: rij(2.6, 4), laag: [6.1, 12.67] },
  { a: KN, b: KW, bogen: [[1.3, 4.3], [5.85, 8.85]], ramen: [2.3, 5.07, 7.85], laag: [0, 10.15] },
  { a: KW, b: Z, bogen: [[4.75, 8.25], [10.05, 13.55], [15.35, 18.85]], rechts: 1.4, ramen: rij(2.45, 8), laag: [0, 6.35], hoekR: true },
];
const vlak = (x0: number, x1: number, y0: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const lengte = (w: Wand) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
/** Van het stelsel van een wand (x erlangs, z naar buiten) naar de kaart. */
const wereld = (w: Wand, x: number, z: number): XZ => { const l = lengte(w), ux = (w.b[0] - w.a[0]) / l, uz = (w.b[1] - w.a[1]) / l; return [w.a[0] + x * ux - z * uz, w.a[1] + x * uz + z * ux]; };
const strook = (w: Wand, x0: number, x1: number, z0: number, z1: number, h: number) => ({ outer: ccw([wereld(w, x0, z0), wereld(w, x1, z0), wereld(w, x1, z1), wereld(w, x0, z1)]), y0: G - 1.5, y1: G + h });
/** Terras: parasol met tafels, tussen de kraam en de hoek bij het stadhuis; de doorgang zelf blijft vrij. */
const TERRAS = { x: 16.1, z: 2.1 };
/** Plantenbakken naast de deur. */
const BAKKEN = [3.45, 6.25];

export const cafe: Landmark = {
  id: 'waagplein-cafe', name: 'Waagplein 5', replaces: ['0014100010937251'], position: [Z[0], G, Z[1]], rotationY: 0,
  colliders: [{ outer: ccw([Z, OZ, NO, B, KN, KW]), y0: G - 1.5, y1: G + 15 }, strook(WANDEN[0], TERRAS.x - 1.75, TERRAS.x + 1.75, 0.95, 3.25, 1.2), strook(WANDEN[0], TERRAS.x - 0.12, TERRAS.x + 0.12, TERRAS.z - 0.12, TERRAS.z + 0.12, 3),
    ...BAKKEN.map((x) => strook(WANDEN[0], x - 0.3, x + 0.3, -0.1, 0.75, 1.5))],
  build({ quality }) {
    const k = new Kit(quality), r = rng(1996), n = WANDEN.length;
    const lit = (p: number) => (r() < p ? 'window-lit' : 'glass') as 'window-lit' | 'glass';
    /** Zwart stalen pui in een boog; `ring` is de bovenrand, z de diepte. */
    const pui = (x0: number, x1: number, ring: P2[], z: number, deur: boolean, half: boolean) => {
      const w = x1 - x0, stijlen = half ? [x0, (x0 + x1) / 2, x1] : [x0, x0 + w * 0.29, x0 + w * 0.71, x1];
      const hoogte = (x: number) => { let i = 1; while (i < ring.length - 1 && ring[i][0] < x) i++; const [p, q] = [ring[i - 1], ring[i]]; return p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]); };
      for (let i = 0; i + 1 < stijlen.length; i++) {
        const a = stijlen[i], b = stijlen[i + 1], midden = !half && i === 1, y0 = midden && deur ? 0.12 : 0.75;
        k.quad(lit(0.85), [a, y0, z], [b, y0, z], [b, 3.7, z], [a, 3.7, z]); if (y0 > 0.5) k.box('plain', (a + b) / 2, -0.5, z, b - a, 0.5 + y0, 0.1, ZWART);
        const top = ring.filter(([x]) => x > a + 0.01 && x < b - 0.01);
        k.face(lit(0.7), [[a, 4.1], [b, 4.1], [b, hoogte(b)], ...top.reverse(), [a, hoogte(a)]], [], z);
        // Fijne roeden: twee per vak beneden, een boven.
        if (quality === 'high') for (const t of midden ? [0.5] : [0.33, 0.67]) k.box('metal', a + (b - a) * t, y0, z + 0.03, 0.035, 3.7 - y0, 0.04, ZWART);
        if (quality === 'high') for (const y of [2.75, 5.2]) k.box('metal', (a + b) / 2, y, z + 0.03, b - a, 0.05, 0.05, ZWART);
      }
      for (const [i, x] of stijlen.entries()) { const rand = i === 0 ? 0.06 : i === stijlen.length - 1 ? -0.06 : 0, dik = half || rand ? 0.12 : 0.18; k.box('metal', x + rand, -0.3, z + 0.06, dik, hoogte(x + rand) + 0.3 - 0.02, 0.14, ZWART); }
      for (let i = 0; i + 1 < ring.length; i++) { const [p, q] = [ring[i], ring[i + 1]]; k.quad('metal', [p[0], p[1] - 0.13, z + 0.1], [q[0], q[1] - 0.13, z + 0.1], [q[0], q[1], z + 0.1], [p[0], p[1], z + 0.1], ZWART); }
      if (deur) { const m = (x0 + x1) / 2; k.box('metal', m, 0.12, z + 0.05, 0.07, 2.5, 0.09, ZWART); k.box('metal', m, 2.55, z + 0.05, w * 0.42, 0.12, 0.1, ZWART); for (const s of [-1, 1]) k.box('metal', m + s * 0.14, 0.85, z + 0.13, 0.03, 0.75, 0.04, 0xb9bdc0); k.box('stone', m, -0.3, z + 0.35, w * 0.45, 0.4, 0.75, 0xa8a49a); }
    };
    WANDEN.forEach((W, wi) => {
      const len = lengte(W), [ax, az] = lok(W.a), vorige = WANDEN[(wi + n - 1) % n], volgende = WANDEN[(wi + 1) % n];
      const richting = (w: Wand) => Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0]), knik = (p: Wand, q: Wand) => { let d = richting(q) - richting(p); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.tan(d / 2); };
      const kL = knik(vorige, W), kR = knik(W, volgende), mat: MatName = W.steen ? 'stone' : 'brick', kleur = W.steen ? NATUUR : STEEN;
      const hoog: [number, number] = !W.laag ? [0, len] : W.laag[0] > 0 ? [0, W.laag[0]] : [W.laag[1], len], alles = W.laag && W.laag[1] - W.laag[0] > len - 0.1;
      k.at(ax, 0, az, richting(W), () => {
        // ---------- begane grond ----------
        const L = W.links ?? 0, R = W.rechts ?? 0, bl = L ? boog(0, L, 'links') : [], br = R ? boog(len - R, len, 'rechts') : [];
        const rand: P2[] = [[L, -0.8], [len - R, -0.8], ...br, [len, 8.4], [0, 8.4], ...bl];
        const gaten = W.bogen.map(([a, b]) => ({ a, b, ring: boog(a, b) }));
        k.face(mat, rand, gaten.map(({ a, b, ring }): P2[] => [[a, -0.7], [b, -0.7], ...[...ring].reverse()]), 0, kleur);
        const negge = (ring: P2[], d: number, van?: number, tot?: number) => {
          for (let i = 0; i + 1 < ring.length; i++) { const [p, q] = [ring[i], ring[i + 1]]; k.quad(mat, [p[0], p[1], -d], [q[0], q[1], -d], [q[0], q[1], 0], [p[0], p[1], 0], kleur); }
          if (van !== undefined) k.quad(mat, [van, -0.7, 0], [van, -0.7, -d], [van, KNIK, -d], [van, KNIK, 0], kleur);
          if (tot !== undefined) k.quad(mat, [tot, -0.7, -d], [tot, -0.7, 0], [tot, KNIK, 0], [tot, KNIK, -d], kleur);
        };
        gaten.forEach(({ a, b, ring }, i) => {
          negge(ring, 0.4, a, b); pui(a, b, ring, -0.4, W.deur === i, false); k.box('metal', (a + b) / 2, 3.65, -0.14, b - a, 0.48, 0.52, ZWART, 0.03);
          // Rollaag boven de boog.
          if (!W.steen) for (let j = 0; j + 1 < ring.length; j++) { const [p, q] = [ring[j], ring[j + 1]], m = (a + b) / 2, f = (v: P2): P2 => { const dx = v[0] - m, dy = v[1] - 4.2, l = Math.hypot(dx, dy); return [v[0] + (dx / l) * 0.42, v[1] + (dy / l) * 0.42]; }, P = f(p), Q = f(q); k.quad('brick', [p[0], p[1], 0.012], [q[0], q[1], 0.012], [Q[0], Q[1], 0.012], [P[0], P[1], 0.012], 0x98695a); }
        });
        // Halve bogen op de hoek: het glas loopt om de hoek door, met een stalen stijl op het snijpunt.
        const D = 0.24;
        if (L) { negge(bl, D, undefined, L); pui(D * kL, L, boog(0, L, 'links'), -D, false, true); k.box('metal', L / 2, 3.65, -0.06, L + 0.1, 0.48, 0.4, ZWART, 0.03); }
        if (R) { negge(br, D, len - R); pui(len - R, len - D * kR, boog(len - R, len, 'rechts'), -D, false, true); k.box('metal', len - R / 2, 3.65, -0.06, R + 0.1, 0.48, 0.4, ZWART, 0.03); }
        // Penanten: zandstenen voet en een lichte blok tussen de bogen.
        const openingen: [number, number][] = [...(L ? [[0, L] as [number, number]] : []), ...W.bogen, ...(R ? [[len - R, len] as [number, number]] : [])]; let x = 0;
        for (const [a, b] of [...openingen, [len, len] as [number, number]]) {
          if (a - x > 0.3) {
            k.box('stone', (x + a) / 2, -0.8, 0, a - x, W.steen ? 1.4 : 2.65, 0.1, NATUUR, 0.02);
            const wx = Math.min(a - x, 1.9), rechtsVast = a === len && !R, linksVast = x === 0 && !L, m = linksVast ? a - wx / 2 : rechtsVast ? x + wx / 2 : (x + a) / 2;
            const binnenhoek = (linksVast && kL < 0) || (rechtsVast && kR < 0), t = wx * 0.21;
            if (!W.steen && !binnenhoek) k.plate('plain', [[m - wx / 2, 5.15], [m + wx / 2, 5.15], [m + wx / 2, 5.72], [m + t, 6.85], [m - t, 6.85], [m - wx / 2, 5.72]], 0, 0.05, LICHT);
          }
          x = b;
        }
        // ---------- verdiepingen ----------
        const venster = (x: number, y: number, h: number): Opening => ({ x, y, w: 1.06, h, depth: 0.2, fill: lit(0.45), bars: [2, 4], barColor: KOZIJN, barW: 0.075, sill: false });
        const isLaag = (x: number) => Boolean(W.laag && x > W.laag[0] - 0.3 && x < W.laag[1] + 0.3), boven: [MatName, number] = W.steen ? ['stone', LICHT] : [mat, kleur];
        const onder = W.ramen.map((x) => venster(x, 8.62, 2.1)), op = W.ramen.filter((x) => !isLaag(x)).map((x) => venster(x, 12.08, 1.95));
        if (alles) { // de kop onder de glazen kap, met een spitse gevel
          k.wall(boven[0], [[0, 8.4], [len, 8.4], [len, LAAG], [len / 2, NOK], [0, LAAG]], onder, boven[1]);
        } else {
          if (W.laag) k.wall(boven[0], vlak(W.laag[0], W.laag[1], 8.4, LAAG), onder.filter((o) => isLaag(o.x)), boven[1]);
          const g = W.gevel, top: P2[] = g ? [[hoog[1], DAK], [g[2], DAK], [g[1], NOK], [g[0], DAK], [hoog[0], DAK]] : [[hoog[1], DAK], [hoog[0], DAK]];
          k.wall(boven[0], [[hoog[0], 8.4], [hoog[1], 8.4], ...top], [...onder.filter((o) => !isLaag(o.x)), ...op], boven[1]);
          // Lichte strook tussen de bovenste ramen, onder de kelk.
          if (!W.steen) { const rnd = [hoog[0], ...op.flatMap((o) => [o.x - 0.53, o.x + 0.53]), hoog[1]]; for (let i = 0; i < rnd.length; i += 2) { const a = rnd[i], b = rnd[i + 1]; if (b - a < 0.05 || (g && a > g[0] - 0.9 && b < g[2] + 0.9)) continue; k.box('plain', (a + b) / 2, 13.35, 0, b - a, LIJST - 13.3, 0.06, LICHT); } }
          // Lichte hoekstenen.
          for (const [ja, x0] of [[W.hoekL, 0], [W.hoekR, len - 0.6]] as [boolean | undefined, number][]) if (ja) k.box('stone', x0 + 0.3, 8.5, 0, 0.62, LIJST - 8.5, 0.07, LICHT);
          if (W.hoekR && W.gevel) k.box('stone', len - 0.3, TOP + 0.05, 0, 0.62, 8.3 - TOP, 0.07, NATUUR);
        }
        k.box('plain', len / 2, 8.28, 0.03, len + 0.1, 0.17, 0.26, 0xb9ad98, 0.035); if (!alles) k.box('plain', (hoog[0] + hoog[1]) / 2, 11.8, 0.03, hoog[1] - hoog[0] + 0.1, 0.15, 0.24, 0xb9ad98, 0.035);
        // ---------- kroonlijst: een kelk die naar buiten buigt ----------
        const prof: P2[] = [[0.03, LIJST], [0.09, 14.35], [0.24, 14.68], [0.5, 14.95], [0.92, 15.14]];
        const kelk = (x0: number, x1: number, l: number, rr: number) => {
          for (let i = 0; i + 1 < prof.length; i++) { const [d0, y0] = prof[i], [d1, y1] = prof[i + 1]; k.quad('plain', [x0 - d0 * l, y0, d0], [x1 + d0 * rr, y0, d0], [x1 + d1 * rr, y1, d1], [x0 - d1 * l, y1, d1], LICHT); }
          const d = 0.98, y = 15.14; k.quad('metal', [x0 - d * l, y, d], [x1 + d * rr, y, d], [x1 + d * rr, y + 0.13, d], [x0 - d * l, y + 0.13, d], METAAL); k.quad('metal', [x0 - 0.9 * l, y, 0.9], [x1 + 0.9 * rr, y, 0.9], [x1 + d * rr, y, d], [x0 - d * l, y, d], METAAL);
          k.quad('snow', [x0 - d * l, y + 0.13, d], [x1 + d * rr, y + 0.13, d], [x1 + 0.86 * rr, y + 0.27, 0.86], [x0 - 0.86 * l, y + 0.27, 0.86]); k.quad('snow', [x0 - 0.86 * l, y + 0.27, 0.86], [x1 + 0.86 * rr, y + 0.27, 0.86], [x1, y + 0.2, -0.3], [x0, y + 0.2, -0.3]);
          // Waar de lijst ophoudt, sluit een wangetje hem af.
          for (const [x, open] of [[x0, l === 0], [x1, rr === 0]] as [number, boolean][]) if (open) { const p: P3[] = [...prof.map(([d1, y1]): P3 => [x, y1, d1]), [x, 15.27, 0.98], [x, 15.34, 0]]; for (let i = 1; i + 1 < p.length; i++) { k.tri('plain', p[0], p[i], p[i + 1], LICHT); k.tri('plain', p[0], p[i + 1], p[i], LICHT); } }
        };
        if (!alles) {
          const l = hoog[0] > 0 ? 0 : kL, rr = hoog[1] < len ? 0 : kR;
          if (W.gevel) { kelk(hoog[0], W.gevel[0] - 0.55, l, 0); kelk(W.gevel[2] + 0.55, hoog[1], 0, rr); } else kelk(hoog[0], hoog[1], l, rr);
        }
        if (W.gevel) { // dakrand langs de spitse gevel
          const [a, m, b] = W.gevel; for (const [x0, y0, x1, y1] of [[a - 0.55, DAK - 0.65, m, NOK + 0.06], [m, NOK + 0.06, b + 0.55, DAK - 0.65]]) { k.quad('metal', [x0, y0, 0.1], [x1, y1, 0.1], [x1, y1 + 0.16, 0.1], [x0, y0 + 0.16, 0.1], METAAL); k.quad('snow', [x0, y0 + 0.16, 0.12], [x1, y1 + 0.16, 0.12], [x1, y1 + 0.18, -0.5], [x0, y0 + 0.18, -0.5]); k.quad('metal', [x1, y1, 0], [x0, y0, 0], [x0, y0, 0.1], [x1, y1, 0.1], METAAL); }
        }
        if (W.laag && !alles) { const [a, b] = W.laag; k.box('metal', (a + b) / 2, LAAG - 0.05, 0.1, b - a, 0.16, 0.3, ZWART, 0.05); }
      });
    });

    // ---------- daken ----------
    const p3 = (x: number, z: number, y: number): P3 => [x - Z[0], y, z - Z[1]];
    const gW = p3(268.6, -135.3, LAAG), gO = p3(277.3, -140.5, LAAG), hW = p3(271.1, -136.8, 15.35), hO = p3(274.72, -139.0, 15.35), nZ = p3(281.05, -124.95, NOK), nN = p3(269.55, -143.35, NOK), vW = p3(279.32, -123.7, DAK), vO = p3(282.8, -126.05, DAK), nK = p3(275.1, -134.3, NOK), lW = p3(KW[0], KW[1], LAAG), lN = p3(KN[0], KN[1], LAAG);
    k.cap('snow', [lok(Z), lok(OZ), lok(NO), lok(B), [gO[0], gO[2]], [hO[0], hO[2]], [hW[0], hW[2]], [gW[0], gW[2]]], DAK + 0.05);
    // Zijkant van het hoge deel boven het lage dak.
    for (const [a, h] of [[gW, hW], [gO, hO]] as [P3, P3][]) for (const om of [0, 1]) { const q: P3[] = [a, [a[0], DAK + 0.05, a[2]], h]; if (om) k.tri('plain', q[0], q[1], q[2], LICHT); else k.tri('plain', q[0], q[2], q[1], LICHT); }
    /** Dakvlak van zink met opstaande naden; het lage deel is van glas, zoals de kap die erop aansluit. */
    const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], hoger = (a: P3, h: number): P3 => [a[0], a[1] + h, a[2]];
    const dakvlak = (o0: P3, o1: P3, b1: P3, b0: P3, naden: number, glas: boolean) => {
      k.quad(glas ? 'glass' : 'metal', o0, o1, b1, b0, glas ? undefined : METAAL);
      for (let i = 0; i <= naden; i++) tube(k, 'metal', [hoger(mix(o0, o1, i / naden), 0.04), hoger(mix(b0, b1, i / naden), 0.04)], glas ? 0.05 : 0.03, glas ? ZWART : METAAL);
      if (glas) for (const t of [0.33, 0.66]) tube(k, 'metal', [hoger(mix(o0, b0, t), 0.04), hoger(mix(o1, b1, t), 0.04)], 0.04, ZWART);
      // Sneeuw blijft liggen op een deel van het vlak.
      const s0 = glas ? 0.62 : 0.3, s = [mix(o0, b0, s0), mix(o1, b1, s0 + 0.08), mix(o1, b1, 0.98), mix(o0, b0, 0.98)].map((q) => hoger(q, 0.1)); k.quad('snow', s[0], s[1], s[2], s[3]);
    };
    dakvlak(hW, vW, nZ, nK, 14, false); dakvlak(vO, hO, nK, nZ, 14, false);
    dakvlak(lW, gW, hW, mix(lW, nN, (15.35 - LAAG) / (NOK - LAAG)), 6, true); dakvlak(gO, lN, mix(lN, nN, (15.35 - LAAG) / (NOK - LAAG)), hO, 6, true);
    dakvlak(mix(lW, nN, (15.35 - LAAG) / (NOK - LAAG)), hW, nK, nN, 6, true); dakvlak(hO, mix(lN, nN, (15.35 - LAAG) / (NOK - LAAG)), nN, nK, 6, true);
    tube(k, 'metal', [hoger(nZ, 0.08), hoger(nN, 0.08)], 0.09, METAAL);

    // ---------- terras: een dichtgesneeuwde parasol met tafels en stoelen ----------
    const w0 = WANDEN[0], hoek = Math.atan2(-(w0.b[1] - w0.a[1]), w0.b[0] - w0.a[0]);
    k.at(0, 0, 0, hoek, () => {
      for (const b of BAKKEN) { k.box('plain', b, 0, 0.42, 0.56, 0.52, 0.56, 0x2a2d30, 0.05); k.lathe('plain', b, 0.42, [[0.02, 0.5], [0.25, 0.6], [0.17, 0.95], [0.21, 0.97], [0.12, 1.28], [0.15, 1.3], [0, 1.7]], 9, 0x274031); k.lathe('snow', b, 0.42, [[0.2, 1], [0.13, 1.28], [0, 1.3]], 9); k.lathe('snow', b, 0.42, [[0.1, 1.45], [0, 1.74]], 8); }
      const { x, z } = TERRAS, R = 1.75, y = 2.45, STOF = 0x7b7770;
      k.box('metal', x, 0, z, 0.7, 0.08, 0.7, 0x3a3d40); k.lathe('metal', x, z, [[0.035, 0], [0.035, 3.2]], 8, 0x8f9498);
      const h: P2[] = [[-R, R], [R, R], [R, -R], [-R, -R]]; h.forEach((p, i) => { const q = h[(i + 1) % 4], a: P3 = [x + p[0], y, z + p[1]], b: P3 = [x + q[0], y, z + q[1]], t: P3 = [x, y + 0.75, z];
        k.tri('plain', a, b, t, STOF); k.tri('plain', b, a, t, STOF); k.quad('plain', [a[0], y - 0.16, a[2]], [b[0], y - 0.16, b[2]], b, a, STOF); k.quad('plain', [b[0], y - 0.16, b[2]], [a[0], y - 0.16, a[2]], a, b, STOF);
        k.tri('snow', hoger(mix(a, t, 0.1), 0.06), hoger(mix(b, t, 0.1), 0.06), hoger(t, 0.07)); });
      for (const s of [-1, 1]) {
        const tx = x + s * 0.95; k.lathe('metal', tx, z, [[0.24, 0], [0.24, 0.03], [0.035, 0.06], [0.035, 0.72], [0.36, 0.73], [0.36, 0.76], [0, 0.76]], 12, 0x55595c); k.lathe('snow', tx, z, [[0.3, 0.76], [0.26, 0.8], [0, 0.81]], 10);
        for (const v of [-1, 1]) k.at(tx, 0, z + v * 0.72, v < 0 ? 0 : Math.PI, () => { // rieten stoel, met de rug van de tafel af
          const RIET = 0xb39468; k.box('plain', 0, 0.4, 0, 0.5, 0.06, 0.48, RIET, 0.03); k.box('plain', 0, 0.46, -0.22, 0.5, 0.42, 0.05, RIET); for (const sx of [-0.22, 0.22]) { k.box('plain', sx, 0.62, 0, 0.05, 0.05, 0.46, RIET); for (const sz of [-0.2, 0.2]) k.box('plain', sx, 0, sz, 0.045, sz > 0 ? 0.62 : 0.42, 0.045, RIET); }
        });
      }
    });
    const g = k.finish('waagplein-cafe'), bord = letters("CAFÉ DE WAAGBALK", 3, 0.36, '#f1e6c8', '#1b1d1f'), [bx, bz] = lok(wereld(w0, 4.85, 0.135)); bord.position.set(bx, 3.89, bz); bord.rotation.y = hoek; bord.name = 'waagplein-bord'; g.add(bord);
    return g;
  },
};
