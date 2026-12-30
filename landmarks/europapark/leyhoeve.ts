// Woonlandschap de Leyhoeve Groningen (AAS Architecten, 2018), Helperpark 258, Europapark.
// Vier evenwijdige woonvleugels met verspringende dakhoogten, verbonden door drie tussendelen rond diepe binnenhoven,
// en een laag, gastvrij entreepaviljoen aan de westkant (Helperpark).
// Plattegrond en hoogteprofiel komen uit de BAG (0014100022190967) en 3DBAG; gevelindeling, kozijnen, balkons en
// dakinrichting zijn naar de architectuur van het gebouw ontworpen (zonder merknamen, logo's of opschriften).
import { Kit, rng } from '../centrum/kit';
import type { Landmark } from '../centrum/types';

type XZ = [number, number];

// Exacte BAG-buitenring van pand 0014100022190967 (ground: 2.47, eave: 14.07, top: 30.3 m NAP).
const OUTER: XZ[] = [
  [1768.25, 1383.6], [1774.99, 1388.69], [1777.91, 1384.88], [1785.52, 1390.61],
  [1811.1, 1356.79], [1806.32, 1353.16], [1809.15, 1349.31], [1799.6, 1342.11],
  [1791.36, 1352.98], [1771.68, 1338.1], [1787.14, 1317.63], [1782.29, 1313.97],
  [1785.18, 1310.15], [1775.65, 1302.95], [1761.51, 1321.66], [1741.97, 1306.64],
  [1760.3, 1282.32], [1752.68, 1276.57], [1755.58, 1272.73], [1748.82, 1267.62],
  [1741.26, 1277.61], [1721.56, 1262.71], [1729.1, 1252.72], [1721.5, 1246.98],
  [1724.38, 1243.15], [1717.61, 1238.05], [1717.55, 1238.13], [1717.37, 1238.01],
  [1717.31, 1238.09], [1717.22, 1238.03], [1716.77, 1238.62], [1717.05, 1238.84],
  [1705.87, 1253.55], [1702.19, 1250.76], [1702.77, 1249.99], [1702.01, 1249.42],
  [1683.36, 1274.13], [1686.11, 1276.21], [1684.53, 1278.3], [1686.22, 1279.58],
  [1683.33, 1283.4], [1689.85, 1288.32], [1690.13, 1287.95], [1691.21, 1288.77],
  [1688.04, 1292.96], [1694.84, 1298.05], [1704.67, 1285.05], [1710.45, 1289.41],
  [1708.53, 1291.95], [1716.71, 1298.13], [1718.74, 1295.65], [1724.24, 1300.12],
  [1705.88, 1324.44], [1713.49, 1330.19], [1710.6, 1334.01], [1717.35, 1339.13],
  [1730.78, 1321.35], [1750.46, 1336.2], [1728.39, 1365.49], [1736, 1371.24],
  [1733.09, 1375.07], [1739.86, 1380.2], [1760.56, 1352.86], [1780.22, 1367.72],
];

// Lokaal orthogonaal assenstelsel (u langs de rug, v langs de vleugels), uit de hoofdas van de BAG-omtrek.
const CX = 1734.16;
const CZ = 1302.7;
const GROUND = 2.47;
const THETA = (37.1149 * Math.PI) / 180;
const BASE_Y = -1.6; // funderingsrok onder maaiveld zodat niets zweeft op glooiend terrein

// Bouwhoogten relatief aan ground = 2.47 m NAP (afgeleid uit 3DBAG-dakvlakken in tegel 8_6).
const PLINTH_H = 4.5; // ~7.0 m NAP: dubbelhoge entree-/horecaplint
const FLOOR_H = 3.4;  // woonlagen: tops op 7.9, 11.3, 14.7, 18.1, 21.5 m lokaal
const LEVELS = [PLINTH_H, 7.9, 11.3, 14.7, 18.1, 21.5, 24.9, 27.8]; // 27.8 lokaal = 30.27 m NAP
const H_CANOPY = 4.6; // ~7.1 m NAP: westelijk entreepaviljoen
const H_LINK_LOW = 17.9; // ~20.4 m NAP: lagere hofzijde van verbinding 1-2 en noordererker
const H_MID = 21.5;   // ~24.0 m NAP: hoofdkroonlijst oosthelften en verbindende vleugels
const H_TALL = 25.6;  // ~28.1 m NAP: hogere westhelft van elke woonvleugel
const H_CAP = 27.8;   // ~30.3 m NAP: verhoogde koppen op de noord- en zuideinden

