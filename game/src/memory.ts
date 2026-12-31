// Phones close a page that uses too much memory, open it again by themselves, and give up after the second time.
import * as THREE from 'three';
import { store } from './ui/i18n';

/** True when the previous visit ended without a goodbye while the game was on the screen: the browser closed it. */
export function crashedBefore(): boolean {
  const crashed = store.get('bezig') === '1', mark = () => store.set('bezig', document.hidden ? '' : '1');
  // A page in the background may be cleared away at any moment; that is no crash.
  mark(); document.addEventListener('visibilitychange', mark);
  addEventListener('pagehide', () => store.set('bezig', '')); addEventListener('pageshow', mark);
  return crashed;
}

/** After a crash the game keeps to its light version for a week. */
export const light = {
  on: () => Date.now() - Number(store.get('licht') ?? 0) < 7 * 864e5,
  remember: () => store.set('licht', String(Date.now())),
};

const packed = new WeakSet<THREE.BufferGeometry>();
const still = (o: THREE.Object3D): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !(o instanceof THREE.SkinnedMesh) && !o.geometry.morphAttributes.position;

/** Rewrites what stands still in this object with smaller numbers and shared corners: about half the memory for the same picture.
 * Strings of lamps wait until their light has been counted, corner by corner (`lamps`). */
export function compact(root: THREE.Object3D, lamps = false) {
  root.traverse((o) => {
    if (!still(o) || packed.has(o.geometry) || (!lamps && (o.material as THREE.Material).name === 'bulb')) return;
    const g = o.geometry; packed.add(g); shareCorners(g);
    const N = g.attributes.normal, C = g.attributes.color, n = g.attributes.position.count;
    // Four bytes for each normal, the last one unused: the video card of a phone wants steps of four.
    if (N?.itemSize === 3 && N.array instanceof Float32Array) {
      const a = new Int8Array(n * 4), from = N.array; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(from[i * 3 + k] * 127);
      g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, 4), 3, 0, true));
    }
    // Lamps are brighter than 1 and keep their large numbers.
    if (C?.itemSize === 3 && C.array instanceof Float32Array && C.array.every((v) => v >= 0 && v <= 1)) {
      const a = new Uint16Array(n * 4), from = C.array; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(from[i * 3 + k] * 65535);
      g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, 4), 3, 0, true));
    }
  });
}

/** Most walls are built from loose rectangles, a b c a c d. Those need four corners, not six. */
function shareCorners(g: THREE.BufferGeometry) {
  const list = Object.values(g.attributes), n = g.attributes.position.count;
  if (g.index || n < 60 || n % 3 || !list.every((a) => a instanceof THREE.BufferAttribute && a.array instanceof Float32Array)) return;
  const from = list.map((a) => [a.array, a.itemSize] as const);
  const same = (i: number, j: number) => from.every(([a, s]) => { for (let k = 0; k < s; k++) if (a[i * s + k] !== a[j * s + k]) return false; return true; });
  const keep = new Uint32Array(n), index = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i += 3) {
    const pair = i > 0 && same(i, i - 3) && same(i + 1, i - 1);
    for (let k = 0; k < 3; k++) if (pair && k < 2) index[i + k] = index[k ? i - 1 : i - 3]; else { index[i + k] = m; keep[m++] = i + k; }
  }
  if (m > n * 0.85) return;
  list.forEach((a, q) => {
    const [old, s] = from[q], to = new Float32Array(m * s); for (let i = 0; i < m; i++) for (let k = 0; k < s; k++) to[i * s + k] = old[keep[i] * s + k];
    g.setAttribute(Object.keys(g.attributes)[q], new THREE.BufferAttribute(to, s, a.normalized));
  });
  g.setIndex(new THREE.BufferAttribute(m < 65536 ? Uint16Array.from(index) : index, 1));
}

/** From here on the shapes only live on the video card: the copy in main memory goes as soon as they arrive there. */
export function release(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!still(o)) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    for (const a of [...Object.values(g.attributes), g.index]) {
      const b = a instanceof THREE.InterleavedBufferAttribute ? a.data : a; if (!b) continue;
      b.onUpload(() => { b.array = new (b.array.constructor as Uint8ArrayConstructor)(0); });
    }
  });
}

/** Hands the large drawn textures to the video card and empties the canvases they were drawn on, which saves well over 100 MB. `largest` shrinks what is bigger than that. */
export function freeCanvases(renderer: THREE.WebGLRenderer, scene: THREE.Scene, largest = Infinity) {
  const found = new Map<HTMLCanvasElement, Set<THREE.Texture>>();
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material; if (!m) return;
    for (const one of Array.isArray(m) ? m : [m]) for (const t of Object.values(one)) {
      if (!(t instanceof THREE.CanvasTexture)) continue;
      const c = t.image as HTMLCanvasElement; if (c.width * c.height < 512 * 512) continue; // the small ones are redrawn, such as the house plate
      const l = found.get(c); if (l) l.add(t); else found.set(c, new Set([t]));
    }
  });
  for (const [c, list] of found) {
    const k = Math.max(c.width / largest, c.height / (largest * 2)); let small: HTMLCanvasElement | null = null;
    if (k > 1) {
      small = document.createElement('canvas'); small.width = Math.round(c.width / k); small.height = Math.max(1, Math.round(c.height / k));
      const x = small.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, small.width, small.height);
      for (const t of list) { if (t.version) t.dispose(); t.image = small; t.needsUpdate = true; }
    }
    for (const t of list) renderer.initTexture(t);
    c.width = c.height = 0; if (small) small.width = small.height = 0;
  }
}
