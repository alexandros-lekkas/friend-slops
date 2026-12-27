import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import type { LitScene } from '../../render/light';
import { ball, block, box, rand, rope, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, GLOW, METAL, PLASTER, TRUNK, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { END, obstacles, TROLLEY } from './rules';

const { sin, PI } = Math;
const WOOD = '#8a4f33', DARK = '#57301f', BRASS = '#e0ac4e', TEAL = '#1f5d5b', PLUSH = '#a5322e', CREAM = '#ead7ae', RUG = '#1d4a5c', DRAPE = '#d79a3c';
const L = END * 2, PAPER = ['#f3e8cb', '#e9d9b1', '#fff6e0', '#d9c39a'];

function sign(text: string) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 112;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#7d2323'; c.fillRect(0, 0, 512, 112); c.strokeStyle = '#e6b95c'; c.lineWidth = 7; c.strokeRect(9, 9, 494, 94);
  c.fillStyle = '#ffe9b8'; c.font = '800 54px Lexend, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 60);
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(2, .44), new MeshBasicMaterial({ map, color: '#b5a797' }));
}
/** A full mail sack, its feet at the origin. */
const sack = (x: number, z: number, h: number, turn = 0, y = 0) => [
  shape(ball(1, 12), '#c7ae7c', CANVAS, { at: [x, y + h * .42, z], size: [h * .44, h * .46, h * .38], turn: [0, turn, sin(turn * 7) * .12] }),
  shape(tube(h * .2, h * .12, h * .2, 9), '#d5be8d', CANVAS, { at: [x, y + h * .95, z], turn: [0, turn, sin(turn * 7) * .2] }),
  shape(tube(h * .135, h * .135, h * .05, 9), '#8a3a2c', CANVAS, { at: [x, y + h * .86, z] }),
];
const suitcase = (w: number, h: number, d: number, color: string) => [
  block(w, h, d, color, WORN, .05), ...[-1, 1].map((s) => block(w * .1, h + .02, d + .02, '#40281d', WORN, .02, { at: [s * w * .3, 0, 0] })), block(w * .28, .05, .06, BRASS, METAL, .01, { at: [0, h / 2 + .03, 0] }),
];

