/** What a guest's browser is sent, read from the host's own messages. */
import { LAST_SPIN } from '../sim/evening';
import { stands, turning } from '../sim/final';
import { expect, it } from 'vitest';
import { HostSession, type Snap } from '../../party/session';
import { idleInput } from '../../party/types';
import { RULES, type Game } from '../sim/game';
import { DAY, type Table, type World } from '../sim/world';
import { PLACES } from '../sim/room';
import { at, goTo, started } from './helpers';
import { ANTE } from '../games/liars/rules';
import { ROLL } from '../games/roulette/rules';
import { SHOW, swaps } from '../games/cups/rules';

const GUEST = 'guest';

function wire(g: Game) {
  const snaps: Snap[] = [];
  let seen: World | undefined;
  const host = new HostSession({ ...RULES, create: () => g }, 0, (peer, snap) => {
    if (peer !== GUEST) return;
    snaps.push(structuredClone(snap));
    if (snap.w) seen = JSON.parse(snap.w);
    else if (snap.d && seen) {
      seen = { ...seen, ...JSON.parse(snap.d) };
      for (const k in seen) if (seen[k as keyof World] === null) delete seen[k as keyof World];
    }
  });
  host.add(GUEST, 1);
  const tick = (n = 3) => { for (let i = 0; i < n; i++) host.tick(idleInput(Math.PI)); };
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) tick(1); };
  const until = (what: () => unknown, most = 20) => {
    for (let t = 0; t < most * 60 && !what(); t++) tick(1);
    expect(what()).toBeTruthy();
  };
  tick();
  return { host, snaps, tick, run, until, world: () => seen!, table: (s: number) => seen!.tables[s] };
}

function sit(g: Game, kind: string, people = 2) {
  const s = at(kind);
  for (let i = 0; i < Math.min(people, PLACES[s].seats.length); i++) goTo(g, i, s);
  return s;
}

it('keeps golden hour and the host\'s luck off every guest message', () => {
  const g = started(2, 2);
  g.world.until = g.world.clock + DAY;
  const { snaps, tick, world } = wire(g);
  tick(30);
  expect(world().golden).toBe(0);
  expect((g as unknown as { goldenAt: number }).goldenAt).toBeGreaterThan(0);
  for (const snap of snaps) {
    const text = JSON.stringify(snap);
    expect(text).not.toMatch(/goldenAt/);
    expect(text).not.toMatch(/"luck"/);
    expect(snap.w ?? snap.d ?? '').not.toMatch(/goldenAt/);
  }
});

it('hides the blackjack hole card while a hand can still hit or stand, and sends each drawn card so it can turn', () => {
  const g = started(3, 2), s = sit(g, 'blackjack');
  for (const i of [0, 1]) g.act(i, { k: 'bet', amt: 10, pick: 0 });
  const { tick, until, table, world } = wire(g);
  until(() => g.world.tables[s].phase === 'run' && g.world.tables[s].bets[0]?.cards);
  tick();
  const live = table(s);
  expect(live.phase).toBe('run');
  expect(live.result).toHaveLength(1);
  expect(live.result).toEqual(g.world.tables[s].result);
  expect(live.bets.map((b) => b.cards)).toEqual(g.world.tables[s].bets.map((b) => b.cards));
  expect(live.bets.every((b) => b.cards?.length === 2)).toBe(true);
  for (const i of [0, 1]) g.act(i, { k: 'stand' });
  until(() => g.world.tables[s].result.length > 1);
  tick();
  expect(g.world.tables[s].phase).toBe('deal');
  expect(table(s).result).toEqual(g.world.tables[s].result);
  expect(table(s).result.length).toBeGreaterThan(1);
  expect(world().tables[s].phase).toBe('deal');
});

it('sends poker hole cards only to their owner while anyone can still call or fold', () => {
  const g = started(5, 3);
  for (const p of g.world.players) p.cash = 2500;
  g.world.regulars = [];
  const s = sit(g, 'poker', 3);
  for (const i of [0, 1, 2]) g.act(i, { k: 'again' });
  const { until, table, tick } = wire(g);
  until(() => {
    g.world.regulars?.forEach((r) => { r.cash = 0; });
    return (g.world.tables[s].poker?.hands.length ?? 0) >= 3 && g.world.tables[s].poker!.turn >= 0;
  });
  tick();
  const k = table(s).poker!;
  expect(k.showing).toBeFalsy();
  for (const h of k.hands) {
    const own = g.world.tables[s].poker!.hands.find((q) => q.p === h.p)!;
    expect(h.cards).toEqual(h.p === 1 ? own.cards : [52, 52]);
  }
  expect(k.board).toEqual(g.world.tables[s].poker!.board);
});

