// The bridges around the diep, except the H.N. Werkmanbrug. Positions, outlines and deck heights come from the map
// data (BGT and AHN); the free height underneath is a choice of the game, not a measurement.
import type { Kit, P2, P3 } from './kit';
import type { Landmark } from './types';
import { BRICK, SNOW, STONE, beam, blob, dist, hexa, house, limb, mix, rail, torus, type Collider } from './bruggen-kit';
import { buildBridge, type Bridge, type Clearance } from './bruggen-span';

const BRONZE = 0x5d7a66, COPPER = 0x6fa58d, BLACK = 0x23282a, WHITE = 0xe8eae6, GRANITE = 0xa39c92;

/** Octagon or other house footprint in the data as a collider. */
const solid = (outer: P2[], y0: number, y1: number): Collider => ({ outer, y0, y1 });

/** The tern on a ball that crowns the Museumbrug house. */
function tern(k: Kit, x: number, y: number, z: number): void {
  k.at(x, y, z, 0.6, () => {
    k.cylinder('metal', COPPER, 0, -0.1, 0, 0.16, 0.25, 8, 0.09);
    blob(k, 'metal', COPPER, 0, 0.32, 0, 0.21, 0.21, 10);
    limb(k, 'metal', COPPER, [0, 0.62, -0.3], [0, 0.72, 0.28], 0.05, 0.085, 6);
    limb(k, 'metal', COPPER, [0, 0.74, 0.32], [0, 0.66, 0.56], 0.05, 0.008, 5);
    limb(k, 'metal', COPPER, [0, 0.62, -0.3], [0, 0.68, -0.62], 0.04, 0.01, 4);
    limb(k, 'metal', COPPER, [0, 0.5, 0.02], [0, 0.66, 0.02], 0.03, 0.03, 5);
    // Raised wings: three tapering solid pieces each.
    for (const s of [-1, 1]) {
      const p: [number, number, number, number][] = [[0.05, 0.72, 0, 0.17], [0.22, 1.05, -0.03, 0.16], [0.27, 1.4, -0.1, 0.11], [0.2, 1.78, -0.22, 0.02]];
      for (let i = 0; i < 3; i++) {
        const [a, b] = [p[i], p[i + 1]];
        for (const f of [-1, 1]) {
          const q = (v: typeof a, e: number): P3 => [s * v[0] + f * 0.012, v[1], v[2] + e * v[3]];
          if (f > 0) k.quad('metal', COPPER, q(a, 1), q(a, -1), q(b, -1), q(b, 1)); else k.quad('metal', COPPER, q(a, -1), q(a, 1), q(b, 1), q(b, -1));
        }
      }
    }
  });
}

/** Crouching stone figure for the Kijk in 't Jatbrug pylons, facing +z. */
function stoneFigure(k: Kit, variant: number): void {
  const c = 0xb5aea2, m = 'plain';
  k.box(m, c, 0, 0, 0.1, 0.62, 0.14, 0.62);
  limb(k, m, c, [0, 0.2, 0], [0, 0.95, 0.03], 0.25, 0.2, 8);
  blob(k, m, c, 0, 1.22, 0.07, 0.15, 0.18, 8);
  for (const s of [-1, 1]) {
    limb(k, m, c, [s * 0.13, 0.3, 0.05], [s * 0.17, 0.62, 0.32], 0.11, 0.09, 6);
    limb(k, m, c, [s * 0.17, 0.6, 0.32], [s * 0.15, 0.14, 0.3], 0.09, 0.06, 6);
    limb(k, m, c, [s * 0.23, 0.9, 0.02], [s * 0.25, 0.64, 0.2], 0.075, 0.06, 6);
    limb(k, m, c, [s * 0.25, 0.64, 0.2], variant % 2 ? [s * 0.05, 0.72, 0.36] : [s * 0.08, 1.02, 0.24], 0.06, 0.045, 6);
  }
  if (variant > 1) blob(k, m, c, 0, 0.78, 0.38, 0.13, 0.13, 7);
  k.snow(0, 1.38, 0.05, 0.2, 0.2, 0.05);
}

/** Bronze youth with one foot on a lying animal, about 2 m, on the Herebrug pedestal; faces +z. */
function bronzeYouth(k: Kit): void {
  const m = 'metal', c = 0x738a68;
  k.box(m, c, 0, 0, 0, 0.6, 0.12, 1.3);
  k.at(0, 0.4, 0, 0, () => limb(k, m, c, [0, 0, -0.5], [0, 0.04, 0.4], 0.27, 0.24, 9));
  limb(k, m, c, [0, 0.48, 0.36], [0.02, 0.72, 0.6], 0.15, 0.1); blob(k, m, c, 0.02, 0.78, 0.64, 0.12, 0.12);
  for (const s of [-1, 1]) { limb(k, m, c, [s * 0.07, 0.84, 0.58], [s * 0.2, 0.98, 0.5], 0.035, 0.012, 5); limb(k, m, c, [s * 0.2, 0.3, 0.3], [s * 0.22, 0.14, 0.62], 0.08, 0.05, 6); }
  // Standing leg, raised leg, trunk, head and arms.
  limb(k, m, c, [-0.09, 0.62, -0.2], [-0.1, 1.05, -0.2], 0.065, 0.085); limb(k, m, c, [-0.1, 1.05, -0.2], [-0.07, 1.5, -0.15], 0.085, 0.11);
  limb(k, m, c, [0.09, 1.48, -0.13], [0.11, 1.42, 0.32], 0.115, 0.085); limb(k, m, c, [0.11, 1.42, 0.32], [0.1, 0.82, 0.3], 0.085, 0.05);
  limb(k, m, c, [0.1, 0.78, 0.26], [0.1, 0.75, 0.48], 0.05, 0.035, 6);
  limb(k, m, c, [0, 1.46, -0.15], [0, 1.78, -0.14], 0.16, 0.15, 9); limb(k, m, c, [0, 1.74, -0.14], [0, 2.1, -0.12], 0.15, 0.19, 9);
  limb(k, m, c, [0, 2.1, -0.12], [0, 2.28, -0.09], 0.07, 0.06, 6); blob(k, m, c, 0, 2.42, -0.06, 0.115, 0.15, 9); blob(k, m, c, 0, 2.48, -0.09, 0.13, 0.12, 9);
  for (const s of [-1, 1]) { limb(k, m, c, [s * 0.22, 2.08, -0.13], [s * 0.3, 1.76, -0.2], 0.065, 0.05, 6); limb(k, m, c, [s * 0.3, 1.76, -0.2], [s * 0.18, 1.52, 0], 0.05, 0.035, 6); }
  k.snow(0, 2.58, -0.08, 0.2, 0.2, 0.05); k.snow(0, 0.66, -0.4, 0.34, 0.3, 0.06);
}

/** Heap of bronze tyres with a mast of wheels, Emmabrug. */
function tyres(k: Kit): void {
  const r = k.rand, m = 'metal';
  for (let i = 0; i < 26; i++) {
    const row = i < 11 ? 0 : i < 20 ? 1 : 2, count = [11, 9, 6][row], f = (i - [0, 11, 20][row]) / (count - 1);
    const x = (f - 0.5) * (2.7 - row * 0.45), R = 0.24 + r() * 0.1;
    k.at(x, 0.34 + row * 0.43 + r() * 0.06, (r() - 0.5) * 0.6, r() * 3, () => torus(k, m, BRONZE, R, 0.1, 11, 6), (r() - 0.5) * 0.9);
  }
  const wheel = (x: number, y: number, z: number, R: number, ry: number, rx: number) => k.at(x, y, z, ry, () => {
    torus(k, m, BRONZE, R, 0.05, 14, 5);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; k.bar(m, BRONZE, [Math.cos(a) * R, Math.sin(a) * R, 0], [-Math.cos(a) * R, -Math.sin(a) * R, 0], 0.05); }
  }, rx);
  limb(k, m, BRONZE, [0.75, 0.9, 0], [0.95, 3.1, 0], 0.11, 0.07, 7);
  wheel(0.88, 1.95, 0.12, 0.42, 0.3, 0.1); wheel(0.95, 2.95, 0, 0.45, 0.5, 1.15); wheel(0.97, 3.1, 0, 0.36, 0.1, 0.35);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 0.9 + (i % 3) * 0.35; limb(k, m, BRONZE, [Math.cos(a) * 0.7, y, 0], [Math.cos(a) * 1.05, y + 0.45, Math.sin(a) * 0.35], 0.07, 0.05, 6); }
  k.bar(m, BRONZE, [0.5, 3.25, 0], [1.6, 3.5, 0.2], 0.08); k.bar(m, BRONZE, [0.95, 2.9, -0.3], [1.15, 3.75, 0.25], 0.07);
  k.snow(-0.3, 1.42, 0, 1.3, 0.35, 0.08);
}

