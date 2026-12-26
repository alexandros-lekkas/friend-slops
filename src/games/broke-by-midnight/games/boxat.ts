/** Boxes printed on a cloth, in metres in the room: which one is meant. */
export interface Box { x: number; z: number; w: number; d: number }

/** The box at a point of the cloth, or -1. A little beside it counts too, for thumbs. */
export function boxAt(boxes: Box[], x: number, z: number): number {
  let best = -1, least = 0.05;
  boxes.forEach((b, i) => {
    const off = Math.max(Math.abs(x - b.x) - b.w / 2, Math.abs(z - b.z) - b.d / 2);
    if (off < least) { least = off; best = i; }
  });
  return best;
}
/** From one of two boxes with an arrow key: they lie side by side, or one behind the other. The first key takes the box on its side. */
export function nextBox(boxes: Box[], from: number, code: string): number {
  if (from < 0) return nextBox(boxes, 0, code);
  const a = boxes[from], b = boxes[1 - from], dx = b.x - a.x, dz = b.z - a.z;
  const to = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dz > 0 ? 'ArrowDown' : 'ArrowUp';
  return code === to ? 1 - from : from;
}
