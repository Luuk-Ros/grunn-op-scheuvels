import * as THREE from 'three';
import { sound } from '../../audio';
import type { Hall } from '../../audio/museum';
import { BikeFleet } from './bikes';
import { FollowCamera, startView } from './camera';
import { Cast } from './cast';
import type { Landmark, LightSource, LookModule, MaterialName, Prop, Quality, XZ } from './contract';
import { crowding, onLevelGround, placeBoats, placeBystanders, placeCanopy, placeFestoons, placeSmoke, placeStalls, placeStreetLife, streetInFront } from './dressing';
import { buildEdge } from './edge';
import { klunMaterials, klunSigns } from './klunen';
import { Input } from './input';
import { REACH, placeLights } from './lanterns';
import type { Around, Door, Inside } from './indoors';
import type { Museum } from './museum';
import { DOOR as MUSEUM } from './museum/door';
import { buildOutside } from './museum/outside';
import type { Pub } from './pintelier';
import { DOORS as PINTELIER } from './pintelier/door';
import { loadParts } from './parts';
import { Player } from './player';
import { buildLanterns, buildPiers } from './props';
import { buildStoryboards } from './storyboards';
import { placeWalkers } from './walkers';
import { readingSpot, stories, storyNear } from './stories';
import { store } from './ui/i18n';
import { CityMap, loadLayers } from './ui/map';
import { HousePlate } from './ui/plate';
import { UI, arrive, isTouch, spots } from './ui';
import { compact, crashedBefore, freeCanvases, light, release } from './memory';
import { Collision } from './world/collision';
import { geometryOf, loadBodies, loadWorld } from './world/load';
import { WorldStreamer } from './world/stream';
import type { Seen } from './camera';

const STEP = 1 / 60;

