import { visible as diceFor } from '../games/liars/rules';
import { PERKS, buyIn, inAlley, mayPlay, stake } from './evening';
import { offer, spin, startSpin } from './final';
/** The rules. No drawing, no network, no real clock: tests play whole games with it. */
import { arrival, barriers, PLACES } from './room';
import type { Body, Input, Rules } from '../../party/types';
import { TICK, move } from './move';
import { finishPlate, startPlate } from '../games/sink/rules';
import * as rules from '../games/rules';
import type { Luck, TableRules } from '../games/types';
import { balls, placeBalls, type Balls } from '../games/cups/rules';
import { callOff } from '../games/poker/rules';
import { payRound, type Due } from './settle';
import { drop, tonight } from './tonight';
import { bump, makeRoom, regulars, roll, whereabouts } from './regulars';
import { rivals } from './rivals';
import { pickUp, spill, sweep } from './floor';
import { collect, drag, prowl } from './shark';
import { DAY, DAYS, DOWN, DRAG, GOLDEN, ITEMS, LEAST, MOST, NIGHT, NO_LIMIT, pileFor, PRACTICE, freshNight, freshStock, freshTable, freshWorld,
  standings, most, newcomer, riding, safe, worth, type Act, type Bet, type Event, type Player, type Table, type World } from './world';

/** On foot, for the host and for a guest's own browser alike: nobody walks through anybody. */
export function walk(w: World, p: Body, me: Player, input: Input): void {
  const down = w.clock < me.down;
  if (!down) {
    const from = (q: { x: number; z: number }, turn: number) => {
      const dx = p.x - q.x, dz = p.z - q.z, far = Math.hypot(dx, dz);
      if (far >= ROOM) return;
      // Softly, so that a crowd gives way and nobody is ever stuck.
      const push = (ROOM - far) * 0.4;
      p.x += (far > 0.01 ? dx / far : Math.sin(turn)) * push;
      p.z += (far > 0.01 ? dz / far : Math.cos(turn)) * push;
    };
    for (const q of w.players) if (q.id !== me.id && q.here && q.at < 0 && w.clock >= q.down && Math.abs(q.y - p.y) < 1) from(q, me.id);
    if (p.y < 1) for (const r of w.regulars ?? []) if (w.clock >= r.down && r.at < 0) from(whereabouts(r, w.clock), me.id);
    if (p.y < 1 && w.shark) from(w.shark, me.id);
  }
  // A new prediction starts at the last acknowledged press, including any jump buffered in the air.
  if (p !== me && p.jumpHeld === undefined) { p.jumpHeld = me.jumpHeld; p.buffer = me.buffer; }
  move(p, input, down, me.coffee ? 1.45 : 1, TICK, barriers(w));
}
/** How close two people get. */
const ROOM = 0.62;

/** Slots available to new friends. A seat carrying an unsettled bet belongs to its old owner. */
export function openSeats(w: World): number[] {
  const vacant = Array.from({ length: MOST - w.players.length }, (_, i) => w.players.length + i);
  for (const p of w.players) {
    if (!p.here && !w.tables.some(t => t.bets.some(b => b.p === p.id && b.pay === undefined) || t.poker?.hands.some(h => h.p === p.id))) vacant.push(p.id);
  }
  return vacant;
}

/** All the host knows beside the world. */
interface Secrets {
  cool: [number, number][];
  goldenAt: number;
  /** A bet by its place on its table, as it is the same thing there. */
  due: [table: number, bet: number | Bet][];
  shoes: { land: number; from: number; hit: number }[];
  balls: Balls;
}

export class Game {
  events: Event[] = [];
  private cool = new Map<number, number>();
  /** Golden hour comes once a day. Only the host knows when. */
  private goldenAt = 0;
  /** Bets that ended in this act or tick. They are paid together, because extras go by the whole round. */
  private due: Due[] = [];
  /** Shoes in the air. */
  private shoes: { land: number; from: number; hit: number }[] = [];

