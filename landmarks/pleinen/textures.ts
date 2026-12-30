// Alle texturen worden op een canvas getekend; er zijn geen externe bestanden nodig.
import * as THREE from 'three';
import { kijkMateriaal } from './binnenkijk';

export type MatName = 'kijk' | 'brick' | 'trim' | 'roof' | 'glass' | 'window-lit' | 'snow' | 'sign' | 'bulb';
export interface SignStyle { bg: string | null; fg: string; font?: 'serif' | 'sans' | 'script' | 'gothic'; border?: string; weight?: number; neon?: boolean }

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
function repeat(c: HTMLCanvasElement, metres: number, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Normaalkaart uit een grijswaardencanvas (naadloos). */
function normalFrom(h: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const W = h.width, H = h.height;
  const src = h.getContext('2d')!.getImageData(0, 0, W, H).data;
  const [c, x] = canvas(W, H);
  const out = x.createImageData(W, H);
  const at = (i: number, j: number) => src[(((j + H) % H) * W + ((i + W) % W)) * 4] / 255;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const dx = (at(i - 1, j) - at(i + 1, j)) * strength, dy = (at(i, j + 1) - at(i, j - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), k = (j * W + i) * 4;
    out.data[k] = (dx / l * 0.5 + 0.5) * 255; out.data[k + 1] = (dy / l * 0.5 + 0.5) * 255;
    out.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[k + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  return c;
}

/** Kruisverband: om en om een strekkenlaag en een koppenlaag. 1024 px = 1,76 m (8 strekken, 32 lagen). */
function brick(): { map: HTMLCanvasElement; height: HTMLCanvasElement } {
  const S = 1024, rows = 32, rh = S / rows;
  const [map, m] = canvas(S, S), [height, h] = canvas(S, S);
  m.fillStyle = '#a9a39a'; m.fillRect(0, 0, S, S);
  h.fillStyle = '#303030'; h.fillRect(0, 0, S, S);
  const r = rand(7);
  for (let j = 0; j < rows; j++) {
    const n = j % 2 ? 16 : 8, bw = S / n, off = j % 2 ? bw / 2 : (j % 4 ? bw / 2 : 0);
    for (let i = 0; i <= n; i++) {
      const v = 205 + (r() - 0.5) * 52, warm = (r() - 0.5) * 16;
      const x0 = i * bw + off - bw, burnt = r() < 0.05 ? 0.72 : 1;
      for (const xx of i === 0 ? [x0, x0 + S] : [x0]) {
        m.fillStyle = `rgb(${(v + warm) * burnt | 0},${v * burnt | 0},${(v - warm) * burnt | 0})`;
        m.fillRect(xx + 2, j * rh + 2.5, bw - 4, rh - 5);
        const g = 185 + r() * 50 | 0;
        h.fillStyle = `rgb(${g},${g},${g})`;
        h.fillRect(xx + 2, j * rh + 2.5, bw - 4, rh - 5);
      }
    }
  }
  for (let i = 0; i < 9000; i++) {
    m.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
    const s = 1 + r() * 4;
    m.fillRect(r() * S, r() * S, s, s);
  }
  return { map, height };
}

/** Oud-Hollandse pannen: 512 px = 1,6 m, met sneeuw die van boven naar onder dunner wordt per pan. */
function tiles(): { map: HTMLCanvasElement; height: HTMLCanvasElement } {
  const S = 512, nx = 7, ny = 5, w = S / nx, hh = S / ny;
  const [map, m] = canvas(S, S), [height, h] = canvas(S, S);
  const r = rand(11);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = 190 + r() * 50 | 0;
    const g = m.createLinearGradient(i * w, 0, (i + 1) * w, 0);
    g.addColorStop(0, `rgb(${v * 0.6 | 0},${v * 0.6 | 0},${v * 0.6 | 0})`); g.addColorStop(0.45, `rgb(${v},${v},${v})`); g.addColorStop(1, `rgb(${v * 0.66 | 0},${v * 0.66 | 0},${v * 0.66 | 0})`);
    m.fillStyle = g; m.fillRect(i * w, j * hh, w, hh);
    m.fillStyle = 'rgba(0,0,0,0.45)'; m.fillRect(i * w, (j + 1) * hh - 5, w, 5);
    const k = h.createLinearGradient(i * w, 0, (i + 1) * w, 0);
    k.addColorStop(0, '#333'); k.addColorStop(0.45, '#eee'); k.addColorStop(1, '#444');
    h.fillStyle = k; h.fillRect(i * w, j * hh, w, hh);
  }
  return { map, height };
}

function snowTex(): HTMLCanvasElement {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  const r = rand(3);
  for (let i = 0; i < 1400; i++) {
    const s = 3 + r() * 16, px = r() * 256, py = r() * 256;
    x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { x.beginPath(); x.arc(px + dx, py + dy, s, 0, 7); x.fill(); }
  }
  return c;
}

// ---------- interieurs achter verlichte ramen: 4 x 4 cellen ----------
const CELLS = 4;
/** 0-7 woon- en kantoorramen, 8-15 kroeg en winkel. */
export function interiorUv(i: number) {
  const cx = i % CELLS, cy = Math.floor(i / CELLS), e = 0.004;
  return { u0: cx / CELLS + e, u1: (cx + 1) / CELLS - e, v0: 1 - (cy + 1) / CELLS + e, v1: 1 - cy / CELLS - e };
}
function interiors(): HTMLCanvasElement {
  const S = 1024, q = S / CELLS;
  const [c, x] = canvas(S, S);
  const r = rand(23);
  const glow = (px: number, py: number, rad: number, col: string) => {
    const g = x.createRadialGradient(px, py, 1, px, py, rad);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,190,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, q, q);
  };
  for (let i = 0; i < 16; i++) {
    x.save();
    x.translate((i % CELLS) * q, Math.floor(i / CELLS) * q);
    x.beginPath(); x.rect(0, 0, q, q); x.clip();
    const pub = i >= 8;
    const g = x.createLinearGradient(0, 0, 0, q);
    g.addColorStop(0, pub ? '#a8662c' : '#c98f4d'); g.addColorStop(0.65, pub ? '#7a4319' : '#a46d35'); g.addColorStop(1, '#3d200e');
    x.fillStyle = g; x.fillRect(0, 0, q, q);
    if (pub) {
      x.fillStyle = 'rgba(50,24,8,0.65)'; x.fillRect(0, q * 0.62, q, q * 0.4);
      for (let k = 0; k < 3; k++) { // rekken met flessen
        const y = q * (0.2 + k * 0.13);
        x.fillStyle = 'rgba(40,18,6,0.8)'; x.fillRect(q * 0.1, y, q * 0.8, 3);
        for (let b = 0; b < 22; b++) {
          x.fillStyle = ['#d9b25f', '#5f7a3a', '#a63e23', '#f1d9a0', '#3c5a4b'][r() * 5 | 0];
          const bh = 9 + r() * 12; x.fillRect(q * 0.12 + b * q * 0.035, y - bh, 5, bh);
        }
      }
      for (let k = 0; k < 3; k++) { const px = q * (0.2 + k * 0.3), py = q * (0.24 + r() * 0.08); x.fillStyle = '#2b1608'; x.fillRect(px - 1, 0, 2, py); glow(px, py, 60, 'rgba(255,236,170,1)'); }
      const n = 2 + (r() * 3 | 0);
      for (let k = 0; k < n; k++) { // gasten als silhouet
        const px = q * (0.14 + (k + r() * 0.5) * 0.75 / n), py = q * (0.56 + r() * 0.08);
        x.fillStyle = `rgba(${28 + r() * 40 | 0},14,8,0.92)`;
        x.beginPath(); x.arc(px, py, 14, 0, 7); x.fill();
        x.beginPath(); x.ellipse(px, py + 52, 26, 40, 0, 0, 7); x.fill();
      }
    } else {
      glow(q * (0.3 + r() * 0.4), q * 0.3, 130, 'rgba(255,232,170,0.95)');
      if (i % 4 === 1) { // kerstboom
        x.fillStyle = '#23361c'; x.beginPath(); x.moveTo(q * 0.5, q * 0.25); x.lineTo(q * 0.75, q); x.lineTo(q * 0.25, q); x.fill();
        for (let k = 0; k < 40; k++) { const t = r(); x.fillStyle = ['#ffe9a8', '#ff7a5a', '#ffd34d'][r() * 3 | 0]; x.fillRect(q * 0.5 + (r() - 0.5) * t * q * 0.46, q * (0.27 + t * 0.7), 4, 4); }
      }
      if (i % 2 === 0) { x.fillStyle = 'rgba(70,40,20,0.85)'; x.fillRect(q * 0.58, q * 0.45, q * 0.3, q * 0.55); for (let k = 0; k < 24; k++) { x.fillStyle = ['#b98', '#734', '#567', '#ca6'][r() * 4 | 0]; x.fillRect(q * (0.6 + (k % 8) * 0.033), q * (0.48 + (k >> 3) * 0.14), 6, 24); } }
      const cw = q * (0.1 + r() * 0.12); // gordijnen
      for (const s of [0, 1]) for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? 'rgba(240,214,170,0.9)' : 'rgba(205,172,125,0.9)'; const a = k * cw / 6; x.fillRect(s ? q - a - cw / 6 : a, 0, cw / 6 + 1, q); }
    }
    x.restore();
  }
  return c;
}

