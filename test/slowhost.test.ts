/** A host whose phone is busy takes long to answer. Guests must not start over each time they are nearly there. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Connect } from '../src/net/link';
import { Lobby } from '../src/net/lobby';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** The line works after `line` ms and the host proves itself after `proof` ms, each time from the start. */
const slow = (line: number, proof: number) => {
  let calls = 0;
  const join: Connect = (_code, _hosting, on) => {
    calls++;
    const from = performance.now();
    const told: ReturnType<typeof setTimeout>[] = [];
    told.push(setTimeout(() => on.joined('host'), line), setTimeout(() => on.host('host'), proof));
    return {
      making: () => performance.now() - from > 2000 && performance.now() - from < line,
      tell: () => told.push(setTimeout(() => on.told('host', { t: 'lobby', members: [{ name: 'Ann', look: 0 }], playing: false }), 50)),
      toss: () => undefined,
      close: () => told.forEach(clearTimeout),
    };
  };
  return { join, calls: () => calls };
};
const enter = (join: Connect) => {
  let joined = false;
  let closed = '';
  const lobby = new Lobby('ABCDE', false, { name: 'Bob', look: 1 }, { members: () => (joined = true), start: () => undefined, closed: (why) => (closed = why) }, join, 'k');
  return { lobby, joined: () => joined, closed: () => closed };
};

it.each([[3000, 11000], [12000, 13000], [20000, 21000], [27000, 28000]])('gets in when the line takes %i ms and the proof %i', async (line, proof) => {
  const net = slow(line, proof);
  const guest = enter(net.join);
  await vi.advanceTimersByTimeAsync(45000);
  expect(guest.closed()).toBe('');
  expect(guest.joined()).toBe(true);
  expect(net.calls()).toBe(1);
  guest.lobby.close();
});
it('still gives up on somebody who never answers', async () => {
  const guest = enter(slow(3000, 1e9).join);
  await vi.advanceTimersByTimeAsync(60000);
  expect(guest.closed()).not.toBe('');
});

it('repeats a missed introduction and clears the warning before greeting the host', async () => {
  const events: string[] = [];
  const join: Connect = (_code, _hosting, on) => {
    setTimeout(() => on.joined('host'), 1000);
    return {
      ask: peer => on.host(peer),
      tell: peer => {
        events.push('hello');
        on.failed('peer'); // another line failed while this one was working
        on.told(peer, { t: 'lobby', members: [{ name: 'Ann', look: 0 }], playing: false });
      },
      toss() {}, close() {},
    };
  };
  const lobby = new Lobby('ABCDE', false, { name: 'Bob', look: 1 }, {
    found: () => events.push('found'), members: () => events.push('joined'), start() {}, closed() {},
  }, join, 'k');
  await vi.advanceTimersByTimeAsync(16000);
  expect(events).toEqual(['found', 'hello', 'joined']);
  lobby.close();
});

it.each([4100, 9800])('keeps the offer to a reloading host until the answer at %i ms', async (answer) => {
  let calls = 0;
  let joined = 0;
  const join: Connect = (_code, _hosting, on) => {
    if (++calls > 1) return { tell() {}, toss() {}, close() {} };
    const greet = (peer: string) => { on.joined(peer); on.host(peer); };
    const first = setTimeout(() => greet('old'), 50);
    const left = setTimeout(() => on.left('old'), 100);
    // The guest sends its offer before the remote description is available.
    const back = setTimeout(() => greet('new'), answer);
    return {
      making: () => performance.now() >= 3000 && performance.now() < answer,
      tell: peer => on.told(peer, { t: 'lobby', members: [{ name: 'Ann', look: 0 }], playing: false }),
      toss() {},
      close() { [first, left, back].forEach(clearTimeout); },
    };
  };
  const lobby = new Lobby('ABCDE', false, { name: 'Bob', look: 1 }, {
    members: () => joined++, start() {}, closed() {},
  }, join, 'k');
  await vi.advanceTimersByTimeAsync(12000);
  expect([calls, joined]).toEqual([1, 2]);
  lobby.close();
});
