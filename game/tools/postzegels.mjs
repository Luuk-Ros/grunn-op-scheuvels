// Photographs the places in src/ui/spots.ts for the stamps on the start screen, and the picture shown while loading.
// Usage: npm run build && node tools/postzegels.mjs [id | man | vrouw | fiets | start ...], then build again. Writes src/ui/plekken/.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import fs from 'node:fs';

const only = process.argv.slice(2), out = 'src/ui/plekken'; fs.mkdirSync(out, { recursive: true });
const executablePath = process.env.CHROMIUM ?? ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((f) => fs.existsSync(f));
const server = await preview({ preview: { port: 4198 } });
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 480 } });
await page.goto('http://localhost:4198/?stil&start&kwaliteit=high');
await page.waitForFunction(() => window.spel?.player, null, { timeout: 120000 });
const save = (name, url) => fs.writeFileSync(`${out}/${name}`, Buffer.from(url.split(',')[1], 'base64'));

for (const id of await page.evaluate(() => spel.spots.map((s) => s.id))) {
  if (only.length && !only.includes(id)) continue;
  await page.evaluate(async (id) => { const { spots, ui, player, streamer } = spel, s = spots.find((q) => q.id === id); ui.put(s); await streamer.ensureAt(...s.at); streamer.update(0, player.pos); await streamer.waitIdle(); }, id); // the city comes in parts
  save(`${id}.webp`, await page.evaluate((id) => {
    const { spots, ui, player, collision: c, camera: cam, frame, draw, scene, renderer } = spel, s = spots.find((q) => q.id === id), p = s.photo;
    ui.put(s); frame(1 / 60);
    const y = c.floor(p.from[0], p.from[2], 50).y; player.pos.set(p.from[0], y, p.from[2]); // shadows and lamps follow the player
    for (let i = 0; i < 3; i++) frame(1 / 60);
    const me = scene.children.find((o) => o.position.distanceTo(player.pos) < 0.5 && o.type !== 'Points'); if (me) me.visible = false;
    cam.fov = p.fov; cam.position.set(p.from[0], y + p.from[1], p.from[2]); cam.lookAt(...p.to); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); draw(1 / 60);
    const small = document.createElement('canvas'); small.width = 250; small.height = 300; small.getContext('2d').drawImage(renderer.domElement, 0, 0, 250, 300);
    if (me) me.visible = true;
    return small.toDataURL('image/webp', 0.82);
  }, id));
  console.log(id);
}
// Portraits of the two main characters, for the buttons that choose between them.
for (const who of await page.evaluate(() => Object.keys(spel.character.all))) {
  if (only.length && !only.includes(who)) continue;
  await page.setViewportSize({ width: 480, height: 480 });
  save(`${who}.webp`, await page.evaluate((who) => {
    const { ui, stalls: [s], player, character, frame, draw, camera: cam, renderer } = spel, was = ui.view, side = s.rot + 2.1; // in the light of a stall
    player.place(s.x + Math.sin(s.rot) * 2.1, s.z + Math.cos(s.rot) * 2.1, side);
    character.choose(who); for (let i = 0; i < 60; i++) frame(1 / 60); character.object.traverse((o) => { if (o.name === 'adem') o.visible = false; }); // no breath in front of the mouth
    const a = player.heading - 0.55, p = player.pos; cam.fov = 14; cam.position.set(p.x - Math.sin(a) * 2.1, p.y + 1.72, p.z - Math.cos(a) * 2.1); cam.lookAt(p.x, p.y + 1.66, p.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); draw(1 / 60); ui.view = was;
    const small = document.createElement('canvas'); small.width = small.height = 144; small.getContext('2d').drawImage(renderer.domElement, 0, 0, 144, 144);
    return small.toDataURL('image/webp', 0.85);
  }, who));
  console.log(who);
}
// The news on the start screen: Trijn on a bicycle in front of De Drie Gezusters.
if (!only.length || only.includes('fiets')) {
  await page.setViewportSize({ width: 1280, height: 800 });
  save('fiets.webp', await page.evaluate(() => {
    const { ui, player: pl, character, riddenBike, bikes, frame, draw, camera: cam, renderer, collision: c } = spel, was = ui.view, x = 350, z = -165, h = Math.atan2(20, 25);
    const e = bikes.all.find((q) => q.spot.kind === 'omafiets'); character.choose('vrouw'); ui.view = 'spel'; pl.place(x, z, h); bikes.mount(e, pl); riddenBike.setBike('omafiets', e.spot.seed);
    for (let i = 0; i < 50; i++) { pl.pos.set(x, c.floor(x, z, 50).y, z); pl.heading = h; pl.speed = 4; pl.vel.set(-Math.sin(h) * 4, -Math.cos(h) * 4); frame(1 / 60); }
    character.object.traverse((o) => { if (o.name === 'adem') o.visible = false; });
    const q = character.object.position, a = h + 0.7, right = [Math.cos(a), -Math.sin(a)]; // seen from in front; the pub comes in on the right
    cam.fov = 33; cam.position.set(q.x - Math.sin(a) * 5, q.y + 1.2, q.z - Math.cos(a) * 5); cam.lookAt(q.x - right[0] * 0.55, q.y + 1.16, q.z - right[1] * 0.55); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); draw(1 / 60);
    const small = document.createElement('canvas'); small.width = 640; small.height = 400; small.getContext('2d').drawImage(renderer.domElement, 0, 0, 640, 400);
    bikes.restoreActive(); pl.placeOnIce(-205, 60, 0); character.choose(ui.who); ui.view = was; frame(1 / 60);
    return small.toDataURL('image/webp', 0.84);
  }));
  console.log('fiets');
}
if (!only.length || only.includes('start')) {
  await page.setViewportSize({ width: 1600, height: 900 });
  save('start.jpg', await page.evaluate(() => { spel.ui.put(spel.spots[0]); for (let i = 0; i < 3; i++) spel.frame(1 / 60); spel.draw(1 / 60); return spel.renderer.domElement.toDataURL('image/jpeg', 0.72); }));
}
await browser.close(); server.httpServer.close(); process.exit(0);
