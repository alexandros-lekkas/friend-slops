/**
 * The round place everybody stands on between two games: what is where, and how one walks about on it.
 * x goes right, z towards you as you arrive. The middle is 0, 0. No three.js, so tests can walk here too.
 */
export const RADIUS = 21;
/** Of the round floor in the middle. */
export const FLOOR = 7.4;
/** Where newcomers arrive, looking at the middle. */
export const ARRIVE = 18;

/** A way in. `game` is missing where nothing has been built yet. */
export interface Gate { turn: number; color: string; game?: 'hungry-totem' }
/** `turn` 0 lies straight ahead of who arrives, and goes to the right. */
export const GATES: Gate[] = [
  { turn: -0.72, color: '#e0762a', game: 'hungry-totem' },
  { turn: 0.72, color: '#3f8fd0' },
  { turn: 1.75, color: '#8a5cc8' },
  { turn: -1.75, color: '#4fa05a' },
];
/** The spot this far from the middle on the way to a gate, and so far to the side of it. */
export const along = (turn: number, far: number, aside = 0): [x: number, z: number] =>
  [Math.sin(turn) * far + Math.cos(turn) * aside, -Math.cos(turn) * far + Math.sin(turn) * aside];

/** Before a gate: whoever wants to play stands here. */
export const PAD = 2.3;
export const padOf = (g: Gate): [x: number, z: number] => along(g.turn, RADIUS - 4.2);
export const onPad = (g: Gate, x: number, z: number): boolean => { const [px, pz] = padOf(g); return Math.hypot(x - px, z - pz) < PAD; };

/** What nobody walks through. `tall`: the camera does not go in either. */
export interface Block { x: number; z: number; r: number; tall?: boolean }
const at = ([x, z]: [number, number], r: number, tall = false): Block => ({ x, z, r, tall });
export const QUAY = 15, DECK = 3.25, LEVEL = 1.08, STEPS = 6, TREAD = 0.45;
export const SPRING = -8.7;
export const BENCHES = [-1.23, 1.23, 2.26, -2.26];
export const STALLS = [-7.75, 4.25];
export const GROVE = [[-10, 10], [10, 10], [13, -5], [-13, -5], [-5, -12], [5, -12], [9, 14], [-9, 14], [-15, 11], [15, 11]];
const sides = [-1, 1];
export const BLOCKS: Block[] = [
  at([0, SPRING], 2.4, true),
  ...GROVE.map(([x, z]) => at([x, z], 0.4, true)),
  ...STALLS.flatMap((x) => [-1, 0, 1].map((d) => at([x, 10.1 + d], 1.1, true))),
  ...sides.flatMap((s) => [at([s * 2.8, 14.85], 0.2, true), at([s * 2.65, 7.5], 0.2, true)]),
  ...[-4, -2, 0, 2, 4].map((x) => at([x, -18.5], 1.6, true)),
  ...GATES.flatMap((g) => g.game
    ? [at(along(g.turn, RADIUS + 2.6), 3.6, true),
      ...sides.flatMap((s) => [at(along(g.turn, 16, s * 3), 0.3), at(along(g.turn, 19.8, s * 4.8), 1.9, true)])]
    : [-4, -2, 0, 2, 4].map((x) => at(along(g.turn, 19.7, x), 1.45, true))),
];

/** Distance to the lawn from the paving, positive on grass. */
export function grass(x: number, z: number): number {
  let gap = Math.hypot(x, z) - FLOOR;
  if (z > 0) gap = Math.min(gap, Math.abs(x) - 2.45);
  for (const g of GATES) {
    if (x * Math.sin(g.turn) - z * Math.cos(g.turn) > 0)
      gap = Math.min(gap, Math.abs(x * Math.cos(g.turn) + z * Math.sin(g.turn)) - 2.05);
  }
  return gap;
}