/** Pale metal panel between two tapering concrete pylons, Herebrug. Local x along the parapet. */
function herePanel(k: Kit): void {
  for (const s of [-1, 1]) {
    hexa(k, 'plain', GRANITE, [[s * 0.78, -0.25], [s * 1.2, -0.25], [s * 1.2, 0.25], [s * 0.78, 0.25]], -0.3, 1.5, 'b');
    k.snow(s * 0.99, 1.5, 0, 0.44, 0.5, 0.1);
  }
  k.box('plain', GRANITE, 0, -0.3, 0, 1.56, 0.5, 0.4, 'be'); k.snow(0, 0.2, 0, 1.5, 0.36, 0.08);
  const bar = (a: P2, b: P2, t = 0.045) => k.bar('plain', WHITE, [a[0], a[1], 0], [b[0], b[1], 0], t);
  for (const s of [-1, 1]) {
    const q: P2[] = [[0.08, 0.3], [0.62, 0.34], [0.74, 1.35], [0.45, 1.95], [0.06, 1.95], [0.06, 1.35]];
    for (let i = 0; i + 1 < q.length; i++) bar([s * q[i][0], q[i][1]], [s * q[i + 1][0], q[i + 1][1]]);
    bar([s * 0.1, 0.8], [s * 0.24, 0.36]); bar([s * 0.24, 0.9], [s * 0.72, 0.62]); bar([s * 0.3, 1.2], [s * 0.78, 1.2]); bar([s * 0.28, 1.32], [s * 0.66, 1.62]); bar([s * 0.18, 1.38], [s * 0.4, 1.82]);
    bar([s * 0.22, 0.82], [s * 0.34, 1.32], 0.05);
  }
  bar([-0.34, 1.32], [0.34, 1.32], 0.05); bar([-0.22, 0.82], [0.22, 0.82], 0.05);
  for (const [x, y, R] of [[-0.14, 1.0, 0.085], [0.06, 1.0, 0.085], [-0.17, 1.17, 0.07], [0, 1.18, 0.09], [0.17, 1.17, 0.07]] as const) k.at(x, y, 0, 0, () => torus(k, 'plain', WHITE, R, 0.016, 10, 4));
}

const list: Bridge[] = [];

list.push({
  id: 'eelderbrug', name: 'Eelderbrug', bridge: 'Eelderbrug', replaces: ['0014100010963234'],
  lines: [[[-244.95, 470.2], [-243.75, 488.2]], [[-235.35, 469.6], [-234.05, 487.6]]],
  deck: 2.57, spans: [{ kind: 'steel', under: 1.53, under1: 1.9, girders: 7, color: 0x4d5b63, edge: 0x5b6d77, edgeDepth: 0.55 }], walk: 2.2,
  rail: { style: 'lines', color: WHITE }, wall: { color: 0x7a5a4c },
  wings: [
    { p: [[-245.2, 470, 2.68], [-245.2, 469.2, 2.68], [-251.4, 468.6, 2.66], [-260.6, 469.3, 2.6]], rail: true },
    { p: [[-235.2, 469.6, 2.68], [-235.2, 468.6, 2.68], [-227.7, 468.1, 2.6]], rail: true },
    { p: [[-243.7, 488.4, 2.68], [-251.7, 489, 2.62]], rail: true },
    { p: [[-233.9, 488.5, 2.68], [-229.8, 488.2, 2.6], [-225.9, 492.2, 2.45]], rail: true },
  ],
  posts: [[[-233.3, 458.1], [-235, 460.9], [-235.2, 464.8]], [[-244.1, 490.6], [-244.1, 493.6], [-244, 496.8]], [[-233.2, 490.4], [-232.9, 493.4], [-232.3, 496.5]]],
  booms: [[-247.2, 471.3, 0], [-247.2, 486.6, Math.PI], [-232.4, 471, 0], [-231.6, 485.6, Math.PI]],
  extra(k, col) {
    // Keeper's house of 1985 standing in the water beside the abutment; footprint and height measured, looks estimated.
    const ring: P2[] = [[-250.9, 469.6], [-245.3, 469.1], [-245.7, 464.8], [-251.3, 465.3]];
    house(k, { ring, y0: -0.3, floor: 5.4, eave: 8.75, base: 0.95, wall: 0xd9d6cb, lower: 0x8a5a48, roof: 0x4b4f50, fascia: 0x3d5866, over: 0.4 });
    col.push(solid(ring, -0.5, 9));
  },
});

const museumHouse: P2[] = [[-207.6, 259.5], [-206.1, 259.5], [-205.1, 258.5], [-205.2, 257], [-206.2, 256.1], [-207.8, 256.1], [-208.6, 257.1], [-208.5, 258.6]];
list.push({
  id: 'museumbrug', name: 'Museumbrug', bridge: 'Museumbrug', replaces: ['0014100040017771'],
  lines: [[[-205.35, 241.8], [-205.0, 254.2]], [[-195.5, 241.6], [-195.2, 253.8]]],
  deck: 2.62, spans: [{ kind: 'steel', under: 1.53, under1: 1.87, girders: 6, color: 0x3c4a48, edge: 0x2f403c, edgeDepth: 0.55 }], walk: 2,
  rail: { style: 'bars', color: BLACK }, wall: { color: BRICK }, corner: { w: 0.7, up: 0.95, mat: 'brick', color: BRICK },
  wings: [
    { p: [[-205.5, 240.9, 2.7], [-206.4, 240.6, 2.68], [-206.4, 238.8, 2.66], [-210.7, 236.5, 2.6]], rail: true },
    { p: [[-195.4, 240.7, 2.7], [-190.6, 237.3, 2.66]], up: 0.8 },
    { p: [[-205.1, 254.6, 2.7], [-205.1, 258.5, 2.68], [-206.1, 259.5, 2.66], [-206.6, 260.6, 2.6], [-209.8, 262.7, 2.5]] },
    { p: [[-195, 254.4, 2.7], [-195, 255, 2.7], [-190.2, 257.7, 2.68]], up: 0.8 },
  ],
  posts: [[[-206.3, 233.2], [-206.2, 235.8]], [[-194.3, 256.6], [-194, 258.7], [-193.7, 260.8]]],
  booms: [[-207.6, 243.2, 0], [-192.8, 252.4, Math.PI]],
  extra(k, col) {
    house(k, { ring: museumHouse, y0: 1.8, floor: 2.7, eave: 5.05, base: 0.95, wall: 0xe3ddca, lower: BRICK, roof: COPPER, fascia: 0xe3ddca, tip: 6.45, over: 0.4, door: 6 });
    tern(k, -206.85, 6.55, 257.8);
    col.push(solid(museumHouse, 0, 7));
  },
});

