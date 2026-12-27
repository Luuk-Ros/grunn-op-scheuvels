// The test bot: walks and skates the whole map by itself and reports where it goes wrong.
// Usage: npm run bake && npm run build && npm run bot [-- --cel 2 --minuten 180 --uit bot-rapport]
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import fs from 'node:fs';
import { explore } from './bot/explore.js';
import { roam } from './bot/roam.js';
import { look } from './bot/look.js';
import { map } from './bot/map.js';

const arg = (name, d) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : d);
const cell = Number(arg('cel', 2)), minutes = Number(arg('minuten', 180)), dir = arg('uit', 'bot-rapport');
const executablePath = process.env.CHROMIUM ?? ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((f) => fs.existsSync(f));
const server = await preview({ preview: { port: 4198 } });
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(0);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:4198/?stil&kwaliteit=low');
await page.waitForFunction(() => window.spel?.player, null, { timeout: 120000 });

let t = Date.now(); const time = (what) => { console.log(`${what} (${((Date.now() - t) / 1000).toFixed(0)} s)`); t = Date.now(); };
const grid = await page.evaluate(explore, { cell }); time(`verkend: ${grid.count} plekken (${grid.ice} op het ijs), ${grid.hops} keer de kade op of af`);
const seen = await page.evaluate(look); time(`beeld vergeleken met ${seen.meshes} modellen`);
const trip = await page.evaluate(roam, { minutes, seed: 7 }); time(`rondgezworven: ${trip.minutes} speelminuten, ${trip.km.toFixed(0)} km, ${trip.trips} ritten`);

// ---- gather everything into numbered spots
const found = [];
const model = (name) => name.replace(/ -?\d+_-?\d+$/, '').replace(/[:-](trim|snow|brick|window-lit|stone|wood|metal|glass)$/, '');
const add = (type, serious, x, z, info, from) => found.push({ type, serious, x, z, info, from });
for (const s of trip.stuck) add('vastgelopen tijdens rondrijden', true, s.x, s.z, `${s.mode === 'skate' ? 'op het ijs' : 'te voet'}, op weg naar (${s.towards.map((v) => v.toFixed(1))}), kijkrichting h=${s.heading.toFixed(2)}, raakt: ${s.hits.join(', ') || 'niets'}`, [s.x, s.z]);
for (const [x, z, y, mode] of grid.traps) add('val: geen weg terug', true, x, z, `${mode === 'skate' ? 'op het ijs' : 'te voet'}, hoogte ${y.toFixed(1)}`);
const names = { 'in-gebouw': 'loopt door een gebouw of object', 'onder-muur': 'loopt onder een muur door het gebouw in', 'door-de-vloer': 'door de vloer gezakt', 'van-de-kaart': 'van de kaart af', 'over-de-rand': 'komt voorbij de afgesloten rand', val: 'valt ergens vanaf' };
for (const e of grid.events) add(names[e.type], true, e.x, e.z, e.info ?? '', e.from);
for (const s of seen.through) add(`zichtbaar model door het lijf: ${model(s.what)}`, false, s.x, s.z, `hoogte ${s.y.toFixed(1)}`);
for (const s of seen.floating) add('zweeft: geen zichtbare grond onder de voeten', false, s.x, s.z, s.gap ? `${s.gap.toFixed(1)} m boven de grond` : 'niets eronder');
for (const s of seen.sunk) add(`voeten zakken weg in: ${model(s.what)}`, false, s.x, s.z, `${s.gap.toFixed(1)} m diep`);
for (const [x, z, name] of grid.deadStreets) add('straat niet bereikbaar', false, x, z, name);
for (const m of grid.missed) if (m.ice) add('ijs niet bereikbaar', false, m.x, m.z, '');