// Kleurenpalet: warm zand-/crèmekleurig metselwerk met lichte kalksteenbanden en donker antraciet staal.
const BAND = 0xe6dfd1;
const PLINTH_BRICK = 0xc3b7a1;
const MULLION = 0x34393e;
const RAIL = 0x3f464d;
const ROOF_DARK = 0x4b5158;
const BALC_BACK = 0xb9ac95;
const MECH = 0x626970;

interface Block {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  h: number;
  brick: number;
  kind: 'wing' | 'link' | 'canopy' | 'cap';
  /** Optionele dakopbouw (installatiescherm) in lokale coördinaten. */
  mech?: boolean;
}

// Alle blokken liggen exact binnen de 64-punts BAG-omtrek; per vleugel vormt de westhelft de hogere rug (28.1 m NAP)
// met koppen tot 30.3 m NAP, en springt de oosthelft een volle woonlaag terug (24.0 m NAP).
const BLOCKS: Block[] = [
  // Westelijk entreepaviljoen (Helperpark, u = -57.8..-52.2)
  { u0: -57.75, u1: -52.2, v0: -23.09, v1: 7.87, h: H_CANOPY, brick: 0xd5c9b3, kind: 'canopy' },
  { u0: -54.3, u1: -52.2, v0: 7.87, v1: 10.49, h: H_CANOPY, brick: 0xd5c9b3, kind: 'canopy' },

  // Vleugel 1 (west, zandsteen)
  { u0: -52.2, u1: -43.72, v0: -41.58, v1: 15.28, h: H_TALL, brick: 0xd8ccb5, kind: 'wing', mech: true },
  { u0: -52.2, u1: -43.72, v0: -41.58, v1: -29.2, h: H_CAP, brick: 0xd8ccb5, kind: 'cap' },
  { u0: -52.2, u1: -43.72, v0: 4.5, v1: 15.28, h: H_CAP, brick: 0xd8ccb5, kind: 'cap' },
  { u0: -43.72, u1: -34.17, v0: -36.8, v1: 20.04, h: H_MID, brick: 0xd8ccb5, kind: 'wing' },

  // Verbinding 1-2 (met lager hofgedeelte aan zuid en noordererker)
  { u0: -34.17, u1: -9.47, v0: -24.29, v1: -16.0, h: H_LINK_LOW, brick: 0xd3c6ae, kind: 'link' },
  { u0: -34.17, u1: -9.47, v0: -16.0, v1: 3.72, h: H_MID, brick: 0xd3c6ae, kind: 'link' },
  { u0: -26.92, u1: -16.6, v0: 3.72, v1: 6.89, h: H_LINK_LOW, brick: 0xd3c6ae, kind: 'link' },

  // Vleugel 2 (crème-zand)
  { u0: -9.47, u1: -1.0, v0: -36.82, v1: 34.4, h: H_TALL, brick: 0xe0d6c2, kind: 'wing', mech: true },
  { u0: -9.47, u1: -1.0, v0: -36.82, v1: -24.2, h: H_CAP, brick: 0xe0d6c2, kind: 'cap' },
  { u0: -9.47, u1: -1.0, v0: 21.6, v1: 34.4, h: H_CAP, brick: 0xe0d6c2, kind: 'cap' },
  { u0: -1.0, u1: 8.58, v0: -32.02, v1: 39.18, h: H_MID, brick: 0xe0d6c2, kind: 'wing' },

  // Verbinding 2-3
  { u0: 8.58, u1: 33.24, v0: -1.5, v1: 16.9, h: H_MID, brick: 0xd1c4ac, kind: 'link' },

  // Vleugel 3 (warmer zandsteen)
  { u0: 33.24, u1: 42.82, v0: -24.84, v1: 53.55, h: H_TALL, brick: 0xcfc0a6, kind: 'wing', mech: true },
  { u0: 33.24, u1: 42.82, v0: -24.84, v1: -12.4, h: H_CAP, brick: 0xcfc0a6, kind: 'cap' },
  { u0: 33.24, u1: 42.82, v0: 40.6, v1: 53.55, h: H_CAP, brick: 0xcfc0a6, kind: 'cap' },
  { u0: 42.82, u1: 51.3, v0: -20.06, v1: 58.36, h: H_MID, brick: 0xcfc0a6, kind: 'wing' },

  // Verbinding 3-4
  { u0: 51.3, u1: 75.96, v0: 5.58, v1: 24.06, h: H_MID, brick: 0xd4c7af, kind: 'link' },

  // Vleugel 4 (oost, zacht zand)
  { u0: 75.96, u1: 84.47, v0: -8.06, v1: 43.93, h: H_TALL, brick: 0xd6c9b2, kind: 'wing', mech: true },
  { u0: 75.96, u1: 84.47, v0: -8.06, v1: 4.4, h: H_CAP, brick: 0xd6c9b2, kind: 'cap' },
  { u0: 75.96, u1: 84.47, v0: 31.6, v1: 43.93, h: H_CAP, brick: 0xd6c9b2, kind: 'cap' },
  { u0: 84.47, u1: 94.0, v0: -3.29, v1: 39.12, h: H_MID, brick: 0xd6c9b2, kind: 'wing' },
];

