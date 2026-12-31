import * as THREE from 'three';
import type { Character, LookModule, Who } from './contract';

/** The two main characters in one place in the scene, of which one is out: for the rest of the game this is simply the character. */
export class Cast implements Character {
  readonly object = new THREE.Group();
  readonly all: Record<Who, Character>;
  constructor(module: LookModule, private who: Who) {
    this.all = { man: module.createCharacter({ who: 'man' }), vrouw: module.createCharacter({ who: 'vrouw' }) };
    for (const c of Object.values(this.all)) this.object.add(c.object); this.choose(who);
  }
  choose(who: Who) { this.who = who; for (const [k, c] of Object.entries(this.all)) c.object.visible = k === who; }
  get feet() { return this.all[this.who].feet; }
  setFade(a: number) { for (const c of Object.values(this.all)) c.setFade?.(a); }
  update(dt: number, state: Parameters<Character['update']>[1]) { this.object.updateMatrixWorld(); this.all[this.who].update(dt, state); }
}
