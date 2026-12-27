// Runs inside the game page after explore(). Compares every place the bot reached with what is drawn there:
// something visible through the body, or no visible ground under the feet.
export function look() {
  const { scene } = window.spel, { nodes } = window.bot, G = 2;
  const cells = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096;
  for (const s of nodes) cells.set(key(Math.floor(s.x / G), Math.floor(s.z / G)), []);
  scene.updateMatrixWorld(true);
  const meshes = [], names = [];
  const walk = (o, name) => {
    // The player's own character and other skaters move.
    // The game hides far-off landmarks; they count all the same.
    if ((!o.visible && o.parent !== scene) || /speler|mensen|lucht|sneeuwval|gloed|lichtvlek|damp|adem|sporen/i.test(o.name)) return;
    name = o.name || name;
    if (o.isMesh && !o.isSkinnedMesh) meshes.push([o, name]);
    for (const k of o.children) walk(k, name);
  };
  walk(scene, '');
  const e = new Float64Array(16);
  for (const [mesh, name] of meshes) {
    const g = mesh.geometry, pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count, id = names.push(name || mesh.type) - 1;
    const count = mesh.isInstancedMesh ? mesh.count : 1, m = mesh.matrixWorld.clone(), local = m.clone();
    for (let c = 0; c < count; c++) {
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(c, local); m.multiplyMatrices(mesh.matrixWorld, local); }
      for (let k = 0; k < 16; k++) e[k] = m.elements[k];
      for (let t = 0; t + 2 < n; t += 3) {
        const v = [];
        for (let k = 0; k < 3; k++) {
          const i = index ? index.getX(t + k) : t + k, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          v.push([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]);
        }
        const x0 = Math.min(v[0][0], v[1][0], v[2][0]), x1 = Math.max(v[0][0], v[1][0], v[2][0]), z0 = Math.min(v[0][2], v[1][2], v[2][2]), z1 = Math.max(v[0][2], v[1][2], v[2][2]);
        if (x1 - x0 > 600 || z1 - z0 > 600) continue; // sky dome or far backdrop
        for (let i = Math.floor((x0 - 0.3) / G); i <= Math.floor((x1 + 0.3) / G); i++) for (let j = Math.floor((z0 - 0.3) / G); j <= Math.floor((z1 + 0.3) / G); j++) cells.get(key(i, j))?.push([v, id]);
      }
    }
  }
  // Part of a triangle between two heights, seen from above.
  const clip = (poly, limit, keep) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ina = keep * (a[1] - limit) >= 0, inb = keep * (b[1] - limit) >= 0;
      if (ina) out.push(a);
      if (ina !== inb) { const t = (limit - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, limit, a[2] + (b[2] - a[2]) * t]); }
    }
    return out;
  };
  const distance = (poly, x, z) => {
    let inside = false, d = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, , az] = poly[j], [bx, , bz] = poly[i], ex = bx - ax, ez = bz - az, l = ex * ex + ez * ez, t = l ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)) : 0;
      d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
      if (az > z !== bz > z && x < (ex * (z - az)) / ez + ax) inside = !inside;
    }
    return inside ? 0 : d;
  };
  // Height of a triangle straight below or above (x, z), or null.
  const heightAt = ([a, b, c], x, z) => {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) return null;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, w = 1 - u - v;
    return u < -1e-6 || v < -1e-6 || w < -1e-6 ? null : u * a[1] + v * b[1] + w * c[1];
  };
  const through = [], floating = [], sunk = [];
  for (const s of nodes) {
    const list = cells.get(key(Math.floor(s.x / G), Math.floor(s.z / G)));
    let hit = null, ground = -Infinity, cover = null;
    for (const [v, id] of list) {
      const lo = Math.min(v[0][1], v[1][1], v[2][1]), hi = Math.max(v[0][1], v[1][1], v[2][1]);
      if (lo > s.y + 1.5) continue;
      const h = heightAt(v, s.x, s.z);
      if (h !== null && h <= s.y + 0.6) { if (h > ground) { ground = h; cover = id; } }
      if (hit === null && hi >= s.y + 0.55 && lo <= s.y + 1.5) {
        const part = clip(clip(v, s.y + 0.55, 1), s.y + 1.5, -1);
        if (part.length && distance(part, s.x, s.z) < 0.15) hit = id;
      }
    }
    if (hit !== null) through.push({ x: s.x, z: s.z, y: s.y, mode: s.mode, what: names[hit] });
    if (s.y - ground > 0.45) floating.push({ x: s.x, z: s.z, y: s.y, mode: s.mode, gap: ground === -Infinity ? null : s.y - ground });
    else if (ground - s.y > 0.3) sunk.push({ x: s.x, z: s.z, y: s.y, mode: s.mode, gap: ground - s.y, what: names[cover] });
  }
  return { meshes: meshes.length, through, floating, sunk };
}
