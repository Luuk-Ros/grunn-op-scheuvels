import * as THREE from 'three';
import type { LightSource, Look, LookModule, MaterialName, Prop, Quality, Shop } from '../contract';
import { onLevelGround } from '../dressing';
import { release } from '../memory';
import type { Collision } from './collision';
import { geometryOfBuffer, loadChunk } from './load';
import type { WorldChunkMeta, WorldData } from './load';

const MAX_CONCURRENT = 3;
const LOAD_ALL_CONCURRENT = 4;
const UNLOAD_MARGIN = 300;
const SCAN_MOVE_DIST = 5;
const SCAN_INTERVAL = 0.2;
const RETRY_DELAY_MS = 5000;
const DEFAULT_VIEW = 1000;

const OWN_MATERIAL: Partial<Record<string, MaterialName>> = {
  pave: 'road',
  berg: 'snow',
  coping: 'snow',
  rail: 'bridge',
  bak: 'road',
};
const CAST_SHADOW_LAYERS = new Set(['wall', 'roof', 'bridge', 'rail', 'quay', 'hout', 'berg', 'beton']);
const SKIP_REFLECTION_RE = /straat|terras/;

type DistantEntry = { object: THREE.Object3D; center: THREE.Vector3; reach: number };
type QualityProp = Prop & { setQuality?(q: Quality): void };

interface LoadedChunk {
  meta: WorldChunkMeta;
  meshes: THREE.Mesh[];
  props: QualityProp[];
  distantEntries: Set<DistantEntry>;
  shops: Shop[];
}

export interface StreamerOptions {
  data: WorldData;
  scene: THREE.Scene;
  look: Look;
  module: LookModule;
  collision: Collision;
  noMesh: Set<number>;
  hiddenDecks: Set<number>;
  distant: DistantEntry[];
  ground: Set<THREE.Object3D>;
  extraMaterials: Record<string, THREE.Material>;
  streetFn: (x: number, z: number, nx: number, nz: number) => number;
  behind: (x: number, z: number) => boolean;
  inTown: <T extends { x: number; z: number }>(l: T[]) => T[];
  quality: Quality;
  view?: number;
  /** Loads less of the city at once, for a phone that ran out of memory. */
  sparing?: boolean;
  /** Keeps the shapes in main memory, for the tests. */
  keep?: boolean;
}

export interface StreamerStats {
  totalChunks: number;
  loadedChunks: number;
  inflight: number;
  initialBytes: number;
  totalBytes: number;
  loadedBytes: number;
}

function radiusFor(q: Quality): number {
  return q === 'low' ? 320 : 520;
}

function chunkDistance(meta: WorldChunkMeta, x: number, z: number): number {
  return Math.hypot(meta.cx - x, meta.cz - z) - meta.radius;
}

/** Streams city chunks in and out around the player, keeping GPU and memory usage bounded. */
export class WorldStreamer {
  private readonly opts: StreamerOptions;
  private readonly chunks: WorldChunkMeta[];
  private readonly view: number;
  private readonly coreBytes: number;
  private readonly totalBytes: number;
  private readonly loaded = new Map<string, LoadedChunk>();
  private readonly inflight = new Map<string, Promise<void>>();
  private readonly retryAfter = new Map<string, number>();
  private readonly stamped = new Set<string>();

  private loadRadius: number;
  private unloadRadius: number;
  private initialBytes = 0;
  private pinnedAll = false;
  private isVisible = true;
  private lastFocusX = 0;
  private lastFocusZ = 0;
  private lastScanX = 0;
  private lastScanZ = 0;
  private scanTimer = 0;
  private scanned = false;
  private lastPaused = false;

  constructor(opts: StreamerOptions) {
    this.opts = opts;
    this.chunks = opts.data.chunks ?? [];
    this.view = opts.view ?? DEFAULT_VIEW;
    this.coreBytes = opts.data.coreBytes ?? 0;
    this.totalBytes = this.coreBytes + this.chunks.reduce((sum, m) => sum + m.bytes, 0);
    this.loadRadius = opts.sparing ? 200 : radiusFor(opts.quality);
    this.unloadRadius = this.loadRadius + UNLOAD_MARGIN;
  }

  /** Loads and activates all chunks within loadRadius of (x, z) before gameplay starts. */
  async ensureAt(x: number, z: number, onProgress?: (f: number) => void): Promise<Shop[]> {
    this.lastFocusX = x;
    this.lastFocusZ = z;
    this.lastScanX = x;
    this.lastScanZ = z;
    this.scanTimer = 0;
    this.scanned = true;

    const targets = this.chunks
      .filter((m) => chunkDistance(m, x, z) <= this.loadRadius)
      .sort((a, b) => chunkDistance(a, x, z) - chunkDistance(b, x, z));

    if (targets.length === 0) {
      this.initialBytes = this.coreBytes;
      onProgress?.(1);
      return [];
    }

    let done = 0;
    await this.runPool(targets, MAX_CONCURRENT, true, () => {
      done++;
      onProgress?.(done / targets.length);
    });

    const shops: Shop[] = [];
    let chunkBytes = 0;
    for (const meta of targets) {
      const entry = this.loaded.get(meta.id);
      if (!entry) continue;
      chunkBytes += meta.bytes;
      shops.push(...entry.shops);
    }
    this.initialBytes = this.coreBytes + chunkBytes;
    return shops;
  }

