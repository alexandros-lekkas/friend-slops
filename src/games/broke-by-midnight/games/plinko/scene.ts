import { colorOf } from '../friends';
import * as THREE from 'three';
import * as art from '../../render/art';
import { paint } from '../../party/kit';
import { PLINKO } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS, WOOD } from '../../render/furniture';
import { fine } from '../../render/fittings';
import { board, labels, loft, outline, pane, pipe, LACQUER, NIGHT } from '../../render/deco';
import { BINS, DROP, ROWS, binOf } from './rules';

const PEG = 0.38, DROP_ROW = 0.24, BALL = 0.102, MOST = 72;
/** The field behind the pegs: beams from where the balls fall, and a little light round every peg. */
const field = () => paint(1050, 850, (g, w) => {
  const px = (x: number) => (x + 2.1) * 250, py = (y: number) => (4.3 - y) * 250;
  const deep = g.createRadialGradient(w / 2, py(4), 20, w / 2, py(3.2), 640);
  deep.addColorStop(0, '#194d69'); deep.addColorStop(0.45, '#102e4c'); deep.addColorStop(1, '#0f182f');
  g.fillStyle = deep; g.fillRect(0, 0, w, 850);
  g.fillStyle = '#65ccf512';
  for (let i = -5; i <= 5; i++) { const a = i * 0.135; g.beginPath(); g.moveTo(w / 2, py(4)); g.arc(w / 2, py(4), 900, Math.PI / 2 - a - 0.034, Math.PI / 2 - a + 0.034); g.fill(); }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c <= r; c++) {
    const x = px((c - r / 2) * PEG), y = py(3.63 - r * DROP_ROW), halo = g.createRadialGradient(x, y + 5, 6, x, y + 5, 30);
    halo.addColorStop(0, '#14061e80'); halo.addColorStop(0.36, '#14061e40'); halo.addColorStop(0.46, '#ffd9a03c'); halo.addColorStop(1, '#ffd9a000');
    g.fillStyle = halo; g.fillRect(x - 32, y - 28, 64, 66);
  }
});
const HEAT = ['#292040', '#442959', '#75234c', '#a42e40', '#b8561d', '#a87516'];

