import { barAt, LOG, onLog } from './pond';
/**
 * The round place everybody stands on between two games: what is where, and how one walks about on it.
 * x goes right, z towards you as you arrive. The middle is 0, 0. No three.js, so tests can walk here too.
 */
import { HALF, paved, SLAB } from './square';
import { RUN, slide, stride, TICK, type Walker } from '../sim/stride';
import { GATES, type Gate } from '../games/load';
export { GATES, type Gate };
export { WALK, RUN, type Walker } from '../sim/stride';

export const RADIUS = 19;
/** Of the round floor in the middle. */
export const FLOOR = 7.4;
/** Where newcomers arrive, looking at the middle. */
export const ARRIVE = 11.6;

/** The spot this far from the middle on the way to a gate, and so far to the side of it. */
export const along = (turn: number, far: number, aside = 0): [x: number, z: number] =>
  [Math.sin(turn) * far + Math.cos(turn) * aside, -Math.cos(turn) * far + Math.sin(turn) * aside];

/** Gates face across the east path. The first two keep their old radial positions. */
export const LANE_Z = -2.5;
export const laneEnd = GATES.at(-1)?.clearing ?? 0;
export function gatePoint(g: Gate, far: number, aside = 0): [number, number] {
  if (!g.clearing) return along(g.turn, far, aside);
  const [x, z] = along(g.turn, far - RADIUS + 9, aside);
  return [g.clearing + x, LANE_Z + z];
}
function laneDistance(x: number, z: number) {
  return Math.hypot(x - Math.max(9, Math.min(laneEnd, x)), z - LANE_Z);
}
export function inside(x: number, z: number, margin = 0) {
  return Math.hypot(x, z) <= RADIUS + margin || !!laneEnd && laneDistance(x, z) <= 10 + margin;
}

/** Before a gate: whoever wants to play stands here. */
export const PAD = 2.3;
export const padOf = (g: Gate): [x: number, z: number] => gatePoint(g, RADIUS - 3.6);
/** So near that its game may come and get ready. Nobody on the straight way to another gate comes that near. */
export function near(g: Gate, x: number, z: number): boolean {
  const [px, pz] = padOf(g);
  return Math.hypot(x - px, z - pz) < (g.clearing ? 4.5 : 12);
}
export const onPad = (g: Gate, x: number, z: number): boolean => { const [px, pz] = padOf(g); return Math.hypot(x - px, z - pz) < PAD; };

/** What nobody walks through. `tall`: the camera does not go in either. */
export interface Block { x: number; z: number; r: number; tall?: boolean }
const at = ([x, z]: [number, number], r: number, tall = false): Block => ({ x, z, r, tall });
export const TORCHES = [[-4.5, -14.9], [4.5, -14.9]];
/** Whether a gate, its walls or its path need this spot. Hungry Totem's shrine grew up among its trees. */
const cleared = ([x, z, r]: number[]) => !!laneEnd && x > 8 && Math.abs(z - LANE_Z) < 2 + r || GATES.slice(1, 2).some(({ turn }) => {
  const far = x * Math.sin(turn) - z * Math.cos(turn), aside = Math.abs(x * Math.cos(turn) + z * Math.sin(turn));
  return far > 0 && aside < (far < 12 ? 1.6 : r > 1 ? 6.7 : 4.2);
});
/** Whether scenery here would stand over the way to a new gate. The first two have theirs composed by hand. */
export const crowds = (x: number, z: number, wide: number) => !!laneEnd && x > 8 && Math.abs(z - LANE_Z) < wide;
/** Position and girth. Slender silver birches grow in pairs at the wood's edge. */
export const TREES = [
  [-6.38, 10.77, 1.05], [7.03, 12.64, 0.84], [13.7, 3.2, 1.42], [14, 8, 0.83], [9, 14, 1.19],
  [-6.65, -15.1, 0.79], [-7.13, -14.2, 0.69], [8.44, -19.75, 0.82], [6.85, -14.2, 0.84],
  [6.06, -13.7, 0.74], [17.12, -4.43, 0.79], [14.2, 9.91, 0.71],
].filter((tree) => !cleared(tree));
// A tree between neighbouring openings frames each doorway without blocking its path.
export const trailTrees = GATES.filter(g => g.clearing).map(g => gatePoint(g, RADIUS - 0.7, 5.7));
export const FALLS: [number, number] = [-11.85, -5.57];
export const HULL = [-7.6, 13.92];
export const BLOCKS: Block[] = [
  at([-3.62, 11.51], 0.67),
  at([-2.94, 11.82], 0.44),
  at([-11.1, -17.12], 1.74, true),
  at([0, -21.6], 4.25, true),
  ...trailTrees.map(p => at(p, 0.35, true)),
  ...TORCHES.map(([x, z]) => at([x, z], 0.24)),
  ...TREES.map(([x, z, r]) => at([x, z], r < 0.87 ? (z < -12 ? 0.43 : 0.29) : r * 0.88, true)),
  ...[-1, 0, 1].map((s) => at([HULL[0] + s, HULL[1] - s * 0.37], 0.78)),
  ...[-1, 1].flatMap((s) => [
    at([4.75 * s, -17.6], 1.63, true),
    ...GATES.slice(1).flatMap((gate) => [
      at(gatePoint(gate, 15.77, s * 3.12), 0.65, true),
      at(gatePoint(gate, 16.8, s * 3.63), 1.26, true),
      at(gatePoint(gate, 18.5, s * 4.72), 1.26, true),
    ]),
  ]),
];

