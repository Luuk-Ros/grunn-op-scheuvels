import type { Player } from '../player';
import type { WorldData } from '../world/load';
import { DOOR } from '../museum/door';
import { DOOR as PUB } from '../pintelier/door';
import { t, type Word } from './i18n';

/** The map data calls the A just that; on a sign it needs its article. */
export const waterName = <T extends string | null>(name: T) => (name === 'A' ? 'Der A' : name) as T;

/** Street name, speed, and one hint at a time. */
export class Hud {
  private wait = 0; private walked = 0; private ran = 0; private moved = 0; private note = 0;
  private hintsLeft = { up: 3, down: 3 }; private last: 'up' | 'down' | null = null;
  /** Has been inside the museum, or the pub. */ private welcomed = false; private served = false;
  private readonly place: HTMLElement; private readonly speed: HTMLElement; private readonly tip: HTMLElement; private readonly fast: HTMLElement;

  constructor(private readonly data: WorldData, root: HTMLElement, private readonly touch: boolean) {
    this.place = root.querySelector('#plaats')!; this.speed = root.querySelector('#snelheid b')!; this.tip = root.querySelector('#tip')!; this.fast = root.querySelector('#snel')!;
  }
  /** Shows a message for a few seconds, ahead of the hints. */
  say(text: string, seconds = 4) { this.tip.textContent = text; this.tip.classList.add('aan', 'nieuws'); this.note = seconds; }

  update(dt: number, p: Player, story = false, hall: string | null = null, fast = false) {
    if (this.fast.hidden === fast) { this.fast.hidden = !fast; this.fast.setAttribute('aria-pressed', String(fast)); }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.15; if (hall === 'De Pintelier') this.served = true; else if (hall !== null) this.welcomed = true;
    const speed = String(Math.round(p.speed * 3.6)); if (this.speed.textContent !== speed) this.speed.textContent = speed;
    const name = hall ?? this.nameAt(p.pos.x, p.pos.z, p.mode === 'skate'); if (name !== null && this.place.textContent !== name) this.place.textContent = name;
    if (this.note > 0) { this.note -= 0.15; return; }
    const hint = hall === null ? this.hint(p, story) : null;
    this.tip.classList.toggle('aan', hint !== null); this.tip.classList.remove('nieuws');
    if (hint && this.tip.textContent !== t(hint)) this.tip.textContent = t(hint);
  }
  private hint(p: Player, story: boolean): Word | null {
    if (p.mode === 'walk' && !this.welcomed) { const d = Math.hypot(p.pos.x - DOOR.at[0], p.pos.z - DOOR.at[1]); if (d < 13 && !story) return 'tipMuseum'; }
    if (p.mode === 'walk' && !this.served && !story && Math.hypot(p.pos.x - PUB.at[0], p.pos.z - PUB.at[1]) < 7) return 'tipPub';
    if (p.blocked) { this.last = null; return 'tipLow'; }
    if (this.touch) return null; // the buttons say it themselves
    if (p.speed > 1) this.moved += 0.15;
    if (p.mode === 'walk' && p.speed > 1) { this.walked += 0.15; if (p.speed > 5) this.ran += 0.15; }
    if (p.offer !== this.last) { if (this.last) this.hintsLeft[this.last]--; this.last = p.offer; }
    if (story && !p.offer) return 'tipStory';
    if (p.offer && this.hintsLeft[p.offer] > 0) return p.offer === 'up' ? 'tipUp' : 'tipDown';
    if (this.moved < 1.5) return p.mode === 'skate' ? 'tipSkate' : 'tipWalk';
    // Until the player has run for a moment, keep telling how.
    return p.mode === 'walk' && !p.offer && this.walked > 1 && this.ran < 2 ? 'tipRun' : null;
  }
  private nameAt(x: number, z: number, onIce: boolean): string | null {
    // On the ice the name of the water counts, on land that of the street.
    let best = onIce ? 400 : 40, name: string | null = onIce ? null : '';
    for (const s of this.data.streets) if ((s.kind === 'water') === onIce) for (let i = 1; i < s.line.length; i++) {
      const [ax, az] = s.line[i - 1], ex = s.line[i][0] - ax, ez = s.line[i][1] - az, l = ex * ex + ez * ez || 1;
      const u = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l)), d = Math.hypot(x - ax - ex * u, z - az - ez * u);
      if (d < best) { best = d; name = s.name; }
    }
    return waterName(name);
  }
}
