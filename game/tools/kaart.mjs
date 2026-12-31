// Writes public/world/kaart.json, the ground layers of the 2D map, and adressen.json for the address search. Buildings, water and streets come from world.json.
// Usage: node tools/kaart.mjs (npm run bake does this too)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const input = path.join(root, '../data/out'), output = path.join(root, 'public/world');
const read = (name) => { const f = path.join(input, `${name}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; };

/** A ring as decimetres: the first point, then the steps from point to point. */
const pack = (ring) => { let px = 0, pz = 0; return ring.flatMap(([x, z]) => { const a = Math.round(x * 10), b = Math.round(z * 10), d = [a - px, b - pz]; px = a; pz = b; return d; }); };
const layerOf = { road: 'road', cycle: 'road', motorway: 'road', square: 'square', grass: 'grass', rail: 'rail', 'ice-far': 'far' };
const layers = {};
for (const s of read('surfaces')) { const l = layerOf[s.kind]; if (l) (layers[l] ??= []).push([s.outer, ...(s.holes ?? [])].map(pack)); }

fs.mkdirSync(output, { recursive: true });
const text = JSON.stringify(layers);
fs.writeFileSync(path.join(output, 'kaart.json'), text);
const addresses = fs.existsSync(path.join(input, 'addresses.json')) ? read('addresses') : {};
// Houses well outside the open part of the city cannot be visited, so the search leaves them out.
const { limits } = JSON.parse(fs.readFileSync(path.join(output, 'world.json'), 'utf8'));
const outside = (x, z) => {
  let inside = !limits.length, d = Infinity;
  for (let i = 0; i < limits.length; i += 4) {
    const [ax, az, bx, bz] = limits.slice(i, i + 4), ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    if (az > z !== bz > z && x < (ex * (z - az)) / ez + ax) inside = !inside;
  }
  return inside ? 0 : d;
};
for (const [street, rows] of Object.entries(addresses)) { const kept = rows.filter(([, , x, z]) => outside(x, z) < 20); if (kept.length) addresses[street] = kept; else delete addresses[street]; }
fs.writeFileSync(path.join(output, 'adressen.json'), JSON.stringify(addresses));
console.log(`kaart.json ${(text.length / 1024).toFixed(0)} kB, ${Object.keys(addresses).length} straten met adressen`);