export function land(x: number, z: number): number {
  const away = Math.max(0, Math.min(1, grass(x, z) * 0.65, (12 - z) / 2));
  return LEVEL + (Math.hypot(x, z - SPRING) < 3.6 ? 0 : away) * (0.32 + 0.22 * Math.sin(x * 0.73) + 0.17 * Math.cos(z * 0.95));
}

/** The wire carries just the jump above this surface. Both browsers put feet on the
 * same step even while they interpolate between successive reports. */
export function ground(x: number, z: number): number {
  if (z >= QUAY) return 0;
  if (z >= QUAY - STEPS * TREAD && Math.abs(x) <= DECK)
    return Math.ceil((QUAY - z) / TREAD) * LEVEL / STEPS;
  const r = Math.hypot(x, z);
  const spring = Math.hypot(x, z - SPRING);
  if (spring < 3.12) return LEVEL + (spring < 2.85 ? 0.38 : 0.18);
  if (r > 7 && r < 8.5) for (const a of BENCHES) {
    const [bx, bz] = along(a, 7.8);
    if (Math.abs((x - bx) * Math.cos(a) + (z - bz) * Math.sin(a)) < 1.4 &&
        Math.abs((x - bx) * Math.sin(a) - (z - bz) * Math.cos(a)) < 0.38) return LEVEL + 0.54;
  }
  return land(x, z);
}

export interface Walker { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; speed: number; grounded: boolean }
/** Where to, at most 1 long, on the place's own axes. */
export interface Push { x: number; z: number; run: boolean; jump: boolean }
export const [WALK, RUN] = [4.4, 7];
/** Half as wide as somebody is. */
const BODY = 0.32;

/** Where newcomers stand: side by side, the first in the middle. */
export function arrival(nth: number): { x: number; z: number; yaw: number } {
  const col = nth % 5, aside = Math.ceil(col / 2) * (col % 2 ? 1.1 : -1.1);
  return { x: aside, z: ARRIVE + Math.floor(nth / 5) * 1.15 + Math.abs(aside) * 0.09, yaw: Math.PI };
}

export function walk(w: Walker, push: Push, dt: number): void {
  const size = Math.min(1, Math.hypot(push.x, push.z)), top = push.run ? RUN : WALK;
  const k = 1 - Math.exp(-(w.grounded ? 11 : 3) * dt);
  w.vx += (push.x * top - w.vx) * k;
  w.vz += (push.z * top - w.vz) * k;
  if (push.jump && w.grounded) {
    w.vy = 5.4;
    w.grounded = false;
  }
  const above = ground(w.x, w.z) + w.y;
  if (!w.grounded) {
    w.vy -= 15 * dt;
  }
  const oldZ = w.z;
  w.x += w.vx * dt;
  w.z += w.vz * dt;
  // The cut in the seawall has the width of the pier, right up to the last step.
  const gate = QUAY - STEPS * TREAD;
  if (w.z > gate && Math.abs(w.x) > DECK - BODY) {
    if (oldZ > gate && Math.abs(w.x - w.vx * dt) <= DECK - BODY) w.x = Math.sign(w.x) * (DECK - BODY);
    else if (Math.abs(w.x) < DECK + BODY) w.z = gate;
    else w.z = Math.min(w.z, QUAY - BODY);
  }
  const most = RADIUS - BODY;
  for (let pass = 0; pass < 3; pass++) {
    const out = Math.hypot(w.x, w.z);
    if (out > most) {
      w.x *= most / out;
      w.z *= most / out;
    }
    let pushed = false;
    for (const b of BLOCKS) {
      const dx = w.x - b.x, dz = w.z - b.z, least = b.r + BODY;
      if (dx * dx + dz * dz >= least * least) continue;
      const far = Math.hypot(dx, dz);
      w.x = b.x + (far ? dx / far : 0) * least;
      w.z = b.z + (far ? dz / far : 1) * least;
      pushed = true;
    }
    if (!pushed) break;
  }
  if (!w.grounded) {
    w.y = above + w.vy * dt - ground(w.x, w.z);
    if (w.y <= 0) {
      w.y = w.vy = 0;
      w.grounded = true;
    }
  }
  w.speed = Math.hypot(w.vx, w.vz);
  if (size > 0.05) {
    const to = Math.atan2(push.x, push.z), off = Math.atan2(Math.sin(to - w.yaw), Math.cos(to - w.yaw));
    w.yaw += off * (1 - Math.exp(-12 * dt));
  }
}

