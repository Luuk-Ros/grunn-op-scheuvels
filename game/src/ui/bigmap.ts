import type { WorldData } from '../world/load';
import { waterName } from './hud';
import { icons } from './icons';
import { language, onLanguage, t, translate } from './i18n';
import { drawArrow, type CityMap } from './map';
import type { AddressSearch } from './search';
import { pinOf, spots, type Spot } from './spots';

interface Label { name: string; x: number; z: number; angle: number; len: number; water: boolean }
type Pick = { x: number; z: number; spot?: Spot };

/** The large map: drag, zoom, and click a place to go there. */
export class BigMap {
  readonly el = document.createElement('section');
  /** House that was searched for, also shown on the minimap. */
  house: { x: number; z: number } | null = null;
  private readonly canvas: HTMLCanvasElement; private readonly c: CanvasRenderingContext2D; private readonly card: HTMLElement; private readonly pins: HTMLElement;
  private readonly labels: Label[]; private readonly down = new Map<number, [number, number]>(); private x = 0; private z = 0; private scale = 1; private open = false; private dirty = false; private picked: Pick | null = null;
  private me = { x: 0, z: 0, heading: 0 };

  constructor(private readonly data: WorldData, private readonly map: CityMap, search: AddressSearch, private readonly visited: Set<string>, private readonly go: (p: Pick) => void, close: () => void) {
    this.el.id = 'kaart'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true'); this.el.dataset.l = 'map';
    this.el.innerHTML = `<canvas></canvas><div class="spelden"></div><div class="boven"><div class="zoekplek"></div><button class="rond" data-l="close" data-do="close">${icons.close}</button></div>
<div class="zoomknoppen"><button class="rond" data-l="zoomIn" data-do="in">${icons.plus}</button><button class="rond" data-l="zoomOut" data-do="out">${icons.minus}</button><button class="rond" data-l="locate" data-do="me">${icons.locate}</button></div>
<div class="kaartje" hidden><b></b><button class="knop" data-t="here" data-do="go"></button></div><p class="uitleg" data-t="mapHint"></p>`;
    this.el.querySelector('.zoekplek')!.append(search.el);
    this.canvas = this.el.querySelector('canvas')!; this.c = this.canvas.getContext('2d', { alpha: false })!; this.card = this.el.querySelector('.kaartje')!; this.pins = this.el.querySelector('.spelden')!;
    for (const s of spots) {
      const b = document.createElement('button'); b.className = 'speld'; b.dataset.id = s.id; b.innerHTML = '<i></i><span></span>';
      b.addEventListener('click', () => this.choose({ x: pinOf(s)[0], z: pinOf(s)[1], spot: s })); this.pins.append(b);
    }
    this.labels = labelsOf(data);
    this.el.addEventListener('click', (e) => {
      const what = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do;
      if (what === 'close') close(); else if (what === 'in') this.zoom(1.5); else if (what === 'out') this.zoom(1 / 1.5);
      else if (what === 'me') { this.x = this.me.x; this.z = this.me.z; this.scale = Math.max(this.scale, 1.6); this.touchUp(); } else if (what === 'go' && this.picked) this.go(this.picked);
    });
    this.drag(); addEventListener('resize', () => { if (this.open) this.touchUp(); });
    const lang = () => { translate(this.el); this.name(); this.dirty = true; }; onLanguage(lang); lang();
  }

  show(me: { x: number; z: number; heading: number }) {
    this.open = true; this.me = me; this.choose(null);
    const b = this.data.bounds, w = this.canvas.clientWidth, h = this.canvas.clientHeight, all = this.fit();
    // Wide screens get the whole ring, phones the part around the player.
    this.scale = w > 700 ? all * 1.08 : Math.max(all, 0.9); this.x = (b.minX + b.maxX) / 2; this.z = (b.minZ + b.maxZ) / 2;
    if (w <= 700 || h <= 420) { this.x = me.x; this.z = me.z; }
    this.touchUp();
  }
  hide() { this.open = false; this.down.clear(); }
  update() { if (this.open && this.dirty) { this.dirty = false; this.draw(); } }