// ---------- uithangborden en gevelletters ----------
const AW = 2048, AH = 4096, ROW = 128;
let atlas: { x: CanvasRenderingContext2D; tex: THREE.CanvasTexture; ex: CanvasRenderingContext2D; glow: THREE.CanvasTexture } | null = null;
const signs = new Map<string, { u0: number; u1: number; v0: number; v1: number; aspect: number }>();
let cx = 0, cy = 0;
const FONTS = {
  serif: 'Georgia, "Times New Roman", "DejaVu Serif", serif',
  sans: '"Helvetica Neue", Arial, "DejaVu Sans", sans-serif',
  script: '"Brush Script MT", "Segoe Script", "Snell Roundhand", Georgia, cursive',
  gothic: '"Copperplate", "Palatino Linotype", Palatino, Georgia, serif',
};
function signAtlas() {
  if (!atlas) {
    const [c, x] = canvas(AW, AH), [ec, ex] = canvas(AW, AH);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const glow = new THREE.CanvasTexture(ec);
    glow.colorSpace = THREE.SRGBColorSpace;
    ex.fillStyle = '#000'; ex.fillRect(0, 0, AW, AH);
    atlas = { x, tex, ex, glow };
  }
  return atlas;
}
export function signUv(text: string, s: SignStyle) {
  const key = text + JSON.stringify(s);
  const hit = signs.get(key);
  if (hit) return hit;
  const { x, tex, ex, glow } = signAtlas();
  let size = 84;
  const font = (n: number) => `${s.font === 'script' ? 'italic ' : ''}${s.weight ?? 700} ${n}px ${FONTS[s.font ?? 'serif']}`;
  x.font = font(size);
  let w = Math.ceil(x.measureText(text).width) + 56;
  if (w > AW) { size = Math.floor(size * (AW - 56) / (w - 56)); x.font = font(size); w = AW; }
  let nx = cx, ny = cy;
  if (nx + w > AW) { nx = 0; ny += ROW; }
  if (ny + ROW > AH) throw new Error('bordenatlas is vol');
  cx = nx; cy = ny;
  if (s.bg) { x.fillStyle = s.bg; x.fillRect(cx, cy, w, ROW); }
  if (s.border) { x.strokeStyle = s.border; x.lineWidth = 5; x.strokeRect(cx + 7, cy + 7, w - 14, ROW - 14); }
  x.fillStyle = s.fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, cx + w / 2, cy + ROW / 2 + 4);
  // neonletters geven zelf licht, geschilderde letters vangen alleen wat lamplicht
  ex.font = font(size); ex.textAlign = 'center'; ex.textBaseline = 'middle'; ex.globalAlpha = s.neon ? 1 : 0.3;
  ex.fillStyle = s.fg; ex.fillText(text, cx + w / 2, cy + ROW / 2 + 4); ex.globalAlpha = 1;
  tex.needsUpdate = true; glow.needsUpdate = true;
  const e = 1.5;
  const out = { u0: (cx + e) / AW, u1: (cx + w - e) / AW, v0: 1 - (cy + ROW - e) / AH, v1: 1 - (cy + e) / AH, aspect: w / ROW };
  cx += w;
  signs.set(key, out);
  return out;
}

