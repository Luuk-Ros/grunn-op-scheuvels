import * as THREE from 'three';
import { Mood, type QualityName, type TimeOfDay } from '../src';
/** Klein podium voor testpagina's: ?t=schemer&q=high&cam=x,y,z,tx,ty,tz&shot=1. Met shot=1 loopt er geen teken-lus. */
export function stage(cam: number[] = [0, 1.7, 8, 0, 1.5, 0], fov = 55) {
  const p = new URLSearchParams(location.search), shot = p.has('shot');
  document.body.style.cssText = 'margin:0;overflow:hidden;background:#111';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: shot, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(+(p.get('fov') ?? fov), innerWidth / innerHeight, 0.1, 2500);
  const c = p.get('cam')?.split(',').map(Number) ?? cam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]);
  const look = new Mood({ renderer, scene, camera, quality: (p.get('q') as QualityName) ?? 'high', time: (p.get('t') as TimeOfDay) ?? 'schemer' });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); look.resize(); });
  const focus = new THREE.Vector3(c[3], 0, c[5]);
  /** `frame(dt)` wordt voor elk beeld aangeroepen. In shot-stand stuurt tools/shot.mjs window.step(dt, tekenen). */
  function run(frame: (dt: number) => void = () => {}) {
    const step = (dt: number, draw = true) => { frame(dt); look.update(dt, focus); if (draw) look.render(); };
    (window as any).step = step; (window as any).look = look; (window as any).ready = true;
    if (shot) return; let last = performance.now();
    renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); });
  }
  return { renderer, scene, camera, look, focus, params: p, run };
}
