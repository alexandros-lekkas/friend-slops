/** The things friends can play with while they wait at the gates. Geometry is
 * baked once; only the ball and the frog move. */
import * as THREE from 'three';
import { Clay } from '../render/clay';
import { MOSSY, WOOD_X } from '../render/patterns';
import { ground, LEVEL } from './layout';
import { barX, barZ, KEYS, LOG, width } from './pond';
import { BALL, PADS, type Recess } from './recess';

const plank = { color: '#8b5d3b', pattern: WOOD_X, bevel: 0.045, rough: 0.018 };

function furniture() {
  const c = new Clay(731);
  // The worn crown of a fallen oak is the tightrope. Roots and bark make its
  // ends read as a trunk growing from the bank, not a floating beam.
  c.tube([[LOG.x, 0.3, LOG.z - LOG.half - 0.52], [LOG.x, 0.32, LOG.z - 1.8], [LOG.x, 0.3, LOG.z + 1.8], [LOG.x, 0.24, LOG.z + LOG.half + 0.52]],
    t => 0.49 - 0.07 * t, { color: '#705038', pattern: WOOD_X, sides: 12, steps: 20 });
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = LOG.z + side * (LOG.half + 0.25 + i * 0.17);
    c.tube([[LOG.x, 0.19, z], [LOG.x + (i - 1.5) * 0.22, -0.05, z + side * 0.36]], 0.09 - i * 0.011,
      { color: '#65462f', pattern: WOOD_X, sides: 6 });
  }
  for (let i = 0; i < 13; i++) {
    const z = LOG.z - LOG.half + i * LOG.half * 2 / 12;
    c.tube([[LOG.x - 0.31, 0.43, z], [LOG.x - 0.25, 0.47, z + 0.1]], 0.023,
      { color: '#9c7650', sides: 4 });
  }
  for (const z of [LOG.z - 2.7, LOG.z + 2.3])
    c.blob([LOG.x - 0.34, 0.48, z], [0.13, 0.045, 0.27], { color: '#60703b', pattern: MOSSY, fine: 5 });

  // One xylophone-like run of eight resonant wooden slats. Reeds and a low
  // crossbar show that this is deliberately built at foot height.
  for (const x of [barX - 0.67, barX + 0.67]) {
    c.box([x, LEVEL - 0.01, 3.36], [0.11, 0.14, 7.9], { ...plank, color: '#654b31' });
    for (let i = 0; i < 8; i++) c.box([x, LEVEL + 0.02, barZ(i)], [0.17, 0.18, 0.29], plank);
  }
  for (let i = 0; i < KEYS.length; i++) {
    const z = barZ(i), w = width(i);
    c.box([barX, LEVEL + 0.09, z], [w, 0.14, 0.59], { ...plank, color: i % 2 ? '#a87343' : '#bd8751', bevel: 0.06 });
    for (const side of [-1, 1]) c.blob([barX + side * (w / 2 - 0.12), LEVEL + 0.17, z],
      [0.035, 0.013, 0.035], { color: '#49382b', fine: 5 });
  }
  const mesh = c.mesh();
  mesh.castShadow = false;
  return mesh;
}

function ball() {
  const c = new Clay(244);
  c.blob([0, 0, 0], [BALL, BALL, BALL], { color: '#c17b4c', fine: 12, lump: 0.025 });
  for (let k = 0; k < 3; k++) c.at([0, 0, 0], [k * Math.PI / 3, k * 0.64, 0], () => {
    c.tube(Array.from({ length: 17 }, (_, i) => {
      const a = i * Math.PI * 2 / 16;
      return [BALL * 1.012 * Math.cos(a), BALL * 1.012 * Math.sin(a), 0] as const;
    }), 0.012, { color: '#e5c798', sides: 4, steps: 16 });
  });
  return c.mesh();
}

function frog() {
  const c = new Clay(479);
  c.blob([0, 0.16, 0], [0.31, 0.18, 0.25], { color: '#6b923e', fine: 9 });
  c.blob([0, 0.18, 0.19], [0.24, 0.13, 0.16], { color: '#b5b868', fine: 8 });
  for (const side of [-1, 1]) {
    c.blob([side * 0.21, 0.29, -0.11], [0.105, 0.12, 0.11], { color: '#7b9f48', fine: 7 });
    c.blob([side * 0.21, 0.34, -0.025], [0.047, 0.055, 0.033], { color: '#171d18', fine: 7 });
    c.tube([[side * 0.23, 0.14, -0.06], [side * 0.37, 0.03, -0.12], [side * 0.41, 0.02, 0.12]],
      0.07, { color: '#66863e', sides: 6, steps: 4 });
  }
  const mesh = c.mesh();
  mesh.castShadow = false;
  return mesh;
}

export class Field {
  readonly root = new THREE.Group();
  private rolling = ball();
  private hopping = frog();
  constructor() { this.root.add(furniture(), this.rolling, this.hopping); }
  update(recess: Recess, _bodies: readonly unknown[], dt: number, _time: number) {
    this.rolling.position.set(recess.x, ground(recess.x, recess.z) + BALL + recess.y, recess.z);
    this.rolling.rotation.z += recess.vx * dt / BALL;
    this.rolling.rotation.x -= recess.vz * dt / BALL;
    const a = PADS[recess.from], b = PADS[recess.to], u = recess.hop;
    this.hopping.position.set(a[0] + (b[0] - a[0]) * u,
      Math.max(0, ground(a[0], a[1])) + 0.09 + Math.sin(Math.PI * u) * 0.54,
      a[1] + (b[1] - a[1]) * u);
    this.hopping.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  }
}