const cache = new Map<string, Record<MatName, THREE.Material>>();
/** Gedeelde materialen, zodat alle pleinen samen maar één set gebruiken. */
export function materials(quality: 'low' | 'high'): Record<MatName, THREE.Material> {
  const hit = cache.get(quality);
  if (hit) return hit;
  const hi = quality === 'high';
  const b = brick(), t = tiles(), sn = snowTex();
  const inter = new THREE.CanvasTexture(interiors());
  inter.colorSpace = THREE.SRGBColorSpace; inter.anisotropy = 4;
  // De geschilderde kroegen worden pas gemaakt als een gevel ze gebruikt.
  const set = {
    brick: new THREE.MeshStandardMaterial({ vertexColors: true, map: repeat(b.map, 1.76), normalMap: hi ? repeat(normalFrom(b.height, 1.6), 1.76, false) : null, roughness: 0.92 }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
    roof: new THREE.MeshStandardMaterial({ vertexColors: true, map: repeat(t.map, 1.6), normalMap: hi ? repeat(normalFrom(t.height, 3), 1.6, false) : null, roughness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.55, envMapIntensity: 1.4 }),
    'window-lit': new THREE.MeshStandardMaterial({ vertexColors: true, map: inter, emissive: 0xffffff, emissiveMap: inter, emissiveIntensity: 1.15, roughness: 0.25 }),
    snow: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xf3f7fc, normalMap: hi ? repeat(normalFrom(sn, 5), 1.5, false) : null, roughness: 0.88 }),
    sign: new THREE.MeshStandardMaterial({ map: signAtlas().tex, transparent: false, alphaTest: 0.35, roughness: 0.6, emissive: 0xffffff, emissiveMap: signAtlas().glow, emissiveIntensity: 1.1 }),
    bulb: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  } as Record<MatName, THREE.Material>;
  for (const [k, m] of Object.entries(set)) m.name = k;
  Object.defineProperty(set, 'kijk', { get: kijkMateriaal });
  cache.set(quality, set);
  return set;
}
