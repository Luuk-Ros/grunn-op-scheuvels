// Een kijkje door de ruit van een kroeg. Achter het glas staat de muur van het gewone 3DBAG-pand, dus de ruimte is geschilderd:
// vier taferelen op één canvas, onscherp in de verte (klein getekend en opgerekt), scherper dichtbij, met de gloed van de lampen erover.
import * as THREE from 'three';
import type { Builder } from './kit';

/** 0 tot en met 2: blank hout, zwarte lampen en klokken. 3: oranje muren, groen houtwerk en rode lampjes. */
export type Tafereel = 0 | 1 | 2 | 3;
const S = 512;
type G = CanvasRenderingContext2D;
const maak = (w: number, h = w): [HTMLCanvasElement, G] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
const gloed = (g: G, x: number, y: number, r: number, c: string, a: number) => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${c},${a})`); k.addColorStop(0.35, `rgba(${c},${a * 0.35})`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); };

function schilder(n: Tafereel): HTMLCanvasElement {
  let s = 131 + n * 977; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, belg = n === 3, [uit, u] = maak(S);
  /** Tekent in een kleinere maat en rekt het op: zo wordt het zacht. */
  const laag = (deel: number, f: (g: G) => void) => { const [c, g] = maak(Math.round(S / deel)); g.scale(1 / deel, 1 / deel); f(g); u.imageSmoothingEnabled = true; u.imageSmoothingQuality = 'high'; u.drawImage(c, 0, 0, S, S); };
  laag(6, (g) => { // de zaal: achterwand, zijwand, plafond en vloer in perspectief
    const k = g.createLinearGradient(0, 0, 0, S); for (const [t, c] of belg ? [[0, '#3a1c0b'], [0.2, '#9a5220'], [0.46, '#b3672b'], [0.5, '#20271f'], [0.72, '#141812'], [1, '#090807']] : [[0, '#150d08'], [0.18, '#4a2c17'], [0.42, '#8a5a30'], [0.6, '#4f3019'], [0.75, '#2a190e'], [1, '#0f0a07']]) k.addColorStop(t as number, c as string); g.fillStyle = k; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); const z = n % 2 ? S : 0, e = n % 2 ? S * 0.78 : S * 0.22; g.moveTo(z, 0); g.lineTo(e, S * 0.16); g.lineTo(e, S * 0.7); g.lineTo(z, S * 0.95); g.fill();
    if (!belg) for (let x = 0; x < S; x += 26) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,190,120'},${0.05 + r() * 0.07})`; g.fillRect(x, S * 0.16, 24, S * 0.5); }
    const bx = S * (n % 2 ? 0.12 : 0.36), bw = S * 0.5; // verlichte kast met flessen
    for (let j = 0; j < 4; j++) { const y = S * (0.24 + j * 0.085); const q = g.createLinearGradient(0, y, 0, y + S * 0.08); q.addColorStop(0, 'rgba(255,196,110,.95)'); q.addColorStop(1, 'rgba(150,80,30,.7)'); g.fillStyle = q; g.fillRect(bx, y, bw, S * 0.075); for (let x = bx + 4; x < bx + bw - 6; x += 9 + r() * 5) { const h = S * (0.03 + r() * 0.035); g.fillStyle = ['#3d4a1c', '#6f2a12', '#b9781f', '#20362a', '#43180d', '#e9c98a'][Math.floor(r() * 6)]; g.fillRect(x, y + S * 0.075 - h, 5 + r() * 3, h); } g.fillStyle = '#1b0f08'; g.fillRect(bx - 3, y + S * 0.075, bw + 6, 5); }
    g.fillStyle = belg ? '#5b2a14' : '#6d4526'; g.fillRect(bx - 20, S * 0.625, bw + 40, 9); g.fillStyle = belg ? '#1a2019' : '#2e1c10'; g.fillRect(bx - 20, S * 0.643, bw + 40, S * 0.18);
    for (let i = 0; i < 3; i++) { const x = bx + bw * (0.2 + i * 0.3), y = S * 0.56; g.fillStyle = ['#2a2320', '#3d3a44', '#5a3024'][i]; g.beginPath(); g.ellipse(x, y + 34, 21, 40, 0, 0, 7); g.fill(); g.fillStyle = '#b57c55'; g.beginPath(); g.arc(x, y - 16, 10, 0, 7); g.fill(); g.fillStyle = ['#2a1a10', '#8a5a2a', '#1c1714'][i]; g.beginPath(); g.arc(x, y - 20, 10.5, Math.PI, 0); g.fill(); }
  });
  laag(3, (g) => { // aan de wand, en de lampen
    const wand = n % 2 ? [0.71, 0.86] : [0.12, 0.28];
    wand.forEach((x, i) => { const X = S * x, Y = S * (0.3 + i * 0.07); if (belg) { g.fillStyle = '#e4dcc6'; g.fillRect(X - 17, Y - 23, 34, 46); g.fillStyle = '#39322b'; g.fillRect(X - 13, Y - 19, 26, 38); g.fillStyle = '#a99a83'; g.beginPath(); g.ellipse(X, Y - 3, 6, 8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(X, Y + 18, 11, 9, 0, Math.PI, 0); g.fill(); } else { g.fillStyle = '#15100c'; g.beginPath(); g.arc(X, Y, 27 - i * 7, 0, 7); g.fill(); g.fillStyle = '#d8c9a4'; g.beginPath(); g.arc(X, Y, 23 - i * 7, 0, 7); g.fill(); g.strokeStyle = '#15100c'; g.lineWidth = 3; g.beginPath(); g.moveTo(X, Y - 15 + i * 5); g.lineTo(X, Y); g.lineTo(X + 10, Y + 4); g.stroke(); } });
    for (let i = 0; i < 4; i++) { const x = S * (0.14 + i * 0.24 + (r() - 0.5) * 0.05), y = S * (0.13 + r() * 0.09); g.strokeStyle = '#0c0906'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); if (!belg) { g.fillStyle = '#0f0c0a'; g.beginPath(); g.moveTo(x - 27, y + 15); g.quadraticCurveTo(x - 22, y - 10, x, y - 12); g.quadraticCurveTo(x + 22, y - 10, x + 27, y + 15); g.fill(); } g.fillStyle = belg ? '#ffd9b0' : '#fff0c8'; g.beginPath(); g.ellipse(x, y + (belg ? 6 : 15), belg ? 15 : 13, belg ? 15 : 5, 0, 0, 7); g.fill(); }
  });
  for (let i = 0; i < 4; i++) gloed(u, S * (0.14 + i * 0.24), S * 0.21, S * 0.24, '255,176,92', 0.34);
  laag(2, (g) => { // de tafel aan het raam met wie daar zit
    for (let i = 0; i < 3; i++) {
      const x = S * (0.17 + i * 0.33 + (r() - 0.5) * 0.08), y = S * (0.7 + r() * 0.03), k = Math.floor(r() * 5), q = g.createLinearGradient(x - 34, 0, x + 34, 0), c = [['#1e2a36', '#43586a'], ['#3a1a16', '#7c3a2c'], ['#20291c', '#4b5c38'], ['#33291f', '#7d6549'], ['#1c1b22', '#474353']][k]; q.addColorStop(0, c[0]); q.addColorStop(0.6, c[1]); q.addColorStop(1, c[0]);
      g.fillStyle = q; g.beginPath(); g.moveTo(x - 44, S); g.bezierCurveTo(x - 46, y + 50, x - 36, y + 26, x - 12, y + 20); g.lineTo(x + 12, y + 20); g.bezierCurveTo(x + 36, y + 26, x + 46, y + 50, x + 44, S); g.fill();
      const h = g.createLinearGradient(x - 15, 0, x + 15, 0); h.addColorStop(0, '#7a4a30'); h.addColorStop(0.65, '#c78c62'); h.addColorStop(1, '#8a5636'); g.fillStyle = h; g.fillRect(x - 7, y + 8, 14, 17); g.beginPath(); g.ellipse(x, y - 4, 15, 19, 0, 0, 7); g.fill();
      g.fillStyle = ['#2b1a10', '#a8783c', '#19130f', '#5a2c16', '#77706a'][Math.floor(r() * 5)]; g.beginPath(); g.ellipse(x, y - 11, 17, 15, 0, Math.PI * 0.95, Math.PI * 2.05); g.fill(); if (r() < 0.5) { g.beginPath(); g.ellipse(x - 13, y + 2, 7, 21, 0.1, 0, 7); g.ellipse(x + 13, y + 2, 7, 21, -0.1, 0, 7); g.fill(); }
    }
    const t = g.createLinearGradient(0, S * 0.86, 0, S * 0.9); t.addColorStop(0, '#9c6a3c'); t.addColorStop(1, '#4a2c16'); g.fillStyle = t; g.fillRect(0, S * 0.865, S, S * 0.03); g.fillStyle = '#120c08'; g.fillRect(0, S * 0.895, S, S * 0.105);
    for (const x of [0.32, 0.36, 0.63, 0.69, 0.93]) { g.fillStyle = r() < 0.5 ? '#d08a24' : '#7d3a14'; g.fillRect(S * x, S * 0.815, 12, S * 0.05); g.fillStyle = '#efe6d2'; g.fillRect(S * x, S * 0.805, 12, 7); }
    for (const x of [0.5, 0.05, 0.8]) { g.fillStyle = belg ? '#ff4a35' : '#ffb457'; g.beginPath(); g.ellipse(S * x, S * 0.85, 8, 9, 0, 0, 7); g.fill(); }
  });
  for (const x of [0.5, 0.05, 0.8]) gloed(u, S * x, S * 0.845, S * 0.13, belg ? '255,70,45' : '255,160,80', 0.5);
  const v = u.createLinearGradient(0, S * 0.55, 0, S); v.addColorStop(0, 'rgba(8,5,3,0)'); v.addColorStop(1, 'rgba(8,5,3,.5)'); u.fillStyle = v; u.fillRect(0, 0, S, S);
  return uit;
}

