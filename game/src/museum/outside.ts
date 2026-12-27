// What the exhibition shows of itself on the street: two banners beside the entrance, stars of light on the tower, and warm light at the door.
import * as THREE from 'three';
import type { Prop } from '../contract';

const AXIS = -2.15, DECK = 4.5, WEST = 6.6, SANS = '"Rethink Sans Variable", system-ui, sans-serif';
const star = (g: CanvasRenderingContext2D, x: number, y: number, r: number, turn = 0) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + turn, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); };
/** Two metres wide, nine high: a name that climbs up, with stars behind it. */
function banner(back: string, ink: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'), w = 256, h = 1152; c.width = w; c.height = h; const g = c.getContext('2d')!; g.fillStyle = back; g.fillRect(0, 0, w, h);
  [[128, 150, 150, '#ffffff22'], [128, 150, 96, accent], [128, 150, 46, back]].forEach(([x, y, r, f]) => { g.fillStyle = f as string; star(g, x as number, y as number, r as number); });
  g.save(); g.translate(w / 2 + 6, 1096); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `800 226px ${SANS}`; g.letterSpacing = '-9px'; g.fillText('BOWIE', 0, 4, 780); g.restore();
  g.fillStyle = accent; g.fillRect(0, h - 26, w, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildOutside(shared?: { uTime: { value: number }; uNight: { value: number } }): Prop {
  const o = new THREE.Group(); o.name = 'museum buiten'; o.position.set(240, 0, 530); o.rotation.y = 0.083; const time = shared?.uTime ?? { value: 0 }, night = shared?.uNight ?? { value: 1 }, cloth: THREE.MeshStandardMaterial[] = [], steel = new THREE.MeshStandardMaterial({ color: '#3b3f49', roughness: 0.5, metalness: 0.5 });
  // Local metres: x runs away from the forecourt, z across.
  void document.fonts?.load(`800 40px ${SANS}`).catch(() => {}).then(() => { for (const [i, m] of cloth.entries()) { m.map = m.emissiveMap = banner(...COLOURS[i]); m.needsUpdate = true; } });
  for (const [i, s] of [-1, 1].entries()) {
    const m = new THREE.MeshStandardMaterial({ map: banner(...COLOURS[i]), roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0.3, side: THREE.DoubleSide }); m.emissiveMap = m.map; cloth.push(m); const g = new THREE.PlaneGeometry(2, 9, 6, 24), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, 0.035 * Math.sin(p.getY(k) * 1.3 + i) * Math.min(1, (4.5 - p.getY(k)) / 2)); g.computeVertexNormals();
    const b = new THREE.Mesh(g, m); b.rotation.y = -Math.PI / 2; b.position.set(WEST - 0.24, 9.9, AXIS + s * 3.95); b.castShadow = b.receiveShadow = true; o.add(b); for (const y of [5.42, 14.42]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.16, 8).rotateX(Math.PI / 2), steel); r.position.set(WEST - 0.24, y, b.position.z); o.add(r); for (const k of [-0.9, 0.9]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.03), steel); a.position.set(WEST - 0.12, y, b.position.z + k); o.add(a); } }
  }
  // Stars that climb the gold after dark, thrown onto it by lamps on the forecourt.
  const beam = new THREE.ShaderMaterial({ uniforms: { uT: time, uNight: night }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vP; attribute vec2 aAt; void main(){ vP=aAt; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uT,uNight; varying vec2 vP; float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float star(vec2 p,float r){ float k=1.256637; float a=abs(mod(atan(p.x,p.y)+k*.5,k)-k*.5); vec2 q=length(p)*vec2(sin(a),cos(a)); vec2 e=vec2(sin(k*.5),cos(k*.5))*r*.42-vec2(0.,r),w=q-vec2(0.,r); return (e.y*w.x-e.x*w.y)/length(e); }
    void main(){ float dark=smoothstep(.25,.7,uNight); if(dark<.01) discard; vec3 c=vec3(0.); for(int i=0;i<11;i++){ float k=float(i),f=fract(h1(k)+uT*(.010+.012*h1(k+5.))); vec2 o=vec2(h1(k+9.)*31.,14.5+f*20.); vec2 q=vP-o; q.x=mod(q.x+15.5,31.)-15.5; float a=uT*(.10+.12*h1(k+2.))*(h1(k+3.)>.5?1.:-1.); q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; float r=1.1+1.7*h1(k+4.),d=star(q,r); float line=(1.-smoothstep(0.,.2,abs(d)))*.9+smoothstep(-.05,.05,d)*.16; vec3 t=k<4.?vec3(.30,.75,1.):k<8.?vec3(1.,.30,.55):vec3(1.,.95,.80); c+=t*line*smoothstep(0.,.12,f)*(1.-smoothstep(.75,1.,f)); }
    c*=(1.-smoothstep(30.5,32.1,vP.y)); gl_FragColor=vec4(c*.62*dark,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const face = (a: [number, number], b: [number, number], s0: number) => { const g = new THREE.BufferGeometry(), l = Math.hypot(b[0] - a[0], b[1] - a[1]), y0 = 13, y1 = 32.1, P = [[a, y0, s0], [b, y0, s0 + l], [b, y1, s0 + l], [a, y0, s0], [b, y1, s0 + l], [a, y1, s0]] as [[number, number], number, number][]; g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap(([p, y]) => [p[0], y, p[1]]), 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(P.flatMap(([, y, s]) => [s, y]), 2)); return g; };
  for (const g of [face([26.75, -7.45], [6.55, -7.45], -20.2), face([6.55, -7.45], [6.55, 3.45], 0), face([6.55, 3.45], [26.75, 3.45], 10.9)]) { beam.side = THREE.DoubleSide; const m = new THREE.Mesh(g, beam); m.renderOrder = 3; o.add(m); }
  // Light that falls out of the open porch onto the snow.
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 6.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uNight: night }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uNight; varying vec2 vP; void main(){ float u=4.3-vP.x; float w=1.45+max(0.,u-1.7)*.28; float a=(1.-smoothstep(w-.25,w+.5,abs(vP.y)))*exp(-max(0.,u-1.4)*.42)*(1.-smoothstep(5.,8.6,u)); gl_FragColor=vec4(vec3(1.,.56,.22)*a*mix(.02,.24,uNight),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); spill.position.set(8.15 - 4.3, DECK + 0.075, AXIS); spill.renderOrder = 3; o.add(spill);
  return { object: o, update(_, p) { const d = Math.hypot(p.x - 256, p.z - 531); o.visible = d < 420; for (const m of cloth) m.emissiveIntensity = 0.06 + 0.5 * night.value; } };
}
const COLOURS: [string, string, string][] = [['#d8432c', '#fff3da', '#f6c343'], ['#1c2a6b', '#fff3da', '#ff7a4d']];
