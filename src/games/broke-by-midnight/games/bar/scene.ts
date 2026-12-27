import { glasses } from './glasses';
import * as THREE from 'three';
import { BAR } from '../../sim/room';
import { Kit, paint } from '../../party/kit';
import type { Scene, Tables } from '../../render/tables';
import { BARMAN } from '../../render/people';
import { loft, pipe } from '../../render/deco';
import { cut, grown, length, pad, slab, sweep, type Outline } from '../../render/joinery';
import { BRASS, DEEP, fine, IVORY, panel, WALNUT } from '../../render/fittings';

const TOP = 1.04, LEFT = -3.57, FRONT = 0.34, LINE = Math.PI / 2;
/** The wall of bottles: its middle, half its width and where its three bays part. */
const MID = 0.2, HALF = 3.15, PARTS = [-HALF, -1.15, 1.15, HALF], SHELVES = [1.0];

/** Bottles, each with where its label sits: how wide, how far out, how high. */
const BOTTLES: [(k: Kit, x: number, y: number, z: number, s: number, color: number) => void, number, number, number][] = [
  [(k, x, y, z, s, c) => k.turned('glass', c, [[0.03, 0], [0.066, 0.006], [0.07, 0.2], [0.03, 0.27], [0.024, 0.37]], { x, y, z, sy: s }, 10), 0.075, 0.07, 0.11],
  [(k, x, y, z, s, c) => k.turned('glass', c, [[0.05, 0], [0.09, 0.03], [0.102, 0.09], [0.08, 0.15], [0.028, 0.2], [0.026, 0.29]], { x, y, z, sy: s }, 10), 0.08, 0.1, 0.09],
  [(k, x, y, z, s, c) => k.add('glass', c, loft([[0, 0.17, -0.05, 0.05], [0.17 * s, 0.17, -0.05, 0.05], [0.2 * s, 0.06, -0.026, 0.026], [0.29 * s, 0.056, -0.026, 0.026]], 0.02, 0, 1), { x, y, z }), 0.11, 0.053, 0.09],
  [(k, x, y, z, s, c) => k.turned('glass', c, [[0.05, 0], [0.076, 0.008], [0.03, 0.25], [0.026, 0.36]], { x, y, z, sy: s }, 10), 0.06, 0.066, 0.08],
];
const DRINKS = [0xe89a28, 0xc3263c, 0x35a05c, 0x3566d8, 0xf0c25a, 0xb4581c, 0xe8dcc0, 0x8a2a78];

/** An even walk along a line, for cloth in channels. */
const steps = (o: Outline, step: number): Outline => { const long = length(o), n = Math.round(long / step); return Array.from({ length: n + 1 }, (_, i) => cut(o, Math.min(long - 1e-4, (i / n) * long), long)[0]); };

