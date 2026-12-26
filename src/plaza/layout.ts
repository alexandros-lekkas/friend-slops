/** The garden rises away from the balloon landing (+z). Feet, scenery and camera all use metres. */
export const RADIUS = 21;
export const ARRIVE = 13;
export const TERRACE = 1.26;
export const BRIDGES = [-10, 3.6, 14];
export const SPIRAL = -2.96, LANDING = -0.48, RISERS = 17, STEP = 0.175, DECK = 3.18;
export const OAK = -5.5;
export const FLOOR = 3.75;
export const SWINGS = [-4.1, 4.1];
export const BENCHES = [[-13, -8.3], [-5.4, -12.8], [11.5, 6]] as const;
export const swingAngle = (i: number, time: number) => 0.135 * Math.sin(time * 1.58 + i * 1.1);
/** Stand still at a swing or a bench to sit. A swing carries its rider and the rope together. */
export function seat(x: number, z: number, time: number) {
  for (const [i, u] of SWINGS.entries()) {
    if (Math.abs(x-u)>0.58 || Math.abs(z-OAK-2.18)>0.54) continue;
    const turn = swingAngle(i,time);
    return { x: u, y: 6.31 - 4.57 * Math.cos(turn)+0.06, z: OAK+2.18-4.57*Math.sin(turn) };
  }
  for(const [u,v] of BENCHES) if (Math.abs(x-u)<2.16 && Math.abs(z-v)<0.42) {
    return { x, y: ground(u,v)+0.51, z: v };
  }
}
const { hypot, min, max, abs, sin, cos, atan2 } = Math;

const fade = (v: number) => {
  const t = max(0, min(1, v));
  return t * t * (3 - 2 * t);
};
/** Pools are broad at the foot of the falls. The brook bends round the foot of the tree. */
export const brook = (z: number) => 6.15 + 1.65 * cos((z + 1) * 0.34) + 1.2 * fade((z - 10) / 4);
export const bank = (z: number) => 1.16 + 0.94 * cos(z * 0.49 - 0.8) ** 4;
export const wet = (x: number, z: number) => abs(x - brook(z)) - bank(z);
export function hillside(x: number, z: number): number {
  const bend = 0.35 * sin(0.65 * x);
  const low = fade((9.6 - z + bend) / 3.7), high = fade((-3 - z + bend - 6 * fade((6 - abs(x)) / 2.5)) / 4.1);
  // A flat landing and three flat lawns with soft hummocks on the outside.
  const roll = fade((hypot(x, z) - 6) / 6) * fade((9 - z) / 4) * fade((z + 12) / 5) * fade((abs(x) - 9) / 5);
  return TERRACE * (low + high) + roll * (0.32 + 0.3 * sin(x * 0.7) * cos(z * 0.65));
}
export const soil = (x: number, z: number) => hillside(x, z) - 0.48 * fade((0.42 - wet(x, z)) / 0.85);
export const span = (z: number) => bank(z) + 1.75;
export const arch = (x: number, z: number) => hillside(brook(z), z) + 0.08 + 0.5 * (1 - ((x - brook(z)) / span(z)) ** 2);
export function stair(x: number, z: number): number {
  z -= OAK;
  const turn = atan2(x, z);
  if (turn < SPIRAL || turn > 1.15 || hypot(x, z) > DECK) return 0;
  return min(RISERS, 1 + Math.floor((turn - SPIRAL) * RISERS / (LANDING - SPIRAL)));
}

/** Height under either player's feet. Walker.y stays the jump above it, including on the wire. */
export function ground(x: number, z: number): number {
  const n = stair(x, z);
  if (n) return TERRACE + n * STEP;
  for (const b of BRIDGES) if (abs(z - b) < 1.17 && abs(x - brook(b)) <= span(b)) return arch(x, b);
  if (abs(x) < 1.92 && z >= 5.9 && z <= 9.6) return (1 + Math.floor((9.6 - z) / 0.53)) * 0.18;
  return soil(x, z);
}
/** A way in. `game` is missing where nothing has been built yet. */
export interface Gate { turn: number; color: string; game?: 'hungry-totem' }
/** `turn` 0 lies straight ahead of who arrives, and goes to the right. */
export const GATES: Gate[] = [
  { turn: -0.72, color: '#e0762a', game: 'hungry-totem' },
  { turn: 0.72, color: '#3f8fd0' },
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
export const PINES = [[-12, 10], [-15, 8], [-15, -5], [-8, -16], [-2, -15], [12, 12], [15, 9], [15, -6], [3, -15], [-10, 15]] as const;
export const BLOCKS: Block[] = [
  { x: 0, z: OAK, r: 1.55, tall: true },
  { x: 5.8, z: -18, r: 3.45, tall: true },
  ...PINES.map(([x, z]) => ({ x, z, r: 0.46, tall: true })),
  ...GATES.flatMap((g) => g.game
    ? [at(along(g.turn, RADIUS + 2.6), 3.6, true), ...[-3.5, 3.5].map((s) => at(along(g.turn, RADIUS - 3, s), 0.35))]
    : [-3.6, -1.8, 0, 1.8, 3.6].map((s) => at(along(g.turn, RADIUS - 0.45, s), 1.25, true))),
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
  // At a high side of the tree stairs, keep the component along the edge.
  const canStep = (x: number, z: number) => ground(x, z) < ground(w.x, w.z) + w.y + 0.38;
  const x = w.x + w.vx * dt, z = w.z + w.vz * dt;
  if (canStep(x, z)) {
    w.x = x;
    w.z = z;
  } else if (canStep(x, w.z)) w.x = x;
  else if (canStep(w.x, z)) w.z = z;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of BLOCKS) {
      const dx = w.x - b.x, dz = w.z - b.z, least = b.r + BODY;
      if (dx * dx + dz * dz >= least * least) continue;
      const far = hypot(dx, dz);
      w.x = b.x + (far ? dx / far : 0) * least;
      w.z = b.z + (far ? dz / far : 1) * least;
    }
    const out = hypot(w.x, w.z), most = RADIUS - BODY;
    if (out > most) {
      w.x *= most / out;
      w.z *= most / out;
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
  const bx = -sin(yaw), bz = -cos(yaw), level = ground(x, z);
  for (let far = 0.6; far <= most; far += 0.2) {
    const u = x + bx * far, v = z + bz * far;
    if (ground(u, v) > level + 1.25 || (hypot(u, v - OAK) < 2.75 && level < TERRACE + 1.5) ||
        BLOCKS.some((b) => b.tall && (u - b.x) ** 2 + (v - b.z) ** 2 < (b.r + 0.48) ** 2)) return max(0.6, far - 0.2);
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
  const [x, z] = along(g.turn, RADIUS - 4.4, (Math.ceil(nth / 2) * (nth % 2 ? 1 : -1)) * 0.95);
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
