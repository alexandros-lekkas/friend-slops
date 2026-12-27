import * as THREE from 'three';
import { Kit, paint } from '../../party/kit';
import { LACQUER, moving, NIGHT } from '../../render/deco';
import { BRASS, WOOD } from '../../render/furniture';
import type { Scene, Tables } from '../../render/tables';
import { PUSHER } from '../../sim/room';
import { FALL, lane, piles, PRESS } from './rules';

import { bead, canopy, tokens } from './metal';
import { watch } from '../pins';
const clamp = (x: number) => Math.min(1, Math.max(0, x));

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
  const coins = tokens();
  watch(coins);
  const pose = new THREE.Object3D();
  const glass = canopy();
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
  plaque.position.set(0, 2.418, 0.405);
  root.add(shelf, coins, glass, plaque);
  const beam = paint(128, 128, (g, w, h) => {
    const light = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, h);
    light.addColorStop(0, '#ffb33390'); light.addColorStop(1, '#ffa62300');
    g.fillStyle = light; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, '#fff0'); fade.addColorStop(0.5, '#fff'); fade.addColorStop(1, '#fff0');
    g.fillStyle = fade; g.fillRect(0, 0, w, h);
  });
  const lamp = new THREE.MeshBasicMaterial({ map: beam, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const cone = new THREE.PlaneGeometry(0.88, 0.83, 1, 1);
  cone.attributes.position.setX(0, -0.17); cone.attributes.position.setX(1, 0.17);
  for (let i = 0; i < 3; i++) {
    const light = new THREE.Mesh(cone, lamp);
    light.position.set(lane(i), 1.55, -0.29);
    root.add(light);
  }
  return {
    camera({ x, z, eye, target, box }) {
      eye.set(x, 2.29, z + 3.56);
      target.set(x, 1.53, z);
      box(x, 1.464, z + 0.29, 2.96, 1.95, 0.88);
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
        bead(k, side * 1.46);
        k.box('wood', LACQUER, 0.17, 1.5, 0.29, { x: side * 1.51, y: 1.61, z: -0.61 }, 0.075);
        for (let i = 0; i < 8; i++) k.ball('glow', 0xffcb70, 0.028, { x: side * 1.51, y: 1.055 + i * 0.17, z: -0.452, bright: 1.8 });
      }
      k.box('satin', LACQUER, 3.2, 0.35, 0.78, { y: 2.415 }, 0.13);
      for (const y of [2.28, 2.555]) k.box('metal', BRASS, 3.14, 0.03, 0.14, { y, z: 0.332 });
      for (let i = -8; i <= 8; i++) k.ball('glow', 0xffd568, 0.039, { x: i * 0.174, y: 2.62 - i * i * 0.0007, z: 0.31, bright: 1.8 });
      for (let i = 0; i < 3; i++) {
        const x = lane(i);
        k.box('metal', BRASS, 0.53, 0.21, 0.32, { x, y: 1.81, z: -0.575 });
        k.box('matte', NIGHT, 0.43, 0.13, 0.07, { x, y: 1.81, z: -0.44 });
        k.box('glow', 0xffbf55, 0.28, 0.02, 0.065, { x, y: 1.862, z: -0.403 });
        for (let j = -2; j <= 2; j++) k.box('metal', BRASS, 0.024, 0.23, 0.03, { x: x + j * 0.109, y: 1.602, z: -0.687, rz: -j * 0.36 });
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
        for (let j = 0; j < 4; j++) for (let r = 0; r < 3; r++) {
          const seed = 41 * i + 13 * j + r;
          const height = 1 + (seed * 7 + r) % (6 - r) + Number(r === 2);
          const cx = lane(i) + (j - 1.5) * 0.227;
          for (let h = 0; h < height; h++) {
            put(cx + 0.012 * Math.sin(seed + h), 1.061 + h * 0.054,
              -0.071 + r * 0.224 + Math.sin(seed) * 0.034 + stroke * 0.06, 0.025 * Math.sin(j + h));
          }
        }
        const playing = i === b?.pick, take = playing && tipping ? t.result[0] : 0;
        const n = size + Number(playing && (dropping || tipping));
        for (let j = 0; j < n; j++) {
          const col = [0, -1, 1][j % 3], top = Math.floor(j / 3);
          const entering = playing && dropping && j === size;
          const landing = entering ? clamp(age / 0.43) : 1;
          const slide = entering ? clamp((age - 0.43) / (PRESS - 0.43)) : 1;
          const spill = j >= n - take ? clamp((age - (n - 1 - j) * 0.035) / (FALL - 0.25)) : 0;
          const lip = 0.61 + Math.min(n, 6) * 0.015 - Math.abs(col) * 0.04;
          const height = 1.058 + top * 0.057;
          put(lane(i) + col * 0.232 * slide + 0.055 * Math.sin(j * 4 + i) * slide,
            1.8 - 0.406 * landing ** 2 + (height - 1.394) * slide - (height - 0.65) * spill ** 2,
            -0.37 + 0.26 * landing + (lip + 0.11) * slide + (0.984 - lip) * Math.sin(spill * Math.PI / 2),
            (1 - landing) * 5 + spill * Math.PI * 2 + (0.19 + 0.05 * n + 0.1 * Math.sin(j + i)) * slide * (1 - spill));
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
