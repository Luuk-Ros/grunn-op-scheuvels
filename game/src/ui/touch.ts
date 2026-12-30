import type { Input } from '../input';
import type { Player } from '../player';
import type { BikePlayer } from './hud';
import { icons } from './icons';
import { t, translate, type Word } from './i18n';

export const isTouch = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

/** Thumb stick and buttons for phones and tablets. */
export class TouchControls {
  private readonly step: HTMLButtonElement; private readonly bell: HTMLButtonElement; private readonly run: HTMLElement; private offer: Word | null = null;
  constructor(root: HTMLElement, private readonly input: Input) {
    const el = root.querySelector<HTMLElement>('#duimen')!; el.hidden = false; root.classList.add('aanraken');
    el.innerHTML = `<div id="duimvlak"></div><div id="stick" data-l="stick"><i></i></div><div id="acties"><button id="stap" hidden></button><button class="rond groot" data-l="bell" id="bel" hidden>${icons.bell}</button><button class="rond groot" data-l="run" id="ren">${icons.run}</button><button class="rond groot" data-l="jump" id="spring">${icons.jump}</button></div>`;
    translate(el);
    const stick = el.querySelector<HTMLElement>('#stick')!, knob = stick.querySelector('i')!, field = el.querySelector<HTMLElement>('#duimvlak')!; let id = -1;
    const move = (e: PointerEvent) => {
      const b = stick.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      input.stick.x = x; input.stick.y = y; knob.style.transform = `translate(${x * r * 0.6}px, ${y * r * 0.6}px)`;
    };
    // The stick comes to the thumb: touch anywhere low on the left and steer from there.
    const rest = () => { id = -1; input.stick.x = input.stick.y = 0; knob.style.transform = stick.style.translate = ''; };
    for (const target of [stick, field]) {
      target.addEventListener('pointerdown', (e) => {
        if (id !== -1) return;
        id = e.pointerId; target.setPointerCapture(id);
        if (target === field) { const b = stick.getBoundingClientRect(), r = b.width / 2; stick.style.translate = `${Math.max(r, e.clientX) - b.left - r}px ${Math.min(innerHeight - r, e.clientY) - b.top - r}px`; }
        move(e);
      });
      target.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) target.addEventListener(end, (e) => { if (e.pointerId === id) rest(); });
    }
    // A menu or the map can open while the thumb is still down.
    addEventListener('blur', rest);
    this.run = el.querySelector<HTMLElement>('#ren')!;
    this.run.addEventListener('click', () => { input.running = !input.running; this.run.setAttribute('aria-pressed', String(input.fast)); });
    el.querySelector('#spring')!.addEventListener('pointerdown', () => input.press('Space'));
    this.bell = el.querySelector('#bel')!; this.bell.addEventListener('pointerdown', () => input.press('KeyB'));
    this.step = el.querySelector('#stap')!; this.step.addEventListener('pointerdown', () => input.press('KeyE'));
    for (const e of [el, stick, field]) e.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }
  /** story: a board to read is within reach. */
  update(p: Player, story = false) {
    const bp = p as BikePlayer;
    const fast = String(this.input.fast);
    if (this.run.getAttribute('aria-pressed') !== fast) this.run.setAttribute('aria-pressed', fast);
    const onBike = bp.mode === 'bike';
    if (this.bell.hidden === onBike) this.bell.hidden = !onBike;
    const offer: Word | null = onBike
      ? 'dismount'
      : bp.offer === 'up' || bp.offer === 'down'
        ? bp.offer
        : story
          ? 'story'
          : bp.offer === 'bike'
            ? 'mount'
            : null;
    if (offer !== this.offer) { this.offer = offer; this.step.hidden = !offer; }
    if (offer) { const w = t(offer); if (this.step.textContent !== w) this.step.textContent = w; }
  }
}
