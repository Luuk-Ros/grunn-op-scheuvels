// H.N. Werkmanbrug: the walkway from the Ubbo Emmiussingel through the museum to the station side.
import { Kit } from './kit';
import type { P2, P3 } from './kit';
import { cap, collider, discRailing, disc, dripSkin, edges, globeLamp, offset, onIsland, rect, reskin, SNOW, uv } from './museum-lib';
import { DECK, fence, plaza } from './museum-plein';

const UW = -8.55, UE = -4.15, THICK = 0.5;
// Deck height along v, from the height model.
const profile: P2[] = [[-41.6, 3.55], [-39.6, 3.7], [-33.9, 4.02], [-25.5, DECK], [21.2, DECK], [27.6, 4.46], [43.2, 4.1], [50.3, 3.85], [58.6, 3.36], [60.4, 3.3]];
export const deckY = (v: number): number => {
  const i = Math.max(1, profile.findIndex((p) => p[0] >= v)), [a, y] = profile[i - 1], [b, z] = profile[i];
  return y + ((z - y) * (v - a)) / (b - a);
};
const spans: [number, number][] = [[-41.6, -33.9], [-33.9, -25.5], [21.2, 27.6], [27.6, 43.2], [43.2, 50.3], [50.3, 58.6], [58.6, 60.4]];
// Piers: outline and top. Only the two in the canal stand on the ice.
const piers: [number, number, number, number][] = [[-9.85, 26.45, -2.76, 28.7], [-9.8, 43.2, -2.75, 50.3]];
const dolphins: P2[] = ([[142, 549.5], [164.5, 552.2], [186.5, 554.7], [206.8, 556.3], [214.5, 579.2], [260.3, 577.3], [264.7, 555], [284.3, 552.5], [307, 549.2], [329.2, 545], [351, 539.7], [372.3, 531.7]] as P2[]).map(([x, z]) => uv(x, z));
// Guide works: outer end, end at the pier, and the side of the fairway.
const guides: [P2, P2, number][] = [
  [uv(219.8, 557.6), uv(232.1, 559.3), 1], [uv(251.9, 556.6), uv(240.1, 558.7), 1],
  [uv(221.7, 577.5), uv(233.6, 574.1), -1], [uv(253.2, 576.2), uv(241.1, 573.4), -1],
];
// Raised landing on the station side with a ramp to both sides.
const LV = 60.4, landing: P2[] = rect(-10, LV, 2.4, LV + 5);

function dolphin(k: Kit, u: number, v: number, side: number): void {
  const green = 0x58bd8c, blue = 0x2f4387;
  k.at(u, 0, v, 0, () => {
    k.lathe('plain', green, [[0.42, 0], [0.42, 2.45], [0.47, 2.45], [0.47, 2.55], [0.1, 2.72], [0.07, 2.84]], 14);
    k.lathe('plain', green, Array.from({ length: 6 }, (_, i): P2 => [0.17 * Math.sin((i * Math.PI) / 5), 2.98 - 0.17 * Math.cos((i * Math.PI) / 5)]), 8);
    k.lathe('snow', SNOW, [[0.49, 2.555], [0.4, 2.66], [0.12, 2.8]], 14); k.lathe('snow', SNOW, [[0.15, 3.07], [0.09, 3.17], [0, 3.19]], 8);
    // Timber fender on the fairway side.
    for (const x of [-0.3, 0.3]) k.box('plain', blue, x, 0.3, side * 0.62, 0.14, 1.95, 0.22, 'b');
    for (const y of [0.75, 1.4, 2.0]) k.box('plain', 0x47598f, 0, y, side * 0.58, 0.72, 0.14, 0.12);
    k.box('snow', SNOW, 0, 2.25, side * 0.62, 0.74, 0.05, 0.22, 'b');
  });
}

