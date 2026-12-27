import type { BufferGeometry, ColorRepresentation, Mesh } from 'three';
import { block, box, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { CANVAS, IRON, METAL, PLANKS, SMOOTH, WOOD_X, WOOD_Z } from '../../render/patterns';

type Color = ColorRepresentation;
/** A pile of parts that becomes one mesh, so a furnished room costs one draw call. */
export class Bench {
  readonly parts: BufferGeometry[] = [];
  /** `soft` rounds the edges by that much, if anybody could see it. */
  put(color: Color, pattern: number, at: Vec3, [w, h, d]: Vec3, soft = 0, turn: Vec3 = [0, 0, 0]): this {
    const r = soft > 0.021 ? Math.min(soft, w * 0.49, h * 0.49, d * 0.49) : 0;
    this.parts.push(r ? block(w, h, d, color, pattern, r, { at, turn }) : shape(box(w, h, d), color, pattern, { at, turn }));
    return this;
  }
  /** A round thing standing on `at`. */
  turned(color: Color, pattern: number, at: Vec3, top: number, foot: number, h: number, turn: Vec3 = [0, 0, 0], sides = 14): this {
    this.parts.push(shape(tube(top, foot, h, sides), color, pattern, { at: turn.some(Boolean) ? at : [at[0], at[1] + h / 2, at[2]], turn }));
    return this;
  }
  add(part: BufferGeometry, [x, y, z]: Vec3 = [0, 0, 0], turn = 0, size = 1): this {
    this.parts.push((part.index ? part.toNonIndexed() : part).scale(size, size, size).rotateY(turn).translate(x, y, z));
    return this;
  }
  /** Another pile, turned and set down here. */
  place(other: Bench, at: Vec3, turn = 0): this {
    for (const part of other.parts) this.add(part, at, turn);
    return this;
  }
  mesh(): Mesh { return solid(this.parts, surface); }
}

const oak = '#6b4029', brass = '#d2a452';

function sofa(b: Bench) {
  const red = '#b8442f', light = '#cc5a3e', seam = '#e9a77c';
  b.put('#7d2c22', CANVAS, [0, 0.27, 0.02], [2.36, 0.26, 0.92], 0.08);
  b.put(red, CANVAS, [0, 0.7, -0.35], [2.3, 0.74, 0.26], 0.12, [-0.1, 0, 0]);
  for (const x of [-0.64, 0, 0.64]) {
    b.put(light, CANVAS, [x, 0.48, 0.08], [0.63, 0.22, 0.76], 0.09);
    b.put(light, CANVAS, [x, 0.79, -0.23], [0.63, 0.5, 0.2], 0.09, [-0.16, 0, 0]);
    b.put(seam, SMOOTH, [x, 0.8, -0.115], [0.05, 0.05, 0.03], 0.02);
  }
  for (const x of [-1.09, 1.09]) {
    b.put(red, CANVAS, [x, 0.5, 0.03], [0.25, 0.56, 0.94], 0.1);
    b.turned(light, CANVAS, [x, 0.79, 0.03], 0.16, 0.16, 0.96, [Math.PI / 2, 0, 0]);
    b.turned(seam, SMOOTH, [x, 0.79, 0.515], 0.1, 0.1, 0.02, [Math.PI / 2, 0, 0]);
    for (const z of [-0.33, 0.36]) b.turned(oak, WOOD_X, [x, 0, z], 0.06, 0.035, 0.16);
  }
  b.put('#e8bd6a', CANVAS, [-0.72, 0.74, 0.0], [0.4, 0.4, 0.15], 0.07, [-0.35, 0.2, 0.2]);
  b.put('#4f8a80', CANVAS, [0.68, 0.74, 0.0], [0.4, 0.38, 0.15], 0.07, [-0.35, -0.25, -0.12]);
  // A sock nobody has missed yet.
  b.put('#f1ead8', CANVAS, [0.2, 0.6, 0.38], [0.1, 0.05, 0.28], 0.025, [0.35, 0.5, 0]);
}

function piano(b: Bench) {
  const dark = '#54301f', wood = '#7a4629';
  b.put(dark, WOOD_X, [0, 0.68, -0.14], [2.08, 1.24, 0.5], 0.03);
  b.put(wood, WOOD_X, [0, 1.33, -0.13], [2.16, 0.08, 0.58], 0.03);
  b.put(wood, WOOD_X, [0, 1.02, 0.12], [1.86, 0.48, 0.04], 0.015);
  b.put('#93583a', WOOD_X, [0, 0.36, 0.12], [1.86, 0.5, 0.04], 0.015);
  b.put(dark, WOOD_X, [0, 0.67, 0.22], [2.12, 0.12, 0.44], 0.03);
  for (const x of [-1.02, 1.02]) {
    b.put(wood, WOOD_Z, [x, 0.78, 0.22], [0.1, 0.18, 0.44], 0.03);
    b.turned(dark, WOOD_X, [x * 0.95, 0.06, 0.37], 0.06, 0.045, 0.56);
    b.put(brass, IRON, [x * 0.45, 1.12, 0.17], [0.05, 0.05, 0.1], 0.02).put(brass, IRON, [x * 0.45, 1.16, 0.22], [0.13, 0.03, 0.05], 0.012);
    for (const z of [-0.28, 0.3]) b.turned('#2c2a2b', IRON, [x * 0.92, 0.05, z], 0.05, 0.05, 0.05, [0, 0, Math.PI / 2]);
  }
  for (let i = 0; i < 26; i++) {
    const x = (i - 12.5) * 0.074;
    b.put('#f4ead2', SMOOTH, [x, 0.75, 0.31], [0.066, 0.05, 0.23]);
    if (![2, 6].includes(i % 7)) b.put('#1f1c1e', SMOOTH, [x + 0.037, 0.785, 0.26], [0.04, 0.05, 0.14]);
  }
  b.put('#f6ecd3', CANVAS, [0, 1.16, 0.19], [0.42, 0.3, 0.02], 0, [-0.2, 0, 0]);
  for (const x of [-0.12, 0, 0.12]) b.put(brass, IRON, [x, 0.12, 0.2], [0.06, 0.03, 0.2], 0.012);
}

function bathtub(b: Bench) {
  const teal = '#2f7d7a', white = '#f3ecda';
  const ring = (y: number, w: number, d: number, h: number, color: Color, thick: number) => {
    // Four rounded sides, so one can look inside.
    for (const s of [-1, 1]) {
      b.put(color, METAL, [0, y, s * (d - thick) / 2], [w * 0.86, h, thick], thick * 0.4);
      b.put(color, METAL, [s * (w - thick) / 2, y, 0], [thick, h, d * 0.72], thick * 0.4);
      for (const t of [-1, 1]) b.put(color, METAL, [s * (w / 2 - 0.15), y, t * (d / 2 - 0.15)], [0.35, h, thick], thick * 0.4, [0, s * t * 0.79, 0]);
    }
  };
  b.put(teal, METAL, [0, 0.24, 0], [1.72, 0.16, 0.76], 0.07);
  ring(0.39, 2.02, 0.94, 0.3, teal, 0.12);
  ring(0.62, 2.2, 1.08, 0.24, teal, 0.12);
  ring(0.77, 2.28, 1.16, 0.09, white, 0.17);
  b.put(white, SMOOTH, [0, 0.35, 0], [1.86, 0.06, 0.8]);
  for (const s of [-1, 1]) for (const z of [-0.34, 0.34]) b.turned(brass, IRON, [s * 0.76, 0, z], 0.11, 0.055, 0.2);
  b.turned(brass, IRON, [0.94, 0.78, 0], 0.035, 0.05, 0.3).put(brass, IRON, [0.83, 1.06, 0], [0.28, 0.06, 0.07], 0.025);
  for (const z of [-0.16, 0.16]) b.turned(brass, IRON, [0.96, 0.79, z], 0.055, 0.04, 0.12);
  // Two passengers.
  b.put('#f4c430', SMOOTH, [-0.35, 0.72, 0.08], [0.3, 0.2, 0.21], 0.095).put('#f4c430', SMOOTH, [-0.24, 0.88, 0.08], [0.17, 0.17, 0.16], 0.075);
  b.put('#e2672c', SMOOTH, [-0.13, 0.87, 0.08], [0.09, 0.04, 0.09], 0.015);
  for (const z of [0.005, 0.155]) b.put('#1d1412', SMOOTH, [-0.18, 0.91, z], [0.03, 0.035, 0.015]);
  b.turned('#d9835d', CANVAS, [0.35, 0.38, -0.16], 0.03, 0.04, 0.7, [0, 0, -0.5]).put('#e9d7a6', CANVAS, [0.53, 0.75, -0.16], [0.24, 0.1, 0.13], 0.04, [0, 0, -0.5]);
}

export function furniture(n: number): Mesh {
  const b = new Bench();
  [sofa, piano, bathtub][n](b);
  return b.mesh();
}

/** A moving box, taped and labelled. */
export function carton(w = 0.7, h = 0.5, d = 0.55, tint: Color = '#b98a55'): Bench {
  return new Bench().put(tint, CANVAS, [0, h / 2, 0], [w, h, d], 0.015)
    .put('#e4cf9f', SMOOTH, [0, h + 0.002, 0], [0.1, 0.01, d]).put('#e4cf9f', SMOOTH, [0, h * 0.8, d / 2 + 0.002], [0.1, h * 0.4, 0.01])
    .put('#f3e8cd', SMOOTH, [-w * 0.24, h * 0.45, d / 2 + 0.004], [w * 0.3, h * 0.3, 0.01]).put('#a8452f', SMOOTH, [-w * 0.24, h * 0.49, d / 2 + 0.009], [w * 0.2, 0.03, 0.01]);
}

export function shelves(w: number, h: number, d: number, seed: number): Bench {
  const b = new Bench(), spines = ['#a8452f', '#2f6f6a', '#d6a045', '#41526f', '#efe0bd', '#6c7a45'];
  b.put('#5d3623', WOOD_X, [0, h / 2, -d / 2 + 0.03], [w, h, 0.05]);
  for (const s of [-1, 1]) b.put('#74472d', WOOD_X, [s * (w / 2 - 0.035), h / 2, 0], [0.07, h, d], 0.015);
  const rows = Math.round(h / 0.46);
  for (let r = 0; r <= rows; r++) {
    const y = 0.05 + r * (h - 0.08) / rows;
    b.put('#855435', WOOD_X, [0, y, 0], [w + (r === rows ? 0.1 : 0), 0.055, d + (r === rows ? 0.06 : 0)], 0.012);
    if (r === rows) break;
    let x = -w / 2 + 0.1, i = r * 5 + seed * 3;
    while (x < w / 2 - 0.16) {
      const wide = 0.045 + (i * 7 % 5) * 0.012, tall = 0.24 + (i * 11 % 6) * 0.022;
      if (i % 9 === 4) { b.turned(spines[i % 6], SMOOTH, [x + 0.08, y + 0.03, 0.02], 0.05, 0.08, 0.2); x += 0.2; }
      else { b.put(spines[(i * 5 + r) % 6], CANVAS, [x + wide / 2, y + 0.03 + tall / 2, 0.02], [wide, tall, d * 0.62], 0, [0, 0, i % 8 === 7 ? 0.2 : 0]); x += wide + (i % 8 === 7 ? 0.07 : 0.006); }
      i++;
    }
  }
  return b;
}

export function cupboard(w: number, h: number, d: number, color: Color, doors = 2, top: Color = '#9a6540'): Bench {
  const b = new Bench().put(color, PLANKS, [0, h / 2, 0], [w, h, d], 0.02).put(top, WOOD_X, [0, h + 0.025, 0.01], [w + 0.07, 0.06, d + 0.06], 0.02);
  for (let i = 0; i < doors; i++) {
    const x = (i + 0.5) * w / doors - w / 2;
    b.put(color, WOOD_X, [x, h / 2, d / 2 + 0.01], [w / doors - 0.07, h - 0.14, 0.04], 0.015);
    b.put(brass, IRON, [x + (i % 2 ? -1 : 1) * (w / doors / 2 - 0.1), h * 0.55, d / 2 + 0.045], [0.035, 0.12, 0.03], 0.012);
  }
  return b;
}

export function picture(w: number, h: number, seed: number): Bench {
  const sky = ['#e7c48c', '#9fc0bd', '#d99a78'][seed % 3], hill = ['#5d7a58', '#c0694a', '#3f6670'][seed % 3];
  return new Bench().put(seed % 2 ? '#c89a4c' : '#5f3a26', WOOD_X, [0, 0, 0], [w, h, 0.06], 0.02).put('#f5ead0', SMOOTH, [0, 0, 0.032], [w - 0.1, h - 0.1, 0.01])
    .put(sky, SMOOTH, [0, 0, 0.038], [w - 0.2, h - 0.2, 0.01]).put(hill, SMOOTH, [0, -h * 0.14, 0.044], [w - 0.2, h * 0.32, 0.01])
    .put('#f7e3a4', SMOOTH, [w * 0.14, h * 0.13, 0.044], [0.09, 0.09, 0.01]);
}
