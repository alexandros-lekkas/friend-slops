import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { ball, barrel, box, crate, rope, roof, shape, solid, surface, tube, wall, windowFrame, type Vec3 } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { CANVAS, GLOW, IRON, PLANKS, PLASTER, SMOOTH, WOOD_X } from '../../render/patterns';
import { brass, cream, furniture, metal, plank, timber } from './models';
import { CARTS } from './rules';

const INKS = { red: '#b8473a', teal: '#2f7a78', plum: '#6b4a78', gold: '#d3923a' };
const PRINT = '900 84px Nunito, sans-serif';

/** A painted board. `draw` paints what is not writing. */
export function sign(words: string, ink: string, paper: string, width: number, height: number, draw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
  canvas.width = 512;
  canvas.height = Math.round(512 * height / width);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const print = () => {
    const { width: w, height: h } = canvas;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = ink;
    if (draw) draw(ctx, w, h);
    else {
      ctx.lineWidth = 5;
      ctx.strokeRect(12, 12, w - 24, h - 24);
    }
    ctx.font = PRINT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words, w / 2, h / 2 + 5, w - 56);
    map.needsUpdate = true;
  };
  print();
  void document.fonts.load(PRINT).then(print);
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, side: DoubleSide }));
}

/** Striped cloth with a scalloped edge that falls towards the customer. Its back edge is at y, z = 0. */
function awning(w: number, deep: number, color: string) {
  const n = Math.round(w / 0.36), parts = [];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * w / n, c = i % 2 ? cream : color;
    parts.push(shape(box(w / n + 0.005, 0.035, deep), c, CANVAS, { at: [x, -0.2, deep / 2], turn: [0.38, 0, 0] }),
      shape(box(w / n + 0.005, 0.17, 0.03), c, CANVAS, { at: [x, -0.45, deep * 0.965] }),
      shape(tube(w / n / 2, w / n / 2, 0.03, 12), c, CANVAS, { at: [x, -0.53, deep * 0.965], turn: [Math.PI / 2, 0, 0] }));
  }
  return parts;
}
const move = <T extends { translate(x: number, y: number, z: number): T; rotateY(a: number): T }>(parts: T[], x: number, y: number, z: number, turn = 0) =>
  parts.map((p) => p.rotateY(turn).translate(x, y, z));

/** A paper lantern: ribs, two rims and a tassel. */
function lantern(x: number, y: number, z: number, color: string, r = 0.27) {
  return [
    shape(ball(r, 16), color, GLOW, { at: [x, y, z], size: [1, 0.86, 1] }),
    ...[-0.5, 0, 0.5].map((k) => shape(tube(r * Math.sqrt(1 - k * k) + 0.006, r * Math.sqrt(1 - k * k) + 0.006, 0.014, 16), '#8b3b2a', SMOOTH, { at: [x, y + k * r * 0.86, z] })),
    ...[-1, 1].map((k) => shape(tube(r * 0.42, r * 0.42, 0.05, 12), metal, SMOOTH, { at: [x, y + k * r * 0.85, z] })),
    shape(tube(0.012, 0.035, 0.2, 6), INKS.gold, CANVAS, { at: [x, y - r - 0.09, z] }),
  ];
}

/** What lies on a counter, by trade: fruit, teapots, cloth, books. */
function goods(trade: number, w: number) {
  const parts = [];
  for (let i = 0; i < Math.floor(w / 0.62); i++) {
    const x = (i + 0.5 - Math.floor(w / 0.62) / 2) * 0.62;
    if (trade === 0) {
      parts.push(shape(box(0.55, 0.14, 0.5), timber, WOOD_X, { at: [x, 0.07, 0], turn: [0.16, 0, 0] }));
      const c = ['#e0762a', '#c23b34', '#e6b53c', '#7d9a3d'][i % 4];
      for (let n = 0; n < 11; n++) parts.push(shape(ball(0.075, 8), c, SMOOTH, { at: [x + (n % 4 - 1.5) * 0.125, 0.18 + (n > 7 ? 0.09 : 0), (Math.floor(n / 4) - 0.8) * 0.14] }));
    } else if (trade === 1) {
      const c = [INKS.teal, cream, INKS.red, '#547a9c'][i % 4], s = 0.8 + (i * 7 % 5) * 0.09;
      parts.push(shape(ball(0.17 * s, 14), c, SMOOTH, { at: [x, 0.15 * s, 0], size: [1, 0.85, 1] }), shape(ball(0.035, 8), brass, SMOOTH, { at: [x, 0.32 * s, 0] }),
        shape(tube(0.022, 0.045, 0.2, 8), c, SMOOTH, { at: [x + 0.2 * s, 0.2 * s, 0], turn: [0, 0, -0.75] }));
    } else if (trade === 2) {
      for (let n = 0; n < 4; n++) parts.push(shape(tube(0.075, 0.075, 0.62, 12), [INKS.plum, INKS.gold, INKS.teal, '#c96b57'][(i + n) % 4], CANVAS,
        { at: [x + (n % 2) * 0.17 - 0.08, 0.08 + Math.floor(n / 2) * 0.15, 0], turn: [Math.PI / 2, 0, 0] }));
    } else {
      for (let n = 0; n < 3 + i % 3; n++) parts.push(shape(box(0.4, 0.075, 0.3), [INKS.red, '#4b6a87', INKS.gold, '#5d7a4b', INKS.plum][(i + n * 2) % 5], SMOOTH,
        { at: [x, 0.04 + n * 0.08, 0], turn: [0, Math.sin(i * 5 + n * 3) * 0.3, 0] }));
    }
  }
  return parts;
}

