import * as THREE from 'three';

/**
 * Eigenschappen van een gevel, afgeleid uit aSeed, goothoogte en gevellengte.
 * De shader rekent PRECIES hetzelfde uit (LAYOUT_GLSL hieronder); wijzig altijd beide.
 */
const K = [7.31, 13.7, 23.9, 37.3, 53.9, 71.7, 97.3, 113.9];
const fr = (x: number) => x - Math.floor(x);
export const trait = (seed: number, i: number) => fr(Math.fround(seed) * K[i]);

export type WallKind = 'huis' | 'modern' | 'pakhuis';
export interface WallRect { x: number; y: number; w: number; h: number; storey: number; bay: number }
export interface WallLayout {
  kind: WallKind; plaster: boolean; shop: boolean; cornice: boolean;
  /** Hoogte van de lijstband onder de goot. */
  band: number;
  bays: number; bayWidth: number; windows: WallRect[]; doors: WallRect[];
}

export function wallLayout(seed: number, top: number, len: number): WallLayout {
  const t = (i: number) => trait(seed, i), H = top;
  const modern = t(1) < 0.1 + (H > 14.5 ? 0.45 : H > 12 ? 0.15 : 0);
  const pak = !modern && t(1) > 0.955 && H > 7;
  const shop = !modern && !pak && t(3) < 0.2 && len > 4 && len < 16 && H > 5.5;
  const cornice = !modern && !pak && t(4) < 0.62;
  const band = modern ? 0.24 : cornice ? 0.5 : 0.3;
  let g = modern ? 3.2 : shop ? 3.7 : 3.4;
  let n = H - band - g < 1.7 ? 0 : Math.max(1, Math.floor((H - band - g) / 2.9 + 0.5));
  if (n === 0) g = H - band;
  const sh = n ? (H - band - g) / n : 1;
  const tw = modern ? 2.9 : pak ? 2.5 : 1.75 + 0.5 * t(7);
  const bays = Math.max(1, Math.floor((len - 0.3) / tw + 0.15)), bw = len / bays;
  const hw = modern ? Math.min(1.05, bw * 0.5 - 0.3) : pak ? 0.42 : Math.min(0.64, bw * 0.5 - 0.22);
  const windows: WallRect[] = [], doors: WallRect[] = [];
  if (len >= 1.5 && H >= 2.4) {
    const P = bays <= 4 ? bays : modern ? 6 : 4, off = t(6) < 0.5 ? 0 : P - 1;
    const hasDoor = len > 2.5 && fr(seed * 41.3 + len * 0.731) < 0.8;
    for (let s = 0; s <= n; s++) {
      if (s === 0 && shop) continue;
      const y0 = s ? g + (s - 1) * sh : 0, hs = s ? sh : g;
      const sill = s ? 0.52 : 0.8, h = Math.max(0.5, Math.min(hs - sill - 0.38, modern ? 1.6 : pak ? 1.25 : s ? 2.25 - 0.2 * s : 2.15));
      for (let b = 0; b < bays; b++) {
        const x = (b + 0.5) * bw;
        if (s === 0 && hasDoor && b % P === off) doors.push({ x, y: 0.24, w: 1.12, h: Math.min(2.65, hs - 0.6), storey: 0, bay: b });
        else if (!(pak && s > 0 && bays > 2 && b === Math.floor(bays / 2))) windows.push({ x, y: y0 + sill, w: hw * 2, h, storey: s, bay: b });
      }
    }
  }
  return { kind: modern ? 'modern' : pak ? 'pakhuis' : 'huis', plaster: !pak && t(0) < 0.16, shop, cornice, band, bays, bayWidth: bw, windows, doors };
}

/** Zoekt een aSeed waarbij de gevel aan de wens voldoet (voor rijtjes en bijzondere panden). */
export function findSeed(top: number, len: number, want: (l: WallLayout, seed: number) => boolean, start = 0): number {
  for (let i = 0; i < 4000; i++) { const s = fr(start + i * 0.6180339887); if (want(wallLayout(s, top, len), s)) return s; }
  return start;
}

/** Groningse baksteen: donker roodbruin, paarsbruin, een enkele gele. sRGB. */
export const BRICKS = ['#6e3528', '#5c2c28', '#7d4230', '#4f2d31', '#84503a', '#65383a', '#9a7a4e', '#743a2b'];
export const PLASTERS = ['#d9d3c4', '#cfc3a6', '#a9a9a6', '#e2ded4'];
/** Gevelkleur bij een seed; dezelfde keuze maakt de shader als er geen (of een witte) hoekpuntkleur is. */
export const facadeColor = (seed: number) => new THREE.Color(BRICKS[Math.floor(fr(Math.fround(seed) * 151.7) * BRICKS.length)]);

const v = (hex: string) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const pick = (name: string, list: string[]) => `vec3 ${name}(float r){ int i=int(r*${list.length}.); ${list.slice(1).map((c, i) => `if(i==${i + 1}) return ${v(c)};`).join(' ')} return ${v(list[0])}; }`;

export const LAYOUT_GLSL = /* glsl */ `
#define TR(k) fract(S*k)
${pick('brickPal', BRICKS)}
${pick('plasterPal', PLASTERS)}
// Groningsgroen, donkerblauw, ossenbloed, bijna zwart groen
${pick('doorPal', ['#17382a', '#182a45', '#4a1717', '#1c2622', '#20483a'])}
struct Lay{ bool modern,pak,shop,cornice,plaster,blind,hasDoor; float band,g,n,sh,nB,bw,hw,P,off; };
Lay layoutOf(float S,float H,float L){
  Lay a; float k=TR(13.7);
  a.modern=k<.1+(H>14.5?.45:H>12.?.15:0.); a.pak=!a.modern&&k>.955&&H>7.;
  a.shop=!a.modern&&!a.pak&&TR(37.3)<.2&&L>4.&&L<16.&&H>5.5; a.cornice=!a.modern&&!a.pak&&TR(53.9)<.62;
  a.plaster=!a.pak&&TR(7.31)<.16; a.band=a.modern?.24:a.cornice?.5:.3;
  a.g=a.modern?3.2:a.shop?3.7:3.4; float r=H-a.band-a.g; a.n=r<1.7?0.:max(1.,floor(r/2.9+.5));
  if(a.n<.5) a.g=H-a.band; a.sh=a.n>.5?(H-a.band-a.g)/a.n:1.;
  float tw=a.modern?2.9:a.pak?2.5:1.75+.5*TR(113.9);
  a.nB=L>0.?max(1.,floor((L-.3)/tw+.15)):0.; a.bw=L>0.?L/a.nB:tw;
  a.hw=a.modern?min(1.05,a.bw*.5-.3):a.pak?.42:min(.64,a.bw*.5-.22);
  a.P=a.nB>0.&&a.nB<4.5?a.nB:(a.modern?6.:4.); a.off=TR(97.3)<.5?0.:a.P-1.;
  a.blind=(L>0.&&L<1.5)||H<2.4; a.hasDoor=(L<=0.||L>2.5)&&fract(S*41.3+L*.731)<.8;
  return a;
}`;
export const glslColor = v;