type Span = [number, number];
/** Trek een lijst afdekkende intervallen af van [a, b] zodat er geen dubbele wanden of z-fighting ontstaan. */
function subtractSpans(a: number, b: number, cuts: Span[]): Span[] {
  let out: Span[] = [[a, b]];
  for (const [c0, c1] of cuts) {
    const next: Span[] = [];
    for (const [s0, s1] of out) {
      if (c1 <= s0 + 0.05 || c0 >= s1 - 0.05) next.push([s0, s1]);
      else {
        if (c0 > s0 + 0.05) next.push([s0, c0]);
        if (c1 < s1 - 0.05) next.push([c1, s1]);
      }
    }
    out = next;
  }
  return out;
}

const blockBottom = (b: Block) => (b.kind === 'cap' ? H_TALL - 0.25 : BASE_Y);

/** Geef alle zichtbare [s0, s1]-segmenten langs een zijde terug (alleen niet-afgedekte stukken op een gegeven hoogteband). */
function exposedFaceSpans(
  bi: number,
  side: 'u0' | 'u1' | 'v0' | 'v1',
  yProbe: number,
): Span[] {
  const b = BLOCKS[bi];
  const eps = 0.25;
  const cuts: Span[] = [];
  for (let j = 0; j < BLOCKS.length; j++) {
    if (j === bi) continue;
    const o = BLOCKS[j];
    const oBot = blockBottom(o);
    if (o.h <= yProbe + 0.05 || oBot > yProbe - 0.05) continue;
    if (side === 'u0' && o.u0 < b.u0 + eps && o.u1 >= b.u0 - eps) cuts.push([o.v0, o.v1]);
    else if (side === 'u1' && o.u1 > b.u1 - eps && o.u0 <= b.u1 + eps) cuts.push([o.v0, o.v1]);
    else if (side === 'v0' && o.v0 < b.v0 + eps && o.v1 >= b.v0 - eps) cuts.push([o.u0, o.u1]);
    else if (side === 'v1' && o.v1 > b.v1 - eps && o.v0 <= b.v1 + eps) cuts.push([o.u0, o.u1]);
  }
  return side === 'u0' || side === 'u1' ? subtractSpans(b.v0, b.v1, cuts) : subtractSpans(b.u0, b.u1, cuts);
}

/** Kleine rechthoekige gevelstrip (voor+boven+onder) zonder overbodige achtervlakken. */
function ledge(k: Kit, mat: 'plain' | 'brick' | 'metal' | 'snow', x: number, y: number, z: number, w: number, h: number, d: number, color: number, snow = 0) {
  const a = x - w / 2, b = x + w / 2, t = y + h;
  k.quad(mat, [a, y, z + d], [b, y, z + d], [b, t, z + d], [a, t, z + d], color); // voor
  k.quad(mat, [a, t, z + d], [b, t, z + d], [b, t, z], [a, t, z], color); // boven
  k.quad(mat, [a, y, z], [b, y, z], [b, y, z + d], [a, y, z + d], color); // onder
  if (snow > 0) {
    k.quad('snow', [a + 0.04, t + snow, z + d - 0.02], [b - 0.04, t + snow, z + d - 0.02], [b - 0.04, t + snow, z + 0.02], [a + 0.04, t + snow, z + 0.02]);
  }
}