/** A stall with its counter towards +z. */
function stall(w: number, color: string, trade: number) {
  return [
    plank(0, 0.46, 0, w, 0.92, 0.85, timber, PLANKS),
    plank(0, 0.95, 0.04, w + 0.14, 0.08, 1.02, '#c89a68'),
    ...Array.from({ length: Math.round(w / 0.5) }, (_, i) =>
      shape(box(0.36, 0.5, 0.02), i % 2 ? color : cream, CANVAS, { at: [(i + 0.5 - Math.round(w / 0.5) / 2) * w / Math.round(w / 0.5), 0.62, 0.46], turn: [0, 0, 0] })),
    ...[-1, 1].flatMap((s) => [plank(s * (w / 2 - 0.06), 1.5, 0.4, 0.09, 1.9, 0.09, brass, IRON), plank(s * (w / 2 - 0.06), 1.5, -0.5, 0.09, 2.9, 0.09, brass, IRON)]),
    plank(0, 1.9, -0.55, w, 1.9, 0.08, '#6a4438', PLANKS),
    ...[1.65, 2.15].map((y) => plank(0, y, -0.38, w - 0.2, 0.05, 0.32, '#c89a68')),
    ...move(goods(trade, w - 0.2), 0, 0.99, 0.05),
    ...move(goods((trade + 1) % 4, w - 0.5), 0, 1.67, -0.38).map((g) => g),
    ...move(awning(w + 0.3, 1.45, color), 0, 2.95, -0.45),
  ];
}

/** A narrow town house, feet at y = 0 and front towards +z. */
function house(w: number, h: number, color: string, i: number) {
  const parts = [wall(w, h, i % 3 === 1 ? 'brick' : 'plaster', 0.5, color).translate(0, 0, -0.3), roof(2.6, w + 0.3, 1.15, ['#7d4038', '#4c5a72', '#6d4a52'][i % 3]).rotateY(Math.PI / 2).translate(0, h, -0.5),
    plank(0, h * 0.62, 0, w, 0.12, 0.16, '#5b4038')];
  for (const [n, y] of [3.35, 5.1].entries()) {
    if (y + 1.5 > h) continue;
    for (const s of [-1, 1]) parts.push(windowFrame(0.85, 1.15, (i * 3 + n * 5 + s) % 4 !== 0).translate(s * w * 0.24, y, 0));
  }
  parts.push(plank(w * 0.3, h + 1.1, -0.6, 0.42, 1.2, 0.42, '#7a4b41'));
  return parts;
}