// Neighbouring hits of the same kind are one spot.
const spots = [], buckets = new Map();
for (const f of found) {
  const i = Math.floor(f.x / 15), j = Math.floor(f.z / 15); let s = null;
  for (let a = -1; a <= 1 && !s; a++) for (let b = -1; b <= 1 && !s; b++) s = (buckets.get(`${f.type}|${i + a},${j + b}`) ?? []).find((s) => s.members.some((m) => Math.hypot(m.x - f.x, m.z - f.z) < (/^(zichtbaar|voeten)/.test(f.type) ? 15 : 6)));
  if (!s) spots.push((s = { ...f, members: [] }));
  s.members.push(f);
  const k = `${f.type}|${i},${j}`, l = buckets.get(k) ?? []; if (!l.includes(s)) l.push(s); buckets.set(k, l);
}
spots.sort((a, b) => b.serious - a.serious || b.members.length - a.members.length);
// Say where it is in words: the street if the map has one there, else the closest landmark, bridge or water.
const places = await page.evaluate((at) => at.map(([x, z]) => {
  let best = 'onbekend', d = Infinity;
  const near = (name, e) => { if (name && e < d) { d = e; best = name; } };
  for (const s of spel.data.streets) for (let k = 1; k < s.line.length; k++) {
    const [ax, az] = s.line[k - 1], [bx, bz] = s.line[k], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    near(s.name, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  if (d < 30) return best;
  for (const l of spel.landmarks) near(l.name, Math.hypot(x - l.position[0], z - l.position[2]));
  for (const k of spel.data.decks) for (const p of k.outer) near(k.name, Math.hypot(x - p[0], z - p[1]));
  for (const w of spel.data.waterNames ?? []) for (const p of w.outer) near(w.name, Math.hypot(x - p[0], z - p[1]));
  return `bij ${best}`;
}), spots.map((s) => [s.x, s.z]));
spots.forEach((s, i) => {
  s.nr = i + 1; s.place = places[i];
  const from = s.from ?? [s.x, s.z - 2], h = Math.atan2(-(s.x - from[0]), -(s.z - from[1]));
  s.repro = `?x=${from[0].toFixed(1)}&z=${from[1].toFixed(1)}&h=${h.toFixed(2)}`;
});

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(`${dir}/kaart.png`, Buffer.from(await page.evaluate(map, { spots: spots.map(({ x, z, nr, serious }) => ({ x, z, nr, serious })), scale: 1.6 }), 'base64'));
const types = {}; for (const s of spots) types[s.type] = (types[s.type] ?? 0) + 1;
const summary = { straten: grid.streets, plekken: grid.count, opHetIjs: grid.ice, kadeOpOfAf: grid.hops, speelminuten: minutes, km: Math.round(trip.km), evenVastMaarLosgekomen: trip.snags, problemen: types, browserfouten: errors };
fs.writeFileSync(`${dir}/rapport.json`, JSON.stringify({ summary, spots: spots.map(({ members, ...s }) => ({ ...s, count: members.length })) }, null, 1));
fs.writeFileSync(`${dir}/rapport.md`, [
  '# Testbot', '', `${grid.count} plekken verkend (${grid.ice} op het ijs), ${Math.round(trip.km)} km rondgezworven. Nummers staan op kaart.png.`, '',
  'Nadoen: open het spel met het stukje achter `?` in het adres en druk vooruit. Op een brugdek zet `?x=` je onder de brug; loop er dan vanaf de kade heen.', '',
  '| nr | probleem | waar | x | z | treffers | nadoen | details |', '|---|---|---|---|---|---|---|---|',
  ...spots.map((s) => `| ${s.nr} | ${s.type} | ${s.place} | ${s.x.toFixed(1)} | ${s.z.toFixed(1)} | ${s.members.length} | \`${s.repro}\` | ${s.info} |`),
].join('\n') + '\n');
console.log(JSON.stringify(summary, null, 1));
time(`rapport in ${dir}/ (${spots.length} plekken)`);
await browser.close(); await server.close();