function guide(k: Kit, a: P2, b: P2, side: number): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(a[1] - b[1], b[0] - a[0]);
  const flip = Math.cos(ry) < 0 ? -side : side;     // the frame is turned round for the works east of the bridge
  k.at(a[0], 0, a[1], ry, () => {
    // Green steel tube, behind it posts with two rails and white hoops that hold the tube.
    k.at(0.2, 1.25, 0, Math.PI / 2, () => k.lathe('plain', 0x4db584, [[0.36, 0], [0.36, l - 0.2]], 12), Math.PI / 2);
    k.bar('snow', SNOW, [0.3, 1.63, 0], [l, 1.63, 0], 0.36, 0.07);
    const z = flip * 0.62, n = 5;
    for (let i = 0; i <= n; i++) {
      const x = 0.4 + ((l - 0.6) * i) / n;
      k.box('plain', 0x737f86, x, 0, z, 0.24, 2.35, 0.24, 'b'); k.box('snow', SNOW, x, 2.35, z, 0.23, 0.06, 0.23, 'b');
      for (let s = 0; s < 6; s++) {
        const p = (t: number): P3 => [x, 1.25 + 0.55 * Math.sin((t * Math.PI) / 6), z * 0.5 - flip * 0.42 * Math.cos((t * Math.PI) / 6)];
        k.bar('plain', 0xe9ecec, p(s), p(s + 1), 0.13);
      }
    }
    for (const y of [1.3, 2.15]) { k.bar('plain', 0x9aa6ac, [0.2, y, z + flip * 0.16], [l, y, z + flip * 0.16], 0.12, 0.26); k.bar('snow', SNOW, [0.2, y + 0.15, z + flip * 0.16], [l, y + 0.15, z + flip * 0.16], 0.13, 0.05); }
  });
  k.at(a[0], 0, a[1], 0, () => {
    k.lathe('plain', 0x4db584, [[0.5, 0], [0.5, 2.55], [0.12, 2.8], [0.1, 2.9], [0.2, 3.02], [0.2, 3.18], [0, 3.28]], 14);
    k.lathe('snow', SNOW, [[0.5, 2.57], [0.4, 2.7], [0.13, 2.86]], 14);
  });
}