/** One of the carts in the middle of the street. */
function cart(color: string, words: string) {
  const root = new Group();
  const body = [plank(0, 0.62, 0, 2.7, 0.5, 1.3, color, PLANKS), plank(0, 0.9, 0, 2.86, 0.08, 1.46, '#c89a68'), plank(0, 0.36, 0, 2.5, 0.08, 1.1, timber)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.push(plank(x * 1.25, 1.55, z * 0.55, 0.07, 1.3, 0.07, brass, IRON),
      shape(tube(0.34, 0.34, 0.09, 18), timber, WOOD_X, { at: [x * 0.86, 0.34, z * 0.72], turn: [Math.PI / 2, 0, 0] }),
      shape(tube(0.24, 0.24, 0.11, 18), color, SMOOTH, { at: [x * 0.86, 0.34, z * 0.72], turn: [Math.PI / 2, 0, 0] }),
      shape(tube(0.07, 0.07, 0.15, 10), brass, IRON, { at: [x * 0.86, 0.34, z * 0.72], turn: [Math.PI / 2, 0, 0] }));
  }
  for (const s of [0, Math.PI]) body.push(...move(awning(3, 0.95, color), 0, 2.5, 0, s), ...move(goods(s ? 0 : 1, 2.5), 0, 0.95, 0).map((g) => g.translate(0, 0, s ? -0.32 : 0.32)));
  body.push(plank(0, 2.51, 0, 3, 0.08, 0.1, timber), ...lantern(-1.05, 1.86, 0, '#f0a24a', 0.17), ...lantern(1.05, 1.86, 0, '#f0a24a', 0.17));
  body.push(plank(0, 2.76, 0, 2.02, 0.52, 0.06, timber));
  root.add(solid(body, surface));
  for (const s of [-1, 1]) {
    const board = sign(words, cream, color, 1.9, 0.4);
    board.position.set(0, 2.76, s * 0.04);
    if (s < 0) board.rotation.y = Math.PI;
    root.add(board);
  }
  return root;
}

const TOWN = ['#c9876a', '#8c9a8f', '#d1a877', '#7f8fa8', '#b8786c'];
const TRADES: [string, keyof typeof INKS][][] = [
  [['100% LAMP', 'red'], ['REAL VASES', 'teal'], ['NO REFUNDS', 'plum'], ['SMELLS FINE', 'gold']],
  [['YOU SAT ON IT', 'teal'], ['NOT HAUNTED', 'gold'], ['ALMOST NEW', 'red'], ['ASK THE CHAIR', 'plum']],
];