const middle = (r: XZ[]): XZ => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const within = ([x, z]: XZ, r: XZ[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const overlaps = (a: XZ[], b: XZ[]) => within(middle(a), b) || within(middle(b), a) || a.some((p) => within(p, b)) || b.some((p) => within(p, a));

/** Lets the browser draw the start screen in between, at most every 40 ms. */
let breath = 0;
const breathe = async () => { if (performance.now() - breath > 40) { await new Promise((r) => setTimeout(r)); breath = performance.now(); } };

async function start(ui: UI) {
  const canvas = document.querySelector<HTMLCanvasElement>('#beeld')!;
  const steps: Quality[] = ['high', 'medium', 'low'], tests = query.has('stil');
  // A phone that ran out of memory would do so again: wait for the player, and then start lighter.
  if (!tests && isTouch() && crashedBefore()) { if (['high', 'medium'].includes(ui.quality)) ui.backToAuto(); await ui.askLight(); light.remember(); }
  const sparing = !tests && isTouch() && light.on();
  if (query.has('kwaliteit')) ui.quality = query.get('kwaliteit') as Quality;
  const quality: Quality = steps.includes(ui.quality as Quality) ? (ui.quality as Quality) : isTouch() ? 'low' : remembered() ?? 'high';
  // Three.js always asks for a see-through canvas. The soft edges of the trees then let the page background (the start screen picture) shine through.
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ?? undefined;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'high' ? 2 : 1));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3000);

  const progress = tracker(ui), net = loadWorld(progress('net')), bodies = loadBodies(quality), layers = loadLayers();
  const [data, { look: module, landmarks }] = await Promise.all([net.data, loadParts()]);
  const look = module.createLook({ renderer, scene, camera, quality, iceY: data.iceY });
  // Foto van echt metselwerk; ?foto=0 zet hem uit. Komt pas na de start binnen en houdt het laden niet op.
  if (query.get('foto') !== '0' && !sparing) void module.loadPhotos?.('./tex/', renderer.capabilities.getMaxAnisotropy());

  // Landmarks go first: only what really builds may hide the ordinary buildings underneath.
  const distant: { object: THREE.Object3D; center: THREE.Vector3; reach: number }[] = [];
  const placed: Landmark[] = [], hidden = new Set<number>(), hiddenDecks = new Set<number>();
  const byId = new Map(data.buildings.map((b, i) => [b.id, i]));
  for (const [i, l] of landmarks.entries()) {
    progress('landmarks')(i / landmarks.length); await breathe();
    try {
      const o = l.build({ quality: quality === 'high' ? 'high' : 'low' });
      o.position.set(...l.position); o.rotation.y = l.rotationY; o.name = l.id;
      o.traverse((m) => { if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true; });
      compact(o); scene.add(o); placed.push(l);
      const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3());
      // Low things disappear behind the houses long before a tower does.
      distant.push({ object: o, center: box.getCenter(new THREE.Vector3()), reach: Math.max(size.x, size.z) / 2 + 180 + size.y * 14 });
    } catch (e) { console.error(`landmark ${l.id} niet gebouwd`, e); continue; }
    if (l.colliders) for (const id of l.replaces) { const i = byId.get(id); if (i !== undefined) hidden.add(i); }
    if (l.bridge && l.walkable) data.decks.forEach((d, i) => { if (d.id === l.bridge || d.name === l.bridge) hiddenDecks.add(i); });
  }
  progress('landmarks')(1);
  const world = await net.world; await breathe();
  look.setShore?.(data.water); await breathe();
  const noMesh = new Set(hidden); // without own colliders the old footprint still stops the player
  for (const l of placed) for (const id of l.replaces) { const i = byId.get(id); if (i !== undefined) noMesh.add(i); }

  const own: Partial<Record<string, MaterialName>> = { pave: 'road', berg: 'snow', coping: 'snow', rail: 'bridge' };
  const extra: Record<string, THREE.Material> = { ...klunMaterials(), beton: new THREE.MeshStandardMaterial({ color: 0x9c9b95, roughness: 0.92 }), gat: new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 1 }) }, snowGround: THREE.BufferGeometry[] = [], paveGround: THREE.BufferGeometry[] = [], glow: LightSource[] = [], walls: THREE.Mesh[] = [], hout: THREE.Mesh[] = [], ground = new Set<THREE.Object3D>(), VIEW = 1000;
  for (const [i, e] of data.meshes.entries()) {
    progress('city')((0.6 * i) / data.meshes.length);
    if (e.deck !== undefined && hiddenDecks.has(e.deck)) continue;
    await breathe();
    const materials = look.materials as Record<string, THREE.Material | undefined>;
    const mesh = new THREE.Mesh(geometryOf(world, e, noMesh), materials[e.layer] ?? extra[e.layer] ?? materials[own[e.layer] ?? 'snow']);
    if (e.layer === 'wall') walls.push(mesh);
    else if (e.layer === 'hout') hout.push(mesh);
    if (e.layer === 'snow') snowGround.push(mesh.geometry); else if (e.layer === 'road' || e.layer === 'pave') paveGround.push(mesh.geometry);
    mesh.name = `${e.layer} ${e.tile}`; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true;
    mesh.castShadow = ['wall', 'roof', 'bridge', 'rail', 'quay', 'hout', 'berg'].includes(e.layer);
    scene.add(mesh);
    // Along the diep to the Euroborg the map is over 3 km long: what lies this far away is gone in the haze, and behind the houses.
    if (e.layer !== 'ice') { mesh.geometry.computeBoundingSphere(); const { center, radius } = mesh.geometry.boundingSphere!; distant.push({ object: mesh, center, reach: radius + VIEW }); ground.add(mesh); }
  }
  scene.add(klunSigns(data.signs, data.iceY));
  world.data.meshes = [];
  // Berths where a landmark already put a real ship stay empty.
  const taken = placed.flatMap((l) => l.colliders ?? []).filter((c) => c.y0 < data.iceY + 1);
  // The Vismarkt draws its own trees, on the same spots.
  if (placed.some((l) => l.id === 'vismarkt-bomen')) data.trees = data.trees.filter((_, i, t) => { const k = i - (i % 3), x = t[k], z = t[k + 1]; return !(x > 95 && x < 230 && z > -75 && z < 30); });
  data.obstacles = data.obstacles.filter((o) => !taken.some((c) => overlaps(o.outer, c.outer)));
  const piers = buildPiers(data.obstacles.filter((o) => o.kind !== 'boat')); scene.add(piers);
  const collision = new Collision(world, hidden, placed, hiddenDecks);

  const trees: { x: number; y: number; z: number; h: number }[] = [], lights = placeLights(data, collision);
  for (let i = 0; i < data.trees.length; i += 3) {
    const [x, z, h] = data.trees.slice(i, i + 3), y = collision.groundAt(x, z);
    if (!collision.inWater(x, z) && !collision.inBuilding(x, z, y)) trees.push({ x, y, z, h });
  }
  for (const t of trees) collision.addPost(t.x, t.y, t.z, 0.22);
  for (const p of lights.posts) collision.addPost(p.x, p.y, p.z, 0.1);
  for (const [x, z] of data.signs) collision.addPost(x, collision.groundAt(x, z), z, 0.08);
  const boards = await buildStoryboards(collision);
  const lamps: Parameters<NonNullable<LookModule['createLamps']>>[0] = lights.posts.map((p) => {
    const q = collision.nearest(p.x, p.z, 7, ['quay']);
    return { ...p, ...(q && { edge: { x: -q.nx, z: -q.nz, d: Math.hypot(p.x - q.px, p.z - q.pz) } }) };
  });
  for (const a of lights.arms) lamps.push({ x: a.x, y: a.ground, z: a.z, head: a.y - a.ground, edge: { x: -a.nx, z: -a.nz, d: REACH } });
  for (const c of lights.cables) lamps.push({ x: c.x, y: c.ground, z: c.z, head: c.y - c.ground });
  const { boats, planks } = placeBoats(data.obstacles.filter((o) => o.kind === 'boat'), collision), festoons = placeFestoons(data, collision, lights.cables); scene.add(planks); glow.push(...festoons.light);
  if (placed.some((l) => l.id === 'grote-markt')) { const c = placeCanopy(collision, look.materials.snow); festoons.strings.push(...c.strings); glow.push(...c.light); scene.add(c.masts); }
  // Shops first: their windows light up the street, and bicycles stand against the houses.
  const covers = placed.flatMap((l) => l.covers ?? []);
  const behind = (x: number, z: number) => covers.some(([ax, az, bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < 1.2;
  });
  const streetFn = streetInFront(data);
  const coreShops = (module.openShops?.(walls, streetFn) ?? []).filter((s) => !behind(s.x, s.z)); await breathe();
  // The ridge of snow at the edge of the city would bury a name board.
  const inTown = <T extends { x: number; z: number }>(l: T[]) => l.filter((s) => collision.inArea(s.x, s.z) || !collision.nearest(s.x, s.z, 6, ['end']));
  const snacks = placeStalls(data, collision); glow.push(...snacks.light);
  // Rooms behind the lit windows of landmarks and any non-chunked walls, and their light on the street.
  for (const o of [...distant.map((d) => d.object).filter((o) => !ground.has(o)), ...walls, ...hout, piers]) { await breathe(); glow.push(...(look.dress?.(o, (x, z) => collision.groundAt(x, z)) ?? [])); compact(o, true); if (!tests && !walls.includes(o as THREE.Mesh)) release(o); }
  look.setCity?.({
    bounds: data.bounds, buildings: data.buildings.flatMap((b) => b.solid?.flat() ?? b.r), ground: { heights: world.heights, nx: data.terrain.nx, nz: data.terrain.nz, cell: data.terrain.cell }, snow: snowGround, pave: paveGround,
    sources: [...lamps.map((l) => ({ x: l.x, y: l.y + (l.head ?? 3.62), z: l.z, power: 3.2, reach: 20 })), ...glow],
  });
  const streamer = new WorldStreamer({
    data, scene, look, module, collision, noMesh, hiddenDecks, distant, ground,
    extraMaterials: extra, streetFn, behind, inTown, quality, view: VIEW, sparing, keep: tests,
  });
  const spawnX = query.has('x') ? Number(query.get('x')) : spots[0].at[0];
  const spawnZ = query.has('z') ? Number(query.get('z')) : spots[0].at[1];
  const chunkShops = await streamer.ensureAt(spawnX, spawnZ, (f) => progress('city')(0.05 + f * 0.55));
  const shops = [...coreShops, ...chunkShops];
  const street = placeStreetLife(data, shops, collision), stands = [...snacks.people, ...placed.flatMap((l) => l.stands ?? []), ...placeBystanders(data, shops, collision)]; await breathe();
  const bikes = new BikeFleet(street.bikes, collision);
  const paths = placeWalkers(data, collision, crowding); await breathe();
  const props: Prop[] = [], people = await bodies; if (people) module.loadBodies?.(people.list, people.data);
  const coreShopfronts = data.chunks ? onLevelGround(inTown(coreShops), collision) : onLevelGround(inTown(shops), collision);
  let streetProps: (Prop & { setBike?(index: number, spot: (typeof street.bikes)[number] | null): void }) | undefined;
  for (const [i, make] of [() => module.createTrees?.(trees), () => module.createLamps?.(lamps), () => buildLanterns(lights.arms, lights.cables), () => module.createBoats?.(boats), () => module.createFestoons?.(festoons.strings), () => module.createSmoke?.(placeSmoke(data, hidden)), () => module.createShopfronts?.(coreShopfronts, street.chalk), () => (streetProps = module.createStreetProps?.(street.bikes, street.planters, street.racks)), () => module.createStalls?.(snacks.stalls), () => module.createIcicles?.(walls), () => module.createGables?.(walls, look.materials.wall!, streetFn), () => module.createZopie?.(snacks.zopie, (x, z) => collision.groundAt(x, z)), () => module.createPeople?.(paths, stands)].entries()) { progress('city')(0.6 + i * 0.04); await breathe(); const p = make(); if (p) props.push(p); }
  if (streetProps?.setBike) bikes.setOnChange((id, spot) => streetProps!.setBike!(id, spot));
  props.push(boards); look.skipReflection?.(boards.object);
  { const p = buildOutside(module.shared); props.push(p); look.skipReflection?.(p.object); }
  const edge = buildEdge(data, (x, z) => collision.groundAt(x, z), scene); props.push(edge); look.skipReflection?.(edge.object);
  for (const p of props) scene.add(p.object);

  const map = new CityMap(data, await layers, new Set(placed.flatMap((l) => l.replaces)));
  const character = new Cast(module, ui.who); scene.add(character.object);
  const riddenBike = module.createRiddenBike?.(); if (riddenBike) { riddenBike.object.visible = false; character.object.add(riddenBike.object); }
  const input = new Input(canvas), player = new Player(collision), follow = new FollowCamera(camera, collision), plate = new HousePlate(scene);
  player.onForceDismount = () => { bikes.restoreActive(); if (riddenBike) riddenBike.object.visible = false; };
  if (query.has('x')) player.place(Number(query.get('x')), Number(query.get('z')), Number(query.get('h') ?? 0));
  else player.placeOnIce(...spots[0].at, 0);
  follow.snap(player);

  const resize = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); look.resize?.(w, h);
  };
  addEventListener('resize', resize); resize();
  // Safari on a phone reports the old size for a moment after turning; the canvas itself says when it really changed.
  new ResizeObserver(resize).observe(canvas);
  addEventListener('orientationchange', () => setTimeout(() => scrollTo(0, 0), 300));
  // Two thumbs on the glass must not zoom the page.
  addEventListener('gesturestart', (e) => { if (ui.view === 'spel') e.preventDefault(); });

  // From the start screen the camera glides to its place behind the player.
  const glide = { t: 1, from: new THREE.Vector3(), turn: new THREE.Quaternion(), fov: 60 };
  let elapsed = 0, rest = 0;
  for (const l of distant) if (/straat|terras/.test(l.object.name)) look.skipReflection?.(l.object);
  const before = new THREE.Vector3(), shown = new THREE.Vector3(), drift = new THREE.Vector3();
  // The game steps 60 times a second, the screen at its own pace: draw player and camera at the same moment in between.
  const seen: Seen = { pos: shown, heading: player.heading, duck: 0, speed: 0 }; let headed = player.heading, ducked = 0;
  const simulate = (dt: number) => {
    before.copy(player.pos); headed = player.heading; ducked = player.duck;
    const bell = input.take('KeyB');
    if (bell && player.mode === 'bike') sound.bell(player.bikeKind ?? undefined);
    const nearEntry = player.mode === 'walk' ? bikes.nearest(player.pos.x, player.pos.z, player.pos.y) : null;
    player.nearBike = nearEntry?.spot.kind ?? null;
    // E: dismount bike, read story (unless quay is in reach), hop quay, or mount nearby bike.
    const act = input.take('KeyE');
    let read = false, didBike = false;
    if (act) {
      if (player.mode === 'bike') {
        bikes.dismount(player);
        if (riddenBike) riddenBike.object.visible = false;
        didBike = true;
      } else if (player.offer !== 'up' && player.offer !== 'down' && ui.tellStory()) {
        read = true;
      } else if (player.offer !== 'up' && player.offer !== 'down' && nearEntry) {
        if (bikes.mount(nearEntry, player)) {
          riddenBike?.setBike(nearEntry.spot.kind, nearEntry.spot.seed);
          if (riddenBike) riddenBike.object.visible = true;
          didBike = true;
        }
      }
    }
    player.step(dt, { forward: input.forward, back: input.back, turn: input.turn, fast: input.fast, jump: input.take('Space'), step: act && !read && !didBike });
    if (player.mode === 'walk' && !player.offer) {
      const stillNear = bikes.nearest(player.pos.x, player.pos.z, player.pos.y);
      player.nearBike = stillNear?.spot.kind ?? null;
      if (stillNear && !storyNear(player.pos.x, player.pos.z)) player.offer = 'bike';
    }
  };
  // Buildings you can enter are made when the player comes near, and wait behind their door. Those that can be cleared go again when the player is far away.
  interface House<T extends Inside = Inside> { doors: Door[]; /** made within this distance */ near: number; /** cleared beyond this one */ far: number; load: (a: Around) => Promise<T>; it: T | null; making: Promise<T> | null; fails: number; next: number }
  const house = <T extends Inside>(doors: Door[], near: number, far: number, load: House<T>['load']): House<T> => ({ doors, near, far, load, it: null, making: null, fails: 0, next: 0 });
  let level = steps.indexOf(quality), passing = false, moveGen = 0;
  const museum = house<Museum>([MUSEUM], 150, Infinity, async (a) => (await import('./museum')).Museum.create(a)), pub = house<Pub>(PINTELIER, 60, 130, async (a) => (await import('./pintelier')).Pub.create(a)), houses: House[] = [museum, pub];
  const openHouse = <T extends Inside>(h: House<T>) => (h.making ??= h.load({ renderer, scene, look, module, quality: steps[level], character, collision, player, breathe })
    .then((it) => (h.it = it))
    .catch((e) => { h.making = null; throw e; }));
  const pass = (door: Door, work: () => boolean | void | Promise<boolean | void>) => {
    passing = true; input.enabled = false; const gen = moveGen;
    void ui.behind(async () => {
      try {
        if (await work() !== false) moved();
      } catch (e) {
        console.error('binnen', e);
        if (ui.view === 'spel' && moveGen === gen) { player.place(door.out[0], door.out[1], door.away, door.y); moved(); }
      } finally {
        passing = false;
        input.enabled = ui.view === 'spel';
      }
    });
  };
  const atDoors = () => {
    if (passing || ui.view !== 'spel') return;
    const here = houses.find((h) => h.it?.hall); if (here) { if (here.it!.leaving) pass(here.it!.door ?? here.doors[0], () => here.it!.leave()); return; }
    for (const h of houses) {
      const d = Math.min(...h.doors.map((q) => Math.hypot(shown.x - q.at[0], shown.z - q.at[1])));
      if (h.it?.dispose && d > h.far) { h.it.dispose(); h.it = h.making = null; }
      if (!h.making && open && h.fails < 3 && elapsed >= h.next && d < h.near) void openHouse(h).then(() => { h.fails = 0; }, (e) => { h.fails++; h.next = elapsed + 5 * h.fails; console.error('binnen', e); });
      const door = h.doors.find((q) => q.reached(shown.x, shown.y, shown.z, player.heading));
      if (door) {
        if (player.mode === 'bike') { bikes.dismount(player); if (riddenBike) riddenBike.object.visible = false; }
        const gen = moveGen;
        return pass(door, async () => { const it = await openHouse(h); if (ui.view !== 'spel' || moveGen !== gen) return false; if (it.through) it.through(door); else it.enter(); });
      }
    }
  };
  let open = false;
  const frame = (dt: number) => {
    elapsed += dt; rest += dt;
    while (rest >= STEP) { simulate(STEP); rest -= STEP; }
    const part = rest / STEP; shown.lerpVectors(before, player.pos, part);
    seen.heading = THREE.MathUtils.lerp(headed, player.heading, part); seen.duck = THREE.MathUtils.lerp(ducked, player.duck, part); seen.speed = player.speed;
    character.object.position.copy(shown); character.object.rotation.y = seen.heading;
    const pState = player.state;
    character.update(dt, pState);
    if (riddenBike) {
      const riding = player.mode === 'bike';
      riddenBike.object.visible = riding;
      if (riding) riddenBike.update(dt, { speed: player.speed, steer: player.bikeSteer, pedal: player.bikePedal, turn: pState.turn, braking: pState.braking });
    }
    if (ui.view === 'start') startView(camera, collision, player, elapsed);
    else {
      follow.update(dt, seen, input);
      if (glide.t < 1) {
        glide.t = Math.min(1, glide.t + dt / 1.7); const k = THREE.MathUtils.smootherstep(glide.t, 0, 1);
        camera.position.lerpVectors(glide.from, camera.position, k); camera.quaternion.slerpQuaternions(glide.turn, camera.quaternion, k);
        camera.fov = THREE.MathUtils.lerp(glide.fov, camera.fov, k); camera.updateProjectionMatrix();
      }
    }
    const fade = ui.view === 'start' ? 1 : THREE.MathUtils.smoothstep(follow.distance, 0.22, 0.62);
    character.setFade?.(fade);
    if (riddenBike) riddenBike.object.visible = player.mode === 'bike' && fade > 0.25;
    character.object.updateMatrixWorld();
    const floor = collision.floor(shown.x, shown.z, shown.y);
    for (const h of houses) h.it?.update(dt, shown, sound.beat); atDoors(); const home = houses.find((h) => h.it?.hall), inside = home?.it?.hall ?? null, way = home && (home.it!.door ?? home.doors[0]); ui.indoors = home && way ? { x: way.at[0], z: way.at[1], name: home.it!.name! } : null;
    if (character.feet && !inside) look.tracks?.update(character.feet, player.mode, floor.y);
    if (player.state.braking && !inside) look.tracks?.spray?.(shown, drift.set(player.vel.x, 0, player.vel.y), Math.min(1, player.speed / 8));
    if (!inside) for (const d of distant) d.object.visible = Math.hypot(d.center.x - shown.x, d.center.z - shown.z) < d.reach;
    if (!inside) for (const p of props) p.update?.(dt, shown);
    streamer.update(dt, shown, Boolean(inside));
    look.update(dt, elapsed, shown);
    plate.update(elapsed); ui.update(dt, shown.x, shown.z);
    if (ui.view !== 'start') sound.update(dt, { ...pState, bikeKind: player.bikeKind ?? undefined, position: shown, camera, feet: character.feet, ground: floor.kind, covered: floor.ceiling < Infinity, indoors: home ? { hall: inside as Hall | 'kroeg', cheer: home.it!.cheer } : undefined });
  };
  const draw = (dt: number) => { if (look.render) look.render(dt); else renderer.render(scene, camera); };
  let slow = 0, warm = 3, busy = false, pendingLevel: number | null = null;
  // New shaders and shapes for another quality are made ready while the picture is covered.
  const setLevel = async (n: number) => {
    busy = true;
    try {
      let target: number | null = pendingLevel ?? n;
      while (target !== null) {
        pendingLevel = null;
        if (target !== level) {
          level = target; slow = 0; warm = 3;
          const people = await loadBodies(steps[target]); if (people) module.loadBodies?.(people.list, people.data);
          look.setQuality?.(steps[target]); streamer.setQuality(steps[target]); renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1.25, 1][target])); resize();
          frame(0); await look.prepare?.([]); draw(0);
        }
        target = pendingLevel;
      }
    } finally {
      pendingLevel = null;
      busy = false;
    }
  };
  const moved = () => { moveGen++; before.copy(player.pos); headed = player.heading; ducked = player.duck; shown.copy(player.pos); rest = 0; glide.t = 1; follow.snap(player); streamer.update(0, player.pos, houses.some((h) => Boolean(h.it?.hall))); };
  ui.ready({
    data, player, collision, input, map, moved,
    setTime: (name, seconds) => look.setTime?.(name, seconds),
    setWho: (who) => { character.choose(who); frame(0); },
    setQuality: (q) => {
      store.set('beeld-auto', '');
      const n = q === 'auto' ? (isTouch() ? 2 : 0) : steps.indexOf(q);
      if (busy) { pendingLevel = n; return; }
      if (n !== level) { busy = true; pendingLevel = n; void ui.behind(() => setLevel(n)); }
    },
    begin: () => { glide.t = 0; glide.from.copy(camera.position); glide.turn.copy(camera.quaternion); glide.fov = camera.fov; follow.snap(player); },
    plate: (number, at) => plate.show(number, at),
    bikeSpot: () => bikes.standBeside(352, -236), // on or near the Grote Markt
  });
  ui.addSound({ on: sound.enabled, toggle: () => sound.toggle() });
  if (ui.view === 'start') ui.put(ui.spot);
  before.copy(player.pos); frame(0); draw(0);

  // Used by tools/drive.mjs: steps the game without the clock.
  Object.assign(window, { spel: { character, streamer, bikes, riddenBike, stalls: snacks.stalls, player, collision, camera, scene, renderer, data, input, frame, draw, simulate, follow, look, landmarks: placed, lights, trees, ui, spots, arrive, paths, shops, street, stands, stories, readingSpot, sound, openMuseum: () => openHouse(museum), openPub: () => openHouse(pub), get museum() { return museum.it; }, get pub() { return pub.it; } } });
  if (tests) return ui.reveal();
  // The video card has its own copy from here on. That copy is lost with the context, so then the page starts again.
  freeCanvases(renderer, scene, sparing ? 512 : quality === 'low' ? 1024 : Infinity); canvas.addEventListener('webglcontextrestored', () => location.reload());
  await look.prepare?.(scene.children.filter((o) => !props.some((p) => p.object === o) && o !== character.object), progress('card'));

  // Behind the loading screen the game already runs, until it runs smoothly at a quality this computer can keep up with.
  let frames = 0, spent = 0, waited = 0;
  const stepDown = async () => { await setLevel(level + 1); if (ui.quality === 'auto') store.set('beeld-auto', `${steps[level]} ${Date.now()}`); };
  const settle = (real: number) => {
    waited += real; progress('smooth')(Math.min(1, waited / 1.2));
    if (++frames <= 3) return; // the first pictures still bring in textures and shadows
    spent += real; if ((spent < 0.5 || frames < 8) && waited < 8) return;
    if (spent / (frames - 3) > 1 / 50 && look.pace?.(spent / (frames - 3)) && waited < 8) { frames = 2; spent = 0; return; }
    if (spent / (frames - 3) > 1 / 28 && ui.quality === 'auto' && level < steps.length - 1 && waited < 8) { frames = 0; spent = 0; busy = true; void stepDown(); return; }
    open = true; ui.progress(1); ui.reveal();
  };
  const clock = new THREE.Timer(); clock.connect(document);
  renderer.setAnimationLoop((t) => {
    clock.update(t); if (busy) return;
    const real = clock.getDelta(), dt = Math.min(0.1, real); frame(dt); if (ui.covered) return; draw(dt);
    if (!open) return settle(Math.min(real, 1));
    // Lower the quality when the computer cannot keep up for a few seconds.
    const room = look.pace?.(real) ?? false; if (room) { slow = 0; return; }
    if (ui.quality !== 'auto' || real > 1) return; // chosen by hand, or the tab was hidden
    if ((warm -= real) > 0) return;
    slow = real > 1 / 33 ? slow + real : Math.max(0, slow - real * 2);
    if (slow > 3 && level < steps.length - 1) { busy = true; void ui.behind(stepDown); }
  });
}

/** The quality that 'auto' settled on last time on this computer; after a week it tries the best one again. */
function remembered(): Quality | null {
  const [name, at] = (store.get('beeld-auto') ?? '').split(' ');
  return Date.now() - Number(at) < 7 * 864e5 && ['medium', 'low'].includes(name) ? (name as Quality) : null;
}
/** One bar for everything that happens at the same time, by its share of the waiting. */
function tracker(ui: UI) {
  const share = { net: 0.4, landmarks: 0.2, city: 0.15, card: 0.2, smooth: 0.05 }, done: Partial<Record<keyof typeof share, number>> = {};
  let shown = 0;
  return (part: keyof typeof share) => (f: number) => {
    done[part] = f; const sum = Object.entries(done).reduce((s, [k, v]) => s + share[k as keyof typeof share] * v, 0);
    if (sum - shown > 0.004) ui.progress((shown = sum));
  };
}

const query = new URLSearchParams(location.search);
// A given place, or the tests, skip the start screen.
const ui = new UI((query.has('stil') || query.has('x')) && !query.has('start'), query.has('stil'));
start(ui).catch((e) => { console.error(e); ui.fail(); });
