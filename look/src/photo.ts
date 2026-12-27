// Echt metselwerk (foto van Poly Haven, CC0) op de gevels en kademuren. Zonder de bestanden blijft alles zoals het was.
import * as THREE from 'three';

export const PHOTO_FILES = ['baksteen_kleur', 'baksteen_relief'] as const;

const blank = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); blank.needsUpdate = true;
export const photoUniforms = {
  uPhotoOn: { value: 0 },
  uBrickCol: { value: blank as THREE.Texture }, uBrickNor: { value: blank as THREE.Texture },
};

let loading: Promise<void> | undefined;
/** Haalt de foto's op uit `base` en zet ze aan zodra ze er allemaal zijn. */
export function loadPhotos(base: string, anisotropy = 8): Promise<void> {
  return (loading ??= Promise.all(PHOTO_FILES.map((f) => new THREE.TextureLoader().loadAsync(`${base}${encodeURIComponent(f)}.jpg`))).then((list) => {
    const keys = ['uBrickCol', 'uBrickNor'] as const;
    list.forEach((t, i) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; if (PHOTO_FILES[i].endsWith('kleur')) t.colorSpace = THREE.SRGBColorSpace; photoUniforms[keys[i]].value = t; });
    photoUniforms.uPhotoOn.value = 1;
  }).catch(() => {}));
}
