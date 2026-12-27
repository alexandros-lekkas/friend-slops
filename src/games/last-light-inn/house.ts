/** The inn: three crooked storeys up a rock by the sea. Every window in it belongs to one of the lamps. */
import { BufferGeometry, CanvasTexture, Color, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, SRGBColorSpace } from 'three';
import { ball, barrel, block, box, join, roof, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { BRICKS, CANVAS, IRON, PLANKS, PLASTER, SHINGLES, SMOOTH, STONE, WOOD_X, WOOD_Z } from '../../render/patterns';
import { dead, rock } from '../../render/plants';
import type { LitScene } from '../../render/light';
import { LAMPS } from './rules';

const { sin, cos, PI, max, abs } = Math;
export const TIMBER = '#4b2f2c', BRASS = '#c39a52', IRONED = '#2b3346', CREAM = '#f3e3bd';
const WALLS = ['#c78f68', '#8fa08d', '#b58a94'], ROOFS = ['#5b4a74', '#47587c', '#6a4467'];
export const UP = 3.6;

/** Nothing here was built with a level. The same bend for everything that belongs together. */
function crooked(g: BufferGeometry, f: number): BufferGeometry {
  const at = g.attributes.position, base = f * UP;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), h = max(0, (y - base) / 3.3);
    at.setX(i, x + h * (0.17 * sin(y * 0.8 + f * 2.2) + 0.05 * sin(x * 1.3 + f)));
    at.setY(i, y + h * 0.13 * sin(x * 0.62 + f * 1.9));
  }
  return g;
}
const PRINT = '900 92px Nunito, sans-serif';
function board(words: string, width: number, height: number) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
  canvas.width = 768;
  canvas.height = Math.round(768 * height / width);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const print = () => {
    const { width: w, height: h } = canvas;
    ctx.fillStyle = '#22333f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 7;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = CREAM;
    ctx.font = PRINT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words, w / 2, h / 2 + 6, w - 70);
    map.needsUpdate = true;
  };
  print();
  void document.fonts.load(PRINT).then(print);
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map }));
}

/** A window with its frame and shutters. The pane itself is kept apart, as it is dark or lit. */
function windowAt(x: number, y: number, z: number, w: number, h: number, f: number, shutters = true) {
  const frame = [
    block(w + 0.36, 0.13, 0.34, TIMBER, WOOD_X).translate(x, y - 0.03, z + 0.12), block(w + 0.22, 0.13, 0.2, TIMBER, WOOD_X).translate(x, y + h, z + 0.08),
    block(0.05, h, 0.07, TIMBER, WOOD_Z).translate(x, y + h / 2, z + 0.1), block(w, 0.05, 0.07, TIMBER, WOOD_X).translate(x, y + h * 0.58, z + 0.1),
    ...[-1, 1].map((s) => block(0.11, h, 0.13, TIMBER, WOOD_Z).translate(x + s * w / 2, y + h / 2, z + 0.07)),
  ];
  // One of the two always hangs by a single nail.
  if (shutters) for (const s of [-1, 1]) frame.push(shape(box(w * 0.46, h * 0.98, 0.07), ['#7d3b3f', '#35646a', '#4c5a86'][f], PLANKS,
    { at: [x + s * w * 0.79, y + h / 2, z + 0.06], turn: [0, 0, abs(sin(x * 7 + f * 3)) > 0.7 ? s * 0.13 : 0] }));
  return { frame, pane: shape(box(w, h, 0.03), '#ffffff', SMOOTH, { at: [x, y + h / 2, z + 0.06] }) };
}
/** The filled triangle under a gable roof. */
function gable(w: number, rise: number, deep: number, color: string, at: Vec3) {
  const s = new Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, rise);
  return shape(new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), color, PLASTER, { at });
}

/** Which lamp lights the four windows of a floor, from left to right. */
const ORDER = [0, 2, 3, 1], COLUMNS = [-5.35, -2.5, 2.5, 5.35];

