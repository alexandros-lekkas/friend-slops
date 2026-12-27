/**
 * The other guests: whoever the crew did not pick wanders about, plays a little and gets up when a player wants the seat.
 * Their money is in rivals.ts. A walk is one line in the world, and where they are on it follows from the clock.
 */
import { barriers, BOXES, CRAPS, HALF_X, HALF_Z, JACK, PLACES, ROULETTE, TRACK, type Box, type Kind } from './room';
import { DAY, GUESTS, HOUSE, LIMITS, MOST, PRACTICE, loan, newcomer, type World } from './world';
import { isOpen, mayPlay, type Entry } from './evening';
import type { Game } from './game';

export interface Regular extends Entry {
  look: number;
  /** The way they walk, or the spot where they stand: x, z, x, z... */
  way: number[];
  since: number;
  /** The place they walk to and play at, or -1, and when they get up. */
  at: number;
  seat: number;
  until: number;
  /** On the floor until then. */
  down: number;
  /** How often they made up their mind. Picks what they do next, so the host's luck stays the tables'. */
  turns: number;
  cash: number;
  owes: number;
  /** No more money falls out of their pockets until then, and when they bet next. */
  spilt: number;
  bets?: number;
  /** In a hurry they walk this fast. */
  pace?: number;
  /** A high roller off the street: only here for poker, with their own money, no loan and no place in the ranking. */
  street?: true;
}

/** With one player there are as many people in the room as with six. */
export const REGULARS = 5;
export const STROLL = 1.5;
const HURRY = 4.1;
/** So many sit at the poker table as soon as one player does. */
export const TABLE = 4;
/** House guests kept at poker while the evening runs, so a player who sits is not alone. */
export const COMPANY = 3;
/** With fewer guests than this who could play, a stranger comes in. */
const ENOUGH = 2;
const STREET = { x: 0, z: 14.2 }, EAGER = 5;
/** What a stranger has on them. */
export const roll = (day: number): number => loan(day) * 2;
const DOOR = { x: 0, z: 10.1 };
const WAITING = [[-3.1, 6.48], [5.47, 7.3], [11.6, 2.5], [-8.45, 10.1], [6.8, 8.84]];
/** Spots to stand and look: at the tank, by the sofas, between the tables. */
const SPOTS = [[11.7, -5.42], [6.6, 8.4], [-11.6, 11.7], [12.4, 12.5], [-3.1, 10.3], [9.44, 2.4], [-7.3, 10.5], [2.4, 8.48]];
/** And where the rail is best, with what they look at from there: the wheel, the dice, the cards, the horses. */
export const RAIL: { x: number; z: number; to: { x: number; z: number } }[] = [
  { x: -7.6, z: 2.2, to: ROULETTE }, { x: 2.2, z: 1.8, to: CRAPS }, { x: 2.7, z: -3.8, to: JACK },
  { x: -11.5, z: -3.4, to: TRACK }, { x: -11.5, z: -0.2, to: TRACK },
];
export const IDLE: Kind[] = ['sink', 'shop', 'shark', 'bar', 'liars', 'cups'];
const BAR = PLACES.findIndex((p) => p.kind === 'bar'), POKER = PLACES.findIndex((p) => p.kind === 'poker');
const SOLO = (s: number) => PLACES[s].seats.length === 1;
/** A player this close to a machine may want it. */
const SHY = 3;

