/** A walk down from the south ridge into a clearing. The middle stays flat for a crowd.
 * Everyone (including the camera) uses the same hills. Only the jump above them travels. */
export const RADIUS = 17,
  FLOOR = 5,
  ARRIVE = 10.4;
export const TREE = { x: -13.1, z: -16.3, r: 3.1, tall: true };
const { sin, cos, hypot, min, max, abs } = Math;

export interface Gate {
  turn: number;
  color: string;
  game: 'hungry-totem' | 'broke-by-midnight';
}
export const BROKE = true;
/** Room numbers follow this order, starting at one. */
export const GATES: Gate[] = [
  { turn: 0.585, color: '#e0762a', game: 'hungry-totem' },
  { turn: -0.755, color: '#285846', game: 'broke-by-midnight' },
];
export const along = (turn: number, far: number, aside = 0): [x: number, z: number] => [
  sin(turn) * far + cos(turn) * aside,
  -cos(turn) * far + sin(turn) * aside,
];
export const PAD = 2.3;
export const padOf = (g: Gate): [x: number, z: number] => along(g.turn, RADIUS - 3.6);
export const onPad = (g: Gate, x: number, z: number): boolean => {
  const [px, pz] = padOf(g);
  return hypot(x - px, z - pz) < PAD;
};

export interface Block {
  x: number;
  z: number;
  r: number;
  tall?: boolean;
  top?: number;
}
export const TRUNKS = [
  [-13, -2],
  [13.2, -8.7],
  [14.5, 0],
  [11.3, 9],
  [6.9, 14.4],
  [-14.5, 3],
] as const;
export const BLOCKS: Block[] = [
  TREE,
  {x: 0.62, z: -13.91, r: 2.4, tall: true, top: 5.32},
  ...TRUNKS.map(([x, z]) => ({ x, z, r: 0.54, tall: true })),
  ...GATES.flatMap(({ turn }, i) => [
    { x: sin(turn) * (RADIUS + 2.6), z: -cos(turn) * (RADIUS + 2.6), r: 3.6, tall: true },
    ...[-1, 1].map((s) => {
      const [x, z] = along(turn, RADIUS - (i ? 0.98 : 4.7), s * (i ? 2.45 : 3.5));
      return { x, z, r: i ? 0.85 : 0.36, tall: !!i };
    }),
  ]),
];
export const LOGS = [
  [-8.5, -1.05, 0.79],
  [-8.67, 2.53, 2.34],
  [7.33, 1.06, -1.69],
] as const;
export function seat(x: number, z: number) {
  for (const [u, v, yaw] of LOGS) {
    const a = cos(yaw) * (x - u) - sin(yaw) * (z - v),
      b = sin(yaw) * (x - u) + cos(yaw) * (z - v);
    if (abs(a) < 2 && abs(b) < 0.44) return { x: u + cos(yaw) * a, z: v - sin(yaw) * a, y: soil(u, v) + 0.55, yaw };
  }
}
export const fade = (v: number) => {
  const t = min(1, max(0, v));
  return t * t * (3 - 2 * t);
};
export const pool = (x: number, z: number) => hypot((x - 0.65) * 0.79, z + 10.06);
export const GATE_Y = 1.42;
export function soil(x: number, z: number) {
  const r = hypot(x, z);
  const lip = fade((r - 5) / 7);
  const hill = GATE_Y * lip + fade((r - 15) / 7) * (3.1 + sin(x * 0.49) + cos(z * 0.45));
  const rough = lip * (0.62 * sin(x * 0.78) + 0.47 * cos(z * 0.84) + 0.35 * sin(x + z));
  let keep = 1;
  for (const g of GATES) {
    const far = x * sin(g.turn) - z * cos(g.turn),
      side = abs(x * cos(g.turn) + z * sin(g.turn));
    keep = min(keep, max(fade((10 - far) / 5), fade((side - 3.85) / 2.75)));
  }
  const y = GATE_Y * lip + (hill + rough - GATE_Y * lip) * keep;
  const landing = y + (0.93 - y) * fade((z - 5) / 4.5) * fade((9 - abs(x)) / 3);
  const meadow=landing+(0.44-landing)*fade((3.54-pool(x,z))/1.02);
  // One level patch of earth under the two facing benches.
  return meadow+(.29-meadow)*fade((4.29-hypot(x+8.51,z-.73))/1.32)*fade((r-5)/1.1);
}

/** Both the planks and the walkers follow the sag of the ropes. */
export const BRIDGE = { x: 0.64, z: -14.16, half: 3.76, width: 1.93 };
export const deck = (x: number) => 6.65 + 0.9 * (((x - BRIDGE.x) / BRIDGE.half) ** 2 - 1);
export const CLIMB: { x: number; z: number; r: number; y: number; kind: 'rock' | 'root' | 'log' | 'ledge' }[] = [
  { x: -2.2, z: -5.91, r: 0.91, y: 0.63, kind: 'rock' },
  { x: -4.3, z: -6.6, r: 0.95, y: 1.32, kind: 'log' },
  { x: -4.71, z: -8.7, r: 0.94, y: 2.02, kind: 'root' },
  { x: -4.18, z: -10.78, r: 0.98, y: 2.75, kind: 'rock' },
  { x: -5.83, z: -12.25, r: 0.98, y: 3.47, kind: 'root' },
  { x: -7.68, z: -13.49, r: 1.03, y: 4.19, kind: 'log' },
  { x: -7.3, z: -15.04, r: 0.91, y: 4.91, kind: 'ledge' },
  { x: -5.21, z: -15.4, r: 1.04, y: 5.63, kind: 'rock' },
  { x: -3.67, z: -14.16, r: 1.05, y: 6.37, kind: 'ledge' },
  { x: 5.03, z: -14.16, r: 1.21, y: 6.77, kind: 'ledge' },
];
export function ground(x: number, z: number) {
  if (z < -4.8) {
    if (abs(z - BRIDGE.z) < BRIDGE.width / 2 && abs(x - BRIDGE.x) < BRIDGE.half) return deck(x);
    for (const p of CLIMB) if ((x - p.x) ** 2 + (z - p.z) ** 2 <= p.r * p.r) return p.y;
  }
  return soil(x, z);
}