/** How far the camera may stand behind somebody at x, z, looking along `yaw`, without being inside anything tall. */
export function clearBehind(x: number, z: number, yaw: number, most: number): number {
  const [bx, bz] = [-Math.sin(yaw), -Math.cos(yaw)];
  for (let far = 0.6; far <= most; far += 0.2) {
    if (BLOCKS.some((b) => b.tall && Math.hypot(x + bx * far - b.x, z + bz * far - b.z) < b.r + 0.25)) return Math.max(0.6, far - 0.2);
  }
  return most;
}

// --- The gate of a game -------------------------------------------------------------------------------------

/** Through the gate, and not only near it. */
export function throughGate(x: number, z: number): Gate | undefined {
  return GATES.find((g) => {
    if (!g.game) return false;
    const far = x * Math.sin(g.turn) - z * Math.cos(g.turn), aside = x * Math.cos(g.turn) + z * Math.sin(g.turn);
    return far > RADIUS - 1.9 && Math.abs(aside) < 1.7;
  });
}
/** Out of it again: before the gate, with the back to it. */
export function outside(g: Gate, nth: number): { x: number; z: number; yaw: number } {
  const { x: side, z: row } = arrival(nth);
  const [x, z] = along(g.turn, RADIUS - 4 - (row - ARRIVE), side * 0.87);
  return { x, z, yaw: Math.atan2(-x, -z) };
}
// --- What goes over the line ------------------------------------------------------------------------------------

/** No match message begins with it (net/wire.ts). */
const TAG = 0xb7;
const LONG = 12;
export const isPlace = (m: Uint8Array): boolean => m[0] === TAG && m.length === LONG;
/** `room`: 0 is the plaza, and then the gates from 1. */
export function packPlace(w: Walker, room = 0): Uint8Array {
  const m = new DataView(new ArrayBuffer(LONG));
  m.setUint8(0, TAG);
  m.setInt16(1, Math.round(w.x * 1000));
  m.setInt16(3, Math.round(w.z * 1000));
  m.setUint8(5, Math.min(255, Math.max(0, Math.round(w.y * 100))));
  m.setInt16(6, Math.round(Math.atan2(Math.sin(w.yaw), Math.cos(w.yaw)) * 10000));
  m.setInt8(8, Math.round(w.vx * 12));
  m.setInt8(9, Math.round(w.vz * 12));
  m.setUint8(10, w.grounded ? 1 : 0);
  m.setUint8(11, room);
  return new Uint8Array(m.buffer);
}
/** Whatever a stranger sends, the place stays round. */
export function readPlace(bytes: Uint8Array): (Walker & { room: number }) | undefined {
  if (!isPlace(bytes)) return undefined;
  const m = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const [x, z] = [m.getInt16(1) / 1000, m.getInt16(3) / 1000];
  if (Math.hypot(x, z) > RADIUS + 0.1) return undefined;
  const room = m.getUint8(11);
  if (room && !GATES[room - 1]?.game) return undefined;
  const [vx, vz] = [m.getInt8(8) / 12, m.getInt8(9) / 12];
  return { x, z, y: Math.min(1.5, m.getUint8(5) / 100), vy: 0, yaw: m.getInt16(6) / 10000, vx, vz, speed: Math.min(RUN, Math.hypot(vx, vz)), grounded: m.getUint8(10) === 1, room };
}