const chance = (r: Regular, salt: number): number => {
  let t = Math.imul((r.look + 1) * 7919 + r.turns * 104729 + salt * 1299709, 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

// --- Walking ----------------------------------------------------------------------

const CELL = 0.4, WIDE = Math.ceil((HALF_X * 2) / CELL), DEEP = Math.ceil((HALF_Z * 2) / CELL);
const line = (v: number, half: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v + half) / CELL)));
const cell = (x: number, z: number) => line(x, HALF_X, WIDE) + WIDE * line(z, HALF_Z, DEEP);
const middle = (c: number): [number, number] => [((c % WIDE) + 0.5) * CELL - HALF_X, (Math.floor(c / WIDE) + 0.5) * CELL - HALF_Z];
export const inside = (x: number, z: number, room = 0.3) => BOXES.some((b) => Math.abs(x - b.x) < b.w / 2 + room && Math.abs(z - b.z) < b.d / 2 + room);
const STOOLS = PLACES.flatMap((p) => p.seats);
const FREE = Array.from({ length: WIDE * DEEP }, (_, c) => {
  const [x, z] = middle(c);
  return Math.abs(x) < HALF_X - 0.4 && Math.abs(z) < HALF_Z - 0.4 && !inside(x, z) && !STOOLS.some((s) => Math.hypot(x - s.x, z - s.z) < 0.5);
});
// A closed rope always blocks a cell, even next to a stool. The runs are shared by all
// guests for the entire night. A walk without a world is the shark's way out at midnight.
const closed = new WeakMap<Box[], boolean[]>();
function cordons(w: World) {
  const runs = barriers(w);
  let blocked = closed.get(runs);
  if (!blocked) {
    blocked = FREE.map((_, c) => {
      const [x, z] = middle(c);
      return runs.some(b => Math.abs(x - b.x) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.d / 2 + 0.3);
    });
    closed.set(runs, blocked);
  }
  return blocked;
}
const clear = (blocked: boolean[] | undefined, ax: number, az: number, bx: number, bz: number) => {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.15));
  for (let i = 0; i <= n; i++) {
    const c = cell(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
    if (!FREE[c] || blocked?.[c]) return false;
  }
  return true;
};
const near = (c: number, d: number) => Math.max(Math.abs((c % WIDE) - (d % WIDE)), Math.abs(Math.floor(c / WIDE) - Math.floor(d / WIDE))) <= 2;

/** Round the furniture and between the stools, with as few corners as possible. Empty if there is no way. */
export function route(from: { x: number; z: number }, to: { x: number; z: number }, w?: World): number[] {
  const blocked = w && cordons(w);
  const start = cell(from.x, from.z), goal = cell(to.x, to.z);
  if (blocked?.[goal]) return [];
  const back = new Int16Array(FREE.length).fill(-1), queue = [goal];
  back[goal] = goal;
  for (let i = 0; i < queue.length && back[start] < 0; i++) {
    const c = queue[i];
    for (const n of [c % WIDE ? c - 1 : -1, (c + 1) % WIDE ? c + 1 : -1, c - WIDE, c + WIDE]) {
      if (n < 0 || n >= FREE.length || back[n] >= 0 || (blocked?.[n] && n !== start)) continue;
      // Stools are the only thing in the way at both ends.
      if (!FREE[n] && !((near(n, start) || near(n, goal)) && !inside(...middle(n), 0.05))) continue;
      back[n] = c;
      queue.push(n);
    }
  }
  if (back[start] < 0) return [];
  const points: [number, number][] = [[from.x, from.z]];
  for (let c = start; c !== goal; c = back[c]) points.push(middle(c));
  points.push([to.x, to.z]);
  const way = [...points[0]];
  for (let i = 0; i < points.length - 1;) {
    let j = points.length - 1;
    while (j > i + 1 && !clear(blocked, ...points[i], ...points[j])) j--;
    way.push(...points[j]);
    i = j;
  }
  return way;
}

