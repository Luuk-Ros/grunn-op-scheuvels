// Renders a listening demo without a screen: node audio/tools/demo.mjs [out.wav]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const need = createRequire(root + 'game/package.json');
const { createServer } = await import(need.resolve('vite'));
const { chromium } = need('playwright-core');
const server = await createServer({ root, configFile: false, cacheDir: root + 'game/node_modules/.vite', logLevel: 'error', server: { port: 4207 }, optimizeDeps: { noDiscovery: true } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('**/demo-page', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
await page.goto('http://localhost:4207/demo-page');

const out = await page.evaluate(async () => {
  const { Soundscape } = await import('/audio/engine.ts');
  const rate = 32000, step = 1024 / rate;
  // [name, seconds, where, state]
  const parts = [
    ['glijden en afzetten', 9, [-205, 60], { mode: 'skate', speed: 6, pushing: true, ground: 'ice' }],
    ['bochten', 3, [-205, 60], { mode: 'skate', speed: 7, turn: 1.6, ground: 'ice' }],
    ['remmen', 2, [-205, 60], { mode: 'skate', speed: 6, braking: true, ground: 'ice' }],
    ['onder een brug', 5, [-205, 60], { mode: 'skate', speed: 5, pushing: true, ground: 'ice', covered: true }],
    ['kluunplek', 4, [-205, 60], { mode: 'walk', speed: 1.6, ground: 'ramp' }],
    ['door de sneeuw', 6, [120, -20], { mode: 'walk', speed: 2.1, ground: 'ground' }],
    ['Grote Markt', 5, [345, -175], { mode: 'walk', speed: 0, ground: 'ground' }],
    ['Poelestraat', 6, [530, -150], { mode: 'walk', speed: 0, ground: 'ground' }],
    ['Peperstraat', 4, [570, -65], { mode: 'walk', speed: 0, ground: 'ground' }],
    ['Martinitoren', 14, [384, -230], { mode: 'walk', speed: 0, ground: 'ground' }],
  ];
  const total = parts.reduce((s, p) => s + p[1], 0), ctx = new OfflineAudioContext(2, Math.ceil(total * rate), rate);
  const scape = new Soundscape(ctx);
  await scape.ready;
  const camera = { matrixWorld: { elements: [1, 0, 0, 0] } };
  const frames = [], marks = [];
  let start = 0;
  for (const [name, secs, [x, z], s] of parts) {
    marks.push([name, start, secs]);
    for (let t = start; t < start + secs - 1e-6; t += step) frames.push({ name, t: t - start, x, z, s });
    start += secs;
  }
  let i = 0, rang = false, cadence = 0;
  const tick = () => {
    const f = frames[i++]; if (!f) return;
    cadence = Math.floor(f.t / (f.s.mode === 'skate' ? 0.55 : 0.42)) % 2;
    scape.update(step, { turn: 0, grounded: true, braking: false, pushing: false, climb: null, covered: false, ...f.s,
      position: { x: f.x, z: f.z }, camera, feet: { leftDown: cadence === 0 || f.s.speed === 0, rightDown: cadence === 1 || f.s.speed === 0 } });
    if (f.name === 'Martinitoren' && !rang) { rang = true; scape.ring(2); }
  };
  for (let k = 1; k * step < total - step; k++) ctx.suspend(k * step).then(() => { tick(); ctx.resume(); });
  tick();
  const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1);
  const stats = marks.map(([name, from, secs]) => {
    let sum = 0, peak = 0, bad = 0; const a = Math.floor(from * rate), n = Math.floor(secs * rate);
    for (let j = a; j < a + n; j++) { const v = l[j]; if (!Number.isFinite(v)) bad++; sum += v * v; peak = Math.max(peak, Math.abs(v), Math.abs(r[j])); }
    return { name, rms: Math.sqrt(sum / n), peak, bad };
  });
  const pcm = new Int16Array(l.length * 2);
  for (let j = 0; j < l.length; j++) { pcm[2 * j] = Math.max(-1, Math.min(1, l[j])) * 32767; pcm[2 * j + 1] = Math.max(-1, Math.min(1, r[j])) * 32767; }
  let text = ''; const bytes = new Uint8Array(pcm.buffer);
  for (let j = 0; j < bytes.length; j += 32768) text += String.fromCharCode(...bytes.subarray(j, j + 32768));
  return { rate, stats, marks, pcm: btoa(text) };
});

const data = Buffer.from(out.pcm, 'base64'), head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(out.rate, 24); head.writeUInt32LE(out.rate * 4, 28);
head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.concat([head, data]));

let failed = errors.length;
for (const [k, s] of out.stats.entries()) {
  const ok = !s.bad && s.rms > 0.005 && s.peak < 0.99; if (!ok) failed++;
  console.log(`${ok ? 'goed' : 'FOUT'}  ${String(out.marks[k][1]).padStart(3)} s  ${s.name.padEnd(22)} rms ${s.rms.toFixed(3)}  piek ${s.peak.toFixed(2)}`);
}
if (errors.length) console.log(errors);
await browser.close(); await server.close();
process.exit(failed ? 1 : 0);
