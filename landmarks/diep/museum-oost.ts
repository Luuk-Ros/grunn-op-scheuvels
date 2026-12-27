// East pavilion: a leaning box in Mendini's patterned laminate, burst open by the steel plates of Coop Himmelb(l)au.
import { Kit } from './kit';
import type { P2, P3 } from './kit';
import { cap, collider, edges, loft, onIsland, plate, rect, reskin, scaleSkin, SNOW, steelSkin, uv } from './museum-lib';

const U0 = 47.4, V0 = -18.1, U1 = 80.2, V1 = 14.3, LOW = 9.6, HIGH = 14.7, LEAN = 1.7 / (LOW - 0.5);
const ORANGE = 0xee7444, WHITE = 0xe8ebee, BLACK = 0x1b1c20;
/** Footprint at height y: all walls lean out, the east wall less. */
const at = (y: number, u0 = U0, v0 = V0, u1 = U1, v1 = V1): P2[] => { const d = LEAN * (y - 0.5); return rect(u0 - d, v0 - d, u1 + d * 0.5, v1 + d); };
/** Local world position from the aerial photo and height model. */
const P = (x: number, z: number, y: number): P3 => { const [u, v] = uv(x, z); return [u, y, v]; };

/** Glass wall between two points: mullions, transoms, and a mix of lit and dark panes. */
function curtain(k: Kit, a: P2, b: P2, y0: number, ya: number, yb: number, cols: number, rows: number): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), top = (f: number) => ya + (yb - ya) * f, Y = (f: number, r: number) => y0 + ((top(f) - y0) * r) / rows;
  k.at(a[0], 0, a[1], Math.atan2(a[1] - b[1], b[0] - a[0]), () => {
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const lit = k.rand() < 0.4, f = c / cols, g = (c + 1) / cols;
      k.quad(lit ? 'window-lit' : 'glass', lit ? 0xffe6bf : k.rand() < 0.5 ? 0x5f7f8c : 0x40586a, [f * l, Y(f, r), 0], [g * l, Y(g, r), 0], [g * l, Y(g, r + 1), 0], [f * l, Y(f, r + 1), 0], [[0.15, 0.25], [0.85, 0.25], [0.85, 0.95], [0.15, 0.95]]);
    }
    for (let c = 0; c <= cols; c++) k.box('metal', 0xaeb7bd, (c / cols) * l, y0, 0.03, 0.08, top(c / cols) - y0, 0.14, 'tb');
    for (let r = 0; r <= rows; r++) k.bar('metal', 0xaeb7bd, [0, Y(0, r), 0.03], [l, Y(1, r), 0.03], 0.08);
    // Back side, so the wall is closed when you look through the gaps.
    k.quad('plain', 0x39424a, [l, y0, -0.05], [0, y0, -0.05], [0, ya, -0.05], [l, yb, -0.05]);
  });
}

