import * as THREE from 'three';
import { Kit, propMaterial, type Mat, type V3 } from './props-kit';

export type BikeKind = 'omafiets' | 'stadsfiets' | 'bakfiets' | 'fatbike';

export interface BikeRigSpec {
  wheelR: number;
  frontWheelR: number;
  saddle: [number, number, number];
  crank: [number, number, number];
  crankR: number;
  grips: [[number, number, number], [number, number, number]];
  steerer: [number, number, number];
  leanMax: number;
  rearWheelZ: number;
  frontWheelZ: number;
  pedalX: number;
  /** [pelvisFwd, spineFwd] forward torso lean in radians while riding. */
  leanFwd: [number, number];
}

/**
 * Exact animated bicycle geometry coordinates in Character/Bike local space:
 * forward = -z, right = +x, up = +y, ground = y = 0.
 */
export const BIKE_RIG: Record<BikeKind, BikeRigSpec> = {
  omafiets: {
    wheelR: 0.345, frontWheelR: 0.345,
    saddle: [0, 0.90, 0.31], crank: [0, 0.29, 0.10], crankR: 0.165,
    grips: [[-0.27, 1.075, -0.05], [0.27, 1.075, -0.05]],
    steerer: [0, 0.815, -0.385], leanMax: 0.36,
    rearWheelZ: 0.56, frontWheelZ: -0.57, pedalX: 0.14, leanFwd: [0.06, 0.22],
  },
  stadsfiets: {
    wheelR: 0.34, frontWheelR: 0.34,
    saddle: [0, 0.91, 0.30], crank: [0, 0.285, 0.10], crankR: 0.165,
    grips: [[-0.27, 1.03, -0.11], [0.27, 1.03, -0.11]],
    steerer: [0, 0.795, -0.35], leanMax: 0.40,
    rearWheelZ: 0.55, frontWheelZ: -0.56, pedalX: 0.14, leanFwd: [0.10, 0.28],
  },
  bakfiets: {
    wheelR: 0.33, frontWheelR: 0.255,
    saddle: [0, 0.89, 0.55], crank: [0, 0.285, 0.36], crankR: 0.16,
    grips: [[-0.28, 1.06, 0.21], [0.28, 1.06, 0.21]],
    steerer: [0, 0.78, 0.10], leanMax: 0.22,
    rearWheelZ: 0.82, frontWheelZ: -0.88, pedalX: 0.145, leanFwd: [0.06, 0.20],
  },
  fatbike: {
    wheelR: 0.28, frontWheelR: 0.28,
    saddle: [0, 0.81, 0.28], crank: [0, 0.28, 0.08], crankR: 0.155,
    grips: [[-0.31, 1.05, -0.10], [0.31, 1.05, -0.10]],
    steerer: [0, 0.75, -0.33], leanMax: 0.34,
    rearWheelZ: 0.56, frontWheelZ: -0.56, pedalX: 0.165, leanFwd: [0.04, 0.18],
  },
};

/** Exact grip position in unleaned bike space after rotating around the steerer axis by +steer (left). */
export function gripPos(kind: BikeKind, side: 0 | 1, steer: number, out: THREE.Vector3) {
  const r = BIKE_RIG[kind], g = r.grips[side], st = r.steerer;
  const dx = g[0] - st[0], dz = g[2] - st[2], c = Math.cos(steer), s = Math.sin(steer);
  return out.set(st[0] + dx * c + dz * s, g[1], st[2] - dx * s + dz * c);
}

/** Exact pedal platform center in unleaned bike space. side 0 = left (+pi), side 1 = right (0). */
export function pedalPos(kind: BikeKind, side: 0 | 1, pedal: number, out: THREE.Vector3) {
  const r = BIKE_RIG[kind], a = pedal + (side ? 0 : Math.PI);
  return out.set((side ? 1 : -1) * r.pedalX, r.crank[1] - r.crankR * Math.sin(a), r.crank[2] - r.crankR * Math.cos(a));
}

export interface RiddenBike {
  object: THREE.Object3D;
  setBike(kind: BikeKind, seed: number): void;
  update(dt: number, state: { speed: number; steer: number; pedal: number; turn: number; braking: boolean }): void;
}

const STEEL: Mat = { c: '#8b9198', r: 0.35, m: 0.85, s: false };
const BLACK: Mat = { c: '#14161a', r: 0.38, m: 0.2, p: 'paint', s: false };
const RUBBER: Mat = { c: '#101113', r: 0.86, s: false };
const LEATHER: Mat = { c: '#3a2216', r: 0.6, s: false };
const OAK: Mat = { c: '#8c6239', r: 0.78, p: 'wood', s: false };
const BATTERY: Mat = { c: '#191c20', r: 0.45, m: 0.15, p: 'paint', s: false };
const TRIM: Mat = { c: '#23262b', r: 0.42, m: 0.5, s: false };

