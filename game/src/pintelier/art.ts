// Everything flat in the pub, drawn on a canvas: floor, plaster, wood grain, and one sheet with pictures, clocks and signs.
// All of it is made up: the faces are nobody, and the signs carry no brand.
import * as THREE from 'three';
import { canvas, random } from '../museum/textures';

const G = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;

/** Dark speckled floor. */
export const boards = () => canvas(512, 1.2, (g, s, r) => {
  g.fillStyle = '#5a5957'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 6500; i++) { const v = r(); g.fillStyle = v < 0.5 ? '#454443' : v < 0.88 ? '#6f6d69' : v < 0.96 ? '#9a948a' : '#6d5042'; const q = 0.8 + r() * 1.9; g.beginPath(); g.arc(r() * s, r() * s, q, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(30,28,27,.5)'; g.lineWidth = 1.5; for (const k of [0, s / 2]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, s); g.moveTo(0, k); g.lineTo(s, k); g.stroke(); }
}, 21);
/** Old paint, brushed on by hand and brown from the years. */
export const stucco = () => canvas(256, 2.4, (g, s, r) => {
  g.fillStyle = G(236); g.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) { const x = r() * s, y = r() * s, q = 10 + r() * 34, v = r() > 0.5 ? 255 : 196; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { if (x + ox < -q || x + ox > s + q || y + oy < -q || y + oy > s + q) continue; const w = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); w.addColorStop(0, G(v, 0.12)); w.addColorStop(1, G(v, 0)); g.fillStyle = w; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } }
}, 5);
export const grain = () => canvas(256, 0.8, (g, s, r) => {
  g.fillStyle = G(225); g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { const y = r() * s, v = r() > 0.55 ? 255 : 165; g.strokeStyle = G(v, 0.12 + r() * 0.2); g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y + (r() - 0.5) * 7, s * 0.7, y + (r() - 0.5) * 7, s, y); g.stroke(); }
}, 9);

