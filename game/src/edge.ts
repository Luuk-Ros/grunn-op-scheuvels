// The end of the open city: crush barriers across the streets, netting and open water where the ice stops, and mist behind it all.
// The ridge of snow itself is part of the ground mesh (closeOff in tools/bake.mjs); Collision stops the player.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Prop } from './contract';
import type { WorldData } from './world/load';

const NET = 1.15;
const tube = (a: [number, number, number], b: [number, number, number], r: number, sides = 6) => {
  const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), l = d.length();
  return new THREE.CylinderGeometry(r, r, l, sides, 1, sides < 5).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a);
};
/** One crush barrier, a metre long along x so that it can be stretched to its place. */
function barrier() {
  const parts = [tube([-0.48, 0.16, 0], [-0.48, 1.08, 0], 0.021), tube([0.48, 0.16, 0], [0.48, 1.08, 0], 0.021), tube([-0.48, 1.08, 0], [0.48, 1.08, 0], 0.021), tube([-0.48, 0.2, 0], [0.48, 0.2, 0], 0.016)];
  for (let i = 1; i < 16; i++) parts.push(tube([-0.48 + i * 0.06, 0.2, 0], [-0.48 + i * 0.06, 1.08, 0], 0.008, 3));
  for (const x of [-0.36, 0.36]) parts.push(tube([x, 0.02, -0.3], [x, 0.2, 0], 0.016), tube([x, 0.02, 0.3], [x, 0.2, 0], 0.016));
  return mergeGeometries(parts)!;
}
function board(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}
const closed = () => board(256, 384, (c) => {
  c.fillStyle = '#b3121d'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#f3f3f0'; c.beginPath(); c.arc(128, 128, 88, 0, 7); c.fill();
  c.fillRect(4, 280, 248, 84); c.strokeStyle = '#1c1c1c'; c.lineWidth = 5; c.strokeRect(9, 285, 238, 74);
  c.fillStyle = '#1c1c1c'; c.font = '700 42px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Afgesloten', 128, 324, 222);
});
const thinIce = () => board(256, 384, (c) => {
  c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = '#b3121d'; c.lineWidth = 24; c.beginPath(); c.moveTo(128, 26); c.lineTo(236, 218); c.lineTo(20, 218); c.closePath(); c.stroke(); c.fillStyle = '#f3f3f0'; c.fill();
  c.fillStyle = '#1c1c1c'; c.fillRect(118, 86, 20, 70); c.beginPath(); c.arc(128, 184, 12, 0, 7); c.fill();
  c.fillStyle = '#f3f3f0'; c.fillRect(4, 280, 248, 84); c.strokeStyle = '#1c1c1c'; c.lineWidth = 5; c.strokeRect(9, 285, 238, 74);
  c.fillStyle = '#1c1c1c'; c.font = '700 46px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Dun ijs', 128, 324, 222);
});