export interface Walker {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  speed: number;
  grounded: boolean;
}
/** Where to, at most 1 long, on the place's own axes. */
export interface Push {
  x: number;
  z: number;
  run: boolean;
  jump: boolean;
}
export const [WALK, RUN] = [4.4, 7];
/** Half as wide as somebody is. */
const BODY = 0.32;

/** Where newcomers stand: side by side, the first in the middle. */
export function arrival(nth: number): { x: number; z: number; yaw: number } {
  const place = nth % 5;
  const x = Math.ceil(place / 2) * (place % 2 ? 1.25 : -1.25);
  return { x, z: ARRIVE + Math.floor(nth / 5) * 1.45 + abs(x) * 0.1, yaw: Math.PI };
}

export function walk(w: Walker, push: Push, dt: number): void {
  const size = Math.min(1, Math.hypot(push.x, push.z)),
    top = push.run ? RUN : WALK;
  const k = 1 - Math.exp(-(w.grounded ? 11 : 7) * dt);
  w.vx += (push.x * top - w.vx) * k;
  w.vz += (push.z * top - w.vz) * k;
  if (push.jump && w.grounded) {
    w.vy = 6.12;
    w.grounded = false;
  }
  // Short steps keep the same takeoff and landing on a busy phone.
  for (let left = dt; left > 1e-8; left -= 1 / 60) {
    const t = min(left, 1 / 60),
      before = ground(w.x, w.z);
    if (!w.grounded) {
      w.vy -= 15 * t;
      w.y += w.vy * t;
    }
    const px = w.x,
      pz = w.z;
    w.x += t * w.vx;
    w.z += t * w.vz;
    for (const b of BLOCKS) {
      if (b.top !== undefined && before+w.y >= b.top) continue;
      const dx = w.x - b.x,
        dz = w.z - b.z,
        least = b.r + BODY;
      if (dx * dx + dz * dz >= least * least) continue;
      const far = hypot(dx, dz);
      w.x = b.x + (far ? dx / far : 0) * least;
      w.z = b.z + (far ? dz / far : 1) * least;
    }
    const out = hypot(w.x, w.z),
      most = RADIUS - BODY;
    if (out > most) {
      w.x *= most / out;
      w.z *= most / out;
    }
    const rise = ground(w.x, w.z) - before;
    if (rise > w.y + (w.grounded ? 0.3 : 0.09)) {
      w.x = px;
      w.z = pz;
    } else if (!w.grounded || rise < -0.3) {
      w.grounded = false;
      w.y -= rise;
    }
    if (w.y <= 0) {
      w.grounded = true;
      w.y = w.vy = 0;
    }
  }
  w.speed = Math.hypot(w.vx, w.vz);
  if (size > 0.05) {
    const to = Math.atan2(push.x, push.z),
      off = Math.atan2(Math.sin(to - w.yaw), Math.cos(to - w.yaw));
    w.yaw += off * (1 - Math.exp(-12 * dt));
  }
}

/** How far the camera may stand behind somebody at x, z, looking along `yaw`, without being inside anything tall. */
export function clearBehind(x: number, z: number, yaw: number, most: number): number {
  const bx = -sin(yaw),
    bz = -cos(yaw),
    level = ground(x, z);
  for (let far = 0.6; far <= most; far += 0.2) {
    const u = x + bx * far,
      v = z + bz * far;
    if (ground(u, v) > level + 1.25 || BLOCKS.some((b) => b.tall && (b.top === undefined || b.top > level+1.25) && (u - b.x) ** 2 + (v - b.z) ** 2 < (b.r + 0.48) ** 2)) return max(0.6, far - 0.2);
  }
  return most;
}

// --- The gate of a game -------------------------------------------------------------------------------------

/** Through the gate, and not only near it. */
export function throughGate(x: number, z: number): Gate | undefined {
  return GATES.find((g) => {
    const far = x * Math.sin(g.turn) - z * Math.cos(g.turn),
      aside = x * Math.cos(g.turn) + z * Math.sin(g.turn);
    return far > RADIUS - 1.9 && Math.abs(aside) < 1.7;
  });
}
/** Out of it again: before the gate, with the back to it. */
export function outside(g: Gate, nth: number): { x: number; z: number; yaw: number } {
  const row = nth % 5;
  const [x, z] = along(g.turn, RADIUS - 4.4 - Math.floor(nth / 5) * 1.15, Math.ceil(row / 2) * (row % 2 ? 1 : -1) * 0.95);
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
  m.setUint8(5, Math.min(255, Math.max(0, Math.round(w.y <= 1.5 ? w.y * 100 : 150 + (w.y - 1.5) * 18))));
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
  if (room > GATES.length) return undefined;
  const [vx, vz] = [m.getInt8(8) / 12, m.getInt8(9) / 12];
  return {
    x,
    z,
    y: m.getUint8(5) <= 150 ? m.getUint8(5) / 100 : 1.5 + (m.getUint8(5) - 150) / 18,
    vy: 0,
    yaw: m.getInt16(6) / 10000,
    vx,
    vz,
    speed: Math.min(RUN, Math.hypot(vx, vz)),
    grounded: m.getUint8(10) === 1,
    room,
  };
}
