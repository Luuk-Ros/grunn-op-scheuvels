import * as THREE from 'three';

/** An enamel number plate that hangs in front of the house that was searched for. */
export class HousePlate {
  private readonly sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, fog: false, toneMapped: false, depthWrite: false }));
  private y = 0;
  constructor(scene: THREE.Scene) { this.sprite.visible = false; this.sprite.name = 'huisnummer'; this.sprite.center.set(0.5, 0); scene.add(this.sprite); }

  show(number: string, [x, y, z]: [number, number, number]) {
    const el = document.createElement('canvas'), c = el.getContext('2d')!, font = '600 118px "Barlow", system-ui, sans-serif';
    c.font = font; const w = Math.max(190, Math.ceil(c.measureText(number).width) + 90); el.width = w; el.height = 236;
    const plate = (pad: number, fill: string, r: number) => { c.fillStyle = fill; c.beginPath(); c.roundRect(pad, pad, w - pad * 2, 176 - pad * 2, r); c.fill(); };
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(w / 2 - 34, 168); c.lineTo(w / 2 + 34, 168); c.lineTo(w / 2, 228); c.closePath(); c.fill();
    plate(2, '#ffffff', 24); plate(11, '#1d3f8f', 17);
    c.font = font; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(number, w / 2, 94);
    this.sprite.material.map?.dispose(); const map = new THREE.CanvasTexture(el); map.colorSpace = THREE.SRGBColorSpace; this.sprite.material.map = map; this.sprite.material.needsUpdate = true;
    this.sprite.scale.set((1.15 * w) / 236, 1.15, 1); this.y = y; this.sprite.position.set(x, y, z); this.sprite.visible = true;
  }
  update(elapsed: number) { if (this.sprite.visible) this.sprite.position.y = this.y + Math.sin(elapsed * 2) * 0.07; }
}