it('sends a guest only their own dice while a bid can still be raised or called', () => {
  const g = started(4, 2), s = sit(g, 'liars');
  for (const i of [0, 1]) g.act(i, { k: 'bet', amt: ANTE, pick: 0 });
  const { until, table, tick } = wire(g);
  until(() => g.world.tables[s].liars);
  tick();
  const r = table(s).liars!;
  expect(g.world.tables[s].phase).toBe('run');
  for (const h of r.hands) {
    const own = g.world.tables[s].liars!.hands.find((q) => q.p === h.p)!;
    expect(h.dice).toEqual(h.p === 1 ? own.dice : []);
  }
});

it('sends the cups ball only while it is shown, never while a cup can still be picked', () => {
  const g = started(8, 2), s = at('cups');
  Object.assign(g.world.players[0], { out: 'alley', cash: 0 });
  goTo(g, 0, s);
  const { tick, run, until, table } = wire(g);
  g.act(0, { k: 'roll' });
  until(() => g.world.tables[s].phase === 'run');
  tick();
  expect(table(s).result).toEqual(g.world.tables[s].result);
  expect(table(s).result).toHaveLength(1);
  run(SHOW + 0.05);
  until(() => g.world.tables[s].result.length === 2);
  tick();
  expect(table(s).result).toHaveLength(2);
  expect(table(s).result).toEqual(g.world.tables[s].result);
  for (let j = 0; j < swaps(0); j++) {
    until(() => g.world.tables[s].result.length === 2 || g.world.tables[s].phase === 'deal');
    if (g.world.tables[s].phase === 'deal') break;
    run(g.world.tables[s].until - g.world.clock + 0.02);
  }
  until(() => g.world.tables[s].phase === 'deal');
  tick();
  expect(g.world.tables[s].result).toEqual([]);
  expect(table(s).result).toEqual([]);
  expect(table(s).phase).toBe('deal');
});

it('keeps the roulette number off the wire while the ball is on the rim, after bets are closed', () => {
  const g = started(6, 2), s = sit(g, 'roulette');
  for (const i of [0, 1]) g.act(i, { k: 'bet', amt: 10, pick: 1 });
  const { until, table, tick, run } = wire(g);
  until(() => g.world.tables[s].phase === 'run');
  tick();
  expect(table(s).result).toEqual([]);
  expect(g.world.tables[s].result).toEqual([]);
  run(ROLL + 0.05);
  until(() => g.world.tables[s].result.length === 1);
  tick();
  expect(g.world.tables[s].phase).toBe('run');
  expect(table(s).result).toEqual(g.world.tables[s].result);
  const cash = g.world.players[1].cash;
  g.act(1, { k: 'bet', amt: 10, pick: 2 });
  expect(g.world.players[1].cash).toBe(cash);
});

it.each([
  ['wheel', 0],
  ['horses', 0],
  ['slots', 0],
  ['craps', 0],
] as const)('sends the %s result only after bets are closed, so the drawing can play it', (kind, pick) => {
  const g = started(7, 2), s = sit(g, kind);
  const { until, table, tick } = wire(g);
  if (kind === 'slots') g.act(0, { k: 'bet', amt: 10, pick });
  else for (const i of [0, 1]) g.act(i, { k: 'bet', amt: 10, pick });
  if (kind !== 'slots') {
    until(() => g.world.tables[s].phase === 'count' || g.world.tables[s].phase === 'run');
    tick();
    if (g.world.tables[s].phase === 'count') expect(table(s).result).toEqual([]);
  }
  until(() => g.world.tables[s].phase === 'run' && g.world.tables[s].result.length);
  tick();
  expect(table(s).phase).toBe('run');
  expect(table(s).result).toEqual(g.world.tables[s].result);
  const cash = g.world.players[1].cash;
  g.act(1, { k: 'bet', amt: 10, pick });
  g.act(1, { k: 'back' });
  g.act(1, { k: 'move', pick: 1 });
  expect(g.world.players[1].cash).toBe(cash);
});

it('sends a plinko path as soon as the ball is dropped, after that stake is already taken', () => {
  const g = started(9, 2), s = sit(g, 'plinko');
  const cash = g.world.players[1].cash;
  g.act(1, { k: 'bet', amt: 10, pick: 0 });
  const { tick, table } = wire(g);
  tick();
  const bet = table(s).bets.find((b) => b.p === 1)!;
  expect(bet.pick).toBe(g.world.tables[s].bets.find((b) => b.p === 1)!.pick);
  expect(bet.pay).toBeUndefined();
  expect(g.world.players[1].cash).toBe(cash - 10);
  g.act(1, { k: 'back' });
  expect(g.world.players[1].cash).toBe(cash - 10);
});