export function buildEdge(data: WorldData, groundAt: (x: number, z: number) => number, scene: THREE.Scene): Prop {
  const group = new THREE.Group(); group.name = 'buitenrand';
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.45, metalness: 0.6 }), snow = new THREE.MeshStandardMaterial({ color: 0xf1f4fa, roughness: 0.95 });
  const place = (g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4[], shadow = true) => {
    if (!at.length) return;
    const mesh = new THREE.InstancedMesh(g, m, at.length); at.forEach((t, i) => mesh.setMatrixAt(i, t)); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
  };
  /** From a to b: x runs along the line, z points to the player's side. */
  const span = (a: THREE.Vector3, b: THREE.Vector3, stretch: boolean) => {
    const d = b.clone().sub(a), l = d.length(), x = d.clone().normalize(), z = new THREE.Vector3(-d.z, 0, d.x).normalize(), y = z.clone().cross(x);
    return new THREE.Matrix4().makeBasis(x.multiplyScalar(stretch ? l : 1), y, z).setPosition(a.clone().add(b).multiplyScalar(0.5));
  };
  const signs = { closed: [] as THREE.Matrix4[], ice: [] as THREE.Matrix4[] }, fences: THREE.Matrix4[] = [], beacons: THREE.Matrix4[] = [];
  for (let i = 0; i < data.barriers.length; i += 7) {
    const v = data.barriers.slice(i, i + 7), a = new THREE.Vector3(v[0], v[1], v[2]), b = new THREE.Vector3(v[3], v[4], v[5]); if (a.distanceTo(b) < 0.4) continue;
    fences.push(span(a, b, true));
    const upright = span(a.clone().setY((a.y + b.y) / 2), b.clone().setY((a.y + b.y) / 2), false);
    if (v[6]) signs.closed.push(upright); else if ((i / 7) % 2) beacons.push(upright);
  }
  place(barrier(), steel, fences);
  place(new THREE.BoxGeometry(0.94, 0.045, 0.06).translate(0, 1.115, 0), snow, fences, false);

  // Netting on posts, with a hole in the ice behind it.
  const posts: THREE.Matrix4[] = [], net: number[] = [], netUv: number[] = [], hole: THREE.BufferGeometry[] = [], y = data.iceY;
  for (let i = 0; i < data.ends.length; i += 4) {
    const [ax, az, bx, bz] = data.ends.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.4)), tx = (bx - ax) / l, tz = (bz - az) / l;
    const p = (t: number, out = 0) => [ax + tx * t + tz * out, az + tz * t - tx * out] as const;
    for (let k = 0; k <= n; k++) { const [x, z] = p((l * k) / n, 0.25); posts.push(new THREE.Matrix4().makeRotationZ(Math.sin(k * 5 + i) * 0.05).setPosition(x, y, z)); }
    for (let k = 0; k < n * 4; k++) {
      const s = [k, k + 1].map((v) => { const [x, z] = p((l * v) / (n * 4), 0.25), sag = Math.sin(((v % 4) / 4) * Math.PI) * 0.1; return { x, z, hi: y + NET - sag, lo: y + 0.12, u: (l * v) / (n * 4) }; });
      const [q, r] = s; net.push(q.x, q.lo, q.z, r.x, r.lo, r.z, r.x, r.hi, r.z, q.x, q.lo, q.z, r.x, r.hi, r.z, q.x, q.hi, q.z);
      const v = NET - 0.12; netUv.push(q.u, 0, r.u, 0, r.u, v, q.u, 0, r.u, v, q.u, v);
    }
    const c = new THREE.Vector3((ax + bx) / 2, y, (az + bz) / 2); signs.ice.push(span(new THREE.Vector3(ax, y, az), new THREE.Vector3(bx, y, bz), false).setPosition(c));
    const edge: THREE.Vector2[] = [], steps = Math.max(6, Math.round(l / 1.2)), put = (t: number, out: number) => { const [x, z] = p(t, out); edge.push(new THREE.Vector2(x, -z)); };
    const wetOut = (t: number, goal: number) => {
      let o = goal;
      while (o > 2.0) {
        const [x, z] = p(t, o);
        if (groundAt(x, z) < y + 0.25) break;
        o -= 0.5;
      }
      return Math.max(2.0, o);
    };
    const nears: number[] = [], fars: number[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = (l * k) / steps;
      const near = wetOut(t, 3.2 + Math.sin(k * 2.7) * 0.5 + Math.sin(k * 1.1) * 0.7 + (k === 0 || k === steps ? 1.2 : 0));
      const far = Math.max(near, wetOut(t, 9 + Math.sin(k * 1.9 + 1) * 0.8 + Math.sin(k * 0.8) - (k === 0 || k === steps ? 1.5 : 0)));
      nears.push(near); fars.push(far);
    }
    if (fars.some((f, k) => f > nears[k] + 0.1)) {
      for (let k = 0; k <= steps; k++) put((l * k) / steps, nears[k]);
      for (let k = steps; k >= 0; k--) put((l * k) / steps, fars[k]);
      hole.push(new THREE.ShapeGeometry(new THREE.Shape(edge)).rotateX(-Math.PI / 2).translate(0, y + 0.02, 0));
    }
  }
  place(new THREE.CylinderGeometry(0.035, 0.04, NET + 0.15, 6).translate(0, (NET + 0.15) / 2, 0), new THREE.MeshStandardMaterial({ color: 0x7b5b3d, roughness: 0.9 }), posts);
  if (net.length) {
    const map = board(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#ff6a1a'; c.lineWidth = 11; c.strokeRect(0, 0, 64, 64); }); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(9, 9);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(net, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(netUv, 2)); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.7, emissive: 0xff6a1a, emissiveIntensity: 0.12 })));
    if (hole.length) {
      const water = new THREE.Mesh(mergeGeometries(hole)!, new THREE.MeshStandardMaterial({ color: 0x0b1626, roughness: 0.16, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); water.receiveShadow = true; group.add(water);
    }
  }

  const pole = new THREE.CylinderGeometry(0.03, 0.03, 2.3, 8).translate(0, 1.15, 0.1), face = new THREE.PlaneGeometry(0.66, 0.99).translate(0, 1.85, 0.14);
  place(pole, steel, [...signs.closed, ...signs.ice]);
  for (const [at, map] of [[signs.closed, closed()], [signs.ice, thinIce()]] as const) place(face, new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.6, side: THREE.DoubleSide }), at);
  // Amber road work lamps, blinking slowly.
  const lamp = Object.assign(new THREE.MeshStandardMaterial({ color: 0xffa531, emissive: 0xff8a10, emissiveIntensity: 2 }), { name: 'window-lit' });
  place(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14).rotateX(Math.PI / 2).translate(0, 1.24, 0.02), lamp, beacons, false);

  // Mist: a few see-through curtains, densest near the ground, in the colour of the haze.
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], heights = [-1, 1.5, 4.5, 9], dense = [0.62, 0.55, 0.28, 0];
  for (const ring of data.mist) {
    const pts: [number, number][] = [];
    for (let i = 0, n = ring.length; i < n; i += 2) { const x = ring[i], z = ring[i + 1], x1 = ring[(i + 2) % n], z1 = ring[(i + 3) % n], k = Math.max(1, Math.round(Math.hypot(x1 - x, z1 - z) / 8)); for (let j = 0; j < k; j++) pts.push([x + ((x1 - x) * j) / k, z + ((z1 - z) * j) / k]); }
    // Rounded corners: a sharp one shows as a hard line in the air.
    for (let k = 0; k < 6; k++) { const was = pts.map((p) => [...p]); pts.forEach((p, i) => { const a = was.at(i - 1)!, b = was[(i + 1) % was.length]; p[0] = (a[0] + was[i][0] * 2 + b[0]) / 4; p[1] = (a[1] + was[i][1] * 2 + b[1]) / 4; }); }
    const base = pos.length / 3, w = heights.length;
    pts.forEach(([x, z], i) => { const a0 = pts.at(i - 1)!, b0 = pts[(i + 1) % pts.length], nx = b0[0] - a0[0], nz = b0[1] - a0[1], l = Math.hypot(nx, nz) || 1, g = groundAt(x, z), lift = 1 + 0.25 * Math.sin(x * 0.05) * Math.sin(z * 0.06 + 1), a = 0.85 + 0.15 * Math.sin(x * 0.09 + z * 0.07); heights.forEach((h, k) => { pos.push(x, g + h * lift, z); nor.push(nz / l, 0, -nx / l); col.push(1, 1, 1, dense[k] * a); });
      const j = (i + 1) % pts.length; for (let k = 0; k + 1 < w; k++) idx.push(base + i * w + k, base + j * w + k, base + j * w + k + 1, base + i * w + k, base + j * w + k + 1, base + i * w + k + 1); });
  }
  const haze = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  // A curtain seen from the side, or from close by, fades out: otherwise its edge stands in the air like a pane of glass.
  haze.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vMist;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 mistTo = cameraPosition - position; float mistFar = length(mistTo.xz); vMist = smoothstep(0.08, 0.5, abs(dot(mistTo.xz / max(mistFar, 0.01), normal.xz))) * smoothstep(5.0, 24.0, mistFar);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMist;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vMist;');
  };
  if (pos.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, haze); mesh.name = 'mist'; mesh.renderOrder = 5; group.add(mesh);
  }
  let t = 0;
  return { object: group, update(dt) { t += dt; lamp.emissiveIntensity = t % 1.6 < 0.8 ? 2.4 : 0.15; const f = scene.fog as THREE.FogExp2 | null; if (f) haze.color.copy(f.color); } };
}
