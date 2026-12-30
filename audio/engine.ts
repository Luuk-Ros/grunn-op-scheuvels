// The soundscape: turns what the player does and where they are into sound, on any audio context.
import { chime } from './bells';
import { MuseumMusic, type Indoors } from './museum';
import { babble, bikeBell, brown, clink, crunch, distantSkate, freewheel, iceCreak, knock, scrape, tick, underBridge, white, winterBird } from './synth';

export type BikeKind = 'omafiets' | 'stadsfiets' | 'bakfiets' | 'fatbike';

export interface SoundFrame {
  mode: 'skate' | 'walk' | 'bike'; bikeKind?: BikeKind;
  speed: number; turn: number; grounded: boolean; braking: boolean; pushing: boolean; climb: number | null;
  /** Where the player is, in local metres. */
  position: { x: number; z: number };
  /** For left and right; a THREE.Camera fits. */
  camera: { matrixWorld: { elements: ArrayLike<number> } };
  feet?: { leftDown: boolean; rightDown: boolean };
  /** What is under the player, as Collision.floor() reports it. */
  ground: 'ice' | 'ground' | 'deck' | 'ramp';
  /** A bridge deck overhead. */
  covered: boolean;
  /** In the museum; outside when absent. */
  indoors?: Indoors;
}

