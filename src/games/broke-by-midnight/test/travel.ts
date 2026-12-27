import { WALK } from '../../../sim/stride';
import { BOXES, HALF_X, HALF_Z, PLACES, barriers } from '../sim/room';

// Conservative walking estimate. Four directions on a 25 cm grid with the same clearance as
// move(), the actual nightly ropes, and no sprint, jumps, other players or route-finding mistakes.
const cell = 0.25, width = 2 * HALF_X / cell, height = 2 * HALF_Z / cell;
const floors = new Map<number, Uint8Array>();
const distances = new Map<number, Int16Array>();
function floor(day: number) {
  let map = floors.get(day);
  if (!map) {
    const boxes = [...BOXES, ...barriers({ phase: 'day', day })];
    map = Uint8Array.from({ length: width * height }, (_, i) => {
      const x = (i % width + 0.5) * cell - HALF_X, z = (Math.floor(i / width) + 0.5) * cell - HALF_Z;
      return Number(Math.abs(x) < HALF_X - 0.33 && Math.abs(z) < HALF_Z - 0.33 &&
        !boxes.some((b) => b.h > 0.12 && Math.abs(x - b.x) < b.w / 2 + 0.33 && Math.abs(z - b.z) < b.d / 2 + 0.33));
    });
    floors.set(day, map);
  }
  return map;
}

export function travel(day: number, from: { x: number; z: number }, s: number): number {
  const key = day * PLACES.length + s;
  let steps = distances.get(key);
  if (!steps) {
    const open = floor(day), queue: number[] = [];
    steps = new Int16Array(open.length).fill(-1);
    // Stop within reach of a stool. The last part of the trip is sitting down.
    for (const seat of PLACES[s].seats) {
      const x = Math.floor((seat.x + HALF_X) / cell), z = Math.floor((seat.z + HALF_Z) / cell);
      for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) {
        const i = (z + dz) * width + x + dx;
        if (dx * dx + dz * dz > 36 || !open[i] || steps[i] >= 0) continue;
        steps[i] = 0;
        queue.push(i);
      }
    }
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k];
      for (const j of [i - 1, i + 1, i - width, i + width]) if (open[j] && steps[j] < 0) {
        steps[j] = steps[i] + 1;
        queue.push(j);
      }
    }
    distances.set(key, steps);
  }
  const i = Math.floor((from.z + HALF_Z) / cell) * width + Math.floor((from.x + HALF_X) / cell);
  if (steps[i] < 0) throw Error(`No path on night ${day} from ${from.x},${from.z} to ${PLACES[s].name}`);
  return steps[i] * cell / WALK;
}
