import * as THREE from 'three';
import { Kit, paint } from '../../party/kit';
import { clear, LACQUER, moving, NIGHT } from '../../render/deco';
import { BRASS, WOOD } from '../../render/furniture';
import type { Scene, Tables } from '../../render/tables';
import { PUSHER } from '../../sim/room';
import { FALL, piles, PRESS } from './rules';

const lane = (i: number) => (i - 1) * 0.92;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const GOLD = 0xffbc39;
const disk = (k: Kit, x: number, y: number, z: number) => {
  k.tube('metal', 0xeb9221, 0.111, 0.111, 0.046, { x, y, z }, 20);
  k.tube('satin', GOLD, 0.108, 0.108, 0.007, { x, y: y + 0.024, z }, 20);
  k.ring('metal', 0xffe994, 0.095, 0.006, { x, y: y + 0.028, z, rx: Math.PI / 2 });
  k.box('metal', 0xffdf6c, 0.068, 0.005, 0.068, { x, y: y + 0.03, z, ry: Math.PI / 4 }, 0);
};

export function scene(tables: Tables, [s]: number[]): Scene {
  const { x, z } = PUSHER;
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  tables.root.add(root);
  const blade = new Kit();
  blade.box('metal', 0xa36023, 2.8, 0.2, 0.69, { y: 1.24 });
  blade.box('metal', BRASS, 2.81, 0.035, 0.71, { y: 1.34 });
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    blade.box('glow', 0xffcd58, 0.097, 0.022, 0.01, { x: lane(i) + side * 0.036, y: 1.24, z: 0.349, rz: side * 0.65 });
  }
  const shelf = moving(blade);
  const token = new Kit();
  disk(token, 0, 0, 0);
  const coin = moving(token);
  const coins = new THREE.InstancedMesh(coin.geometry, coin.material, 24);
  coins.frustumCulled = false;
  const pose = new THREE.Object3D();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.84, 1.36, 1.59), clear(0xffedcc, 0.22));
  glass.position.set(0, 1.66, 0.04);
  const title = paint(960, 88, (g, w, h) => {
    g.font = '900 76px Georgia, serif';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = '#45111a';
    g.fillText('COIN PUSHER', w / 2, h / 2 + 7);
    g.fillStyle = '#ffdb84';
    g.fillText('COIN PUSHER', w / 2, h / 2 + 3);
    for (const x of [70, w - 70]) for (let i = -2; i <= 2; i++) {
      g.save(); g.translate(x, 81); g.rotate(i * 0.48);
      g.fillRect(-4, -66, 8, 44); g.restore();
    }
  });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.69, 0.244), new THREE.MeshBasicMaterial({ map: title, transparent: true }));
  plaque.position.set(0, 2.418, 0.825);
  root.add(shelf, coins, glass, plaque);
  return {
    camera({ x, z, eye, target, box }) {
      eye.set(x, 2.37, z + 3.86);
      target.set(x, 1.53, z);
      box(x, 1.58, z + 0.15, 3.1, 2.12, 1.16);
    },
    still({ k }) {
      k.from(x, 0, z);
      k.box('wood', WOOD, 3.15, 0.75, 1.7, { y: 0.39 }, 0.09);
      k.box('satin', LACQUER, 3.15, 0.6, 0.21, { y: 0.64, z: 0.77 }, 0.06);
      k.box('metal', BRASS, 2.85, 0.39, 0.14, { y: 0.715, z: 0.853 }, 0.06);
      k.box('matte', NIGHT, 2.77, 0.31, 0.12, { y: 0.715, z: 0.879 }, 0.06);
      k.box('felt', 0xad1329, 2.72, 0.058, 0.21, { y: 0.59, z: 0.93 });
      k.box('satin', 0x07362e, 3, 1.65, 0.15, { y: 1.62, z: -0.78 });
      k.box('metal', BRASS, 2.93, 0.08, 1.37, { y: 0.98, z: -0.08 });
      k.box('felt', 0x5d1a17, 2.89, 0.03, 1.35, { y: 1.02, z: -0.08 });
      for (const side of [-1, 1]) {
        k.box('wood', LACQUER, 0.17, 1.5, 1.69, { x: side * 1.51, y: 1.61 }, 0.075);
        k.box('metal', BRASS, 0.054, 1.5, 0.048, { x: side * 1.46, y: 1.61, z: 0.828 });
        for (let i = 0; i < 8; i++) k.ball('glow', 0xffcb70, 0.027, { x: side * 1.525, y: 1.055 + i * 0.17, z: 0.844, bright: 1.8 });
      }
      k.box('satin', LACQUER, 3.2, 0.35, 1.63, { y: 2.415 }, 0.13);
      for (const y of [2.28, 2.555]) k.box('metal', BRASS, 3.14, 0.03, 0.14, { y, z: 0.763 });
      for (let i = -8; i <= 8; i++) k.ball('glow', 0xffd568, 0.039, { x: i * 0.174, y: 2.62 - i * i * 0.0007, z: 0.72, bright: 1.8 });
      for (let i = 0; i < 3; i++) {
        const x = lane(i);
        k.box('metal', BRASS, 0.53, 0.21, 0.32, { x, y: 2.02, z: -0.575 });
        k.box('matte', NIGHT, 0.43, 0.13, 0.07, { x, y: 2.02, z: -0.44 });
        k.box('glow', 0xffbf55, 0.28, 0.02, 0.065, { x, y: 2.072, z: -0.403 });
        for (let j = -2; j <= 2; j++) k.box('metal', BRASS, 0.024, 0.23, 0.03, { x: x + j * 0.109, y: 1.727, z: -0.687, rz: -j * 0.36 });
        for (let j = 0; j < 4; j++) for (let r = 0; r < 3; r++) {
          const height = 1 + (j * 3 + r * 2 + i) % (4 - r);
          for (let n = 0; n < height; n++) disk(k, x + (j - 1.5) * 0.229 + Math.sin(j * 3 + n + i) * 0.01, 1.06 + n * 0.055, -0.07 + r * 0.222 + 0.026 * Math.cos(j + i * 2));
        }
      }
      k.from();
    },
    frame(w) {
      const t = w.tables[s], b = t.bets[0], age = w.clock - t.since;
      const dropping = t.phase === 'run', tipping = t.phase === 'deal';
      const stroke = dropping ? clamp((age - 0.45) / 0.7) : tipping ? 1 - clamp((age - 0.19) / 0.46) : 0;
      shelf.position.z = -0.56 + 0.29 * stroke;
      let count = 0;
      const put = (x: number, y: number, z: number, tilt: number) => {
        pose.position.set(x, y, z);
        pose.rotation.x = tilt;
        pose.updateMatrix();
        coins.setMatrixAt(count++, pose.matrix);
      };
      piles(t).forEach((size, i) => {
        const playing = i === b?.pick, take = playing && tipping ? t.result[0] : 0;
        const n = size + Number(playing && (dropping || tipping));
        for (let j = 0; j < n; j++) {
          const col = [0, -1, 1][j % 3], top = Math.floor(j / 3);
          const entering = playing && dropping && j === size;
          const landing = entering ? clamp(age / 0.43) : 1;
          const slide = entering ? clamp((age - 0.43) / (PRESS - 0.43)) : 1;
          const spill = j >= n - take ? clamp((age - (n - 1 - j) * 0.035) / (FALL - 0.25)) : 0;
          const lip = 0.536 + Math.min(n, 6) * 0.015 - Math.abs(col) * 0.04;
          const height = 1.079 + top * 0.057;
          put(lane(i) + col * 0.232 * slide + 0.055 * Math.sin(j * 4 + i) * slide,
            2.01 - 0.616 * landing ** 2 + (height - 1.394) * slide - (height - 0.65) * spill ** 2,
            -0.37 + 0.26 * landing + (lip + 0.11) * slide + (0.984 - lip) * Math.sin(spill * Math.PI / 2),
            (1 - landing) * 5 + spill * Math.PI * 2 + (0.05 + 0.045 * n) * slide * (1 - spill));
        }
      });
      if (t.phase === 'done') {
        for (let j = 0; j < t.result[0]; j++) {
          const col = [0, -1, 1][j % 3];
          put(lane(b.pick) + col * 0.232, 0.65 + 0.055 * Math.floor(j / 3), 0.984, 0);
        }
      }
      coins.count = count;
      coins.instanceMatrix.needsUpdate = true;
    },
  };
}
