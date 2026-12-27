/** Where the patches round Slop hang: near it, on the screen, and never over a button that is there already. No page and no three.js, for the tests. */
export interface Box { left: number; top: number; right: number; bottom: number }
export interface Spot { x: number; y: number }
const over = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const round = ({ x, y }: Spot, w: number, h: number): Box => ({ left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 });
/** How much of a rope from one spot to the other lies across a box, 0 to 1. */
const crosses = (a: Spot, b: Spot, box: Box) => {
  let n = 0;
  for (let i = 1; i < 12; i++) {
    const x = a.x + ((b.x - a.x) * i) / 12, y = a.y + ((b.y - a.y) * i) / 12;
    if (x > box.left && x < box.right && y > box.top && y < box.bottom) n++;
  }
  return n / 11;
};
const RINGS = [[1, 1], [1.2, 0.8], [1.25, 1.25], [1.5, 0.75], [1.55, 1.55], [1.9, 0.6], [1.9, 1.9], [2.5, 0.7], [2.5, 1.1]], TURNS = 24;

/** Where a ring has no room, one after the other as close by as there is a gap. */
function pack(n: number, slop: Spot, room: Box, taken: readonly Box[], w: number, h: number): Spot[] | undefined {
  const free: Spot[] = [];
  for (let y = room.top + h / 2; y <= room.bottom - h / 2; y += h / 8) for (let x = room.left + w / 2; x <= room.right - w / 2; x += w / 8) {
    const cell = round({ x, y }, w, h);
    if (!taken.some((t) => over(cell, t) > 0)) free.push({ x, y });
  }
  const far = (s: Spot) => Math.hypot(s.x - slop.x, s.y - slop.y), got: Spot[] = [];
  for (const s of free.sort((a, b) => far(a) - far(b))) {
    if (got.length < n && got.every((g) => Math.abs(g.x - s.x) >= w || Math.abs(g.y - s.y) >= h)) got.push(s);
  }
  const turn = (s: Spot) => Math.atan2(s.x - slop.x, slop.y - s.y);
  return got.length === n ? got.sort((a, b) => turn(a) - turn(b)) : undefined;
}

/** `body`: how far Slop reaches. `you`: better not covered, not even by a rope. They go round clockwise. */
export function around(n: number, slop: Spot, body: number, room: Box, taken: readonly Box[], w: number, h: number, you?: Box): Spot[] {
  const middle = { x: (room.left + room.right) / 2, y: (room.top + room.bottom) / 2 }, far = Math.hypot(w, h) / 2 + body * 0.75;
  // Slop itself is what one presses to close them.
  const self = round(slop, body * 1.5, body * 1.5);
  let best: Spot[] = [], least = Infinity, clear = false;
  for (const away of [0, 0.15, 0.3, 0.5, 0.8]) for (const [rx, ry] of RINGS) for (const fan of [1, 0.7, 0.5]) for (let turn = 0; turn < TURNS; turn++) {
    const x = slop.x + (middle.x - slop.x) * away, y = slop.y + (middle.y - slop.y) * away;
    let bad = fan < 1 ? 60 : 0, hard = 0;
    const spots: Spot[] = [], cells: Box[] = [];
    for (let i = 0; i < n && bad < least; i++) {
      const a = ((i * fan) / n + turn / TURNS) * Math.PI * 2, spot = { x: x + Math.sin(a) * far * rx, y: y - Math.cos(a) * far * ry }, cell = round(spot, w, h);
      hard += w * h - over(cell, room);
      bad += over(cell, self) * 3 + Math.hypot(spot.x - slop.x, spot.y - slop.y) * 1.2;
      for (const t of taken) hard += over(cell, t);
      for (const c of cells) hard += over(cell, c);
      if (you) bad += over(cell, you) * 3 + crosses(slop, spot, you) * 1400;
      bad += hard * 12;
      spots.push(spot);
      cells.push(cell);
    }
    if (bad < least) [best, least, clear] = [spots, bad, hard < 1];
  }
  if (!clear) best = pack(n, slop, room, you ? [...taken, self, you] : [...taken, self], w, h) ?? best;
  // The first of them is the one nearest the top left: that is where reading begins.
  const first = best.reduce((a, s, i) => (s.x + s.y * 1.5 < best[a].x + best[a].y * 1.5 ? i : a), 0);
  return best.map((_, i) => best[(i + first) % n]);
}
