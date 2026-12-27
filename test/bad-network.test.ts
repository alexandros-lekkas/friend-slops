import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { HostSession } from '../src/net/session';
import { physicsReady } from '../src/sim/physics';
import { Bots } from '../src/sim/bots';
import { idleInput } from '../src/sim/game';
import { Browser, FakeNet, run } from './fakenet';
import { sameLuck } from './play';

// Keep async handovers on the pretend clock, with the same key checks as the room stories.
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

beforeAll(() => physicsReady);
beforeEach(() => {
  sameLuck();
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] });
  vi.spyOn(Bots.prototype, 'think').mockImplementation((player) => idleInput(player.aim));
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

const CODE = 'STORM';
async function pass(tabs: Browser[], seconds: number) {
  for (let t = 0; t < seconds * 4; t++) {
    run(tabs, 0.25);
    // Promise continuations for the saved round must run between clock advances.
    for (let i = 0; i < 8; i++) await Promise.resolve();
  }
}
function names(tab: Browser) { return tab.lobby.who.map((member) => member.name).sort(); }
function close(tabs: Browser[]) { tabs.forEach((tab) => tab.lobby.close('', true)); }

it.each([
  [50, 20, 0.05], [150, 120, 0.2], [400, 150, 0.1],
])('joins concurrently and plays with %i ms delay, jitter and loss', async (delay, jitter, loss) => {
  const net = new FakeNet({ delay, jitter, loss }, 9);
  const tabs = [new Browser(net, CODE, true, 'A'), new Browser(net, CODE, false, 'B'), new Browser(net, CODE, false, 'C')];
  await pass(tabs, 12);
  for (const tab of tabs) expect(names(tab)).toEqual(['A', 'B', 'C']);
  tabs[0].lobby.start(5);
  await pass(tabs, 12);
  for (const tab of tabs) expect(tab.session).toBeDefined();
  const host = tabs[0].host;
  Object.assign(host.game.world, { phase: 'play', killerWait: 0 });
  host.game.world.players.forEach((p, i) => { p.role = i === host.game.world.players.length - 1 ? 'killer' : 'survivor'; });
  host.game.killer!.stun = 1e5;
  const guest = tabs[1], seat = guest.session!.me;
  const before = { ...host.game.world.players[seat] };
  guest.press = () => ({ mz: 1 });
  await pass(tabs, 3);
  guest.press = () => ({});
  await pass(tabs, 4);
  const actual = host.game.world.players[seat], seen = guest.session!.world.players[seat];
  expect(Math.hypot(actual.x - before.x, actual.z - before.z)).toBeGreaterThan(0.5);
  expect(Math.hypot(actual.x - seen.x, actual.z - seen.z)).toBeLessThan(0.15);
  expect(new Set(tabs.map((tab) => tab.session!.me)).size).toBe(3);
  close(tabs);
});

it.each([3, 10, 40])('returns to the match after %i seconds without wifi', async (seconds) => {
  const net = new FakeNet({ delay: 50, jitter: 30, loss: 0.05 });
  const tabs = [new Browser(net, CODE, true, 'A'), new Browser(net, CODE, false, 'B'), new Browser(net, CODE, false, 'C')];
  await pass(tabs, 5);
  tabs[0].lobby.start(5);
  await pass(tabs, 5);
  const seat = tabs[1].session!.me;
  net.cut.add('B');
  await pass(tabs, seconds);
  net.cut.delete('B');
  tabs[1].lobby.online();
  await pass(tabs, 35);
  expect(tabs[0].session).toBeInstanceOf(HostSession);
  for (const tab of tabs) expect(names(tab)).toEqual(['A', 'B', 'C']);
  expect(tabs[1].session?.me).toBe(seat);
  expect(tabs[0].host.game.world.players.filter((p) => p.name === 'B' && !p.bot)).toHaveLength(1);
  close(tabs);
});

it.each(['A>B', 'B>A'])('recovers from a one-way host connection (%s)', async (line) => {
  const net = new FakeNet({ delay: 50, jitter: 30 });
  const tabs = [new Browser(net, CODE, true, 'A'), new Browser(net, CODE, false, 'B'), new Browser(net, CODE, false, 'C')];
  await pass(tabs, 5);
  tabs[0].lobby.start(5);
  await pass(tabs, 5);
  const seat = tabs[1].session!.me;
  net.silent.add(line);
  await pass(tabs, 10);
  net.silent.clear();
  await pass(tabs, 30);
  for (const tab of tabs) expect(names(tab)).toEqual(['A', 'B', 'C']);
  expect(tabs[1].session?.me).toBe(seat);
  expect(tabs.filter((tab) => tab.lobby.hosting)).toHaveLength(1);
  close(tabs);
});

it('a friend joining as the host disappears can join the next host', async () => {
  const net = new FakeNet({ delay: 150, jitter: 120, loss: 0.1 }, 4);
  const host = new Browser(net, CODE, true, 'A');
  const heir = new Browser(net, CODE, false, 'B');
  const friend = new Browser(net, CODE, false, 'C');
  await pass([host, heir, friend], 8);
  host.lobby.start(5);
  await pass([host, heir, friend], 12);
  const newcomer = new Browser(net, CODE, false, 'D');
  net.kill(CODE, 'A');
  const remaining = [heir, friend, newcomer];
  await pass(remaining, 65);
  expect(remaining.filter((tab) => tab.lobby.hosting)).toHaveLength(1);
  for (const tab of remaining) {
    expect(names(tab)).toEqual(['B', 'C', 'D']);
    expect(tab.session).toBeDefined();
  }
  expect(new Set(remaining.map((tab) => tab.session!.me)).size).toBe(3);
  close(remaining);
});

it('leaves the waiting room with an explanation if the only host disappears', async () => {
  const net = new FakeNet({ delay: 150, jitter: 120, loss: 0.1 }, 4);
  const host = new Browser(net, CODE, true, 'A');
  const friend = new Browser(net, CODE, false, 'B');
  await pass([host, friend], 8);
  const newcomer = new Browser(net, CODE, false, 'C');
  net.kill(CODE, 'A');
  await pass([friend, newcomer], 190);
  expect(friend.reason).toBeTruthy();
  expect(newcomer.reason).toBeTruthy();
  close([friend, newcomer]);
});

it('keeps the match after two hosts disappear one after the other', async () => {
  const net = new FakeNet({ delay: 150, jitter: 120, loss: 0.1 }, 5);
  const tabs = ['A', 'B', 'C', 'D'].map((name, i) => new Browser(net, CODE, i === 0, name));
  await pass(tabs, 8);
  tabs[0].lobby.start(5);
  await pass(tabs, 12);
  net.kill(CODE, 'A');
  const remaining = tabs.slice(1);
  await pass(remaining, 45);
  const heir = remaining.find((tab) => tab.lobby.hosting);
  expect(heir).toBeDefined();
  net.kill(CODE, heir!.id);
  const survivors = remaining.filter((tab) => tab !== heir);
  await pass(survivors, 50);
  expect(survivors.filter((tab) => tab.lobby.hosting)).toHaveLength(1);
  for (const tab of survivors) {
    expect(names(tab)).toEqual(survivors.map((other) => other.name).sort());
    expect(tab.session).toBeDefined();
  }
  expect(survivors[0].session!.me).not.toBe(survivors[1].session!.me);
  close(survivors);
});