function draw() {
  const k = new Kit(45);
  // Stone foot and patterned box; the tall western part continues in the same leaning plane.
  loft(k, 'plain', 0xcdbfa0, rect(U0 - 0.06, V0 - 0.06, U1 + 0.06, V1 + 0.06), 0, at(1.05).map(([u, v], i): P2 => [u + (i % 3 ? 0.06 : -0.06), v + (i < 2 ? -0.06 : 0.06)]), 1.05);
  loft(k, 'brick', 0xffffff, at(1.05), 1.05, at(LOW), LOW);
  const lo = at(LOW), hi = at(HIGH), uw = 59.5, vn = -13.3, vs = 5.6;
  loft(k, 'brick', 0xffffff, [[lo[0][0], vn], [uw, vn], [uw, vs + 0.6], [lo[0][0], vs + 0.6]], LOW, [[hi[0][0], vn], [uw, vn], [uw, vs - 0.6], [hi[0][0], vs - 0.6]], HIGH);
  // Roof terraces with a thin steel edge, and the roof of the tall part.
  cap(k, 'snow', SNOW, at(LOW - 0.15).map(([u, v]): P2 => [u, v]), LOW - 0.15);
  edges(k, at(LOW), (l) => { k.box('plain', 0xb9c2c8, l / 2, LOW - 0.02, -0.12, l, 0.12, 0.3, 'b'); k.box('snow', SNOW, l / 2, LOW + 0.1, -0.12, l, 0.05, 0.26, 'b'); });
  const tall = rect(hi[0][0], vn, uw, vs - 0.6);
  cap(k, 'snow', SNOW, tall, HIGH - 0.1);
  edges(k, tall, (l) => { k.box('plain', 0xdfe4e6, l / 2, HIGH - 0.05, -0.14, l, 0.2, 0.34, 'b'); k.box('snow', SNOW, l / 2, HIGH + 0.15, -0.14, l, 0.06, 0.3, 'b'); });
  // Torn black entrance at the end of the round link, in the leaning west wall.
  const w = (y: number, v: number, o = 0.03): P3 => [U0 - LEAN * (y - 0.5) - o, y, v];
  plate(k, 'plain', BLACK, [w(4.5, -3.3), w(4.5, -0.9), w(7, -0.5), w(7.4, -1.9), w(6.9, -3.2)], 0.08);
  k.quad('window-lit', 0xffd9a0, w(4.55, -2.7, 0.06), w(4.55, -1.5, 0.06), w(6.4, -1.4, 0.06), w(6.5, -2.6, 0.06), [[0, 0], [1, 0], [1, 1], [0, 1]]);

  // Core under the steel roofs: dark mass with glass on the outside.
  k.prism('plain', 0x4a5157, rect(60.2, V0 + 1.2, U1 - 1.2, V1 - 3), LOW - 0.2, 14.6);
  curtain(k, [66.5, V1 + 0.6], [U1 + 2.6, V1 - 0.4], LOW - 1.4, 13.2, 13.0, 9, 3);                       // south-east glass
  curtain(k, [U1 + 2.6, V1 - 0.4], [U1 + 1.4, 1.5], LOW - 1.4, 13.0, 15.4, 8, 3);                       // east
  curtain(k, [U1 + 0.6, -4], [U1 + 0.6, V0], LOW, 15.2, 15.2, 8, 3);
  curtain(k, [U1 + 0.6, V0 - 0.2], [62.5, V0 - 0.2], LOW, 15, 14.8, 10, 3);                              // north
  curtain(k, [uw - 11.5, 6.4], [uw - 7.5, 6.9], LOW, 14.2, 14.3, 4, 2);                                  // glazed corner on the terrace
  k.quad('plain', 0x4a5157, [U1 + 2.6, LOW - 1.4, V1 - 0.4], [66.5, LOW - 1.4, V1 + 0.6], [66.5, LOW - 1.4, V1 - 3], [U1, LOW - 1.4, V1 - 3]);

  // White wall behind the south terrace, slightly tilted, with a row of small slots.
  const wall: P3[] = [[uw - 7.5, LOW - 0.1, 7.6], [68, LOW - 0.1, 9.4], [68, 14, 8.6], [uw - 7.5, 14.1, 6.9]];
  plate(k, 'tile', WHITE, wall, 0.3);
  for (let i = 0; i < 16; i++) { const f = 0.08 + i * 0.045, u = wall[0][0] + 16 * f; k.box('plain', 0x50575e, u, 12.7, 7.42 + 1.9 * f, 0.3, 0.16, 0.2, 'tbs'); }

  // Orange roofs, each a tilted sheet with a snow blanket smaller than the sheet.
  const roof = (p: P3[], snow = 0.72, t = 0.22) => plate(k, 'tile', ORANGE, p, t, snow);
  roof([P(304.3, 512.4, 17.3), P(311.6, 511.8, 17.5), P(325, 517.6, 16.9), P(325.2, 530, 15.8), P(305.3, 531, 15.6)], 0.76);
  roof([P(302.2, 500.6, 15.5), P(323.3, 500.8, 15.6), P(323.8, 513.2, 17), P(321.6, 515.6, 17.3), P(303, 512, 15.4)], 0.7);
  roof([P(311, 532.6, 17.9), P(323.7, 531.4, 17.4), P(325.2, 542, 13.9), P(311.5, 544, 13.3)], 0.7);
  roof([P(288.6, 532.6, 14.9), P(312.4, 530.6, 16), P(311, 537.4, 15.8), P(289, 537.2, 15)], 0.7);
  roof([P(305.4, 537, 17.1), P(311.2, 538, 17.1), P(310.8, 544.2, 16.8), P(305.4, 543.2, 16.9)], 0.7);
  roof([P(313.8, 528.4, 18.9), P(319.4, 527.8, 18.9), P(319.4, 531.4, 18.8), P(314, 532, 18.8)], 0.7);
  roof([P(282.2, 515.6, 15.3), P(296.2, 511.2, 15.9), P(296.8, 514.4, 15.7), P(282.6, 517.6, 15.2)], 0.6);
  // Hanging sheets at the corners: these make the silhouette ragged from the ice.
  roof([P(325, 517.6, 16.8), P(327.2, 520, 13.2), P(326.4, 529, 12), P(325.2, 530, 15.7)], 0, 0.16);
  roof([P(302.2, 500.6, 15.4), P(312, 499.4, 11.2), P(323.8, 499.8, 12.8), P(323.3, 500.8, 15.5)], 0, 0.16);
  roof([P(323.4, 541.6, 13.6), P(326.4, 542.4, 7.4), P(324.4, 543.6, 8.2), P(319, 543.3, 13.4)], 0, 0.16);
  // Northern screens: orange sheets on ribs, leaning away from the wall.
  for (const [x0, x1, z, h] of [[283.4, 294.8, 506.2, 12.3], [292.8, 302, 504.4, 13.4]]) {
    const s: P3[] = [P(x0, z + 1.6, 9.2), P(x1, z + 0.8, 9.2), P(x1, z - 2.2, h), P(x0, z - 1.2, h)];
    plate(k, 'tile', ORANGE, s, 0.12);
    for (let i = 0; i <= 5; i++) {
      const m = (a: P3, b: P3): P3 => [a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5 + 0.08, a[2] + ((b[2] - a[2]) * i) / 5 + 0.05];
      k.bar('plain', 0xb23f22, m(s[0], s[1]), m(s[3], s[2]), 0.14, 0.22);
    }
    k.bar('snow', SNOW, [s[3][0], h + 0.1, s[3][2]], [s[2][0], h + 0.1, s[2][2]], 0.16, 0.08);
  }
  // Long dark roof light lying across the north roof, on white glass.
  const la = P(308.5, 502.6, 17), lb = P(322.6, 511.4, 17.6);
  k.bar('plain', WHITE, [la[0], 16.6, la[2]], [lb[0], 17.2, lb[2]], 2.6, 1); k.bar('plain', BLACK, la, lb, 3.2, 0.24);
  k.bar('snow', SNOW, [la[0], la[1] + 0.17, la[2]], [lb[0], lb[1] + 0.17, lb[2]], 2.4, 0.12);

  // White box beam on the tall part, sticking out to the west.
  const ba = P(282.2, 519.4, 17.2), bb = P(296, 518, 16.7);
  k.bar('tile', WHITE, ba, bb, 2.7, 2.6); k.bar('snow', SNOW, [ba[0], ba[1] + 1.35, ba[2]], [bb[0], bb[1] + 1.35, bb[2]], 2.5, 0.14);
  k.box('glass', 0x202b34, ba[0] - 0.02, 16.4, ba[2], 0.1, 1.2, 1.5); k.bar('plain', 0xc64a2a, P(281.4, 519.6, 15.5), P(292, 518.4, 15.3), 3.1, 0.16);
  for (const x of [285, 292]) { const q = P(x, 519, 0); k.box('metal', 0x60686e, q[0], HIGH - 0.1, q[2], 0.4, 1.3, 1.6, 'tb'); }
  // White ridge and dark glass gap between the box and the steel roofs.
  plate(k, 'tile', WHITE, [P(297.4, 514.5, 15.4), P(301, 514.2, 17.6), P(303.6, 531.2, 16.2), P(298, 532, 15)], 0.2, 0.6);
  plate(k, 'glass', 0x2a3a46, [P(301, 514.2, 17.4), P(304.6, 513.8, 14.8), P(305.6, 530, 14.8), P(303.6, 531.2, 16)], 0.1);
  k.bar('plain', ORANGE, P(303, 532, 15.4), P(298.6, 510.6, 16.4), 0.4, 0.5);

  // White stair tower with black scribbles at the south edge, the ramp that runs up to it, and the balcony.
  plate(k, 'tile', 0xf1f3f4, [P(305.7, 543.7, 10.6), P(309.9, 543.9, 10.2), P(310.2, 543.6, 16.6), P(305.9, 543.3, 16.7)], 0.3);
  plate(k, 'tile', 0xdfe3e6, [P(309.9, 543.9, 10.2), P(310.9, 538.6, 10.4), P(311, 538.4, 16.8), P(310.2, 543.6, 16.6)], 0.25);
  curtain(k, uv(302.8, 542.2), uv(305.7, 543.2), LOW, 16.2, 16.5, 2, 4);
  k.bar('plain', WHITE, P(288.6, 541.4, 10.1), P(307, 541.2, 12), 1.3, 0.55); k.bar('snow', SNOW, P(288.6, 541.4, 10.42), P(307, 541.2, 12.32), 1.1, 0.09);
  k.bar('plain', WHITE, P(299.6, 543.5, 8.9), P(313, 543, 8.8), 1.7, 0.7); k.bar('snow', SNOW, P(299.6, 543.5, 9.3), P(313, 543, 9.2), 1.6, 0.1);
  // Black torn sheet and the bent white gutter below it.
  plate(k, 'plain', BLACK, [P(311.2, 544.3, 13.2), P(309.4, 544.4, 7.4), P(317.8, 544.4, 5.6), P(314.6, 544.4, 10.2)], 0.16);
  plate(k, 'plain', 0x24262b, [P(316.6, 544.6, 8.6), P(320, 544.7, 5.2), P(321.6, 544.5, 6.6), P(319.2, 544.2, 12.6)], 0.14);
  k.bar('plain', WHITE, P(311.6, 544.2, 7.3), P(317.4, 544.5, 3.9), 0.9, 0.5); k.bar('plain', WHITE, P(317.2, 544.5, 3.95), P(319.2, 544.3, 4.05), 0.9, 0.5);
  k.bar('snow', SNOW, P(317, 544.5, 4.26), P(319.2, 544.3, 4.36), 0.8, 0.08);
  // White wing on the east side and the orange beam towards the bank.
  plate(k, 'tile', WHITE, [P(324.6, 519.4, 14.4), P(329, 522.6, 12.6), P(329, 524.4, 12.4), P(324.8, 523.6, 13.8)], 0.3, 0.6);
  plate(k, 'tile', WHITE, [P(319, 530, 17.9), P(325.4, 529, 17.8), P(325.4, 531.6, 17.6), P(319, 532.2, 17.7)], 0.3, 0.7);
  k.bar('tile', ORANGE, P(321.6, 502, 11.6), P(320.8, 490.6, 6.2), 1.4, 0.35); k.bar('snow', SNOW, P(321.6, 502, 11.84), P(320.8, 490.6, 6.44), 1.1, 0.08);
  for (const x of [319.9, 321.8]) k.box('metal', 0xb23f22, uv(x, 491)[0], 1.5, uv(x, 491)[1], 0.2, 4.7, 0.2, 'tb');

  // Orange railing along the south and west terrace.
  const r = at(LOW).map(([u, v]): P2 => [u + (u < 60 ? 0.35 : -0.35), v + (v < 0 ? 0.35 : -0.35)]);
  k.railing([[r[0][0], LOW, 6.6], [r[3][0], LOW, r[3][1]], [66, LOW, r[3][1]]], { color: 0xc1502f, step: 1.3, rails: 2, t: 0.045 });
  return reskin(k.build('museum-oost'), { brick: scaleSkin(), tile: steelSkin() });
}

export const oost = onIsland({
  id: 'museum-oost', name: 'Groninger Museum, paviljoen Oost', replaces: ['0014100010910697'],
  colliders: [
    // Three steps, because the walls lean out over the ice.
    collider(at(1.8), 0, 2.4), collider(at(4), 2.4, 4.4), collider(at(LOW), 4.4, 15),
  ],
}, [63.8, -2], draw);