/** A street between two rows of stalls. Returns the carts, which make room for a picture of everybody. */
export function street(scene: LitScene) {
  const parts = [plank(0, -0.16, 0, 30, 0.3, 24, '#75706f', PLASTER)];
  // Worn flagstones: rows of their own width, a little up and down.
  for (let row = 0; row < 15; row++) for (let i = 0; i < 17; i++) {
    const k = Math.sin(row * 127.1 + i * 311.7) * 43758.5, luck = k - Math.floor(k);
    const x = (i - 8 + (row % 2) * 0.5) * 1.2;
    if (Math.abs(x) > 9.9) continue;
    parts.push(shape(box(1.15, 0.05, 0.87), ['#86807b', '#7d7a7a', '#918779', '#777680'][Math.floor(luck * 4)], PLASTER, { at: [x, -0.022 + luck * 0.012, (row - 7) * 0.92], turn: [0, (luck - 0.5) * 0.02, 0] }));
  }
  for (const [x, z, c, d] of [[-4.6, 3.6, '#8c3f3b', '#d9a45c'], [4.9, -3.6, '#2f6664', '#dcb874'], [0.2, -3.2, '#5b4468', '#d08f62']] as const) {
    parts.push(plank(x, 0.012, z, 3.3, 0.02, 2, c, CANVAS), plank(x, 0.018, z, 2.9, 0.02, 1.62, d, CANVAS), plank(x, 0.024, z, 2.74, 0.02, 1.46, c, CANVAS));
    for (const k of [-1, 0, 1]) parts.push(shape(box(0.52, 0.02, 0.52), d, CANVAS, { at: [x + k * 0.86, 0.03, z], turn: [0, Math.PI / 4, 0] }));
    for (let i = 0; i < 14; i++) for (const s of [-1, 1]) parts.push(plank(x + s * 1.72, 0.012, z + (i - 6.5) * 0.14, 0.16, 0.012, 0.045, cream, CANVAS));
  }
  for (const side of [-1, 1]) {
    const turn = side > 0 ? Math.PI : 0;
    TRADES[(side + 1) / 2].forEach(([words, ink], i) => {
      const x = (i - 1.5) * 4.75, z = side * 7.35;
      parts.push(...move(stall(4, INKS[ink], (i + (side > 0 ? 2 : 0)) % 4), x, 0, z, turn));
      const board = sign(words, cream, INKS[ink], 2.5, 0.46);
      board.position.set(x, 3.12, z - side * 0.36);
      board.rotation.y = turn;
      scene.add(board);
      parts.push(plank(x, 3.12, z - side * 0.33, 2.64, 0.6, 0.05, timber), ...lantern(x - 1.55 , 2.0, z - side * 0.62, '#ffb860', 0.18), ...lantern(x + 1.55, 2.0, z - side * 0.62, '#ffb860', 0.18));
    });
    for (let i = 0; i < 6; i++) parts.push(...move(house(4.1, 5.6 + (i * 5 + side) % 3 * 0.75, TOWN[(i + side + 1) % 5], i + side + 1), (i - 2.5) * 4.15, 0, side * 9.4, turn));
  }
  // Both ends: a gate of lanterns with the town going on behind it, and things waiting to be sold.
  for (const side of [-1, 1]) {
    const x = side * 10.1;
    for (const z of [-2.3, 2.3]) parts.push(plank(x, 2.1, z, 0.34, 4.2, 0.34, INKS.red, WOOD_X), plank(x, 0.2, z, 0.56, 0.4, 0.56, '#77706c', PLASTER));
    parts.push(plank(x, 4.25, 0, 0.44, 0.26, 6.2, INKS.red), plank(x, 3.7, 0, 0.26, 0.2, 5, INKS.red), plank(x, 4.45, 0, 0.62, 0.12, 6.6, '#4c3a40'));
    for (const z of [-1.5, -0.5, 0.5, 1.5]) parts.push(...lantern(x, 3.1, z, z > 0 === side > 0 ? '#e8623f' : '#f3b04f', 0.25));
    for (const z of [-4.9, 4.9]) {
      parts.push(crate(0.95).translate(x - side * 0.1, 0.47, z), crate(0.8).rotateY(0.4).translate(x + side * 0.1, 1.34, z + 0.1), barrel().translate(x - side * 0.05, 0, z + 1.15), crate(0.7).rotateY(0.7).translate(x, 0.35, z - 1),
        ...lantern(x, 2.25, z, '#ffb860', 0.2), plank(x + side * 0.4, 1.45, z, 0.1, 2.9, 0.1, timber), plank(x + side * 0.15, 2.7, z, 0.6, 0.07, 0.07, timber));
    }
    for (let i = 0; i < 5; i++) parts.push(...move(house(4.1, 5.2 + (i * 7 + side) % 3 * 0.8, TOWN[(i * 2 + side + 1) % 5], i + 2), side * 14.6, 0, (i - 2) * 4.15, -side * Math.PI / 2));
  }
  // Bulbs and lanterns across the street.
  for (const [i, x] of [-7.2, -2.4, 2.4, 7.2].entries()) {
    const from: Vec3 = [x - 1, 4.9, -8.2], to: Vec3 = [x + 1, 4.9, 8.2], sag = 0.55;
    parts.push(rope(from, to, sag, 0.018));
    for (let n = 1; n < 12; n++) {
      const t = n / 12, y = 4.9 - sag * 4 * t * (1 - t), at: Vec3 = [x - 1 + 2 * t, y - 0.1, -8.2 + 16.4 * t];
      if (n % 3 === 0) parts.push(...lantern(at[0], at[1] - 0.24, at[2], ['#e8623f', '#f3b04f', '#58a596', '#e98a9a'][(n / 3 + i) % 4], 0.26));
      else parts.push(shape(ball(0.06, 8), '#ffe2a0', GLOW, { at }), shape(tube(0.03, 0.03, 0.07, 6), metal, SMOOTH, { at: [at[0], at[1] + 0.07, at[2]] }));
    }
  }
  const ground = solid(parts, surface);
  scene.add(ground);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const thing = furniture((i * 2 + (side > 0 ? 3 : 0)) % 7, i);
    thing.position.set((i - 1.5) * 4.75 + 1.1, 2.2, side * 7.72);
    thing.scale.setScalar(0.42);
    scene.add(thing);
  }
  const carts = CARTS.map(({ x, z }, i) => {
    const root = cart(i ? INKS.teal : INKS.red, i ? 'BUY 1, GET 1' : 'SOLD AS SEEN');
    root.position.set(x, 0, z);
    scene.add(root);
    return root;
  });
  const spots: Vec3[] = [[-3.7, 3.3, -0.4], [3.7, 3.3, 0.4], [-7, 2.9, 4.4], [7, 2.9, -4.4], [0, 3.6, 0]];
  scene.lights.forEach((lamp, i) => {
    lamp.position.set(...spots[i % spots.length]);
    lamp.color.set(i % 2 ? '#ffb469' : '#ffc684');
    lamp.intensity = 16;
  });
  return carts;
}
