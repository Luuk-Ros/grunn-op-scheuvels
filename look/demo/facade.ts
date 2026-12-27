import * as THREE from 'three'; import { stage } from './stage'; import { QUALITY, type QualityName } from '../src';
import { createHouse, createTrim, createTrimMaterial, createWallGeometry, createWallMaterial, findSeed, mergeHouses, trait, type GableType, type TrimWall, type WallLayout } from '../src/facade';
const s = stage([10, 1.7, 15, 14, 5, 0]), q = s.look.quality;
const wall = createWallMaterial(QUALITY[(s.params.get('gq') as QualityName) ?? q.name]), trim = createTrimMaterial(), roof = new THREE.MeshStandardMaterial({ color: 0xc3cad6, roughness: 0.95 });
const snow = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xdfe4ee, roughness: 0.95 })); snow.receiveShadow = true; s.scene.add(snow);

// Rijtje zoals aan de Noorderhaven: breedte, goothoogte, geveltype, kleur, wens voor de seed.
const huis = (l: WallLayout) => l.kind === 'huis', brick = (l: WallLayout) => huis(l) && !l.plaster && l.doors.length > 0;
const row: [number, number, GableType, string, (l: WallLayout, s: number) => boolean][] = [
  [5.6, 10.2, 'lijst', '#6e3528', (l) => brick(l) && l.cornice], [5.2, 8.8, 'trap', '#5c2c28', (l) => brick(l) && !l.cornice], [6.4, 11.4, 'lijst', '#d9d3c4', (l) => huis(l) && l.plaster && l.cornice && !l.shop && l.doors.length > 0],
  [5.0, 9.4, 'hals', '#4f2d31', (l) => brick(l) && !l.cornice], [7.0, 10.6, 'lijst', '#7d4230', (l) => huis(l) && !l.plaster && l.cornice && l.shop], [4.6, 7.6, 'tuit', '#84503a', (l) => brick(l) && !l.cornice],
  [6.0, 12.6, 'lijst', '#65383a', (l) => brick(l) && l.cornice], [5.4, 9.0, 'hals', '#743a2b', (l, s) => huis(l) && !l.cornice && l.shop && !l.plaster && trait(s, 2) < 0.25], [5.8, 8.2, 'lijst', '#9a7a4e', (l) => brick(l) && l.cornice],
  [6.6, 11.0, 'modern', '#6e3528', (l) => l.kind === 'modern' && l.doors.length > 0], [5.2, 9.6, 'trap', '#743a2b', (l) => brick(l) && !l.cornice], [6.2, 10.8, 'lijst', '#5c2c28', (l) => brick(l) && l.cornice],
];
let x = -34; const list: THREE.Group[] = [];
row.forEach(([w, top, gable, color, want], i) => { const seed = findSeed(top, w, want, i * 0.137 + 0.05), h = createHouse({ width: w, top, seed, color, gable, depth: 9 + (i % 3), wallMaterial: wall, roofMaterial: roof, trimMaterial: trim, quality: q }); h.position.x = x; x += w; list.push(h); });
{ const w = 9.4, top = 11.5, seed = findSeed(top, w, (l) => l.kind === 'pakhuis' && l.bays % 2 === 1 && l.doors.length > 0, 0.3); const h = createHouse({ width: w, top, seed, color: '#5c2c28', gable: 'tuit', depth: 14, wallMaterial: wall, roofMaterial: roof, trimMaterial: trim, quality: q }); h.position.x = x + 0.6; list.push(h); x += w + 1.2; }
const rij = mergeHouses(list); s.scene.add(rij);
// Lang nieuw blok, zoals een 3DBAG-pand: alleen createWallGeometry en createTrim.
const X = x + 5, T = 15.5, sd = findSeed(T, 60, (l) => l.kind === 'modern', 0.4), fp: [number, number][] = [[X, 0], [X + 60, 0], [X + 60, -14], [X, -14]];
const blok = new THREE.Mesh(createWallGeometry(fp, { ground: 0, top: T, seed: sd, color: '#7a5a48' }), wall); blok.castShadow = blok.receiveShadow = true; s.scene.add(blok);
if (s.params.has('kaal')) { blok.geometry.deleteAttribute('aLen'); blok.geometry.deleteAttribute('color'); } // terugval zonder aLen en kleur
const dak = new THREE.Mesh(new THREE.PlaneGeometry(60, 14).rotateX(-Math.PI / 2), roof); dak.position.set(X + 30, T - 0.1, -7); s.scene.add(dak);
const walls: TrimWall[] = [{ x0: X, z0: 0, x1: X + 60, z1: 0, ground: 0, top: T, seed: sd }, { x0: X, z0: -14, x1: X, z1: 0, ground: 0, top: T, seed: sd }]; s.scene.add(createTrim(walls, q, trim));
let n = 0; rij.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g?.index) n += g.index.count / 3; }); (window as any).tris = n; (window as any).gevelMat = wall; document.title = `gevels ${n} driehoeken`;
s.run();
