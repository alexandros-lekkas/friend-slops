/** The host leaves in the middle of a night: a friend's browser goes on with it, to the dollar. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FakeNet } from '../../../../test/fakenet';
import { sealed } from '../../../../test/sealing';
import { Lobby, behindGate } from '../../../net/lobby';
import { Match, invited, type Kept } from '../../party/match';
import { idleInput } from '../../party/types';
import type { HostSession, Session } from '../../party/session';
import { ANTE } from '../games/liars/rules';
import { RULES, type Game } from '../sim/game';
import { DAY, riding, type Act, type Event, type World } from '../sim/world';
import { at, goTo } from './helpers';

vi.mock('../../../net/heir', async (heir) => (await import('../../../../test/sealing')).watched(heir));
beforeEach(() => void vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => void vi.useRealTimers());

const CODE = 'NIGHT';
/** A browser as main.ts and shell.ts run it. */
class Tab {
  lobby!: Lobby;
  match?: Match<World, Act, Event>;
  session?: Session<World, Act, Event>;
  pack?: string;
  opened = 0;
  ended = 0;
  events: Event[] = [];
  private pages = 0;
  constructor(readonly net: FakeNet, readonly name: string, hosting = false) { this.open(hosting); }
  get id() { return this.name + this.pages; }
  open(hosting = false): void {
    this.pages++;
    const { pack } = this;
    this.lobby = new Lobby(CODE, hosting && !behindGate(pack), { name: this.name, look: this.name.length }, {
      gatePlaying: () => !!this.match,
      gateSave: (whole) => this.match?.save(whole),
      gateSeat: (peer) => !!this.match?.seated(peer),
      gateOn: (kept, alone) => (this.match ?? this.make()).takeOver((kept ?? {}) as Partial<Kept>, alone),
      gateOver: () => !!this.session?.finished,
      waiting: () => { if (this.match && !this.session) this.match.end(); },
      members: () => this.match?.members(),
      start: () => { throw new Error('The island started'); },
      closed: () => { this.session = undefined; },
      keep: (kept) => { this.pack = kept; },
      gate: (peer, data) => {
        if (!this.lobby.hosting && invited(data) && !this.match) this.make().join(data);
        else this.match?.receive(peer, data);
      },
    }, this.net.join(this.id), 'key-' + this.name, pack);
  }
  make() {
    return this.match = new Match<World, Act, Event>(this.lobby, RULES, (s, goesOn) => { this.session = s; if (!goesOn) this.opened++; },
      () => { this.ended++; this.match = this.session = undefined; }, 'broke-by-midnight');
  }
  gone(): void { this.match = this.session = undefined; }
  /** pagehide, as a closed tab or a reload has it. */
  close(): void { this.lobby.close('', true); this.gone(); }
  /** The browser is killed. Its last pack stays in the storage. */
  crash(): void {
    const { pack } = this;
    this.net.cut.add(this.id);
    this.net.kill(CODE, this.id);
    this.lobby.close('', true);
    this.pack = pack;
    this.gone();
  }
  async leave(): Promise<void> {
    void this.lobby.handOver();
    this.gone();
    await sealed();
  }
  get game() { return (this.session as unknown as HostSession<World, Act, Event>).game as Game; }
  get world() { return this.session!.world; }
  tick(): void {
    if (!this.match?.ready() || !this.session) return;
    this.session.tick(idleInput());
    this.session.frame(1);
    this.events.push(...this.session.take());
  }
}
async function flow(tabs: Tab[], seconds: number, until?: () => unknown): Promise<number> {
  for (let i = 0; i < seconds * 60; i++) {
    if (until?.()) return i / 60;
    for (const t of tabs) t.tick();
    vi.advanceTimersByTime(1000 / 60);
    if (i % 6 === 0) await sealed();
  }
  if (until) throw new Error('waited ' + seconds + ' s in vain');
  return seconds;
}
async function evening(people: number) {
  const net = new FakeNet({ delay: 15, jitter: 5 });
  const tabs: Tab[] = [];
  // One after the other, so that seats go in this order.
  for (const name of ['Mia', 'Leo', 'Zoe', 'Max'].slice(0, people)) {
    tabs.push(new Tab(net, name, !tabs.length));
    await flow(tabs, 0.4);
  }
  tabs[0].make().start();
  await flow(tabs, 2, () => tabs.every((t) => t.session?.world.phase === 'day'));
  const g = tabs[0].game, w = g.world;
  w.demo = true;
  w.tonight.spotUntil = 1e9;
  w.players.forEach((p, i) => { p.welcomed = true; p.cash = 1000 + 111 * i; });
  return { net, tabs, host: tabs[0], rest: tabs.slice(1), g, w };
}
/** Purse, debt and what lies on the tables. Whatever is paid or taken moves one of them. */
const wealth = (w: World) => w.players.map((p) => ({ name: p.name, all: p.cash + riding(w, p.id), owes: p.owes }));
const HOW = { 'closes the tab': (t: Tab) => t.close(), 'presses Leave': (t: Tab) => t.leave() };
/** Everybody at a table with a long hand, so that nothing is decided while the host goes. */
async function busy(tabs: Tab[], g: Game) {
  const w = g.world;
  w.day = 4;
  w.until = w.clock + DAY;
  const poker = at('poker'), liars = at('liars'), mines = at('mines');
  goTo(g, 0, poker);
  goTo(g, 1, poker);
  for (const i of [0, 1]) g.act(i, { k: 'again' });
  if (tabs.length > 2) { goTo(g, 2, mines); g.act(2, { k: 'bet', amt: 40, pick: 0 }); }
  if (tabs.length > 3) { goTo(g, 3, liars); g.act(3, { k: 'bet', amt: ANTE, pick: 0 }); }
  await flow(tabs, 15, () => (w.tables[poker].poker?.turn ?? -1) >= 0 && (tabs.length < 4 || w.tables[liars].liars));
  // Time enough for each to think, whoever's turn it is.
  w.tables[poker].until = w.clock + 60;
  w.tables[liars].until = w.clock + 60;
  return { poker, liars, mines };
}