function draw() {
  const k = new Kit(44), blue = 0x62b2d8, teal = 0x86bcc0, w = UE - UW, um = (UW + UE) / 2;
  for (const [a, b] of spans) {
    const ya = deckY(a), yb = deckY(b), land = a < -34 || a >= 58.6;
    const sheet = (u0: number, u1: number, d: number, mat: 'plain' | 'snow', c: number, down = false) => cap(k, mat, c, rect(u0, a, u1, b), ([, v]) => deckY(v) + d, [], down);
    sheet(UW, UE, 0, 'plain', 0xaecbdc); sheet(UW + 0.5, UE - 0.5, 0.03, 'snow', SNOW);
    if (land) { k.box('plain', 0xb9b1a2, um, 1, (a + b) / 2, w, Math.min(ya, yb) - 1.02, b - a, 'tbns'); continue; }
    // Closed underside with the edge girders, all within the 0.5 m that the free height counts with.
    sheet(UW, UE, -THICK + 0.12, 'plain', 0x4f93b4, true);
    for (const u of [UW + 0.12, um, UE - 0.12]) k.bar('plain', u === um ? 0x4f93b4 : blue, [u, ya - THICK / 2 + 0.03, a], [u, yb - THICK / 2 + 0.03, b], 0.26, THICK - 0.06);
    for (let v = a + 1.5; v < b - 0.5; v += 2.2) k.box('plain', 0x4f93b4, um, deckY(v) - THICK + 0.04, v, w - 0.4, 0.12, 0.16, 't');
    for (const u of [UW + 0.16, UE - 0.16]) k.bar('plain', 0x9d8a78, [u, ya + 0.03, a], [u, yb + 0.03, b], 0.34, 0.08);
  }
  // Canal piers: drip-relief walls, stone foot, a pale parapet and a low arched door in the larger one.
  piers.forEach(([u0, v0, u1, v1], n) => {
    const top = deckY((v0 + v1) / 2) - 0.02, high = n ? 0.95 : 0.55;
    edges(k, offset(rect(u0, v0, u1, v1), 0.08), (l) => {
      k.wall('brick', teal, [[0, 1], [l, 1], [l, top], [0, top]], n && l > 6 ? [{ x: l / 2 - 0.6, y: 1.05, w: 1.2, h: 1.9, arch: 0.6, fill: 'door', color: 0x3f8fc4, frame: 0xb7d3d3, sill: null, depth: 0.2 }] : []);
      k.box('plain', 0xcdbfa0, l / 2, 0, 0.03, l + 0.06, 1, 0.12, 'bs');
    });
    cap(k, 'snow', SNOW, rect(u0, v0, UW, v1), top); cap(k, 'snow', SNOW, rect(UE, v0, u1, v1), top);
    for (const [u, s] of [[u0, 1], [u1, -1]] as const) {
      k.box('plain', 0xd3d6bb, u + s * 0.14, top, (v0 + v1) / 2, 0.28, high, v1 - v0, 'b'); k.snow(u + s * 0.14, top + high, (v0 + v1) / 2, 0.3, v1 - v0, 0.07);
      for (const v of [v0 + 0.14, v1 - 0.14]) { const c = s > 0 ? UW : UE, l = Math.abs(c - u); k.box('plain', 0xd3d6bb, (u + c) / 2, top, v, l, high, 0.28, 'b'); k.snow((u + c) / 2, top + high, v, l, 0.3, 0.07); }
    }
  });
  // North abutment: quay platforms beside the walkway.
  for (const [u0, u1] of [[-12.4, UW], [UE, 0.3]]) {
    edges(k, offset(rect(u0, -39.6, u1, -33.85), 0.08), (l) => { k.wall('brick', teal, [[0, 0.9], [l, 0.9], [l, 3.85], [0, 3.85]]); k.box('plain', 0xcdbfa0, l / 2, 0, 0.03, l + 0.06, 0.9, 0.12, 'bs'); k.box('plain', 0x9d8a78, l / 2, 3.8, -0.13, l + 0.08, 0.12, 0.4, 'b'); });
    cap(k, 'snow', SNOW, rect(u0, -39.6, u1, -33.85), 3.9);
    k.at((u0 + u1) / 2, 3.88, -37.6, 0, () => { k.lathe('plain', 0x2f56b8, [[0.65, 0], [0.55, 0.5], [0.1, 1], [0, 1.02]], 12); });
  }

  // Railings: disc posts on the short spans near the museum, all following the slope.
  const on = (u: number, vs: number[]): P3[] => vs.map((v) => [u, deckY(v) + 0.04, v]);
  for (const u of [UW + 0.17, UE - 0.17]) {
    discRailing(k, on(u, [-39.6, -33.9, -25.3])); discRailing(k, on(u, [21, 26.5]));
    discRailing(k, on(u, [28.7, 43.2]), false); discRailing(k, on(u, [50.3, 58.6]), false);
  }
  for (const [u0, u1] of [[-12.2, UW], [UE, 0.1]]) discRailing(k, u0 < -10 ? [[u0, 3.9, -39.4], [u0, 3.9, -34], [u1, 3.9, -34]] : [[u0, 3.9, -34], [u1, 3.9, -34], [u1, 3.9, -39.4]]);
  for (const [u0, v0, u1, v1] of piers) for (const [u, s] of [[u0, -1], [u1, 1]] as const) {
    for (const v of v1 - v0 > 4 ? [v0 + 0.6, v1 - 0.6] : [v0 + 1.1]) { globeLamp(k, u + s * 0.32, v, 3.2, 4); k.box('plain', 0xb4bdc6, u + s * 0.16, 3.6, v, 0.36, 0.14, 0.12); }
  }

  // Station side: brick landing, two ramps, round steps and the blue horseshoe.
  const ly = deckY(LV);
  k.prism('brick', teal, landing, 1.5, ly - 0.01, { top: false, bottom: false });
  cap(k, 'snow', SNOW, landing, ly);
  for (const [a, b, s] of [[-10, -19, -1], [2.4, 18.5, 1]] as const) {
    const low = 2.3, r = rect(Math.min(a, b), LV + 0.4, Math.max(a, b), LV + 4.2), Y = ([u]: P2) => ly + ((low - ly) * (u - a)) / (b - a);
    cap(k, 'snow', SNOW, r, Y);
    edges(k, r, (_l, _i, p, q) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (Math.abs(p[0] - q[0]) > 1) k.wall('brick', teal, [[0, 1.5], [l, 1.5], [l, Y(q)], [0, Y(p)]]); });
    for (const v of [LV + 0.5, LV + 4.1]) k.railing([[a + s * 0.1, ly, v], [b, low + 0.02, v]], { color: 0xa9b7c1, step: 1.4, rails: 4 });
  }
  for (let i = 0; i < 5; i++) {
    const r = 7.2 - i * 0.55, y = 2.3 + (i + 1) * ((ly - 2.3) / 5);
    k.at(-3.8, 0, LV + 4.9, 0, () => { k.lathe('plain', 0xc9b9a4, [[r, 1.8], [r, y - 0.02]], 20, -1.1, 1.1); k.lathe('snow', SNOW, [[r + 0.02, y - 0.02], [r - 0.03, y], [r - 0.6, y]], 20, -1.1, 1.1); });
  }
  cap(k, 'snow', SNOW, [[-3.8, LV + 4.9], ...Array.from({ length: 9 }, (_, i): P2 => [-3.8 + 4.5 * Math.sin(-1.1 + i * 0.275), LV + 4.9 + 4.5 * Math.cos(-1.1 + i * 0.275)])], ly);
  k.at(-2.1, ly - 0.2, LV + 4.2, 0, () => {
    // Horseshoe: two legs and a half ring of fluted blue steel.
    const c = 0x2445c8, R = 1.42, r = 0.72, leg = 5;
    const path: P2[] = [[-R, 0], [-R, leg], ...Array.from({ length: 11 }, (_, i): P2 => [-R * Math.cos(((i + 1) * Math.PI) / 12), leg + R * Math.sin(((i + 1) * Math.PI) / 12)]), [R, leg], [R, 0]];
    const sect = 12, nrm = (i: number): P2 => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const pt = (i: number, j: number): P3 => { const [nx, ny] = nrm(i), t = (j / sect) * Math.PI * 2, q = r * (j % 2 ? 1 : 0.9); return [path[i][0] + nx * q * Math.cos(t), path[i][1] + ny * q * Math.cos(t), 1.15 * q * Math.sin(t)]; };
    for (let i = 0; i + 1 < path.length; i++) for (let j = 0; j < sect; j++) k.quad('plain', c, pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j));
    for (let i = 4; i < 10; i++) k.bar('snow', SNOW, [path[i][0] * 1.5, leg + (path[i][1] - leg) * 1.5 + 0.02, 0], [path[i + 1][0] * 1.5, leg + (path[i + 1][1] - leg) * 1.5 + 0.02, 0], 0.7, 0.1);
  });

  dolphins.forEach(([u, v]) => dolphin(k, u, v, v > 40 ? -1 : 1));
  for (const [a, b, s] of guides) guide(k, a, b, s);
  return reskin(k.build('werkmanbrug'), { brick: dripSkin() });
}

