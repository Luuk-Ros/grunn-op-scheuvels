// Gedeelde CC0-fototexturen van Poly Haven op gevels, straten, daken, kades en houtwerk. Zonder de bestanden blijft alles zoals het was.
import * as THREE from 'three';

export const PHOTO_FILES = [
  'baksteen_kleur', 'baksteen_relief',
  'klinker_kleur', 'klinker_relief',
  'pleister_kleur', 'pleister_relief',
  'dak_kleur', 'dak_relief',
  'beton_kleur', 'beton_relief',
  'hout_kleur', 'hout_relief',
] as const;

const PHOTO_KEYS = [
  'uBrickCol', 'uBrickNor',
  'uCobbleCol', 'uCobbleNor',
  'uPlasterCol', 'uPlasterNor',
  'uRoofCol', 'uRoofNor',
  'uConcreteCol', 'uConcreteNor',
  'uWoodCol', 'uWoodNor',
] as const;

const makeBlank = (rgba: [number, number, number, number]) => {
  const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
  t.needsUpdate = true;
  return t;
};
const blankCol = makeBlank([128, 128, 128, 255]);
const blankNor = makeBlank([128, 128, 255, 255]);

export const photoUniforms = {
  uPhotoOn: { value: 0 },
  uBrickCol: { value: blankCol as THREE.Texture }, uBrickNor: { value: blankNor as THREE.Texture },
  uCobbleCol: { value: blankCol as THREE.Texture }, uCobbleNor: { value: blankNor as THREE.Texture },
  uPlasterCol: { value: blankCol as THREE.Texture }, uPlasterNor: { value: blankNor as THREE.Texture },
  uRoofCol: { value: blankCol as THREE.Texture }, uRoofNor: { value: blankNor as THREE.Texture },
  uConcreteCol: { value: blankCol as THREE.Texture }, uConcreteNor: { value: blankNor as THREE.Texture },
  uWoodCol: { value: blankCol as THREE.Texture }, uWoodNor: { value: blankNor as THREE.Texture },
};

let loading: Promise<void> | undefined;
/** Haalt de foto's op uit `base` en zet ze aan zodra ze er allemaal zijn. */
export function loadPhotos(base: string, anisotropy = 8): Promise<void> {
  return (loading ??= Promise.all(PHOTO_FILES.map((f) => new THREE.TextureLoader().loadAsync(`${base}${encodeURIComponent(f)}.jpg`))).then((list) => {
    list.forEach((t, i) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      t.colorSpace = PHOTO_FILES[i].endsWith('kleur') ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      photoUniforms[PHOTO_KEYS[i]].value = t;
    });
    photoUniforms.uPhotoOn.value = 1;
  }).catch(() => {}));
}