for (const [how, go] of Object.entries(HOW)) it.each([2, 3, 4])(`goes on with %i people when the host ${how} in the middle of their hands`, async (n) => {
  const { tabs, host, rest, g, w } = await evening(n);
  const { poker, liars, mines } = await busy(tabs, g);
  await flow(tabs, 0.2);
  const before = structuredClone(w), secrets = structuredClone(g.save());
  await go(host);
  const next = rest[0];
  expect(await flow(rest, 3, () => next.lobby.hosting && rest.every((t) => !t.lobby.awaited))).toBeLessThan(2);
  const now = next.world;
  expect(now.day).toBe(4);
  expect(now.until).toBe(before.until);
  expect(now.clock - before.clock).toBeLessThan(1);
  expect(wealth(now)).toEqual(wealth(before));
  // Everybody but whoever left sits where they sat, with the very cards they had.
  for (const t of rest) expect(now.players[t.session!.me]).toMatchObject({ name: t.name, here: true, at: before.players[t.session!.me].at, seat: before.players[t.session!.me].seat });
  expect(now.players[0].here).toBe(false);
  expect(now.tables[poker].poker!.hands.map((h) => h.cards)).toEqual(before.tables[poker].poker!.hands.map((h) => h.cards));
  if (n > 2) expect(now.tables[mines].bets).toEqual(before.tables[mines].bets);
  if (n > 3) expect(now.tables[liars].liars).toEqual(before.tables[liars].liars);
  expect(next.game.save().goldenAt).toBe(secrets.goldenAt);
  // It runs, for everybody, and nobody was sent to the plaza or saw it begin anew.
  await flow(rest, 6);
  for (const t of rest) {
    expect(t.world.clock).toBeGreaterThan(before.clock + 3);
    expect([t.opened, t.ended]).toEqual([1, 0]);
  }
  expect(rest.filter((t) => t.lobby.hosting)).toEqual([next]);
  expect(rest.at(-1)!.match!.seatOf(0)).toBe(next.session!.me);
});

it('gives whoever left their own seat and purse back, as a guest', async () => {
  const { host, rest, w } = await evening(3);
  w.players[0].cash = 777;
  await flow([host, ...rest], 0.3);
  await host.leave();
  await flow(rest, 5);
  host.open();
  await flow([host, ...rest], 3, () => host.session);
  expect(host.lobby.hosting).toBe(false);
  expect(host.session!.me).toBe(0);
  expect(host.world.players[0]).toMatchObject({ name: 'Mia', cash: 777, here: true });
  expect(rest[0].world.players).toHaveLength(3);
});

