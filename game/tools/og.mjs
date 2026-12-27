// Makes public/og.jpg, the picture people see when they share the link: Harm and Trijn on the Grote Markt
// below the Martinitoren, staged in the game itself, with the logo in the sky.
// Usage: npm run build && node tools/og.mjs
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';
import fs from 'node:fs';

const executablePath = process.env.CHROMIUM ?? ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((f) => fs.existsSync(f));
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
const { logo } = await vite.ssrLoadModule('/src/ui/logo.ts'); await vite.close();
const server = await preview({ preview: { port: 4197, strictPort: true } });
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:4197/?stil&start&kwaliteit=high');
await page.waitForFunction(() => window.spel?.player, null, { timeout: 120000 });
const view = await page.evaluate(() => {
  const { ui, spots, player, follow, character, camera: cam, scene, frame, draw, renderer } = spel, all = Object.values(character.all);
  // On a line out from the foot of the tower: the two of them, and a few steps behind that the camera, low down.
  const tower = [384, -265], to = [318 - tower[0], -205 - tower[1]], out = (d) => to.map((v, i) => tower[i] + (v / Math.hypot(...to)) * d);
  const at = out(92), from = out(95);
  ui.put(spots[0]); frame(1 / 60);
  player.place(...at, Math.atan2(at[0] - from[0], at[1] - from[1])); follow.snap(player); for (let i = 0; i < 60; i++) frame(1 / 30);
  all.forEach((c, i) => { c.object.visible = true; c.object.position.x = i ? -0.85 : 0.85; c.object.rotation.y = i ? -0.12 : 0.12; });
  character.object.updateMatrixWorld(true);
  for (let i = 0; i < 50; i++) for (const c of all) c.update(1 / 30, player.state);
  character.object.traverse((o) => { if (o.name === 'adem') o.visible = false; });
  scene.getObjectByName('verhalenborden').visible = false;
  // The camera stays level and the picture is shifted up, so that the tower stands straight.
  cam.fov = 62; cam.position.set(from[0], player.pos.y + 0.45, from[1]); cam.lookAt(at[0], cam.position.y, at[1]);
  cam.setViewOffset(1200, 630, 0, -0.39 * 630, 1200, 630); cam.updateMatrixWorld();
  draw(1 / 60); draw(1 / 60); return renderer.domElement.toDataURL('image/jpeg', 0.95);
});
const font = fs.readFileSync('node_modules/@fontsource-variable/rethink-sans/files/rethink-sans-latin-wght-normal.woff2').toString('base64');
const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(`<style>@font-face{font-family:R;src:url(data:font/woff2;base64,${font});font-weight:400 800}
body{margin:0;width:1200px;height:630px;background:url(${view}) center/cover;font-family:R;color:#fff;position:relative}
svg{position:absolute;left:44px;top:40px;width:470px;filter:drop-shadow(0 3px 14px #0d174099)}.sporen path{stroke:#fff;stroke-width:3}.snee path{stroke:#fff;stroke-width:25}.groef path{stroke:#0f5b3c;stroke-width:3}
.scheuvels{font:700 60px R;letter-spacing:-.02em;fill:#fff}</style>${logo()}`);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: process.argv[2] ?? 'public/og.jpg', type: 'jpeg', quality: 84 });
await browser.close(); server.httpServer.close(); process.exit(0);