  constructor(readonly world: World = freshWorld(), readonly luck: Luck = Math.random) {
    if (world.phase === 'day') this.planGolden();
  }

  // --- Another host -----------------------------------------------------------------

  /** Luck is not in it: nobody has thrown it yet, and the next host throws their own. */
  save(): Secrets {
    const { tables } = this.world;
    const due = this.due.map(({ s, bet }): Secrets['due'][number] => {
      const at = tables[s].bets.indexOf(bet);
      return [s, at < 0 ? bet : at];
    });
    return { cool: [...this.cool], goldenAt: this.goldenAt, due, shoes: this.shoes, balls: balls(this.world) };
  }

  /** `more` as `save` gave it. Without it this is what one guest was shown: a hand with cards nobody knows is off, and its
   *  stakes go back. Liar's dice and the cups see to that themselves, and golden hour is planned anew (`planGolden`). */
  static load(world: World, more?: Secrets, luck?: Luck): Game {
    const g = new Game(world, luck);
    if (more) {
      g.cool = new Map(more.cool);
      g.goldenAt = more.goldenAt;
      g.due = more.due.map(([s, bet]) => ({ s, bet: typeof bet === 'number' ? world.tables[s].bets[bet] : bet }));
      g.shoes = more.shoes;
      placeBalls(world, more.balls);
    } else for (const t of world.tables) callOff(g, t);
    return g;
  }

  // --- People ---------------------------------------------------------------------

  join(name: string, look: number, slot?: number): number {
    const { players } = this.world;
    const vacant = openSeats(this.world);
    const id = slot ?? vacant[0];
    if (id === undefined || id > players.length || !vacant.includes(id)) return -1;
    if (players[id]) {
      // A replacement is not the previous occupant. Loose chips may still be picked up.
      for (const c of this.world.chips) if (c.of === id) c.of = -1;
      for (const q of players) if (q.backing === id) delete q.backing;
      if (this.world.final) delete this.world.final.bets[id];
      this.shoes = this.shoes.filter((s) => s.from !== id && s.hit !== id);
    }
    this.cool.delete(id);
    const p: Player = {
      id, name, look, here: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, pitch: 0,
      at: -1, seat: 0, down: 0, spilt: 0, coffee: false, shoe: 1, glove: 0, rope: 0, today: 0, from: 0, scrub: 0, ...newcomer(this.world),
    };
    if (this.world.phase !== 'lobby') p.welcomed = true;
    p.from = worth(p);
    players[id] = p;
    this.place(p);
    return id;
  }

  back(id: number): boolean {
    const p = this.world.players[id];
    if (!p || p.here || this.world.players.filter((q) => q.here).length >= MOST) return false;
    p.here = true;
    this.place(p);
    return true;
  }

  leave(id: number): void {
    const p = this.world.players[id];
    if (!p) return;
    this.stand(p);
    drop(this, p);
    p.here = false;
    this.payOut();
  }

  private place(p: Player): void {
    Object.assign(p, { ...arrival(p.id, inAlley(p)), y: 0, vx: 0, vy: 0, vz: 0, at: -1, down: 0 });
  }

  drive(id: number, input: Input): void {
    const p = this.world.players[id];
    if (!p?.here || (this.world.dragging && p.short)) return;
    if (p.at >= 0) {
      p.yaw = input.yaw;
      p.pitch = input.pitch;
      return;
    }
    walk(this.world, p, p, input);
  }

  // --- What people do ---------------------------------------------------------------

  act(id: number, a: Act): void {
    this.take(id, a);
    this.payOut();
    if (this.world.players[id]) this.reenter(this.world.players[id]);
  }

