// Lichamen vooraf gebouwd: het uitrekenen van de vormen kost de browser seconden, inlezen een paar milliseconden.
import * as THREE from 'three';
import { buildBody, PLAYERS, type Body, type BodySpec } from './character-body';
import { peopleSpecs } from './people';
import { QUALITY, type QualityName } from './quality';

const TYPES = { Float32Array, Uint32Array, Uint16Array, Int16Array, Uint8Array, Int8Array };
type TypeName = keyof typeof TYPES;
type Part = [type: TypeName, offset: number, length: number, size: number, normalized: boolean];
export interface Entry { key: string; attributes: Record<string, Part>; index: Part; slots: Part; shades: Part; joints: Body['joints'] }

const keyOf = (s: BodySpec) => JSON.stringify(Object.entries(s).sort(([a], [b]) => (a < b ? -1 : 1)));
const entries = new Map<string, Entry & { data: ArrayBuffer }>();
/** Zoveel stappen per eenheid blijven over; onzichtbaar fijn, en het bestand wordt drie keer zo klein. */
const STEPS: Record<string, number> = { position: 8000, uv: 2000, aKind: 1, shades: 250 };

export interface PackedBodies { list: Entry[]; data: Uint8Array; /** [plek, aantal, bytes per getal, getallen per punt, stappen] */ sections: [number, number, number, number, number][] }

/** Alle lichamen die het spel op deze kwaliteit gebruikt. */
export function packBodies(quality: QualityName): PackedBodies {
  const chunks: Uint8Array[] = [], list: Entry[] = [], sections: PackedBodies['sections'] = []; let at = 0;
  const put = (k: string, a: THREE.TypedArray, size = 1, normalized = false): Part => {
    // Normalen in 256 stappen.
    if (a instanceof Int16Array) a = a.map((v) => Math.max(-32512, Math.min(32512, Math.round(v / 256) * 256)));
    const o = at, b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4;
    if (a.BYTES_PER_ELEMENT > 1) sections.push([o, a.length, a.BYTES_PER_ELEMENT, size, a instanceof Float32Array ? STEPS[k] : 0]);
    chunks.push(b, new Uint8Array(pad)); at += b.length + pad; return [a.constructor.name as TypeName, o, a.length, size, normalized];
  };
  const q = QUALITY[quality];
  for (const [key, spec] of new Map([...Object.values(PLAYERS).map((p) => ({ ...p, detail: q.detail })), ...peopleSpecs(q)].map((s) => [keyOf(s), s]))) {
    const { geometry: g, slots, shades, joints } = buildBody(spec), attributes: Entry['attributes'] = {};
    for (const [k, a] of Object.entries(g.attributes)) attributes[k] = put(k, a.array, a.itemSize, a.normalized);
    list.push({ key, attributes, index: put('index', g.index!.array), slots: put('slots', slots), shades: put('shades', shades), joints });
  }
  const data = new Uint8Array(at); let o = 0; for (const c of chunks) { data.set(c, o); o += c.length; }
  return { list, data, sections };
}

export function loadBodies(list: Entry[], data: ArrayBuffer) { for (const e of list) entries.set(e.key, { ...e, data }); }

/** Het lichaam uit het bestand, of ter plekke gebouwd als het er niet in zit. */
export function getBody(spec: BodySpec): Body {
  const e = entries.get(keyOf(spec)); if (!e) return buildBody(spec);
  const get = ([type, o, n]: Part) => new TYPES[type](e.data, o, n), g = new THREE.BufferGeometry();
  for (const [k, p] of Object.entries(e.attributes)) g.setAttribute(k, new THREE.BufferAttribute(get(p), p[3], p[4]));
  g.setIndex(new THREE.BufferAttribute(get(e.index), 1));
  return { geometry: g, slots: get(e.slots) as Uint8Array, shades: get(e.shades) as Float32Array, joints: e.joints };
}
