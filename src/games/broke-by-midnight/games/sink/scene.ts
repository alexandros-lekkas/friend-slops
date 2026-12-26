import * as THREE from 'three';
import { SINK } from '../../sim/room';
import { PILE, SCRUBS } from '../../sim/world';
import { Kit, paint } from '../../party/kit';
import type { Scene, Tables } from '../../render/tables';
import { board, pane, pipe } from '../../render/deco';
import { rounded, slab, sweep } from '../../render/joinery';
import { BRASS, fielded, fine, IVORY, panel, WALNUT } from '../../render/fittings';

const TOP = 0.935, HIGH = 0.027, CLEAN = new THREE.Color(0xfdf8ee), DIRTY = new THREE.Color(0x9a6b3b), GOOD = new THREE.Color(0xffdf9c);
/** Two piles side by side, filled one after the other. */
const spot = (i: number, side: number): [number, number, number] => [side * (i % 30 < 15 ? 1.08 : 1.42) + Math.sin(i * 3) * 0.006, TOP + (i % 15) * HIGH, i % 30 < 15 ? 0.32 : -0.2 + Math.cos(i * 2) * 0.006];

/** Grey stone, darker than the china on it, with pale and gold veins that wander and fork. */
const marble = () => paint(1024, 512, (g, w, h) => {
  g.fillStyle = '#8d8182'; g.fillRect(0, 0, w, h);
  const vein = (x: number, y: number, way: number, thick: number, color: string, n: number, seed: number) => {
    g.strokeStyle = color; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const bend = way + Math.sin(i * 0.37 + seed) * 0.55 + Math.sin(i * 0.11 + seed * 3) * 0.4, a = x + Math.cos(bend) * 13, b = y + Math.sin(bend) * 13;
      g.lineWidth = thick * (0.55 + 0.45 * Math.sin(i * 0.23 + seed)) + 0.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke();
      if (i % 17 === 9 && thick > 1.6) vein(a, b, bend + (seed % 2 ? 0.8 : -0.8), thick * 0.45, color, Math.floor(n / 3), seed + 5);
      [x, y] = [a, b];
    }
  };
  for (let i = 0; i < 7; i++) { vein(i * 190 - 200, i % 2 ? -20 : h * 0.4, 0.55, 26, '#6f656838', 80, i + 1); }
  for (let i = 0; i < 9; i++) vein(i * 150 - 260, i % 3 ? -10 : h * 0.55, 0.5 + (i % 4) * 0.07, 3.4, i % 3 ? '#c9bdb466' : '#b98f4a88', 90, i + 2);
});