export function scene(tables: Tables, ids: number[]): Scene {
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  const pool = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.InstancedMesh(geo, mat, MOST);
    mesh.setColorAt(0, new THREE.Color());
    mesh.frustumCulled = false;
    tables.root.add(mesh);
    return mesh;
  };
  const balls = pool(new THREE.SphereGeometry(BALL, fine(14, 10), fine(10, 7)), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: 0x2a2a2a }));
  balls.castShadow = true;
  // Mine have a bright edge.
  const halos = pool(new THREE.SphereGeometry(BALL * 1.43, fine(14, 10), fine(10, 7)), new THREE.MeshBasicMaterial({ side: THREE.BackSide }));
  const sparks = pool(new THREE.SphereGeometry(0.068, 8, 6), new THREE.MeshBasicMaterial());
  const streak = pool(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: paint(64, 64, (g) => {
    const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, '#fff'); light.addColorStop(0.35, '#ffb93599'); light.addColorStop(1, '#ff9d1100');
    g.fillStyle = light; g.fillRect(0, 0, 64, 64);
  }) }));
  let me = -1;

  // Alternate high and low tags so the whole multiplier fits under each lane.
  const level = (i: number) => i % 2 ? 1.075 : 0.66;
  const sheet = paint(BINS.length * 180, 96, (g) => BINS.forEach((pay, i) => {
    const x = i * 180;
    g.fillStyle = '#451623'; g.fillRect(x, 0, 180, 96);
    g.fillStyle = pay === 40 ? '#ffdd6a' : '#c8914e';
    g.beginPath(); g.roundRect(x + 2, 1, 176, 93, 18); g.fill();
    g.fillStyle = HEAT[Math.abs(i - 5)];
    g.beginPath(); g.roundRect(x + 7, 6, 166, 83, 14); g.fill();
    g.font = `900 68px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#1a0a1acc'; g.strokeText(`${pay}×`, x + 90, 51, 146);
    g.fillStyle = '#fff6e2'; g.fillText(`${pay}×`, x + 90, 51, 146);
  }));
  const tags = labels(sheet, BINS.length, BINS.map((_, i) => ({ at: new THREE.Matrix4().makeTranslation((i - 5) * PEG, level(i), 0.24), w: 0.687, h: 0.405 })));
  tables.add(tags, PLINKO.x, 0, PLINKO.z);
  const flat = tags.geometry.attributes.position.clone(), at = tags.geometry.attributes.position, glow = tags.geometry.attributes.color;

  const picture = field();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.4), new THREE.MeshStandardMaterial({ map: picture, emissiveMap: picture, emissive: 0x6a6a6a, roughness: 0.6 }));
  back.receiveShadow = true;
  tables.add(back, PLINKO.x, 2.6, PLINKO.z - 0.225);

  return {
    still({ k, sign }) {
      k.from(PLINKO.x, 0, PLINKO.z);
      // Two steps of lacquer with brass between them.
      k.add('metal', BRASS, loft([[0, 5, -0.72, 0.8], [0.05, 5, -0.72, 0.8], [0.075, 4.96, -0.7, 0.78]], 0.1));
      k.add('satin', LACQUER, loft([[0.06, 4.94, -0.7, 0.77], [0.36, 4.92, -0.69, 0.76]], 0.11, 0.07, 5));
      k.add('metal', BRASS, loft([[0.34, 4.78, -0.6, 0.69], [0.4, 4.78, -0.6, 0.69]], 0.1));
      k.add('satin', LACQUER, loft([[0.36, 4.72, -0.58, 0.21], [0.9, 4.66, -0.55, 0.14]], 0.11, 0.07, 5));
      k.box('satin', 0x451623, 4.58, 0.86, 0.17, { y: 0.86, z: 0.15 }, 0.035);
      // The board. Blue stays behind the pegs, lacquer fills the corners.
      k.box('satin', LACQUER, 4.4, 3.5, 0.18, { y: 2.6, z: -0.34 }, 0.03);
      // Its back stands in the way to the bar: walnut frame, green cloth and a brass sun.
      k.from(PLINKO.x, 0, PLINKO.z - 0.43, Math.PI);
      for (const s of [-1, 1]) k.box('wood', WOOD, 0.2, 3.4, 0.07, { x: s * 1.94, y: 2.6 }, 0.015).box('wood', WOOD, 3.7, 0.2, 0.07, { y: 2.6 + s * 1.6 }, 0.015);
      k.box('felt', 0x0f3a2c, 3.68, 3.0, 0.02, { y: 2.6 }, 0);
      for (const s of [-1, 1]) k.box('metal', BRASS, 0.03, 3.0, 0.05, { x: s * 1.8, y: 2.6 }, 0).box('metal', BRASS, 3.6, 0.03, 0.05, { y: 2.6 + s * 1.46 }, 0);
      const ray = board(outline([[-0.022, 0.42], [0.022, 0.42], [0.075, 1.3], [0, 1.42], [-0.075, 1.3]]), 0.03, 0.01);
      for (let i = -6; i <= 6; i++) k.add('metal', i % 2 ? 0xb07a30 : BRASS, ray, { y: 1.75, z: 0.01, rz: i * 0.245, sy: i % 2 ? 0.86 : 1 });
      k.add('metal', BRASS, board(new THREE.Shape().moveTo(0.34, 0).absarc(0, 0, 0.34, 0, Math.PI, false).lineTo(0.34, 0) as THREE.Shape, 0.05, 0.012, 12), { y: 1.75, z: 0.01 });
      k.box('metal', BRASS, 3.1, 0.04, 0.05, { y: 1.72 }, 0);
      k.from(PLINKO.x, 0, PLINKO.z);
      const corner: [number, number][] = [[0.44, 4.22], [2.14, 4.22], [2.14, 1.86]];
      const slope = Math.atan2(4.22 - 1.86, 2.14 - 0.44), run = Math.hypot(2.36, 1.7);
      const strip = board(pane(run - 0.06, 0.1, 0.04), 0.05, 0.015), neon = pipe([[-run / 2 + 0.16, 0, 0], [0, 0, 0], [run / 2 - 0.16, 0, 0]], 0.022, 2, 8);
      const cap = new THREE.SphereGeometry(0.036, fine(12, 8), fine(8, 5));
      const spoke = board(outline([[-0.036, 0.34], [0.036, 0.34], [0.085, 0.82], [-0.085, 0.82]]), 0.014, 0.006);
      const sun = board(new THREE.Shape().moveTo(0, 0).absarc(0, 0, 0.3, 0, Math.PI / 2, false).lineTo(0, 0) as THREE.Shape, 0.02, 0.008, 8);
      for (const side of [-1, 1]) {
        k.add('satin', 0x4d0d1b, board(outline(corner.map(([x, y]) => [x * side, y] as [number, number])), 0.05, 0), { z: -0.216 });
        const here = { x: side * 1.29, y: 3.04, rz: -side * slope };
        k.add('metal', BRASS, strip, { ...here, z: -0.18 }).add('glow', 0x4fe0b4, neon, { ...here, z: -0.115, bright: 1.7 });
        for (const e of [-1, 1]) k.add('metal', BRASS, cap, { x: here.x + e * Math.cos(slope) * (run / 2 - 0.13), y: here.y - side * e * Math.sin(slope) * (run / 2 - 0.13), z: -0.115 });
        // A quarter sun in each corner.
        for (let i = 0; i < 5; i++) k.add('satin', 0x7c1b2a, spoke, { x: side * 2.16, y: 4.24, z: -0.17, rz: side * (1.8 + i * 0.29) });
        k.add('metal', BRASS, sun, { x: side * 2.16, y: 4.24, z: -0.17, rz: side > 0 ? Math.PI : -Math.PI / 2 });
        // Walnut posts with brass caps.
        k.add('wood', WOOD, loft([[0.86, 0.34, -0.36, 0.14], [4.3, 0.34, -0.36, 0.14]], 0.13), { x: side * 2.26 });
        k.add('metal', BRASS, loft([[0.86, 0.42, -0.4, 0.18], [0.98, 0.42, -0.4, 0.18], [1.0, 0.38, -0.38, 0.16]], 0.14), { x: side * 2.26 });
        k.add('metal', BRASS, loft([[4.2, 0.38, -0.38, 0.16], [4.22, 0.41, -0.4, 0.18], [4.46, 0.41, -0.4, 0.18]], 0.14, 0.09), { x: side * 2.26 });
      }
      // The crown: low steps, then the name on a rail.
      k.box('satin', LACQUER, 4.3, 0.2, 0.44, { y: 4.3, z: -0.12 }, 0.05);
      // The name stands on a plaque between brass steps, low enough to be seen from a stool.
      [[3.5, 0.12], [3.06, 0.26], [2.62, 0.42]].forEach(([w, h], i) => k.box('metal', BRASS, w, h, 0.3 - i * 0.03, { y: 4.38 + h / 2, z: -0.15 + i * 0.02 }, 0.03));
      k.box('satin', NIGHT, 2.2, 0.44, 0.3, { y: 4.62, z: -0.1 }, 0.05);
      for (let i = -8; i <= 8; i++) k.ball('glow', 0xffdb98, 0.036, { x: i * 0.232, y: 4.29, z: 0.108, sz: 0.7, bright: 1.6 }, 7);
      // Where the balls come from: a sun with a hole in it.
      const shine = board(outline([[-0.02, 0.13], [0.02, 0.13], [0.052, 0.33], [0, 0.37], [-0.052, 0.33]]), 0.03, 0.01);
      for (let i = -5; i <= 5; i++) k.add('metal', i % 2 ? 0xb07a30 : 0xf0bd62, shine, { y: 4.0, z: -0.2, rz: i * 0.44, sy: i % 2 ? 0.84 : 1 });
      k.ring('metal', BRASS, 0.13, 0.036, { y: 4.0, z: -0.17 }).tube('matte', 0x0c060c, 0.125, 0.125, 0.02, { y: 4.0, z: -0.2, rx: Math.PI / 2 }, 20);
      const peg = new THREE.SphereGeometry(0.04, fine(7, 6), fine(5, 4));
      for (let r = 0; r < ROWS; r++) for (let c = 0; c <= r; c++) {
        const p = { x: (c - r / 2) * PEG, y: 3.63 - r * DROP_ROW };
        k.add('glow', 0x64dbc9, peg, { ...p, z: -0.03 }).add('metal', 0xc08c3c, new THREE.CylinderGeometry(0.018, 0.018, 0.17, fine(4, 3), 1, true), { ...p, z: -0.12, rx: Math.PI / 2 });
      }
      // Bins: brass fences with round heads, and a tray that shows what each one pays.
      const fence = board(outline([[-0.2, 0.86], [0.19, 0.86], [0.19, 1.3], [0.18, 1.36], [0.16, 1.4], [0.13, 1.415], [-0.2, 1.415]]), 0.062, 0.018).rotateY(-Math.PI / 2);
      for (let i = 0; i <= 11; i++) k.add('metal', BRASS, fence, { x: (i - 5.5) * PEG + 0.031 });
      // A short brass tongue for the high pockets, long for the low ones.
      for (let i = 0; i < BINS.length; i++) {
        const x = (i - 5) * PEG, y = level(i) + 0.2;
        k.box('glow', 0xe2a752, 0.048, 1.38 - y, 0.012, { x, y: (y + 1.38) / 2, z: 0.245 }, 0);
        k.ball('glow', 0xffe399, 0.042, { x, y: 1.37, z: 0.25, sz: 0.5 }, 8);
      }
      for (const y of [0.436, 1.287]) k.box('metal', BRASS, 4.58, 0.026, 0.035, { y, z: 0.23 }, 0.008);
      sign('PLINKO', 0x57b8cc, 0.68, PLINKO.x, 4.62, PLINKO.z + 0.1);
    },
    event(_view, e, _w, mine) {
      if (e.k === 'bet') me = mine;
    },
    camera({ x, z, eye, target, portrait, box }) {
      eye.set(x, 2.62, z + (portrait ? 4.2 : 3.65));
      target.set(x, 2.62, z);
      box(x, 2.62, z + 0.1, 4.68, 4.58, 0.3);
    },
    frame(w) {
      const now = w.clock;
      const p = w.tables[ids[0]];
      const hit = new Map<number, number>();
      let n = 0, own = 0, trail = 0, glowCount = 0;
      const nearing = new Set<number>();
      for (const b of p.bets) {
        const t = Math.max(0, now - b.out!);
        const u = Math.min(ROWS, (t / DROP) * ROWS);
        const row = Math.floor(u), f = u - row;
        const x = (upto: number) => { let sum = 0; for (let i = 0; i < upto; i++) sum += (b.pick >> i) & 1 ? 0.5 : -0.5; return sum * PEG; };
        const from = x(row), to = x(Math.min(ROWS, row + 1));
        const y = 3.78 - u * DROP_ROW + 0.42 * f * (1 - f);
        // Only light the lane under the ball once it has passed the last fork.
        if (b.p === me && u >= ROWS - 0.55 && u < ROWS) nearing.add(Math.round((from + (to - from) * f) / PEG) + 5);
        if (b.pay !== undefined) hit.set(binOf(b.pick), Math.max(0, Math.min(hit.get(binOf(b.pick)) ?? 9, t - DROP)));
        if (n >= MOST) continue;
        matrix.makeTranslation(PLINKO.x + from + (to - from) * f, Math.max(1.3, y), PLINKO.z + 0.06);
        balls.setMatrixAt(n, matrix);
        balls.setColorAt(n++, b.p === me ? color.setHex(0xffbe24).multiplyScalar(1.7) : color.set(colorOf(w, b.p)));
        if (b.p === me) {
          halos.setMatrixAt(own, matrix);
          halos.setColorAt(own++, color.setHex(0xfff2d0).multiplyScalar(1.3));
          // Follow the same arcs as the ball, including the bend at the last pin.
          for (let j = 0; j < 14 && glowCount < MOST; j++) {
            const a = (t / DROP) * ROWS - j * 0.08;
            if (a < 0 || a >= ROWS) continue;
            const r = Math.floor(a), f = a - r, size = 1 - j / 16;
            const cx = x(r) + (x(r + 1) - x(r)) * f;
            matrix.makeScale(0.35 * size, 0.35 * size, 1).setPosition(PLINKO.x + cx, 3.78 - a * DROP_ROW + 0.42 * f * (1 - f), PLINKO.z + 0.025);
            streak.setMatrixAt(glowCount, matrix);
            streak.setColorAt(glowCount++, color.setHex(0xffb64d).multiplyScalar(size * 0.92));
          }
          // The last three impacts fade in the ball's wake. Never light a future fork.
          for (let i = row; i >= 0 && i > row - 3 && trail < MOST; i--) {
            const age = t - i * DROP / ROWS;
            if (i === ROWS || age >= 0.9) continue;
            const size = 1 - age / 0.9;
            matrix.makeScale(size, size, size).setPosition(PLINKO.x + x(i), 3.63 - i * DROP_ROW, PLINKO.z + 0.01);
            sparks.setMatrixAt(trail, matrix);
            sparks.setColorAt(trail++, color.setHex(0xffdf8f).multiplyScalar(size * 2.4));
          }
        }
      }
      for (const lane of nearing) {
        if (glowCount >= MOST) break;
        matrix.makeScale(0.6, 0.5, 1).setPosition(PLINKO.x + (lane - 5) * PEG, 1.38, PLINKO.z + 0.29);
        streak.setMatrixAt(glowCount, matrix);
        streak.setColorAt(glowCount++, color.setHex(0xffad27));
      }
      for (const [mesh, count] of [[balls, n], [halos, own], [sparks, trail], [streak, glowCount]] as const) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      // A bin that was hit jumps out of its tray for a moment.
      BINS.forEach((_, i) => {
        const since = hit.get(i), up = since === undefined ? 0 : Math.sin(Math.min(1, since / 0.8) * Math.PI) ** 0.5;
        for (let j = i * 4; j < i * 4 + 4; j++) {
          const grow = 1 + up * 0.2, x = (i - 5) * PEG;
          at.setXYZ(j, x + (flat.getX(j) - x) * grow, level(i) + (flat.getY(j) - level(i)) * (1 + up * 0.2) + up * 0.05, flat.getZ(j) + up * 0.12);
          const c = nearing.has(i) ? 1.45 : 1 + up * 0.6;
          glow.setXYZ(j, c, c, nearing.has(i) ? 0.6 : c);
        }
      });
      at.needsUpdate = glow.needsUpdate = true;
    },
  };
}
