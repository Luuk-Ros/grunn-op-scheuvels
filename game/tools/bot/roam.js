// Runs inside the game page after explore(). Skates and walks to random far places without ever stopping, the way a
// player would, and writes down where it stops making progress.
export function roam({ minutes, seed }) {
  const { player: p, collision: c, data } = window.spel, { nodes, edges, home, invariants } = window.bot, DT = 1 / 60;
  const idle = { forward: false, back: false, turn: 0, fast: false, jump: false, step: false };
  // Stuck for a real player too? Try every direction, forwards and backwards, and see how far that gets.
  const free = () => {
    const from = { x: p.pos.x, y: p.pos.y, z: p.pos.z, mode: p.mode };
    let far = 0;
    for (let k = 0; k < 24 && far < 2; k++) for (const [back, hop, jump] of [[false, false, false], [true, false, false], [false, true, false], [false, false, true]]) {
      window.bot.set(from, (k * Math.PI) / 12);
      for (let t = 0; t < 150; t++) p.step(DT, { ...idle, forward: !back, back, step: hop && p.offer !== null, jump: jump && t % 40 === 0 });
      far = Math.max(far, Math.hypot(p.pos.x - from.x, p.pos.z - from.z));
    }
    window.bot.set(from, 0);
    return far >= 2;
  };
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = Array.from({ length: nodes.length }, () => []);
  for (let e = 0; e < edges.length; e += 3) if (home[edges[e + 1]]) out[edges[e]].push([edges[e + 1], edges[e + 2]]);
  const goals = nodes.map((_, n) => n).filter((n) => home[n]), stuck = [];
  let at = 0, steps = 0, km = 0, trips = 0, snags = 0;
  const put = (n) => { const s = nodes[n]; window.bot.set(s, rnd() * 6.28); };
  put(0);
  while (steps < minutes * 3600) {
    // Breadth-first route from here to a random place.
    const goal = goals[Math.floor(rnd() * goals.length)], from = new Int32Array(nodes.length).fill(-1), hop = new Uint8Array(nodes.length), q = [at];
    from[at] = at;
    for (let h = 0; h < q.length && from[goal] < 0; h++) for (const [m, jump] of out[q[h]]) if (from[m] < 0) { from[m] = q[h]; hop[m] = jump; q.push(m); }
    if (from[goal] < 0) { at = 0; put(0); steps += 1; continue; }
    const path = []; for (let n = goal; n !== at; n = from[n]) path.push(n); path.reverse();
    let k = 0, since = 0, mark = { x: p.pos.x, z: p.pos.z }; const trail = [];
    while (k < path.length && steps < minutes * 3600) {
      // Aim a little ahead, but never past a step on or off the quay.
      for (let a = Math.min(path.length - 1, k + 4); a >= k; a--) { const s = nodes[path[a]]; if (Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < 1.5 && Math.abs(s.y - p.pos.y) < 1.5) { k = a + 1; since = 0; break; } }
      if (k >= path.length) break;
      let aim = k; while (aim < path.length - 1 && aim < k + 2 && !hop[path[aim]]) aim++;
      const t = nodes[path[aim]], jumping = hop[path[aim]] === 1;
      const off = Math.atan2(-(t.x - p.pos.x), -(t.z - p.pos.z)) - p.heading, turn = Math.atan2(Math.sin(off), Math.cos(off));
      const slow = p.mode === 'skate' && (Math.abs(turn) > 0.6 || jumping) && p.speed > 2.5;
      const x = p.pos.x, z = p.pos.z, y = p.pos.y;
      p.step(DT, { forward: !slow && Math.abs(turn) < 1.2, back: slow, turn: Math.max(-1, Math.min(1, turn * 3)), fast: false, jump: rnd() < 0.001, step: jumping && p.offer !== null });
      steps++; km += Math.hypot(p.pos.x - x, p.pos.z - z) / 1000;
      if (steps % 30 === 0) trail.push([p.pos.x, p.pos.z, p.heading]);
      if (!invariants({ x, y, z, mode: p.mode })) { at = 0; put(0); k = path.length; break; }
      if (++since > 6 * 60) {
        // Six seconds without reaching the next point. Really stuck if it also barely moved.
        if (Math.hypot(p.pos.x - mark.x, p.pos.z - mark.z) < 1.5) {
          const spot = { x: p.pos.x, z: p.pos.z, mode: p.mode, heading: p.heading, towards: [t.x, t.z], hits: [...new Set(c.resolve({ x: p.pos.x - Math.sin(p.heading) * 0.05, z: p.pos.z - Math.cos(p.heading) * 0.05 }, p.pos.y, 0.36).map((h) => h.wall.kind))] };
          if (free()) snags++; else stuck.push(spot);
        }
        break;
      }
      if (since % (3 * 60) === 0) mark = { x: p.pos.x, z: p.pos.z };
    }
    if (k >= path.length) { trips++; at = goal; }
    else {
      // Carry on from the closest known place.
      let best = 0, d = Infinity;
      for (const n of goals) { const s = nodes[n], e = Math.hypot(s.x - p.pos.x, s.z - p.pos.z) + Math.abs(s.y - p.pos.y) * 3 + (s.mode === p.mode ? 0 : 3); if (e < d) { d = e; best = n; } }
      at = best; if (d > 1) put(best);
    }
  }
  return { minutes, km, trips, snags, stuck };
}