/** Where somebody is now, and whether they have arrived. */
export function whereabouts(r: Regular, clock: number): { x: number; z: number; yaw: number; speed: number; there: boolean } {
  const { way, pace = STROLL } = r;
  let left = Math.max(0, clock - r.since) * pace, yaw = 0;
  for (let i = 0; i + 3 < way.length; i += 2) {
    const dx = way[i + 2] - way[i], dz = way[i + 3] - way[i + 1], long = Math.hypot(dx, dz);
    if (long > 0.01) yaw = Math.atan2(dx, dz);
    if (left < long) return { x: way[i] + (dx * left) / long, z: way[i + 1] + (dz * left) / long, yaw, speed: pace, there: false };
    left -= long;
  }
  const seat = PLACES[r.at]?.seats[r.seat];
  if (seat) return { ...seat, speed: 0, there: true };
  const x = way.at(-2)!, z = way.at(-1)!;
  const { to } = RAIL.find((s) => s.x === x && s.z === z) ?? {};
  if (to) return { x, z, yaw: Math.atan2(to.x - x, to.z - z), speed: 0, there: true };
  // Standing about, they turn to the middle of the room.
  return { x, z, yaw: Math.atan2(-x, -2 - z), speed: 0, there: true };
}
const lasts = (way: number[], pace = STROLL) => {
  let far = 0;
  for (let i = 0; i + 3 < way.length; i += 2) far += Math.hypot(way[i + 2] - way[i], way[i + 3] - way[i + 1]);
  return far / pace;
};

// --- Making up their mind ---------------------------------------------------------

const players = (w: World) => w.players.filter((p) => p.here);
const sits = (w: World, s: number, seat: number) => w.players.some((p) => p.here && p.at === s && p.seat === seat);
/** Is there enough room here that nobody misses the seat? Machines always leave one of their kind free. */
function roomy(w: World, s: number, self: Regular): boolean {
  const others = w.regulars!.filter((r) => r !== self);
  // At the bar they sit together, and two stools stay free for us.
  if (s === BAR) return PLACES[s].seats.filter((_, i) => !sits(w, s, i) && !others.some((r) => r.at === s && r.seat === i)).length > 2;
  if (others.some((r) => r.at === s)) return false;
  if (!SOLO(s)) return PLACES[s].seats.filter((_, i) => !sits(w, s, i)).length >= 3;
  if (players(w).some((p) => Math.hypot(p.x - PLACES[s].seats[0].x, p.z - PLACES[s].seats[0].z) < SHY)) return false;
  const free = PLACES.filter((p, i) => p.kind === PLACES[s].kind && i !== s && !sits(w, i, 0) && !others.some((r) => r.at === i));
  return !sits(w, s, 0) && free.length >= 1;
}
/** Somebody wants this seat, or may want it in a moment. */
function wanted(w: World, r: Regular): boolean {
  if (r.at < 0) return false;
  return sits(w, r.at, r.seat) || !roomy(w, r.at, r);
}