const { hypot, sin, cos, abs, min, max } = Math;
const paths = GATES.slice(1, 2).map(({ turn }) => [sin(turn), cos(turn)]);
const fade = (value: number) => {
  const t = max(0, min(1, value));
  return t * t * (3 - 2 * t);
};

/** A sandy tongue runs out from the clearing. Negative beyond the waterline. */
export function inland(x: number, z: number) {
  let dry = min(14.1 + 1.25 * sin(x * 0.57) - z, x + 8.2 - 1.3 * cos(z * 0.46) - 1.24 * fade((z - 1) / 3) * fade((9 - z) / 3) + 0.12 * z * z * fade(-z / 12));
  // A gate by the beach stands on a headland of its own.
  for (const [s, c] of paths) {
    const far = x * s - z * c;
    if (far > 9) dry += max(0, 4.5 - dry) * fade((far - 9) / 4) * fade((23 - far) / 3) * fade((6 - abs(x * c + z * s)) / 3);
  }
  return dry;
}
export const LEVEL = 1.39;
export function land(x: number, z: number): number {
  const r = hypot(x, z);
  const shore = inland(x, z);
  let hills = fade((r - FLOOR) / 8) * fade((abs(x) - 3.1) / 3);
  for (const [s, c] of paths) hills *= fade((abs(x * c + z * s) - 2) / 3);
  if (laneEnd) hills *= 1 - fade((x - 3) / 4) * (1 - fade((abs(z - LANE_Z) - 2) / 2));
  if (laneEnd && x > 15) hills *= 1 - fade((x - 15) / 4);
  // A low wooded bank closes the view just past the last playable clearing.
  const bank = laneEnd && x > laneEnd + 8
    ? 3.7 * fade((x - laneEnd - 8) / 7) * fade((laneEnd + 24 - x) / 9) * fade((18 - abs(z - LANE_Z)) / 7)
    : 0;
  const height = LEVEL + bank + hills * (0.86 + 0.46 * sin(x * 0.59 + z * 0.4) + 0.34 * cos(z * 0.96));
  const rise = fade(max(abs(x - 10.1) - 2.3, abs(z - 3.4) - 3.36) / 2.6);
  // The square lies level right up to the water.
  const dry = max(fade(shore / 3.8), 1 - fade((max(abs(x), abs(z)) - HALF - 0.1) / 1.3));
  return (LEVEL + (height - LEVEL) * rise) * dry + min(0, shore * 0.28);
}

export interface Rock { x: number; z: number; r: number; top: number }
/** The smaller islands are stepping stones. A miss drops you into shallow water. */
export const ROCKS: Rock[] = [
  { x: -7.05, z: 4.38, r: 1.47, top: 0.98 },
  { x: -10.1, z: 5.3, r: 0.96, top: 1.39 },
  { x: -12.8, z: 4.4, r: 1.11, top: 1.98 },
  { x: -15.1, z: 2.7, r: 1.27, top: 2.55 },
  { x: -16, z: -4.4, r: 1.33, top: 3.81 },
  { x: -14, z: -6.8, r: 1, top: 4.43 },
  { x: -11.1, z: -11.3, r: 2.2, top: 5.47 },
];
export const LADDER = { x: -11.1, z: -12, start: ROCKS[6].top, rise: 0.37, run: 0.32, steps: 5 };
export const BRIDGES = [[ROCKS[3], ROCKS[4]], [ROCKS[5], ROCKS[6]]];
export function bridgeHeight(from: Rock, to: Rock, position: number) {
  // Start the slope at the lip of each rock so a walker never hits a wall at either end.
  const length = hypot(to.x - from.x, to.z - from.z);
  const t = max(0, min(1, (position * length - from.r) / (length - from.r - to.r)));
  return from.top + (to.top - from.top) * t - 1.45 * t * (1 - t);
}

