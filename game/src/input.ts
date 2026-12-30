/** Keyboard (WASD, arrows, shift, space, E) and dragging to look around. */
const HOLD_MS = 300;
export class Input {
  private readonly down = new Set<string>();
  private readonly hits = new Set<string>();
  dragX = 0; dragY = 0; zoom = 0;
  /** Thumb stick on a touch screen: x to the right, y towards the player, -1..1. */
  readonly stick = { x: 0, y: 0 }; running = false;
  private on = true;
  private dragId = -1;
  private shiftAt = -1; private shiftWasRunning = false;
  /** Off while a menu is open. */
  get enabled() { return this.on; }
  set enabled(v: boolean) {
    this.on = v;
    if (v) return;
    this.down.clear(); this.hits.clear(); this.stick.x = this.stick.y = 0; this.shiftAt = -1;
    this.dragX = this.dragY = this.zoom = 0;
    if (this.dragId !== -1 && this.el.hasPointerCapture(this.dragId)) this.el.releasePointerCapture(this.dragId);
    this.dragId = -1;
  }
  press(code: string) { if (this.on) this.hits.add(code); }

  constructor(private readonly el: HTMLElement) {
    const used = /^(Key[WASDEB]|Arrow\w+|Space|Shift\w+)$/;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !this.on || (e.target as HTMLElement).tagName === 'INPUT' || !used.test(e.code)) return;
      e.preventDefault();
      if (!e.repeat) {
        this.hits.add(e.code);
        if (e.code.startsWith('Shift') && this.shiftAt < 0) { this.shiftAt = performance.now(); this.shiftWasRunning = this.running; }
      }
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      if (e.code.startsWith('Shift') && this.shiftAt >= 0 && !this.any('ShiftLeft', 'ShiftRight')) {
        const held = performance.now() - this.shiftAt >= HOLD_MS;
        this.shiftAt = -1;
        this.running = held ? false : !this.shiftWasRunning;
      }
    });
    addEventListener('blur', () => { this.down.clear(); this.shiftAt = -1; });
    let x = 0, y = 0;
    el.addEventListener('pointerdown', (e) => {
      if (!this.on || this.dragId !== -1) return;
      this.dragId = e.pointerId; x = e.clientX; y = e.clientY; el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.on || e.pointerId !== this.dragId) return;
      this.dragX += e.clientX - x; this.dragY += e.clientY - y; x = e.clientX; y = e.clientY;
    });
    const stop = (e: PointerEvent) => { if (e.pointerId === this.dragId) this.dragId = -1; };
    el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop); el.addEventListener('lostpointercapture', stop);
    el.addEventListener('wheel', (e) => {
      if (!this.on) return;
      e.preventDefault(); this.zoom += Math.sign(e.deltaY);
    }, { passive: false });
  }
  private any(...c: string[]) { return c.some((k) => this.down.has(k)); }
  get forward() { return this.any('KeyW', 'ArrowUp') || this.stick.y < -0.3; }
  get back() { return this.any('KeyS', 'ArrowDown') || this.stick.y > 0.5; }
  /** +1 is left. */
  get turn() { return Number(this.any('KeyA', 'ArrowLeft')) - Number(this.any('KeyD', 'ArrowRight')) - Math.sign(this.stick.x) * (Math.max(0, Math.abs(this.stick.x) - 0.15) / 0.85) ** 1.4; } // gentle near the middle
  get fast() { return this.running || this.any('ShiftLeft', 'ShiftRight'); }
  take(code: string) { return this.hits.delete(code); }
}
