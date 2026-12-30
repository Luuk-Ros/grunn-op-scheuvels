// Plain stand-ins, used only for the parts of look/ that have not arrived yet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Character, CharacterState, Look, LookContext, LookModule, Prop } from './contract';

function createLook({ scene, renderer }: LookContext): Look {
  const sky = new THREE.Color(0x8fa3c8);
  scene.background = sky; scene.fog = new THREE.Fog(sky, 60, 700);
  scene.add(new THREE.HemisphereLight(0xc9d8ff, 0x8c8a94, 1.7));
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 260 });
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = true;
  const m = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  return {
    materials: {
      ice: m({ color: 0x9fc4d8, roughness: 0.25 }), snow: m({ color: 0xf1f4fa }), road: m({ color: 0xc9cdd6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      quay: m({ color: 0x5b3b33 }), wall: m({ vertexColors: true }), roof: m({ vertexColors: true, side: THREE.DoubleSide }), bridge: m({ color: 0x7a6a60 }),
    },
    update(_dt, _t, focus) {
      sun.target.position.set(Math.round(focus.x), focus.y, Math.round(focus.z));
      sun.position.copy(sun.target.position).add(new THREE.Vector3(-70, 75, 60));
    },
  };
}

function createCharacter(): Character {
  const object = new THREE.Group(), body = new THREE.Group(); object.add(body);
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const part = (r: number, l: number, c: number, parent: THREE.Object3D, x: number, y: number) => {
    const pivot = new THREE.Group(), mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), mat(c));
    mesh.position.y = -l / 2; mesh.castShadow = true; pivot.position.set(x, y, 0); pivot.add(mesh); parent.add(pivot); return pivot;
  };
  const legL = part(0.09, 0.7, 0x232a3d, body, -0.12, 0.85), legR = part(0.09, 0.7, 0x232a3d, body, 0.12, 0.85);
  const torso = new THREE.Group(); torso.position.y = 0.85; body.add(torso);
  part(0.2, 0.36, 0x1f7a4d, torso, 0, 0.42);
  const armL = part(0.065, 0.46, 0x1f7a4d, torso, -0.27, 0.45), armR = part(0.065, 0.46, 0x1f7a4d, torso, 0.27, 0.45);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat(0xe2b08f)); head.position.y = 0.76; torso.add(head);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 8, 0, Math.PI * 2, 0, 1.4), mat(0xf4f4f4)); hat.position.y = 0.79; torso.add(hat);
  let phase = 0;
  return {
    object,
    update(dt: number, s: CharacterState) {
      const skate = s.mode === 'skate', moving = Math.min(1, s.speed / 1.5);
      phase += dt * (skate ? (s.pushing ? 4.5 : 0) : 2.5 + s.speed * 2.6);
      const w = Math.sin(phase) * moving * (skate && !s.pushing ? 0.15 : 1);
      legL.rotation.set(-w * (skate ? 0.35 : 0.55), 0, skate ? -Math.max(0, w) * 0.4 : 0); legR.rotation.set(w * (skate ? 0.35 : 0.55), 0, skate ? Math.max(0, -w) * 0.4 : 0);
      armL.rotation.x = w * 0.8; armR.rotation.x = -w * 0.8;
      if (s.climb !== null) { armL.rotation.x = armR.rotation.x = 2.6 * (1 - s.climb); }
      torso.rotation.x = -(skate ? 0.12 + Math.min(0.4, s.speed * 0.045) : 0.05) - s.duck * 1.1;
      body.rotation.z = s.turn * Math.min(0.28, s.speed * 0.035); body.position.y = -s.duck * 0.12;
    },
  };
}

function instanced(geo: THREE.BufferGeometry, color: number, at: { x: number; y: number; z: number; s: number }[]): Prop {
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1 }), at.length), o = new THREE.Object3D();
  at.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.scale.setScalar(p.s); o.rotation.y = i * 2.4; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.castShadow = true;
  return { object: mesh };
}
function treeGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const grow = (m: THREE.Matrix4, len: number, r: number, depth: number, seed: number) => {
    parts.push(new THREE.CylinderGeometry(r * 0.6, r, len, 5).translate(0, len / 2, 0).applyMatrix4(m));
    if (!depth) return;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + seed, q = new THREE.Matrix4().makeTranslation(0, len * (0.75 + 0.12 * i), 0);
      q.multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationZ(0.6 + 0.1 * i));
      grow(m.clone().multiply(q), len * 0.68, r * 0.55, depth - 1, seed * 1.7 + i);
    }
  };
  grow(new THREE.Matrix4(), 0.34, 0.022, 3, 0.7);
  return mergeGeometries(parts)!;
}

export const placeholder: Required<Omit<LookModule, 'shared' | 'createPeople' | 'loadBodies' | 'createBoats' | 'createFestoons' | 'createSmoke' | 'openShops' | 'loadPhotos' | 'createIcicles' | 'createGables' | 'createZopie' | 'createShopfronts' | 'createStreetProps' | 'createRiddenBike' | 'createStalls'>> = {
  createLook, createCharacter,
  createTrees: (at) => instanced(treeGeometry(), 0x3a302c, at.map((p) => ({ ...p, s: p.h }))),
  createLamps: (at) => instanced(mergeGeometries([new THREE.CylinderGeometry(0.05, 0.07, 3.6, 6).translate(0, 1.8, 0), new THREE.CylinderGeometry(0.2, 0.13, 0.4, 6).translate(0, 3.8, 0)])!, 0x2c3a35, at.map((p) => ({ ...p, s: 1 }))),
};