export const TERRACES = Array.from({ length: 4 }, (_, n) => ({
  x: 8.44 + n * 1.24, z: 3.4, half: 3.18 - n * 0.39, top: LEVEL + 0.39 * (n + 1),
}));
export const terraceAt = (x: number, z: number) => TERRACES.find((r) => abs(x - r.x) <= 0.62 && abs(z - r.z) < r.half);

export const SEATS = Array.from({ length: 8 }, (_, i) => {
  const u = i % 4 - 1.5, side = i < 4 ? -1 : 1;
  return side < 0
    ? { x: -4.58 - u * 0.22, z: 1.14 - u * 1.11, yaw: 1.77 }
    : { x: 4.55 + u * 0.65, z: 5.82 - u, yaw: -2.15 };
});
export function seatAt(x: number, z: number) {
  const row = x > 7 && terraceAt(x, z);
  if (row && x < row.x + 0.12) return { x, z, yaw: -Math.PI / 2 };
  return SEATS.find((s) => hypot(s.x - x, s.z - z) < 0.55);
}

/** Everybody draws the same height under a player. Only the jump above it needs a byte. */
export function ground(x: number, z: number): number {
  if (onLog(x, z)) return LOG.top;
  if (x < -5.8) {
    const { x: centre, z: foot, run, start, rise, steps } = LADDER;
    const d = foot - z, side = abs(x - centre);
    if (d >= 0 && d < run * steps && side < 0.74) return start + (1 + Math.floor(d / run)) * rise;
    if (d >= run * steps && d < run * steps + 1.67 && side < 1.84) return start + steps * rise;
    for (const rock of ROCKS) if (hypot(x - rock.x, z - rock.z) <= rock.r) return rock.top;
    for (const [a, b] of BRIDGES) {
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
      if (t > 0 && t < 1 && hypot(x - a.x - t * dx, z - a.z - t * dz) < 0.89) return bridgeHeight(a, b, t);
    }
  }
  if (x > 5.6 && barAt(x, z) >= 0) return LEVEL + 0.16;
  if (x > 7) return terraceAt(x, z)?.top ?? max(-0.2, land(x, z)) + (paved(x, z) ? SLAB : 0);
  const seat = z > -2 && z < 9 && seatAt(x, z);
  if (seat) return land(seat.x, seat.z) + 0.45;
  return max(-0.2, land(x, z)) + (paved(x, z) ? SLAB : 0);
}

/** Foot traffic peters out across the field. Well worn ways lead out of it. */
export function traffic(x: number, z: number) {
  if (paved(x, z, 0.12)) return 1;
  const shore = abs(z - 4.65 + 0.52 * cos(x)) + 1.7 * max(0, x + 1);
  let gate = Infinity;
  for (const [s, c] of paths) gate = min(gate, abs(x * c + z * s + 0.6 * sin(x * 0.4)) + max(0, 0.3 - x * s + z * c));
  if (laneEnd && x > 0) {
    gate = min(gate, abs(z - LANE_Z * min(1, x / 8)) + max(0, x - laneEnd));
    if (x >= 18) {
      const clearing = 24 + 12 * Math.round((x - 24) / 12);
      const index = 2 + 2 * ((clearing - 24) / 12) + Number(z > LANE_Z);
      if (GATES[index]) gate = min(gate, abs(x - clearing) + max(0, abs(z - LANE_Z) - 8));
    }
  }
  const trail = abs(x - sin(z * 0.56) * 0.39) + max(0, 5 - abs(z)) * 0.095;
  return fade((2.29 - min(gate, trail, shore + 0.67) + 0.085 * sin(x * 3 + z)) / 1.27);
}

/** Dust on the worn ways, trampled leaves in grass. Bare feet keep the seats, shallows and climbs clean. */
export function soil(x: number, z: number) {
  if (inland(x, z) < 0.6 || ground(x, z) !== land(x, z)) return;
  return inland(x, z) > 2.6 && traffic(x, z) < 0.35 ? 'grass' : 'path';
}

