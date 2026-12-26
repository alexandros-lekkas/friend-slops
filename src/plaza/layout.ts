/**
 * The round place everybody stands on between two games: what is where, and how one walks about on it.
 * x goes right, z towards you as you arrive. The middle is 0, 0. No three.js, so tests can walk here too.
 */
export const RADIUS = 19;
/** Of the round floor in the middle. */
export const FLOOR = 7.4;
/** Where newcomers arrive, looking at the middle. */
export const ARRIVE = 12.5;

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
export const padOf = (g: Gate): [x: number, z: number] => along(g.turn, RADIUS - 3.6);
export const onPad = (g: Gate, x: number, z: number): boolean => { const [px, pz] = padOf(g); return Math.hypot(x - px, z - pz) < PAD; };

/** What nobody walks through. `tall`: the camera does not go in either. */
export interface Block { x: number; z: number; r: number; tall?: boolean }
const at = ([x, z]: [number, number], r: number, tall = false): Block => ({ x, z, r, tall });
export const PLINTH = 2.6;
export const BLOCKS: Block[] = [
  { x: 0, z: 0, r: PLINTH, tall: true },
  ...GATES.flatMap((g) => (g.game
    // The stone itself, and its two torches.
    ? [at(along(g.turn, RADIUS + 2.6), 3.6, true), at(along(g.turn, RADIUS - 3, 3.5), 0.35), at(along(g.turn, RADIUS - 3, -3.5), 0.35)]
    : [at(along(g.turn, RADIUS + 0.6), 3.4, true), at(along(g.turn, RADIUS - 3.4, -1), 0.6), at(along(g.turn, RADIUS - 3.4), 0.6), at(along(g.turn, RADIUS - 3.4, 1), 0.6)])),
];

export interface Walker { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; speed: number; grounded: boolean }
/** Where to, at most 1 long, on the place's own axes. */
export interface Push { x: number; z: number; run: boolean; jump: boolean }
export const [WALK, RUN] = [4.4, 7];
/** Half as wide as somebody is. */
const BODY = 0.32;

/** Where newcomers stand: side by side, the first in the middle. */
export function arrival(nth: number): { x: number; z: number; yaw: number } {
  const aside = Math.ceil(nth / 2) * (nth % 2 ? 1.25 : -1.25);
  return { x: aside, z: ARRIVE + Math.abs(aside) * 0.25, yaw: Math.PI };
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
  if (!w.grounded) {
    w.vy -= 15 * dt;
    w.y += w.vy * dt;
    if (w.y <= 0) {
      w.y = w.vy = 0;
      w.grounded = true;
    }
  }
  w.x += w.vx * dt;
  w.z += w.vz * dt;
  // Round things: out along the shortest way, so one slides along them.
  for (const b of BLOCKS) {
    const [dx, dz] = [w.x - b.x, w.z - b.z], far = Math.hypot(dx, dz), least = b.r + BODY;
    if (far >= least) continue;
    const [nx, nz] = far ? [dx / far, dz / far] : [0, 1];
    w.x = b.x + nx * least;
    w.z = b.z + nz * least;
  }
  const out = Math.hypot(w.x, w.z), most = RADIUS - BODY;
  if (out > most) {
    w.x *= most / out;
    w.z *= most / out;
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

// --- The room behind a gate -------------------------------------------------------------------------------------

/** Half as wide as `w`. One comes in at `door` and looks to `end`. */
export const HALL = { w: 4.6, h: 4.6, door: 9, end: -7 };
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
  const [x, z] = along(g.turn, RADIUS - 4.4, (Math.ceil(nth / 2) * (nth % 2 ? 1 : -1)) * 0.95);
  return { x, z, yaw: Math.atan2(-x, -z) };
}
/** All in one row across the carpet, whoever has come in. */
export const rowOf = (nth: number, of: number): number => (nth - (of - 1) / 2) * Math.min(1.15, 7.4 / Math.max(1, of));
export const ROW = 1.2;
/** In by themselves from the door to their place. Everybody's browser does it for everybody. */
export function walkIn(w: Walker, x: number, dt: number): void {
  const [dx, dz] = [x - w.x, ROW - w.z], far = Math.hypot(dx, dz), go = Math.min(1, far * 2) * WALK;
  [w.vx, w.vz] = far > 0.03 ? [(dx / far) * go, (dz / far) * go] : [0, 0];
  w.x += w.vx * dt;
  w.z += w.vz * dt;
  w.y = w.vy = 0;
  w.grounded = true;
  w.speed = Math.hypot(w.vx, w.vz);
  const to = far > 0.4 ? Math.atan2(dx, dz) : Math.PI, off = Math.atan2(Math.sin(to - w.yaw), Math.cos(to - w.yaw));
  w.yaw += off * (1 - Math.exp(-9 * dt));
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
