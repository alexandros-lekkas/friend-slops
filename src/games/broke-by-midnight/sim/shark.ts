/** The shark before midnight: he gets up and stands over whoever is short, then drags off everybody who cannot pay. */
import type { Game } from './game';
import { route } from './regulars';
import { SHARK } from './room';
import { DAYS, DOWN, DRAG, PROWL, due, riding, type Player, type World } from './world';

const STRIDE = 3, BESIDE = 1.15;
/** Where he stands up, beside his desk. */
export const DOOR = { x: SHARK.x + 1.95, z: SHARK.z + 1.12 };

/** Whoever has the least of those who could not pay now. Money on a table is not lost yet. */
export function shortest(w: World): number {
  const short = w.players.filter((p) => p.here && !p.out && !p.paid && p.cash + riding(w, p.id) < due(w));
  return short.sort((a, b) => a.cash - b.cash)[0]?.id ?? -1;
}

/** One step along the way round the furniture. Gives back what is left to go. */
function step(it: { x: number; z: number }, to: { x: number; z: number }, far: number, w?: World): { yaw: number; left: number } {
  const way = route(it, to, w);
  // The first corner that is not where he stands already, or he never gets out from between two stools.
  let i = 2;
  while (i + 3 < way.length && Math.hypot(way[i] - it.x, way[i + 1] - it.z) < 0.3) i += 2;
  const [x, z] = way.length > 3 ? [way[i], way[i + 1]] : [to.x, to.z];
  const dx = x - it.x, dz = z - it.z, long = Math.hypot(dx, dz);
  if (long > 1e-3) { const go = Math.min(far, long) / long; it.x += dx * go; it.z += dz * go; }
  return { yaw: Math.atan2(dx, dz), left: Math.hypot(to.x - it.x, to.z - it.z) };
}

export function prowl(g: Game, dt: number): void {
  const w = g.world;
  if (w.until - w.clock > PROWL) return;
  if (!w.shark) {
    if (shortest(w) < 0) return;
    w.shark = { ...DOOR, yaw: 0, to: -1 };
    g.events.push({ k: 'prowl' });
  }
  const s = w.shark, was = w.players[s.to];
  // He stays with somebody until they have the money.
  if (!was?.here || was.paid || was.cash + riding(w, was.id) >= due(w)) s.to = shortest(w);
  const to = w.players[s.to] ?? DOOR;
  const far = Math.hypot(to.x - s.x, to.z - s.z);
  if (far < (s.to < 0 ? 0.1 : BESIDE)) { if (s.to >= 0) s.yaw = Math.atan2(to.x - s.x, to.z - s.z); return; }
  s.yaw = step(s, to, STRIDE * dt, w).yaw;
}

/** Who stays when two or more share an evening and everybody still in falls short. */
export function savedByBell(w: World): number {
  if (w.players.length < 2) return -1;
  const inn = w.players.filter((p) => !p.out);
  const amt = due(w);
  if (!inn.length || inn.some((p) => p.paid || p.cash >= amt)) return -1;
  return inn.sort((a, b) => b.cash - a.cash || (b.earned ?? 0) - (a.earned ?? 0) || a.id - b.id)[0].id;
}

/** Midnight. Everybody pays, or loses their seat. No debt survives the bell. True if somebody has to be dragged off. */
export function collect(g: Game): boolean {
  const w = g.world, amt = due(w), save = savedByBell(w);
  let any = false;
  for (const p of w.players) {
    p.owes = 0;
    delete p.perk;
    delete p.saved;
    if (p.out) {
      p.out = 'house';
      p.cash = 0;
      continue;
    }
    p.short = !p.paid && p.cash < amt;
    if (p.id === save) {
      p.short = false;
      p.saved = true;
      continue;
    }
    if (!p.paid && !p.short) pay(g, p);
    if (!p.short) continue;
    p.out = p.returned || w.day === DAYS ? 'house' : 'alley';
    if (p.here) {
      any = true;
      g.events.push({ k: 'dragged', p: p.id, amt: p.cash });
      g.topple(p, SHARK.x - p.x, SHARK.z - p.z, 3);
      p.down = w.clock + DRAG + DOWN;
    }
    p.cash = 0;
  }
  for (const r of w.regulars ?? []) {
    if (r.street) continue;
    r.owes = 0;
    if (!r.out && r.cash >= amt) r.cash -= amt;
    else {
      r.cash = 0;
      r.at = -1;
      r.out = r.out || r.returned || w.day === DAYS ? 'house' : 'alley';
    }
  }
  if (any) w.shark = { ...(w.shark ?? { ...DOOR, yaw: 0 }), to: -1 };
  return any;
}