/** Where to, at most 1 long, on the place's own axes. */
export interface Push { x: number; z: number; run: boolean; jump: boolean }
/** Half as wide as somebody is. */
const BODY = 0.32;

/** Where newcomers stand: side by side, the first in the middle. */
export function arrival(nth: number): { x: number; z: number; yaw: number } {
  const col = nth % 5, aside = Math.ceil(col / 2) * (col % 2 ? 1.03 : -1.03);
  return { x: aside, z: ARRIVE - Math.floor(nth / 5) * 1.14, yaw: Math.PI };
}
/** Whoever was alone stands on the first spot, as on the title. In a friend's room that one is taken. Nobody who has walked is moved. */
export function ownSpot(b: { x: number; z: number; room: number }, was: number, nth: number): void {
  const old = arrival(was), { x, z } = arrival(nth);
  if (!b.room && Math.hypot(b.x - old.x, b.z - old.z) < 0.05) Object.assign(b, { x, z });
}

export function walk(w: Walker, push: Push, dt: number): void {
  // Split slow pictures so a jump keeps its height and nobody steps across a post.
  const steps = Math.max(1, Math.ceil(dt / TICK));
  const input = { mx: push.x, mz: push.z, sprint: push.run, jump: push.jump };
  for (let i = 0; i < steps; i++) {
    const { x, z } = w, last = ground(x, z);
    // A push off the wet stepping stones gives a standing leap enough reach.
    if (w.grounded && input.jump && !w.jumpHeld && input.sprint && x < -5 && z < 6 && z > -8 && Math.hypot(w.vx, w.vz) < 3.65) {
      w.vx = 3.65 * push.x;
      w.vz = 3.65 * push.z;
    }
    stride(w, input, dt / steps, fence);
    const above = last + w.y;
    let floor = ground(w.x, w.z);
    if (floor > above + (w.grounded ? 0.49 : 0.08)) {
      if (ground(w.x, z) <= above + 0.08) w.z = z;
      else if (ground(x, w.z) <= above + 0.08) w.x = x;
      else { w.x = x; w.z = z; }
      floor = ground(w.x, w.z);
    }
    if (!w.grounded || last - floor > 0.49) {
      w.y = max(0, above - floor);
      w.grounded = w.y === 0;
      if (w.grounded) w.vy = 0;
    }
  }
}

function xOnPath(x: number, z: number) {
  return laneDistance(x, z) - 10 < hypot(x, z) - RADIUS;
}
function fence(w: Walker): void {
  // Round things: out along the shortest way, so one slides along them.
  for (const b of BLOCKS) {
    const [dx, dz] = [w.x - b.x, w.z - b.z], far = Math.hypot(dx, dz), least = b.r + BODY;
    if (far >= least) continue;
    const [nx, nz] = far ? [dx / far, dz / far] : [0, 1];
    w.x = b.x + nx * least;
    w.z = b.z + nz * least;
    slide(w, nx, nz);
  }
  const out = Math.hypot(w.x, w.z), most = RADIUS - BODY;
  if (laneEnd && xOnPath(w.x, w.z)) {
    const cx = max(9, min(laneEnd, w.x)), d = laneDistance(w.x, w.z), rim = 10 - BODY;
    if (d > rim) {
      const nx = (w.x - cx) / d, nz = (w.z - LANE_Z) / d;
      w.x = cx + nx * rim;
      w.z = LANE_Z + nz * rim;
      slide(w, -nx, -nz);
    }
  } else if (out > most) {
    slide(w, -w.x / out, -w.z / out);
    w.x *= most / out;
    w.z *= most / out;
  }
}

/** How far the camera may stand behind somebody at x, z, looking along `yaw`, without being inside anything tall. */
export function clearBehind(x: number, z: number, yaw: number, most: number): number {
  const [bx, bz] = [-Math.sin(yaw), -Math.cos(yaw)];
  const level = ground(x, z);
  for (let far = 0.6; far <= most; far += 0.2) {
    const u = x + bx * far, v = z + bz * far;
    const shelter = level >= LADDER.start && v < -15 && u < -8.65;
    if (shelter || ground(u, v) > level + 1.45) { most = Math.max(0.6, far - 0.2); break; }
  }
  for (const b of BLOCKS) {
    if (!b.tall) continue;
    const dx = b.x - x, dz = b.z - z, ahead = bx * dx + bz * dz;
    if (ahead <= 0) continue;
    const chord = (b.r + 0.25) ** 2 - (bx * dz - bz * dx) ** 2;
    if (chord > 0) most = Math.min(most, Math.max(0, ahead - Math.sqrt(chord)));
  }
  return most;
}