/** Local metres (x east, z south), taken from the streets and landmarks of the map. */
export const TOWER = { x: 384, z: -265 };
export const BELL_RANGE = 650;
const CENTRE = { x: 280, z: -100 };
const STATION = { x: 128, z: 624 };
const CROWDS = [
  { x: 355, z: -175, reach: 130, loud: 0.3, clinks: false }, // Grote Markt
  { x: 215, z: -55, reach: 110, loud: 0.25, clinks: false }, // Vismarkt
  { x: 392, z: -146, reach: 70, loud: 0.55, clinks: true }, // De Drie Gezusters
  { x: 530, z: -155, reach: 90, loud: 0.5, clinks: true }, // Poelestraat
  { x: 575, z: -65, reach: 60, loud: 0.45, clinks: true }, // Peperstraat
  { x: -48, z: -168, reach: 45, loud: 0.45, clinks: true }, // De Pintelier
  { x: 465, z: -215, reach: 85, loud: 0.25, clinks: false }, // Nieuwe Markt / Forum
  { x: -195, z: -15, reach: 65, loud: 0.25, clinks: true }, // A-Kerkhof / Hoge der A
  { x: 128, z: 624, reach: 110, loud: 0.3, clinks: false }, // Hoofdstation
  { x: 1900, z: 1250, reach: 180, loud: 0.28, clinks: false }, // Euroborg
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Soundscape {
  private readonly noise: AudioBuffer;
  private readonly samples: Record<'scrape' | 'tick' | 'crunch' | 'knock' | 'clink' | 'creak' | 'bird' | 'distantSkate' | 'freewheel' | 'bellBright' | 'bellDeep', AudioBuffer[]>;
  private readonly sfx: GainNode; private readonly outdoors: BiquadFilterNode; private readonly echo: GainNode;
  private readonly glide; private readonly rumble; private readonly carve; private readonly brake;
  private readonly bikeRoll; private readonly bikeRollGrit; private readonly bikeBrake; private readonly ebikeHum: { osc: OscillatorNode; filter: BiquadFilterNode; gain: GainNode };
  private readonly wind; private readonly rush; private readonly city;
  private readonly crowds: ((typeof CROWDS)[number] & { pan: StereoPannerNode; filter: BiquadFilterNode; gain: GainNode })[];
  /** The voices in the pub, right around you. */ private readonly pub: GainNode;
  /** Resolves when the voices of the crowds have been made. */
  readonly ready: Promise<void>;
  private readonly bells: { in: GainNode; filter: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode };
  private readonly bikeBellSlap: GainNode;
  private was = { left: true, right: true, grounded: true, climb: false, bikeBraking: false };
  private last = { left: -1, right: -1 };
  /** Made when the player first enters the museum. */
  music: MuseumMusic | null = null;
  private t = 0; private walked = 0; private lastStep = -1; private onFoot = 0; private lastCrunch: AudioBuffer | null = null; private nextClink = 0; private nextBike = 8;
  private nextCreak = 6; private nextBird = 10; private nextSkater = 5; private nextFreewheel = 0;

  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode = ctx.destination) {
    this.noise = white(ctx);
    const dark = brown(ctx), many = (n: number, make: (c: BaseAudioContext) => AudioBuffer) => Array.from({ length: n }, () => make(ctx));
    this.samples = {
      scrape: many(4, scrape), tick: many(3, tick), crunch: many(12, crunch), knock: many(4, knock), clink: many(6, clink),
      creak: many(4, iceCreak), bird: many(4, winterBird), distantSkate: many(4, distantSkate),
      freewheel: many(6, freewheel), bellBright: many(2, (c) => bikeBell(c, false)), bellDeep: many(2, (c) => bikeBell(c, true)),
    };

    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12; limit.ratio.value = 6; limit.connect(out);
    const reverb = ctx.createConvolver(); reverb.buffer = underBridge(ctx); reverb.connect(limit);
    this.echo = this.gain(0, reverb);
    this.sfx = this.gain(1, limit); this.sfx.connect(this.echo);
    // Everything from further away, muffled while under a bridge.
    this.outdoors = this.filter('lowpass', 16000, 0.5, limit);

    this.glide = this.bed(this.noise, 'bandpass', 3000, 0.8, this.sfx);
    this.rumble = this.bed(dark, 'lowpass', 260, 0.7, this.sfx);
    this.carve = this.bed(this.noise, 'bandpass', 5200, 2, this.sfx);
    this.brake = this.bed(this.noise, 'bandpass', 4200, 0.7, this.sfx);
    // Ice shavings spray in bursts.
    const chop = ctx.createOscillator(), depth = ctx.createGain(); chop.type = 'sawtooth'; chop.frequency.value = 27; depth.gain.value = 1100;
    chop.connect(depth).connect(this.brake.filter.frequency); chop.start();

    // Bicycle beds: rubber tire roll on winter pavement/snow, muffled skid brake, and soft e-bike hub motor whirr.
    this.bikeRoll = this.bed(dark, 'bandpass', 280, 0.7, this.sfx, 3.1);
    this.bikeRollGrit = this.bed(this.noise, 'bandpass', 900, 0.85, this.sfx, 1.7);
    this.bikeBrake = this.bed(this.noise, 'bandpass', 780, 0.85, this.sfx, 4.3);
    const humGain = this.gain(0, this.sfx), humFilter = this.filter('lowpass', 380, 1.2, humGain);
    const humOsc = ctx.createOscillator(); humOsc.type = 'triangle'; humOsc.frequency.value = 140;
    humOsc.connect(humFilter); humOsc.start();
    this.ebikeHum = { osc: humOsc, filter: humFilter, gain: humGain };

    // Subtle mild slap reflection for the rider's own bicycle bell.
    const bellDelay = ctx.createDelay(0.4), bellWet = this.gain(0.14, this.outdoors);
    bellDelay.delayTime.value = 0.085; bellDelay.connect(this.filter('lowpass', 3400, 0.6, bellWet));
    this.bikeBellSlap = this.gain(1, bellDelay);

    this.wind = this.bed(dark, 'lowpass', 420, 1.2, this.outdoors);
    this.rush = this.bed(this.noise, 'bandpass', 700, 0.5, this.outdoors);
    this.city = this.bed(dark, 'lowpass', 150, 0.5, this.outdoors);

    const crowds = CROWDS.map((c) => {
      const pan = this.pan(this.outdoors), filter = this.filter('lowpass', 2500, 0.5, pan), gain = this.gain(0, filter);
      return { ...c, pan, filter, gain };
    });
    this.crowds = crowds; const pub = (this.pub = this.gain(0, this.filter('lowpass', 3800, 0.4, this.sfx)));
    // Two recordings of different length under every crowd: together they do not come round for minutes.
    this.ready = (async () => {
      for (const seconds of [23, 31]) {
        const talk = await babble(ctx, seconds);
        { const s = ctx.createBufferSource(); s.buffer = talk; s.loop = true; s.playbackRate.value = seconds > 25 ? 0.94 : 1.03; s.connect(pub); s.start(0, seconds / 3); }
        crowds.forEach((c, i) => {
          const s = ctx.createBufferSource(); s.buffer = talk; s.loop = true; s.connect(c.gain); s.start(0, (i * 5.3) % seconds);
        });
      }
    })();

    const pan = this.pan(this.outdoors), gain = this.gain(0.5, pan), filter = this.filter('lowpass', 6000, 0.3, gain), bin = this.gain(1, filter);
    // A little of the bells always bounces off the houses.
    const slap = ctx.createDelay(1), back = this.gain(0.22, filter); slap.delayTime.value = 0.31; bin.connect(slap).connect(back);
    this.bells = { in: bin, filter, gain, pan };
  }

  /** Ring the bells now; returns the seconds it takes. */
  ring(quarter = 0, hours = 0) { return chime(this.ctx, this.bells.in, this.ctx.currentTime + 0.05, quarter, hours); }

  /** Ring the player's bicycle bell with mild stereo presence and reverb. */
  ringBell(kind?: BikeKind) {
    const key = kind === 'bakfiets' ? 'bellDeep' : 'bellBright';
    const pan = kind === 'bakfiets' ? -0.07 : 0.08;
    const rate = 0.97 + Math.random() * 0.06;
    this.play(key, kind === 'bakfiets' ? 0.25 : 0.22, rate, pan, this.sfx);
    this.play(key, 0.08, rate, -pan * 2, this.bikeBellSlap);
  }

  /** Silence everything the player makes, for when the game stops sending frames. */
  still() {
    this.music?.update(null);
    for (const b of [this.glide, this.rumble, this.carve, this.brake, this.bikeRoll, this.bikeRollGrit, this.bikeBrake, this.ebikeHum, this.rush]) {
      this.to(b.gain.gain, 0, 0.1);
    }
  }

  update(dt: number, f: SoundFrame) {
    this.t += dt;
    const v = f.speed, fast = clamp(v / 9);
    const skating = f.mode === 'skate' && f.grounded && f.climb === null;
    const biking = f.mode === 'bike' && f.grounded && f.climb === null;
    const fat = f.bikeKind === 'fatbike', electric = f.bikeKind === 'bakfiets' || fat;

    this.to(this.glide.gain.gain, skating ? 0.05 * Math.pow(fast, 1.3) : 0);
    this.to(this.glide.filter.frequency, 2200 + 190 * v);
    this.to(this.rumble.gain.gain, skating ? 0.13 * fast : 0);
    this.to(this.carve.gain.gain, skating ? 0.09 * clamp(Math.abs(f.turn) / 1.8) * fast : 0);
    this.to(this.brake.gain.gain, skating && f.braking ? 0.3 * clamp(v / 7) : 0, 0.05);

    // Continuous winter tire roll: deeper and wider rumble for fatbike knobby tires.
    const bikeFast = clamp(v / 10);
    this.to(this.bikeRoll.gain.gain, biking && v > 0.2 ? (fat ? 0.19 : 0.12) * Math.pow(bikeFast, 0.9) : 0, 0.09);
    this.to(this.bikeRoll.filter.frequency, fat ? 165 + 20 * v : 280 + 28 * v, 0.1);
    this.to(this.bikeRoll.filter.Q, fat ? 0.5 : 0.72, 0.1);
    const gritScale = f.ground === 'ice' ? 0.35 : 1;
    this.to(this.bikeRollGrit.gain.gain, biking && v > 0.35 ? (fat ? 0.052 : 0.042) * bikeFast * gritScale : 0, 0.09);
    this.to(this.bikeRollGrit.filter.frequency, fat ? 520 + 40 * v : 850 + 65 * v, 0.1);

    // Gentle electric hub motor whirr when pedaling bakfiets or fatbike.
    const humOn = biking && f.pushing && electric && v > 0.3;
    const humFreq = f.bikeKind === 'bakfiets' ? 115 + v * 22 : 145 + v * 28;
    this.to(this.ebikeHum.gain.gain, humOn ? 0.024 * clamp(v / 6.5) : 0, 0.14);
    this.to(this.ebikeHum.osc.frequency, humFreq, 0.12);
    this.to(this.ebikeHum.filter.frequency, humFreq * 2.6, 0.12);

    // Muffled tire brake crunch/skid on winter pavement or snow.
    const bikeBraking = biking && f.braking && v > 1.5;
    this.to(this.bikeBrake.gain.gain, bikeBraking ? 0.16 * clamp((v - 1.2) / 6) : 0, 0.05);
    this.to(this.bikeBrake.filter.frequency, 620 + v * 55, 0.06);
    if (bikeBraking && !this.was.bikeBraking) this.play('crunch', 0.12 * clamp(v / 7), 0.72 + Math.random() * 0.16, Math.random() * 0.16 - 0.08);
    this.was.bikeBraking = bikeBraking;

    // Subtle metallic freewheel clicks while coasting.
    if (biking && !f.pushing && v > 1.8 && this.t >= this.nextFreewheel) {
      const interval = clamp(0.16 / Math.max(0.7, v / 4), 0.042, 0.14);
      this.nextFreewheel = this.t + interval * (0.94 + Math.random() * 0.12);
      this.play('freewheel', 0.036 * clamp(v / 8), (fat ? 0.86 : 1) * (0.94 + Math.random() * 0.12), 0.06);
    }

    const urban = clamp(1 - Math.hypot(f.position.x - CENTRE.x, f.position.z - CENTRE.z) / 950);
    const station = clamp(1 - Math.hypot(f.position.x - STATION.x, f.position.z - STATION.z) / 180);
    const open = (f.ground === 'ice' ? 0.3 : 0) + (1 - urban) * 0.3;
    const gust = clamp(0.5 + 0.35 * Math.sin(this.t * 0.23) + 0.25 * Math.sin(this.t * 0.61 + 2));
    this.to(this.wind.gain.gain, (0.035 + 0.065 * gust) * (1 + open * 0.35), 0.4);
    this.to(this.wind.filter.frequency, 260 + 420 * gust, 0.4);
    this.to(this.rush.gain.gain, 0.09 * clamp(v / 11) ** 2);
    this.to(this.rush.filter.frequency, 500 + 80 * v);
    this.to(this.city.gain.gain, 0.025 + 0.075 * urban + 0.03 * station, 1);
    this.to(this.city.filter.frequency, 150 + 80 * station, 1);

    this.to(this.echo.gain, f.indoors ? 0.2 : f.covered ? 0.55 : 0, 0.12);
    this.to(this.outdoors.frequency, f.indoors ? 40 : f.covered ? 1400 : 16000, 0.2);
    // The pub has no music, only voices and glasses; the museum has its own.
    const hall = f.indoors?.hall, pub = hall === 'kroeg'; this.to(this.pub.gain, pub ? 0.42 : 0, pub ? 0.5 : 0.2);
    if (pub && this.t > this.nextClink) { this.nextClink = this.t + 0.8 + Math.random() * 3.2; const side = Math.random() * 1.4 - 0.7, n = Math.random() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) this.play('clink', 0.03 + Math.random() * 0.05, 0.8 + Math.random() * 0.4, side, this.sfx, i * 0.14); }
    if (hall && hall !== 'kroeg') this.music ??= new MuseumMusic(this.ctx, this.out);
    this.music?.update(f.indoors && hall && hall !== 'kroeg' ? { hall, cheer: f.indoors.cheer } : null);

    // How long the walking has gone on: the steps fade into the background, and come back after a rest.
    this.onFoot = clamp(f.mode === 'walk' && v > 0.5 ? this.onFoot + dt : this.onFoot - dt * 4, 0, 14);
    this.feet(dt, f);
    this.surroundings(f);
  }

  private feet(dt: number, f: SoundFrame) {
    const w = this.was, climbing = f.climb !== null, feet = f.feet;
    const down = { left: feet ? feet.leftDown : w.left, right: feet ? feet.rightDown : w.right };
    if (f.mode === 'bike') {
      w.left = down.left; w.right = down.right; w.grounded = f.grounded; w.climb = climbing;
      return;
    }
    if (climbing !== w.climb) { this.land(f, 0.7); w.climb = climbing; }
    else if (!climbing) {
      if (f.grounded && !w.grounded) this.land(f, 1);
      else if (!f.grounded && w.grounded && f.mode === 'skate') this.play('scrape', 0.2, 1.3);
      else if (f.grounded) for (const side of ['left', 'right'] as const) {
        if (down[side] === w[side] || f.speed < 0.25 || this.t - this.last[side] < 0.18) continue;
        this.last[side] = this.t;
        if (f.mode === 'walk') { if (down[side]) this.stride(f, side); }
        else if (down[side]) this.play('tick', 0.09, 1);
        else if (f.pushing) this.play('scrape', 0.14 + 0.1 * clamp(f.speed / 9), 0.85 + 0.03 * f.speed);
      }
      // Without a character that reports its feet, count the distance instead.
      if (!feet && f.mode === 'walk' && f.grounded) { this.walked += f.speed * dt; if (this.walked > 0.9) { this.walked = 0; this.stride(f, 'left'); } }
    }
    w.left = down.left; w.right = down.right; w.grounded = f.grounded;
  }

  /** A step while walking or running: never more than about three a second, one foot softer than the other. */
  private stride(f: SoundFrame, side: 'left' | 'right') {
    if (this.t - this.lastStep < 0.3) return;
    this.lastStep = this.t;
    const settled = 1 - 0.55 * clamp((this.onFoot - 3) / 9);
    this.step(f, (f.speed > 3 ? 0.17 : 0.15) * (side === 'left' ? 1 : 0.7) * (0.7 + Math.random() * 0.6) * settled);
  }
  private step(f: SoundFrame, loud: number) {
    if (f.indoors) return f.indoors.hall === 'sterren' ? this.play('tick', loud * 0.6, 1.5) : this.play('knock', loud * 0.35, 1.5 + Math.random() * 0.25);
    if (f.ground === 'ramp') this.play('knock', loud * 1.2, 0.9 + Math.random() * 0.2);
    else this.play('crunch', f.ground === 'deck' ? loud * 0.7 : loud, 0.82 + Math.random() * 0.36, Math.random() * 0.24 - 0.12);
  }
  private land(f: SoundFrame, loud: number) {
    if (f.ground === 'ice') { this.play('tick', 0.3 * loud, 0.7); this.play('scrape', 0.18 * loud, 0.8); return; }
    this.step(f, 0.24 * loud);
  }

  private surroundings(f: SoundFrame) {
    const e = f.camera.matrixWorld.elements, rx = e[0], rz = e[2], { x, z } = f.position;
    const from = (p: { x: number; z: number }) => {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      return { d, pan: d < 1 ? 0 : clamp(((dx * rx + dz * rz) / d) * Math.min(1, d / 20), -1, 1) * 0.8 };
    };
    for (const c of this.crowds) {
      const { d, pan } = from(c), near = clamp(1 - d / c.reach) ** 2;
      this.to(c.gain.gain, c.loud * 0.7 * near, 0.3); this.to(c.pan.pan, pan); this.to(c.filter.frequency, 700 + 2800 * near, 0.3);
      if (c.clinks && near > 0.2 && this.t > this.nextClink) { this.nextClink = this.t + 2.5 + Math.random() * 8; this.play('clink', 0.045 * near, 0.85 + Math.random() * 0.3, pan, this.outdoors); }
    }

    const tower = from(TOWER);
    const bellEdge = clamp(1 - (tower.d - 420) / (BELL_RANGE - 420));
    const far = (1 / (1 + (tower.d / 180) ** 2)) * bellEdge * bellEdge;
    this.to(this.bells.gain.gain, far, 0.5);
    this.to(this.bells.filter.frequency, 500 + 6900 * far, 0.5);
    this.to(this.bells.pan.pan, tower.pan, 0.2);

    const urban = clamp(1 - Math.hypot(x - CENTRE.x, z - CENTRE.z) / 950);
    // Now and then a bicycle bell a few streets away; this is Groningen.
    if (urban > 0.25 && this.t > this.nextBike) {
      this.nextBike = this.t + 18 + Math.random() * 35;
      const side = Math.random() * 1.6 - 0.8;
      for (let i = 0; i < 2; i++) this.play('clink', 0.035, 0.75, side, this.outdoors, i * 0.17);
    }
    if (f.ground === 'ice' && !f.indoors && this.t > this.nextCreak) {
      this.nextCreak = this.t + 9 + Math.random() * 13;
      this.play('creak', 0.045 + Math.random() * 0.025, 0.85 + Math.random() * 0.3, Math.random() * 1.4 - 0.7, this.outdoors);
    }
    if (!f.indoors && this.t > this.nextBird) {
      this.nextBird = this.t + 12 + Math.random() * 16;
      this.play('bird', 0.03 + Math.random() * 0.02, 0.88 + Math.random() * 0.24, Math.random() * 1.6 - 0.8, this.outdoors);
    }
    if (f.ground === 'ice' && !f.indoors && this.t > this.nextSkater) {
      this.nextSkater = this.t + 7 + Math.random() * 11;
      this.play('distantSkate', 0.035 + Math.random() * 0.02, 0.85 + Math.random() * 0.3, Math.random() * 1.5 - 0.75, this.outdoors);
    }
  }

  private play(name: keyof Soundscape['samples'], loud: number, rate: number, pan = 0, out: AudioNode = this.sfx, delay = 0) {
    const list = this.samples[name], s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    let pick = Math.floor(Math.random() * list.length);
    // The same footstep twice in a row is what the ear catches first.
    if (name === 'crunch') { if (list[pick] === this.lastCrunch) pick = (pick + 1) % list.length; this.lastCrunch = list[pick]; }
    s.buffer = list[pick]; s.playbackRate.value = rate; g.gain.value = loud;
    let last: AudioNode = s.connect(g);
    if (pan) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; last = last.connect(p); }
    last.connect(out); s.start(this.ctx.currentTime + delay);
  }
  private to(p: AudioParam, value: number, smooth = 0.08) { p.setTargetAtTime(value, this.ctx.currentTime, smooth); }
  private gain(v: number, out: AudioNode) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(out); return g; }
  private pan(out: AudioNode) { const p = this.ctx.createStereoPanner(); p.connect(out); return p; }
  private filter(type: BiquadFilterType, freq: number, q: number, out: AudioNode) {
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(out); return f;
  }
  /** A looping sound that is always running and only changes in volume. */
  private bed(buffer: AudioBuffer, type: BiquadFilterType, freq: number, q: number, out: AudioNode, offset = 0, rate = 1) {
    const s = this.ctx.createBufferSource(), gain = this.gain(0, out), filter = this.filter(type, freq, q, gain);
    s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.connect(filter); s.start(0, offset);
    return { filter, gain };
  }
}