/** The night mail: teal, mahogany and brass, everything that can swing hung up and everything that can slide left loose. */
export function wagon(scene: LitScene) {
  const all = new Group(), add = (...parts: Parameters<typeof solid>[0]) => { const m = solid(parts, surface); all.add(m); return m; };
  add(shape(box(8.3, .3, L + .4), '#2a2325', WORN, { at: [0, -.2, 0] }),
    ...[-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => Array.from({ length: 6 }, (_, k) => shape(box(.29, .06 + rand(i * 7 + k) * .012, L / 6 - .02), ['#a5683f', '#8f5533', '#b67749', '#9a5f3a'][Math.floor(rand(i * 11 + k * 5) * 4)], WOOD_Z, { at: [s * (1.44 + i * .305), -.03, (k - 2.5) * L / 6 + (i % 2 ? .8 : -.8)] }))).flat()),
    shape(box(2.6, .064, L), RUG, CANVAS, { at: [0, -.03, 0] }),
    ...[-1, 1].flatMap((s) => [shape(box(.1, .068, L), '#e0b25c', CANVAS, { at: [s * 1.16, -.03, 0] }), shape(box(.05, .068, L), '#e0b25c', CANVAS, { at: [s * .98, -.03, 0] })]),
    ...Array.from({ length: 13 }, (_, i) => shape(box(.62, .069, .62), i % 2 ? '#c9813f' : '#a5322e', CANVAS, { at: [0, -.03, (i - 6) * 1.62], turn: [0, PI / 4, 0] })),
    ...Array.from({ length: 13 }, (_, i) => shape(box(.3, .07, .3), '#e8c880', CANVAS, { at: [0, -.03, (i - 6) * 1.62], turn: [0, PI / 4, 0] })));
  add(...Array.from({ length: 17 }, (_, i) => { const x = (i - 8) * .49; return shape(box(.52, .12, L + .2), CREAM, PLASTER, { at: [x, 4.1 - .035 * x * x, 0], turn: [0, 0, -.07 * x] }); }),
    ...Array.from({ length: 8 }, (_, i) => [-3, -2, -1, 0, 1, 2, 3].map((k) => shape(box(1.2, .1, .16), WOOD, WOOD_X, { at: [k * 1.15, 4 - .035 * (k * 1.15) ** 2, (i - 3.5) * L / 8], turn: [0, 0, -.07 * k * 1.15] }))).flat());
  const bay = L / 8;
  for (const s of [-1, 1]) {
    add(shape(box(.2, 1.1, L), TEAL, WOOD_Z, { at: [s * 4, .55, 0] }), shape(box(.36, .1, L), BRASS, METAL, { at: [s * 3.93, 1.12, 0] }), shape(box(.2, .75, L), TEAL, WOOD_Z, { at: [s * 4, 3.27, 0] }),
      shape(box(.28, .09, L), BRASS, METAL, { at: [s * 3.95, 2.88, 0] }), shape(box(.26, .2, L), DARK, WOOD_Z, { at: [s * 3.95, .1, 0] }),
      ...Array.from({ length: 9 }, (_, i) => block(.26, 1.9, .26, WOOD, TRUNK, .04, { at: [s * 3.98, 2, (i - 4) * bay] })),
      ...Array.from({ length: 8 }, (_, i) => [block(.08, .62, bay - .7, '#2c7470', WOOD_Z, .03, { at: [s * 3.9, .62, (i - 3.5) * bay] }), block(.06, .06, .3, BRASS, METAL, .02, { at: [s * 3.86, 1.02, (i - 3.5) * bay] })]).flat());
    // The rack over the windows.
    add(shape(tube(.03, .03, L), BRASS, METAL, { at: [s * 3.3, 3.02, 0], turn: [PI / 2, 0, 0] }), ...[3.42, 3.6, 3.78].map((x) => shape(tube(.02, .02, L), BRASS, METAL, { at: [s * x, 2.94, 0], turn: [PI / 2, 0, 0] })),
      ...Array.from({ length: 9 }, (_, i) => shape(box(.62, .06, .06), BRASS, METAL, { at: [s * 3.62, 2.9, (i - 4) * bay] })));
  }
  for (const o of obstacles) {
    const s = Math.sign(o.x);
    if (o.kind === 'seat') {
      add(block(o.w, .3, o.d, PLUSH, CANVAS, .1, { at: [o.x, .52, o.z] }), block(o.w, .82, .24, PLUSH, CANVAS, .1, { at: [o.x, .96, o.z + .4] }), block(o.w + .06, .13, .3, WOOD, WOOD_X, .05, { at: [o.x, 1.42, o.z + .41] }),
        block(o.w - .1, .3, o.d - .16, DARK, WOOD_X, .03, { at: [o.x, .2, o.z] }), block(.13, .66, 1.1, WOOD, WOOD_Z, .05, { at: [o.x - s * .86, .74, o.z] }), shape(ball(.09, 10), BRASS, METAL, { at: [o.x - s * .86, 1.1, o.z - .48] }),
        ...[-.45, 0, .45].flatMap((x) => [.85, 1.12].map((y) => shape(ball(.035, 7), '#e9b95a', METAL, { at: [o.x + x, y, o.z + .275], size: [1, 1, .5] }))));
    } else {
      // One sees through to the next compartment.
      add(block(o.w, 1.12, o.d, TEAL, WOOD_X, .04, { at: [o.x, .56, o.z] }), block(o.w - .5, .62, o.d + .06, '#2c7470', WOOD_X, .03, { at: [o.x, .6, o.z] }), block(o.w + .04, .09, o.d + .12, BRASS, METAL, .02, { at: [o.x, 1.15, o.z] }),
        ...[1.42, 2.65, 3.9].map((x) => block(.12, 2.95, .2, WOOD, TRUNK, .04, { at: [s * x, 1.5, o.z] })), block(o.w, .1, .2, WOOD, WOOD_X, .03, { at: [o.x, 2.35, o.z] }),
        ...[1.72, 2.03, 2.34, 2.96, 3.27, 3.58].map((x) => shape(tube(.018, .018, 1.2, 6), BRASS, METAL, { at: [s * x, 1.75, o.z] })), shape(tube(.03, .03, .6), BRASS, METAL, { at: [s * 1.3, 1.45, o.z] }));
    }
  }
  for (const z of [-5, 5]) {
    add(block(8.1, .5, .3, WOOD, WOOD_X, .05, { at: [0, 3.2, z] }), block(8.1, .08, .4, BRASS, METAL, .02, { at: [0, 2.94, z] }));
    for (const s of [-1, 1]) { const m = sign(z < 0 ? 'NIGHT MAIL' : 'NO RETURNS'); m.position.set(0, 3.2, z + s * .17); m.rotation.y = s > 0 ? 0 : PI; all.add(m); }
  }
  // Both ends are full to the ceiling: pigeonholes, sacks and what nobody wanted.
  for (const s of [-1, 1]) {
    const z = s * END, back = (d: number) => z - s * d;
    add(block(8.1, 3.9, .2, TEAL, WOOD_X, .03, { at: [0, 1.9, z + s * .1] }), block(5, 2.7, .3, DARK, WOOD_X, .04, { at: [0, 1.4, back(.02)] }),
      ...Array.from({ length: 6 }, (_, r) => block(5, .06, .36, WOOD, WOOD_X, .015, { at: [0, .1 + r * .52, back(.1)] })), ...Array.from({ length: 8 }, (_, c) => block(.06, 2.7, .36, WOOD, WOOD_Z, .015, { at: [(c - 3.5) * .71, 1.4, back(.1)] })),
      ...Array.from({ length: 35 }, (_, i) => Array.from({ length: 1 + Math.floor(rand(i + s) * 4) }, (_, k) => shape(box(.46 - rand(i + k) * .12, .045, .3), PAPER[(i + k) % 4], CANVAS, { at: [(i % 7 - 3) * .71 + (rand(i * 3 + k) - .5) * .1, .17 + Math.floor(i / 7) * .52 + k * .055, back(.16 + rand(k + i) * .08)], turn: [0, (rand(i + k * 9) - .5) * .3, 0] }))).flat());
    add(...sack(-3.3, back(.55), 1.15, 1), ...sack(3.35, back(.6), 1.25, 2.2), ...sack(-2.65, back(.5), .8, 3), ...sack(3.3, back(.55), .75, 4, 1.05));
  }

  // Hung up: it all swings together.
  const swings: { hung: Group; long: number; lag: number }[] = [];
  const hang = (x: number, y: number, z: number, long: number, lag: number, ...parts: Parameters<typeof solid>[0]) => {
    const hung = new Group(); hung.position.set(x, y, z);
    const m = solid(parts, surface); m.castShadow = false; hung.add(m); scene.add(hung); swings.push({ hung, long, lag });
  };
  const lamps = [-7.9, -2.65, 2.65, 7.9];
  lamps.forEach((z, i) => hang(0, 3.95, z, .7, i * .3, shape(tube(.025, .025, .5), BRASS, METAL, { at: [0, -.25, 0] }), shape(tube(.1, .42, .24, 16), '#c2402f', METAL, { at: [0, -.58, 0] }), shape(tube(.43, .43, .035, 16), BRASS, METAL, { at: [0, -.7, 0] }), shape(ball(.17, 14), '#ffe7b0', GLOW, { at: [0, -.7, 0] })));
  for (const s of [-1, 1]) {
    add(shape(tube(.03, .03, L), BRASS, METAL, { at: [s * 1.75, 2.93, 0], turn: [PI / 2, 0, 0] }));
    hang(s * 1.75, 2.93, 0, .4, s, ...Array.from({ length: 14 }, (_, i) => { const z = (i - 6.5) * 1.48; return [shape(box(.05, .32, .02), '#7a4327', WORN, { at: [0, -.17, z] }), shape(new TorusGeometry(.085, .018, 6, 14), CREAM, 0, { at: [0, -.4, z] })]; }).flat());
    // A fringed pelmet, short enough to leave the night to the window.
    hang(s * 3.74, 2.84, 0, .5, s * 2, shape(box(.04, .2, L), PLUSH, CANVAS, { at: [0, -.1, 0] }), shape(box(.05, .035, L), DRAPE, CANVAS, { at: [0, -.19, 0] }),
      ...Array.from({ length: 48 }, (_, i) => shape(ball(.2, 8), i % 2 ? PLUSH : '#8c2b2b', CANVAS, { at: [0, -.21, (i - 23.5) * L / 48], size: [.09, .62, 1.05] })));
  }
  // Left loose: up in the racks and on its little wheels.
  const slides: { bag: Mesh; x: number; z: number; free: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const s = i % 2 ? 1 : -1, w = .5 + rand(i) * .4, h = .28 + rand(i + 4) * .16, bag = solid(suitcase(w, h, .42, ['#a4582f', '#2f6d69', '#c49a4e', '#6f3431', '#51657a'][i % 5]).map((g) => g.rotateY(PI / 2)), surface);
    const z = (Math.floor(i / 2) - 3) * 2.85 + (s > 0 ? .7 : -.5);
    bag.position.set(s * 3.62, 2.98 + h / 2, z); scene.add(bag); slides.push({ bag, x: s * 3.62, z, free: .35 + rand(i + 2) * .5 });
  }
  const carts = [0, 1].map((i) => {
    const g = new Group(), rim = TROLLEY;
    g.add(solid([
      shape(tube(rim, rim, .09, 18), WOOD, WOOD_X, { at: [0, .26, 0] }), shape(new TorusGeometry(rim, .035, 6, 22), BRASS, METAL, { at: [0, .27, 0], turn: [PI / 2, 0, 0] }), shape(new TorusGeometry(rim, .025, 6, 22), BRASS, METAL, { at: [0, .75, 0], turn: [PI / 2, 0, 0] }),
      ...Array.from({ length: 8 }, (_, k) => shape(tube(.018, .018, .5, 6), BRASS, METAL, { at: [sin(k * PI / 4) * rim, .5, Math.cos(k * PI / 4) * rim] })), ...[0, 1, 2, 3].map((k) => shape(ball(.1, 10), '#2a2325', WORN, { at: [sin(k * PI / 2) * .32, .1, Math.cos(k * PI / 2) * .32] })),
      ...(i ? [...sack(-.12, -.08, .85, 1, .3), ...sack(.2, .16, .6, 3, .3)] : [block(.6, .4, .5, '#c99654', CANVAS, .03, { at: [-.04, .52, 0], turn: [0, .3, 0] }), block(.42, .3, .36, '#2f6d69', CANVAS, .03, { at: [.02, .87, 0], turn: [0, -.5, 0] }), block(.62, .06, .52, CREAM, CANVAS, .01, { at: [-.04, .53, 0], turn: [0, .3, 0] }), rope([-.2, 1.05, 0], [.2, 1.05, 0], -.05, .02)]),
    ], surface)); scene.add(g); return g;
  });
  // Each fitting is a thing of its own, so it can make way for the camera.
  scene.add(...all.children);
  return { swings, slides, carts, lamps };
}