/** From the pit to the back door: the way he takes, where he lets go, and where he stands while it shuts. */
const WAY = [[10.9, -3.9], [11.9, -8.95], [14, -8.95], [14, -9.4]] as const, ASIDE = { x: 13.95, z: -8.35 };
const LONG = WAY.slice(1).reduce((n, [x, z], i) => n + Math.hypot(x - WAY[i][0], z - WAY[i][1]), 0);
/** Seconds after the grab: off he goes, he throws, and they are in the air for so long. */
export const PULLS = 0.35, THROWS = 2.75, FLIES = 0.5;
/** Seconds since he took hold of them. */
export const hauled = (w: World) => w.clock - (w.until - DRAG);
export const evicted = (w: World) => w.players.filter((q) => q.here && q.short);
/** When each of them flies, pair after pair, and when the door slams behind the last. */
const lets = (i: number) => THROWS + Math.floor(i / 2) * 0.16 + (i % 2) * 0.06;
export const slams = (n: number) => THROWS + 0.7 + Math.floor((n - 1) / 2) * 0.1;
/** He still has this one by the collar. */
export const held = (w: World, id: number) => hauled(w) < lets(evicted(w).findIndex((q) => q.id === id));

/** A place on his way, `far` along it. Before its start the first stretch goes on backwards. */
function point(far: number): [x: number, z: number] {
  let i = 0;
  for (; i < WAY.length - 2; i++) {
    const long = Math.hypot(WAY[i + 1][0] - WAY[i][0], WAY[i + 1][1] - WAY[i][1]);
    if (far < long) break;
    far -= long;
  }
  const [[ax, az], [bx, bz]] = [WAY[i], WAY[i + 1]], long = Math.hypot(bx - ax, bz - az);
  return [ax + (bx - ax) / long * far, az + (bz - az) / long * far];
}
/** The same, `aside` of him. He turns over a metre, so nobody hanging at his side is flung round a corner. */
function along(far: number, aside = 0): { x: number; z: number; yaw: number } {
  const [ax, az] = point(far - 0.55), [bx, bz] = point(far + 0.55), yaw = Math.atan2(bx - ax, bz - az);
  return { x: (ax + bx) / 2 + Math.cos(yaw) * aside, z: (az + bz) / 2 - Math.sin(yaw) * aside, yaw };
}

/** Off they go by the collar, through the kitchen, and out of the back door in an arc. Everything follows from the clock. */
export function drag(g: Game, dt: number): void {
  const w = g.world, t = hauled(w), out = evicted(w);
  const far = Math.max(0, t - PULLS) * LONG / (THROWS - 0.15 - PULLS);
  if (w.shark) {
    const back = Math.min(1, Math.max(0, (t - slams(out.length) + 0.5) / 0.4)), at = along(Math.min(LONG, far));
    Object.assign(w.shark, { x: at.x + (ASIDE.x - at.x) * back, z: at.z + (ASIDE.z - at.z) * back, yaw: at.yaw });
  }
  out.forEach((p, i) => {
    const { x, z } = p, flies = lets(i), row = Math.floor(i / 2);
    const at = along(Math.min(LONG - 0.8, far - 0.8 - row * 1.05), i % 2 ? -0.52 : 0.52);
    // Side by side in two rows, so that nobody gets up inside somebody else.
    const u = Math.min(1, Math.max(0, (t - flies) / FLIES)), to = { x: 14.1 + [0, -0.8, 0.8][i % 3], z: -11.3 - Math.floor(i / 3) * 0.9 };
    const y = 0.5 * (1 - u) + 1.7 * u * (1 - u);
    Object.assign(p, { x: at.x + (to.x - at.x) * u, z: at.z + (to.z - at.z) * u, y: u > 0 && u < 1 ? y : 0, vy: 0 });
    if (u <= 0) p.yaw = at.yaw + Math.PI;
    // The grab itself is a cut, not a sprint through the house.
    [p.vx, p.vz] = t < 0.1 ? [Math.sin(at.yaw), Math.cos(at.yaw)] : [(p.x - x) / dt, (p.z - z) / dt];
  });
}

export function pay(g: Game, p: Player): void {
  const amt = due(g.world);
  p.cash -= amt;
  p.owes = 0;
  p.paid = true;
  g.events.push({ k: 'paid', p: p.id, amt });
}
