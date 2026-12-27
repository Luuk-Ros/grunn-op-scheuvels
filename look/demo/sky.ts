import * as THREE from 'three'; import { stage } from './stage';
const s = stage([0, 1.7, 12, 0, 4, 0]);
const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), m); g.receiveShadow = true; s.scene.add(g);
for (let i = 0; i < 24; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(6, 10 + (i % 4) * 2, 8), new THREE.MeshStandardMaterial({ color: 0x7a3b2c, roughness: .9 })); b.position.set(i % 2 ? 14 : -14, 5, -i * 7); b.castShadow = b.receiveShadow = true; s.scene.add(b); }
s.run();
