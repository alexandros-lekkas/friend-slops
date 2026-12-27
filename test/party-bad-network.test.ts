import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Lobby } from '../src/net/lobby';
import { Match, invited, type Kept } from '../src/games/party/match';
import { idleInput, type PartyWorld, type Rules } from '../src/games/party/types';
import type { Session } from '../src/games/party/session';
import { walking } from '../src/games/party/walking';
import { RULES as casino } from '../src/games/broke-by-midnight/sim/game';
import { FakeNet } from './fakenet';
import { sameLuck } from './play';

// Model asynchronous handovers without tying the pretend clock to machine speed.
vi.mock('../src/net/heir', async (real) => {
  const kept: { text: string; key: string }[] = [];
  return {
    ...(await real<object>()),
    seal: async (text: string, key: Uint8Array) => String(kept.push({ text, key: key.join() }) - 1),
    unseal: async (at: string, key: Uint8Array) => kept[Number(at)]?.key === key.join() ? kept[Number(at)].text : undefined,
    squeeze: async (text: string) => new Uint8Array(new Uint32Array([kept.push({ text, key: '' }) - 1]).buffer),
    unsqueeze: async (data: Uint8Array) => kept[new Uint32Array(data.slice().buffer)[0]].text,
  };
});

beforeEach(() => { sameLuck(); vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] }); });
afterEach(() => vi.useRealTimers());

const CODE = 'PARTY';
class Tab<W extends PartyWorld, A, E> {
  lobby: Lobby;
  match?: Match<W, A, E>;
  session?: Session<W, A, E>;
  constructor(readonly net: FakeNet, readonly name: string, hosting: boolean, readonly rules: Rules<W, A, E>, readonly game: string) {
    this.lobby = new Lobby(CODE, hosting, { name, look: name.length }, {
      gatePlaying: () => !!this.match,
      gateSave: (whole) => this.match?.save(whole),
      gateSeat: (peer) => !!this.match?.seated(peer),
      gateOn: (kept, alone) => (this.match ?? this.make()).takeOver((kept ?? {}) as Partial<Kept>, alone),
      gateOver: () => !!this.session?.finished,
      waiting: () => { if (this.match && !this.session) this.match.end(); },
      members: () => this.match?.members(),
      start: () => { throw new Error('The island started'); },
      closed: () => { this.session = undefined; },
      gate: (peer, data) => {
        if (!this.lobby.hosting && invited(data) && !this.match) this.make().join(data);
        else this.match?.receive(peer, data);
      },
    }, net.join(name), 'key-' + name);
  }
  make() {
    return this.match = new Match(this.lobby, this.rules, (s) => { this.session = s; }, () => { this.match = this.session = undefined; }, this.game);
  }
  tick() {
    if (!this.match?.ready() || !this.session) return;
    this.session.tick(idleInput());
    this.session.frame(1);
  }
}
async function pass(tabs: { tick(): void }[], seconds: number) {
  for (let i = 0; i < seconds * 60; i++) {
    tabs.forEach((tab) => tab.tick());
    vi.advanceTimersByTime(1000 / 60);
    if (i % 6 === 0) for (let n = 0; n < 8; n++) await Promise.resolve();
  }
}

const simple = walking({ create: () => ({ score: 0 }), step: () => {}, over: () => false });
async function interrupted<W extends PartyWorld, A, E>(rules: Rules<W, A, E>, game: string) {
  const net = new FakeNet({ delay: 150, jitter: 120, loss: 0.1 }, 5);
  net.keep = true;
  const tabs = ['A', 'B', 'C'].map((name, i) => new Tab(net, name, i === 0, rules, game));
  await pass(tabs, 8);
  tabs[0].make().start();
  await pass(tabs, 8);
  expect(tabs.every((tab) => tab.session)).toBe(true);
  const seats = tabs.map((tab) => tab.session!.me);
  expect(new Set(seats).size).toBe(3);
  net.cut.add('B');
  await pass(tabs, 10);
  net.cut.delete('B');
  tabs[1].lobby.online();
  await pass(tabs, 30);
  expect(tabs[1].session?.me).toBe(seats[1]);
  expect(tabs.every((tab) => tab.lobby.who.length === 3)).toBe(true);
  net.kill(CODE, 'A');
  const survivors = tabs.slice(1);
  await pass(survivors, 35);
  expect(survivors.filter((tab) => tab.lobby.hosting)).toHaveLength(1);
  for (const [i, tab] of survivors.entries()) {
    expect(tab.session?.me).toBe(seats[i + 1]);
    expect(tab.lobby.who.map((p) => p.name).sort()).toEqual(['B', 'C']);
  }
  // A departing host hands the full game to its successor; only the ordinary
  // updates sent during play must omit the casino's private schedule.
  const publicPackets = net.log.filter(({ message }) => {
    const t = (message as { t?: string })?.t;
    return t === 'gate' || t === 'only';
  });
  expect(publicPackets.some(({ message }) => (message as { t?: string }).t === 'gate')).toBe(true);
  expect(publicPackets.some(({ message }) => JSON.stringify(message).includes('goldenAt'))).toBe(false);
  for (const tab of survivors) tab.lobby.close('', true);
  return net;
}

it('a game built on the shared party rules survives wifi loss and a host crash', async () => {
  await interrupted(simple, 'test-walking');
});

it('the casino survives wifi loss and a host crash without sending its hidden schedule', async () => {
  await interrupted(casino, 'broke-by-midnight');
});