const OMA_COLORS = ['#14161a', '#14161a', '#16302a', '#2a3a55', '#5c1f22', '#c9c2b2'];
const STAD_COLORS = ['#2d4a5c', '#2a4438', '#8a5a2b', '#33373d', '#7a332d'];
const BAK_COLORS = ['#183229', '#1c1f24', '#1d3048', '#2a2826'];
const FAT_COLORS = ['#1b1d20', '#3d4536', '#9b8d72', '#26292f'];

const VARIANTS: Record<BikeKind, number> = { omafiets: 6, stadsfiets: 5, bakfiets: 4, fatbike: 4 };

const meshFrom = (k: Kit, name: string) => {
  const m = new THREE.Mesh(k.build(), propMaterial());
  m.castShadow = m.receiveShadow = true;
  m.name = name;
  return m;
};

/** Wheel centered at origin in local YZ plane (axle along X, rolls forward around -X). */
function buildWheel(r: number, tireR: number, rimR: number, hubM: Mat, spokes: number, hubW = 0.05, seed = 1) {
  const k = new Kit(1, seed), n = 28;
  k.tube(Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [0, Math.sin(a) * (r - tireR), Math.cos(a) * (r - tireR)] as V3;
  }), tireR, RUBBER, { sides: 6, closed: true });
  k.tube(Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return [0, Math.sin(a) * rimR, Math.cos(a) * rimR] as V3;
  }), 0.012, hubM, { sides: 4, closed: true });
  k.at(0, 0, 0, () => k.lathe([[0.014, -hubW], [0.024, -hubW * 0.7], [0.024, hubW * 0.7], [0.014, hubW]], 0, 0, 0, hubM, 8), 0, 0, Math.PI / 2);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + s * 0.4;
    k.rod([s * hubW * 0.55, Math.sin(b) * 0.022, Math.cos(b) * 0.022], [0, Math.sin(a) * rimR, Math.cos(a) * rimR], 0.0017, hubM, 3);
  }
  return meshFrom(k, 'wheel');
}

function drawFenderZ(k: Kit, r: number, halfW: number, a0: number, a1: number, m: Mat) {
  // angle 0 = +z (rear), pi/2 = +y (top), pi = -z (front)
  k.grid(16, 4, (u, v) => {
    const a = a0 + (a1 - a0) * u, c = (v - 0.5) * 2, rr = r - c * c * (halfW * 0.42);
    return [c * halfW, Math.sin(a) * rr, Math.cos(a) * rr];
  }, m);
}

function drawSaddleZ(k: Kit, m: Mat, len = 0.27, rearW = 0.088, th = 0.042) {
  // nose points toward -z, wider rear at +z
  k.grid(10, 8, (u, v) => {
    const Z = (0.42 - u) * len, w = (0.022 + rearW * Math.pow(1 - u, 1.35)) * Math.min(1, Math.sqrt(u * 9 + 0.05)) * Math.min(1, Math.sqrt((1 - u) * 12)), a = v * Math.PI;
    return [Math.cos(a) * w, Math.sin(a) * th * (0.55 + 0.45 * Math.min(1, u * 5) * Math.min(1, (1 - u) * 5)) + (u < 0.2 ? 0.008 : 0), Z];
  }, m);
}

interface RigInstance {
  kind: BikeKind;
  root: THREE.Group;
  rearWheel: THREE.Mesh;
  frontWheel: THREE.Mesh;
  forkGroup: THREE.Group;
  frontForkGroup?: THREE.Group;
  crankGroup: THREE.Group;
  pedalL: THREE.Mesh;
  pedalR: THREE.Mesh;
  tailMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
}