it('draws the hi-lo card only after the flip, when the stake is already settled', () => {
  const g = started(14, 2), s = sit(g, 'hilo');
  for (const i of [0, 1]) g.act(i, { k: 'bet', amt: 10, pick: 0 });
  const { until, table, tick } = wire(g);
  until(() => g.world.tables[s].phase === 'run');
  tick();
  expect(table(s).result).toEqual([]);
  expect(table(s).rank).toBe(g.world.tables[s].rank);
  until(() => g.world.tables[s].result.length);
  tick();
  expect(['done', 'deal']).toContain(g.world.tables[s].phase);
  expect(table(s).result).toEqual(g.world.tables[s].result);
  expect(g.world.tables[s].bets.every((b) => b.pay !== undefined)).toBe(true);
});

it('sends no rocket burst height while a rider can still cash out', () => {
  const g = started(11, 2), s = sit(g, 'rocket');
  for (const i of [0, 1]) g.act(i, { k: 'bet', amt: 10, pick: 0 });
  const { until, table, tick, run } = wire(g);
  until(() => g.world.tables[s].phase === 'run');
  run(0.4);
  tick();
  expect(g.world.tables[s].phase).toBe('run');
  expect(table(s).result).toEqual([]);
  expect(g.world.tables[s].result).toEqual([]);
});

it('sends no mines map; a tile is decided only when it is opened', () => {
  const g = started(12, 2), s = sit(g, 'mines');
  g.act(0, { k: 'bet', amt: 10, pick: 0 });
  const { until, table, tick } = wire(g);
  until(() => g.world.tables[s].phase === 'run');
  tick();
  expect(table(s).result).toEqual([]);
  expect(table(s).bets[0].cards).toEqual([]);
  g.act(0, { k: 'open', tile: 0 });
  tick();
  const host = g.world.tables[s];
  if (host.phase === 'run') expect(table(s).bets[0].cards).toEqual(host.bets[0].cards);
  else expect(table(s).result).toEqual(host.result);
});

it('sends how many coins fall only after the pusher has pressed, when the coin is already in', () => {
  const g = started(13, 2), s = sit(g, 'pusher');
  g.act(0, { k: 'bet', amt: 5, pick: 1 });
  const { until, table, tick } = wire(g);
  until(() => g.world.tables[s].phase === 'run');
  tick();
  expect(table(s).result).toEqual([]);
  until(() => g.world.tables[s].phase === 'deal');
  tick();
  expect(table(s).result).toEqual(g.world.tables[s].result);
  const cash = g.world.players[0].cash;
  g.act(0, { k: 'back' });
  expect(g.world.players[0].cash).toBe(cash);
});

it('sends the final wheel only after the last bets are locked', () => {
  const g = started(15, 2);
  g.world.phase = 'final';
  g.world.until = g.world.clock + 2;
  g.world.final = { solo: false, bets: {} };
  const { tick, until, world } = wire(g);
  g.world.players[1].cash = 30;
  g.act(1, { k: 'final', amt: 20, pick: 1 });
  tick();
  expect(world().final?.result).toBeUndefined();
  expect(world().final?.bets[1]).toEqual({ amt: 20, pick: 1 });
  until(() => g.world.final?.result !== undefined);
  tick();
  expect(world().final?.result).toBe(g.world.final!.result);
  // The result travels at once, but nobody is told before the wheel stands.
  expect(stands(g.world)).toBe(false);
  until(() => stands(g.world));
  expect(turning(g.world)).toBeCloseTo(LAST_SPIN, 1);
  expect(g.world.phase).toBe('final');
  const cash = g.world.players[1].cash;
  g.act(1, { k: 'final', amt: 40, pick: 2 });
  expect(g.world.players[1].cash).toBe(cash);
});

it('sends bar, shop, sink and shark with nothing still to hide', () => {
  const g = started(1, 2);
  const { tick, world, table } = wire(g);
  for (const kind of ['bar', 'shop', 'sink', 'shark'] as const) {
    const t: Table = table(at(kind));
    expect(t.result).toEqual([]);
    expect(t.bets).toEqual([]);
  }
  tick();
  expect(world().stock).toEqual(g.world.stock);
  expect(world().pile).toBe(g.world.pile);
});