/** Uitkragende balkonschijf (5 zichtbare vlakken + vlakke sneeuwlaag — 12 tris i.p.v. ~48). */
function balcSlab(k: Kit, x: number, y: number, w: number, h: number, d: number, color: number, snow = 0.04) {
  const a = x - w / 2, b = x + w / 2, t = y + h;
  k.quad('plain', [a, y, d], [b, y, d], [b, t, d], [a, t, d], color); // voor
  k.quad('plain', [b, y, d], [b, y, 0], [b, t, 0], [b, t, d], color); // rechts
  k.quad('plain', [a, y, 0], [a, y, d], [a, t, d], [a, t, 0], color); // links
  k.quad('plain', [a, t, d], [b, t, d], [b, t, 0], [a, t, 0], color); // boven
  k.quad('plain', [a, y, 0], [b, y, 0], [b, y, d], [a, y, d], color); // onder
  if (snow > 0) {
    k.quad('snow', [a + 0.06, t + snow, d - 0.08], [b - 0.06, t + snow, d - 0.08], [b - 0.06, t + snow, 0.06], [a + 0.06, t + snow, 0.06]);
  }
}

/** Slanke 3-vlaks penant zonder verborgen achter-, boven- en ondervlak (6 tris i.p.v. 12). */
function pier3(k: Kit, mat: 'brick' | 'plain', x: number, y: number, w: number, h: number, d: number, color: number) {
  const a = x - w / 2, b = x + w / 2, t = y + h;
  k.quad(mat, [a, y, d], [b, y, d], [b, t, d], [a, t, d], color);
  k.quad(mat, [b, y, d], [b, y, 0], [b, t, 0], [b, t, d], color);
  k.quad(mat, [a, y, 0], [a, y, d], [a, t, d], [a, t, 0], color);
}

/** Lichtgewicht balkonshek in donker antraciet (leuning + stijlen + optional middenregel & zijstangen). */
function balcRail(k: Kit, x: number, y0: number, w: number, d: number, hi: boolean) {
  const a = x - w / 2, b = x + w / 2, z = d - 0.04, t = y0 + 1.04;
  // Bovenleuning (voor + boven = 4 tris)
  k.quad('metal', [a, t - 0.06, z + 0.03], [b, t - 0.06, z + 0.03], [b, t, z + 0.03], [a, t, z + 0.03], RAIL);
  k.quad('metal', [a, t, z + 0.03], [b, t, z + 0.03], [b, t, z - 0.03], [a, t, z - 0.03], RAIL);
  // Twee eindstijlen (voor + buiten = 4 tris)
  k.quad('metal', [a, y0, z + 0.03], [a + 0.06, y0, z + 0.03], [a + 0.06, t, z + 0.03], [a, t, z + 0.03], RAIL);
  k.quad('metal', [b - 0.06, y0, z + 0.03], [b, y0, z + 0.03], [b, t, z + 0.03], [b - 0.06, t, z + 0.03], RAIL);
  if (hi) {
    // Middenregel en twee zijleuningen (voor+boven = 6 tris -> totaal 14 tris i.p.v. 72!)
    k.quad('metal', [a, y0 + 0.56, z + 0.02], [b, y0 + 0.56, z + 0.02], [b, y0 + 0.61, z + 0.02], [a, y0 + 0.61, z + 0.02], RAIL);
    k.quad('metal', [a, t - 0.05, 0], [a, t - 0.05, z], [a, t, z], [a, t, 0], RAIL);
    k.quad('metal', [b, t - 0.05, z], [b, t - 0.05, 0], [b, t, 0], [b, t, z], RAIL);
  }
}