// --- The gate of a game -------------------------------------------------------------------------------------

/** Through the gate, and not only near it. */
export function throughGate(x: number, z: number): Gate | undefined {
  return GATES.find((g) => {
    const [gx, gz] = gatePoint(g, RADIUS), dx = x - gx, dz = z - gz;
    const far = dx * Math.sin(g.turn) - dz * Math.cos(g.turn), aside = dx * Math.cos(g.turn) + dz * Math.sin(g.turn);
    return far > -2.37 && far < 2 && Math.abs(aside) < 1.7;
  });
}
/** Who has been in a doorway while its game loads keeps waiting there: until they walk away, or stand in another one. The walls push one
 * aside, and a step back is soon made. */
export function waitsAt(before: Gate | undefined, x: number, z: number): Gate | undefined {
  const now = throughGate(x, z);
  if (now || !before) return now;
  const [gx, gz] = gatePoint(before, RADIUS), { turn } = before, dx = x - gx, dz = z - gz;
  const far = dx * Math.sin(turn) - dz * Math.cos(turn), aside = dx * Math.cos(turn) + dz * Math.sin(turn);
  return far > -3.6 - PAD && Math.abs(aside) < 6.5 ? before : undefined;
}
/** The one game that may get ready here. Two at once would only throw each other out. */
export function nearest(x: number, z: number): Gate | undefined {
  const far = (g: Gate) => { const [px, pz] = padOf(g); return Math.hypot(x - px, z - pz); };
  return GATES.filter((g) => near(g, x, z)).sort((a, b) => far(a) - far(b))[0];
}
/** Out of it again: before the gate, with the back to it. */
export function outside(g: Gate, nth: number): { x: number; z: number; yaw: number } {
  const { x: side, z: row } = arrival(nth);
  const [x, z] = gatePoint(g, RADIUS - 4 + row - ARRIVE, side * 0.87);
  return { x, z, yaw: g.clearing ? -g.turn : Math.atan2(-x, -z) };
}
// --- What goes over the line ------------------------------------------------------------------------------------

/** No match message begins with it (net/wire.ts). */
const TAG = 0xb7;
const LONG = 12;
const positionScale = laneEnd ? Math.min(1000, Math.floor(32767 / (laneEnd + 11))) : 1000;
export const WITH_PLAY = LONG + 9;
export const isPlace = (m: Uint8Array): boolean => m[0] === TAG && (m.length === LONG || m.length === WITH_PLAY);
/** `room`: 0 is the plaza, and then the gates from 1. */
export function packPlace(w: Walker, room = 0, strike = 0, play = false): Uint8Array {
  const m = new DataView(new ArrayBuffer(play ? WITH_PLAY : LONG));
  m.setUint8(0, TAG);
  m.setInt16(1, Math.round(w.x * positionScale));
  m.setInt16(3, Math.round(w.z * positionScale));
  // Preserve centimetres for ordinary jumps, spend the remaining codes on longer falls.
  m.setUint8(5, Math.min(255, Math.max(0, Math.round(w.y <= 1.5 ? w.y * 100 : 150 + (w.y - 1.5) * 20))));
  m.setInt16(6, Math.round(Math.atan2(Math.sin(w.yaw), Math.cos(w.yaw)) * 10000));
  m.setInt8(8, Math.round(w.vx * 12));
  m.setInt8(9, Math.round(w.vz * 12));
  m.setUint8(10, (strike << 1) | +w.grounded);
  m.setUint8(11, room);
  return new Uint8Array(m.buffer);
}
/** Reject positions beyond the plaza and its registered clearings. */
export function readPlace(bytes: Uint8Array): (Walker & { room: number }) | undefined {
  if (!isPlace(bytes)) return undefined;
  const m = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const [x, z] = [m.getInt16(1) / positionScale, m.getInt16(3) / positionScale];
  if (!inside(x, z, 0.1)) return undefined;
  const room = m.getUint8(11);
  if (room > GATES.length) return undefined;
  const [vx, vz] = [m.getInt8(8) / 12, m.getInt8(9) / 12];
  const jump = m.getUint8(5);
  return { x, z, y: jump <= 150 ? jump / 100 : 1.5 + (jump - 150) / 20, vy: 0, yaw: m.getInt16(6) / 10000, vx, vz, speed: Math.min(RUN, Math.hypot(vx, vz)), grounded: !!(m.getUint8(10) & 1), room };
}

