// Polygon helpers for the bake step. A "paths" value is a list of rings [[x,z],...]; clipping runs in whole millimetres.
import ClipperLib from 'clipper-lib';

const S = 1000, { Clipper, ClipType, PolyType, PolyFillType, PolyTree } = ClipperLib;
const toC = (paths) => paths.map((r) => r.map(([x, z]) => ({ X: Math.round(x * S), Y: Math.round(z * S) })));
const fromC = (paths) => paths.map((r) => r.map((p) => [p.X / S, p.Y / S]));

function run(type, subject, clip, fill = PolyFillType.pftNonZero) {
  const c = new Clipper(), out = [];
  c.AddPaths(toC(subject), PolyType.ptSubject, true);
  if (clip?.length) c.AddPaths(toC(clip), PolyType.ptClip, true);
  c.Execute(type, out, fill, fill);
  return fromC(out);
}
export const rect = (x0, z0, x1, z1) => [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]];
export const intersect = (a, b) => run(ClipType.ctIntersection, a, b);
export const difference = (a, b) => run(ClipType.ctDifference, a, b);
const wind = (r, positive) => ((signedArea(r) > 0) === positive ? r : [...r].reverse());
/** union(rings) merges outer rings that may overlap; union([outer], holes) also cuts holes, whatever their direction. */
export const union = (paths, holes) => holes
  ? run(ClipType.ctDifference, paths.map((r) => wind(r, true)), holes.map((r) => wind(r, true)))
  : run(ClipType.ctUnion, paths, []);

/** Shrinks an area by d metres. */
export function inset(paths, d) {
  const o = new ClipperLib.ClipperOffset(2, 50), out = [];
  o.AddPaths(toC(paths), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  o.Execute(out, -d * S);
  return fromC(out);
}
/** Groups rings into polygons with holes. */
export function polygonsOf(paths) {
  const c = new Clipper(), tree = new PolyTree(), out = [];
  c.AddPaths(toC(paths), PolyType.ptSubject, true);
  c.Execute(ClipType.ctUnion, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  const walk = (node) => {
    for (const o of node.Childs()) {
      out.push({ outer: fromC([o.Contour()])[0], holes: fromC(o.Childs().map((h) => h.Contour())) });
      for (const h of o.Childs()) walk(h);
    }
  };
  walk(tree);
  return out;
}
export function signedArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a / 2;
}
export function inRing(x, z, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
export const inPoly = (x, z, p) => inRing(x, z, p.outer) && !p.holes.some((h) => inRing(x, z, h));
export const polyIndex = (polys) => (x, z) => polys.some((p) => inPoly(x, z, p));