export const leyhoeve: Landmark = {
  id: 'leyhoeve',
  name: 'Woonlandschap de Leyhoeve',
  replaces: ['0014100022190967'],
  position: [CX, GROUND, CZ],
  rotationY: 0,
  colliders: [{ outer: OUTER, y0: 1.5, y1: 31 }],
  build({ quality }) {
    const k = new Kit(quality);
    const hi = quality === 'high';
    const r = rng(20180258);

    k.at(0, 0, 0, -THETA, () => {
      // 1. Gesloten basisrompen (tot onder maaiveld), daken, borstweringen en sneeuwdekens.
      BLOCKS.forEach((b, bi) => {
        const w = b.u1 - b.u0;
        const d = b.v1 - b.v0;
        const cu = (b.u0 + b.u1) / 2;
        const cv = (b.v0 + b.v1) / 2;
        const isCanopy = b.kind === 'canopy';

        // Alleen een dichte romp voor niet-overlappende dakhogten; voor de 'cap'-blokken loopt de romp vanaf H_TALL - 0.25.
        const bodyBottom = blockBottom(b);
        const bodyH = b.h - bodyBottom;
        if (isCanopy) {
          // Open glazen entreepaviljoen met slanke kolommen en uitstekend kalkstenen luifeldak.
          k.box('plain', cu, BASE_Y, cv, w - 0.2, 1.65, d - 0.2, PLINTH_BRICK); // lage plint tot straatpeil
          k.box('plain', cu, b.h - 0.58, cv, w + 0.35, 0.58, d + 0.35, BAND, 0.16);
          // Verlichte glazen entreebox, iets teruggezet onder de luifel.
          const gx0 = b.u0 + 0.9, gx1 = b.u1 + 0.05;
          const gz0 = b.v0 + 0.85, gz1 = b.v1 - 0.85;
          if (gx1 > gx0 + 0.5 && gz1 > gz0 + 1.0) {
            const gw = gx1 - gx0, gd = gz1 - gz0, gcu = (gx0 + gx1) / 2, gcv = (gz0 + gz1) / 2;
            k.box('window-lit', gcu, 0.0, gcv, gw, b.h - 0.58, gd);
            // Slanke donkere kolommen, kalfregel en glasroeden langs de luifelrand.
            const vStep = 4.4;
            const nV = Math.max(1, Math.round(d / vStep));
            for (let i = 0; i <= nV; i++) {
              const vz = b.v0 + 0.18 + (i / nV) * (d - 0.36);
              k.box('metal', b.u0 + 0.02, 0, vz, 0.22, b.h - 0.55, 0.22, MULLION);
              if (vz > gz0 + 0.2 && vz < gz1 - 0.2) {
                k.quad('plain', [gx0 - 0.02, 0, vz - 0.05], [gx0 - 0.02, 0, vz + 0.05], [gx0 - 0.02, b.h - 0.58, vz + 0.05], [gx0 - 0.02, b.h - 0.58, vz - 0.05], MULLION);
              }
            }
            // Horizontale kalfregel langs de westgevel van het entreepaviljoen.
            k.quad('plain', [gx0 - 0.03, 2.75, gz0], [gx0 - 0.03, 2.75, gz1], [gx0 - 0.03, 2.86, gz1], [gx0 - 0.03, 2.86, gz0], MULLION);
            // Enkele glasroeden op kopse zijkanten.
            k.quad('plain', [gx0, 2.75, gz1 + 0.03], [gx1, 2.75, gz1 + 0.03], [gx1, 2.86, gz1 + 0.03], [gx0, 2.86, gz1 + 0.03], MULLION);
            k.quad('plain', [gx1, 2.75, gz0 - 0.03], [gx0, 2.75, gz0 - 0.03], [gx0, 2.86, gz0 - 0.03], [gx1, 2.86, gz0 - 0.03], MULLION);
          }
          return;
        }

        // Volle metselwerkromp van onder maaiveld tot dakrand.
        k.box('brick', cu, bodyBottom, cv, w, bodyH, d, b.brick);

        // Dakvlak, lage dakrand (parapet) en sneeuwdeken.
        k.quad('plain', [b.u0, b.h + 0.008, b.v1], [b.u1, b.h + 0.008, b.v1], [b.u1, b.h + 0.008, b.v0], [b.u0, b.h + 0.008, b.v0], ROOF_DARK);
        k.box('snow', cu, b.h + 0.012, cv, Math.max(0.5, w - 0.55), 0.16, Math.max(0.5, d - 0.55));

        const parapetH = 0.42;
        const capW = 0.34;
        // Parapet langs de vrije dakranden (voorkomt zwevende stroken binnenin verhoogde koppen).
        for (const side of ['u0', 'u1', 'v0', 'v1'] as const) {
          for (const [s0, s1] of exposedFaceSpans(bi, side, b.h - 0.1)) {
            const len = s1 - s0;
            if (len < 0.8) continue;
            const sm = (s0 + s1) / 2;
            if (side === 'u0') { k.box('plain', b.u0 + capW / 2, b.h, sm, capW, parapetH, len, BAND); k.quad('snow', [b.u0 + 0.04, b.h + parapetH + 0.01, s1], [b.u0 + capW - 0.04, b.h + parapetH + 0.01, s1], [b.u0 + capW - 0.04, b.h + parapetH + 0.01, s0], [b.u0 + 0.04, b.h + parapetH + 0.01, s0]); }
            else if (side === 'u1') { k.box('plain', b.u1 - capW / 2, b.h, sm, capW, parapetH, len, BAND); k.quad('snow', [b.u1 - capW + 0.04, b.h + parapetH + 0.01, s1], [b.u1 - 0.04, b.h + parapetH + 0.01, s1], [b.u1 - 0.04, b.h + parapetH + 0.01, s0], [b.u1 - capW + 0.04, b.h + parapetH + 0.01, s0]); }
            else if (side === 'v0') { k.box('plain', sm, b.h, b.v0 + capW / 2, len, parapetH, capW, BAND); k.quad('snow', [s0, b.h + parapetH + 0.01, b.v0 + capW - 0.04], [s1, b.h + parapetH + 0.01, b.v0 + capW - 0.04], [s1, b.h + parapetH + 0.01, b.v0 + 0.04], [s0, b.h + parapetH + 0.01, b.v0 + 0.04]); }
            else { k.box('plain', sm, b.h, b.v1 - capW / 2, len, parapetH, capW, BAND); k.quad('snow', [s0, b.h + parapetH + 0.01, b.v1 - 0.04], [s1, b.h + parapetH + 0.01, b.v1 - 0.04], [s1, b.h + parapetH + 0.01, b.v1 - capW + 0.04], [s0, b.h + parapetH + 0.01, b.v1 - capW + 0.04]); }
          }
        }

        // Bescheiden installatieschermen op de hoge vleugeldaken (geen logo's, strakke antraciet lamellen).
        if (b.mech) {
          const mw = Math.min(4.2, w - 2.6);
          const md = Math.min(11.0, d * 0.24);
          k.box('metal', cu, b.h + 0.05, cv, mw, 1.55, md, MECH, 0.12);
          if (hi) k.box('plain', cu, b.h + 1.56, cv, mw + 0.14, 0.12, md + 0.14, MULLION);
        }

        // 2. Gevelbanden, terugliggende ramen, metselwerkpenanten en balkons/loggia's op alle zichtbare zijden.
        const sidesCfg: { side: 'u0' | 'u1' | 'v0' | 'v1'; rotY: number; fix: number; outward: number }[] = [
          { side: 'v1', rotY: 0, fix: b.v1, outward: 1 },
          { side: 'v0', rotY: Math.PI, fix: b.v0, outward: 1 },
          { side: 'u1', rotY: Math.PI / 2, fix: b.u1, outward: 1 },
          { side: 'u0', rotY: -Math.PI / 2, fix: b.u0, outward: 1 },
        ];

        for (const cfg of sidesCfg) {
          const isEndFace = cfg.side === 'v0' || cfg.side === 'v1';
          // Bepaal welke woonlagen op deze zijde voorkomen.
          const upperFloors = LEVELS.slice(0, -1).filter((y) => y + 1.2 < b.h && y >= bodyBottom - 0.1);
          // Gebruik de laagste zichtbare laag als probe voor bandsegmenten; per vloer filteren we exact tegen buurblokken.
          for (const yFloor of upperFloors) {
            const spans = exposedFaceSpans(bi, cfg.side, yFloor + 1.5);
            const floorTop = yFloor === PLINTH_H && b.h < 8 ? b.h : Math.min(b.h, yFloor + FLOOR_H);
            const winH = Math.min(2.35, floorTop - yFloor - 0.65);
            if (winH < 1.1) continue;

            for (const [s0, s1] of spans) {
              const segLen = s1 - s0;
              if (segLen < 1.4) continue;
              const sm = (s0 + s1) / 2;
              const isU = cfg.side === 'u0' || cfg.side === 'u1';
              const ox = isU ? cfg.fix : sm;
              const oz = isU ? sm : cfg.fix;
              const flipS = cfg.side === 'v0' || cfg.side === 'u1';
              // Plaats lokaal vlak met x langs de gevel, +z naar buiten, oorsprong in midden segment.
              k.at(ox, 0, oz, cfg.rotY, () => {
                // Horizontale lichte kalksteen vloerband (met dunne sneeuwrand in high quality).
                ledge(k, 'plain', 0, yFloor - 0.18, 0, segLen, 0.28, 0.22, BAND, hi && yFloor > PLINTH_H ? 0.04 : 0);

                // Ritme van grote woonramen met verdiepte kozijnen en afwisselend verlichte kamers (~32%).
                const bayTarget = isEndFace ? 4.0 : 4.4;
                const nBays = Math.max(1, Math.round(segLen / bayTarget));
                const bayW = segLen / nBays;

                // Verticale metselwerkpenanten tussen de traveeën (3-vlaks, 6 tris per penant).
                if (hi && nBays > 1) {
                  for (let i = 1; i < nBays; i++) {
                    const px = -segLen / 2 + i * bayW;
                    pier3(k, 'brick', px, yFloor + 0.1, 0.42, floorTop - yFloor - 0.28, 0.14, b.brick);
                  }
                }

                for (let c = 0; c < nBays; c++) {
                  const bx = -segLen / 2 + (c + 0.5) * bayW;
                  const hashKey = flipS ? nBays - 1 - c : c;
                  // Loggia/balkon op ca. 1 op 3 geveltraveeën (nooit op bovenste cap-kop als die te smal is, wel op vleugels en links).
                  const wantBalcony =
                    b.kind !== 'canopy' &&
                    segLen >= 7.5 &&
                    yFloor >= PLINTH_H &&
                    yFloor < H_CAP - 1.5 &&
                    bayW >= 3.2 &&
                    ((hashKey + Math.round(yFloor) + bi) % 3 === 1);

                  const ww = Math.min(bayW - 0.72, wantBalcony ? bayW - 0.6 : bayW - 0.85);
                  const wy = wantBalcony ? yFloor + 0.1 : yFloor + 0.32;
                  const wh = wantBalcony ? Math.min(2.6, floorTop - yFloor - 0.46) : winH;
                  const lit = r() < 0.32;
                  const glassMat = lit ? 'window-lit' : 'glass';

                  if (wantBalcony) {
                    // Uitkragend balkon / half-verdiepte loggia met donkere spijlrelings en sneeuwstrip.
                    const balcD = 1.15;
                    const balcW = bayW - 0.35;
                    // Donkere schaduwrijke achterwand rond het kozijn.
                    k.quad('plain', [bx - balcW / 2, yFloor + 0.1, 0.02], [bx + balcW / 2, yFloor + 0.1, 0.02], [bx + balcW / 2, floorTop - 0.18, 0.02], [bx - balcW / 2, floorTop - 0.18, 0.02], BALC_BACK);
                    k.quad(glassMat, [bx - ww / 2, wy, 0.045], [bx + ww / 2, wy, 0.045], [bx + ww / 2, wy + wh, 0.045], [bx - ww / 2, wy + wh, 0.045]);
                    if (hi) {
                      k.quad('plain', [bx - 0.045, wy, 0.06], [bx + 0.045, wy, 0.06], [bx + 0.045, wy + wh, 0.06], [bx - 0.045, wy + wh, 0.06], MULLION);
                    }
                    // Balkonplaat met lichte betonrand en vlakke sneeuwlaag.
                    balcSlab(k, bx, yFloor - 0.16, balcW, 0.24, balcD, BAND, 0.04);
                    // Slank donker antraciet balustradehek.
                    balcRail(k, bx, yFloor + 0.08, balcW, balcD, hi);
                  } else {
                    // Strak verdiept woonraam met antraciet middenstijl en (in high) lichte lekdorpel.
                    k.quad(glassMat, [bx - ww / 2, wy, 0.045], [bx + ww / 2, wy, 0.045], [bx + ww / 2, wy + wh, 0.045], [bx - ww / 2, wy + wh, 0.045]);
                    if (hi) {
                      k.quad('plain', [bx - 0.045, wy, 0.062], [bx + 0.045, wy, 0.062], [bx + 0.045, wy + wh, 0.062], [bx - 0.045, wy + wh, 0.062], MULLION);
                      k.quad('plain', [bx - ww / 2, wy + wh * 0.62, 0.062], [bx + ww / 2, wy + wh * 0.62, 0.062], [bx + ww / 2, wy + wh * 0.62 + 0.07, 0.062], [bx - ww / 2, wy + wh * 0.62 + 0.07, 0.062], MULLION);
                      // Smalle vensterbank.
                      k.quad('plain', [bx - ww / 2 - 0.05, wy - 0.07, 0.14], [bx + ww / 2 + 0.05, wy - 0.07, 0.14], [bx + ww / 2 + 0.05, wy + 0.01, 0.14], [bx - ww / 2 - 0.05, wy + 0.01, 0.14], BAND);
                    }
                  }
                }
              });
            }
          }

          // 3. Dubbelhoge, transparante en warm verlichte hospitality-plint op de begane grond (y = 0..4.5 m).
          if (bodyBottom < PLINTH_H - 1.0) {
            const plinthSpans = exposedFaceSpans(bi, cfg.side, 2.0);
            for (const [s0, s1] of plinthSpans) {
              const segLen = s1 - s0;
              if (segLen < 1.5) continue;
              const sm = (s0 + s1) / 2;
              const isU = cfg.side === 'u0' || cfg.side === 'u1';
              const ox = isU ? cfg.fix : sm;
              const oz = isU ? sm : cfg.fix;
              k.at(ox, 0, oz, cfg.rotY, () => {
                // Stevige plintband tot maaiveld en doorlopend maaiveld-aansluitend sokkeltje.
                k.quad('plain', [-segLen / 2, BASE_Y, 0.03], [segLen / 2, BASE_Y, 0.03], [segLen / 2, 0.35, 0.03], [-segLen / 2, 0.35, 0.03], PLINTH_BRICK);
                const nG = Math.max(1, Math.round(segLen / 4.2));
                const gw = segLen / nG;
                for (let c = 0; c < nG; c++) {
                  const gx = -segLen / 2 + (c + 0.5) * gw;
                  const paneW = gw - 0.65;
                  const lit = r() < 0.6;
                  k.quad(lit ? 'window-lit' : 'glass', [gx - paneW / 2, 0.35, 0.04], [gx + paneW / 2, 0.35, 0.04], [gx + paneW / 2, PLINTH_H - 0.38, 0.04], [gx - paneW / 2, PLINTH_H - 0.38, 0.04]);
                  if (hi) {
                    // Slanke antraciet stijlen en kalfregel in de hoge pui.
                    k.quad('plain', [gx - 0.05, 0.35, 0.06], [gx + 0.05, 0.35, 0.06], [gx + 0.05, PLINTH_H - 0.38, 0.06], [gx - 0.05, PLINTH_H - 0.38, 0.06], MULLION);
                    k.quad('plain', [gx - paneW / 2, 2.75, 0.06], [gx + paneW / 2, 2.75, 0.06], [gx + paneW / 2, 2.85, 0.06], [gx - paneW / 2, 2.85, 0.06], MULLION);
                  }
                  if (c < nG - 1) {
                    pier3(k, 'plain', -segLen / 2 + (c + 1) * gw, BASE_Y, 0.56, PLINTH_H - BASE_Y - 0.18, 0.2, PLINTH_BRICK);
                  }
                }
              });
            }
          }
        }
      });
    });

    return k.finish('leyhoeve');
  },
};
