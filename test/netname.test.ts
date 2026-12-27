/** Whoever joins again comes back under a new name (src/net/stale.ts), while the others may still hold its old line. */
import '../src/net/stale';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Connect } from '../src/net/link';
import { Lobby, type LobbyEvents, type Member } from '../src/net/lobby';
import { HostSession, type Session } from '../src/net/session';
import { TICK, idleInput, type Input } from '../src/sim/game';
import { setMovable } from '../src/sim/island';
import { physicsReady } from '../src/sim/physics';
import { propSolids } from '../src/sim/props';
import { FakeNet } from './fakenet';
import { sameLuck } from './play';
import { sealed } from './sealing';

vi.mock('../src/net/heir', async (heir) => (await import('./sealing')).watched(heir));

beforeAll(() => physicsReady);
beforeEach(() => void (sameLuck(), vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] })));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const CODE = 'ABCDE';

/** A browser as main.ts runs it: it keeps the island while the host is away, and the pack for a reload. */
class Tab {
  session?: Session;
  lobby!: Lobby;
  pack?: string;
  running = false;
  reason = '';
  starts = 0;
  /** Its browser has been told that the room is its own. */
  owns = false;
  count = 0;
  look = 1;
  fresh?: number;
  keys: Partial<Input> = {};
  constructor(readonly net: FakeNet, readonly name: string, readonly hosting = false, readonly resting = false, fresh?: number) {
    this.fresh = fresh;
    this.open();
  }
  open(hosting = this.hosting, resting = this.resting): void {
    this.reason = '';
    this.session = undefined;
    const on: LobbyEvents = {
      members: (_list: Member[], playing) => {
        this.running = playing;
        if (!playing && !this.lobby?.hosting) this.session = undefined;
      },
      start: (s) => { this.session = s; this.starts++; },
      closed: (why) => { this.reason = why; this.session = undefined; },
      waiting: () => undefined,
      keep: (pack) => { this.pack = pack; this.owns = true; },
    };
    this.lobby = new Lobby(CODE, hosting, { name: this.name, look: this.look, ...(this.fresh && { fresh: this.fresh }) }, on, this.named, `key-${this.name}`, this.pack, resting);
  }
  /** As the library with rightTime (vite.config.ts): another name for each joining but the first. The old line may hang on for a while. */
  private named: Connect = (code, hosting, on) => {
    if ((globalThis as unknown as { newName(): boolean }).newName() || !this.count) this.count++;
    const link = this.net.join(`${this.name}${this.count}`)(code, hosting, on);
    return { ...link, making: () => this.making, drop: (peer) => { this.dropped.push(peer); link.drop!(peer); }, close: () => void setTimeout(() => link.close(), this.hangs) };
  };
  hangs = 0;
  making = false;
  /** Lines given up as dead. */
  dropped: string[] = [];
  get host() { return this.session as HostSession; }
  get me() { return this.session!.world.players[this.session!.me]; }
  tick(): void {
    if (!this.session) return;
    if (this.session instanceof HostSession) setMovable(propSolids(this.session.game.world.props));
    if (this.lobby.hosting || !this.lobby.awaited) this.session.tick({ ...idleInput(), ...this.keys });
    this.session.frame(1);
  }
}
function run(tabs: Tab[], seconds: number, until?: () => unknown): number {
  for (let t = 0; t < seconds; t += TICK) {
    if (until?.()) return t;
    for (const b of tabs) b.tick();
    vi.advanceTimersByTime(TICK * 1000);
  }
  return seconds;
}
/** The same, with time to seal and open. */
async function flow(tabs: Tab[], seconds: number, until?: () => unknown): Promise<number> {
  for (let t = 0; t < seconds; t += 0.25) {
    if (until?.()) return t;
    run(tabs, 0.25);
    await sealed();
  }
  return seconds;
}
function room(guests: number) {
  const net = new FakeNet({ delay: 20, jitter: 10 });
  const host = new Tab(net, 'Host', true);
  const all = [host, ...Array.from({ length: guests }, (_, i) => new Tab(net, `G${i + 1}`))];
  run(all, 1);
  return { net, host, all, g: all.slice(1) };
}

const seated = (host: Tab) => host.host.game.world.players.filter((p) => !p.bot).length;