function buildCrank(kind: BikeKind, armMat: Mat, seed: number) {
  const rig = BIKE_RIG[kind], group = new THREE.Group();
  group.name = 'crank';
  group.position.set(...rig.crank);
  const armX = kind === 'fatbike' ? 0.082 : 0.068;
  const k = new Kit(1, seed);
  // Axle + right arm forward (-z) + left arm rearward (+z)
  k.rod([-armX, 0, 0], [armX, 0, 0], 0.012, STEEL, 6, true);
  k.rod([armX, 0, 0], [armX, 0, -rig.crankR], 0.009, armMat, 5, true);
  k.rod([-armX, 0, 0], [-armX, 0, rig.crankR], 0.009, armMat, 5, true);
  group.add(meshFrom(k, 'arms'));

  const makePedal = (side: 0 | 1) => {
    const pk = new Kit(1, seed + 1 + side);
    pk.box(0.082, 0.02, 0.095, 0, 0, 0, RUBBER, { b: 0.004 });
    pk.rod([side ? -0.055 : 0.055, 0, 0], [side ? -0.01 : 0.01, 0, 0], 0.005, STEEL, 4);
    const pm = meshFrom(pk, side ? 'pedalR' : 'pedalL');
    pm.position.set((side ? 1 : -1) * rig.pedalX, 0, side ? -rig.crankR : rig.crankR);
    return pm;
  };
  const pedalL = makePedal(0), pedalR = makePedal(1);
  group.add(pedalL, pedalR);
  return { crankGroup: group, pedalL, pedalR };
}