  /** Updates active chunk props and streams chunks around focus. Pass dt = 0 to force an immediate distance check. */
  update(dt: number, focus: THREE.Vector3, paused = false): void {
    this.lastFocusX = focus.x;
    this.lastFocusZ = focus.z;
    this.lastPaused = paused;

    for (const entry of this.loaded.values()) {
      for (const prop of entry.props) prop.update?.(dt, focus);
    }

    if (paused) return;

    this.scanTimer += dt;
    const moved = Math.hypot(focus.x - this.lastScanX, focus.z - this.lastScanZ);
    const shouldScan = dt === 0 || !this.scanned || moved > SCAN_MOVE_DIST || this.scanTimer >= SCAN_INTERVAL;
    if (!shouldScan) return;

    this.scanned = true;
    this.lastScanX = focus.x;
    this.lastScanZ = focus.z;
    this.scanTimer = 0;

    if (!this.pinnedAll) {
      for (const [id, entry] of this.loaded) {
        if (chunkDistance(entry.meta, focus.x, focus.z) > this.unloadRadius) {
          this.unload(id);
        }
      }
    }
    this.scheduleMissing(focus.x, focus.z, MAX_CONCURRENT);
  }

  /** Updates streaming radii for the new quality level and forwards it to active chunk props. */
  setQuality(q: Quality): void {
    this.loadRadius = this.opts.sparing ? 200 : radiusFor(q);
    this.unloadRadius = this.loadRadius + UNLOAD_MARGIN;
    for (const entry of this.loaded.values()) {
      for (const prop of entry.props) prop.setQuality?.(q);
    }
  }

  /** Waits until all chunks within loadRadius of the last focus are fetched and activated. */
  async waitIdle(): Promise<void> {
    for (;;) {
      this.scheduleMissing(this.lastFocusX, this.lastFocusZ, MAX_CONCURRENT);
      if (this.inflight.size === 0) break;
      await Promise.all([...this.inflight.values()]);
    }
  }

  /** Pins and loads every remaining chunk in the world. */
  async loadAll(): Promise<void> {
    this.pinnedAll = true;
    const pending = this.chunks.filter((m) => !this.loaded.has(m.id));
    await this.runPool(pending, LOAD_ALL_CONCURRENT, true);
    while (this.inflight.size > 0) {
      await Promise.all([...this.inflight.values()]);
    }
  }

  /** Shows or hides all currently loaded chunk meshes and props, and applies to future activations. */
  visible(on: boolean): void {
    this.isVisible = on;
    for (const entry of this.loaded.values()) {
      for (const mesh of entry.meshes) mesh.visible = on;
      for (const prop of entry.props) prop.object.visible = on;
    }
  }

  stats(): StreamerStats {
    let loadedBytes = this.coreBytes;
    for (const entry of this.loaded.values()) loadedBytes += entry.meta.bytes;
    return {
      totalChunks: this.chunks.length,
      loadedChunks: this.loaded.size,
      inflight: this.inflight.size,
      initialBytes: this.initialBytes,
      totalBytes: this.totalBytes,
      loadedBytes,
    };
  }

  private async runPool(
    targets: WorldChunkMeta[],
    concurrency: number,
    rethrow: boolean,
    onItem?: () => void,
  ): Promise<void> {
    let next = 0;
    const workers = Array.from({ length: Math.min(concurrency, targets.length) }, async () => {
      while (next < targets.length) {
        const meta = targets[next++];
        if (!this.loaded.has(meta.id)) {
          await this.fetchChunk(meta, rethrow);
        }
        onItem?.();
      }
    });
    await Promise.all(workers);
  }

  private scheduleMissing(x: number, z: number, limit: number): void {
    const slots = limit - this.inflight.size;
    if (slots <= 0) return;

    const now = performance.now();
    const candidates = this.chunks
      .filter((m) => {
        if (this.loaded.has(m.id) || this.inflight.has(m.id)) return false;
        const retryAt = this.retryAfter.get(m.id);
        if (retryAt !== undefined && now < retryAt) return false;
        return chunkDistance(m, x, z) <= this.loadRadius;
      })
      .sort((a, b) => chunkDistance(a, x, z) - chunkDistance(b, x, z));

    for (const meta of candidates.slice(0, slots)) {
      void this.fetchChunk(meta, false).finally(() => {
        if (!this.lastPaused) this.scheduleMissing(this.lastFocusX, this.lastFocusZ, MAX_CONCURRENT);
      });
    }
  }

