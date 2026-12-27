// node tools/shot.mjs <pagina> <uit.jpg> [query] [seconden=2] [WxH=1280x720]
// Zet de dev-server aan (npm run dev) of geef BASE mee. Zonder videokaart duurt een beeld enkele seconden.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const [page = 'index', out = 'shots/out.jpg', query = '', secs = '2', size = '1280x720'] = process.argv.slice(2); const [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } }); p.setDefaultTimeout(240000);
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 600)));
await p.goto(`${process.env.BASE ?? 'http://localhost:5180'}/${page}.html?shot=1&${query}`); await p.waitForFunction(() => window.ready);
const d = await p.evaluate((n) => { for (let i = 0; i < n - 1; i++) step(1 / 30, false); const t = performance.now(); step(1 / 30, true); return document.querySelector('canvas').toDataURL('image/jpeg', 0.92); }, Math.round(+secs * 30));
writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); await b.close(); console.log('ok', out);