function walk(w: World, r: Regular, to: { x: number; z: number }, at: number, seat: number, stay: number, pace?: number): boolean {
  const way = route(whereabouts(r, w.clock), to, w);
  if (!way.length) return false;
  Object.assign(r, { way: way.map((v) => Math.round(v * 100) / 100), since: w.clock, at, seat, until: w.clock + lasts(way, pace) + stay, pace });
  return true;
}
/** In a hand of poker, or about to be dealt in. */
const plays = (w: World, r: Regular) => Boolean(w.tables[POKER]?.poker?.hands.some((h) => h.p === -1 - r.look && !h.out));
/** Money for a few hands. */
const flush = (w: World, r: Regular) => r.cash >= LIMITS[Math.max(1, Math.min(w.day, LIMITS.length)) - 1] / 4;
/** Guests keep the poker table while the evening runs, come for a player who sits, leave a stool for every person, and never take the last one. */
function poker(w: World): void {
  const ours = w.players.filter((p) => p.here && p.at === POKER).length, bets = w.phase === 'day' || w.phase === 'lobby';
  const open = bets && w.regulars!.some((r) => !r.street && mayPlay(w, r, PLACES[POKER]));
  // One comes even to a full table when my friends only watch.
  const alone = w.tables[POKER].poker?.in.length === 1 ? 1 : 0;
  const room = Math.max(0, PLACES[POKER].seats.length - players(w).length);
  const company = Math.max(2, ours ? Math.max(alone, TABLE - ours) : COMPANY);
  const there = w.regulars!.filter((r) => r.at === POKER && !r.street), wish = open ? Math.min(room, company) : 0;
  let more = wish - there.filter((r) => flush(w, r)).length;
  // Whoever is too many or has nothing left finishes the hand and goes for a drink.
  for (const r of there) if (!plays(w, r) && (sits(w, POKER, r.seat) || more < 0 || !flush(w, r) || !open)) {
    if (flush(w, r)) more++;
    r.turns++;
    if (!drink(w, r)) stand(w, r);
  } else r.until = w.clock + 90;
  const { x, z } = PLACES[POKER], far = (r: Regular) => { const q = whereabouts(r, w.clock); return Math.hypot(q.x - x, q.z - z); };
  for (const r of w.regulars!.filter((q) => !q.street && mayPlay(w, q, PLACES[POKER]) && q.at !== POKER && w.clock >= q.down && flush(w, q)).sort((a, b) => far(a) - far(b))) {
    if (more <= 0) break;
    // The first ones run: somebody may sit down as soon as the doors open.
    if (join(w, r, there.length < ENOUGH ? EAGER : HURRY)) more--;
  }
}
/** To a free stool at the poker table, if one stays free. */
function join(w: World, r: Regular, pace: number): boolean {
  const seats = PLACES[POKER].seats.map((_, i) => i).filter((i) => !sits(w, POKER, i) && !w.regulars!.some((o) => o.at === POKER && o.seat === i));
  // Fill the far arc first so even one player looks across at company.
  const host = w.players.find((p) => p.here && p.at === POKER);
  const across = (i: number) => Math.abs((i - (host?.seat ?? 0) + 8) % 8 - 4);
  const seat = seats.sort((a, b) => across(a) - across(b))[0];
  if (seats.length < 2 || !walk(w, r, PLACES[POKER].seats[seat], POKER, seat, 90, pace)) return false;
  r.turns++;
  return true;
}

/** From the night poker opens strangers come in off the street: one at a time, only as many as a person lacks to play with, and never into a full room. */
function strangers(w: World): void {
  const all = w.regulars!, here = players(w), on = w.phase === 'day' && isOpen(w, 'salon');
  const able = all.filter((r) => !r.street && !r.out && flush(w, r)).length;
  // Friends are company too, but once somebody asks for cards only those who play with them are.
  const asked = here.filter((p) => p.at === POKER && w.tables[POKER].poker?.in.includes(p.id)).length;
  const friends = Math.max(0, (asked || here.filter((p) => !p.out && p.cash > 0).length) - 1);
  let need = on ? ENOUGH - able - friends : 0;
  w.regulars = all.filter((r) => {
    if (!r.street || plays(w, r)) { if (r.street) need--; return true; }
    if (flush(w, r) && need > 0 && !(r.at === POKER && sits(w, POKER, r.seat))) {
      need--;
      if (r.at === POKER || w.clock < r.down || join(w, r, EAGER)) return true;
    }
    if (w.clock < r.down) return true;
    // Out by the way they came, and gone.
    if (r.way.at(-2) === STREET.x && r.way.at(-1) === STREET.z) return !whereabouts(r, w.clock).there;
    return walk(w, r, STREET, -1, 0, 0, HURRY);
  });
  if (need <= 0 || here.length + w.regulars.length >= MOST || w.regulars.some((r) => r.street && r.at === POKER && !whereabouts(r, w.clock).there)) return;
  const free = GUESTS.map((_, look) => look).filter((look) => !all.some((r) => r.look === look) && !here.some((p) => p.look === look)).slice(-4);
  // Nothing falls out of their pockets, so knocking strangers over earns nobody a living.
  const r: Regular = { look: free[Math.floor(w.clock) % free.length], street: true, way: [STREET.x, STREET.z], since: w.clock, at: -1, seat: 0, until: 0, down: 0, turns: 0, spilt: 1e9, cash: roll(w.day), owes: 0 };
  if (join(w, r, EAGER)) w.regulars.push(r);
}

