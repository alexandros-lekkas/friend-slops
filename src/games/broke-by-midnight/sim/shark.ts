/** The shark before midnight: he gets up and stands over whoever is short, then drags off everybody who cannot pay. */
import type { Game } from './game';
import { route } from './regulars';
import { BACK_DOOR, SHARK } from './room';
import { DAYS, DOWN, DRAG, PROWL, due, riding, type Player, type World } from './world';

const STRIDE = 3, HAUL = 7, BESIDE = 1.15;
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

/** Off they go, through the kitchen to the back door, and he walks ahead. */
export function drag(g: Game, dt: number): void {
  const w = g.world;
  const door = BACK_DOOR;
  if (w.shark) w.shark.yaw = step(w.shark, door, STRIDE * 1.6 * dt).yaw;
  // Side by side in two rows, so that nobody gets up inside somebody else.
  for (const [i, p] of w.players.filter((q) => q.here && q.short).entries()) {
    const { x, z } = p;
    const remaining = Math.max(dt, w.until - w.clock - 0.18);
    const to = { x: door.x - 0.8 + (i % 3) * 0.8, z: door.z + Math.floor(i / 3) * 0.85 };
    const speed = Math.max(HAUL, Math.hypot(to.x - x, to.z - z) / remaining * 1.35);
    if (remaining <= dt) Object.assign(p, to);
    else if (step(p, to, speed * dt).left > 0.1) p.yaw = Math.atan2(p.x - x, p.z - z);
    [p.vx, p.vz] = [(p.x - x) / dt, (p.z - z) / dt];
  }
}

export function pay(g: Game, p: Player): void {
  const amt = due(g.world);
  p.cash -= amt;
  p.owes = 0;
  p.paid = true;
  g.events.push({ k: 'paid', p: p.id, amt });
}