type Point = { x: number; z: number };
type Point3 = Point & { y: number };

/** A ray from the camera, in plaza coordinates. The stone face above the floor counts as its door. */
export function destination(from: Point3, ray: Point3): (Point & { gate?: Gate }) | undefined {
  // A tap can land on the raised lawn, stairs or rocks. Stop at the first surface along the ray.
  const step = 0.12 / hypot(ray.x, ray.y, ray.z);
  if (!Number.isFinite(step)) return;
  let floor = Infinity;
  const above = (t: number) => from.y + ray.y * t > ground(from.x + ray.x * t, from.z + ray.z * t);
  for (let i = 1; i <= 420; i++) {
    const t = i * step;
    if (!inside(from.x + ray.x * t, from.z + ray.z * t) || above(t)) continue;
    let low = t - step;
    floor = t;
    for (let j = 0; j < 6; j++) {
      const mid = (low + floor) / 2;
      if (above(mid)) low = mid;
      else floor = mid;
    }
    break;
  }
  for (const gate of GATES) {
    const [nx, nz] = along(gate.turn, 1);
    const forward = nx * ray.x + nz * ray.z;
    if (forward <= 0) continue;
    const [gx, gz] = gatePoint(gate, RADIUS);
    const t = (nx * (gx - from.x) + nz * (gz - from.z)) / forward;
    if (t <= 0 || t > floor || from.y + t * ray.y > LEVEL + 8) continue;
    const side = nz * (from.x + t * ray.x - gx) - nx * (from.z + t * ray.z - gz);
    if (Math.abs(side) <= 3.6) return { x: gx - nx * 1.5, z: gz - nz * 1.5, gate };
  }
  if (!Number.isFinite(floor)) return;
  const x = from.x + ray.x * floor, z = from.z + ray.z * floor;
  if (inside(x, z, -BODY)) return { x, z };
}

/** Slow down over the last metre so the ordinary walking physics can stop on the spot. */
export function towards(from: Point, to: Point): Push | undefined {
  const x = to.x - from.x, z = to.z - from.z, distance = Math.hypot(x, z);
  if (distance < 0.1) return;
  const scale = 1 / Math.max(1, distance);
  return { x: x * scale, z: z * scale, run: distance > 1, jump: false };
}

/** Whether one gets there by walking straight at it. Things on the way are slid along, but some hold one up. */
function reaches(from: Point, to: Point): Point | undefined {
  const w: Walker = { x: from.x, z: from.z, y: 0, vx: 0, vy: 0, vz: 0, yaw: 0, speed: 0, grounded: true };
  const most = hypot(to.x - from.x, to.z - from.z) / 3 + 1;
  for (let t = 0; t < most; t += TICK) {
    if (hypot(to.x - w.x, to.z - w.z) < 1.2) return w;
    // Not through somebody else's door.
    if (throughGate(w.x, w.z) && hypot(to.x - w.x, to.z - w.z) > 3) return;
    const push = towards(w, to);
    if (push) walk(w, push, TICK);
  }
}
/** The way to a gate: straight, or over the open middle where something stands between. */
export function way(from: Point, gate: Gate): Point[] {
  const spot = ([x, z]: [number, number]): Point => ({ x, z });
  const door = spot(gatePoint(gate, RADIUS - 1.5)), front = spot(gatePoint(gate, RADIUS - 6));
  const mouth = { x: 9, z: LANE_Z };
  if (gate.clearing) {
    const approach = from.x > 18 ? [{ x: from.x, z: LANE_Z }] : viaMiddle(from, mouth);
    return [...approach, { x: gate.clearing, z: LANE_Z }, door];
  }
  if (from.x > 18 && laneEnd) return [{ x: from.x, z: LANE_Z }, mouth, ...way(mouth, gate)];
  return viaMiddle(from, door, front);
}
function viaMiddle(from: Point, door: Point, front = door): Point[] {
  const spot = ([x, z]: [number, number]): Point => ({ x, z });
  const over = [[front, door], ...[2, 5, 8].flatMap((far) => Array.from({ length: 8 }, (_, i) => [spot(along((i * Math.PI) / 4, far)), front, door]))];
  for (const steps of [[door], ...over]) {
    let at: Point | undefined = from;
    for (const step of steps) at = at && reaches(at, step);
    if (at) return steps;
  }
  return [front, door];
}