export function house(scene: LitScene) {
  const root = new Group(), deck: BufferGeometry[] = [], walls: BufferGeometry[] = [], panes: BufferGeometry[][] = LAMPS.map(() => []);
  scene.add(root);
  for (let f = 0; f < 3; f++) {
    const y = f * UP, z = -f * 12, face = z - 4.05, here: BufferGeometry[] = [];
    const see = (lamp: number, x: number, yy: number, zz: number, w: number, h: number, shutters = true) => {
      const { frame, pane } = windowAt(x, yy, zz, w, h, f, shutters);
      here.push(...frame);
      panes[f * 4 + lamp].push(crooked(pane, f));
    };
    // The ground everybody runs on: warm boards, a red carpet that has been here for ever.
    deck.push(shape(box(21.8, 0.3, 8.3), TIMBER, WOOD_X, { at: [0, y - 0.21, z] }));
    for (let i = 0; i < 36; i++) deck.push(shape(box(0.585, 0.07, 8.3), ['#8a5a41', '#7a4d3a', '#94654a', '#825340'][(i * 7 + f) % 4], WOOD_Z, { at: [(i - 17.5) * 0.605, y - 0.035 + (i * 5 % 3) * 0.004, z] }));
    const red = ['#8e2f3b', '#2f6468', '#5c3f7a'][f];
    deck.push(shape(box(14.2, 0.014, 2.5), red, CANVAS, { at: [0, y + 0.02, z] }));
    for (const s of [-1, 1]) deck.push(shape(box(14.2, 0.016, 0.09), '#d9a94f', CANVAS, { at: [0, y + 0.021, z + s * 1.1] }), shape(box(0.09, 0.016, 2.3), '#d9a94f', CANVAS, { at: [s * 6.95, y + 0.021, z] }));
    for (let n = -5; n <= 5; n++) deck.push(shape(box(0.46, 0.016, 0.46), n % 2 ? '#d9a94f' : '#e8c987', CANVAS, { at: [n * 1.2, y + 0.022, z], turn: [0, PI / 4, 0] }));
    // What it all stands on.
    if (f) deck.push(shape(box(21.4, y + 1.2, 8), '#59586a', BRICKS, { at: [0, (y - 1.2) / 2 - 0.35, z] }));

    here.push(shape(box(14.4, 3.5, 3.7), WALLS[f], PLASTER, { at: [0, y + 1.7, face - 1.95] }));
    for (const x of [-7.15, -3.92, -1.05, 1.05, 3.92, 7.15]) here.push(shape(box(0.2, 3.4, 0.2), TIMBER, WOOD_Z, { at: [x, y + 1.7, face] }));
    for (const [h, tall] of [[0.14, 0.28], [0.98, 0.13], [3.3, 0.28]]) for (let i = 0; i < 6; i++) {
      if (h === 0.98 && (i === 2 || i === 3)) continue;
      here.push(shape(box(2.5, tall, 0.22), TIMBER, WOOD_X, { at: [(i - 2.5) * 2.42, y + h, face] }));
    }
    for (const [x, way] of [[-6.6, 1], [-1.45, -1], [1.45, 1], [6.6, -1]]) here.push(shape(box(0.13, 0.95, 0.14), TIMBER, WOOD_Z, { at: [x, y + 0.55, face + 0.01], turn: [0, 0, way * 0.5] }));
    COLUMNS.forEach((x, i) => see(ORDER[i], x, y + 1.22, face, 1.15, 1.45));
    // Flowers under the windows. They have seen better summers.
    for (const x of COLUMNS) {
      here.push(shape(box(1.3, 0.2, 0.24), '#7a4a38', WOOD_X, { at: [x, y + 1.02, face + 0.24] }));
      for (let n = 0; n < 6; n++) here.push(shape(ball(0.1, 7), ['#5d7a52', '#c4555a', '#6a8857'][(n + f) % 3], SMOOTH, { at: [x + (n - 2.5) * 0.21, y + 1.17 + (n % 2) * 0.05, face + 0.25] }));
    }
    // The front door, round at the top, with a brass knocker.
    const paint = ['#a33f3c', '#2f7271', '#725093'][f];
    here.push(shape(box(1.3, 2, 0.12), paint, PLANKS, { at: [0, y + 1, face + 0.08] }), shape(tube(0.65, 0.65, 0.12, 24), paint, PLANKS, { at: [0, y + 2, face + 0.08], turn: [PI / 2, 0, 0] }),
      shape(tube(0.3, 0.3, 0.06, 20), '#e8b45c', SMOOTH, { at: [0, y + 2.02, face + 0.13], turn: [PI / 2, 0, 0] }), shape(ball(0.07, 10), BRASS, SMOOTH, { at: [0.45, y + 1.02, face + 0.2] }), shape(ball(0.1, 10), BRASS, SMOOTH, { at: [0, y + 1.4, face + 0.17], size: [1, 1.2, 0.5] }));
    for (const s of [-1, 1]) here.push(shape(box(0.15, 2.05, 0.24), TIMBER, WOOD_Z, { at: [s * 0.74, y + 1, face + 0.08] }));
    for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * PI; here.push(shape(box(0.17, 0.3, 0.24), i % 2 ? '#83808f' : '#6f6c7e', STONE, { at: [cos(a) * 0.78, y + 2 + sin(a) * 0.78, face + 0.08], turn: [0, 0, a - PI / 2] })); }

    // Eaves the whole way along, sagging in the middle.
    for (let i = 0; i < 8; i++) for (let row = 0; row < 2; row++) here.push(shape(box(1.95, 0.14, 1.15), ROOFS[f], SHINGLES, { at: [(i - 3.5) * 1.92, y + 3.52 + row * 0.42, face + 0.42 - row * 0.95], turn: [0.42, 0, 0] }));
    here.push(shape(box(14.6, 0.3, 2.2), ROOFS[f], SHINGLES, { at: [0, y + 3.72, face - 2.5] }));
    if (f < 2) {
      // Two gables that lean towards each other, and a chimney that would rather not.
      for (const [n, x] of [-3.95, 3.95].entries()) {
        const w = 4.7 - n * 0.4, rise = 2.5 - n * 0.3 + f * 0.2;
        here.push(shape(box(w - 0.5, 0.95, 1.5), WALLS[(f + 1) % 3], PLASTER, { at: [x, y + 3.85, face - 0.72] }), gable(w - 0.4, rise, 1.5, WALLS[(f + 1) % 3], [x, y + 4.3, face - 1.47]), roof(w + 0.5, 2.1, rise + 0.1, ROOFS[f]).translate(x, y + 4.27, face - 0.7));
        for (const s of [-1, 1]) see(ORDER[n * 2 + (s + 1) / 2], x + s * 0.62, y + 3.75, face + 0.06, 0.82, 1.12, false);
        here.push(shape(box(w - 0.4, 0.17, 0.2), TIMBER, WOOD_X, { at: [x, y + 5.02, face + 0.05] }), shape(box(0.15, rise - 0.9, 0.16), TIMBER, WOOD_Z, { at: [x, y + 5.4, face + 0.05] }));
      }
      for (const [x, h] of [[-0.7, 2.3], [6.6, 1.7]]) here.push(shape(box(0.62, h, 0.62), '#8a5650', PLASTER, { at: [x, y + 3.8 + h / 2, face - 1.5], turn: [0, 0, x < 0 ? 0.07 : -0.09] }), shape(box(0.8, 0.16, 0.8), '#5f5b6c', STONE, { at: [x - (x < 0 ? 0.08 : -0.08), y + 3.85 + h, face - 1.5] }), ...[-1, 1].map((s) => shape(tube(0.11, 0.14, 0.34, 8), '#a5624e', SMOOTH, { at: [x + s * 0.17, y + 4.05 + h, face - 1.5] })));
    }
    walls.push(...here.map((g) => crooked(g, f)));

    // Railings with a flower box here and there, and the way down to nothing.
    for (const side of [-1, 1]) {
      deck.push(shape(box(0.16, 0.13, 8.2), TIMBER, WOOD_Z, { at: [side * 10.6, y + 1.02, z] }));
      for (let n = 0; n < 12; n++) deck.push(shape(tube(0.045, 0.07, 1, 7), n % 4 ? '#8f6a55' : TIMBER, WOOD_Z, { at: [side * 10.6, y + 0.5, z - 4 + n * 0.727] }));
    }
    if (f) {
      deck.push(shape(box(14.6, 0.12, 0.15), TIMBER, WOOD_X, { at: [0, y + 0.84, z + 4.08] }));
      for (let n = 0; n < 25; n++) deck.push(shape(tube(0.04, 0.06, 0.82, 7), '#8f6a55', WOOD_Z, { at: [(n - 12) * 0.6, y + 0.42, z + 4.08] }));
    }
    // Towers beside the stairs, with a hat each.
    for (const side of [-1, 1]) {
      const x = side * 13.1, zz = z - 5.5, h = 5.6 + (f * 3 + side + 1) % 4 * 0.9, lean = side * -0.03, tower: BufferGeometry[] = [];
      tower.push(shape(tube(1.75, 1.95, h + 1.6, 14), WALLS[(f + (side > 0 ? 1 : 2)) % 3], PLASTER, { at: [0, h / 2 - 0.8, 0] }), shape(tube(0.02, 2.35, 2.9, 14), ROOFS[(f + 1) % 3], SHINGLES, { at: [0, h + 1.4, 0] }),
        ...[0.4, h * 0.55, h - 0.1].map((yy) => shape(tube(1.88, 1.9, 0.2, 14), TIMBER, WOOD_X, { at: [0, yy, 0] })), shape(ball(0.16, 10), BRASS, SMOOTH, { at: [0, h + 2.95, 0] }));
      const lamp = side < 0 ? 0 : 1;
      for (const [n, a] of [-side * 0.55, -side * 1.3].entries()) {
        const { frame, pane } = windowAt(0, 1.3 + n * 1.9, 1.78, 0.75, 1.05, f, false);
        for (const g of [...frame, pane]) g.rotateY(a);
        tower.push(...frame);
        panes[f * 4 + (n ? lamp + 2 : lamp)].push(pane.rotateZ(lean).translate(x, y, zz));
      }
      deck.push(...tower.map((g) => g.rotateZ(lean).translate(x, y, zz)), shape(tube(2.05, 2.9, y + 3, 12), '#59586a', BRICKS, { at: [x, y / 2 - 2.2, zz] }));
    }
  }
  // The quay before the door, one step down.
  for (let row = 0; row < 7; row++) for (let i = 0; i < 15; i++) deck.push(shape(box(1.42, 0.3, 0.8), ['#6d6a80', '#625f76', '#77738a'][(i * 5 + row * 3) % 3], PLASTER, { at: [(i - 7 + (row % 2) * 0.4) * 1.46, -0.42 + (i * 7 + row) % 3 * 0.012, 4.6 + row * 0.83] }));
  // Stairs, worn in the middle.
  for (let f = 0; f < 2; f++) for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) deck.push(shape(box(3.2, 0.3, 0.27), ['#8d8492', '#7d7687'][i % 2], STONE, { at: [side * 8.7, f * UP + (i + 0.5) * 0.2 - 0.15, -f * 12 - 4 - (i + 0.5) * 4 / 18] }));
    deck.push(shape(box(1.5, 0.02, 5.36), ['#8e2f3b', '#2f6468'][f], CANVAS, { at: [side * 8.7, f * UP + 1.89, -f * 12 - 6.02], turn: [Math.atan(0.9), 0, 0] }));
    for (const edge of [-1, 1]) {
      deck.push(shape(box(0.13, 0.13, 5.39), TIMBER, WOOD_Z, { at: [side * 8.7 + edge * 1.5, f * UP + 2.8, -f * 12 - 6], turn: [Math.atan(0.9), 0, 0] }));
      for (let i = 0; i <= 6; i++) deck.push(shape(tube(0.045, 0.06, 1, 7), '#8f6a55', WOOD_Z, { at: [side * 8.7 + edge * 1.5, f * UP + i * 0.6 + 0.5, -f * 12 - 4 - i * 0.667] }));
    }
  }

  // The top: a great gable and over it the lantern that gives the inn its name.
  const top = 2 * UP, face = -28.05, grand: BufferGeometry[] = [];
  grand.push(shape(box(9.4, 1.3, 2.4), WALLS[2], PLASTER, { at: [0, top + 4.1, face - 1.2] }), gable(9.3, 4.6, 2.4, WALLS[2], [0, top + 4.7, face - 2.4]), roof(10.6, 3.1, 4.8, ROOFS[2]).translate(0, top + 4.65, face - 1.1));
  for (const [i, x] of [-3, -1, 1, 3].entries()) {
    const { frame, pane } = windowAt(x, top + 3.95, face + 0.04, 0.95, 1.2, 2, false);
    grand.push(...frame);
    panes[8 + ORDER[i]].push(crooked(pane, 2));
  }
  for (const [i, x] of [-0.75, 0.75].entries()) {
    const { frame, pane } = windowAt(x, top + 5.9, face + 0.04, 0.9, 1.15, 2, false);
    grand.push(...frame);
    panes[8 + ORDER[i * 3]].push(crooked(pane, 2));
  }
  grand.push(...[5.5, 7.4].map((h, i) => shape(box(8 - i * 3.6, 0.17, 0.2), TIMBER, WOOD_X, { at: [0, top + h, face + 0.05] })));
  walls.push(...grand.map((g) => crooked(g, 2)));
  const mast: BufferGeometry[] = [];
  mast.push(shape(tube(1.35, 1.65, 4.4, 12), WALLS[0], PLASTER, { at: [0, 0, 0] }), shape(tube(1.95, 1.5, 0.35, 12), TIMBER, WOOD_X, { at: [0, 2.3, 0] }), shape(tube(0.02, 1.9, 2, 12), ROOFS[1], SHINGLES, { at: [0, 5.2, 0] }), shape(ball(0.18, 10), BRASS, SMOOTH, { at: [0, 6.25, 0] }),
    ...Array.from({ length: 8 }, (_, i) => shape(tube(0.06, 0.06, 1.8, 6), IRONED, IRON, { at: [sin(i / 8 * 2 * PI) * 1.2, 3.3, cos(i / 8 * 2 * PI) * 1.2] })), shape(tube(1.32, 1.32, 0.12, 12), IRONED, IRON, { at: [0, 4.2, 0] }));
  walls.push(...mast.map((g) => g.rotateZ(0.05).translate(0, top + 9.4, face - 3.2)));

  // Beside it all: rocks, bare trees, a jetty with a boat nobody came back for.
  const wild: BufferGeometry[] = [];
  for (const [x, y, z, s] of [[-13.4, -2, 1.5, 2.6], [13.6, -2, 0.4, 2.9], [-15.5, -1.6, -7, 3.2], [16, -1.4, -9, 3.4], [-15.8, 1.2, -17, 3.4], [15.6, 1.4, -20, 3.2], [-9, -2.6, 7.4, 2.2], [9.6, -2.7, 8, 2]]) wild.push(rock().scale(s, s, s).rotateY(x * z).translate(x, y, z));
  for (const [x, y, z, s] of [[-12.9, 0.7, 1.6, 1.25], [13, 0.9, 1, 1.15], [-16, 1.4, -7.5, 1.6], [16.6, 1.6, -10.5, 1.7]]) wild.push(dead().scale(s, s, s).rotateY(x < 0 ? 0.9 : -0.8).translate(x, y, z));
  for (let i = 0; i < 9; i++) wild.push(shape(box(1.9, 0.09, 0.52), i % 2 ? '#6f5548' : '#5f483f', WOOD_X, { at: [3, -0.75, 10.2 + i * 0.6] }));
  wild.push(barrel().translate(10.1, 0, 3.55), barrel().translate(-10.1, UP, -14.9));
  const land = solid(deck, surface), front = solid(walls, surface), nature = solid(wild, surface);
  root.add(land, front, nature);

  for (const [f, words] of ['LAST LIGHT INN', 'NO GHOSTS', 'SLEEP WELL'].entries()) {
    const w = f ? 2.5 : 3.2, tilt = [0.04, -0.06, 0.03][f], sign = board(words, w, 0.6);
    sign.position.set(4, f * UP + 3.42, -f * 12 - 2.92);
    sign.rotation.z = tilt;
    root.add(sign, solid([shape(box(w + 0.16, 0.74, 0.07), TIMBER, WOOD_X, { at: [4, f * UP + 3.42, -f * 12 - 2.97], turn: [0, 0, tilt] })], surface));
  }
  const glass = panes.map((list) => {
    const material = new MeshBasicMaterial({ color: '#1c2a45' }), mesh = new Mesh(join(list), material);
    root.add(mesh);
    return material;
  });
  const beacon = new MeshBasicMaterial({ color: '#2a3550' }), eye = new Mesh(tube(1.02, 1.02, 1.7, 12), beacon);
  eye.position.set(-0.16, top + 12.7, face - 3.2);
  root.add(eye);
  return { root, glass, beacon, eye: eye.position, dark: new Color('#1c2a45'), warm: new Color('#ffb350') };
}
