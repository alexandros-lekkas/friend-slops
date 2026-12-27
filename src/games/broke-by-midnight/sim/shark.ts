/** The shark before midnight: he gets up and stands over whoever is short, then drags off everybody who cannot pay. */
import type { Game } from './game';
import { route } from './regulars';
import { SHARK } from './room';
import { DOWN, DRAG, PROWL, due, riding, type Player, type World } from './world';

const STRIDE = 3, HAUL = 7, BESIDE = 1.15;
/** Where he stands up, beside his desk. */
export const DOOR = { x: SHARK.x + 2.1, z: SHARK.z + 0.3 };

/** Whoever has the least of those who could not pay now. Money on a table is not lost yet. */
export function shortest(w: World): number {
  const short = w.players.filter((p) => p.here && !p.paid && p.cash + riding(w, p.id) < due(w));
  return short.sort((a, b) => a.cash - b.cash)[0]?.id ?? -1;
}

/** One step along the way round the furniture. Gives back what is left to go. */
function step(it: { x: number; z: number }, to: { x: number; z: number }, far: number): { yaw: number; left: number } {
  const way = route(it, to);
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
  s.yaw = step(s, to, STRIDE * dt).yaw;
}

/** Midnight. Everybody pays, or loses what they have and still owes it. True if somebody has to be dragged off. */
export function collect(g: Game): boolean {
  const w = g.world, amt = due(w);
  let any = false;
  for (const p of w.players) {
    p.short = !p.paid && p.cash < amt;
    if (!p.paid && !p.short) pay(g, p);
    if (!p.short) continue;
    if (p.here) {
      any = true;
      g.events.push({ k: 'dragged', p: p.id, amt: p.cash });
      g.topple(p, SHARK.x - p.x, SHARK.z - p.z, 3);
      p.down = w.clock + DRAG + DOWN;
    }
    p.cash = 0;
  }
  for (const r of w.regulars ?? []) {
    if (r.cash >= amt) { r.cash -= amt; r.owes -= amt; }
    else r.cash = 0;
  }
  if (any) w.shark = { ...(w.shark ?? { ...DOOR, yaw: 0 }), to: -1 };
  return any;
}

/** Off they go, over the carpet to the tank, and he walks ahead. */
export function drag(g: Game, dt: number): void {
  const w = g.world;
  if (w.shark) w.shark.yaw = step(w.shark, DOOR, STRIDE * 1.6 * dt).yaw;
  // Side by side in two rows, so that nobody gets up inside somebody else.
  for (const [i, p] of w.players.filter((q) => q.here && q.short).entries()) {
    const { x, z } = p;
    if (step(p, { x: DOOR.x - 0.6 + (i % 3) * 0.8, z: DOOR.z + 1.4 + Math.floor(i / 3) * 1.1 }, HAUL * dt).left > 0.1) p.yaw = Math.atan2(p.x - x, p.z - z);
    [p.vx, p.vz] = [(p.x - x) / dt, (p.z - z) / dt];
  }
}

export function pay(g: Game, p: Player): void {
  const amt = due(g.world);
  p.cash -= amt;
  p.owes -= amt;
  p.paid = true;
  g.events.push({ k: 'paid', p: p.id, amt });
}
