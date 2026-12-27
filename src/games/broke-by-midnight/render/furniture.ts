import * as THREE from 'three';
import { Kit, Screen } from '../party/kit';
import { SEAT_ANGLES } from '../sim/room';
import { CHIP, type Tables } from './tables';
import { cut, grown, length, pad, runs, sweep, type Outline, type Profile } from './joinery';

export interface Floor {
  k: Kit;
  /** For what needs no shadow of its own: things on walls, overhead or too small to see one. */
  calm: Kit;
  root: THREE.Group;
  sign(text: string, color: number, tall: number, x: number, y: number, z: number, ry?: number): void;
  flat(map: THREE.Texture, w: number, d: number, x: number, y: number, z: number, round?: boolean): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  stools(place: number): void;
}

export const WOOD = 0x3b1a10, DARK = 0x1c0d0b, BRASS = 0xd9a24a, LEATHER = 0x6a1420, FELT = 0x0d5a3c;

type Point = { x: number; z: number };

/** The cloth of every table lies at this height, and everything on it is placed from here. */
export const TOP = 0.886;

interface Rail { wide?: number; high?: number; y?: number; color?: number; swell?(at: [number, number]): [out: number, dip: number] }
/** A padded leather rail round the outline of a cloth, with a brass line inside it. `swell` widens it and presses seams in. */
export function rail(k: Kit, o: Outline, { wide = 0.23, high = 0.2, y = 0.865, color = LEATHER_RED, swell }: Rail = {}) {
  const grow = swell && o.map(swell);
  const fit = grow && (([a, h]: [number, number], i: number): [number, number] => {
    const [out, dip] = grow[i], share = (a + 0.02) / wide;
    return [a + share * out - dip * 0.045 * share, y + (h - y) * (1 - dip * 0.4)];
  });
  k.add('leather', color, sweep(o, pad(wide / 2 - 0.02, y, wide, high), true, fit));
  // One stitched seam along the top.
  k.add('leather', 0x2e0a13, sweep(o, pad(wide / 2 - 0.02, y + 0.0015, wide, high, 1, 0.72, 0.35, 0.37), true, fit));
  k.add('metal', 0xa06c2c, sweep(o, [[-0.008, TOP + 0.009], [-0.04, TOP + 0.009], [-0.046, TOP - 0.002]]));
}
/** The walnut of a table's body, and of the panels let into it. */
export const BODY = 0x6e452b, SUNK = 0x4d2c1a;
/**
 * Panels let into the sides of a body, each with a brass line round it, and a brass-edged post on every corner.
 * `out` is how far the side stands from the outline at a height. All of it is flat and lies on the side.
 */
export function panels(k: Kit, o: Outline, low: number, high: number, out: (y: number) => number, each = 0.8) {
  const lay = (finish: 'wood' | 'metal', color: number, line: Outline, y0: number, y1: number, up: number) => k.add(finish, color, sweep(line, [[out(y0) + up, y0], [out(y1) + up, y1]], false));
  for (const run of runs(o)) {
    const long = length(run);
    if (long < 0.4) { lay('metal', BRASS, run, low - 0.07, high + 0.06, 0.003); continue; }
    const n = 2 * Math.max(0, Math.round((long / each - 1) / 2)) + 1, w = long / n, gap = Math.min(0.055, w * 0.1), thin = 0.018;
    for (let i = 0; i < n; i++) {
      const a = i * w + gap, b = (i + 1) * w - gap, line = cut(run, a, b);
      lay('wood', SUNK, line, low, high, 0.003);
      lay('metal', BRASS, line, low, low + thin, 0.006);
      lay('metal', BRASS, line, high - thin, high, 0.006);
      for (const x of [a, b - thin]) lay('metal', BRASS, cut(run, x, x + thin), low, high, 0.006);
    }
  }
}
/** A solid base: walnut that narrows towards the floor, on a brass foot. */
export function base(k: Kit, o: Outline, { lean = 0.17, color = BODY, body = undefined as Profile | undefined } = {}) {
  k.add('wood', color, sweep(o, body ?? [[-lean, 0.09], [0, 0.78]]));
  if (!body) panels(k, o, 0.17, 0.69, (y) => -lean * (0.78 - y) / 0.69);
  k.add('metal', BRASS, sweep(grown(o, -lean), [[0.05, 0], [0.05, 0.075], [0.035, 0.095], [-0.03, 0.1]]));
}
export const LEATHER_RED = 0x4c0a1a, WALNUT = 0x371c12;

export function lowLamp(k: Kit, at: Point, y = 0.5) {
  k.from(at.x, y, at.z);
  for (const x of [-0.7, 0.7]) k.tube('metal', BRASS, 0.012, 0.012, 2.3, { x, y: 4.45 });
  k.box('satin', 0x0d4a35, 2.3, 0.26, 0.6, { y: 3.25 }, 0.12);
  k.box('metal', BRASS, 2.36, 0.04, 0.66, { y: 3.12 }, 0.02);
  k.box('glow', 0xffb551, 2.1, 0.032, 0.44, { y: 3.095, bright: 2.1 }, 0);
  // Brass ribs around the amber glass.
  for (const z of [-0.24, 0.24]) for (let i = -7; i <= 7; i++) {
    k.box('metal', BRASS, 0.019, 0.079, 0.025, { x: i * 0.142, y: 3.106, z }, 0);
  }
}

