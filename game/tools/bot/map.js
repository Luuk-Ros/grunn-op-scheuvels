// Runs inside the game page. Draws a plan of the city with the reached ground and a numbered red dot per problem.
export function map({ spots, scale }) {
  const { data } = window.spel, { nodes } = window.bot, l = data.limits;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const grow = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
  for (let i = 0; i < l.length; i += 2) grow(l[i], l[i + 1]);
  if (!l.length) for (const s of nodes) grow(s.x, s.z);
  x0 -= 20; z0 -= 20; x1 += 20; z1 += 20;
  const canvas = document.createElement('canvas'); canvas.width = Math.round((x1 - x0) * scale); canvas.height = Math.round((z1 - z0) * scale) + 90;
  const c = canvas.getContext('2d'), X = (x) => (x - x0) * scale, Z = (z) => (z - z0) * scale + 90;
  c.fillStyle = '#e9e6df'; c.fillRect(0, 0, canvas.width, canvas.height);
  const fill = (rings, colour) => {
    c.beginPath();
    for (const r of rings) { r.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.closePath(); }
    c.fillStyle = colour; c.fill('evenodd');
  };
  for (const w of data.water) fill([w.outer, ...w.holes], '#a9cfe6');
  for (const s of nodes) c.fillStyle = s.mode === 'skate' ? '#7fbbe0' : '#bcd9b0', c.fillRect(X(s.x) - 1.1 * scale, Z(s.z) - 1.1 * scale, 2.2 * scale, 2.2 * scale);
  for (const b of data.buildings) fill(b.r.map((f) => f.reduce((o, v, i) => (i % 2 ? o : [...o, [v, f[i + 1]]]), [])), '#8d8782');
  for (const d of data.decks) fill([d.outer, ...d.holes], 'rgba(150,105,70,0.55)');
  c.strokeStyle = '#555'; c.setLineDash([8, 6]); c.beginPath(); for (let i = 0; i < l.length; i += 4) { c.moveTo(X(l[i]), Z(l[i + 1])); c.lineTo(X(l[i + 2]), Z(l[i + 3])); } c.stroke(); c.setLineDash([]);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const s of [...spots].reverse()) { // the serious ones last, on top
    c.beginPath(); c.arc(X(s.x), Z(s.z), s.serious ? 15 : 5, 0, 7); c.fillStyle = s.serious ? '#d3231d' : '#e8871e'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    if (!s.serious) continue;
    c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.fillText(String(s.nr), X(s.x), Z(s.z) + 1);
  }
  c.fillStyle = '#222'; c.textAlign = 'left'; c.font = 'bold 30px sans-serif'; c.fillText('Testbot: waar gaat het mis?', 20, 28);
  c.font = '19px sans-serif'; c.fillText('rood = vastlopen, vallen of ergens doorheen   oranje = onbereikbaar of zichtbare fout   groen = daar liep de bot   blauw = daar schaatste de bot', 20, 66);
  return canvas.toDataURL('image/png').split(',')[1];
}
