// Runs inside the game page. Tries every step on a grid with the real player physics.
export function explore({ cell }) {
  const { player: p, collision: c, data } = window.spel, b = data.bounds, DT = 1 / 60;
  const idle = { forward: false, back: false, turn: 0, fast: false, jump: false, step: false };
  const nodes = [], cells = new Map(), edges = [], events = [];
  const nx = Math.ceil((b.maxX - b.minX) / cell) + 1;
  const X = (i) => b.minX + i * cell, Z = (j) => b.minZ + j * cell;
  const put = (s) => {
    s.i = Math.round((s.x - b.minX) / cell); s.j = Math.round((s.z - b.minZ) / cell);
    const k = s.j * nx + s.i; let l = cells.get(k); if (!l) cells.set(k, (l = []));
    const old = l.find((n) => Math.abs(nodes[n].y - s.y) < 1 && nodes[n].mode === s.mode);
    if (old !== undefined) return old;
    l.push(nodes.length); nodes.push(s); return nodes.length - 1;
  };
  const set = (s, heading) => {
    p.pos.set(s.x, s.y, s.z); p.vel.set(0, 0); p.vy = 0; p.hop = null; p.press = 0; p.steer = 0; p.grounded = true; p.mode = s.mode; p.heading = heading; p.offer = null; ground = s.y;
  };
  let ground = 0;
  const here = () => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, mode: p.mode });
  const log = (type, x, z, from, info) => events.push({ type, x, z, from: [from.x, from.z, from.y, from.mode], info });
  const ring = (x, z, r) => { let n = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) n = !n; return n; };
  const headIn = (x, z, y) => {
    for (const s of c.solids.get((Math.floor(x / 8) + 4096) * 8192 + Math.floor(z / 8) + 4096) ?? []) if (s.y0 > y + 0.9 && s.y0 < y + 1.7 && ring(x, z, s.rings[0]) && !s.rings.slice(1).some((h) => ring(x, z, h))) return s.y0;
    return 0;
  };
  const invariants = (from) => {
    const { x, y, z } = p.pos;
    if (!p.hop && c.inBuilding(x, z, y)) return log('in-gebouw', x, z, from, `voeten op ${y.toFixed(1)} m`), false;
    // Head inside a building whose walls start too high to stop the player.
    const low = !p.hop && headIn(x, z, y);
    if (low) return log('onder-muur', x, z, from, `voeten op ${y.toFixed(1)} m, muur begint pas op ${low.toFixed(1)} m`), false;
    if (y < c.iceY - 0.05) return log('door-de-vloer', x, z, from, `y ${y.toFixed(2)}`), false;
    if (!c.inArea(x, z)) return log('over-de-rand', x, z, from), false;
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return log('van-de-kaart', x, z, from), false;
    // A drop is measured from where the feet last touched something to where they land.
    if (p.hop || p.grounded) {
      if (!p.hop && ground - y > 0.8) log('val', x, z, from, `${(ground - y).toFixed(1)} m omlaag`);
      ground = y;
    }
    return true;
  };
  // Drives from state s towards (tx, tz). With `hop` the step key is pressed as soon as the game offers it.
  const drive = (s, tx, tz, hop) => {
    set(s, Math.atan2(-(tx - s.x), -(tz - s.z)));
    const start = Math.hypot(tx - s.x, tz - s.z); let best = start, hopped = false, idleFor = 0;
    for (let t = 0; t < 240; t++) {
      const step = hop && p.offer !== null && !hopped;
      if (p.hop) hopped = true;
      const off = Math.atan2(-(tx - p.pos.x), -(tz - p.pos.z)) - p.heading, turn = Math.atan2(Math.sin(off), Math.cos(off));
      p.step(DT, { ...idle, forward: !hopped, fast: p.mode === 'walk' && !hop, turn: hopped ? 0 : Math.max(-1, Math.min(1, turn * 3)), step });
      if (!invariants(s)) return null;
      if (p.hop) hopped = true;
      if (hopped) { if (!p.hop && p.grounded) return { state: here(), hopped: true }; continue; }
      const d = Math.hypot(tx - p.pos.x, tz - p.pos.z);
      if (!hop && d < 0.45 && p.grounded) return { state: here() };
      if (!p.grounded) continue;
      if (d < best - 0.02) { best = d; idleFor = 0; } else if (++idleFor > 20) break;
    }
    return null;
  };

  // The player's own character still stands on the player: name it, so the comparison with the picture skips it.
  for (const o of window.spel.scene.children) if (!o.name && o.position.distanceTo(p.pos) < 0.01 && o.position.lengthSq() > 1) o.name = 'speler';
  p.placeOnIce(-205, 60, 0);
  put(here());
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let n = 0; n < nodes.length && nodes.length < 600000; n++) {
    const s = nodes[n];
    for (let d = 0; d < 8; d++) {
      const [di, dj] = DIRS[d], i = s.i + di, j = s.j + dj;
      let r = drive(s, X(i), Z(j), false);
      // Blocked on a straight step: perhaps the quay, so try stepping on or off.
      if (!r && d < 4 && c.nearest(s.x, s.z, cell + 1.3, [s.mode === 'skate' ? 'quay' : 'edge'])) r = drive(s, X(i), Z(j), true);
      if (!r) continue;
      const m = put(r.state); if (m !== n) edges.push(n, m, r.hopped ? 1 : 0);
    }
  }

  // Which places lead back to the start?
  const back = Array.from({ length: nodes.length }, () => []);
  for (let e = 0; e < edges.length; e += 3) back[edges[e + 1]].push(edges[e]);
  const home = new Uint8Array(nodes.length); home[0] = 1;
  for (const q = [0]; q.length; ) for (const m of back[q.pop()]) if (!home[m]) { home[m] = 1; q.push(m); }

  // A grid step can miss a way out. Try much harder before calling a place a trap.
  const escapes = (n) => {
    const q = [nodes[n]], known = new Set();
    const key = (s) => `${Math.round(s.x)},${Math.round(s.z)},${Math.round(s.y)},${s.mode}`;
    known.add(key(q[0]));
    for (let h = 0; h < q.length && h < 3000; h++) {
      const s = q[h];
      for (let d = 0; d < 16; d++) for (const [len, hop] of [[1.2, false], [5, false], [2.5, true]]) {
        const a = (d * Math.PI) / 8, r = drive(s, s.x + Math.cos(a) * len, s.z + Math.sin(a) * len, hop);
        if (!r) continue;
        const t = r.state, i = Math.round((t.x - b.minX) / cell), j = Math.round((t.z - b.minZ) / cell);
        for (const m of cells.get(j * nx + i) ?? []) if (home[m] && Math.abs(nodes[m].y - t.y) < 1 && nodes[m].mode === t.mode && Math.hypot(nodes[m].x - t.x, nodes[m].z - t.z) < cell) return true;
        if (!known.has(key(t))) { known.add(key(t)); q.push(t); }
      }
    }
    return false;
  };
  const near = (a, c2) => Math.hypot(a.x - c2.x, a.z - c2.z) < 8 && a.mode === c2.mode;
  const verdict = [], traps = [];
  for (let n = 0; n < nodes.length; n++) {
    if (home[n]) continue;
    let v = verdict.find((v) => near(v.at, nodes[n]));
    if (!v) verdict.push((v = { at: nodes[n], out: escapes(n) }));
    if (!v.out) traps.push([nodes[n].x, nodes[n].z, nodes[n].y, nodes[n].mode]);
  }

  // Open spots inside the walking limits that no route reaches.
  const seen = new Set(); for (const s of nodes) seen.add(s.j * nx + s.i);
  const l = data.limits, inside = (x, z) => {
    if (!l.length) return true;
    let in_ = false;
    for (let k = 0; k < l.length; k += 4) if (l[k + 1] > z !== l[k + 3] > z && x < ((l[k + 2] - l[k]) * (z - l[k + 1])) / (l[k + 3] - l[k + 1]) + l[k]) in_ = !in_;
    return in_;
  };
  const missed = [];
  for (let j = 1; j < Math.floor((b.maxZ - b.minZ) / cell); j++) for (let i = 1; i < nx - 1; i++) {
    if (seen.has(j * nx + i)) continue;
    const x = X(i), z = Z(j); if (!inside(x, z)) continue;
    const ice = c.inWater(x, z), y = ice ? c.iceY : c.groundAt(x, z);
    if (c.free(x, z, y, 0.6)) missed.push({ x, z, ice });
  }
  // Every few metres of every street: did the bot get close?
  const deadStreets = [];
  for (const st of data.streets) for (let k = 1; k < st.line.length; k++) {
    const [ax, az] = st.line[k - 1], [bx, bz] = st.line[k], len = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t < len; t += 4) {
      const x = ax + ((bx - ax) * t) / len, z = az + ((bz - az) * t) / len; if (!inside(x, z) || x < b.minX + 4 || x > b.maxX - 4 || z < b.minZ + 4 || z > b.maxZ - 4) continue;
      const i = Math.round((x - b.minX) / cell), j = Math.round((z - b.minZ) / cell), r = Math.ceil(6 / cell); let got = false;
      for (let u = -r; u <= r && !got; u++) for (let v = -r; v <= r && !got; v++) got = seen.has((j + v) * nx + i + u);
      if (!got) deadStreets.push([x, z, st.name]);
    }
  }
  window.bot = { nodes, edges, home, drive, set, here, invariants, inside };
  return { count: nodes.length, ice: nodes.filter((s) => s.mode === 'skate').length, edges: edges.length / 3, streets: data.streets.length, hops: edges.filter((v, i) => i % 3 === 2 && v).length,
    traps, deadStreets, missed, events };
}