const aHouse: P2[] = [[-188.7, 35.7], [-189, 34.4], [-190.1, 33.9], [-191.4, 34.1], [-191.9, 35.3], [-191.7, 36.6], [-190.5, 37.1], [-189.2, 36.9]];
list.push({
  id: 'a-brug', name: 'A-brug', bridge: 'Abrug', replaces: ['0014100010965392'],
  // The east bank line lies just in front of the curved quay in the data, so that quay never shows under the deck.
  lines: [[[-208.3, 47.2], [-209.0, 55.8]], [[-197.5, 47.6], [-199.2, 56.4]]],
  deck: 3.6, spans: [{ kind: 'steel', under: 2.6, under1: 2.18, girders: 5, color: 0x3f4a4c, edge: 0x2c3538, edgeDepth: 0.6 }], walk: 1.7,
  rail: { style: 'bars', color: BLACK }, wall: { color: BRICK },
  wings: [
    { p: [[-208.7, 47.1, 3.68], [-210, 45.1, 3.6], [-210.4, 43.7, 3.3], [-210.4, 39, 2.9]], rail: true },
    { p: [[-196.4, 48, 3.68], [-194.3, 46.1, 3.4], [-193.7, 44.4, 2.7], [-193.3, 40.5, 1.95]] },
    { p: [[-209.3, 55.9, 3.68], [-211.5, 58.9, 3.25], [-212, 60.5, 2.95], [-211.9, 65, 2.7]], rail: true },
    { p: [[-198.9, 56.9, 3.68], [-196.9, 62.3, 3.4], [-196.4, 66, 3.2]], rail: true },
  ],
  posts: [[[-195.3, 34.3], [-197.7, 35.1], [-197.9, 38.2], [-198.1, 42], [-198.2, 44.8]], [[-208.6, 42.4]], [[-198.4, 60.5]]],
  booms: [[-211, 48.3, 0], [-196.2, 55.2, Math.PI]],
  extra(k, col) {
    // Low brick terrace with steps down to the water, and the black-green keeper's house on it.
    const terrace: P2[] = [[-193.3, 32.2], [-187.6, 32.2], [-187.6, 38.6], [-193.4, 38.6]];
    k.prism('brick', 0x9a6f55, terrace, -0.3, 1.95, { bottom: false, topMat: 'snow', topColor: SNOW });
    for (let i = 0; i < 4; i++) k.box('brick', 0x9a6f55, -190.4, -0.3, 38.9 + i * 0.45, 5.4, 1.95 - i * 0.32, 0.46, 'bs');
    house(k, { ring: aHouse, y0: 1.9, floor: 2.15, eave: 4.75, base: 1.05, wall: 0x1f2f2a, roof: WHITE, fascia: WHITE, tip: 5.5, over: 0.55, door: 0, cols: 2 });
    col.push(solid(terrace, -0.5, 1.95), solid(aHouse, 1.9, 5));
    // The deck runs on over the land behind the curved quay; its railings follow.
    for (const l of [[[-196.4, 48.2, 3.7], [-190.4, 48.7, 3.72]], [[-198, 56.3, 3.7], [-190.9, 56.6, 3.72]]] as P3[][]) rail(k, l, { style: 'bars', color: BLACK });
  },
});

// The Visserbrug is missing from the current map data and aerial photo because it is being replaced. This is the old
// bridge as in the photos up to about 2023: black steel deck, bar railings and the octagonal keeper's house.
// The notches left in the water outline give its exact place. Deck height is that of both road ends.
const visHouse: P2[] = [[-322.5, -182.5], [-320.7, -183.7], [-320.5, -184.8], [-321.1, -185.7], [-322.1, -185.9], [-324, -184.8], [-324.1, -184.1], [-323.2, -182.6]];
list.push({
  id: 'visserbrug', name: 'Visserbrug', bridge: 'Visserbrug', replaces: ['0014100040017770'],
  lines: [[[-319.0, -184.7], [-314.6, -177.6]], [[-310.6, -189.6], [-306.2, -182.6]]],
  deck: 3.06, spans: [{ kind: 'steel', under: 2.18, under1: 2.34, girders: 5, color: 0x33393b, edge: 0x262c2e, edgeDepth: 0.55 }], walk: 1.6,
  rail: { style: 'bars', color: BLACK }, wall: { color: 0x746258 },
  wings: [
    { p: [[-319.5, -184.6, 3.12], [-322.9, -188.3, 2.9], [-327, -192.7, 2.65]], rail: true },
    { p: [[-310.5, -189.8, 3.12], [-311.7, -191, 3.05], [-314.9, -199.2, 2.55]], rail: true },
    { p: [[-315.1, -177.3, 3.12], [-310.6, -169.5, 2.85]], rail: true },
    { p: [[-305.9, -183, 3.12], [-305.8, -181.3, 3.1], [-298.5, -174.2, 2.9]], rail: true },
  ],
  booms: [[-319.7, -181.6, 0.55], [-305.2, -186.2, 0.55]],
  extra(k, col) {
    house(k, { ring: visHouse, y0: 2.5, floor: 3.1, eave: 5.35, base: 0.95, wall: 0x55705f, roof: COPPER, fascia: WHITE, tip: 6.5, over: 0.4, door: 6 });
    col.push(solid(visHouse, 2.5, 6));
  },
});

const plantHouse: P2[] = [[-424.3, -223.1], [-427.3, -225.1], [-428.8, -222.8], [-425.8, -220.8]];
list.push({
  id: 'plantsoenbrug', name: 'Plantsoenbrug', bridge: 'Plantsoenbrug', replaces: ['0014100040018836'],
  lines: [[[-444.2, -232.15], [-431.75, -234.2]], [[-442.1, -222.2], [-429.75, -224.8]]],
  deck: 3.02, spans: [{ kind: 'steel', under: 2.18, girders: 6, color: 0x46564f, edge: 0x35473f, edgeDepth: 0.6 }], walk: 2,
  rail: { style: 'bars', color: BLACK }, wall: { color: BRICK }, corner: { w: 0.8, up: 0.95, mat: 'brick', color: BRICK },
  wings: [
    { p: [[-444.8, -232.1, 3.12], [-447.3, -235.5, 3.1], [-450.3, -237.3, 3.1], [-454.4, -237.5, 3.08]], up: 0.75 },
    { p: [[-431.8, -234.4, 3.12], [-430.9, -235, 3.12], [-430.5, -238.4, 3.12], [-429.5, -240.6, 3.12], [-427.6, -242.6, 3.1], [-425.2, -243.9, 3.08]], up: 0.75 },
    { p: [[-442.5, -221.9, 3.12], [-443.1, -218.1, 3.1], [-443.9, -216.3, 3.06], [-445.9, -214, 2.95], [-448.8, -212.6, 2.8]], up: 0.75 },
    { p: [[-429.7, -224.6, 3.12], [-426.9, -225.2, 3.1], [-418.7, -219.6, 3.07]] },
  ],
  posts: [[[-450.2, -231.6], [-448.2, -231.4], [-446.3, -231.7]], [[-447.4, -219.9], [-444.4, -221.2]], [[-429, -235.3], [-426.3, -236.8]]],
  extra(k, col) {
    house(k, { ring: plantHouse, y0: 2, floor: 3.1, eave: 5.35, base: 0.95, wall: 0xe3ddca, lower: BRICK, roof: COPPER, fascia: 0xe3ddca, tip: 6.6, over: 0.4, door: 2 });
    col.push(solid(plantHouse, 2, 6));
  },
});

