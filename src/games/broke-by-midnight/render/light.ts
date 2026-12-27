/** What lights the room beside the baked light: one lamp for the shadows of whatever moves, and what shiny things mirror. */
import * as THREE from 'three';
import type { Mood } from '../../../render/light';
import air from './baked/air.webp?url';
import floor from './baked/floor.webp?url';
import { GRID, MOST } from './lamps';

/** Strength of the light from everywhere, when nothing special is going on. */
export const SOFT = 0.3;
/** And in the golden minute. */
export const GOLD = 1.3;

/** A dim warm hall with long lamps: brass gets bright streaks and dark edges, and nothing turns white. */
function hall(): THREE.Scene {
  const scene = new THREE.Scene();
  const shell = new THREE.SphereGeometry(20, 32, 16);
  const low = new THREE.Color(0x3e2a30), mid = new THREE.Color(0x665c56), high = new THREE.Color(0x343638), c = new THREE.Color();
  const pos = shell.attributes.position, colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 20;
    c.copy(mid).lerp(y < 0 ? low : high, Math.min(1, Math.abs(y) * 1.6)).multiplyScalar(2.2).toArray(colors, i * 3);
  }
  shell.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (color: number, bright: number, w: number, h: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(bright), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  for (const x of [-7, 7]) panel(0xffecd2, 10, 2, 16, x, 10, 0);
  for (const z of [-13, 13]) for (const x of [-9, 0, 9]) panel(0xffe4c4, 8, 1.2, 4, x, 3, z);
  for (const x of [-14, 14]) panel(0xffe4c4, 7, 1.4, 5, x, 3, 0);
  panel(0x39c8c0, 2, 9, 4, 0, 4.5, -15);
  return scene;
}

export const casino: Mood = {
  direction: [5, 16, 7], sun: [0xffe2bc, 1.6], sky: [0xfff0de, 0x6a4648, SOFT],
  fog: [0x18251e, 0.006], air: 0, zenith: false, exposure: 1.95,
  glow: 0.48, bloom: 1.25, contrast: 1.23, saturation: 1.09, skin: [1.1, 1.21, 0.84], reflections: [hall(), 0.5],
  baked: { air, floor, grid: GRID, most: MOST, levels: [2.9 * Math.PI, 1.7, 0.3, 1.4] },
};