function buildRig(kind: BikeKind, variant: number): RigInstance {
  const rig = BIKE_RIG[kind], root = new THREE.Group();
  root.name = `fiets-${kind}-${variant}`;
  const tailMat = new THREE.MeshStandardMaterial({ color: '#8a1210', emissive: '#ff261b', emissiveIntensity: 0.65, roughness: 0.25 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff3d4', emissive: '#ffdca0', emissiveIntensity: 1.4, roughness: 0.2 });

  const frameK = new Kit(1, 100 + variant * 17);
  const forkK = new Kit(1, 200 + variant * 19);
  const frontForkK = kind === 'bakfiets' ? new Kit(1, 300 + variant * 23) : undefined;
  const forkGroup = new THREE.Group();
  forkGroup.name = 'fork';
  forkGroup.position.set(...rig.steerer);
  let frontForkGroup: THREE.Group | undefined;

  let rearWheel: THREE.Mesh, frontWheel: THREE.Mesh, crankArmMat: Mat = STEEL;
  let tailPos: V3 = [0, 0.72, 0.85], tailSize: V3 = [0.068, 0.032, 0.02];
  let headPos: V3 = [0, 0.04, -0.09], headParent: THREE.Object3D = forkGroup, headRadius = 0.026;

  if (kind === 'omafiets') {
    const col = OMA_COLORS[variant % OMA_COLORS.length], P: Mat = { ...BLACK, c: col };
    const wr = rig.wheelR, bz = rig.rearWheelZ, fz = rig.frontWheelZ;
    rearWheel = buildWheel(wr, 0.021, 0.318, STEEL, 24, 0.05, 11);
    frontWheel = buildWheel(wr, 0.021, 0.318, STEEL, 24, 0.05, 12);
    rearWheel.position.set(0, wr, bz);
    frontWheel.position.set(0, wr - rig.steerer[1], fz - rig.steerer[2]);

    frameK.at(0, wr, bz, () => {
      drawFenderZ(frameK, 0.39, 0.032, -0.25, Math.PI - 0.55, P);
      for (const s of [-1, 1]) frameK.grid(10, 2, (u, v) => {
        const a = 0.03 * Math.PI + u * 2.1, r = 0.382 - v * 0.24;
        return [s * (0.036 + v * 0.012), Math.sin(a) * r, Math.cos(a) * r];
      }, { ...P, c: '#17181b', r: 0.55, p: 'cloth', s: false });
    });
    const crank: V3 = rig.crank, seatT: V3 = [0, 0.80, 0.27], headT: V3 = [0, 0.93, -0.36], headB: V3 = [0, 0.70, -0.41];
    frameK.tube([headB, [0, 0.47, -0.24], [0, 0.32, -0.06], crank], 0.018, P, { steps: 9 });
    frameK.tube([[0, 0.86, -0.375], [0, 0.62, -0.22], [0, 0.47, -0.02], [0, 0.50, 0.175]], 0.0155, P, { steps: 9 });
    frameK.rod(crank, seatT, 0.017, P, 8);
    frameK.rod(headB, headT, 0.021, P, 8);
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.03, 0.29, 0.12], [s * 0.055, wr, bz], 0.009, P, 5);
      frameK.rod([s * 0.02, 0.73, 0.25], [s * 0.055, wr, bz], 0.0075, P, 5);
    }
    frameK.rod(seatT, [0, 0.89, 0.30], 0.013, STEEL, 7);
    // Closed chaincase on right (+x) side
    frameK.grid(20, 1, (u, v) => {
      const a = u * Math.PI * 2, c = Math.cos(a);
      const z = c > 0 ? bz - 0.02 + c * 0.075 : 0.10 + c * 0.125;
      const y = c > 0 ? 0.34 : 0.29;
      const r = c > 0 ? 0.07 : 0.12;
      return [0.045 + v * 0.032, y + Math.sin(a) * r, z];
    }, { ...P, r: 0.45 }, { closeU: true, flip: true });
    // Rear carrier
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.06, 0.775, 0.88], [s * 0.05, 0.775, 0.30], 0.0065, P, 5);
      frameK.rod([s * 0.06, 0.775, 0.76], [s * 0.065, wr, bz], 0.005, P, 4);
    }
    for (const z of [0.86, 0.70, 0.54, 0.38]) frameK.rod([-0.06, 0.775, z], [0.06, 0.775, z], 0.005, P, 4);
    frameK.at(0, rig.saddle[1] - 0.02, rig.saddle[2], () => drawSaddleZ(frameK, LEATHER, 0.28, 0.088, 0.044));
    tailPos = [0, 0.775, 0.895];
    // Fork + swept handlebar relative to steerer
    const st = rig.steerer;
    for (const s of [-1, 1]) forkK.tube([[s * 0.03, 0.70 - st[1], -0.415 - st[2]], [s * 0.045, 0.55 - st[1], -0.46 - st[2]], [s * 0.048, 0.42 - st[1], -0.505 - st[2]], [s * 0.05, wr - st[1], fz - st[2]]], 0.0095, P, { steps: 5, sides: 5 });
    forkK.box(0.09, 0.03, 0.05, 0, 0.71 - st[1], -0.413 - st[2], P);
    forkK.at(0, wr - st[1], fz - st[2], () => drawFenderZ(forkK, 0.39, 0.032, 0.35, Math.PI + 0.38, P));
    forkK.rod([0, 0.92 - st[1], -0.355 - st[2]], [0, 1.07 - st[1], -0.33 - st[2]], 0.012, STEEL, 7);
    for (const s of [-1, 1]) {
      const gx = rig.grips[s > 0 ? 1 : 0][0], gy = rig.grips[s > 0 ? 1 : 0][1], gz = rig.grips[s > 0 ? 1 : 0][2];
      forkK.tube([[0, 1.06 - st[1], -0.33 - st[2]], [s * 0.12, 1.09 - st[1], -0.355 - st[2]], [s * 0.24, 1.10 - st[1], -0.29 - st[2]], [gx, gy - st[1], gz - st[2] - 0.06], [gx, gy - st[1], gz - st[2] + 0.05]], 0.0105, STEEL, { steps: 10, sides: 6 });
      forkK.rod([gx, gy - st[1], gz - st[2] - 0.05], [gx, gy - st[1], gz - st[2] + 0.07], 0.017, { c: '#1a1512', r: 0.8, s: false }, 7, true);
    }
    headPos = [0, 0.86 - st[1], -0.465 - st[2]];
    forkK.at(headPos[0], headPos[1], headPos[2] + 0.025, () => forkK.lathe([[0.008, -0.04], [0.028, -0.02], [0.032, 0.016], [0.028, 0.022]], 0, 0, 0, STEEL, 10), -Math.PI / 2);
  } else if (kind === 'stadsfiets') {
    const col = STAD_COLORS[variant % STAD_COLORS.length], P: Mat = { ...BLACK, c: col, r: 0.36, m: 0.25 }, FEND: Mat = { c: '#1f2328', r: 0.4, m: 0.25, p: 'paint', s: false };
    crankArmMat = TRIM;
    const wr = rig.wheelR, bz = rig.rearWheelZ, fz = rig.frontWheelZ;
    rearWheel = buildWheel(wr, 0.02, wr - 0.029, STEEL, 24, 0.05, 21);
    frontWheel = buildWheel(wr, 0.02, wr - 0.029, STEEL, 24, 0.05, 22);
    rearWheel.position.set(0, wr, bz);
    frontWheel.position.set(0, wr - rig.steerer[1], fz - rig.steerer[2]);

    frameK.at(0, wr, bz, () => drawFenderZ(frameK, wr + 0.036, 0.028, -0.25, Math.PI - 0.52, FEND));
    const crank: V3 = rig.crank, seatT: V3 = [0, 0.79, 0.27], headB: V3 = [0, 0.695, -0.36], headT: V3 = [0, 0.88, -0.315];
    frameK.rod(headB, crank, 0.019, P, 8);
    frameK.rod(headT, [0, 0.745, 0.26], 0.016, P, 8);
    frameK.rod(crank, seatT, 0.018, P, 8);
    frameK.rod(headB, headT, 0.022, P, 8);
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.032, 0.285, 0.12], [s * 0.055, wr, bz], 0.0095, P, 5);
      frameK.rod([s * 0.022, 0.73, 0.26], [s * 0.055, wr, bz], 0.008, P, 5);
    }
    frameK.rod(seatT, [0, 0.895, 0.30], 0.0135, TRIM, 7);
    frameK.box(0.016, 0.048, 0.45, 0.058, 0.365, 0.325, FEND, { rx: 0.08, b: 0.005 });
    frameK.box(0.016, 0.038, 0.45, 0.058, 0.235, 0.325, FEND, { rx: -0.09, b: 0.005 });
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.058, 0.745, 0.82], [s * 0.046, 0.745, 0.28], 0.0065, TRIM, 5);
      frameK.rod([s * 0.058, 0.745, 0.74], [s * 0.062, wr, bz], 0.0055, TRIM, 4);
    }
    for (const z of [0.79, 0.63, 0.47, 0.33]) frameK.rod([-0.056, 0.745, z], [0.056, 0.745, z], 0.005, TRIM, 4);
    frameK.at(0, rig.saddle[1] - 0.02, rig.saddle[2], () => drawSaddleZ(frameK, variant % 2 ? LEATHER : { c: '#1c1d20', r: 0.65, s: false }, 0.27, 0.072, 0.04));
    tailPos = [0, 0.745, 0.84]; tailSize = [0.068, 0.028, 0.022];

    const st = rig.steerer;
    for (const s of [-1, 1]) forkK.tube([[s * 0.028, 0.695 - st[1], -0.36 - st[2]], [s * 0.044, 0.52 - st[1], -0.433 - st[2]], [s * 0.05, wr - st[1], fz - st[2]]], 0.011, P, { steps: 4, sides: 6 });
    forkK.box(0.084, 0.03, 0.046, 0, 0.70 - st[1], -0.362 - st[2], P);
    forkK.at(0, wr - st[1], fz - st[2], () => drawFenderZ(forkK, wr + 0.036, 0.028, 0.42, Math.PI + 0.38, FEND));
    forkK.rod([0, 0.88 - st[1], -0.315 - st[2]], [0, 0.995 - st[1], -0.29 - st[2]], 0.014, TRIM, 7);
    forkK.rod([0, 0.995 - st[1], -0.29 - st[2]], [0, 1.015 - st[1], -0.23 - st[2]], 0.013, TRIM, 7);
    for (const s of [-1, 1]) {
      const gx = rig.grips[s > 0 ? 1 : 0][0], gy = rig.grips[s > 0 ? 1 : 0][1], gz = rig.grips[s > 0 ? 1 : 0][2];
      forkK.tube([[0, 1.015 - st[1], -0.23 - st[2]], [s * 0.14, 1.022 - st[1], -0.21 - st[2]], [gx, gy - st[1], gz - st[2]]], 0.0105, TRIM, { steps: 6, sides: 6 });
      forkK.rod([s * 0.21, gy - st[1], gz - st[2] - 0.02], [gx + s * 0.02, gy - st[1], gz - st[2] + 0.02], 0.016, variant % 2 ? LEATHER : RUBBER, 7, true);
    }
    headPos = [0, 0.82 - st[1], -0.44 - st[2]]; headRadius = 0.022;
    forkK.at(headPos[0], headPos[1], headPos[2] + 0.022, () => forkK.lathe([[0.012, -0.036], [0.024, -0.028], [0.026, 0.018], [0.022, 0.022]], 0, 0, 0, TRIM, 10), -Math.PI / 2);
  } else if (kind === 'bakfiets') {
    const col = BAK_COLORS[variant % BAK_COLORS.length], P: Mat = { ...BLACK, c: col, r: 0.38, m: 0.25 };
    const BOXW: Mat = variant % 2 ? { ...OAK, c: '#7d5531' } : { ...OAK, c: '#94683b' };
    crankArmMat = TRIM;
    const rwr = rig.wheelR, fwr = rig.frontWheelR, bz = rig.rearWheelZ, fz = rig.frontWheelZ;
    rearWheel = buildWheel(rwr, 0.023, rwr - 0.032, STEEL, 24, 0.05, 31);
    frontWheel = buildWheel(fwr, 0.024, fwr - 0.032, STEEL, 20, 0.05, 32);
    rearWheel.position.set(0, rwr, bz);

    const fPivot: V3 = [0, 0.56, -0.65];
    frontForkGroup = new THREE.Group();
    frontForkGroup.name = 'frontFork';
    frontForkGroup.position.set(...fPivot);
    frontWheel.position.set(0, fwr - fPivot[1], fz - fPivot[2]);

    frameK.at(0, rwr, bz, () => drawFenderZ(frameK, rwr + 0.038, 0.032, -0.22, Math.PI - 0.55, P));
    const crank: V3 = rig.crank, seatT: V3 = [0, 0.76, 0.52], colB: V3 = [0, 0.27, 0.08], colT: V3 = [0, 0.88, 0.09], fHeadB: V3 = [0, 0.48, -0.66], fHeadT: V3 = [0, 0.62, -0.64];
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.034, 0.285, 0.36], [s * 0.056, rwr, bz], 0.011, P, 5);
      frameK.rod([s * 0.024, 0.70, 0.50], [s * 0.056, rwr, bz], 0.0095, P, 5);
      frameK.tube([colB, [s * 0.14, 0.24, -0.16], [s * 0.11, 0.25, -0.52], fHeadB], 0.022, P, { steps: 6, sides: 6 });
    }
    frameK.rod(crank, seatT, 0.021, P, 8);
    frameK.rod(crank, colB, 0.025, P, 8);
    frameK.tube([[0, 0.34, 0.08], [0, 0.42, 0.24], [0, 0.46, 0.43]], 0.022, P, { steps: 6, sides: 7 });
    frameK.rod(colB, colT, 0.022, P, 8);
    frameK.rod(fHeadB, fHeadT, 0.024, P, 8);
    frameK.rod([0.04, 0.21, 0.08], [0.08, 0.44, -0.64], 0.009, TRIM, 5);
    frameK.rod(seatT, [0, 0.86, 0.55], 0.014, TRIM, 7);
    frameK.box(0.036, 0.14, 0.52, 0.06, 0.32, 0.58, P, { b: 0.012 });
    // Rear carrier & battery
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.068, 0.73, 1.12], [s * 0.052, 0.73, 0.53], 0.0075, TRIM, 5);
      frameK.rod([s * 0.068, 0.73, 1.02], [s * 0.066, rwr, bz], 0.0065, TRIM, 4);
    }
    frameK.box(0.14, 0.082, 0.36, 0, 0.655, 0.84, BATTERY, { b: 0.014 });
    tailPos = [0, 0.72, 1.135]; tailSize = [0.078, 0.032, 0.02];
    frameK.at(0, rig.saddle[1] - 0.02, rig.saddle[2], () => drawSaddleZ(frameK, LEATHER, 0.28, 0.095, 0.044));

    // Warm slatted oak wooden cargo box (stays fixed on frame, ahead of steerer)
    const bz0 = 0.06, bz1 = -0.66, bl = bz0 - bz1, bc = (bz0 + bz1) / 2, bwB = 0.26, bwT = 0.305, by0 = 0.33, by1 = 0.81, slats = 4;
    frameK.box(bwB * 2, 0.026, bl, 0, by0, bc, { ...BOXW, c: '#5c4028' }, { b: 0.006 });
    for (let i = 0; i < slats; i++) {
      const t = (i + 0.5) / slats, y = by0 + 0.03 + t * (by1 - by0 - 0.04), hw = bwB + (bwT - bwB) * t, sh = (by1 - by0 - 0.04) / slats - 0.012, lean = Math.atan2(bwT - bwB, by1 - by0);
      for (const s of [-1, 1]) frameK.box(0.024, sh, bl, s * hw, y, bc, BOXW, { rz: -s * lean, b: 0.004 });
      frameK.box(hw * 2, sh, 0.024, 0, y, bz0, BOXW, { b: 0.004 });
      frameK.box(hw * 2, sh, 0.024, 0, y, bz1, BOXW, { b: 0.004 });
    }
    for (const s of [-1, 1]) {
      frameK.rod([s * bwB, by0, bz0], [s * bwT, by1, bz0], 0.014, TRIM, 4);
      frameK.rod([s * bwB, by0, bz1], [s * bwT, by1, bz1], 0.014, TRIM, 4);
      frameK.box(0.036, 0.026, bl + 0.03, s * bwT, by1, bc, TRIM, { b: 0.006 });
    }
    frameK.box(bwT * 2 + 0.03, 0.026, 0.036, 0, by1, bz0, TRIM, { b: 0.006 });
    frameK.box(bwT * 2 + 0.03, 0.026, 0.036, 0, by1, bz1, TRIM, { b: 0.006 });
    frameK.box(bwB * 1.92, 0.026, 0.21, 0, by0 + 0.22, bz0 - 0.14, BOXW, { b: 0.005 });
    // Headlight mounted on front face of cargo box
    frameK.box(0.068, 0.046, 0.024, 0, by1 - 0.12, bz1 - 0.018, TRIM, { b: 0.006 });
    headPos = [0, by1 - 0.12, bz1 - 0.032]; headParent = root; headRadius = 0.026;

    // Rear handlebar steering column
    const st = rig.steerer;
    forkK.rod([0, 0.88 - st[1], 0.09 - st[2]], [0, 1.03 - st[1], 0.12 - st[2]], 0.0135, TRIM, 7);
    for (const s of [-1, 1]) {
      const gx = rig.grips[s > 0 ? 1 : 0][0], gy = rig.grips[s > 0 ? 1 : 0][1], gz = rig.grips[s > 0 ? 1 : 0][2];
      forkK.tube([[0, 1.02 - st[1], 0.12 - st[2]], [s * 0.13, 1.055 - st[1], 0.10 - st[2]], [s * 0.25, 1.07 - st[1], 0.14 - st[2]], [gx, gy - st[1], gz - st[2]]], 0.0115, TRIM, { steps: 7, sides: 6 });
      forkK.rod([gx, gy - st[1], gz - st[2] - 0.05], [gx, gy - st[1], gz - st[2] + 0.05], 0.0165, LEATHER, 7, true);
    }
    // Front wheel fork
    for (const s of [-1, 1]) frontForkK!.tube([[s * 0.032, 0.49 - fPivot[1], -0.66 - fPivot[2]], [s * 0.048, 0.37 - fPivot[1], -0.77 - fPivot[2]], [s * 0.05, fwr - fPivot[1], fz - fPivot[2]]], 0.011, P, { steps: 4, sides: 6 });
    frontForkK!.at(0, fwr - fPivot[1], fz - fPivot[2], () => drawFenderZ(frontForkK!, fwr + 0.036, 0.032, 0.35, Math.PI + 0.38, P));
  } else {
    // fatbike
    const col = FAT_COLORS[variant % FAT_COLORS.length], P: Mat = { c: col, r: 0.48, m: 0.3, p: 'paint', s: false }, MOTO: Mat = { c: '#191b1f', r: 0.42, m: 0.35, p: 'paint', s: false };
    crankArmMat = MOTO;
    const wr = rig.wheelR, tireR = 0.052, bz = rig.rearWheelZ, fz = rig.frontWheelZ;
    rearWheel = buildWheel(wr, tireR, wr - tireR * 1.15, MOTO, 20, 0.072, 41);
    frontWheel = buildWheel(wr, tireR, wr - tireR * 1.15, MOTO, 20, 0.072, 42);
    rearWheel.position.set(0, wr, bz);
    frontWheel.position.set(0, wr - rig.steerer[1], fz - rig.steerer[2]);

    frameK.at(0, wr, bz, () => drawFenderZ(frameK, wr + 0.062, 0.056, -0.15, Math.PI - 0.75, MOTO));
    const crank: V3 = rig.crank, seatJ: V3 = [0, 0.68, 0.20], headB: V3 = [0, 0.63, -0.33], headT: V3 = [0, 0.79, -0.30];
    frameK.rod(headT, seatJ, 0.024, P, 8);
    frameK.rod(headB, crank, 0.026, P, 8);
    frameK.rod(crank, seatJ, 0.023, P, 8);
    frameK.rod(headB, headT, 0.028, P, 8);
    frameK.rod(seatJ, [0, 0.70, 0.52], 0.018, P, 7);
    for (const s of [-1, 1]) {
      frameK.rod([s * 0.06, 0.28, 0.10], [s * 0.088, wr, bz], 0.013, P, 6);
      frameK.rod([s * 0.05, 0.66, 0.22], [s * 0.088, wr, bz], 0.011, P, 6);
    }
    frameK.box(0.088, 0.09, 0.32, 0, 0.50, -0.14, BATTERY, { rx: 0.72, b: 0.014 });
    // Long moto bench saddle
    frameK.box(0.165, 0.095, 0.50, 0, rig.saddle[1] - 0.055, rig.saddle[2] - 0.02, variant % 2 ? { c: '#26211e', r: 0.7, s: false } : LEATHER, { b: 0.026 });
    tailPos = [0, 0.725, 0.515]; tailSize = [0.125, 0.034, 0.022];

    const st = rig.steerer;
    for (const s of [-1, 1]) forkK.rod([s * 0.058, 0.80 - st[1], -0.315 - st[2]], [s * 0.084, wr - st[1], fz - st[2]], 0.018, MOTO, 8);
    forkK.box(0.145, 0.026, 0.052, 0, 0.785 - st[1], -0.327 - st[2], MOTO, { b: 0.006 });
    forkK.box(0.145, 0.026, 0.052, 0, 0.635 - st[1], -0.337 - st[2], MOTO, { b: 0.006 });
    forkK.at(0, wr - st[1], fz - st[2], () => drawFenderZ(forkK, wr + 0.062, 0.056, 0.45, Math.PI + 0.3, MOTO));
    forkK.rod([0, 0.79 - st[1], -0.303 - st[2]], [0, 0.89 - st[1], -0.29 - st[2]], 0.019, MOTO, 7);
    for (const s of [-1, 1]) {
      const gx = rig.grips[s > 0 ? 1 : 0][0], gy = rig.grips[s > 0 ? 1 : 0][1], gz = rig.grips[s > 0 ? 1 : 0][2];
      forkK.tube([[0, 0.885 - st[1], -0.29 - st[2]], [s * 0.09, 0.90 - st[1], -0.29 - st[2]], [s * 0.16, 1.05 - st[1], -0.24 - st[2]], [gx, gy - st[1], gz - st[2]]], 0.0125, MOTO, { steps: 7, sides: 6 });
      forkK.rod([gx - s * 0.05, gy - st[1], gz - st[2]], [gx + s * 0.04, gy - st[1], gz - st[2]], 0.018, RUBBER, 7, true);
    }
    forkK.rod([-0.13, 0.995 - st[1], -0.255 - st[2]], [0.13, 0.995 - st[1], -0.255 - st[2]], 0.01, MOTO, 6);
    headPos = [0, 0.725 - st[1], -0.455 - st[2]]; headRadius = 0.05;
    forkK.at(headPos[0], headPos[1], headPos[2] + 0.03, () => forkK.lathe([[0.018, -0.058], [0.052, -0.048], [0.064, 0.01], [0.06, 0.026]], 0, 0, 0, MOTO, 14), -Math.PI / 2);
  }

  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(...tailSize), tailMat);
  tailMesh.position.set(...tailPos);
  tailMesh.name = 'tailLight';
  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(headRadius, headRadius, 0.014, 14), headMat);
  headMesh.rotation.x = Math.PI / 2;
  headMesh.position.set(...headPos);
  headMesh.name = 'headLight';

  const { crankGroup, pedalL, pedalR } = buildCrank(kind, crankArmMat, 500 + variant * 7);
  forkGroup.add(meshFrom(forkK, 'forkMesh'));
  if (frontForkGroup && frontForkK) {
    frontForkGroup.add(meshFrom(frontForkK, 'frontForkMesh'), frontWheel);
    root.add(frontForkGroup);
  } else {
    forkGroup.add(frontWheel);
  }
  headParent.add(headMesh);
  root.add(meshFrom(frameK, 'frame'), rearWheel, forkGroup, crankGroup, tailMesh);

  return { kind, root, rearWheel, frontWheel, forkGroup, frontForkGroup, crankGroup, pedalL, pedalR, tailMat, headMat };
}