it('a friend who slept in the middle of a match has the same body again, and nobody else moves', () => {
  const { host, all, g } = room(2);
  host.lobby.start(5);
  run(all, 2);
  const seats = g.map((b) => b.session!.me), roles = host.host.game.world.players.map((p) => p.role);
  const [away] = g;
  for (let n = 0; n < 3; n++) {
    away.hangs = 8000;
    const was = away.count;
    away.lobby.wake();
    expect(away.count).toBe(was + 1);
    expect(run(all, 10, () => away.session && !away.lobby.awaited && seated(host) === 3)).toBeLessThan(4);
    // Also when the old line is seen to be dead at last.
    run(all, 12);
    expect(g.map((b) => b.session!.me)).toEqual(seats);
    expect(host.host.game.world.players.map((p) => p.role)).toEqual(roles);
    expect(seated(host)).toBe(3);
    expect(host.lobby.who.length).toBe(3);
  }
});
it('a host who slept for a moment in a match goes on with it, with everybody in their own body', async () => {
  const { host, all, g } = room(2);
  host.lobby.start(5);
  run(all, 2);
  const seats = g.map((b) => b.session!.me), roles = host.host.game.world.players.map((p) => p.role), { time } = host.host.game.world;
  host.hangs = 8000;
  host.lobby.wake();
  await flow(all, 30, () => host.lobby.hosting && host.session && g.every((b) => b.session && !b.lobby.awaited));
  await flow(all, 10);
  const boss = all.find((b) => b.lobby.hosting)!;
  expect(all.filter((b) => b.lobby.hosting).length).toBe(1);
  expect(g.map((b) => b.session!.me)).toEqual(seats);
  expect(boss.host.game.world.players.map((p) => p.role)).toEqual(roles);
  expect(boss.host.game.world.time).toBeGreaterThan(time);
  expect(seated(boss)).toBe(3);
});
it('a host who slept in the waiting room is one person, and so are the friends', () => {
  const { host, all, g } = room(2);
  host.hangs = 8000;
  host.lobby.wake();
  expect(run(all, 20, () => host.lobby.who.length === 3)).toBeLessThan(12);
  run(all, 15);
  for (const b of all) expect(b.lobby.who.map((w) => w.name).sort()).toEqual(['G1', 'G2', 'Host']);
  host.lobby.start(5);
  run(all, 2);
  for (const b of g) expect(b.session).toBeDefined();
});

/** 300 ms there and back, and one message in ten is lost. What is still on its way when somebody goes is lost with them, and the others see it only after ten seconds. */
const bad = { delay: 150, jitter: 100, loss: 0.1 };
/** What proof.ts keeps in the tab of whoever made the room: they could open it again. */
const keepsRoom = () => {
  const kept = new Map([['room', JSON.stringify({ code: CODE })]]);
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
};
const one = (all: Tab[]) => all.filter((b) => b.lobby.hosting).length === 1 && all.every((b) => b.lobby.who.length === all.length);

it.each([true, false])('a host who leaves and opens the same link again in the same tab is a guest among the friends (in a match: %s)', async (match) => {
  keepsRoom();
  const { net, host, all, g } = room(2);
  if (match) host.lobby.start(5);
  await flow(all, 12);
  const seat = host.session?.me;
  // Every other message has to be sent again, and what the line then loses is lost.
  Object.assign(net.weather, bad, { loss: 0.5 });
  net.leaveWait = 9000;
  net.stale = 30_000;
  const gone = host.lobby.handOver();
  host.session = undefined;
  // Somebody has it before the one who left lets go of the line, however bad that is.
  expect(await flow(all, 10, () => g.some((b) => b.lobby.hosting))).toBeLessThan(5);
  let went = false;
  void gone.then((taken) => { went = taken; });
  await flow(all, 1.5);
  expect(went).toBe(true);
  net.weather.loss = 0.1;
  host.pack = undefined;
  host.open(false);
  const took = await flow(all, 30, () => one(all) && (!match || all.every((b) => b.session && !b.lobby.awaited)));
  expect(took).toBeLessThan(6);
  expect(host.lobby.hosting).toBe(false);
  if (match) expect(host.session!.me).toBe(seat);
  // Also when the old line is seen to be dead at last.
  await flow(all, 25);
  expect(one(all)).toBe(true);
  expect(host.lobby.hosting).toBe(false);
});

it('a host who is back on a slow line is not cut off again for the silence before', async () => {
  const { net, host, all, g } = room(2);
  host.lobby.start(5);
  await flow(all, 12);
  const seats = g.map((b) => b.session!.me);
  // Every other message has to be sent again, so it takes a while from the first word of the host to the match.
  Object.assign(net.weather, { delay: 200, loss: 0.5 });
  // The page is gone, and nobody has seen it yet when the new one is there.
  host.hangs = 16_000;
  host.lobby.close('', true);
  host.session = undefined;
  await flow(g, 13.5);
  for (const b of g) expect(b.lobby.awaited).toBe('Host');
  host.open(true);
  await flow(all, 12, () => all.every((b) => b.session && !b.lobby.awaited) && one(all));
  await flow(all, 5);
  for (const b of g) expect(b.dropped).not.toContain('Host2');
  expect(g.map((b) => b.session!.me)).toEqual(seats);
  expect(one(all)).toBe(true);
});

it('whoever could open the room again does not while friends are only just coming into reach', async () => {
  keepsRoom();
  const { net, host, all } = room(2);
  await flow(all, 12);
  void host.lobby.handOver();
  await flow(all, 3);
  host.pack = undefined;
  // Their line is being made for all of the first 15 seconds.
  net.deaf = true;
  host.making = true;
  host.open(false);
  await flow(all, 20);
  expect(host.lobby.hosting).toBe(false);
  // Nobody comes of it: then the room is theirs again.
  host.making = false;
  await flow(all, 2);
  expect(host.lobby.hosting).toBe(true);
});