let gedeeld: THREE.MeshStandardMaterial | null = null;
export function kijkMateriaal(): THREE.MeshStandardMaterial {
  if (gedeeld) return gedeeld; const [c, g] = maak(S * 2); for (const n of [0, 1, 2, 3] as const) g.drawImage(schilder(n), (n % 2) * S, Math.floor(n / 2) * S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  gedeeld = new THREE.MeshStandardMaterial({ color: 0x0b0d10, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.15, roughness: 0.12, metalness: 0, envMapIntensity: 0.8 }); gedeeld.name = 'kijk'; return gedeeld;
}

/** Hangt een tafereel in de ruit u0..u1, v0..v1 op diepte w; een smalle ruit laat een deel zien, op de goede verhouding. */
export function binnen(b: Builder, u0: number, u1: number, v0: number, v1: number, w: number, n: Tafereel, schuif = 0.5): void {
  const g = new THREE.PlaneGeometry(u1 - u0, v1 - v0), uv = g.attributes.uv as THREE.BufferAttribute, deel = Math.min(1, (u1 - u0) / (v1 - v0)), a = (1 - deel) * schuif, e = 0.004;
  for (let i = 0; i < uv.count; i++) { const x = e + (a + uv.getX(i) * deel) * (1 - 2 * e), y = e + uv.getY(i) * (1 - 2 * e); uv.setXY(i, (n % 2 + x) / 2, (1 - Math.floor(n / 2) + y) / 2); }
  g.translate((u0 + u1) / 2, (v0 + v1) / 2, w); b.add('kijk', g, 0xffffff, true);
}
