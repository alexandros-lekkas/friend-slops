import * as THREE from 'three';
import { Kit, paint } from '../../party/kit';
import { moving } from '../../render/deco';
import { BRASS, WOOD } from '../../render/furniture';
import { DEALER2 } from '../../render/people';
import type { Scene, Tables } from '../../render/tables';
import { CUPS } from '../../sim/room';
import { watch } from '../pins';
import { SHOW } from './rules';

const TOP = 0.948;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function shell() {
  const k = new Kit();
  k.turned('satin', 0xbb0f1b, [[0.171, 0.01], [0.184, 0.014], [0.137, 0.302], [0.13, 0.313], [0, 0.313]], {}, 40);
  k.turned('metal', 0x6a2b11, [[0, 0.295], [0.117, 0.295], [0.168, 0.013]], {}, 40);
  for (const [y, r] of [[0.018, 0.18], [0.307, 0.13]]) {
    k.ring('satin', 0xffe6ae, r, 0.014, { y, rx: Math.PI / 2 });
    k.ring('metal', BRASS, r, 0.006, { y: y === 0.018 ? 0.043 : 0.28, rx: Math.PI / 2 });
  }
  k.tube('metal', BRASS, 0.068, 0.074, 0.008, { y: 0.315 });
  k.ball('satin', 0x9b0815, 0.05, { y: 0.327, sy: 0.58 });
  return moving(k);
}

export function scene(tables: Tables, [s]: number[]): Scene {
  const { x, z } = CUPS;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.081, 28, 16),
    new THREE.MeshStandardMaterial({ color: 0xffbd19, roughness: 0.18, emissive: 0x9a4700 }));
  const cup = shell();
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(64, 64, (g) => {
    const shadow = g.createRadialGradient(32, 32, 5, 32, 32, 32);
    shadow.addColorStop(0, '#130508cc'); shadow.addColorStop(0.66, '#13050888'); shadow.addColorStop(1, '#0000');
    g.fillStyle = shadow; g.fillRect(0, 0, 64, 64);
  }) });
  const cups = [cup, cup.clone(), cup.clone()];
  const spots = cups.map(() => new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.55).rotateX(-Math.PI / 2), mat));
  tables.root.add(ball, ...cups, ...spots);
  watch(cup);
  return {
    staff: [DEALER2, x, z - 0.85, 0, 0.12],
    camera({ x, z, eye, target, box }) {
      eye.set(x, 2.12, z + 2.07);
      target.set(x, 1.24, z);
      box(x, 1.256, z, 1.71, 0.955, 1.04);
    },
    still({ k }) {
      k.from(x, 0, z);
      k.box('wood', WOOD, 2.16, 0.79, 1.26, { y: 0.41 });
      for (let i = -4; i <= 4; i++) {
        k.box('wood', i % 2 ? 0x834724 : 0x6a3217, 0.237, 0.088, 1.32, { x: i * 0.242, y: 0.854 }, 0.012);
        k.box('wood', i % 2 ? 0x73411d : 0x542a18, 0.23, 0.78, 0.08, { x: i * 0.242, y: 0.41, z: 0.64 }, 0.012);
      }
      for (const a of [-1, 1]) {
        k.box('wood', 0x965321, 1.13, 0.13, 0.07, { x: a * 0.46, y: 0.42, z: 0.707, rz: a * 0.6 });
        k.box('metal', BRASS, 0.085, 0.87, 1.36, { x: a * 0.98, y: 0.482 }, 0.02);
        for (const y of [0.13, 0.78]) k.ball('metal', BRASS, 0.034, { x: a * 0.98, y, z: 0.683, sz: 0.4 });
      }
      k.box('felt', 0x07503a, 1.83, 0.049, 1.26, { y: 0.923 }, 0.023);
      for (const a of [-1, 1]) {
        k.box('satin', 0xe9bc6c, 1.68, 0.003, 0.01, { y: TOP, z: a * 0.566 });
        k.box('satin', 0xe9bc6c, 0.01, 0.003, 1.14, { x: a * 0.837, y: TOP });
        for (const b of [-1, 1]) k.box('metal', BRASS, 0.062, 0.005, 0.062, { x: a * 0.837, y: TOP, z: b * 0.566, ry: 0.785 });
      }
      for (const col of [-1, 0, 1]) k.ring('satin', 0xeab456, 0.214, 0.005, { x: col * 0.54, y: TOP, rx: Math.PI / 2 });
      k.from();
    },
    frame(w) {
      const t = w.tables[s], age = w.clock - t.since;
      const showing = t.phase === 'open' || t.result.length === 1;
      const winner = t.phase === 'open' ? 1 : t.result[0];
      const u = clamp(age / (t.until - t.since || 1));
      const f = u * u * (3 - 2 * u), across = Math.sin(f * Math.PI);
      const lift = t.phase === 'open' ? 0.89 + 0.04 * Math.sin(w.clock * 3)
        : t.phase === 'done' ? clamp((age - 0.15) / 0.28) : clamp((SHOW - age) / 0.31);
      ball.visible = showing;
      if (showing) ball.position.set(x + (winner - 1) * 0.54, TOP + 0.083, z);
      cups.forEach((cup, i) => {
        const [a, b] = t.result;
        const direction = b === undefined ? 0 : i === a ? 1 : i === b ? -1 : 0;
        const up = showing && (winner === i || t.phase === 'done' && t.bets[0]?.pick === i) ? lift : 0;
        const at = direction ? i + direction * (b - a) * f : i;
        cup.position.set(x + (at - 1) * 0.54, TOP + up * 0.315, z + direction * across * 0.403 - up * 0.092);
        cup.rotation.x = -up * 0.37;
        spots[i].position.set(cup.position.x, TOP + 0.003, cup.position.z);
        spots[i].scale.setScalar(1 - up * 0.38);
      });
    },
  };
}
