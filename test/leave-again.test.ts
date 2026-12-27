/** Closing the page and coming back: the old body must not stay in the list, and a phone that only sleeps stays. */
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { claimKey } from '../src/net/keep';
import { Lobby, type LobbyEvents, type Member } from '../src/net/lobby';
import { physicsReady } from '../src/sim/physics';
import { FakeNet } from './fakenet';
import { sameLuck } from './play';

beforeAll(() => physicsReady);
beforeEach(() => void (sameLuck(), vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] })));
afterEach(() => {
  for (const p of open.splice(0)) p.lobby.close();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const CODE = 'ABCDE';
const open: Page[] = [];
let n = 0;

class Page {
  lobby: Lobby;
  members: Member[] = [];
  reason = '';
  readonly id: string;
  constructor(readonly net: FakeNet, readonly name: string, readonly hosting = false, readonly key = `key-${name}`) {
    this.id = `${name}${++n}`;
    const on: LobbyEvents = {
      members: (list) => { this.members = list; },
      start: () => undefined,
      closed: (why) => { this.reason = why; },
    };
    this.lobby = new Lobby(CODE, hosting, { name, look: 1 }, on, net.join(this.id), key);
    open.push(this);
  }
}

function wait(seconds: number): void {
  for (let t = 0; t < seconds; t += 0.05) vi.advanceTimersByTime(50);
}

function room() {
  const net = new FakeNet();
  const host = new Page(net, 'Host', true);
  const guest = new Page(net, 'Guest');
  wait(1.2);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  return { net, host, guest };
}

it('a guest who closes the page is gone from the list before the line times out', () => {
  const { net, host, guest } = room();
  // The page is gone. The others would only see a dead line after Trystero's grace.
  net.leaveWait = 9000;
  guest.lobby.close('', true);
  wait(0.6);
  expect(host.members.map((m) => m.name)).toEqual(['Host']);
});

it('closing the page and joining again never shows three people', () => {
  const { net, host, guest } = room();
  net.leaveWait = 9000;
  guest.lobby.close('', true);
  const again = new Page(net, 'Guest', false, 'key-Guest');
  wait(0.8);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  expect(again.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  wait(9);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
});

it('joining again as a new key still drops the body that closed', () => {
  const { net, host, guest } = room();
  net.leaveWait = 9000;
  guest.lobby.close('', true);
  const again = new Page(net, 'Guest', false, 'key-Guest-again');
  wait(0.8);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  expect(host.members).toHaveLength(2);
  again.lobby.close();
});

it('a phone that sleeps for a moment stays in the list', () => {
  const { net, host, guest } = room();
  net.flap(CODE, guest.id, host.id, 800);
  wait(0.3);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  wait(1);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  expect(guest.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
});

it('coming back after the page has closed keeps the same key, even if the lock is a moment late', async () => {
  const held = new Set<string>();
  const locks = {
    request: (name: string, opts: { ifAvailable?: boolean; signal?: AbortSignal }, cb: (lock: object | null) => unknown) => {
      if (opts.ifAvailable && held.has(name)) return Promise.resolve(cb(null));
      if (held.has(name) && opts.signal) {
        return new Promise((done) => {
          const tryTake = () => {
            if (!held.has(name)) {
              held.add(name);
              done(cb({}));
            } else if (opts.signal?.aborted) done(cb(null));
            else setTimeout(tryTake, 20);
          };
          tryTake();
        });
      }
      held.add(name);
      return Promise.resolve(cb({}));
    },
  };
  const store = new Map<string, string>();
  const shelf = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  vi.stubGlobal('localStorage', shelf);
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  vi.stubGlobal('navigator', { locks });
  vi.stubGlobal('performance', { ...performance, getEntriesByType: () => [{ type: 'navigate' }] });

  const first = await claimKey(CODE);
  expect(first).toMatch(/^[A-Z]{16}$/);
  // The closed page still holds the lock for a moment. A new page does not share the first one's memory.
  vi.resetModules();
  const { claimKey: claimAgain } = await import('../src/net/keep');
  setTimeout(() => held.delete(`totem ${first}`), 200);
  const again = claimAgain(CODE);
  await vi.advanceTimersByTimeAsync(400);
  expect(await again).toBe(first);
});
