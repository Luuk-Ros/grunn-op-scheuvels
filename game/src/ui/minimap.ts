import { drawArrow, type CityMap } from './map';

/** Metres from the middle of the minimap to its edge. */
const REACH = 140;

/** The round map in the corner: north up, the player in the middle. */
export class Minimap {
  private readonly c: CanvasRenderingContext2D;
  private readonly sheet = document.createElement('canvas');
  private readonly sheetC = this.sheet.getContext('2d', { alpha: false })!;
  /** Middle of the drawn sheet, which is twice as wide as the minimap. */
  private at = { x: NaN, z: NaN, px: 0 };
  private shown = '';
  /** House that was searched for. */
  house: { x: number; z: number } | null = null;

  constructor(private readonly el: HTMLCanvasElement, private readonly map: CityMap) { this.c = el.getContext('2d')!; }

  update(x: number, z: number, heading: number) {
    const px = Math.round(this.el.clientWidth * Math.min(2, devicePixelRatio)); if (!px) return;
    const key = `${px} ${x.toFixed(1)} ${z.toFixed(1)} ${heading.toFixed(2)} ${this.house?.x}`; if (key === this.shown) return;
    this.shown = key;
    const s = px / 2 / REACH;
    if (this.el.width !== px) this.el.width = this.el.height = px;
    // Only redraw the city after a while; in between the sheet slides along.
    if (this.at.px !== px || !(Math.max(Math.abs(x - this.at.x), Math.abs(z - this.at.z)) < REACH * 0.95)) {
      this.sheet.width = this.sheet.height = px * 2; this.at = { x, z, px };
      this.map.draw(this.sheetC, { x, z, scale: s, w: px * 2, h: px * 2 });
    }
    this.c.drawImage(this.sheet, (this.at.x - x) * s - px / 2, (this.at.z - z) * s - px / 2);
    if (this.house) {
      // A house out of reach shows on the rim, in the right direction.
      let dx = (this.house.x - x) * s, dz = (this.house.z - z) * s; const l = Math.hypot(dx, dz), rim = px * 0.42; if (l > rim) { dx *= rim / l; dz *= rim / l; }
      this.c.beginPath(); this.c.arc(px / 2 + dx, px / 2 + dz, px * 0.034, 0, 7); this.c.fillStyle = '#1d3f8f'; this.c.fill(); this.c.lineWidth = px * 0.014; this.c.strokeStyle = '#fff'; this.c.stroke();
    }
    drawArrow(this.c, px / 2, px / 2, heading, px * 0.055);
  }
}
