// Takes pictures of the built game from fixed viewpoints, to compare the look before and after a change.
// Usage: node tools/beeld.mjs folder [--q high] [--t schemer] [--only a,b] [--size 1280x720] [--dist dist] [--port 4210]
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import fs from 'node:fs';

const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const out = process.argv[2], q = arg('q', 'high'), only = arg('only', '')?.split(',').filter(Boolean), [w, h] = arg('size', '1280x720').split('x').map(Number), port = Number(arg('port', 4210));
/** Free camera: from, to, angle of view; or a place for the player: at, looking to. */
const views = {
  start: { start: 'hoge-der-a' }, 'start-ui': { start: 'hoge-der-a', ui: true },
  'hoge-der-a': { at: [-207, 18], to: [-213, -45] }, noorderhaven: { at: [-300, -300], to: [-240, -345] }, schuitendiep: { at: [660, -240], to: [700, -150] },
  museum: { at: [150, 566], to: [255, 525] }, station: { at: [128, 624], to: [123, 670] }, aakerk: { at: [-56, 80], to: [0, 63] }, vismarkt: { at: [150, -15], to: [65, 36] },
  pintelier: { at: [-50.5, -181.3], to: [-52.2, -174.9] }, academie: { at: [20, -215], to: [50, -255] }, martinitoren: { at: [318, -205], to: [384, -265] }, gezusters: { at: [362, -178], to: [380, -143] }, forum: { at: [440, -215], to: [520, -225] },
  // De Pintelier and the Uurwerkersplein: the gable from the lane, the terrace, the square seen from both ends.
  'pintelier-gevel': { away: true, cam: [-25, 6.2, -171], see: [-43, 10, -162], fov: 62 }, 'pintelier-terras': { away: true, cam: [-48.3, 6.1, -181.6], see: [-52, 7.2, -174.9], fov: 74 }, uurwerker: { away: true, cam: [-52, 6.4, -177.6], see: [-51, 8, -188], fov: 80 }, 'uurwerker-deur': { away: true, cam: [-52, 6.2, -181], see: [-44, 7, -190], fov: 70 }, 'uurwerkersplein': { away: true, cam: [-63.5, 6.3, -180.5], see: [-42, 7, -186], fov: 70 },
  'pintelier-steegdeur': { away: true, cam: [-42.4, 6.0, -164.0], see: [-45.0, 6.1, -167.2], fov: 72 }, 'pintelier-voor': { away: true, cam: [-35.4, 6.3, -166.4], see: [-43, 10.3, -162.2], fov: 74 },
  // Inside De Pintelier, in metres from its own front door.
  'pub-binnen': { pub: true, at: [-0.7, -2.2], to: [-0.7, -8] }, 'pub-bar': { pub: true, cam: [-0.9, 1.75, -2.6], see: [1.1, 1.35, -9], fov: 62 }, 'pub-tap': { pub: true, cam: [2.7, 1.75, -4.6], see: [-1.2, 1.7, -12], fov: 66 }, 'pub-hoek': { pub: true, cam: [1.0, 1.6, -11.0], see: [-3.4, 1.5, -16.6], fov: 66 }, 'pub-zijdeur': { pub: true, cam: [0.6, 1.7, -11.6], see: [-4.2, 1.5, -14], fov: 66 }, 'pub-terug': { pub: true, cam: [-1.2, 1.8, -13.8], see: [0.2, 1.6, -4], fov: 66 }, 'pub-ramen': { pub: true, cam: [0.2, 1.7, -4.4], see: [-4.2, 1.6, -8.6], fov: 66 },
  // The koek-en-zopie stall on the Waagplein.
  'kraam-waagplein': { away: true, cam: [289.5, 8.4, -119], see: [286, 7.8, -125.5], fov: 70 }, 'kraam-doorgang': { away: true, cam: [300, 8.6, -127], see: [286, 8, -126], fov: 65 },
  // Ordinary places, the ones people pass all the time.
  diep: { at: [-203, 90], to: [-207, 18] }, 'diep-schuin': { at: [-207, 40], to: [-250, 0] }, lopende: { at: [-60, -430], to: [60, -470] }, zuiderdiep: { at: [400, 520], to: [330, 545] }, folkinge: { at: [126, 79], to: [150, 134] }, heres: { at: [320, -23], to: [350, 43] }, boteringe: { at: [100, -323], to: [140, -253] }, visser: { at: [-215, -240], to: [-150, -276] },
  // The café on the Waagplein: the corner by the town hall, the front door, the inner corner and the end towards the Goudkantoor.
  'waagplein-hoek': { away: true, cam: [309, 8.4, -128], see: [289, 13, -131], fov: 62 }, 'waagplein-deur': { away: true, cam: [282.5, 8.2, -118], see: [281, 9.2, -125], fov: 62 }, 'waagplein-zuid': { away: true, cam: [277, 8.3, -111], see: [280, 11.5, -126], fov: 78 }, 'waagplein-binnenhoek': { away: true, cam: [284, 8.4, -154], see: [275, 12, -139], fov: 80 }, 'waagplein-kop': { away: true, cam: [259, 8.4, -148], see: [270, 12.5, -138], fov: 80 }, 'waagplein-lucht': { away: true, cam: [304, 40, -112], see: [279, 14, -134], fov: 46 },
  euroborg: { at: [1845, 1285], to: [1935, 1225] }, 'euroborg-omloop': { cam: [1950, 9.6, 1253], see: [1985, 7, 1180], fov: 65 }, 'euroborg-plein': { cam: [1935, 9.2, 1306], see: [1985, 13.5, 1275], fov: 60 }, 'euroborg-water': { away: true, cam: [1818, 3, 1268], see: [1885, 16, 1282], fov: 68 }, 'euroborg-trappen': { cam: [1868, 3.2, 1290], see: [1884, 5, 1262], fov: 65 }, 'euroborg-noord': { away: true, cam: [2110, 95, 990], see: [1965, 10, 1190], fov: 50 }, 'euroborg-driehoek': { away: true, cam: [1930, 6, 1000], see: [1968, 9, 1035], fov: 65 }, 'euroborg-veld': { cam: [2030, 17, 1236], see: [1955, 2, 1150], fov: 65 }, 'euroborg-binnen': { cam: [1926, 17.4, 1240], see: [1990, 7.5, 1150], fov: 62 }, 'euroborg-letters': { cam: [1950, 9.4, 1190], see: [2016, 6, 1178], fov: 60 }, 'euroborg-lucht': { cam: [1790, 120, 1400], see: [1965, 5, 1190], fov: 50 }, 'winschoterdiep': { at: [1370, 700], to: [1420, 800] }, griffebrug: { at: [1065, 205], to: [1118, 232] },
  'schouwburg': { away: true, cam: [595.6, 3.8, -403], see: [611, 12.5, -416], fov: 68 }, 'schouwburg-hoek': { away: true, cam: [608.7, 3.8, -391.9], see: [618.2, 10.5, -415.9], fov: 72 }, 'schouwburg-links': { away: true, cam: [588.6, 3.8, -419.4], see: [609.9, 11, -417.7], fov: 70 }, 'schouwburg-ijs': { away: true, cam: [593.3, 2.6, -380.7], see: [611.0, 10, -416.0], fov: 55 }, 'schouwburg-lucht': { away: true, cam: [596.4, 45, -364.9], see: [629.5, 6, -427.9], fov: 50 }, 'schouwburg-deur': { away: true, cam: [605.1, 3.8, -408.6], see: [611, 7.5, -416], fov: 70 },
  oosterpoort: { away: true, cam: [881.4, 5.6, 276.9], see: [895.3, 10, 291.4], fov: 78 }, 'oosterpoort-links': { away: true, cam: [879.8, 5.6, 286.8], see: [904.7, 10, 282.4], fov: 65 }, 'oosterpoort-rechts': { away: true, cam: [853.9, 5.6, 307.5], see: [888.8, 10, 297.6], fov: 65 }, 'oosterpoort-letters': { away: true, cam: [916.8, 5.6, 263.2], see: [893.9, 13, 291.4], fov: 68 }, 'oosterpoort-ijs': { away: true, cam: [863.9, 2.4, 268.8], see: [891.7, 11, 294.9], fov: 62 }, 'oosterpoort-lucht': { away: true, cam: [842.1, 60, 266.2], see: [911.8, 3, 310.2], fov: 58 },
  // Along the Oude Winschoterdiep.
  'media-ijs': { away: true, cam: [1850, 5, 1325], see: [1868, 12, 1395], fov: 65 }, 'media-kop': { away: true, cam: [1950, 4, 1425], see: [1893, 13, 1432], fov: 65 }, 'media-zuid': { away: true, cam: [1800, 4, 1470], see: [1850, 11, 1420], fov: 65 }, 'alfa-college': { away: true, cam: [1812, 4, 1122], see: [1862, 13, 1096], fov: 62 }, 'winschoterdiep-50': { away: true, cam: [1560, 6, 905], see: [1600, 9, 865], fov: 65 },
  eelkemastraat: { away: true, cam: [1716, 2.6, 1150], see: [1709, 10, 1110], fov: 65 }, boumabrug: { away: true, cam: [1728, 2.4, 1160], see: [1748, 2.5, 1178], fov: 62 }, 'boumabrug-ijs': { at: [1720, 1148], to: [1745, 1180] },
  // Between the Hereweg and the Europaweg: the motorway in its trench, the edges of the map, the railway, De Meeuwen and the pond by the Helperweg.
  'n7-bak': { away: true, cam: [1262, 9, 958], see: [1216, -5, 1015], fov: 70 }, 'n7-straat': { at: [1192, 1020], to: [1230, 990] }, 'n7-oprit': { away: true, cam: [1500, 9, 845], see: [1570, 0, 730], fov: 70 }, 'n7-ijs': { at: [1408, 730], to: [1430, 800] }, 'n7-kade': { at: [1452, 830], to: [1490, 780] }, 'n7-dijk': { at: [1700, 700], to: [1680, 650] },
  europaweg: { at: [1480, 410], to: [1520, 390] }, meeuwen: { at: [1300, 330], to: [1380, 470] }, europaplein: { at: [2110, 1010], to: [2160, 990] }, hereweg: { at: [585, 600], to: [625, 740] }, spoor: { at: [950, 880], to: [1100, 985] }, kempkensberg: { at: [1235, 1130], to: [1130, 1230] }, helperzoom: { at: [1450, 1330], to: [1530, 1340] },
  vijver: { at: [1900, 1690], to: [1960, 1720] }, sterrebos: { at: [900, 1330], to: [980, 1360] },
  // Station Europapark: the squares on both sides, the tunnel, the platforms and the track.
  'station-ep': { at: [1600, 1329.5], to: [1588, 1347] }, 'station-ep-tunnel': { cam: [1594.5, 0.2, 1340], see: [1577, -0.2, 1370], fov: 68 }, 'station-ep-zuid': { cam: [1565, 0.6, 1384], see: [1573, 2.6, 1364], fov: 70 }, 'station-ep-trap': { cam: [1583, 0, 1352], see: [1570, 1.6, 1343], fov: 65 },
  'station-ep-perron': { cam: [1555, 5.3, 1333], see: [1585, 5, 1357], fov: 65 }, 'station-ep-trein': { cam: [1586, 5.2, 1349], see: [1620, 4.6, 1369], fov: 62 }, 'station-ep-lucht': { away: true, cam: [1642, 46, 1300], see: [1578, 2, 1350], fov: 52 }, 'station-ep-lucht-zuid': { away: true, cam: [1540, 40, 1395], see: [1585, 2, 1350], fov: 52 }, 'spoor-west': { away: true, cam: [1290, 9, 1105], see: [1400, 3, 1210], fov: 58 },
  // Around the Oosterhaven.
  oosterkade: { away: true, cam: [935, 3.2, 78], see: [932, 10, 36], fov: 60 }, trompkade: { away: true, cam: [1010, 6.5, 171], see: [997, 9.5, 192], fov: 58 }, albino: { away: true, cam: [1078, 3.4, 150], see: [1102, 11, 172], fov: 60 }, graansilo: { away: true, cam: [1042, 3.4, 246], see: [1062, 11, 221], fov: 60 },
  'oosterhaven-1': { away: true, cam: [1090, 3.2, 42], see: [1109, 7.5, 72], fov: 62 }, 'oosterhaven-7': { away: true, cam: [1138, 3.2, 27], see: [1157, 8, 45], fov: 62 }, 'griffebrug-ijs': { away: true, cam: [1104, 2.6, 212], see: [1119, 3.6, 222], fov: 55 }, 'graansilo-terras': { away: true, cam: [1036, 3.4, 205], see: [1060, 11.5, 220], fov: 58 }, 'griffebrug-dek': { away: true, cam: [1140, 5, 205], see: [1118, 4, 232], fov: 62 }, julsinghabrug: { at: [1277, 492], to: [1288, 513] }, 'julsinghabrug-zij': { away: true, cam: [1296, 3.4, 528], see: [1287, 5, 512], fov: 62 },
  'driemaster-ijs': { away: true, cam: [1098, 2.6, 36], see: [1103, 7, 5], fov: 75 }, 'driemaster-boeg': { away: true, cam: [1070, 2.6, 27], see: [1092, 6.5, 9], fov: 65 }, 'driemaster-kade': { away: true, cam: [1108, 4.2, -14], see: [1117, 5.5, -5], fov: 72 }, 'driemaster-hek': { away: true, cam: [1136, 3, 6], see: [1118, 6, -3], fov: 65 }, 'driemaster-lucht': { away: true, cam: [1118, 24, 32], see: [1103, 4, 3], fov: 60 },
  ijs: { away: true, cam: [-205, 1.5, 70], see: [-206, 0.5, 64], fov: 50 }, dak: { cam: [-150, 46, 110], see: [40, 10, -40], fov: 55 }, held: { at: [-207, 18], to: [-213, -45], front: true }, gevel: { cam: [-206, 3.2, 40], see: [-225, 6, 32], fov: 50 },
};
const executablePath = process.env.CHROMIUM ?? ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((f) => fs.existsSync(f));
const server = await preview({ preview: { port, strictPort: true }, build: { outDir: arg('dist', 'dist') } });
const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', (e) => console.log('FOUT', String(e))); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software/i.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)); });
fs.mkdirSync(out, { recursive: true }); const t0 = Date.now();
await page.goto(`http://localhost:${port}/?stil&kwaliteit=${q}`); await page.waitForFunction(() => window.spel?.player, null, { timeout: 180000 });
console.log(`geladen ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const info = {};
for (const t of arg('t', 'schemer').split(',')) {
  await page.evaluate((t) => spel.look.setTime?.(t, 0), t);
  for (const [name, v] of Object.entries(views)) {
    if (only.length ? !only.includes(name) : name === 'start-ui') continue;
    const s = Date.now();
    const r = await page.evaluate(async (v) => {
      const { player: p, follow: f, frame, draw, camera: c, renderer, ui, spots } = spel, step = (n) => { for (let i = 0; i < n; i++) frame(1 / 30); };
      const V = c.position.constructor; const root = document.querySelector('#ui') ?? document.body; root.style.visibility = v.ui ? '' : 'hidden'; document.querySelector('canvas').style.visibility = 'visible';
      if (v.pub) { const pub = await spel.openPub(), X = 0, Y = 100, Z = 3200, [x, z] = v.at ?? [v.cam[0], -16], [tx, tz] = v.to ?? [v.see[0], v.see[2]]; if (!v.at) spel.character.object.visible = false; if (v.at) pub.enter(x, z, Math.atan2(x - tx, z - tz)); else pub.enter(-0.7, -13.2, 0); f.snap(p); for (let i = 0; i < 40; i++) f.update(1 / 30, p, spel.input); step(45); if (v.cam) { c.position.set(v.cam[0] + X, v.cam[1] + Y, v.cam[2] + Z); c.fov = v.fov; c.lookAt(new V(v.see[0] + X, v.see[1] + Y, v.see[2] + Z)); c.updateProjectionMatrix(); c.updateMatrixWorld(); } }
      else if (v.start) { ui.put(spots.find((s) => s.id === v.start)); const old = ui.view; ui.view = 'start'; step(20); if (!v.ui) queueMicrotask(() => { ui.view = old; }); }
      else {
        const [x, z] = v.at ?? [v.cam[0], v.cam[2] + (v.away ? 14 : 0)], [tx, tz] = v.to ?? [v.see[0], v.see[2]], a = Math.atan2(x - tx, z - tz);
        await spel.streamer.ensureAt(x, z);
        if (spel.collision.inWater(x, z)) p.placeOnIce(x, z, a); else p.place(x, z, a);
        spel.streamer.update(0, p.pos); await spel.streamer.waitIdle(); // the city comes in parts
        f.snap(p); for (let i = 0; i < 40; i++) f.update(1 / 30, p, spel.input); step(45);
        if (v.cam) { c.position.set(...v.cam); c.fov = v.fov; c.lookAt(new V(...v.see)); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
        if (v.front) { const s = p.pos; c.position.set(s.x - Math.sin(a - 0.5) * 2.6, s.y + 1.5, s.z - Math.cos(a - 0.5) * 2.6); c.fov = 42; c.lookAt(s.x, s.y + 1.05, s.z); c.updateProjectionMatrix(); }
      }
      renderer.info.autoReset = false; renderer.info.reset(); draw(1 / 60); const n = renderer.info.render, g = renderer.info.memory;
      const res = { calls: n.calls, tri: n.triangles, tex: g.textures, geo: g.geometries, prog: renderer.info.programs.length }; res.url = v.ui ? null : renderer.domElement.toDataURL('image/jpeg', 0.92); return res;
    }, v);
    const file = `${out}/${name}${t === 'schemer' ? '' : '-' + t}${q === 'high' ? '' : '-' + q}.jpg`;
    if (r.url) fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64')); else await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
    delete r.url; info[file.split('/').pop()] = r; console.log(name, t, JSON.stringify(r), `${((Date.now() - s) / 1000).toFixed(1)} s`);
  }
}
fs.writeFileSync(`${out}/info-${q}-${port}.json`, JSON.stringify(info, null, 1));
await browser.close(); await server.close();