  private take(id: number, a: Act): void {
    const w = this.world;
    const p = w.players[id];
    if (!p?.here || !a || typeof a.k !== 'string') return;
    if (a.k === 'leave') return this.stand(p);
    if (a.k === 'perk') {
      if (w.phase === 'night' && !p.out && !p.perk && typeof a.perk === 'string' && Object.hasOwn(PERKS, a.perk)) p.perk = a.perk;
      return;
    }
    if (a.k === 'support') {
      if (p.out === 'house' && !w.dragging && (w.phase === 'night' || w.phase === 'day' || (w.phase === 'final' && w.final?.result === undefined))
        && Number.isInteger(a.p) && standings(w).some((q) => q.p === a.p && !q.out)) p.backing = a.p;
      return;
    }
    if (a.k === 'final') return offer(w, p, a.amt, a.pick);
    if (a.k === 'ready') {
      if (w.phase !== 'night' || p.ready) return;
      p.ready = true;
      this.events.push({ k: 'ready', p: id });
      return;
    }
    // The shark can leave the host down when the last night ends. A new match resets everyone.
    if (a.k === 'start') {
      if (w.phase === 'lobby' || w.phase === 'over') this.morning(1);
      return;
    }
    if (w.clock < p.down) return;
    if (w.phase === 'night' || w.phase === 'over' || w.phase === 'final' || w.dragging) return;
    // Finish hands already in play. Nobody changes seats or knocks another player off after the bell.
    if (w.phase === 'last' && (w.clock - w.until >= 5 || a.k === 'sit' || a.k === 'throw' || a.k === 'shove')) return;
    if (p.out === 'house' && a.k !== 'throw') return;
    if (inAlley(p) && (a.k === 'shove' || a.k === 'throw')) return;
    if (a.k === 'shove') return this.shove(p);
    if (a.k === 'throw') return this.throwShoe(p);
    if (a.k === 'scrub' && p.at < 0) return startPlate(w, p);
    if (a.k === 'sit') return this.sit(p, a.s);
    const kind = PLACES[p.at]?.kind;
    if (!kind) return;
    const rule = rules[kind], t = w.tables[p.at];
    if (a.k === 'bet') return this.bet(rule, p, a.amt, a.pick);
    const bet = t.bets.find((b) => b.p === id);
    rule.act?.(this, t, p, a, bet?.pay === undefined ? bet : undefined);
  }

  private sit(p: Player, s: number): void {
    if (!Number.isInteger(s)) return;
    const place = PLACES[s];
    if (!place || p.at >= 0 || !mayPlay(this.world, p, place)) return;
    const taken = new Set(this.world.players.filter((q) => q.here && q.at === s).map((q) => q.seat));
    // A house guest playing a live hand keeps their place until it ends.
    for (const h of this.world.tables[s].poker?.hands ?? []) if (h.p < 0 && !h.out && h.won === undefined) taken.add(h.seat);
    for (const h of this.world.tables[s].liars?.hands ?? []) if (h.p !== p.id) taken.add(h.seat);
    let best = -1, near = 5;
    place.seats.forEach((seat, i) => {
      // A guest's stool is the last choice, but they do give it up.
      const guest = this.world.regulars?.some((r) => r.at === s && r.seat === i);
      const far = Math.hypot(seat.x - p.x, seat.z - p.z) + (guest ? 1.5 : 0);
      if (!taken.has(i) && far < near) [best, near] = [i, far];
    });
    if (best < 0) return;
    makeRoom(this.world, s, best);
    delete p.plateAt;
    this.seat(p, s, best);
    if (this.world.phase === 'day') p.sat = true;
  }

  private seat(p: Player, s: number, n: number): void {
    drop(this, p);
    const { x, z, yaw } = PLACES[s].seats[n];
    Object.assign(p, { at: s, seat: n, x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw });
  }

  private stand(p: Player): void {
    if (p.at < 0) return;
    const s = p.at, t = this.world.tables[s], rule = rules[PLACES[s].kind];
    rule.leave?.(this, t, s);
    const seat = PLACES[s].seats[p.seat];
    p.at = -1;
    if (t.phase === 'count' && t.bets.length) this.countdown(rule, t, s);
    p.x = seat.x - Math.sin(seat.yaw) * 0.35;
    p.z = seat.z - Math.cos(seat.yaw) * 0.35;
  }

