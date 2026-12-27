// 't Peerd van Ome Loeks: white horse with a man at its flank and a streaming tail, on a low dark plinth.
import * as THREE from 'three';
import { Kit, type P3 } from './kit';

type Ring = [x: number, y: number, z: number, rx: number, ry?: number];

/** Smooth limb: an elliptical section swept along a curve through the given stations, closed with rounded ends. */
function limb(out: THREE.BufferGeometry[], st: Ring[], seg = 10, sub = 4): void {
  const curve = new THREE.CatmullRomCurve3(st.map((s) => new THREE.Vector3(s[0], s[1], s[2])));
  const rad = new THREE.CatmullRomCurve3(st.map((s) => new THREE.Vector3(s[3], s[4] ?? s[3], 0)));
  const n = (st.length - 1) * sub, p: number[] = [], idx: number[] = [];
  const side = new THREE.Vector3(), up = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPoint(i / n, c); curve.getTangent(i / n, t);
    const r = rad.getPoint(i / n);
    // The horse is modelled in the yz plane, so x is a stable side vector for every limb but sideways ones.
    side.set(1, 0, 0);
    if (Math.abs(t.x) > 0.8) side.set(0, 0, 1);
    up.crossVectors(t, side).normalize(); side.crossVectors(up, t).normalize();
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      p.push(c.x + side.x * Math.cos(a) * r.x + up.x * Math.sin(a) * r.y,
        c.y + side.y * Math.cos(a) * r.x + up.y * Math.sin(a) * r.y,
        c.z + side.z * Math.cos(a) * r.x + up.z * Math.sin(a) * r.y);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b = i * seg + ((j + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  for (const [ring, u, flip] of [[0, 0, true], [n, 1, false]] as [number, number, boolean][]) {
    const q = curve.getPoint(u), d = curve.getTangent(u).multiplyScalar((u ? 1 : -1) * st[u ? st.length - 1 : 0][3] * 0.6);
    const k = p.length / 3;
    p.push(q.x + d.x, q.y + d.y, q.z + d.z);
    for (let j = 0; j < seg; j++) {
      const a = ring * seg + j, b = ring * seg + ((j + 1) % seg);
      idx.push(...(flip ? [k, b, a] : [k, a, b]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  out.push(g);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], idx: number[] = [];
  for (const g of parts) {
    const o = p.length / 3;
    p.push(...(g.getAttribute('position').array as Float32Array));
    n.push(...(g.getAttribute('normal').array as Float32Array));
    for (const i of g.getIndex()!.array) idx.push(i + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(idx);
  return g;
}

const PLINTH = 2.02;

export function buildPeerd(): THREE.Group {
  const parts: THREE.BufferGeometry[] = [];
  const Y = 0.42; // top of the plinth
  // Horse: head towards +z (the station), tail to the canal.
  limb(parts, [[0, Y + 1.32, -1.12, 0.2, 0.22], [0, Y + 1.36, -0.85, 0.36, 0.37], [0, Y + 1.28, -0.35, 0.37, 0.37], [0, Y + 1.26, 0.2, 0.37, 0.4], [0, Y + 1.32, 0.68, 0.3, 0.4], [0, Y + 1.36, 0.92, 0.17, 0.26]], 16, 5);
  // Neck stretched forward and down, with a proper cheek and a narrow muzzle.
  limb(parts, [[0, Y + 1.32, 0.55, 0.24, 0.4], [0, Y + 1.46, 0.95, 0.17, 0.32], [0, Y + 1.52, 1.28, 0.125, 0.23], [0, Y + 1.46, 1.52, 0.11, 0.17]], 16);
  limb(parts, [[0, Y + 1.5, 1.44, 0.1, 0.13], [0, Y + 1.37, 1.6, 0.125, 0.19], [0, Y + 1.15, 1.74, 0.1, 0.14], [0, Y + 0.95, 1.84, 0.075, 0.095], [0, Y + 0.84, 1.9, 0.08, 0.09]], 14);
  for (const s of [-1, 1]) {
    limb(parts, [[s * 0.07, Y + 1.55, 1.48, 0.04], [s * 0.1, Y + 1.7, 1.47, 0.045], [s * 0.1, Y + 1.8, 1.5, 0.012]], 6, 2);
    const f = s * 0.12; // legs of one side stand a little ahead of the other pair
    limb(parts, [[s * 0.19, Y + 1.2, 0.66, 0.15, 0.2], [s * 0.2, Y + 0.85, 0.74 + f, 0.1, 0.12], [s * 0.2, Y + 0.55, 0.8 + f, 0.07, 0.075], [s * 0.2, Y + 0.2, 0.82 + f, 0.05, 0.055], [s * 0.2, Y + 0.08, 0.86 + f, 0.075, 0.085], [s * 0.2, Y + 0.02, 0.88 + f, 0.085, 0.1]], 10);
    limb(parts, [[s * 0.2, Y + 1.25, -0.8, 0.18, 0.3], [s * 0.21, Y + 0.88, -0.78 - f, 0.12, 0.19], [s * 0.21, Y + 0.6, -0.98 - f, 0.07, 0.09], [s * 0.21, Y + 0.22, -0.94 - f, 0.05, 0.06], [s * 0.21, Y + 0.08, -0.9 - f, 0.075, 0.085], [s * 0.21, Y + 0.02, -0.88 - f, 0.085, 0.1]], 10);
  }
  // Tail in an S, standing up from the croup.
  limb(parts, [[0, Y + 1.42, -1.1, 0.07], [0.02, Y + 1.62, -1.34, 0.08], [0.02, Y + 1.78, -1.62, 0.09], [0.08, Y + 2.0, -1.84, 0.08], [0.2, Y + 2.2, -1.98, 0.03]], 8);
  limb(parts, [[0, Y + 1.66, 0.6, 0.03, 0.06], [0, Y + 1.78, 0.98, 0.05, 0.09], [0, Y + 1.76, 1.3, 0.05, 0.08], [0, Y + 1.6, 1.52, 0.03, 0.06]], 6);
  // The man leans against the flank, one arm over the back, the other reaching for the tail.
  limb(parts, [[0.62, Y + 0.95, -0.32, 0.17, 0.14], [0.6, Y + 1.2, -0.36, 0.16, 0.13], [0.56, Y + 1.48, -0.42, 0.21, 0.14], [0.55, Y + 1.6, -0.43, 0.1, 0.09]], 12);
  limb(parts, [[0.54, Y + 1.55, -0.43, 0.065], [0.53, Y + 1.68, -0.43, 0.075, 0.08], [0.51, Y + 1.8, -0.42, 0.095, 0.115], [0.5, Y + 1.91, -0.42, 0.095, 0.11], [0.5, Y + 1.97, -0.42, 0.05, 0.06]], 12);
  for (const s of [-1, 1])
    limb(parts, [[0.62, Y + 0.98, -0.32 + s * 0.08, 0.115], [0.66, Y + 0.52, -0.32 + s * 0.17, 0.085], [0.7, Y + 0.1, -0.34 + s * 0.27, 0.055], [0.78, Y + 0.04, -0.34 + s * 0.27, 0.055]], 9);
  limb(parts, [[0.55, Y + 1.5, -0.3, 0.085], [0.4, Y + 1.56, -0.1, 0.07], [0.16, Y + 1.66, 0.02, 0.055]], 8);
  limb(parts, [[0.57, Y + 1.5, -0.5, 0.085], [0.68, Y + 1.28, -0.82, 0.07], [0.42, Y + 1.42, -1.1, 0.055], [0.1, Y + 1.5, -1.2, 0.055]], 8);

  const k = new Kit(11);
  // The plinth runs from below the paving to the horse's feet.
  k.box('plain', 0x34363a, 0, Y - PLINTH, -0.05, 1.5, PLINTH, 2.5, 'b');
  k.snow(0, 0.42, -0.05, 1.46, 2.46, 0.05);
  const g = k.build('peerd');
  const horse = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.55 }));
  horse.name = 'peerd-horse';
  horse.castShadow = horse.receiveShadow = true;
  g.add(horse);
  return g;
}

// Station square is about 1.63 m NAP here (1.48 to 1.79 under the plinth).
export const PEERD_AT: P3 = [121.9, 2.88, 636.2];

/** The plinth in world coordinates, so that nobody walks through it. */
export const PEERD_COLLIDERS = [{
  outer: [[-0.75, -1.3], [0.75, -1.3], [0.75, 1.2], [-0.75, 1.2]].map(([x, z]) => [PEERD_AT[0] + x, PEERD_AT[2] + z] as [number, number]),
  y0: PEERD_AT[1] + 0.42 - PLINTH, y1: PEERD_AT[1] + 0.42,
}];