function drink(w: World, r: Regular): boolean {
  if (BAR < 0 || r.at === BAR || !roomy(w, BAR, r)) return false;
  const free = PLACES[BAR].seats.map((_, i) => i).filter((i) => !sits(w, BAR, i) && !w.regulars!.some((o) => o !== r && o.at === BAR && o.seat === i));
  const seat = free[Math.floor(chance(r, 6) * free.length)];
  return walk(w, r, PLACES[BAR].seats[seat], BAR, seat, 20 + chance(r, 4) * 20);
}
function stand(w: World, r: Regular): void {
  const rail = RAIL.filter((s) => isOpen(w, s.to === TRACK ? 'races' : 'pit') && !w.regulars!.some((o) => o !== r && o.at < 0 && o.way.at(-2) === s.x && o.way.at(-1) === s.z));
  if (rail.length && chance(r, 10) < 0.7 && walk(w, r, rail[Math.floor(chance(r, 11) * rail.length)], -1, 0, 6 + chance(r, 6) * 6)) return;
  const [x, z] = SPOTS[Math.floor(chance(r, 5) * SPOTS.length)];
  if (!walk(w, r, { x, z }, -1, 0, 3 + chance(r, 6) * 4)) Object.assign(r, { way: [DOOR.x, DOOR.z], since: w.clock, at: -1, until: w.clock + 2 });
}
function decide(w: World, r: Regular): void {
  const rests = r.at >= 0;
  r.turns++;
  // After a game they stretch their legs now and then.
  if (!rests || chance(r, 1) < 0.65) {
    const games = PLACES.map((_, s) => s).filter((s) => s !== r.at && mayPlay(w, r, PLACES[s]) && !IDLE.includes(PLACES[s].kind) && roomy(w, s, r));
    const s = games[Math.floor(chance(r, 2) * games.length)];
    if (s !== undefined) {
      const seats = PLACES[s].seats.map((_, i) => i).filter((i) => !sits(w, s, i));
      const seat = seats[Math.floor(chance(r, 3) * seats.length)];
      if (walk(w, r, PLACES[s].seats[seat], s, seat, 16 + chance(r, 4) * 16)) return;
    }
  }
  if (chance(r, 5) >= 0.5 || !drink(w, r)) stand(w, r);
}

/** A seat changes hands in one act, even between two of the house guests’ turns. */
export function makeRoom(w: World, s: number, seat: number): void {
  const guest = w.regulars?.find((r) => r.at === s && r.seat === seat);
  if (guest) stand(w, guest);
}