it('makes a host who only reloads the page a guest of the friend who went on', async () => {
  const { host, rest, w } = await evening(2);
  w.players[0].cash = 777;
  await flow([host, ...rest], 1.5);
  host.close();
  expect(behindGate(host.pack)).toBe(true);
  await flow(rest, 0.8);
  host.open(true);
  await flow([host, ...rest], 5, () => host.session);
  expect([host, ...rest].map((t) => t.lobby.hosting)).toEqual([false, true]);
  expect(host.world.players[0]).toMatchObject({ cash: 777, here: true });
});

it('goes on for a host who played alone and reloads', async () => {
  const { host, w } = await evening(1);
  w.players[0].cash = 4321;
  await flow([host], 2);
  const { clock } = w;
  host.close();
  vi.advanceTimersByTime(3000);
  host.open(true);
  await flow([host], 2, () => host.session);
  expect(host.lobby.hosting).toBe(true);
  expect(host.world.players[0]).toMatchObject({ cash: 4321, here: true });
  expect(host.world.clock - clock).toBeLessThan(1.5);
});

it('opens the sealed night with three when the browser of the host is killed', async () => {
  const { tabs, host, rest, g } = await evening(3);
  const { poker } = await busy(tabs, g);
  await flow(tabs, 1.5);
  const before = structuredClone(g.world);
  host.crash();
  await flow(rest, 12, () => rest[0].lobby.hosting && !rest[1].lobby.awaited);
  const now = rest[0].world;
  expect(wealth(now)).toEqual(wealth(before));
  expect(now.tables[poker].poker!.hands.map((h) => h.cards)).toEqual(before.tables[poker].poker!.hands.map((h) => h.cards));
  await flow(rest, 6);
  expect(rest[1].world.clock).toBeGreaterThan(before.clock + 2);
  expect(rest.map((t) => t.ended)).toEqual([0, 0]);
});

it('goes on for a single friend after a kill, and calls off the hand nobody knows the cards of', async () => {
  const { tabs, host, rest: [leo], g, w } = await evening(2);
  const { poker } = await busy(tabs, g);
  await flow(tabs, 1.5);
  const before = structuredClone(w), regulars = before.regulars!.reduce((n, r) => n + r.cash, 0);
  const pot = before.tables[poker].poker!.hands.reduce((n, h) => n + h.all, 0);
  expect(pot).toBeGreaterThan(0);
  host.crash();
  await flow([leo], 12, () => leo.lobby.hosting);
  const now = leo.world;
  expect(now.tables[poker].poker!.hands).toEqual([]);
  expect(wealth(now)).toEqual(wealth(before));
  const guests = before.tables[poker].poker!.hands.filter((h) => h.p < 0).reduce((n, h) => n + h.all, 0);
  expect(now.regulars!.reduce((n, r) => n + r.cash, 0)).toBe(regulars + guests);
  const cash = now.players[0].cash;
  await flow([leo], 3);
  expect(now.clock).toBeGreaterThan(before.clock + 2);
  // The computer is on again: its old night is worth nothing now.
  host.open(true);
  await flow([host, leo], 6, () => host.session);
  expect([host.lobby.hosting, leo.lobby.hosting]).toEqual([false, true]);
  expect(host.world.players[0]).toMatchObject({ cash, here: true });
});

it('changes hands twice, and midnight collects once', async () => {
  const { host, rest: [leo, zoe], w } = await evening(3);
  await flow([host, leo, zoe], 0.5);
  await host.leave();
  await flow([leo, zoe], 4);
  await leo.leave();
  await flow([zoe], 4);
  expect(zoe.lobby.hosting).toBe(true);
  const { me } = zoe.session!;
  expect(zoe.world.players.filter((p) => p.here).map((p) => p.name)).toEqual(['Zoe']);
  const before = zoe.world.players.map((p) => p.cash);
  expect(before).toEqual(w.players.map((p) => p.cash));
  zoe.world.until = zoe.world.clock;
  await flow([zoe], 12, () => zoe.world.phase === 'night');
  expect(zoe.world.players.map((p) => p.cash)).toEqual(before.map((n) => n - 275));
  expect(zoe.events.filter((e) => e.k === 'paid' && e.p === me)).toHaveLength(1);
});