  private fit() { const b = this.data.bounds; return Math.min(this.canvas.clientWidth / (b.maxX - b.minX), this.canvas.clientHeight / (b.maxZ - b.minZ)); }
  private touchUp() {
    const b = this.data.bounds; this.scale = Math.min(6, Math.max(this.fit() * 0.9, this.scale));
    this.x = Math.min(b.maxX, Math.max(b.minX, this.x)); this.z = Math.min(b.maxZ, Math.max(b.minZ, this.z)); this.dirty = true;
  }
  private zoom(f: number, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2) {
    const [x, z] = this.world(px, py); this.scale = Math.min(6, Math.max(this.fit() * 0.9, this.scale * f));
    this.x = x - (px - this.canvas.clientWidth / 2) / this.scale; this.z = z - (py - this.canvas.clientHeight / 2) / this.scale; this.touchUp();
  }
  private world(px: number, py: number): [number, number] { return [this.x + (px - this.canvas.clientWidth / 2) / this.scale, this.z + (py - this.canvas.clientHeight / 2) / this.scale]; }
  private screen(x: number, z: number): [number, number] { return [(x - this.x) * this.scale + this.canvas.clientWidth / 2, (z - this.z) * this.scale + this.canvas.clientHeight / 2]; }

  private drag() {
    const { down } = this; let moved = 0; const el = this.canvas;
    el.addEventListener('pointerdown', (e) => { if (!this.open) return; down.set(e.pointerId, [e.offsetX, e.offsetY]); el.setPointerCapture(e.pointerId); if (down.size === 1) moved = 0; });
    el.addEventListener('pointermove', (e) => {
      const was = down.get(e.pointerId); if (!was) return;
      const now: [number, number] = [e.offsetX, e.offsetY], other = [...down].find(([k]) => k !== e.pointerId)?.[1];
      moved += Math.hypot(now[0] - was[0], now[1] - was[1]); down.set(e.pointerId, now);
      if (other) { const a = Math.hypot(was[0] - other[0], was[1] - other[1]), b = Math.hypot(now[0] - other[0], now[1] - other[1]); if (a > 1) this.zoom(b / a, (now[0] + other[0]) / 2, (now[1] + other[1]) / 2); }
      const share = other ? 2 : 1; this.x -= (now[0] - was[0]) / this.scale / share; this.z -= (now[1] - was[1]) / this.scale / share; this.touchUp();
    });
    const up = (e: PointerEvent) => {
      if (!down.delete(e.pointerId) || down.size || e.type !== 'pointerup' || moved > 6) return;
      const [x, z] = this.world(e.offsetX, e.offsetY), b = this.data.bounds;
      this.choose(this.picked ? null : x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ ? { x, z } : null);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', (e) => { down.delete(e.pointerId); });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), e.offsetX, e.offsetY); }, { passive: false });
  }
  private choose(p: Pick | null) { this.picked = p; this.card.hidden = !p; this.name(); this.dirty = true; }
  private name() {
    const s = this.picked?.spot, of = (q: Spot) => (language() === 'en' && q.nameEn ? q.nameEn : q.name);
    this.card.querySelector('b')!.textContent = s ? of(s) : t('thisSpot');
    for (const b of this.pins.children as HTMLCollectionOf<HTMLElement>) b.querySelector('span')!.textContent = of(spots.find((q) => q.id === b.dataset.id)!);
  }

  private draw() {
    const { c, canvas, scale } = this, w = canvas.clientWidth, h = canvas.clientHeight, r = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    this.map.draw(c, { x: this.x, z: this.z, scale: scale * r, w: canvas.width, h: canvas.height });
    c.setTransform(r, 0, 0, r, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const boxes: number[][] = spots.map((s) => { const [x, y] = this.screen(...pinOf(s)); return [x - 16, y - 16, x + (scale < 0.5 ? 16 : 135), y + 16]; });
    for (const l of this.labels) {
      const size = l.water ? 15 : 13; c.font = `${l.water ? 'italic 600' : '600'} ${size}px "Rethink Sans Variable", system-ui, sans-serif`;
      const tw = c.measureText(l.name).width, [x, y] = this.screen(l.x, l.z); if (x < -50 || y < -50 || x > w + 50 || y > h + 50 || (!l.water && tw > l.len * scale * 1.05)) continue;
      const bw = (Math.abs(Math.cos(l.angle)) * tw + Math.abs(Math.sin(l.angle)) * size) / 2 + 3, bh = (Math.abs(Math.sin(l.angle)) * tw + Math.abs(Math.cos(l.angle)) * size) / 2 + 2;
      const box = [x - bw, y - bh, x + bw, y + bh]; if (boxes.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
      boxes.push(box); c.save(); c.translate(x, y); c.rotate(l.angle); c.lineWidth = 4; c.strokeStyle = l.water ? '#a9d3e6' : '#fffffff0'; c.strokeText(l.name, 0, 0); c.fillStyle = l.water ? '#0f4a68' : '#2b3a45'; c.fillText(l.name, 0, 0); c.restore();
    }
    const dot = (x: number, y: number, fill: string) => { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); };
    if (this.house) dot(...this.screen(this.house.x, this.house.z), '#1d3f8f');
    if (this.picked && !this.picked.spot) dot(...this.screen(this.picked.x, this.picked.z), '#d3322b');
    drawArrow(c, ...this.screen(this.me.x, this.me.z), this.me.heading, 13);
    for (const b of this.pins.children as HTMLCollectionOf<HTMLElement>) {
      const s = spots.find((q) => q.id === b.dataset.id)!, [x, y] = this.screen(...pinOf(s));
      b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.classList.toggle('geweest', this.visited.has(s.id)); b.classList.toggle('klein', scale < 0.5); b.classList.toggle('gekozen', this.picked?.spot === s);
    }
    if (this.picked) { const [x, y] = this.screen(this.picked.x, this.picked.z), half = this.card.offsetWidth / 2 + 12; this.card.style.transform = `translate(${Math.min(w - half, Math.max(half, x)).toFixed(1)}px, ${Math.min(h - 20, Math.max(170, y)).toFixed(1)}px)`; }
  }
}

/** One label per street, on its longest piece, so that the text follows the street. */
function labelsOf(data: WorldData): Label[] {
  const best = new Map<string, Label>(), water: Label[] = [];
  for (const s of data.streets) {
    if (s.kind === 'water') { const [x, z] = s.line[0]; if (!water.some((w) => w.name === waterName(s.name) && Math.hypot(w.x - x, w.z - z) < 260)) water.push({ name: waterName(s.name), x, z, angle: 0, len: Infinity, water: true }); continue; }
    const a = s.line[0], b = s.line[s.line.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), old = best.get(s.name); if (len < 8 || (old && old.len >= len)) continue;
    // Halfway along the line rather than between its ends, because streets bend.
    let rest = s.line.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - s.line[i][0], p[1] - s.line[i][1]), 0) / 2, x = a[0], z = a[1];
    for (let i = 1; i < s.line.length; i++) { const p = s.line[i - 1], q = s.line[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (rest <= l) { x = p[0] + ((q[0] - p[0]) * rest) / l; z = p[1] + ((q[1] - p[1]) * rest) / l; break; } rest -= l; }
    let angle = Math.atan2(b[1] - a[1], b[0] - a[0]); if (angle > Math.PI / 2) angle -= Math.PI; else if (angle <= -Math.PI / 2) angle += Math.PI;
    best.set(s.name, { name: s.name, x, z, angle, len, water: false });
  }
  return [...water, ...[...best.values()].sort((a, b) => b.len - a.len)];
}
