/** Paints the front and the back of somebody's clothes, side by side. tools/people.mjs runs it in Chrome and saves the picture. */
import { VIEW } from './mould';
import type { Outfit } from './dress';

export function strokes(o: Outfit, make: (width: number, height: number) => HTMLCanvasElement): HTMLCanvasElement {
  const size = 640;
  const canvas = make(size * 2, size);
  const c = canvas.getContext('2d')!;
  for (const back of [false, true]) {
    c.save();
    c.beginPath();
    c.rect(back ? size : 0, 0, size, size);
    c.clip();
    c.translate(back ? size * 1.5 : size / 2, size);
    c.scale(size / VIEW, -size / VIEW);
    o.paint!(c, back);
    c.restore();
  }
  c.fillStyle = '#fff';
  c.fillRect(0, 0, size * 0.02, size * 0.01);
  return canvas;
}