it('settles a bet once, whichever moment the host leaves at', async () => {
  for (let wait = 0; wait < 6; wait++) {
    const { tabs: [host, leo], g } = await evening(2);
    const s = at('hilo');
    goTo(g, 1, s);
    const start = g.world.players[1].cash;
    g.act(1, { k: 'bet', amt: 100, pick: 0 });
    await flow([host, leo], 0.2 + wait * 1.1);
    await host.leave();
    await flow([leo], 25, () => leo.lobby.hosting && leo.world.tables[s].phase === 'open');
    const paid = leo.events.filter((e): e is Extract<Event, { k: 'net' }> => e.k === 'net' && e.p === 1);
    expect(paid.length).toBeLessThan(2);
    const { pay } = paid[0] ?? { pay: leo.world.players[1].cash - start + 100 };
    expect(leo.world.players[1].cash).toBe(start - 100 + pay);
    leo.lobby.close();
    vi.clearAllTimers();
  }
});

it('tells no guest a secret before they host, not even the only one', async () => {
  const net = new FakeNet({ delay: 15 });
  net.keep = true;
  const tabs = ['Mia', 'Leo'].map((name, i) => new Tab(net, name, !i));
  await flow(tabs, 1);
  tabs[0].make().start();
  await flow(tabs, 2);
  const { game } = tabs[0];
  await busy(tabs, game);
  await flow(tabs, 3);
  const said = net.log.filter((m) => m.sure).map((m) => m.message as { t: string; pack?: string });
  const only = said.filter((m) => m.t === 'only');
  expect(only.length).toBeGreaterThan(0);
  // Sent when it changes, not every second.
  expect(only.length).toBeLessThan(4);
  for (const { pack } of only) {
    const { gate } = JSON.parse(pack!) as { gate: Kept };
    expect(gate.world).toBeUndefined();
    expect(gate.more).toBeUndefined();
  }
  expect(said.filter((m) => m.t === 'sealed' || m.t === 'yours')).toEqual([]);
  expect(JSON.stringify(said)).not.toMatch(/goldenAt/);
});

it('plays on alone for whoever is left when two vanish at once, and joins them again when they are back', async () => {
  const { tabs: [mia, leo, zoe], w } = await evening(3);
  w.players[2].cash = 555;
  await flow([mia, leo, zoe], 2);
  const seat = zoe.session!.me, { clock } = w;
  mia.crash();
  leo.crash();
  // One share of the key opens nothing. After a while they go on from what they saw.
  await flow([zoe], 30, () => zoe.world.clock > clock + 3);
  expect(zoe.lobby.hosting).toBe(false);
  expect(zoe.world.players.filter((p) => p.here).map((p) => p.name)).toEqual(['Zoe']);
  expect(zoe.world.players[seat].name).toBe('Zoe');
  mia.open(true);
  await flow([mia, zoe], 30, () => mia.session && zoe.lobby.who.length === 2 && zoe.world.players[mia.session.me].here);
  await flow([mia, zoe], 5);
  expect([mia.lobby.hosting, zoe.lobby.hosting]).toEqual([true, false]);
  expect(zoe.session!.me).toBe(seat);
  expect(zoe.world.clock).toBeCloseTo(mia.world.clock, 0);
  expect([mia.ended, zoe.ended]).toEqual([0, 0]);
});

it('does not let a friend who slept bring an old night back', async () => {
  const { tabs: [mia, leo], w } = await evening(2);
  await flow([mia, leo], 1);
  // Their page stands still, and mine goes on.
  await flow([mia], 4);
  w.players[1].cash = 4000;
  leo.lobby.wake();
  await flow([mia, leo], 8);
  expect([mia.lobby.hosting, leo.lobby.hosting]).toEqual([true, false]);
  expect(leo.world.players[leo.session!.me]).toMatchObject({ cash: 4000, here: true });
});

it('takes over from a host whose phone is locked, who comes back as a guest', async () => {
  const { tabs: [mia, leo], w } = await evening(2);
  w.players[0].cash = 777;
  await flow([mia, leo], 1.5);
  mia.net.cut.add(mia.id);
  await flow([leo], 12, () => leo.lobby.hosting);
  mia.net.cut.clear();
  mia.lobby.wake();
  await flow([mia, leo], 12, () => !mia.lobby.hosting && !mia.lobby.awaited);
  await flow([mia, leo], 3);
  expect([mia.lobby.hosting, leo.lobby.hosting]).toEqual([false, true]);
  expect(mia.session!.me).toBe(0);
  expect(mia.world.players[0]).toMatchObject({ cash: 777, here: true });
});
