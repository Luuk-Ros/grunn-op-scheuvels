// Terugkerende bouwdelen: borstweringen, pinakels, sneeuwranden, open kapellen.
import * as THREE from 'three';
import { Kit, type MatName, type P2, type P3, type Opening, ngon, outline } from './kit';

/** Staaf langs een pad met vierkante doorsnede. */
export function tube(k: Kit, mat: MatName, pts: P3[], r: number, color?: number, closed = false) {
  const v = pts.map(p => new THREE.Vector3(...p)), n = v.length, rings: P3[][] = [];
  for (let i = 0; i < n; i++) {
    const a = v[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = v[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const t = b.clone().sub(a).normalize(), up = Math.abs(t.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const s = up.clone().cross(t).normalize(), u = t.clone().cross(s);
    rings.push(([[1, 1], [-1, 1], [-1, -1], [1, -1]] as P2[]).map(([p, q]) => { const w = v[i].clone().addScaledVector(s, p * r).addScaledVector(u, q * r); return [w.x, w.y, w.z] as P3; }));
  }
  for (let i = 0; i < (closed ? n : n - 1); i++) { const A = rings[i], B = rings[(i + 1) % n];
    for (let j = 0; j < 4; j++) { const l = (j + 1) % 4; k.quad(mat, A[j], A[l], B[l], B[j], color); } }
  if (!closed) { const [a, b, c, d] = rings[0]; k.quad(mat, d, c, b, a, color); const e = rings[n - 1]; k.quad(mat, e[0], e[1], e[2], e[3], color); }
}
/** Voer fn uit per zijde van een plattegrond: x langs de zijde, z naar buiten, oorsprong in het midden. */
export function sides(k: Kit, pts: P2[], y: number, fn: (len: number, i: number) => void) {
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1];
    k.at((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), () => fn(Math.hypot(dx, dz), i)); });
}
/** Gemetselde/gehouwen kroonlijst rondom met sneeuw erop. steps = [uitkraging, hoogte][] van onder naar boven. */
export function cornice(k: Kit, mat: MatName, plan: (grow: number) => P2[], y: number, steps: [number, number][], color?: number, snow = 0.14) {
  let yy = y;
  for (const [g, h] of steps) { k.loft(mat, [{ y: yy, pts: plan(g) }, { y: yy + h, pts: plan(g) }], color, true, true); yy += h; }
  if (snow) { const g = steps[steps.length - 1][0]; k.loft('snow', [{ y: yy, pts: plan(g) }, { y: yy + snow * 0.6, pts: plan(g + 0.02) }, { y: yy + snow, pts: plan(g - snow) }], undefined, true); }
  return yy;
}
/** Gotische borstwering: rij spitsboogjes tussen regels. */
export function balustrade(k: Kit, mat: MatName, pts: P2[], y: number, h: number, color?: number, unit = 0.8, gothic = true, snow = true) {
  sides(k, pts, y, len => {
    const n = Math.max(1, Math.round(len / unit)), u = len / n;
    k.box(mat, 0, 0, 0, len, h * 0.12, 0.22, color); k.box(mat, 0, h * 0.86, 0, len + 0.1, h * 0.14, 0.26, color, snow ? 0.09 : 0);
    if (k.quality === 'low') { for (let i = 0; i <= n; i++) k.box(mat, -len / 2 + i * u, h * 0.12, 0, 0.14, h * 0.74, 0.14, color); return; }
    for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * u;
      if (gothic) { const o: Opening = { x, y: h * 0.12, w: u - 0.16, h: h * 0.66, shape: 'pointed' }, hole = outline(o, 0, 2);
        const r: P2[] = [[x - u / 2, h * 0.12], [x + u / 2, h * 0.12], [x + u / 2, h * 0.86], [x - u / 2, h * 0.86]];
        hole[0][1] = hole[1][1] = h * 0.14; k.face(mat, r, [hole], 0.07, color); k.face(mat, r, [hole], -0.07, color, true);
      } else k.box(mat, x, h * 0.12, 0, 0.13, h * 0.74, 0.13, color); }
    if (!gothic) k.box(mat, -len / 2, 0, 0, 0.26, h * 1.05, 0.26, color, snow ? 0.08 : 0);
  });
}
export function pinnacle(k: Kit, mat: MatName, x: number, y: number, z: number, w: number, h: number, color?: number) {
  const s = (g: number): P2[] => ngon(4, g / 2, x, z);
  k.loft(mat, [{ y, pts: s(w) }, { y: y + h * 0.42, pts: s(w) }], color);
  k.loft(mat, [{ y: y + h * 0.42, pts: s(w * 1.3) }, { y: y + h * 0.5, pts: s(w * 1.3) }], color, true, true);
  k.loft(mat, [{ y: y + h * 0.5, pts: s(w * 0.85) }, { y: y + h * 0.9, pts: s(w * 0.22) }], color, true);
  k.lathe(mat, x, z, [[0, y + h * 0.86], [w * 0.3, y + h * 0.92], [0, y + h]], 5, color);
  k.loft('snow', [{ y: y + h * 0.5, pts: s(w * 1.24) }, { y: y + h * 0.54, pts: s(w * 0.95) }], undefined, true);
}
/** Muurzijde als open arcade (doorkijkbaar): dikke plaat met boogopeningen. */
export function arcade(k: Kit, mat: MatName, len: number, h: number, holes: Opening[], thick: number, color?: number) {
  const r: P2[] = [[-len / 2, 0], [len / 2, 0], [len / 2, h], [-len / 2, h]], hs = holes.map(o => outline(o, 0, 4));
  k.face(mat, r, hs, 0, color); k.face(mat, r, hs, -thick, color, true);
  for (const ring of hs) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; k.quad(mat, [p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], -thick], [p[0], p[1], -thick], color); });
}
/** Open wijzerplaat (skelet) met Romeinse streepjes, in het vlak z=0. Staat op tien over tien. */
export function clock(k: Kit, x: number, y: number, r: number, ring = 0x14161a, gold = 0xf2c34a, solid?: number) {
  k.at(x, y, 0, 0, () => {
    const c = (rad: number, n = 28): P2[] => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * rad, Math.sin(i / n * Math.PI * 2) * rad]);
    if (solid !== undefined) k.plate('plain', c(r), 0, 0.08, solid);
    const z = 0.1, band = (a: number, b: number) => { const A = c(a), B = c(b); k.ringFace(A, B, z, ring); k.ringFace(A, B, z - 0.08, ring); };
    band(r, r * 0.95); band(r * 0.62, r * 0.58);
    const bar = (a: number, r0: number, r1: number, w: number, zz: number, off = 0) => { const s = Math.sin(a), q = Math.cos(a), P = (d: number, e: number): P3 => [s * d + q * e, q * d - s * e, zz];
      k.quad('metal', P(r0, off - w), P(r0, off + w), P(r1, off + w * 1.25), P(r1, off - w * 1.25), gold); };
    const strokes = [3, 1, 2, 3, 3, 2, 3, 4, 4, 3, 2, 3];
    for (let i = 0; i < 12; i++) for (let j = 0; j < strokes[i]; j++) bar(i * Math.PI / 6, r * 0.65, r * 0.92, r * 0.018, z + 0.02, (j - (strokes[i] - 1) / 2) * r * 0.07);
    bar(Math.PI / 3, -r * 0.15, r * 0.85, r * 0.03, z + 0.08); bar(-Math.PI / 3 + 0.09, -r * 0.12, r * 0.55, r * 0.045, z + 0.06);
  });
}
