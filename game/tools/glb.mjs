// Minimal GLB reader for the map tiles: triangles, plain (uncompressed) accessors, node transforms ignored.
import fs from 'node:fs';

const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${file} is geen GLB`);
  const jsonLen = b.readUInt32LE(12), json = JSON.parse(b.toString('utf8', 20, 20 + jsonLen)), bin = b.subarray(20 + jsonLen + 8);
  const accessor = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type];
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? n * T.BYTES_PER_ELEMENT, out = new T(a.count * n);
    const dv = new DataView(bin.buffer, bin.byteOffset + start), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](k * stride + c * T.BYTES_PER_ELEMENT, true);
    return out;
  };
  const used = (json.extensionsRequired ?? []).filter((e) => e !== 'KHR_mesh_quantization');
  if (used.length) throw new Error(`${file}: extensies niet ondersteund: ${used}`);
  return json.meshes.flatMap((m) => m.primitives.map((p) => ({
    index: p.indices === undefined ? null : accessor(p.indices),
    attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, i]) => [k, accessor(i)])),
  })));
}