const kijk: [P2, P2][] = [[[-126.0, -418.8], [-105.3, -429.5]], [[-118.75, -414.0], [-106.0, -420.4]], [[-114.6, -403.6], [-101.7, -409.9]], [[-114.95, -394.25], [-94.1, -405.0]]];
list.push({
  id: 'kijk-in-t-jatbrug', name: "Kijk in 't Jatbrug", bridge: "Kijk in 't Jatbrug",
  lines: kijk, deck: 4.41,
  spans: [0, 1, 2].map(() => ({ kind: 'steel' as const, under: 3.38, girders: 7, color: 0x51757a, edge: 0x3f7f8d, edgeDepth: 0.62, lip: 0xd8d2c0 })), walk: 2.2,
  rail: { style: 'none', color: 0 }, railGap: true, wall: { color: 0x70605a, plinth: 0x6d6862 }, stone: GRANITE, pier: { t: 1.5, mat: 'brick', color: 0x8b8078 },
  wings: [
    { p: [[-126.2, -418.7, 4.35], [-134.1, -416.7, 3.9]] }, { p: [[-105.1, -429.8, 4.35], [-98, -433, 3.9]] },
    { p: [[-115, -394.1, 4.5], [-121, -390.6, 4]] }, { p: [[-93.8, -405.1, 4.5], [-88, -408.3, 4]] },
  ],
  posts: [[[-119, -400.4], [-116.4, -401.8]], [[-124.2, -412.2], [-121.4, -412.6]]],
  extra(k, col) {
    const D = 4.41;
    for (const e of [0, 1] as const) {
      // White blocks below the lip, balustrade panels between stone posts.
      for (let i = 0; i < 3; i++) {
        const a = kijk[i][e], b = kijk[i + 1][e], l = dist(a, b), o = kijk[i][1 - e];
        const sg = Math.sign(-(b[1] - a[1]) * (o[0] - a[0]) + (b[0] - a[0]) * (o[1] - a[1]));
        for (let j = 1, m = Math.round(l / 1.05); j < m; j++) beam(k, 'plain', WHITE, mix(a, b, j / m), mix(a, b, j / m + 0.2 / l), Math.min(-sg * 0.1, 0), Math.max(-sg * 0.1, 0), D - 0.36, D - 0.16);
        const m = Math.max(2, Math.round(l / 2.4)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        for (let j = 0; j < m; j++) {
          const p = mix(a, b, j / m), w = l / m;
          k.at(p[0], D + 0.1, p[1], ry, () => {
            const z = sg * 0.2;
            if (j) { k.box('plain', 0x8e857b, 0, 0, z, 0.46, 0.92, 0.36, 'b'); k.box('plain', 0xd8d2c0, 0, 0.92, z, 0.56, 0.12, 0.46); k.snow(0, 1.04, z, 0.52, 0.42, 0.09); }
            const x = w / 2, bw = w - 0.4;
            k.box('plain', 0xd8d2c0, x, 0.06, z, bw, 0.1, 0.14); k.box('plain', 0xd8d2c0, x, 0.84, z, bw, 0.12, 0.18); k.snow(x, 0.96, z, bw, 0.17, 0.06);
            for (let q = 0, c = Math.round(bw / 0.16); q <= c; q++) k.box('plain', 0xe2dccb, x - bw / 2 + (q * bw) / c, 0.16, z, 0.06, 0.68, 0.06, 'tb');
          });
        }
      }
      // Granite pylons at the piers with a stone figure (Willem Valk) facing the water, lower end pillars on the quays.
      kijk.forEach((ln, i) => {
        const p = ln[e], q = ln[1 - e], ry = Math.atan2(p[0] - q[0], p[1] - q[1]), mid = i === 1 || i === 2;
        k.at(p[0], 0, p[1], ry, () => {
          if (mid) {
            for (let j = 0; j < 7; j++) k.box('plain', j % 2 ? 0x8b8379 : 0x978f84, 0, -0.3 + j * 0.5, 0.05, 1.72 - (j % 2) * 0.1, 0.5, 1.72 - (j % 2) * 0.1, j ? '' : 'b');
            k.box('brick', 0xa0978c, 0, 3.2, 0, 1.45, D + 1.25 - 3.2, 1.45, 'tb');
            k.box('plain', GRANITE, 0, D + 1.25, 0, 1.62, 0.2, 1.62);
            k.at(0, D + 1.45, 0, Math.PI / 4, () => { k.lathe('plain', GRANITE, [[1.06, 0], [0.3, 0.32], [0, 0.32]], 4); k.lathe('snow', SNOW, [[0.98, 0.07], [0.32, 0.39], [0, 0.44]], 4); });
            k.box('plain', GRANITE, 0, D - 0.35, 0.95, 0.9, 0.35, 0.75);
            k.at(0, D, 0.85, 0, () => stoneFigure(k, (i - 1) * 2 + e));
          } else {
            k.box('brick', 0x9b7f70, 0, -0.3, 0, 1.3, D + 1.25, 1.3, 'tb'); k.box('plain', GRANITE, 0, D + 0.95, 0, 1.42, 0.32, 1.42); k.snow(0, D + 1.27, 0, 1.36, 1.36, 0.13);
          }
        });
        const r = mid ? 0.87 : 0.66;
        col.push(solid([[p[0] - r, p[1] - r], [p[0] + r, p[1] - r], [p[0] + r, p[1] + r], [p[0] - r, p[1] + r]], -0.5, D + 1.4));
      });
    }
  },
});

list.push({
  id: 'boteringebrug', name: 'Boteringebrug', bridge: 'Boteringebrug',
  lines: [[[9.05, -475.35], [21.75, -481.4]], [[13.25, -467.8], [25.9, -473.9]]],
  // No recent photo of the side: a flat concrete vault, in the shape of the old brick arch on the 19th century photo.
  deck: 5.96, spans: [{ kind: 'arch', under: 4.96, crown: 5.3, color: 0xaaa59a, edge: 0xc4beb0 }], walk: 2.6,
  rail: { style: 'bars', color: 0x3d4a44 }, wall: { color: BRICK },
  wings: [
    { p: [[8.9, -475.4, 6.05], [7.4, -478.1, 6.03], [5.8, -479.3, 6], [4.4, -479.9, 5.98], [2.8, -479.6, 5.95], [-4, -476.6, 5.3]], rail: true },
    { p: [[21.7, -481.5, 6.05], [20.3, -484.1, 6.03], [20, -486.2, 6], [20.5, -487.4, 5.95], [27, -490.6, 5.3]], rail: true },
    { p: [[13.2, -467.6, 6.05], [14.6, -464.4, 6.03], [13.6, -462.6, 6], [6, -458.6, 5.3]], rail: true },
    { p: [[26, -473.8, 6.05], [27.6, -470.5, 6.03], [29.3, -469.6, 6], [36, -472.1, 5.3]], rail: true },
  ],
  posts: [[[4.4, -474.6], [7, -475.1]], [[9.6, -465.3], [11.5, -466.4]]],
  extra(k, col) {
    // Round stone pillars with a globe at the north corners, pale discs on the aerial photo.
    for (const [x, z] of [[7.2, -478.6], [20, -484.9]] as P2[]) {
      k.cylinder('plain', GRANITE, x, -0.3, z, 0.62, 7.4, 14); k.cylinder('plain', STONE, x, 7.1, z, 0.74, 0.2, 14); k.cylinder('snow', SNOW, x, 7.3, z, 0.7, 0.12, 14, 0.5);
      blob(k, 'plain', STONE, x, 7.72, z, 0.36, 0.36, 12); blob(k, 'snow', SNOW, x, 7.86, z, 0.3, 0.26, 10);
      col.push(solid([[x - 0.6, z - 0.6], [x + 0.6, z - 0.6], [x + 0.6, z + 0.6], [x - 0.6, z + 0.6]], -0.5, 8));
    }
  },
});

list.push({
  id: 'ebbingebrug', name: 'Ebbingebrug', bridge: 'Ebbingebrug',
  lines: [[[176.95, -554.0], [189.4, -561.3]], [[183.4, -544.6], [195.95, -552.0]]],
  deck: 4.33, spans: [{ kind: 'steel', under: 3.33, girders: 6, color: 0x3d4a55, edge: 0x3f5160, edgeDepth: 0.7 }], walk: 2.4,
  rail: { style: 'lines', color: WHITE, step: 1.3 }, wall: { color: 0x84503f }, corner: { w: 0.9, up: 0.1, mat: 'brick', color: 0x84503f },
  wings: [
    { p: [[176.7, -554.2, 4.4], [175.3, -555.3, 4.38], [168.4, -552.3, 3.65]], rail: true }, { p: [[189.4, -561.6, 4.45], [189.2, -562.6, 4.45], [195.7, -567.1, 3.4]], rail: true },
    { p: [[183.4, -544.2, 4.42], [177.8, -540.1, 3.4], [173, -537, 2.4]], rail: true }, { p: [[196.2, -551.7, 4.42], [197.4, -550.6, 4.4], [204, -552.9, 3.95]], rail: true },
  ],
  booms: [[179.2, -557.6, 0.5], [193.6, -548.6, 0.5 + Math.PI]],
});

list.push({
  id: 'maagdenbrug', name: 'Maagdenbrug', bridge: 'Maagdenbrug',
  lines: [[[388.05, -562.1], [399.35, -557.1]], [[385.05, -555.6], [396.3, -550.6]]],
  deck: 2.55, spans: [{ kind: 'steel', under: 1.53, girders: 6, color: 0x3a4347, edge: 0x394a50, edgeDepth: 0.55 }], walk: 1.8,
  rail: { style: 'lattice', color: 0xb4bcbc, h: 1 }, wall: { color: BRICK, plinth: 0xb5b2a8 }, corner: { w: 0.85, up: 1.05, mat: 'plain', color: 0xb0a183 },
  wings: [
    { p: [[387.8, -562, 2.62], [383.7, -571.5, 2.45], [377, -574.4, 2.3]], up: 1.05 }, { p: [[399.4, -557, 2.62], [399.8, -556.6, 2.62], [404.2, -558.4, 2.55], [410, -555.4, 2.3]], up: 1.05 },
    { p: [[384.8, -555.5, 2.62], [384.4, -555.6, 2.62], [377.2, -552.8, 2.55], [371, -555, 2.4]], up: 1.05 },
    { p: [[396.4, -550.3, 2.62], [398.9, -549.2, 2.6], [397.9, -547.1, 2.6], [398.7, -545.3, 2.55], [400.1, -545.9, 2.5], [401.6, -542.2, 2.4], [407, -539.5, 2.2]], up: 0.9 },
  ],
  posts: [[[383, -565.1], [385.4, -563.5]], [[379.2, -556.7], [382.8, -556.8]], [[401.4, -556.2], [405.5, -555.6]], [[401.6, -547.4], [404, -545.4]]],
  booms: [[388.4, -564.6, -0.4], [400.4, -559.3, -0.4], [384, -552.9, 2.7], [395.4, -547.8, 2.7]],
});

list.push({
  id: 'st-jansbrug', name: 'St. Jansbrug', bridge: 'St. Jansbrug',
  lines: [[[620.35, -332.6], [626.7, -322.1]], [[626.45, -336.4], [632.85, -325.9]]],
  deck: 2.55, spans: [{ kind: 'steel', under: 1.53, girders: 6, color: 0x3d4749, edge: 0x33413f, edgeDepth: 0.55 }], walk: 1.9,
  rail: { style: 'bars', color: 0x2f4038 }, wall: { color: BRICK }, corner: { w: 0.75, up: 0.9, mat: 'brick', color: BRICK },
  wings: [
    { p: [[620.1, -332.7, 2.62], [619.9, -333, 2.62], [614.3, -333.2, 2.55], [609, -341.5, 2]], rail: true }, { p: [[626.5, -336.6, 2.62], [626, -337.2, 2.6], [628.9, -343, 2.4], [625, -349.6, 2.05]], rail: true },
    { p: [[626.5, -321.9, 2.62], [627.7, -319.9, 2.62], [626.1, -318.5, 2.6], [625.3, -318.7, 2.6], [623.3, -314.8, 2.55], [624.9, -310.2, 2.35]], rail: true }, { p: [[633, -325.6, 2.62], [638.9, -324.8, 2.4], [641.1, -319, 1.9]], rail: true },
  ],
  posts: [[[624.2, -342.4], [624.8, -338.4]], [[613.6, -337.4], [616.1, -335.8], [618.5, -334.7]], [[634.3, -323.2], [636.8, -320.7]]],
  booms: [[618.6, -330.6, 0.55], [634.9, -327.9, 0.55]],
});

list.push({
  id: 'poelebrug', name: 'Poelebrug', bridge: 'Poelebrug',
  lines: [[[672.95, -171.1], [675.8, -163.4]], [[690.4, -171.1], [693.1, -163.2]]],
  deck: 3.22, spans: [{ kind: 'steel', under: 2.18, girders: 5, color: 0x3b3a38, edge: 0x33302e, edgeDepth: 0.68 }], walk: 1.7,
  rail: { style: 'lines', color: 0x24352e, step: 1.4 }, wall: { color: 0x7d6152 },
  wings: [
    { p: [[672.8, -171.2, 3.3], [673.2, -173.2, 3.28], [670.6, -182.5, 2.85]], rail: true }, { p: [[690.5, -171.4, 3.3], [693, -172.6, 3.1], [694.6, -174.1, 2.85], [695.5, -177.2, 2.6], [693.4, -182.7, 2.1]] },
    { p: [[676.1, -163, 3.32], [679.2, -153.1, 2.8]], rail: true }, { p: [[693.4, -162.6, 3.2], [697.5, -162.2, 3], [700.6, -161.2, 2.85], [703.3, -159.4, 2.7], [706.6, -154.7, 2.4]], rail: true },
  ],
  posts: [[[690.6, -174.8], [689.6, -173]], [[694.2, -160.6], [698, -158.4]]],
  extra(k, col) {
    // Round pier of the former swing bridge; the curved west end of the deck in the map data fits a pivot here.
    const [x, z] = [680.1, -167.2], r = 1.75;
    k.cylinder('brick', 0x86604f, x, -0.3, z, r, 2.2, 24); k.cylinder('plain', STONE, x, -0.3, z, r + 0.12, 1.2, 24); k.cylinder('plain', STONE, x, 1.88, z, r + 0.1, 0.24, 24); k.cylinder('metal', 0x3b3a38, x, 2.1, z, 1.3, 0.32, 20);
    col.push(solid(Array.from({ length: 10 }, (_, i): P2 => [x + Math.cos(i * 0.6283) * 1.87, z + Math.sin(i * 0.6283) * 1.87]), -0.5, 2.4));
  },
});

// Rebuilt in 2021 as a fixed bridge. Outline read from the aerial photo.
list.push({
  id: 'kattenbrug', name: 'Kattenbrug', bridge: 'Kattenbrug',
  lines: [[[730, -73.7], [736.6, -60.3]], [[745.1, -81.4], [752.3, -68.3]]],
  deck: 2.9, spans: [{ kind: 'steel', under: 2.18, girders: 8, color: 0x3f484c, edge: 0x2b3336, edgeDepth: 0.5 }], walk: 3,
  rail: { style: 'bars', color: 0x262c2e }, wall: { color: BRICK, plinth: 0x8d877c },
  wings: [
    { p: [[729.8, -73.7, 2.98], [724.6, -73.4, 2.85], [721.1, -78, 2.6]], rail: true }, { p: [[736.5, -60.1, 2.98], [734.6, -56.9, 2.85], [737.7, -49.4, 2.5]], rail: true },
    { p: [[745.3, -81.6, 2.98], [748, -86.6, 2.7], [745.1, -91.4, 2.4]], rail: true }, { p: [[752.5, -68.4, 2.98], [756.3, -71.1, 2.6], [761, -69, 2.3]], rail: true },
  ],
  posts: [[[736.7, -82], [737.9, -77.7]], [[729.3, -78.2], [731.2, -74.1]], [[745.1, -64.6], [747.5, -61]], [[738.2, -60.9], [740.2, -57.4]]],
});

// Deck height is measured.
list.push({
  id: 'steentilbrug', name: 'Steentilbrug', bridge: 'Steentilbrug',
  lines: [[[770.3, -2.8], [780.9, 17.1]], [[782.9, -8.9], [792.1, 9.8]]],
  deck: 3.02, spans: [{ kind: 'slab', under: 2.18, girders: 9, color: 0xb9b7b0, edge: 0xe0dfd9, lip: 0xe0dfd9 }], walk: 3,
  rail: { style: 'lines', color: 0xb8c0c4 }, wall: { color: 0xd4d2cb, mat: 'plain', plinth: 0x77746d },
  wings: [
    { p: [[770.1, -2.7, 3.05], [765.6, -5.9, 2.6], [760.5, -15.6, 1.6]] }, { p: [[780.8, 18.1, 3.05], [781.4, 21.5, 2.9], [786.6, 27.8, 2.65]], rail: true },
    { p: [[783.2, -9.1, 3.05], [777.9, -19.6, 2.5]], rail: true }, { p: [[792.3, 9.8, 3.05], [798, 20.5, 2.7]], rail: true },
  ],
  extra(k, col) {
    // White panelled block that fills the eastern part under the deck, as on the photo: only the west side is open.
    const q = (u: number, t: number): P2 => mix(mix([770.3, -2.8], [780.9, 17.1], t), mix([782.9, -8.9], [792.1, 9.8], t), u);
    const b = [q(0.62, -0.004), q(0.62, 1.004), q(1, 1.004), q(1, -0.004)];
    hexa(k, 'plain', 0xb9b7b0, b, -0.3, 2.3, 't');
    for (const [a, c, o] of [[b[0], b[3], b[1]], [b[2], b[1], b[3]], [b[1], b[0], b[2]]] as const) {
      const sg = Math.sign(-(c[1] - a[1]) * (o[0] - a[0]) + (c[0] - a[0]) * (o[1] - a[1]));
      const top = o === b[2] ? 2.24 : 2.85; // on the outside the cladding covers the deck edge as well
      for (let y = 0.62; y < top - 0.05; y += 0.33) beam(k, 'plain', 0xe6e5df, a, c, Math.min(-sg * 0.07, 0), Math.max(-sg * 0.07, 0), y, Math.min(top, y + 0.29));
      beam(k, 'plain', 0x4a4844, a, c, Math.min(-sg * 0.03, 0), Math.max(-sg * 0.03, 0), -0.3, 0.62);
    }
    col.push(solid(b, -0.5, 2.7));
  },
});

// Trompbrug: only for pedestrians and cyclists, a narrow swing bridge turning on a round pier.
const T0: P2 = [890.85, 209.0], T1: P2 = [914.0, 234.2], tq = (d: number, n: number): P2 => {
  const l = dist(T0, T1), ux = (T1[0] - T0[0]) / l, uz = (T1[1] - T0[1]) / l;
  return [T0[0] + ux * d - uz * n, T0[1] + uz * d + ux * n];
};
const tl = dist(T0, T1);
list.push({
  id: 'trompbrug', name: 'Trompbrug', bridge: 'Trompbrug',
  lines: [[tq(0, 1.2), tq(0, -1.2)], [tq(tl - 6, 1.2), tq(tl - 6, -1.2)], [tq(tl, 1.75), tq(tl, -1.75)]],
  deck: 3.97, spans: [0, 1].map(() => ({ kind: 'steel' as const, under: 2.97, girders: 3, color: 0x6a7276, edge: WHITE, edgeDepth: 0.4, lip: WHITE })), walk: 0,
  rail: { style: 'lattice', color: WHITE, h: 1.05, step: 2 }, wall: { color: BRICK },
  // The south-east bank is lower: the path runs down from the deck.
  ramp: [{ outer: [tq(tl + 1.2, 1.75), tq(tl + 1.2, -1.75), tq(tl + 2.6, -1.75), tq(tl + 2.6, 1.75)], y: 3.78 }, { outer: [tq(tl + 2.6, 1.75), tq(tl + 2.6, -1.75), tq(tl + 4, -1.75), tq(tl + 4, 1.75)], y: 3.55 }, { outer: [tq(tl + 4, 1.75), tq(tl + 4, -1.75), tq(tl + 5.4, -1.75), tq(tl + 5.4, 1.75)], y: 3.35 }],
  wings: [
    { p: [[889.5, 211.2, 3.95], [887.4, 212.7, 2.6], [884, 215.2, 1.2]] }, { p: [[892.9, 207.2, 3.95], [893.6, 204.8, 2.6], [894.4, 202, 1.2]] },
    { p: [[912.2, 236.4, 3.9], [909.8, 238.4, 2.5], [906.4, 241.1, 1.2]] }, { p: [[916.2, 232.6, 3.9], [918.6, 230.2, 2.5], [922, 226.8, 1.2]] },
  ],
  posts: [
    [[909, 203.4], [906.9, 208.2], [903.7, 212.1], [901.4, 214.1]], [[883.8, 225.9], [888.3, 227.3], [891.1, 224.4], [893.5, 221.6], [895.2, 219.6]],
    [[901.4, 233.4], [902, 229.9], [903.7, 227.4]], [[914, 221], [910.8, 222], [908.5, 223.8]],
  ],
  booms: [[tq(-1.6, 2)[0], tq(-1.6, 2)[1], 0.8], [tq(tl + 1.8, -2.6)[0], tq(tl + 1.8, -2.6)[1], 0.8]],
  extra(k, col) {
    const D = 3.97, piv = tq(9.4, 0), ry = Math.atan2(-(T1[1] - T0[1]), T1[0] - T0[0]);
    k.cylinder('brick', BRICK, piv[0], -0.3, piv[1], 1.55, 2.9, 24); k.cylinder('plain', STONE, piv[0], -0.3, piv[1], 1.68, 1.15, 24);
    k.cylinder('plain', STONE, piv[0], 2.6, piv[1], 1.7, 0.3, 24); k.cylinder('snow', SNOW, piv[0], 2.9, piv[1], 1.62, 0.08, 24, 1.5); k.cylinder('metal', 0x44494c, piv[0], 2.9, piv[1], 0.95, 0.66, 18);
    col.push(solid(Array.from({ length: 10 }, (_, i): P2 => [piv[0] + Math.cos(i * 0.6283) * 1.7, piv[1] + Math.sin(i * 0.6283) * 1.7]), -0.5, 2.95));
    // Rows of piles carry the fixed part on the south-east side.
    for (const d of [tl - 6, tl - 3]) {
      for (const n of [-1.1, 0, 1.1]) { const p = tq(d, n); k.cylinder('plain', 0x4a4038, p[0], -0.3, p[1], 0.15, 3.6, 8); }
      beam(k, 'plain', 0x4a4038, tq(d, -1.5), tq(d, 1.5), -0.13, 0.13, 3.25, 3.53);
      col.push(solid([tq(d - 0.2, -1.4), tq(d + 0.2, -1.4), tq(d + 0.2, 1.4), tq(d - 0.2, 1.4)], -0.5, 3.5));
    }
    // White portal over the pivot with stays running down to the railings on both arms.
    k.at(piv[0], D, piv[1], ry, () => {
      const N = 14, R = 1.12, H = 2.5, at = (i: number): P3 => { const a = (i / N) * Math.PI; return [0, H + Math.sin(a) * 0.95, Math.cos(a) * R]; };
      for (const s of [-1, 1]) {
        k.box('plain', WHITE, 0, -0.35, s * R, 0.15, H + 0.35, 0.13);
        for (const e of [-1, 1]) for (const [len, h] of [[e < 0 ? 8.6 : 11.5, 1.05], [e < 0 ? 4.6 : 6, 1.05]]) k.bar('plain', WHITE, [0, H + 0.15, s * R], [e * len, h, s * 1.1], 0.075);
      }
      for (let i = 0; i < N; i++) { k.bar('plain', WHITE, at(i), at(i + 1), 0.13); if (i > 2 && i < N - 3) { const a = at(i), b = at(i + 1); k.bar('snow', SNOW, [a[0], a[1] + 0.08, a[2]], [b[0], b[1] + 0.08, b[2]], 0.11, 0.05); } }
    });
  },
});

const ooPier: [P2, P2] = [[748.6, 355.5], [764.7, 340.8]];
list.push({
  id: 'oosterbrug', name: 'Oosterbrug', bridge: 'Oosterbrug', replaces: ['0014100040017772'],
  lines: [[[742.3, 346.95], [758.75, 331.6]], ooPier, [[755.95, 364.2], [769.9, 351.2]]],
  deck: 4.71, walk: 2.8,
  spans: [{ kind: 'slab', under: 3.74, girders: 9, color: 0xa7a49b, edge: 0xc9c5b8, lip: 0xc9c5b8 }, { kind: 'steel', under: 3.91, under1: 3.69, girders: 6, color: 0x2c3134, edge: 0xc6c5b6, edgeDepth: 0.55, lip: 0xc6c5b6 }],
  rail: { style: 'bars', color: 0x4a5557 }, wall: { color: 0x8a6350 }, pier: { t: 2.3, mat: 'plain', color: 0xa39e92 },
  wings: [
    { p: [[742, 347, 4.75], [740.8, 345.7, 4.7], [735, 350.9, 3]] }, { p: [[758.6, 331.4, 4.75], [758.9, 330.8, 4.7], [764, 326, 3]] },
    { p: [[756.3, 364, 4.75], [753.5, 366.7, 4.75], [755.3, 369.3, 4.75], [757.7, 368, 4.75], [759.9, 371.6, 4.75], [760, 376, 4.65]], rail: true },
    { p: [[770.2, 351.1, 4.75], [771.7, 349.7, 4.75], [773, 350.6, 4.75], [772.6, 351.8, 4.75], [776.3, 357.2, 4.7], [778.3, 358, 4.65]], rail: true },
  ],
  posts: [[[769, 337.9]], [[776.9, 347.4], [781.6, 348.9]], [[743.1, 361.6], [746.5, 360], [748.3, 358.9]], [[749.9, 373.8], [750.4, 371.4], [752.4, 369.4]]],
  booms: [[742.6, 344.2, 0.75], [757.6, 330.2, 0.75], [758.4, 366.2, 0.75 + Math.PI], [772.6, 353.9, 0.75 + Math.PI]],
  extra(k, col) {
    // Rounded concrete bastions on the ends of the pier and the north bank; heights measured at 5.95 m.
    for (const [x, z, r] of [[741.6, 346, 0.95], [758, 330.8, 0.95], [764.8, 340.5, 1.3], [748.3, 355.7, 1.3]] as const) {
      k.cylinder('plain', 0xb3aea2, x, -0.3, z, r, 6.05, 18); k.cylinder('plain', 0xc9c5b8, x, 5.75, z, r + 0.08, 0.2, 18); k.cylinder('snow', SNOW, x, 5.95, z, r + 0.03, 0.12, 18, r - 0.12);
      col.push(solid(Array.from({ length: 8 }, (_, i): P2 => [x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r]), -0.5, 6));
    }
    const ring: P2[] = [[755.6, 364.8], [753.6, 366.7], [755.4, 369.2], [757.6, 367.9]];
    house(k, { ring, y0: 4.2, floor: 4.8, eave: 7.85, base: 0.75, wall: 0x46565a, roof: 0x5b6264, fascia: 0xd8dad6, over: 0.45, frame: 0x30383a, door: 3 });
    col.push(solid(ring, 0, 8));
  },
});

list.push({
  id: 'herebrug', name: 'Herebrug', bridge: 'Herebrug', replaces: ['0014100040017774'],
  lines: [[[513.4, 484.8], [533.55, 475.45]], [[517.55, 493.55], [537.65, 484.15]]],
  deck: 5.48, spans: [{ kind: 'steel', under: 4.46, girders: 8, color: 0x59636a, edge: 0xd6d6cd, edgeDepth: 0.6, lip: 0xc9c4b6 }], walk: 3,
  rail: { style: 'lines', color: WHITE }, wall: { color: 0x8c5543 }, corner: { w: 1.1, up: 1.1, mat: 'plain', color: 0xb7b0a2 },
  wings: [
    { p: [[513.3, 484.7, 5.55], [511.1, 485.3, 5.55], [507.2, 476.8, 5.5], [501.5, 479.1, 3.2]], up: 0.95 }, { p: [[533.5, 475.2, 5.55], [535.5, 473.9, 5.55], [532.1, 466.9, 5.5], [540, 463.7, 3.2]], up: 0.95 },
    { p: [[517.7, 493.8, 5.55], [514, 495.5, 5.5], [513.2, 496.7, 5.5], [515.7, 501.7, 5.5], [519.3, 501.3, 5.5], [524, 510.5, 5.5]], up: 1 },
    { p: [[537.8, 484.4, 5.55], [541.7, 483.3, 5.55], [544.3, 488.9, 5.55], [542.5, 490.5, 5.55], [546.8, 499.7, 5.55], [549.5, 500.3, 5.5]], up: 1 },
  ],
  posts: [
    [[502.7, 489.2], [505.8, 488.3], [510.2, 486.7]], [[505.4, 500.7], [508.2, 498.9], [512, 497.6]], [[537, 474.1], [539.8, 472.8], [543.3, 470.1]],
    [[542.9, 482], [546.1, 481.2], [550, 480.5]], [[545.2, 488.9], [548, 487.3], [552.2, 485.3]],
  ],
  booms: [[514.9, 479.4, -0.43], [528.9, 472.4, -0.43], [522.4, 498.9, 2.7], [538.3, 491.6, 2.7]],
  extra(k, col) {
    // Glazed keeper's cabin on the brick tower beside the opening; roof at 10 m measured.
    const ring: P2[] = [[517.6, 494.6], [514.7, 496], [516.3, 499.4], [519.2, 498]];
    house(k, { ring, y0: -0.3, floor: 7.1, eave: 9.8, base: 0.7, wall: 0x4a5552, lower: 0x8c5543, roof: 0x6b8a7c, fascia: 0x5a6b66, over: 0.5, frame: 0x39433f, cols: 3 });
    col.push(solid(ring, -0.5, 10));
    // West face of the closed second opening south of the tower: concrete beam and a timber shed in the shadow.
    const a: P2 = [519.6, 501.9], b: P2 = [523.7, 509.9], w = mix(a, b, 0.05), e = mix(a, b, 0.95);
    const sg = -1; // water lies on the west side of this line
    const lay = (color: number, p: P2, q: P2, d0: number, d1: number, y0: number, y1: number, mat: 'plain' | 'snow' = 'plain') => beam(k, mat, color, p, q, Math.min(-sg * d0, -sg * d1), Math.max(-sg * d0, -sg * d1), y0, y1, 'b');
    lay(0x1d1f20, w, e, 0.15, 0.24, 0.3, 4.4);
    lay(0xb7b0a2, a, b, 0.15, 0.6, 4.4, 5.35); lay(0xb7b0a2, a, mix(a, b, 0.07), 0.15, 0.55, 0, 5.4); lay(0xb7b0a2, mix(a, b, 0.93), b, 0.15, 0.55, 0, 5.4);
    lay(SNOW, a, b, 0.2, 0.58, 5.35, 5.42, 'snow');
    for (let y = 0.7; y < 2.9; y += 0.22) lay(0x9b8468, mix(a, b, 0.2), mix(a, b, 0.62), 0.24, 0.34, y, y + 0.2);
    for (const f of [0.2, 0.41, 0.62]) lay(0x7d6a52, mix(a, b, f - 0.008), mix(a, b, f + 0.008), 0.34, 0.4, 0.6, 2.95);
    // Metal panels between concrete pylons, standing in the brick parapets.
    for (const [x, z, x1, z1] of [[508.6, 479.9, 507.2, 476.8], [534, 470.8, 532.1, 466.9], [545, 495.8, 546.8, 499.7]] as const) k.at(x, 5.5, z, Math.atan2(-(z1 - z), x1 - x), () => herePanel(k));
    // Pedestal with the bronze figure at the end of the south-east parapet.
    k.at(547.3, 0, 499.7, 0.43 + Math.PI / 2, () => {
      k.box('plain', GRANITE, 0, -0.3, 0, 1.15, 7.6, 1.5, 'b'); k.box('plain', STONE, 0, 7.3, 0, 1.25, 0.16, 1.6); k.snow(0, 7.46, 0, 1.2, 1.55, 0.05);
      k.at(0, 7.46, 0, 0, () => bronzeYouth(k));
    });
    col.push(solid([[546.5, 498.9], [548.1, 498.9], [548.1, 500.5], [546.5, 500.5]], -0.5, 9.5));
  },
});

const emma: [P2, P2][] = [[[-35.4, 490.6], [-11.1, 499.8]], [[-38.5, 502.3], [-16.1, 511.2]], [[-41.9, 512.9], [-21.3, 521.1]]];
const emmaHouse: P2[] = [[-21.2, 522.8], [-18.2, 523.9], [-20.6, 529], [-23, 528.3]];
list.push({
  id: 'emmabrug', name: 'Emmabrug', bridge: 'Emmabrug', replaces: ['0014100040017773'],
  lines: emma, deck: 4.9, walk: 3,
  spans: [{ kind: 'slab', under: 3.87, girders: 10, color: 0xb0a893, edge: 0xc8bfa6, lip: 0xc8bfa6 }, { kind: 'steel', under: 3.99, under1: 3.87, girders: 8, color: 0x39454c, edge: 0xc2bca8, edgeDepth: 0.6, lip: 0xc2bca8 }],
  rail: { style: 'none', color: 0 }, railGap: true, wall: { color: 0x8c5543 }, wingRail: { style: 'lines', color: 0xd9d6c8 }, pier: { t: 2.2, mat: 'plain', color: 0xc0b699 },
  wings: [
    { p: [[-35.4, 490.2, 4.8], [-40, 488.1, 3.2], [-45, 486, 1.6]] }, { p: [[-11.2, 499.3, 4.8], [-6.5, 501.1, 3.2], [-2, 502.8, 1.6]] },
    { p: [[-42, 513.1, 4.95], [-44.1, 512.9, 4.95], [-47.2, 521, 4.95], [-49.6, 521.7, 3.2]] },
    { p: [[-21.2, 521.4, 4.95], [-18.6, 522.5, 4.95], [-16.8, 524, 4.9], [-17.4, 525.1, 3.6], [-10, 528.1, 1.5]] },
  ],
  posts: [
    [[-47.5, 498.1], [-46.7, 500.2], [-45.1, 501.7], [-41.6, 503.1]], [[-53.8, 509.9], [-50.7, 510.3], [-48.7, 511.1], [-46.5, 511.9]],
    [[-14, 514.2], [-12.8, 514.8], [-10.8, 515.2], [-7.1, 514.3]], [[-15, 524.4], [-12, 525.5], [-8.7, 526.8]],
  ],
  booms: [[-36.4, 501.4, -0.38], [-19.3, 508.5, -0.38], [-41.8, 515.6, 2.76], [-23.6, 522.6, 2.76]],
  extra(k, col) {
    const D = 4.9;
    for (const e of [0, 1] as const) {
      // Fixed span: pale concrete posts and rails with overlooks. Movable span: light metal railing.
      const [a, b, c] = emma.map((l) => mix(l[e], l[1 - e], 0.15 / dist(l[0], l[1]))), n = 7;
      for (let i = 0; i <= n; i++) {
        const p = mix(a, b, i / n);
        k.at(p[0], D, p[1], 0.38, () => { k.box('plain', 0xc8bfa6, 0, -0.1, 0, 0.32, 1.2, 0.32, 'b'); k.snow(0, 1.1, 0, 0.32, 0.32, 0.07); });
      }
      for (const y of [0.32, 0.62, 0.92]) beam(k, 'plain', 0xcfc7b0, a, b, -0.06, 0.06, D + y, D + y + 0.14);
      beam(k, 'snow', SNOW, a, b, -0.055, 0.055, D + 1.06, D + 1.11, 'b');
      rail(k, [[b[0], D + 0.1, b[1]], [c[0], D + 0.1, c[1]]], { style: 'lines', color: 0xd9d6c8 });
      // Tall pale column at the pier and square overlook piers beside the fixed span, as in the outline.
      for (const [f, w, up] of [[1, 1.3, 1.25], [0.38, 1, 1.25]] as const) {
        const p = mix(emma[0][e], emma[1][e], f), o = mix(p, mix(emma[0][1 - e], emma[1][1 - e], f), -0.018);
        k.at(o[0], 0, o[1], 0.38, () => { k.box('plain', 0xc0b699, 0, f === 1 ? -0.3 : 3.6, 0, w, D + up - (f === 1 ? -0.3 : 3.6), w); k.snow(0, D + up, 0, w, w, 0.12); });
        if (f === 1) col.push(solid([[o[0] - 0.7, o[1] - 0.7], [o[0] + 0.7, o[1] - 0.7], [o[0] + 0.7, o[1] + 0.7], [o[0] - 0.7, o[1] + 0.7]], -0.5, D + up));
      }
    }
    // West face of the south abutment: glass-brick grids, green door, and the banded brick base of the sculpture.
    const A: P2 = [-44.1, 512.9], B: P2 = [-47.2, 521], ry = Math.atan2(B[1] - A[1] > 0 ? -(B[1] - A[1]) : 1, B[0] - A[0]);
    k.at(A[0], 0, A[1], ry, () => {
      // Local x runs along the wall. The kit turns x by -ry, the water is then on local +z.
      const l = dist(A, B), z = 0.14;
      k.box('plain', 0xd9d4c2, l * 0.27, 1.0, z, l * 0.5, 3.6, 0.12, 'bs');
      for (const x of [0.6, 2.95]) for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) k.box('window-lit', 0xffe9c4, x + i * 0.32, 1.25 + j * 0.45, z + 0.12, 0.25, 0.36, 0.02, 'sb');
      k.box('plain', 0x2f7d62, 2.2, 1.05, z + 0.12, 0.75, 2.1, 0.05, 'sb');
      k.box('brick', 0x8c5543, l * 0.7, -0.3, 0, 2.9, D + 1.15 + 0.3, 1.3, 'tb');
      for (let j = 0; j < 8; j++) k.box('plain', 0xc2a795, l * 0.7, 1.1 + j * 0.55, 0, 2.93, 0.07, 1.33, 'tbs');
      k.box('plain', STONE, l * 0.7, D + 1.15, 0, 3.05, 0.18, 1.45); k.snow(l * 0.7, D + 1.33, 0, 3, 1.4, 0.09);
      k.at(l * 0.7, D + 1.36, 0, 0, () => tyres(k));
      k.cylinder('plain', 0xe5e2d6, l * 0.95, -0.3, 0.1, 0.24, D + 2.4, 12); k.cylinder('plain', 0xe5e2d6, l * 0.95, D + 2.1, 0.1, 0.5, 0.14, 12); k.cylinder('snow', SNOW, l * 0.95, D + 2.24, 0.1, 0.48, 0.1, 12, 0.36);
      k.box('plain', 0x7f7a70, l * 0.5, 0.35, 0.65, l, 0.6, 1, 'b'); k.snow(l * 0.5, 0.95, 0.65, l, 1, 0.08);
    });
    const m = mix(A, B, 0.7);
    col.push(solid([[m[0] - 1.2, m[1] - 1.4], [m[0] + 1.2, m[1] - 1.4], [m[0] + 1.2, m[1] + 1.4], [m[0] - 1.2, m[1] + 1.4]], -0.5, 7));
    house(k, { ring: emmaHouse, y0: 0, floor: 5.55, eave: 8.55, base: 0.7, wall: 0xd9d4c2, lower: 0x8c5543, roof: 0x5b6264, fascia: 0xd9d4c2, over: 0.4, frame: 0x465055 });
    col.push(solid(emmaHouse, -0.5, 9));
  },
});

// The Kattenbrug is not in the map data, so it is left out.

export const clearances: Clearance[] = [];
export const landmarks: Landmark[] = list.map((b) => buildBridge(b, clearances));