/** Runs on the host a few times a second. */
export function regulars(g: Game): void {
  const w = g.world;
  const list = (w.regulars ??= []);
  const worn = new Set(players(w).map((p) => p.look));
  const most = Math.max(0, Math.min(REGULARS, HOUSE - players(w).length));
  // A late arrival can take a guest’s look, but a live hand still needs its owner to act and collect.
  const playing = new Set(w.tables[POKER].poker?.hands.filter((h) => h.p < 0 && !h.out && h.won === undefined).map((h) => -1 - h.p));
  let free = most - list.filter((r) => !r.street && playing.has(r.look)).length;
  const house = list.filter((r) => !r.street && (playing.has(r.look) || (!worn.has(r.look) && free-- > 0)));
  let space = MOST - players(w).length - house.length;
  w.regulars = [...house, ...list.filter((r) => r.street && (playing.has(r.look) || (!worn.has(r.look) && space-- > 0)))];
  for (let look = HOUSE - 1, n = house.length; look >= 0 && n < most; look--) {
    if (worn.has(look) || w.regulars.some((r) => r.look === look)) continue;
    w.regulars.push({ look, way: [...WAITING[n]], since: w.clock, at: -1, seat: 0, until: w.clock + n * 2.5, down: 0, turns: 0, spilt: 0, ...newcomer(w) });
    n++;
  }
  if (w.phase === 'lobby') for (const r of w.regulars) if (r.cash < PRACTICE / 4 && !plays(w, r)) r.cash = PRACTICE;
  poker(w);
  strangers(w);
  if (!w.demo && w.phase === 'day' && w.day === 1 && w.until - w.clock < DAY - 5) demonstrate(g);
  for (const r of w.regulars) {
    if (r.out || r.street) continue;
    if (r.at >= 0 && !mayPlay(w, r, PLACES[r.at])) stand(w, r);
    if (w.clock < r.down || r.at === POKER) continue;
    if (w.clock >= r.until || wanted(w, r)) decide(w, r);
    else if (PLACES[r.at]?.kind === 'slots' && whereabouts(r, w.clock).there) spin(g, r);
  }
}
/** They pull the lever of a slot machine. What they win is in rivals.ts, and a machine that a player sat down at is left alone. */
function spin(g: Game, r: Regular): void {
  const w = g.world, t = w.tables[r.at];
  if (t.phase !== 'open' || (w.phase !== 'day' && w.phase !== 'lobby') || w.clock > r.until - 4 || (w.clock - t.since < 4 && t.last)) return;
  r.turns++;
  t.result = [7, 8, 9].map((n) => Math.floor(chance(r, n) * 6));
  g.go(t, 'run', 2.3);
}

/** A shove finds a guest if it finds nobody else. */
export function bump(w: World, p: { x: number; z: number; yaw: number }, self?: Regular): Regular | undefined {
  for (const r of w.regulars ?? []) {
    if (r === self || r.out) continue;
    const at = whereabouts(r, w.clock);
    const dx = at.x - p.x, dz = at.z - p.z, far = Math.hypot(dx, dz) || 1;
    if ((r.down && w.clock < r.down + 2) || far > 1.9 || (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / far < 0.6) continue;
    let push = 1.1;
    while (push > 0 && inside(at.x + (dx / far) * push, at.z + (dz / far) * push)) push -= 0.2;
    push = Math.max(0, push);
    const to = [Math.max(0.4 - HALF_X, Math.min(HALF_X - 0.4, at.x + (dx / far) * push)), Math.max(0.4 - HALF_Z, Math.min(HALF_Z - 0.4, at.z + (dz / far) * push))];
    Object.assign(r, { way: [at.x, at.z, ...to], since: w.clock - 0.2, at: -1, down: w.clock + 1.5, until: w.clock + 2.6 });
    return r;
  }
  return undefined;
}

/** One harmless example before the room gets busy. Never interrupt a player's hand or spill their chips. */
function demonstrate(g: Game) {
  const w = g.world, guest = w.regulars?.[0];
  if (!guest || w.clock < guest.down) return;
  const from = whereabouts(guest, w.clock);
  const target = w.players.find((p) => p.here && p.at < 0 && !p.out && w.clock > p.down + 2);
  const friend = w.regulars?.[1];
  const to = target ?? (friend && whereabouts(friend, w.clock));
  if (!to) return;
  const dx = to.x - from.x, dz = to.z - from.z;
  if (Math.hypot(dx, dz) > 1.8) {
    if (guest.at >= 0 || from.there) walk(w, guest, to, -1, 0, 1, HURRY);
    return;
  }
  if (target) g.topple(target, dx, dz, 6);
  else if (!bump(w, { ...from, yaw: Math.atan2(dx, dz) }, guest)) return;
  w.demo = true;
  g.events.push({ k: 'shove', p: -1 - guest.look, hit: target?.id ?? -1, r: target ? undefined : friend?.look });
}
