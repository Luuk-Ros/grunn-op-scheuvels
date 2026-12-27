// The story boards in the city: an enamel panel in a steel frame with snow on top, and a gold sign above it that shows from across the square.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Prop } from './contract';
import { stories } from './stories';
import type { Collision } from './world/collision';

const W = 1.2, H = 0.8, LOW = 0.95, PX = 512, PY = 341, COLS = 2, ROWS = Math.ceil(stories.length / COLS);
const TOP = LOW + H;

/** Puts the boards in place and makes them solid. */
export async function buildStoryboards(c: Collision): Promise<Prop> {
  // The letters are drawn once, so the fonts have to be there first.
  await Promise.all(['600 60px "Barlow"', '600 30px "Rethink Sans Variable"'].map((f) => document.fonts.load(f))).catch(() => {});
  const canvas = document.createElement('canvas'); canvas.width = PX * COLS; canvas.height = PY * ROWS;
  const g = canvas.getContext('2d')!, panels: THREE.BufferGeometry[] = [], frames: THREE.BufferGeometry[] = [], m = new THREE.Matrix4();
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    const b = new THREE.BoxGeometry(w, h, d).translate(x, y, z).deleteAttribute('uv'), k = new THREE.Color(color), a = new Float32Array(b.getAttribute('position').count * 3);
    for (let i = 0; i < a.length; i += 3) k.toArray(a, i);
    return b.setAttribute('color', new THREE.BufferAttribute(a, 3));
  };
  const group = new THREE.Group(), marks: THREE.Sprite[] = []; group.name = 'verhalenborden';
  const badge = new THREE.SpriteMaterial({ map: badgeTexture(), transparent: true, depthWrite: false, toneMapped: false, fog: false });
  stories.forEach((s, i) => {
    const [x, z] = s.at, y = c.floor(x, z, 50).y, yaw = Math.atan2(s.from[0] - x, s.from[1] - z), col = i % COLS, row = Math.floor(i / COLS);
    drawPanel(g, col * PX, row * PY, s.name, s.teaser);
    m.makeRotationY(yaw).setPosition(x, y, z);
    // The same text on both sides.
    for (const back of [false, true]) {
      const p = new THREE.PlaneGeometry(W, H), uv = p.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / COLS, 1 - (row + 1 - uv.getY(k)) / ROWS);
      if (back) p.rotateY(Math.PI);
      panels.push(p.translate(0, LOW + H / 2, back ? -0.031 : 0.031).applyMatrix4(m));
    }
    for (const e of [-1, 1]) frames.push(part(0.07, TOP + 0.35, 0.07, e * (W / 2 + 0.035), (TOP + 0.05) / 2 - 0.13, 0, 0x16231d).applyMatrix4(m));
    frames.push(part(W, H, 0.05, 0, LOW + H / 2, 0, 0x16231d).applyMatrix4(m), part(W + 0.14, 0.05, 0.09, 0, TOP + 0.02, 0, 0x16231d).applyMatrix4(m), part(W + 0.1, 0.07, 0.12, 0, TOP + 0.08, 0, 0xf2f6fc).applyMatrix4(m));
    const mark = new THREE.Sprite(badge); mark.position.set(x, y + TOP + 0.62, z); mark.scale.setScalar(0.62); mark.renderOrder = 5; // after the trees behind it, which would show through
    marks.push(mark); group.add(mark);
    for (const e of [-1, -0.33, 0.33, 1]) c.addPost(x + Math.cos(yaw) * e * (W / 2), y, z - Math.sin(yaw) * e * (W / 2), 0.12);
  });
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // A little light of its own, so that it can be read at night.
  const panel = new THREE.Mesh(mergeGeometries(panels)!, new THREE.MeshStandardMaterial({ map, roughness: 0.35, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 }));
  const frame = new THREE.Mesh(mergeGeometries(frames)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  for (const o of [panel, frame]) { o.castShadow = o === frame; o.receiveShadow = true; group.add(o); }
  let time = 0; const base = marks.map((s) => s.position.y);
  return { object: group, update(dt, focus) {
    time += dt;
    marks.forEach((s, i) => { s.position.y = base[i] + Math.sin(time * 2 + i) * 0.05; s.visible = Math.hypot(s.position.x - focus.x, s.position.z - focus.z) < 60; });
  } };
}

function drawPanel(g: CanvasRenderingContext2D, x: number, y: number, name: string, teaser: string) {
  g.save(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#0d4a38'; g.fillRect(0, 0, PX, PY); g.strokeStyle = '#f7faf8'; g.lineWidth = 6; g.beginPath(); g.roundRect(16, 16, PX - 32, PY - 32, 14); g.stroke();
  g.fillStyle = '#f7faf8'; g.font = '600 64px "Barlow", system-ui, sans-serif'; g.fillText(name, PX / 2, 118, PX - 80);
  g.fillStyle = '#f6c343'; g.fillRect(PX / 2 - 36, 166, 72, 5);
  g.fillStyle = '#e3ecea'; g.font = '600 31px "Rethink Sans Variable", system-ui, sans-serif'; g.fillText(teaser, PX / 2, 226, PX - 80);
  g.restore();
}
/** Headphones on a gold disc, the same sign as in the menu. */
function badgeTexture() {
  const el = document.createElement('canvas'); el.width = el.height = 128; const g = el.getContext('2d')!;
  g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = '#f6c343'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke();
  g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#11291f';
  g.beginPath(); g.arc(64, 66, 30, Math.PI, 0); g.stroke(); g.fillStyle = '#11291f';
  for (const x of [27, 85]) { g.beginPath(); g.roundRect(x, 64, 16, 30, 7); g.fill(); }
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; return t;
}