/** The lane behind the windows on a winter evening: a dark wall, two lit windows and snow on the sills. */
export function lane(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d')!, r = random(77);
  const sky = g.createLinearGradient(0, 0, 0, 384); sky.addColorStop(0, '#4a6aa6'); sky.addColorStop(0.35, '#38507f'); sky.addColorStop(1, '#1c2740'); g.fillStyle = sky; g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#22283a'; g.fillRect(0, 70, 256, 314); g.fillStyle = '#aebddb'; g.fillRect(0, 62, 256, 10);
  for (let y = 78; y < 384; y += 7) for (let x = (y % 14) * 1.2 - 16; x < 256; x += 17) { g.fillStyle = `rgba(${50 + r() * 26},${44 + r() * 18},${58 + r() * 20},.7)`; g.fillRect(x, y, 15, 5.4); }
  for (const [x, y, lit] of [[26, 104, 1], [150, 104, 0], [150, 240, 1], [26, 240, 0]]) { g.fillStyle = '#8f8d86'; g.fillRect(x - 6, y - 6, 92, 104); const w = g.createLinearGradient(0, y, 0, y + 92); w.addColorStop(0, lit ? '#e8a85a' : '#263248'); w.addColorStop(1, lit ? '#a8642a' : '#3a4a66'); g.fillStyle = w; g.fillRect(x, y, 80, 92); if (lit) { g.fillStyle = 'rgba(110,52,20,.55)'; g.fillRect(x, y, 14, 92); g.fillRect(x + 66, y, 14, 92); g.beginPath(); g.arc(x + 56, y + 40, 9, 0, 7); g.fillStyle = '#ffe2a8'; g.fill(); g.fillStyle = 'rgba(70,34,16,.7)'; g.fillRect(x + 14, y + 70, 52, 22); } g.fillStyle = '#8f8d86'; g.fillRect(x + 37, y, 6, 92); g.fillRect(x, y + 28, 80, 5); g.fillStyle = '#dfe7f7'; g.fillRect(x - 10, y + 96, 100, 8); }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(235,242,255,${0.35 + r() * 0.5})`; g.beginPath(); g.arc(r() * 256, r() * 384, 0.8 + r() * 1.7, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const SIZE = 1024;
/** Where every picture lies on the sheet: x, y, width, height in pixels. */
const PLACE = {
  dame: [0, 0, 220, 300], heer: [224, 0, 220, 300], schilderij: [448, 0, 420, 290], klok: [872, 0, 150, 150], vierkanteklok: [872, 154, 150, 150],
  krijtbord: [0, 308, 330, 460], bier: [336, 308, 560, 108], spreuk: [336, 420, 560, 52], uitgang: [336, 476, 260, 64], kaart: [900, 308, 120, 176],
  bord1: [336, 548, 210, 210], bord2: [552, 548, 210, 210], bord3: [768, 548, 210, 210],
} as const;
export type Piece = keyof typeof PLACE;
export const ART = Object.fromEntries(Object.entries(PLACE).map(([k, [x, y, w, h]]) => [k, [(x + 1) / SIZE, 1 - (y + h - 1) / SIZE, (x + w - 1) / SIZE, 1 - (y + 1) / SIZE]])) as Record<Piece, [number, number, number, number]>;
const FONT = '"Rethink Sans Variable", sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

export function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d')!, r = random(12);
  const on = (p: Piece, draw: (w: number, h: number) => void) => { const [x, y, w, h] = PLACE[p]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
  const text = (s: string, x: number, y: number, size: number, color: string, font = FONT, weight = 700, wide?: number) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, wide); };
  const blob = (x: number, y: number, rx: number, ry: number, color: string, a = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };

  // Two studio portraits from long ago.
  const portrait = (w: number, h: number, woman: boolean) => {
    g.fillStyle = '#e9e3d6'; g.fillRect(0, 0, w, h); g.beginPath(); g.rect(20, 22, w - 40, h - 44); g.clip(); const b = g.createRadialGradient(w * 0.62, h * 0.35, 10, w / 2, h / 2, h * 0.7); b.addColorStop(0, '#a39d93'); b.addColorStop(1, '#38342f'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    const x = w / 2, y = h * 0.42; g.filter = 'blur(1.6px)'; blob(x, h * 1.02, w * 0.42, h * 0.3, woman ? '#2a2724' : '#1d1b19'); if (!woman) { g.fillStyle = '#d9d3c7'; g.beginPath(); g.moveTo(x - 24, h * 0.7); g.lineTo(x + 24, h * 0.7); g.lineTo(x, h * 0.98); g.fill(); g.fillStyle = '#26221f'; g.fillRect(x - 5, h * 0.73, 10, 60); }
    if (woman) blob(x, y - 6, 50, 60, '#1d1916'); g.fillStyle = '#a99f92'; g.fillRect(x - 16, y + 30, 32, 44); blob(x, y, 37, 48, '#cfc5b7'); g.filter = 'blur(7px)'; blob(x - 27, y + 6, 14, 40, '#7d7468'); blob(x + 10, y - 16, 16, 14, '#e6ddcf'); g.filter = 'blur(1.4px)';
    if (woman) { g.fillStyle = '#1d1916'; g.beginPath(); g.moveTo(x - 42, y + 2); g.quadraticCurveTo(x - 34, y - 58, x + 8, y - 48); g.quadraticCurveTo(x + 44, y - 44, x + 41, y + 4); g.quadraticCurveTo(x + 28, y - 28, x + 4, y - 30); g.quadraticCurveTo(x - 26, y - 30, x - 42, y + 2); g.fill(); } else { g.fillStyle = '#2b2622'; g.beginPath(); g.moveTo(x - 39, y - 8); g.quadraticCurveTo(x - 40, y - 56, x + 6, y - 54); g.quadraticCurveTo(x + 42, y - 50, x + 38, y - 8); g.quadraticCurveTo(x + 30, y - 32, x + 2, y - 32); g.quadraticCurveTo(x - 28, y - 30, x - 39, y - 8); g.fill(); }
    for (const k of [-1, 1]) { blob(x + k * 14, y - 3, 5.5, 2.8, '#4a423a'); blob(x + k * 14, y - 3, 2.4, 2.4, '#15110e'); g.fillStyle = '#3a322b'; g.fillRect(x + k * 14 - 8, y - 13, 16, woman ? 2 : 3.4); } blob(x + 2, y + 12, 5, 3, '#a4998a'); g.fillStyle = woman ? '#4f3a34' : '#7a6c5f'; g.fillRect(x - 10, y + 24, 20, woman ? 4 : 3); if (!woman) { g.fillStyle = '#3a322b'; g.fillRect(x - 13, y + 18, 26, 4); } g.filter = 'none';
  };
  on('dame', (w, h) => portrait(w, h, true)); on('heer', (w, h) => portrait(w, h, false));

  // Winter on the diep, painted in brown and gold.
  on('schilderij', (w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6f6a55'); s.addColorStop(0.5, '#d9b36c'); s.addColorStop(0.56, '#a99a78'); s.addColorStop(1, '#6d6a5c'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.filter = 'blur(12px)'; for (let i = 0; i < 9; i++) blob(r() * w, r() * h * 0.36, 60, 12, i % 2 ? '#c9b48c' : '#575243'); g.filter = 'none';
    for (const [x, k] of [[0, 1.1], [44, 0.86], [84, 0.7], [118, 0.55], [340, 0.62], [372, 0.85], [396, 1.1]]) { const H = 120 * k, W = 46 * k, y = h * 0.6 + 16 * k; g.fillStyle = k > 0.8 ? '#3a2a1e' : '#54402e'; g.fillRect(x, y - H, W, H); g.beginPath(); g.moveTo(x, y - H); g.lineTo(x + W / 2, y - H - 28 * k); g.lineTo(x + W, y - H); g.fill(); g.fillStyle = '#e8b860'; for (let i = 0; i < 4; i++) if (r() < 0.7) g.fillRect(x + 8 * k + (i % 2) * 18 * k, y - H + 18 * k + (i > 1 ? 34 * k : 0), 8 * k, 13 * k); }
    g.fillStyle = '#4a3a2c'; g.fillRect(212, 48, 16, 122); g.beginPath(); g.moveTo(208, 48); g.lineTo(220, 6); g.lineTo(232, 48); g.fill(); for (let i = 0; i < 16; i++) { const x = 60 + r() * 300, y = h * (0.64 + r() * 0.28), k = (y / h) * 1.6; g.fillStyle = ['#2a211a', '#6a2a1e', '#2a3a44'][i % 3]; g.fillRect(x, y - 15 * k, 5 * k, 13 * k); blob(x + 2.5 * k, y - 17 * k, 2.8 * k, 2.8 * k, '#2a1d16'); } g.fillStyle = 'rgba(60,34,8,.18)'; g.fillRect(0, 0, w, h);
  });
  const face = (w: number, square: boolean) => { const q = w / 2; g.fillStyle = square ? '#d9d6c6' : '#3a1c10'; g.fillRect(0, 0, w, w); if (!square) blob(q, q, q - 3, q - 3, '#e9e0c8'); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; text(String(i || 12), q + Math.sin(a) * q * 0.74, q - Math.cos(a) * q * 0.74, w * 0.115, '#1d1916', SERIF); } g.strokeStyle = '#16110d'; g.lineCap = 'round'; for (const [a, l, t] of [[(9.6 * Math.PI) / 6, 0.42, 7], [(7 * Math.PI) / 6, 0.64, 4.5]]) { g.lineWidth = t; g.beginPath(); g.moveTo(q, q); g.lineTo(q + Math.sin(a) * q * l, q - Math.cos(a) * q * l); g.stroke(); } blob(q, q, 5, 5, '#16110d'); };
  on('klok', (w) => face(w, false)); on('vierkanteklok', (w) => face(w, true));
  on('krijtbord', (w, h) => { g.fillStyle = '#1d211f'; g.fillRect(0, 0, w, h); g.filter = 'blur(10px)'; for (let i = 0; i < 12; i++) blob(r() * w, r() * h, 50, 14, 'rgba(200,210,205,.07)', r() * 3); g.filter = 'none'; text('Van de tap', w / 2, 46, 40, '#f2ead6', SERIF, 400); g.strokeStyle = '#d9a441'; g.lineWidth = 3; g.beginPath(); g.moveTo(60, 78); g.quadraticCurveTo(w / 2, 92, w - 60, 78); g.stroke(); ['Blond', 'Dubbel', 'Tripel', 'Quadrupel', 'Winterbier'].forEach((s, i) => text(s, w / 2, 122 + i * 46, 32, i === 4 ? '#f0c060' : '#e6e2d6', SERIF, 400)); text('Uit de pan', w / 2, 366, 28, '#f2ead6', SERIF, 400); text('Mosterdsoep met droge worst', w / 2, 404, 23, '#cfd4cc', SERIF, 400, w - 26); text('Stamppot moes', w / 2, 434, 23, '#cfd4cc', SERIF, 400); });
  on('bier', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2c4434'); q.addColorStop(1, '#1d2f24'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9b05a'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16); text('Belgisch bier', w / 2, h / 2 + 3, 66, '#f0d9a0', SERIF, 700, w - 50); });
  on('spreuk', (w, h) => { g.fillStyle = '#54574a'; g.fillRect(0, 0, w, h); text('Goud bier, goud volk', w / 2, h / 2 + 2, 34, '#d8d6c2', SERIF, 400); });
  on('uitgang', (w, h) => { g.fillStyle = '#1f6a42'; g.fillRect(0, 0, w, h); text('Uitgang', w / 2, h / 2 + 3, 40, '#f3f7f0'); });
  on('kaart', (w, h) => { g.fillStyle = '#7e1f1a'; g.fillRect(0, 0, w, h); text('Bier', w / 2, 56, 44, '#f3e0b8', SERIF); text('kaart', w / 2, 96, 34, '#f3e0b8', SERIF, 400); blob(w / 2, 140, 10, 10, '#d9a441'); });
  const round = (p: Piece, back: string, ring: string, ink: string, a: string, b: string) => on(p, (w) => { g.fillStyle = '#c98238'; g.fillRect(0, 0, w, w); blob(w / 2, w / 2, w / 2 - 2, w / 2 - 2, ring); blob(w / 2, w / 2, w / 2 - 14, w / 2 - 14, back); text(a, w / 2, w * 0.42, 54, ink, SERIF, 700, w - 44); text(b, w / 2, w * 0.66, 27, ink, SERIF, 400, w - 60); });
  round('bord1', '#efe4c6', '#7e1f1a', '#7e1f1a', 'Proost', 'sinds altijd'); round('bord2', '#8d2a1f', '#e2b33c', '#f6e6bd', 'Tripel', 'van het vat'); round('bord3', '#20402f', '#efe4c6', '#efe4c6', 'Moi!', 'kom d’r in');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
