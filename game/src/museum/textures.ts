// Floors, tiles and plaster for the halls, drawn on a canvas. Colours multiply with the vertex colours.
import * as THREE from 'three';

const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export { random };

/** `metres` is what one copy of the picture covers; uv runs in metres. */
export function canvas(px: number, metres: number, draw: (g: CanvasRenderingContext2D, s: number, r: () => number) => void, seed = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = px; draw(c.getContext('2d')!, px, random(seed));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;

export const plaster = () => canvas(256, 2.2, (g, s, r) => {
  g.fillStyle = grey(246); g.fillRect(0, 0, s, s);
  for (let i = 0; i < 5200; i++) { g.fillStyle = grey(r() > 0.5 ? 255 : 222, 0.35); g.fillRect(r() * s, r() * s, 1 + r() * 2.5, 1 + r() * 1.6); }
}, 3);

/** Oak in a herringbone pattern: blocks of 15 by 60 cm. */
export const parquet = () => canvas(1024, 2.4, (g, s, r) => {
  const b = s / 16, l = b * 4; g.fillStyle = '#2b1a0f'; g.fillRect(0, 0, s, s);
  const plank = (x: number, y: number, flat: boolean, k: number) => {
    const q = random(k * 7919 + 13), h = 27 + q() * 8, li = 31 + q() * 15;
    for (const ox of [0, -s, s]) for (const oy of [0, -s, s]) {
      const X = x + ox, Y = y + oy, w = flat ? l : b, d = flat ? b : l; if (X > s || Y > s || X + w < 0 || Y + d < 0) continue;
      g.fillStyle = `hsl(${h} 46% ${li}%)`; g.fillRect(X + 1, Y + 1, w - 2, d - 2); const e = random(k + 5);
      for (let i = 0; i < 9; i++) { g.fillStyle = `hsla(${h - 4} 50% ${li - 12 + e() * 16}% / .35)`; const t = e() * (b - 4) + 2; if (flat) g.fillRect(X + 1 + e() * l * 0.3, Y + t, l * (0.4 + e() * 0.3), 1 + e()); else g.fillRect(X + t, Y + 1 + e() * l * 0.3, 1 + e(), l * (0.4 + e() * 0.3)); }
    }
  };
  // One step of the pattern: a lying and a standing block; each next one moves a block width along and up.
  let k = 0; for (let row = 0; row < 2; row++) for (let i = 0; i < 16; i++) { plank((i * b + row * l * 2) % s, i * b, true, k++); plank((i * b + row * l * 2 + s - b) % s, i * b, false, k++); }
  void r;
}, 5);

export const terrazzo = () => canvas(1024, 3, (g, s, r) => {
  g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, s, s); const cols = ['#9fb8b2', '#c9a24d', '#5c6a9d', '#b8776a', '#f4f1ea', '#8b8f96', '#e8dcc4', '#6f9e95'];
  for (let i = 0; i < 2600; i++) { const x = r() * s, y = r() * s, q = 2 + r() * r() * 13, a = r() * 6; g.fillStyle = cols[Math.floor(r() * cols.length)]; for (const ox of [0, -s, s]) for (const oy of [0, -s, s]) { if (x + ox < -20 || x + ox > s + 20 || y + oy < -20 || y + oy > s + 20) continue; g.beginPath(); for (let k = 0; k < 5; k++) { const t = a + k * 1.257, d = q * (0.7 + 0.3 * Math.sin(k * 3 + a * 5)); g.lineTo(x + ox + Math.cos(t) * d, y + oy + Math.sin(t) * d); } g.fill(); } }
  g.fillStyle = 'rgba(150,120,60,.8)'; g.fillRect(0, 0, s, 3); g.fillRect(0, 0, 3, s);
}, 8);

export const concrete = () => canvas(512, 4, (g, s, r) => {
  g.fillStyle = grey(226); g.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) { const x = r() * s, y = r() * s, q = 20 + r() * 70, k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, grey(r() > 0.5 ? 250 : 196, 0.13)); k.addColorStop(1, grey(220, 0)); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = grey(150 + r() * 100, 0.2); g.fillRect(r() * s, r() * s, 1.4, 1.4); }
  g.fillStyle = grey(130, 0.6); g.fillRect(0, 0, s, 1.5); g.fillRect(0, 0, 1.5, s);
}, 11);

/** Little glazed tiles in violet, blue, lilac and yellow, after the stairs of the real museum. */
export const tiles = () => canvas(512, 1.28, (g, s, r) => {
  const n = 16, w = s / n, cols = ['#5a48b5', '#6f5cc9', '#8b7fd6', '#4a3da0', '#a9a2dd', '#3d57b0', '#7a68c4', '#d8c04a', '#6a8f86', '#c9c3e6'];
  g.fillStyle = '#c9c6d2'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x * w + 1, y * w + 1, w - 2, w - 2); const k = g.createLinearGradient(x * w, y * w, x * w + w, y * w + w); k.addColorStop(0, 'rgba(255,255,255,.25)'); k.addColorStop(0.5, 'rgba(255,255,255,0)'); k.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = k; g.fillRect(x * w + 1, y * w + 1, w - 2, w - 2); }
}, 17);

const SANS = '"Rethink Sans Variable", system-ui, sans-serif';
export interface Line { text: string; size: number; color?: string; weight?: number; gap?: number }
/** Lines of text on a see-through sheet of w by h metres. */
export function lettering(w: number, h: number, lines: Line[], o: { px?: number; align?: 'left' | 'center'; back?: string } = {}): THREE.CanvasTexture {
  const px = o.px ?? 160, c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d')!;
  if (o.back) { g.fillStyle = o.back; g.fillRect(0, 0, c.width, c.height); }
  g.textBaseline = 'alphabetic'; g.textAlign = o.align ?? 'left'; let y = 0; const x = o.align === 'center' ? c.width / 2 : 0;
  for (const l of lines) { const s = l.size * px; y += s * (l.gap ?? 1.08); g.font = `${l.weight ?? 700} ${s}px ${SANS}`; g.letterSpacing = l.size > 0.3 ? `${-0.035 * s}px` : '0px'; g.fillStyle = l.color ?? '#fff'; g.fillText(l.text, x, y, c.width); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
