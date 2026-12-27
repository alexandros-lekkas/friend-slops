/** The moving light, and some nights the envelopes. */
import { canLight, isOpen, mayPlay } from './evening';
import { PARCEL, PARCEL_GAP, SPOT, share, twist, type Player } from './world';
import { BOXES, PLACES, SHARK } from './room';
import type { Game } from './game';

/** Tables the light visits: those with room for everybody. At poker you win from each other, not from the house. */
export const SPOTS = PLACES.flatMap((p, s) => (p.seats.length === 6 && canLight(p.kind) ? [s] : []));
/** Envelopes turn up behind a chair far from the shark. */
export const DROPS = PLACES.flatMap((p) => p.seats.slice(0, 1).map(({ x, z, yaw }) => ({ area: p.area, x: x - Math.sin(yaw) * 0.9, z: z - Math.cos(yaw) * 0.9 })))
  .filter(({ x, z }) => Math.hypot(x - SHARK.x, z - SHARK.z) > 14 &&
    !BOXES.some(b => Math.abs(x - b.x) < b.w / 2 + 0.33 && Math.abs(z - b.z) < b.d / 2 + 0.33));
export const REACH = 1;
export const DELIVER = 3;

export function tonight(g: Game): void {
  light(g);
  if (twist(g.world) === 'parcel') carry(g);
}

function light(g: Game): void {
  const w = g.world, n = w.tonight;
  if (w.clock < n.spotUntil) return;
  // It lets a round finish, but not a queue of rounds.
  const t = w.tables[n.spot];
  if (t?.bets.some((b) => b.pay === undefined) && w.clock < n.spotUntil + 20) return;
  const others = SPOTS.filter((s) => s !== n.spot && mayPlay(w, {}, PLACES[s]));
  if (!others.length) return;
  n.spot = others[Math.floor(g.luck() * others.length)];
  n.spotUntil = w.clock + SPOT;
  g.events.push({ k: 'spot', s: n.spot });
}

function carry(g: Game): void {
  const w = g.world, n = w.tonight;
  if (!n.parcel) {
    if (!n.parcelAt) n.parcelAt = w.clock + PARCEL_GAP / 2;
    if (w.clock < n.parcelAt) return;
    const places = DROPS.filter((q) => q.area !== 'alley' && isOpen(w, q.area));
    if (!places.length) return;
    const { x, z } = places[Math.floor(g.luck() * places.length)];
    n.parcel = { x, z, by: -1 };
    g.events.push({ k: 'parcel' });
  }
  const it = n.parcel;
  if (it.by < 0) {
    const p = w.players.find((q) => !q.out && q.here && q.at < 0 && w.clock >= q.down && Math.hypot(q.x - it.x, q.z - it.z) < REACH);
    if (!p) return;
    it.by = p.id;
    g.events.push({ k: 'take', p: p.id });
  }
  const p = w.players[it.by];
  if (!p?.here || p.at >= 0) return drop(g, p);
  it.x = p.x;
  it.z = p.z;
  if (Math.hypot(p.x - SHARK.x, p.z - SHARK.z) > DELIVER) return;
  const amt = share(w.day, PARCEL);
  const before = p.cash;
  p.cash += amt;
  if (p.cash > before) p.earned = w.clock;
  delete n.parcel;
  n.parcelAt = w.clock + PARCEL_GAP;
  g.events.push({ k: 'tip', p: p.id, s: PLACES.findIndex((q) => q.kind === 'shark'), amt });
}

/** Whoever falls, sits or leaves lets go of the envelope. */
export function drop(g: Game, p: Player): void {
  const it = g.world.tonight.parcel;
  if (!it || it.by !== p.id) return;
  it.by = -1;
  g.events.push({ k: 'drop', p: p.id });
}