export function scene(tables: Tables): Scene {
  const china = new Kit()
    .turned('gloss', 0xffffff, [[0.13, 0], [0.234, 0.03], [0.236, 0.039], [0.158, 0.02]], {}, 26)
    .turned('gloss', 0xd8d2c8, [[0.158, 0.02], [0.145, 0.013]], {}, 26).turned('gloss', 0xf2eee6, [[0.145, 0.013], [0, 0.012]], {}, 26).build().children[0] as THREE.Mesh;
  const plates = new THREE.InstancedMesh(china.geometry, china.material, 72);
  plates.setColorAt(0, CLEAN);
  plates.frustumCulled = false;
  plates.castShadow = plates.receiveShadow = true;
  plates.position.set(SINK.x, 0, SINK.z);
  plates.rotation.y = Math.PI;
  tables.root.add(plates);
  const at = new THREE.Object3D(), tint = new THREE.Color();
  let shown = '';
  return {
    /** The piles are the plates that are left: dirty right, clean left, the well paid ones in the rack. */
    frame(w) {
      const { pile = PILE, plates: done = 0 } = w, rack = 0;
      // Whoever is furthest with a plate is what the basin shows.
      const scrub = Math.max(0, ...w.players.map((p) => p.scrub));
      const key = [pile, rack, scrub, done].join();
      if (key === shown) return;
      shown = key;
      let n = 0;
      const put = (x: number, y: number, z: number, color: THREE.Color, rx = 0, rz = 0, size = 1) => {
        if (n >= 72) return;
        at.position.set(x, y, z); at.rotation.set(rx, 0, rz); at.scale.setScalar(size); at.updateMatrix();
        plates.setMatrixAt(n, at.matrix);
        plates.setColorAt(n++, color);
      };
      const wet = rack + pile > 0;
      for (let i = 0; i < Math.min(30, pile) - (wet && !rack ? 1 : 0); i++) put(...spot(i, 1), i % 3 ? DIRTY : tint.copy(DIRTY).lerp(CLEAN, 0.35));
      for (let i = 0; i < Math.min(15, done); i++) put(-1.08 + Math.sin(i * 3) * 0.006, TOP + i * HIGH, 0.32, CLEAN);
      for (let i = 0; i < Math.min(10, rack) - (rack ? 1 : 0); i++) put(-1.2 + (i - 4.5) * 0.058, 1.13, -0.4, GOOD, 0, Math.PI / 2 - 0.12, 0.8);
      // The one in the water comes clean as it is scrubbed.
      if (wet) put(0.04 + Math.sin(scrub * 2.4) * 0.03, 0.93, 0.13, tint.copy(DIRTY).lerp(rack ? GOOD : CLEAN, scrub / SCRUBS), 0.42, Math.sin(scrub * 1.7) * 0.18);
      plates.count = n;
      plates.instanceMatrix.needsUpdate = true;
      plates.instanceColor!.needsUpdate = true;
    },
    still({ k, root }) {
      k.from(SINK.x, 0, SINK.z, Math.PI);
      k.add('satin', 0x1c0e0b, sweep(rounded(3.14, 1.06, [0.05, 0.05, 0.05, 0.05], 3), [[0, 0], [0, 0.11]]), {});
      k.add('wood', WALNUT, sweep(rounded(3.3, 1.22, [0.08, 0.05, 0.05, 0.08], 4), [[-0.03, 0.1], [0, 0.12], [0, 0.88]]), {});
      for (let i = 0; i < 4; i++) panel(k, (i - 1.5) * 0.79, 0.48, 0.61, 0.72, 0.62);
      for (const x of [-0.93, 0.66, 1.45]) {
        k.add('metal', BRASS, pipe([[0, -0.085, 0], [0, -0.08, 0.04], [0, 0.08, 0.04], [0, 0.085, 0]], 0.013, 8, 6), { x, y: 0.55, z: 0.645 });
      }
      // The worktop, with a hole for the basin.
      const top = pane(3.44, 1.36, 0.09);
      top.holes.push(pane(1.18, 0.78, 0.1, new THREE.Path()));
      const slabs = board(top, 0.075, 0.022), at = slabs.attributes.position, uv = new Float32Array(at.count * 2);
      for (let i = 0; i < at.count; i++) { uv[i * 2] = at.getX(i) / 2.4 + 0.5; uv[i * 2 + 1] = (at.getY(i) + at.getZ(i)) / 1.2 + 0.5; }
      slabs.setAttribute('uv', new THREE.BufferAttribute(uv, 2)).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(SINK.x, 0.86, SINK.z);
      const stone = new THREE.Mesh(slabs, new THREE.MeshStandardMaterial({ map: marble(), roughness: 0.24, envMapIntensity: 0.8 }));
      stone.receiveShadow = true;
      root.add(stone);
      const rim = rounded(1.14, 0.74, [0.1, 0.1, 0.1, 0.1], 5);
      k.add('gloss', IVORY, sweep(rim, [[0.055, 0.93], [0.055, 0.945], [0.04, 0.957], [0, 0.957], [-0.015, 0.94], [-0.04, 0.72], [-0.09, 0.7]]));
      k.add('gloss', IVORY, slab(rim, 0.71));
      k.add('glass', 0xa8e6e2, slab(rim, 0.9));
      // One drift of foam at the back left, two clear bubbles, and open water at the front right.
      const dome = (r: number, n: number) => new THREE.SphereGeometry(r, fine(n, 7), fine(Math.ceil(n / 2.6), 3), 0, Math.PI * 2, 0, 1.6);
      for (const [x, z, r] of [[-0.42, -0.2, 0.12], [-0.28, -0.24, 0.13], [-0.12, -0.23, 0.11], [0.04, -0.26, 0.085], [-0.44, -0.04, 0.1], [-0.3, -0.08, 0.13], [-0.14, -0.1, 0.1], [-0.46, 0.1, 0.07], [-0.34, 0.08, 0.08], [0.16, -0.27, 0.06], [0.02, -0.14, 0.065]]) k.add('satin', 0xeef6f4, dome(r, 14), { x, y: 0.888, z, sy: 0.72 });
      for (const [x, z, r] of [[-0.2, 0.06, 0.075], [0.3, -0.2, 0.06]]) k.add('glass', 0xffffff, dome(r, 14), { x, y: 0.9, z, bright: 1.2 });
      // One course of tiles under a brass ledge.
      k.box('satin', 0x0a201c, 3.1, 0.22, 0.04, { y: 1.04, z: -0.655 }, 0);
      for (let i = 0; i < 13; i++) k.add('gloss', i % 3 ? 0x17604c : 0x1b6b55, fielded(0.226, 0.2, 0.02, 0.012), { x: (i - 6) * 0.237, y: 1.04, z: -0.635 });
      k.box('metal', BRASS, 3.16, 0.035, 0.1, { y: 1.165, z: -0.635 }, 0.012);
      for (const x of [-1.57, 1.57]) k.box('metal', BRASS, 0.035, 0.27, 0.075, { x, y: 1.05, z: -0.64 }, 0.01);
      // The tap: a high arch and two cross handles.
      k.add('metal', BRASS, pipe([[0, 0.93, -0.5], [0, 1.24, -0.5], [0, 1.4, -0.43], [0, 1.44, -0.31], [0, 1.38, -0.2], [0, 1.28, -0.17]], 0.033, fine(20, 12), fine(12, 8)));
      k.turned('metal', BRASS, [[0.075, 0.935], [0.072, 0.955], [0.048, 0.97], [0.044, 1], [0.034, 1.01]], { z: -0.5 }, 18);
      k.turned('metal', BRASS, [[0.033, 0], [0.042, 0], [0.042, 0.035], [0.033, 0.035]], { y: 1.262, z: -0.17 }, 14);
      for (const x of [-0.24, 0.24]) {
        k.turned('metal', BRASS, [[0.05, 0.935], [0.046, 0.95], [0.024, 0.965], [0.02, 1.02], [0.03, 1.03], [0, 1.045]], { x, z: -0.5 }, 14);
        for (const ry of [0.5, 0.5 + Math.PI / 2]) k.pill('metal', BRASS, 0.012, 0.11, { x, y: 1.03, z: -0.5, rz: Math.PI / 2, ry });
      }
      // A brass rack for the good china.
      for (const z of [-0.5, -0.3]) k.add('metal', BRASS, pipe([[-0.33, 0, 0], [-0.32, 0.07, 0], [0.32, 0.07, 0], [0.33, 0, 0]], 0.009, 10, 5), { x: -1.2, y: 0.935, z });
      for (let i = 0; i <= 10; i++) k.add('metal', BRASS, pipe([[0, 0, -0.1], [0, 0.17, -0.085], [0, 0.215, 0], [0, 0.17, 0.085], [0, 0, 0.1]], 0.0055, 8, 4), { x: -1.2 + (i - 5) * 0.058, y: 1, z: -0.4 });
      // A towel over its rail, and a sponge.
      k.add('metal', BRASS, pipe([[-0.2, 0, 0], [-0.195, 0, 0.055], [0.195, 0, 0.055], [0.2, 0, 0]], 0.012, 8, 6), { x: -0.395, y: 0.68, z: 0.645 });
      k.box('matte', 0xf0e6d0, 0.27, 0.4, 0.03, { x: -0.395, y: 0.5, z: 0.716 }, 0.014);
      k.box('matte', 0xe2d6bc, 0.265, 0.3, 0.02, { x: -0.395, y: 0.55, z: 0.68 }, 0.01);
      k.tube('matte', 0xf0e6d0, 0.026, 0.026, 0.27, { x: -0.395, y: 0.69, z: 0.702, rz: Math.PI / 2 }, 12);
      for (const y of [0.35, 0.4]) k.box('matte', 0x1c6a62, 0.272, 0.026, 0.032, { x: -0.395, y, z: 0.7165 }, 0.004);
      k.box('matte', 0xf0c548, 0.2, 0.055, 0.12, { x: -0.7, y: 0.975, z: 0.54, ry: 0.2 }, 0.018);
      k.box('matte', 0x2e7a56, 0.2, 0.018, 0.12, { x: -0.7, y: 0.944, z: 0.54, ry: 0.2 }, 0.006);
    },
    // Whoever washes beside me would stand between me and the basin.
    hide(pose, eye) { return Math.hypot(pose.x - eye.x, pose.z - eye.z) < 1.3; },
    camera({ x, z, eye, box, portrait }) {
      eye.y = 1.72;
      box(x, 1.12, z, portrait ? 2.25 : 1.32, 0.55, 0.54);
    },
  };
}