export const gold = 0xc89445;
export const dark = 0x301921;
export const cream = 0xf7e1b5;

export function drawLabel(screen: Screen, key: string, text: string, bg: string, font = 44): void {
  screen.show(key, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c89445';
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#f7e1b5';
    g.font = `bold ${font}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2);
  });
}

/** The dealer's side of a card table: chips in a sunk tray, a card shoe, a drawer. (x, z) is the middle of the round. */
export function dealerSide(tables: Tables, x: number, z: number, lean = 0.17) {
  const k = tables.side.from(x, 0, z);
  k.box('wood', DARK, 0.86, 0.012, 0.17, { y: TOP + 0.002, z: 0.15 }, 0);
  for (const s of [-1, 1]) {
    k.box('metal', BRASS, 0.9, 0.022, 0.016, { y: TOP + 0.007, z: 0.15 + s * 0.09 }, 0.005);
    k.box('metal', BRASS, 0.016, 0.022, 0.19, { x: s * 0.442, y: TOP + 0.007, z: 0.15 }, 0.005);
  }
  [1, 2, 4, 3, 0, 5].forEach((color, i) => { for (let n = 0; n < 3; n++) tables.rack.push([x - 0.345 + i * 0.138 + Math.sin(n * 5 + i) * 0.003, TOP + 0.017 + n * 0.019, z + 0.15, CHIP[color]]); });
  shoe(tables, x + 0.7, z + 0.2, -0.16, 0.8);
  k.from(x, 0, z);
  // Drawer, leaning with the base.
  const rx = -Math.atan2(lean, 0.66), back = 0.02 + lean * 0.35;
  k.box('wood', 0x43241a, 0.86, 0.27, 0.03, { y: 0.55, z: back, rx }, 0.012);
  k.box('metal', BRASS, 0.26, 0.075, 0.03, { y: 0.55, z: back - 0.022, rx }, 0.014);
  k.box('wood', DARK, 0.2, 0.034, 0.03, { y: 0.55, z: back - 0.03, rx }, 0.01);
}
/** A card shoe: two curved cheeks, a sloping lid, and the pack leaning out at the front, which faces +z before turning. */
export function shoe(tables: Tables, x: number, z: number, turn: number, size = 1) {
  const k = tables.side.from(x, TOP, z, turn), black = 0x1d181e, scale = { sx: size, sy: size, sz: size };
  const cut = (points: [number, number][], w: number, side = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), { depth: w, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }).translate(0, 0, side - w / 2).rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) k.add('satin', black, cut([[-0.2, 0], [0.2, 0], [0.2, 0.035], [0.02, 0.165], [-0.04, 0.19], [-0.17, 0.19], [-0.2, 0.16]], 0.016, s * 0.125), scale);
  k.add('satin', black, cut([[-0.18, 0.01], [0, 0.01], [0, 0.12], [-0.03, 0.15], [-0.18, 0.15]], 0.22), scale);
  k.add('matte', 0xe9dcc0, cut([[-0.01, 0.008], [0.16, 0.008], [-0.01, 0.13]], 0.19), scale);
  for (let i = 1; i < 6; i++) k.box('matte', 0xb09c7c, 0.2 * size, 0.003, 0.003, { y: (0.012 + i * 0.019) * size, z: (0.17 - i * 0.0265) * size }, 0);
  k.box('metal', BRASS, 0.262 * size, 0.03, 0.014, { y: 0.015, z: 0.2 * size }, 0.005);
}
/** Rays round (x, z) in a breath of the cloth's own colour. */
export function sunburst(g: CanvasRenderingContext2D, x: number, z: number, from: number, to: number, rays: number, a0 = 0, a1 = Math.PI) {
  g.save();
  const step = (a1 - a0) / (rays * 2 - 1);
  for (let i = 0; i < rays; i++) {
    const a = a0 + i * 2 * step;
    g.fillStyle = i % 2 ? '#ffe9b012' : '#ffe9b00b';
    g.beginPath(); g.arc(x, z, to, a, a + step); g.arc(x, z, from, a + step, a, true); g.fill();
  }
  g.restore();
}
/** A place for chips: a bold ring and a fine one. */
export function betRing(g: CanvasRenderingContext2D, x: number, z: number, r = 0.125) {
  g.save();
  g.fillStyle = '#00000026'; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill();
  for (const [far, thick] of [[r, 0.013], [r - 0.024, 0.005]]) { g.lineWidth = thick; g.beginPath(); g.arc(x, z, far, 0, 7); g.stroke(); }
  g.restore();
}
/** Lines on a card table, in metres from the middle of the round. */
export function cardPrint(g: CanvasRenderingContext2D) {
  sunburst(g, 0, 0, 0.8, 1.58, 23);
  sunburst(g, 0, 0, 0.3, 0.7, 12);
  for (const [r, thick, end] of [[0.75, 0.014, 0.26], [0.715, 0.005, 0.26], [1.6, 0.012, 0.09], [1.63, 0.005, 0.09]]) {
    g.lineWidth = thick; g.beginPath(); g.arc(0, 0, r, end, Math.PI - end); g.stroke();
  }
  for (const deg of SEAT_ANGLES) {
    const a = (deg * Math.PI) / 180;
    betRing(g, Math.sin(a) * 1.02, Math.cos(a) * 1.02);
  }
}
