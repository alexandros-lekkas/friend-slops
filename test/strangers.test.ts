/** What somebody from the public list may get hold of, and what a page that was tampered with may send. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Lobby } from '../src/net/lobby';
import { Match, invited, type Kept } from '../src/games/party/match';
import { GuestSession, HostSession, type Session, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { walking } from '../src/games/party/walking';
import { RULES as casino } from '../src/games/broke-by-midnight/sim/game';
import { PLACES } from '../src/games/broke-by-midnight/sim/room';
import { makeRng } from '../src/sim/island';
import { FakeNet } from './fakenet';
import { sameLuck } from './play';

const CODE = 'PARTY', SECRET = JSON.stringify({ code: CODE, key: 'the key of the room' });
// All tabs share one storage here, so the test says itself who holds the room's key.
vi.mock('../src/net/keep', async (real) => ({ ...(await real<object>()), roomSecret: () => SECRET, setRoomSecret: () => undefined }));

beforeEach(() => { sameLuck(); vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] }); });
afterEach(() => vi.useRealTimers());

const rules = walking({ create: () => ({ score: 0 }), step: () => {}, over: () => false });
type World = ReturnType<typeof rules.create>['world'];
class Tab {
  lobby!: Lobby;
  match?: Match<World, never, never>;
  session?: Session<World, never, never>;
  pack?: string;
  private count = 0;
  constructor(readonly net: FakeNet, readonly name: string, readonly hosting: boolean) { this.open(); }
  get id() { return this.name + this.count; }
  open(): void {
    this.match = this.session = undefined;
    this.count++;
    this.lobby = new Lobby(CODE, this.hosting, { name: this.name, look: 1 }, {
      gatePlaying: () => !!this.match,
      gateSave: (whole) => this.match?.save(whole),
      gateSeat: (peer) => !!this.match?.seated(peer),
      gateOn: (kept, alone) => (this.match ?? this.make()).takeOver((kept ?? {}) as Partial<Kept>, alone),
      gateOver: () => !!this.session?.finished,
      members: () => this.match?.members(),
      start: () => undefined,
      closed: () => { this.session = undefined; },
      keep: (pack) => { this.pack = pack; },
      gate: (peer, data) => {
        if (!this.lobby.hosting && invited(data) && !this.match) this.make().join(data);
        else this.match?.receive(peer, data);
      },
    }, this.net.join(this.id), 'key-' + this.name, this.pack);
  }
  make() {
    return this.match = new Match(this.lobby, rules as never, (s) => { this.session = s as never; }, () => { this.match = this.session = undefined; }, 'test');
  }
  tick() {
    if (!this.match?.ready() || !this.session) return;
    this.session.tick(idleInput());
    this.session.frame(1);
  }
}
async function pass(tabs: Tab[], seconds: number) {
  for (let i = 0; i < seconds * 60; i++) {
    tabs.forEach((tab) => tab.tick());
    vi.advanceTimersByTime(1000 / 60);
    if (i % 6 === 0) for (let n = 0; n < 8; n++) await Promise.resolve();
  }
}
async function two(strangers: boolean) {
  const net = new FakeNet({ delay: 40 }, 3);
  net.keep = true;
  const host = new Tab(net, 'Host', true), guest = new Tab(net, 'Guest', false);
  host.lobby.strangers = strangers;
  await pass([host, guest], 3);
  host.make().start();
  await pass([host, guest], 5);
  expect(guest.session).toBeDefined();
  return { net, host, guest, told: () => net.log.some(({ message }) => JSON.stringify(message).includes('the key of the room')) };
}
function crash(tab: Tab, net: FakeNet): void {
  const { pack } = tab;
  net.kill(CODE, tab.id);
  tab.lobby.close('', true);
  tab.pack = pack;
}

it('the only friend in a private room gets the key, and hosts when the host vanishes', async () => {
  const { net, host, guest, told } = await two(false);
  expect(told()).toBe(true);
  crash(host, net);
  await pass([guest], 20);
  expect(guest.lobby.hosting).toBe(true);
  guest.lobby.close('', true);
});

it('the only guest in a public room never gets the key, plays on, and is back in the round when the host returns', async () => {
  const { net, host, guest, told } = await two(true);
  const seat = guest.session!.me;
  crash(host, net);
  await pass([guest], 25);
  expect(told()).toBe(false);
  expect(guest.lobby.hosting).toBe(false);
  // Alone, but nothing stands still.
  const clock = guest.session!.world.clock;
  await pass([guest], 2);
  expect(guest.session!.world.clock).toBeGreaterThan(clock + 1);
  host.open();
  // A page that was opened anew still knows that strangers came in.
  await pass([host, guest], 40);
  expect(host.lobby.hosting).toBe(true);
  expect(host.lobby.strangers).toBe(true);
  expect(host.lobby.who).toHaveLength(2);
  expect(guest.session).toBeInstanceOf(GuestSession);
  expect(guest.session!.me).toBe(seat);
  expect(told()).toBe(false);
  for (const tab of [host, guest]) tab.lobby.close('', true);
});

it('a host cannot give a player a name or a look that the room would not take', () => {
  const sent: Snap[] = [];
  const host = new HostSession(rules, 0, (_peer, snap) => sent.push(structuredClone(snap)));
  host.game.join('A', 0);
  host.add('b', host.game.join('B', 1));
  Object.assign(host.world.players[0], { name: 'x'.repeat(5000), look: 1e9 });
  for (let i = 0; i < 3; i++) host.tick(idleInput());
  const guest = new GuestSession(rules, 1, sent[0], () => undefined);
  const [a, b] = guest.world.players as unknown as { name: string; look: number }[];
  expect(a.name).toHaveLength(14);
  expect(a.look).toBeLessThan(100);
  expect(b).toMatchObject({ name: 'B', look: 1 });
});

it('whatever a guest sends to the casino, the night goes on and no money comes from nowhere', () => {
  const rng = makeRng(11), any = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const game = casino.create();
  const host = new HostSession(casino, 0, () => undefined, game);
  game.join('A', 0);
  host.add('b', game.join('B', 1));
  casino.start!(game);
  const odd = [-1, 0, 1, 2, 5, 50, 51, 1e9, 2 ** 53, -1e9, 0.5, NaN, Infinity, '5', null, undefined, {}, [], [[0, 5]], [[-1, -5]], [[3, 5], 7], '__proto__', 'constructor', 'coffee', true];
  const kinds = ['perk', 'support', 'final', 'sit', 'leave', 'shove', 'throw', 'grab', 'hit', 'stand', 'double', 'split', 'scrub', 'toast', 'pay', 'start', 'roll', 'ready', 'bet', 'bets', 'back', 'move', 'again', 'hint', 'call', 'fold', 'raise', 'pass', 'open', 'buy', 'nothing', 7];
  for (let i = 0; i < 9000; i++) {
    const act = { k: any(kinds), ...Object.fromEntries(['s', 'p', 'amt', 'pick', 'bets', 'tile', 'item', 'perk', 'hit'].map((key) => [key, any(odd)])) };
    host.actFrom('b', act as never);
    // Mostly at a table, so that its rules hear of it.
    if (i % 40 === 0) host.actFrom('b', { k: 'leave' });
    if (i % 40 === 1) host.actFrom('b', { k: 'sit', s: Math.floor(rng() * PLACES.length) });
    if (i % 3 === 0) host.receive('b', [[i, any(odd), any(odd), any(odd), any(odd), any(odd)]]);
    host.tick(idleInput());
    const { players } = host.world as unknown as { players: { cash: number; x: number; z: number }[] };
    for (const p of players) if (!(p.cash >= 0 && Number.isSafeInteger(p.cash) && Number.isFinite(p.x + p.z))) throw new Error(`after ${JSON.stringify(act)}: ${JSON.stringify(p)}`);
  }
  expect(host.world.clock).toBeGreaterThan(100);
});

it('nothing that happens in the casino tells of cards or dice', () => {
  const game = casino.create(undefined);
  game.join('A', 0);
  game.join('B', 1);
  casino.start!(game);
  const seen = new Set<string>();
  const [poker, liars] = ['poker', 'liars'].map((kind) => PLACES.findIndex((p) => p.kind === kind));
  const [a, b] = game.world.players;
  Object.assign(a, { x: PLACES[poker].seats[0].x, z: PLACES[poker].seats[0].z });
  Object.assign(b, { x: PLACES[liars].seats[0].x, z: PLACES[liars].seats[0].z });
  game.act(0, { k: 'sit', s: poker });
  game.act(1, { k: 'sit', s: liars });
  for (let i = 0; i < 60 * 60; i++) {
    if (i % 60 === 0) { game.act(0, { k: 'again' }); game.act(0, { k: 'call' }); game.act(1, { k: 'bet', amt: 50, pick: 0 }); game.act(1, { k: 'call' }); }
    game.step();
    // Everybody hears all of them (HostSession.broadcast), so only these words may be in one.
    for (const e of game.events.splice(0)) for (const key of Object.keys(e)) seen.add(key);
  }
  expect(seen.has('amt')).toBe(true);
  expect([...seen].filter((key) => !['k', 'p', 's', 'amt', 'stake', 'pay', 'hit', 'look', 'of', 'x', 'z', 'r', 'glove', 'land', 'item'].includes(key))).toEqual([]);
});