  private fetchChunk(meta: WorldChunkMeta, rethrow: boolean): Promise<void> {
    const existing = this.inflight.get(meta.id);
    if (existing) return existing;

    const task = loadChunk(meta)
      .then((bin) => {
        this.retryAfter.delete(meta.id);
        this.activate(meta, bin);
      })
      .catch((err) => {
        this.retryAfter.set(meta.id, performance.now() + RETRY_DELAY_MS);
        if (rethrow) throw err;
        console.error(`chunk ${meta.id} laden mislukt`, err);
      })
      .finally(() => {
        this.inflight.delete(meta.id);
      });

    this.inflight.set(meta.id, task);
    return task;
  }

  private activate(meta: WorldChunkMeta, bin: ArrayBuffer): void {
    if (this.loaded.has(meta.id)) return;
    if (!this.pinnedAll && chunkDistance(meta, this.lastFocusX, this.lastFocusZ) > this.unloadRadius) {
      return;
    }

    const {
      scene,
      look,
      module,
      collision,
      noMesh,
      hiddenDecks,
      distant,
      ground,
      extraMaterials,
      streetFn,
      behind,
      inTown,
    } = this.opts;
    const materials = look.materials as Record<string, THREE.Material | undefined>;

    const meshes: THREE.Mesh[] = [];
    const distantEntries = new Set<DistantEntry>();
    const chunkWalls: THREE.Mesh[] = [];
    const chunkHout: THREE.Mesh[] = [];
    const chunkSnow: THREE.BufferGeometry[] = [];
    const chunkPave: THREE.BufferGeometry[] = [];
    const extraLights: LightSource[] = [];

    for (const e of meta.meshes) {
      if (e.deck !== undefined && hiddenDecks.has(e.deck)) continue;
      const geometry = geometryOfBuffer(bin, e, noMesh);
      const material = materials[e.layer] ?? extraMaterials[e.layer] ?? materials[OWN_MATERIAL[e.layer] ?? 'snow'];
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${e.layer} ${e.tile}`;
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      mesh.castShadow = CAST_SHADOW_LAYERS.has(e.layer);
      mesh.visible = this.isVisible;

      if (e.layer === 'wall') chunkWalls.push(mesh);
      else if (e.layer === 'hout') chunkHout.push(mesh);
      if (e.layer === 'snow') chunkSnow.push(geometry);
      else if (e.layer === 'road' || e.layer === 'pave') chunkPave.push(geometry);

      scene.add(mesh);
      meshes.push(mesh);

      if (e.layer !== 'ice') {
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        const sphere = geometry.boundingSphere!;
        const dEntry: DistantEntry = { object: mesh, center: sphere.center, reach: sphere.radius + this.view };
        distant.push(dEntry);
        distantEntries.add(dEntry);
        ground.add(mesh);
      }
      if (SKIP_REFLECTION_RE.test(mesh.name)) look.skipReflection?.(mesh);
    }

    const chunkShops = chunkWalls.length > 0
      ? inTown((module.openShops?.(chunkWalls, streetFn) ?? []).filter((s) => !behind(s.x, s.z)))
      : [];

    const chunkProps: QualityProp[] = [];
    const addProp = (p: QualityProp | undefined) => {
      if (p) chunkProps.push(p);
    };
    if (chunkShops.length > 0) {
      addProp(module.createShopfronts?.(onLevelGround(chunkShops, collision), []));
    }
    if (chunkWalls.length > 0) {
      addProp(module.createIcicles?.(chunkWalls));
      if (look.materials.wall) {
        addProp(module.createGables?.(chunkWalls, look.materials.wall, streetFn));
      }
    }

    const groundAt = (x: number, z: number) => collision.groundAt(x, z);
    for (const m of chunkWalls) extraLights.push(...(look.dress?.(m, groundAt) ?? []));
    for (const m of chunkHout) extraLights.push(...(look.dress?.(m, groundAt) ?? []));

    for (const prop of chunkProps) {
      prop.object.visible = this.isVisible;
      scene.add(prop.object);
    }

    if (!this.opts.keep) for (const mesh of meshes) release(mesh);
    if (!this.stamped.has(meta.id)) {
      this.stamped.add(meta.id);
      if (chunkSnow.length > 0 || chunkPave.length > 0 || extraLights.length > 0) {
        look.addCityChunk?.(chunkSnow, chunkPave, extraLights);
      }
    }

    this.loaded.set(meta.id, { meta, meshes, props: chunkProps, distantEntries, shops: chunkShops });
  }

  private unload(id: string): void {
    const entry = this.loaded.get(id);
    if (!entry) return;

    const { scene, ground, distant } = this.opts;
    for (const mesh of entry.meshes) {
      scene.remove(mesh);
      ground.delete(mesh);
      this.opts.look.unskipReflection?.(mesh);
      mesh.geometry.dispose();
    }

    if (entry.distantEntries.size > 0) {
      let write = 0;
      for (let i = 0; i < distant.length; i++) {
        const item = distant[i];
        if (!entry.distantEntries.has(item)) distant[write++] = item;
      }
      distant.length = write;
    }

    for (const prop of entry.props) {
      scene.remove(prop.object);
      prop.dispose?.();
    }

    this.loaded.delete(id);
  }
}