export function scene(tables: Tables, [place]: number[]): Scene {
  const clink = glasses();
  let raised = -1;
  // The light behind the bottles: one soft lamp under every shelf.
  const glow = paint(256, 256, (g, w, h) => {
    g.fillStyle = '#3a1406'; g.fillRect(0, 0, w, h);
    SHELVES.forEach((y) => {
      const at = h * (1 - (y - 0.95) / 2.3), up = g.createLinearGradient(0, at, 0, at - h * 0.25);
      up.addColorStop(0, '#ffb04c'); up.addColorStop(0.35, '#c8641e'); up.addColorStop(1, '#5a200a00');
      g.fillStyle = up; g.fillRect(0, at - h * 0.25, w, h * 0.25);
    });
  });
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 0.54), new THREE.MeshBasicMaterial({ map: glow }));
  lit.rotation.y = -Math.PI / 2;
  tables.add(lit, BAR.x + 1.98, 1.25, BAR.z + MID);

  return {
    event(_view, e, w, me) {
      if (e.k === 'toast' && e.p === me) raised = w.clock;
    },
    counter: (w, camera) => clink(camera, w.clock - raised),
    staff: [BARMAN, BAR.x + 0.75, BAR.z - 0.5, -Math.PI / 2, 0],
    still({ k, calm, stools }) {
      stools(place);
      // --- The counter comes out of the back wall, turns, and runs to the side wall.
      k.on(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(BAR.x, 0, BAR.z));
      const z = FRONT, r = 0.55, side: Outline = [[LEFT, -2.05], [LEFT, z - r]];
      for (let i = 1; i <= 7; i++) { const a = (i / 7) * LINE; side.push([LEFT + r - Math.cos(a) * r, z - r + Math.sin(a) * r]); }
      side.push([3.65, z]);
      k.add('wood', DEEP, sweep(grown(side, -0.05), [[0, 0], [0, 0.15]], false));
      k.add('metal', BRASS, sweep(side, [[0.0, 0.135], [0.012, 0.15], [0.012, 0.185], [0, 0.19]], false));
      // Bottle-green leather in upright channels.
      const ribs = steps(side, 0.045), out = ribs.map((_, i) => 0.006 + 0.05 * Math.abs(Math.sin((i / 4) * Math.PI)) ** 0.7);
      k.add('leather', 0x1c5c4a, sweep(ribs, [[-0.012, 0.18], [0, 0.21], [0, 0.85], [-0.012, 0.88]], false, ([a, y], i) => [a + out[i], y]));
      k.add('metal', BRASS, sweep(side, [[0.03, 0.87], [0.045, 0.885], [0.045, 0.915], [0.03, 0.925]], false));
      calm.add('glow', 0xffb45a, sweep(side, [[0.05, 0.93], [0.075, 0.955]], false), { bright: 1.35 });
      k.add('wood', WALNUT, sweep(side, [[0.0, 0.94], [0.1, 0.955], [0.13, 0.975], [0.13, TOP - 0.01], [0.12, TOP]], false));
      const plate = [...grown(side, 0.12), [3.65, -0.4], [LEFT + 0.72, -0.4], [LEFT + 0.72, -2.05]] as Outline;
      k.add('wood', 0x6e452b, slab(plate, TOP));
      k.add('metal', BRASS, sweep(grown(side, -0.09), [[0, TOP + 0.002], [-0.022, TOP + 0.002]], false));
      k.add('leather', 0x74172c, sweep(side, pad(0.045, TOP + 0.002, 0.17, 0.09, fine(7, 4)), false));
      // The rail for tired feet.
      const foot = grown(side, 0.2), round = Array.from({ length: 7 }, (_, i): [number, number] => [Math.cos((i / 6) * Math.PI * 2) * 0.026, 0.19 + Math.sin((i / 6) * Math.PI * 2) * 0.026]);
      k.add('metal', BRASS, sweep(foot, round, false));
      for (const x of [-3, -2, -1, 0, 1, 2, 3]) k.add('metal', BRASS, pipe([[x, 0.19, z + 0.2], [x, 0.19, z + 0.06], [x, 0.21, z]], 0.017, 4, 6)).tube('metal', BRASS, 0.016, 0.022, 0.19, { x, y: 0.095, z: z + 0.2 }, 8);

      // --- On the counter: a tap with three handles, a bowl of lemons, clean glasses.
      k.from(1.7, TOP, -0.08);
      k.turned('metal', BRASS, [[0.11, 0], [0.1, 0.02], [0.05, 0.04], [0.042, 0.3], [0.06, 0.32], [0.06, 0.34]], {}, 18).pill('metal', BRASS, 0.05, 0.4, { y: 0.37, rz: LINE });
      for (const x of [-0.17, 0, 0.17]) k.add('metal', BRASS, pipe([[x, 0.36, 0], [x, 0.36, -0.1], [x, 0.28, -0.12]], 0.014, 5, 6)).turned('gloss', [0x8a1c36, IVORY, 0x17604c][Math.round(x / 0.17) + 1], [[0.012, 0], [0.022, 0.05], [0.026, 0.14], [0, 0.155]], { x, y: 0.41 }, 10);
      k.from(-1.5, TOP, -0.12);
      k.turned('metal', BRASS, [[0.05, 0], [0.055, 0.01], [0.02, 0.03], [0.1, 0.06], [0.15, 0.11], [0.14, 0.11], [0.02, 0.05]], {}, 20);
      for (const [x, y, q] of [[-0.06, 0.12, 0.04], [0.06, 0.12, 0.03], [0, 0.12, -0.06], [0, 0.185, 0.01]]) k.ball('satin', 0xf2c832, 0.052, { x, y, z: q, sx: 1.2, ry: x * 20 }, 10);
      calm.from(0.75, TOP, -0.18);
      for (let i = 0; i < 6; i++) calm.turned('glass', 0xe8f4f2, [[0.035, 0], [0.006, 0.01], [0.006, 0.07], [0.05, 0.1], [0.055, 0.14]], { x: (i % 3) * 0.13, z: i < 3 ? 0 : -0.13 }, 10);

      // --- The wall of bottles.
      calm.from(MID, 0, -2.05);
      calm.box('wood', DEEP, HALF * 2 + 0.1, 0.94, 0.46, { y: 0.47, z: 0.23 }, 0);
      calm.box('wood', WALNUT, HALF * 2 + 0.2, 0.06, 0.52, { y: 0.965, z: 0.26 }, 0.015);
      calm.box('metal', BRASS, HALF * 2 + 0.2, 0.014, 0.012, { y: 0.965, z: 0.522 }, 0);
      for (let i = 0; i < 7; i++) panel(calm, (i - 3) * 0.88, 0.5, 0.46, 0.8, 0.7);
      for (const y of SHELVES.slice(1)) {
        calm.box('wood', WALNUT, HALF * 2, 0.045, 0.32, { y: y - 0.022, z: 0.2 }, 0);
        calm.box('metal', BRASS, HALF * 2, 0.03, 0.012, { y: y - 0.022, z: 0.365 }, 0);
      }
      for (const x of PARTS) {
        calm.box('wood', WALNUT, 0.2, 2.36, 0.42, { x, y: 2.12, z: 0.21 }, 0);
        for (const d of [-0.045, 0.045]) calm.box('metal', BRASS, 0.03, 2.2, 0.02, { x: x + d, y: 2.12, z: 0.425 }, 0);
        for (const [y, w] of [[1.02, 0.27], [3.26, 0.3]]) calm.box('metal', BRASS, w, 0.05, 0.48, { x, y, z: 0.24 }, 0);
      }
      // A stepped head with a crown of brass fins over the middle.
      [[HALF * 2 + 0.3, 3.38, 0.62], [HALF * 2 - 0.1, 3.52, 0.5]].forEach(([w, y, d]) => {
        calm.box('wood', WALNUT, w, 0.14, d, { y, z: d / 2 }, 0);
        calm.box('metal', BRASS, w + 0.03, 0.025, d + 0.03, { y: y - 0.07, z: d / 2 }, 0);
      });
      calm.box('glow', 0xffc878, HALF * 2, 0.02, 0.05, { y: 3.295, z: 0.5, bright: 1.7 }, 0);
      for (let i = -8; i <= 8; i++) { const h = 0.62 - Math.abs(i) * 0.05; calm.box('metal', BRASS, 0.085, h, 0.06, { x: i * 0.125, y: 3.6 + h / 2, z: 0.2 + (i % 2 ? 0 : 0.03) }, 0); }
      // Bottles in every bay, tall ones in the middle of a shelf.
      let n = 0;
      SHELVES.forEach((y, row) => {
        for (let bay = 0; bay < 3; bay++) {
          const from = PARTS[bay] + 0.2, to = PARTS[bay + 1] - 0.2, many = fine(bay === 1 ? 9 : 8, 5) - (row === 3 ? 1 : 0);
          for (let i = 0; i < many; i++) {
            n++;
            const kind = (n * 5 + row * 3 + (n >> 2)) % 4, [make, wide, far, up] = BOTTLES[kind];
            const x = from + ((to - from) * (i + 0.5)) / many + Math.sin(n * 7.3) * 0.02, s = 0.86 + ((n * 37) % 9) * 0.035, at = 0.24 + Math.sin(n * 3.1) * 0.03;
            make(calm, x, y, at, s, DRINKS[(n * 3 + row) % DRINKS.length]);
            calm.tube('matte', n % 3 ? 0x2a1410 : 0xb98a58, 0.026, 0.028, 0.045, { x, y: y + [0.37, 0.29, 0.29, 0.36][kind] * s + 0.01, z: at }, 7);
            if (n % 4) calm.add('matte', n % 5 ? IVORY : 0xd8a03a, new THREE.PlaneGeometry(wide, 0.07), { x, y: y + up * s, z: at + far, rx: kind === 3 ? -0.18 : 0 });
          }
        }
      });
      // A cocktail in neon.
      calm.from(-2.87, 0, 0.12);
      const neon = (color: number, points: [number, number][], r = 0.017) => calm.add('glow', color, pipe(points.map(([x, y]) => [x, y, 0.32]), r, points.length * 3, 6), { x: 0, y: 3.74, bright: 1.75 });
      neon(0x52e0ff, [[-0.3, 0.68], [-0.02, 0.36], [0, 0.32], [0, 0.04]]); neon(0x52e0ff, [[0.3, 0.68], [0.02, 0.36], [0, 0.32]]);
      neon(0x52e0ff, [[-0.3, 0.68], [0, 0.68], [0.3, 0.68]]); neon(0x52e0ff, [[-0.17, 0.04], [0, 0.04], [0.17, 0.04]]);
      neon(0xff5a8a, [[-0.2, 0.55], [0, 0.55], [0.2, 0.55]]); neon(0xffd060, [[0.02, 0.5], [0.13, 0.66], [0.22, 0.8]], 0.011);

      // --- Three brass lamps over the counter.
      for (const x of [-2.05, 0.05, 2.15]) {
        calm.from(x, 0, 0.1);
        calm.tube('metal', BRASS, 0.012, 0.012, 2.95, { y: 4.1 }, 6);
        calm.turned('metal', BRASS, [[0.24, 2.32], [0.235, 2.36], [0.17, 2.47], [0.06, 2.55], [0.04, 2.64], [0, 2.65]], {}, 20).turned('gloss', IVORY, [[0.05, 2.53], [0.16, 2.45], [0.228, 2.33]], {}, 20);
        calm.ball('glow', 0xffd79a, 0.075, { y: 2.37, bright: 2 }, 10);
      }
      k.on();
    },
    camera({ eye, target, box, z, portrait }) {
      eye.y = 1.62;
      eye.z += (z - eye.z) * 0.7;
      eye.x -= 0.5;
      target.set(BAR.x + 0.75, portrait ? 1.4 : 1.52, portrait ? z - 0.5 : z + (innerHeight <= 520 ? 0.04 : 0.45));
      box(target.x, target.y, target.z, 0.2, 1.64, portrait ? 1.75 : 2.45);
    },
  };
}
