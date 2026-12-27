import * as THREE from 'three';

/**
 * Alle houdingen van de mensen in één texture, één keer per beeld naar de videokaart. Met een eigen texture per persoon (zoals three
 * het doet) wacht de kaart bij elke persoon op een nieuwe upload; gemeten op een M1 was dat 4 ms per beeld bij vijftig mensen.
 * Waar iemands botten beginnen staat in bindMatrix[0][3], dat bij een gewone bindMatrix altijd 0 is.
 */
let patched = false;
/** Moet vóór de eerste shader gebeuren. */
export function installPoses() {
  if (patched) return; patched = true; const C = THREE.ShaderChunk;
  const swap = (chunk: 'skinning_pars_vertex' | 'skinning_vertex' | 'skinnormal_vertex', from: string, to: string) => { if (!C[chunk].includes(from)) throw new Error(`[look] ${chunk} is anders in deze three-versie`); C[chunk] = C[chunk].replace(from, to); };
  swap('skinning_pars_vertex', 'int j = int( i ) * 4;', 'int j = ( int( i ) + int( bindMatrix[ 0 ][ 3 ] + 0.5 ) ) * 4;');
  swap('skinning_vertex', 'bindMatrix * vec4( transformed, 1.0 )', 'vec4( ( bindMatrix * vec4( transformed, 1.0 ) ).xyz, 1.0 )');
  swap('skinnormal_vertex', 'bindMatrixInverse * skinMatrix * bindMatrix', 'bindMatrixInverse * skinMatrix * mat4( vec4( bindMatrix[ 0 ].xyz, 0.0 ), bindMatrix[ 1 ], bindMatrix[ 2 ], bindMatrix[ 3 ] )');
}

const ROW = 32, M = new THREE.Matrix4();
export class Poses {
  private data = new Float32Array(0); private texture?: THREE.DataTexture; private used = 0; private members: { mesh: THREE.SkinnedMesh; at: number }[] = [];
  /** Aanroepen na mesh.bind met een eenheidsmatrix. */
  add(mesh: THREE.SkinnedMesh) { const s = mesh.skeleton; this.members.push({ mesh, at: this.used }); mesh.bindMatrix.elements[3] = this.used; this.used += s.bones.length; s.update = () => {}; mesh.parent!.matrixWorldAutoUpdate = false; }
  /** Als iedereen er is. */
  finish() {
    const rows = Math.max(1, Math.ceil(this.used / ROW)); this.data = new Float32Array(rows * ROW * 16); this.texture = new THREE.DataTexture(this.data, ROW * 4, rows, THREE.RGBAFormat, THREE.FloatType); this.texture.needsUpdate = true;
    for (const { mesh } of this.members) mesh.skeleton.boneTexture = this.texture;
  }
  /** Schrijft wie zichtbaar is, en stuurt alles in één keer. */
  flush() {
    let any = false;
    for (const { mesh, at } of this.members) {
      const root = mesh.parent!; if (!root.visible) continue; any = true; root.matrixWorldAutoUpdate = true; root.updateMatrixWorld(true); root.matrixWorldAutoUpdate = false;
      const { bones, boneInverses } = mesh.skeleton; for (let i = 0; i < bones.length; i++) M.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).toArray(this.data, (at + i) * 16);
    }
    if (any && this.texture) this.texture.needsUpdate = true;
  }
  dispose() { for (const { mesh } of this.members) mesh.skeleton.boneTexture = null; this.texture?.dispose(); }
}