/** Builds the animated ridden bicycle rig facing -z, wheels resting on y = 0. */
export function createRiddenBike(): RiddenBike {
  const object = new THREE.Group();
  object.name = 'fiets';
  const cache = new Map<string, RigInstance>();
  let active: RigInstance | undefined;
  let wheelRear = 0, wheelFront = 0, lean = 0;

  const setBike = (kind: BikeKind, seed: number) => {
    const v = Math.abs(Math.floor(seed)) % VARIANTS[kind];
    const key = `${kind}:${v}`;
    let inst = cache.get(key);
    if (!inst) {
      inst = buildRig(kind, v);
      cache.set(key, inst);
      object.add(inst.root);
    }
    if (active && active !== inst) active.root.visible = false;
    active = inst;
    active.root.visible = true;
  };

  setBike('omafiets', 0);

  return {
    object,
    setBike,
    update(dt, state) {
      if (!active) return;
      const rig = BIKE_RIG[active.kind];
      const clampedDt = Math.min(Math.max(dt, 0), 0.12);
      wheelRear -= (state.speed * clampedDt) / rig.wheelR;
      wheelFront -= (state.speed * clampedDt) / rig.frontWheelR;
      active.rearWheel.rotation.x = wheelRear;
      active.frontWheel.rotation.x = wheelFront;
      active.forkGroup.rotation.y = state.steer;
      if (active.frontForkGroup) active.frontForkGroup.rotation.y = state.steer;
      active.crankGroup.rotation.x = -state.pedal;
      active.pedalL.rotation.x = state.pedal;
      active.pedalR.rotation.x = state.pedal;
      const leanGoal = Math.max(-rig.leanMax, Math.min(rig.leanMax, Math.atan((state.speed * state.turn) / 9.81)));
      lean += (leanGoal - lean) * (1 - Math.exp(-8 * clampedDt));
      object.rotation.z = lean;
      active.tailMat.emissiveIntensity = state.braking ? 2.4 : 0.65;
    },
  };
}
