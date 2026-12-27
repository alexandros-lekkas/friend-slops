/** The plaza and the campfire share one room, even when the friend running it leaves. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Lobby, type Member } from '../src/net/lobby';
import type { Session } from '../src/net/session';
import { arrival, packPlace, readPlace } from '../src/plaza/layout';
import { idleInput } from '../src/sim/game';
import { FakeNet } from './fakenet';
import { sameLuck } from './play';

beforeEach(() => {
  globalThis.sessionStorage?.clear();
  sameLuck();
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] });
});
afterEach(() => void vi.useRealTimers());

function friends() {
  const net = new FakeNet({ delay: 30, jitter: 20 });
  const join = (name: string, hosting = false) => {
    const places = new Map<string, number>();
    let session: Session | undefined, reason = '';
    const member: Member = { name, look: 3, wish: name === 'Bea' ? 'killer' : 'survivor' };
    const lobby = new Lobby('PLAZA', hosting, member, {
      members() {},
      place(peer, bytes) { places.set(peer, readPlace(bytes)!.room); },
      start(next) { session = next; },
      closed(why) { reason = why; },
    }, net.join(), 'key-' + name);
    return {
      lobby, places, get session() { return session; }, get reason() { return reason; },
      async leave() { if (!await lobby.handOver()) lobby.close(); },
    };
  };
  return join;
}

const wait = () => vi.advanceTimersByTimeAsync(1500);

it.each([
  ['on the plaza', 0, 0],
  ['in the game lobby', 1, 1],
  ['on opposite sides of the gate', 0, 1],
] as const)('friends leave, return and change host %s', async (_, here, there) => {
  const join = friends();
  const host = join('Ari', true), heir = join('Bea');
  await wait();
  const friend = join('Cy');
  host.lobby.choose({ gentle: true });
  await wait();
  const share = async (all: (typeof host)[]) => {
    for (const { lobby, places } of all) {
      places.clear();
      const me = lobby.who[lobby.me];
      lobby.place(packPlace({ ...arrival(lobby.me), y: 0, vx: 0, vy: 0, vz: 0, grounded: true, speed: 0 }, me.name === 'Bea' ? here : there));
    }
    await wait();
    for (const { lobby, places, reason } of all) {
      expect(reason).toBe('');
      expect(lobby.who).toHaveLength(all.length);
      expect(places.size).toBe(all.length - 1);
      for (const [i, m] of lobby.who.entries()) {
        if (i !== lobby.me) expect(places.get(m.peer)).toBe(m.name === 'Bea' ? here : there);
        expect(m.wish).toBe(i !== lobby.me ? undefined : m.name === 'Bea' ? 'killer' : 'survivor');
      }
    }
  };
  await share([host, heir, friend]);
  await friend.leave();
  await wait();
  await share([host, heir]);
  const back = join('Cy');
  await wait();
  await share([host, heir, back]);

  host.lobby['turns'].took('key-Cy');
  host.lobby['rounds'].took('key-Cy', 'hermit');
  host.lobby['deck'].took('slides');
  const leaving = host.leave();
  await wait();
  await leaving;
  await share([heir, back]);
  expect(heir.lobby.hosting).toBe(true);
  expect(heir.lobby.rules).toEqual({ gentle: true });
  expect(heir.lobby['turns'].saved).toBe('["key-Cy"]');
  expect(heir.lobby.faces).toEqual([0, 'hermit']);
  expect(JSON.parse(heir.lobby['deck'].saved).last).toBe('slides');

  const maker = join('Ari');
  await wait();
  const all = [heir, back, maker];
  await share(all);
  expect(all.map((f) => f.lobby.hosting)).toEqual([true, false, false]);
  heir.lobby.start(3);
  await wait();
  for (let i = 0; i < 6; i++) heir.session!.tick(idleInput());
  await wait();
  expect(all.map((f) => f.session?.me)).toEqual([0, 1, 2]);
  expect(heir.session!.world.players[0].role).toBe('killer');
  all.forEach((f) => f.lobby.close());
});

it('sending somebody away still counts after the plaza changes hands', async () => {
  const join = friends();
  const host = join('Ari', true), heir = join('Bea'), removed = join('Cy');
  await wait();
  host.lobby.remove(host.lobby.who.findIndex((m) => m.name === 'Cy'));
  await wait();
  expect(removed.reason).toMatch(/full/);
  const leaving = host.leave();
  await wait();
  await leaving;
  const maker = join('Ari'), again = join('Cy'), stranger = join('Don');
  await wait();
  expect(heir.lobby.shut).toBe(true);
  expect([again.reason, stranger.reason]).toEqual([expect.stringMatching(/full/), expect.stringMatching(/full/)]);
  expect(maker.lobby.who.map((m) => m.name)).toEqual(['Bea', 'Ari']);
  maker.lobby.close();
  heir.lobby.close();
});
