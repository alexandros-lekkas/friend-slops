/** What an outfit is, and tools for painting cloth and making hats. */
import { above, below, cut, egg, melt, rand, type Shape, type V } from './sculpt';
import type { Stuff } from './stuff';

/** Where the joints are when standing still, on the +x side. Everything is mirrored left to right. */
export interface Frame { hip: V; knee: V; ankle: V; shoulder: V; elbow: V; hand: V; waist: number; neck: number }

export interface Part {
  shape: Shape;
  color: string | ((x: number, y: number, z: number) => string);
  /** Takes its colours from the painted front and back. */
  painted?: boolean;
  /** Where on the painting a point lies, in metres. Straight from the front or back otherwise, which smears the sides. */
  wrap?: (x: number, y: number, z: number, back: boolean) => [number, number];
  /** Which bones may move it. Everything near it otherwise. `tie` hangs loose from the neck: a tie, a chain, a scarf. */
  on?: 'head' | 'body' | 'arms' | 'legs' | 'chest' | 'tie';
  /** How it takes light: 'skin', 'cloth', 'leather', 'metal', 'glow', 'hair', 'gloss' (plastic, glass, satin) or 'plain' (wood). Guessed by stuffOf when left out. */
  stuff?: Stuff;
  /** Its colour changes softly and gets the points for that. */
  stain?: boolean;
  /** Below 1 for thin or detailed parts. */
  fine?: number;
}

export type Brush = CanvasRenderingContext2D;
export interface Outfit {
  frame: Frame;
  parts: Part[];
  /** Draws on a front or back view, in metres, with y pointing up. */
  paint?: (c: Brush, back: boolean) => void;
  /** White ovals: the middle of the one on the +x side, half its width and half its height. */
  eyes: { x: number; y: number; z: number; w: number; h: number };
  /** The middle of the mouth, on the skin, and half its width. Nothing shows there at rest. */
  mouth?: { x: number; y: number; z: number; w: number };
  /** The finished person is this many times the sculpted one. 1.1 when left out. */
  size?: number;
  /** No more triangles than this in the end. */
  most?: number;
  /** Changes the proportions after sculpting: taller and slimmer bodies, smaller heads. */
  build?: { tall: number; slim: number; head: number };
  /** A dress or a long coat: one cloth round both legs. */
  skirt?: boolean;
  /** That coat is open in front. */
  open?: boolean;
  /** Sleeves end above the elbow. */
  short?: boolean;
}

/** Moves a sculpted point to where the finished figure has it. */
export function proportion(o: Outfit, [x, y, z]: V, head: boolean): V {
  const s = o.size ?? 1.1;
  const b = o.build ?? { tall: 1, slim: 1, head: 1 };
  const n = o.frame.neck;
  return head ? [x * b.head * s, ((y - n) * b.head + n * b.tall) * s, z * b.head * s] : [x * b.slim * s, y * b.tall * s, z * b.slim * s];
}

// --- Drawing cloth ---------------------------------------------------------------------------------

export const rect = (c: Brush, color: string, x0: number, y0: number, x1: number, y1: number) => {
  c.fillStyle = color;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
};
export function scatter(c: Brush, step: number, x0: number, y0: number, x1: number, y1: number, draw: (i: number) => void, turn = 1.6): void {
  let i = 0;
  for (let y = y0; y < y1; y += step * 0.86) {
    for (let x = x0 + (i % 2) * step * 0.5; x < x1; x += step) {
      i++;
      c.save();
      c.translate(x + (rand(i) - 0.5) * step * 0.4, y + (rand(i + 50) - 0.5) * step * 0.4);
      c.rotate((rand(i + 99) - 0.5) * turn);
      draw(i);
      c.restore();
    }
  }
}
/** Thread along any lines, on the painting. */
export function thread(c: Brush, lines: readonly (readonly (readonly [number, number])[])[], color: string, wide = 0.0026): void {
  c.strokeStyle = color;
  c.lineWidth = wide;
  c.setLineDash([0.008, 0.005]);
  for (const line of lines) {
    c.beginPath();
    line.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.stroke();
  }
  c.setLineDash([]);
}
/** A row of thread. */
export function stitch(c: Brush, y: number, color: string, x0 = -0.6, x1 = 0.6): void {
  c.strokeStyle = color;
  c.lineWidth = 0.0026;
  c.setLineDash([0.008, 0.005]);
  c.beginPath();
  c.moveTo(x0, y);
  c.lineTo(x1, y);
  c.stroke();
  c.setLineDash([]);
}
/** A round hat: a dome on a brim `wide` across, whose height above the crown's foot is `bend(angle, distance)`. */
export const straw = (y0: number, crown: number, tall: number, wide: number, bend: (a: number, r: number) => number): Shape => {
  const dome = cut(above(egg([0, y0, -0.005], [crown, tall, crown * 0.96]), y0 - 0.005), below(egg([0, y0, -0.005], [crown - 0.02, tall - 0.02, crown * 0.96 - 0.02]), y0 + 0.02));
  const rim: Shape = (x, y, z) => {
    const r = Math.hypot(x, z);
    const d = Math.abs(y - y0 - bend(Math.atan2(z, x), r)) - 0.018;
    const e = Math.max(r - wide, crown - 0.03 - r);
    const h = Math.max(0.018 - Math.abs(d - e), 0);
    return (Math.max(d, e) + h * h * 13.8) * 0.8;
  };
  return melt(0.03, dome, rim);
};
export const bucket = (y0: number, wide: number, tall: number, brim: number): Shape => straw(y0, wide, tall, brim, (_a, r) => -0.75 * Math.max(0, r - wide + 0.007));
/** The peak of a cap or visor, curved like the forehead and tipped down a little. */
export const peak = (y0: number, half: number, from: number, long: number): Shape => {
  return (x, y, z) => {
    const d = Math.abs(y - y0 + 0.02 + x * x * 0.85 + Math.max(0, z - from) * 0.3) - 0.016;
    const e = Math.max((Math.hypot(x / half, (z - 0.1) / long) - 1) * half, from - 0.03 - z);
    const h = Math.max(0.022 - Math.abs(d - e), 0);
    return (Math.max(d, e) + h * h * 11.4) * 0.85;
  };
};