  private ready(id: number, wait: number): boolean {
    if ((this.cool.get(id) ?? -9) > this.world.clock) return false;
    this.cool.set(id, this.world.clock + wait);
    return true;
  }

  private inFront(p: Player, reach: number, wide: number): Player | undefined {
    let best: Player | undefined, near = reach;
    for (const q of this.world.players) {
      if (q === p || inAlley(q) || !q.here || safe(this.world, q) || Math.abs(q.y - p.y) > 1.6) continue;
      const dx = q.x - p.x, dz = q.z - p.z;
      const far = Math.hypot(dx, dz);
      if (far > near || (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (far || 1) < wide) continue;
      [best, near] = [q, far];
    }
    return best;
  }

  topple(q: Player, dx: number, dz: number, force: number): void {
    const far = Math.hypot(dx, dz) || 1;
    if (q.at >= 0) this.stand(q);
    drop(this, q);
    q.vx = (dx / far) * force;
    q.vz = (dz / far) * force;
    q.vy = force > 12 ? 6.5 : 3;
    q.y += 0.02;
    q.down = this.world.clock + DOWN;
  }

  /** p knocks q over, unless q has a rope up. */
  private hit(p: Player, q: Player, force: number): void {
    if (q.rope > 0) {
      q.rope--;
      this.fall(p, p.x - q.x, p.z - q.z, force);
      this.events.push({ k: 'bounce', p: q.id, hit: p.id });
    } else this.fall(q, q.x - p.x, q.z - p.z, force);
  }
  /** Knocked over by somebody: money falls out as well. */
  private fall(q: Player, dx: number, dz: number, force: number): void {
    this.topple(q, dx, dz, force);
    spill(this, q, q.id, q.x, q.z);
  }

  private shove(p: Player): void {
    if (p.at >= 0 || !this.ready(p.id, 0.8)) return;
    const q = this.inFront(p, 1.9, 0.6);
    const glove = Boolean(q && p.glove > 0);
    if (!q) {
      const r = bump(this.world, p);
      this.events.push({ k: 'shove', p: p.id, hit: -1, ...(r && { r: r.look }) });
      if (r) spill(this, r, -1, r.way[0], r.way[1]);
      return;
    }
    this.events.push({ k: 'shove', p: p.id, hit: q.id, ...(glove && { glove }) });
    if (glove) p.glove--;
    this.hit(p, q, glove ? 24 : 9);
  }

  private throwShoe(p: Player): void {
    if (p.at >= 0 || p.shoe < 1 || !this.ready(p.id, 0.8)) return;
    p.shoe--;
    if (p.out) p.shoeAt = this.world.clock + 8;
    const q = this.inFront(p, 14, 0.985);
    if (!q) return void this.events.push({ k: 'throw', p: p.id, hit: -1 });
    const land = this.world.clock + Math.max(0.15, Math.hypot(q.x - p.x, q.z - p.z) / 14);
    this.shoes.push({ land, from: p.id, hit: q.id });
    this.events.push({ k: 'throw', p: p.id, hit: q.id, land });
  }

  private landShoes(): void {
    const { players, clock } = this.world;
    const landed = this.shoes.filter((s) => clock >= s.land);
    if (!landed.length) return;
    this.shoes = this.shoes.filter((s) => clock < s.land);
    for (const { from, hit } of landed) {
      const p = players[from], q = players[hit];
      if (p?.here && q?.here && !safe(this.world, q)) this.hit(p, q, 6);
    }
  }

  // --- Betting ----------------------------------------------------------------------

  private bet(rule: TableRules, p: Player, amt: number, choice: number): void {
    const w = this.world, t = w.tables[p.at];
    if (w.phase !== 'day' && w.phase !== 'lobby') return;
    // Too much is refused and never cut: nobody should bet something else than they chose.
    if (!Number.isSafeInteger(amt) || amt < Math.min(LEAST, p.cash) || amt < 1 || amt > most(w, p.at, p.id) || !Number.isInteger(choice)) return;
    if (rule.maxPick === undefined || choice < 0 || choice > rule.maxPick || rule.valid?.(t, choice) === false) return;
    if (rule.bet) return rule.bet(this, t, p, amt, choice);
    if (t.phase !== 'open' && t.phase !== 'count') return;
    const mine = t.bets.filter((b) => b.p === p.id);
    const same = mine.find((b) => b.pick === choice);
    if (!rule.multiple && mine.length) return;
    if (!same && mine.length >= 8) return;
    p.cash -= amt;
    if (same) same.amt += amt;
    else t.bets.push({ p: p.id, amt, pick: choice });
    this.events.push({ k: 'bet', p: p.id, s: p.at, amt });
    if (t.phase === 'open') rule.first?.(this, t, p);
    this.countdown(rule, t, p.at);
  }

  countdown(rule: TableRules, t: Table, s: number): void {
    if (!rule.count) return;
    const [full, short] = rule.count;
    if (t.phase === 'open') this.go(t, 'count', full);
    if (t.phase === 'count' && !this.waiting(t, s)) t.until = Math.min(t.until, this.world.clock + short);
  }

  waiting(t: Table, s: number): boolean {
    // Nobody waits for somebody without money.
    return this.world.players.some((q) => q.here && q.at === s && q.cash > 0 && !t.bets.some((b) => b.p === q.id));
  }

  go(t: Table, phase: Table['phase'], seconds: number): void {
    t.phase = phase;
    t.since = this.world.clock;
    t.until = this.world.clock + seconds;
  }

  settle(s: number, bet: Bet, times: number): void {
    if (bet.pay !== undefined) return;
    bet.pay = Math.floor(bet.amt * times + 1e-6);
    this.due.push({ s, bet });
  }

  private payOut(): void {
    while (this.due.length) {
      const { s } = this.due[0];
      const rule = rules[PLACES[s].kind];
      // Tables with their own way of taking bets run many small rounds at once.
      const now = rule.bet ? [this.due[0]] : this.due.filter((d) => d.s === s);
      this.due = this.due.filter((d) => !now.includes(d));
      this.events.push(...payRound(this.world, s, now));
    }
  }

  private runTable(s: number): void {
    const w = this.world;
    const t = w.tables[s];
    if (t.phase === 'open') return;
    const rule = rules[PLACES[s].kind];
    if (t.phase === 'run' || t.phase === 'deal') {
      // Finish the dealer and any unplayed hands briskly after the bell.
      if (w.phase === 'last' && w.clock - w.until >= 6) t.until = Math.min(t.until, w.clock);
      return rule.step?.(this, t, s);
    }
    if (w.clock < t.until) return;
    if (t.phase === 'count') return rule.start?.(this, t, s);
    rule.reset?.(t);
    Object.assign(t, freshTable());
  }

  // --- Days -------------------------------------------------------------------------

  /** Somewhere in the middle half of the night. A new host plans it again only if it has not come yet. */
  private planGolden(): void {
    const w = this.world;
    this.goldenAt = 0;
    if (w.golden) return;
    const from = Math.max(w.clock, w.until - DAY * 0.75), to = w.until - DAY * 0.25;
    if (from < to) this.goldenAt = from + this.luck() * (to - from);
  }

  private reenter(p: Player) {
    const w = this.world;
    if (w.phase !== 'day' || w.clock >= w.until || !inAlley(p) || p.cash < buyIn(w)) return;
    this.stand(p);
    p.cash -= buyIn(w);
    delete p.out;
    p.returned = true;
    stake(p, w.day, true);
    this.place(p);
  }

  private morning(day: number): void {
    const w = this.world;
    Object.assign(w, { phase: 'day', day, until: w.clock + DAY, golden: 0, stock: freshStock(), plates: 0, pile: pileFor(w.players.filter((p) => p.here).length), chips: [], dragging: false, tonight: freshNight() });
    delete w.shark;
    delete w.final;
    delete w.receipt;
    if (day === 1) delete w.demo;
    this.shoes = [];
    w.tables = PLACES.map(freshTable);
    if (day === 1) w.regulars = w.regulars?.filter((r) => !r.street);
    for (const p of [...w.players, ...(w.regulars ?? [])]) {
      if ('street' in p) { p.cash = roll(day); continue; }
      if (day === 1) {
        delete p.out;
        delete p.returned;
        delete p.perk;
        p.cash = p.owes = 0;
      }
      if ('today' in p) p.from = worth(p);
      else {
        delete p.bets;
        if (p.out) p.at = -1;
      }
      if (!p.out) stake(p, day);
      p.spilt = 0;
    }
    for (const p of w.players) {
      Object.assign(p, { today: 0, scrub: 0, coffee: false, ready: false, paid: false, short: false });
      delete p.saved;
      delete p.earned;
      if (day === 1) {
        Object.assign(p, { shoe: 1, glove: 0, rope: 0, sat: false, welcomed: false });
        delete p.backing;
      }
      delete p.plateAt;
      if (p.out === 'house') p.shoe = 1;
      this.place(p);
    }
    this.planGolden();
    this.events.push({ k: 'morning' });
  }

  /** No more bets. What is on the tables still plays out. */
  private bell(): void {
    const w = this.world;
    w.phase = 'last';
    for (const [s, t] of w.tables.entries()) {
      // A regular's decorative reels carry no stakes. Never hold up the shark for them.
      if (PLACES[s].kind === 'slots' && t.phase === 'run' && !t.bets.length) t.phase = 'done';
      if (t.phase === 'count') t.until = w.clock;
      if (t.poker) {
        t.poker.deadline = w.clock + 5;
        t.until = Math.min(t.until, w.clock + 2);
      }
    }
    this.events.push({ k: 'bell' });
  }

  /** The tables are done: the shark wants his money. */
  private midnight(): void {
    const w = this.world;
    w.golden = 0;
    sweep(this);
    for (const p of w.players) this.stand(p);
    if (!collect(this)) return this.evening();
    w.dragging = true;
    w.until = w.clock + DRAG;
    drag(this, TICK);
  }

  private evening(): void {
    const w = this.world;
    delete w.shark;
    w.dragging = false;
    for (const p of w.players) p.today = worth(p) - p.from;
    // Nobody can earn a return or back a contender. Don't play empty nights.
    if (standings(w).every((q) => q.out === 'house')) {
      w.phase = 'over';
      w.receipt = standings(w);
      this.events.push({ k: 'over' });
      return;
    }
    if (w.day >= DAYS) return startSpin(this);
    w.phase = 'night';
    w.until = w.clock + NIGHT;
    this.events.push({ k: w.phase });
  }

  step(): void {
    const w = this.world, before = w.clock;
    w.clock += TICK;
    const every = (hertz: number) => Math.floor(w.clock * hertz) !== Math.floor(before * hertz);
    if (w.phase === 'final') return spin(this);
    if (w.phase === 'over') return;
    if (w.phase === 'night') {
      if (w.clock >= w.until || w.players.every((p) => p.ready || !p.here)) this.morning(w.day + 1);
      return;
    }
    if (w.phase === 'day' || w.phase === 'lobby') this.landShoes();
    if (every(5)) { regulars(this); rivals(this); }
    for (let s = 0; s < w.tables.length; s++) this.runTable(s);
    this.payOut();
    pickUp(this);
    if (w.phase === 'lobby') {
      for (const p of w.players) if (p.cash < PRACTICE / 4 && !riding(w, p.id)) p.cash = PRACTICE;
    } else if (w.phase === 'day') {
      for (const p of w.players) {
        if (p.out === 'house' && !p.shoe && w.clock >= (p.shoeAt ?? 0)) p.shoe = 1;
        if (inAlley(p)) {
          if (p.plateAt && w.clock >= p.plateAt && w.clock < w.until) finishPlate(this, p);
          this.reenter(p);
        }
      }
      if (this.goldenAt && w.clock >= this.goldenAt) {
        this.goldenAt = 0;
        w.golden = w.clock + GOLDEN;
        this.events.push({ k: 'golden' });
      }
      if (before < w.until - NO_LIMIT && w.clock >= w.until - NO_LIMIT) this.events.push({ k: 'nolimit' });
      if (every(20)) prowl(this, 1 / 20);
      tonight(this);
      if (w.clock >= w.until) this.bell();
    } else if (w.phase === 'last') {
      if (w.dragging) {
        drag(this, TICK);
        if (w.clock >= w.until) this.evening();
      } else if (w.tables.every((t) => t.phase === 'open' || t.phase === 'done')) this.midnight();
    }
  }
}

/** Check indices before handing a stranger's choices to a table. Its rules check prices, turn and ownership. */
function valid(a: Act): boolean {
  if (!a || typeof a !== 'object') return false;
  switch (a.k) {
    case 'sit': return Number.isInteger(a.s) && !!PLACES[a.s];
    case 'start': return false;
    case 'perk': return typeof a.perk === 'string' && Object.hasOwn(PERKS, a.perk);
    case 'support': return Number.isSafeInteger(a.p);
    case 'final': return Number.isSafeInteger(a.pick) && Number.isSafeInteger(a.amt);
    case 'buy': return typeof a.item === 'string' && Object.hasOwn(ITEMS, a.item);
    case 'perk': return typeof a.perk === 'string' && Object.hasOwn(PERKS, a.perk);
    case 'support': return Number.isSafeInteger(a.p);
    case 'final': return Number.isSafeInteger(a.pick) && Number.isSafeInteger(a.amt);
    case 'bet': return Number.isSafeInteger(a.pick) && Number.isSafeInteger(a.amt);
    case 'back': return (a.pick === undefined || Number.isSafeInteger(a.pick)) && (a.amt === undefined || Number.isSafeInteger(a.amt));
    case 'move': return Number.isSafeInteger(a.pick);
    case 'hint': return Number.isSafeInteger(a.p) && typeof a.hit === 'boolean';
    case 'pass': return Number.isSafeInteger(a.p);
    case 'raise': return a.amt === undefined || (Number.isSafeInteger(a.amt) && a.amt > 0);
    case 'open': return Number.isSafeInteger(a.tile);
    case 'bets': return Array.isArray(a.bets) && a.bets.every((b) => Array.isArray(b) && b.length === 2 && b.every(Number.isSafeInteger));
    case 'leave': case 'shove': case 'throw': case 'grab': case 'hit': case 'stand': case 'double':
    case 'split': case 'scrub': case 'toast': case 'pay': case 'roll': case 'ready': case 'again':
    case 'call': case 'fold': return true;
    default: return false;
  }
}

/** What the party code needs from this game. */
export const RULES: Rules<World, Act, Event> = {
  valid,
  start: (game) => game.act(0, { k: 'start' }),
  over: (world) => world.phase === 'over',
  open: openSeats,
  returnAfter: 12,
  create: (world) => new Game(world),
  save: (game) => (game as Game).save(),
  load: (world, more) => Game.load(world, more as ReturnType<Game['save']> | undefined),
  visible(w, key, seat) {
    if (key !== 'tables' || !w.tables.some((t) => t.liars || t.poker?.hands.length)) return;
    return w.tables.map((t) => {
      if (t.liars) return diceFor(t, seat);
      const k = t.poker;
      if (!k) return t;
      const hands = k.hands.map((h) => h.p === seat || (k.showing && !h.out) ? h : { ...h, cards: [52, 52] });
      return { ...t, poker: { ...k, hands } };
    });
  },
  predict: (body, me, input, _clock, world) => { if (!world.dragging || !me.short) walk(world, body, me, input); },
};