// Sloping parts are handed over as strips of about a metre, so the steps between them stay under six centimetres.
const strips = spans.flatMap(([a, b]) => {
  const n = Math.max(1, Math.round(b - a));
  return Array.from({ length: n }, (_, i) => { const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n; return { outer: rect(UW, p, UE, q).map((r) => collider([r], 0, 0).outer[0]), y: deckY((p + q) / 2) }; });
});
const flat = (r: P2[], y: number) => ({ outer: collider(r, 0, 0).outer, y });
const ramp = ([a, b]: [number, number]) => Array.from({ length: 12 }, (_, i) => {
  const p = a + ((b - a) * i) / 12, q = a + ((b - a) * (i + 1)) / 12, ly = deckY(LV);
  return flat(rect(Math.min(p, q), LV + 0.4, Math.max(p, q), LV + 4.2), ly + ((2.3 - ly) * (i + 0.5)) / 12);
});
const railY = (u: number, a: number, b: number) => fence([[u, a], [u, b]], Math.min(deckY(a), deckY(b)), Math.max(deckY(a), deckY(b)) + 1.1);

export const brug = onIsland({
  id: 'werkmanbrug', name: 'H.N. Werkmanbrug', replaces: ['0014100010940493'], bridge: 'H.N. Werkmanbrug',
  colliders: [
    ...piers.map(([a, b, c, d]) => collider(rect(a, b, c, d), 0, deckY((b + d) / 2) - 0.15)),
    ...dolphins.map(([u, v]) => collider(disc(u, v, 0.6, 8), 0, 3.2)),
    ...guides.map(([a, b, s]) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.sign(b[0] - a[0]), n: P2 = [(-(b[1] - a[1]) / l) * s * t, ((b[0] - a[0]) / l) * s * t];
      const o = (p: P2, d: number): P2 => [p[0] + n[0] * d, p[1] + n[1] * d];
      return collider([o(a, -0.45), o(b, -0.45), o(b, 0.9), o(a, 0.9)], 0, 2.6);
    }),
    ...[UW + 0.1, UE - 0.1].flatMap((u) => [railY(u, -39.6, -25.5), railY(u, 21.2, 27.6), railY(u, 27.6, 43.2), railY(u, 43.2, 50.3), railY(u, 50.3, 60.4)].flat()),
    collider(disc(-3.55, LV + 4.2, 0.8, 8), 3.2, 10), collider(disc(-0.65, LV + 4.2, 0.8, 8), 3.2, 10),
  ],
  walkable: [...strips, ...plaza.map((r) => flat(r, DECK)), flat(landing, deckY(LV)), ...ramp([-10, -19]), ...ramp([2.4, 18.5])],
}, [-6.4, 20], draw);
