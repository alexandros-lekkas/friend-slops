import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sealed } from '../../../../test/sealing';
import { physicsReady } from '../../../sim/physics';
import { FakeNet } from '../../../../test/fakenet';
import { Lobby } from '../../../net/lobby';
import { Match, invited, type TableSession } from '../match';
import { idleInput } from '../party/types';
import { DAYS } from '../sim/world';

vi.mock('../../../net/heir', async (heir) => (await import('../../../../test/sealing')).watched(heir));

beforeEach(() => void vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => void vi.useRealTimers());

/** The usual plaza room, with only WebRTC replaced by a wire we can advance by hand. */
class Friend {
  room: Lobby;
  match?: Match;
  session?: TableSession;
  back = 0;
  constructor(net: FakeNet, i: number, key = 'key-' + i) {
    const name = 'Player ' + i;
    this.room = new Lobby('FRIEND', !i, { name, look: i }, {
      gatePlaying: () => !!this.match,
      waiting: () => this.match?.end(),
      members: () => this.match?.members(),
      start: () => { throw new Error('The island started'); },
      closed: () => { this.session = undefined; },
      gate: (peer, data) => {
        if (!this.room.hosting && invited(data)) this.open().join(data);
        else this.match?.receive(peer, data);
      },
    }, net.join(name), key);
  }
  open(): Match {
    return this.match = new Match(this.room, (s) => this.session = s, () => {
      this.back++;
      this.match = this.session = undefined;
    });
  }
  tick(): void {
    if (!this.match?.ready() || !this.session) return;
    this.session.tick({ ...idleInput(), mx: this.room.hosting ? 0 : 1 });
    this.session.frame(1);
    this.session.take();
  }
}

it.each([2, 8])('plays five nights with %i friends, then starts again in the same room', (n) => {
  const net = new FakeNet({ delay: 10 });
  const friends = Array.from({ length: n }, (_, i) => new Friend(net, i));
  const [host] = friends;
  const step = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      for (const f of friends) f.tick();
      vi.advanceTimersByTime(17);
    }
  };
  step(90);
  expect(host.room.who).toHaveLength(n);
  host.open().start();
  step(20);
  const w = host.session!.world;
  expect(w.phase).toBe('day');
  for (const f of friends) {
    expect(f.session!.world.players[f.session!.me].name).toBe(f.room.who[f.room.me].name);
  }
  const guest = friends.at(-1)!;
  const seat = guest.session!.me;
  const x = w.players[seat].x;
  if (n > 2) {
    const [left] = friends.splice(1, 1);
    left.room.close();
    step(30);
    expect(w.players.filter((p) => p.here)).toHaveLength(n - 1);
    expect(guest.session!.me).toBe(seat);
    expect(host.match!.seatOf(n - 2)).toBe(seat);
    expect(guest.match!.seatOf(n - 2)).toBe(seat);
  }
  step(12);
  expect(w.players[seat].x).not.toBe(x);
  for (let day = 1; day <= DAYS; day++) {
    expect(w.day).toBe(day);
    w.until = w.clock;
    step(3);
    if (w.dragging) w.until = w.clock;
    step(9);
    for (const f of friends) {
      expect(f.session!.world.phase).toBe(day === DAYS ? 'over' : 'night');
      if (day !== DAYS) f.session!.act({ k: 'ready' });
    }
    step(6);
  }
  step(730);
  for (const f of friends) expect(f.back).toBe(1);
  host.open().start();
  step(20);
  for (const f of friends) expect(f.session!.world.day).toBe(1);
  host.match!.end();
  step(3);
  for (const f of friends) { expect(f.back).toBe(2); f.room.close(); }
});

function advance(host: Friend, ticks = 90) {
  for (let i = 0; i < ticks; i++) {
    host.tick();
    vi.advanceTimersByTime(17);
  }
}

it('admits a late friend before inviting them and repeats until acknowledged', () => {
  const net = new FakeNet();
  const host = new Friend(net, 0);
  new Friend(net, 2);
  advance(host);
  host.open().start();
  advance(host);
  net.keep = true;
  const guest = new Friend(net, 1);
  const join = vi.spyOn(guest, 'open');
  vi.spyOn(Match.prototype, 'join').mockImplementationOnce(() => {});
  advance(host, 240);
  const sent = net.log.filter((m) => m.to === 'Player 1').map((m) => (m.message as { t: string }).t);
  expect(sent.indexOf('lobby')).toBeGreaterThanOrEqual(0);
  expect(sent.indexOf('gate')).toBeGreaterThan(sent.indexOf('lobby'));
  expect(join).toHaveBeenCalledTimes(2);
  expect(guest.session?.me).toBe(2);
});

it('restores a returning key on a different peer without giving it a new purse', () => {
  const net = new FakeNet();
  const host = new Friend(net, 0), guest = new Friend(net, 1);
  advance(host);
  host.open().start();
  advance(host);
  const p = host.session!.world.players[1];
  p.cash = 123;
  guest.room.close();
  advance(host);
  const back = new Friend(net, 2, 'key-1');
  advance(host);
  expect(back.session?.me).toBe(1);
  expect(back.session?.world.players[1].cash).toBe(123);
});

it('can hand on the plaza without handing on private casino state', () => {
  const net = new FakeNet();
  const host = new Friend(net, 0), guest = new Friend(net, 1);
  advance(host);
  host.open().start();
  advance(host);
  expect(host.room.pack()).toBeDefined();
  expect(JSON.parse(host.room.pack()!).match).toBeUndefined();
  host.room.close('', true);
  advance(guest);
  expect(guest.back).toBe(1);
  expect(guest.session).toBeUndefined();
});

it('reopens the plaza with two late friends if the host tab disappears', async () => {
  await physicsReady;
  const net = new FakeNet();
  const host = new Friend(net, 0);
  await sealed();
  advance(host);
  host.open().start();
  advance(host);
  const a = new Friend(net, 1), b = new Friend(net, 2);
  advance(host);
  await sealed();
  advance(host);
  expect([a.session?.me, b.session?.me]).toEqual([1, 2]);
  host.room.close('', true);
  vi.advanceTimersByTime(18000);
  await sealed();
  vi.advanceTimersByTime(3000);
  expect([a.back, b.back]).toEqual([1, 1]);
  const [next] = [a, b].filter((f) => f.room.hosting);
  for (const f of [a, b]) expect(f.room.who).toHaveLength(2);
  next.open().start();
  advance(next);
  for (const f of [a, b]) expect(f.session?.world.phase).toBe('day');
});

it('returns both friends to the same plaza when their host hands over', async () => {
  await physicsReady;
  const net = new FakeNet();
  const host = new Friend(net, 0), a = new Friend(net, 1), b = new Friend(net, 2);
  advance(host);
  host.open().start();
  advance(host);
  const handed = host.room.handOver();
  await sealed();
  vi.advanceTimersByTime(100);
  await sealed();
  vi.advanceTimersByTime(2500);
  expect(await handed).toBe(true);
  expect([a.back, b.back]).toEqual([1, 1]);
  expect([a, b].filter((f) => f.room.hosting)).toHaveLength(1);
  for (const f of [a, b]) expect(f.room.who).toHaveLength(2);
});

it('seats a replacement in a full room as soon as the old bet settles', () => {
  const net = new FakeNet();
  const [host, left, ...others] = Array.from({ length: 8 }, (_, i) => new Friend(net, i));
  advance(host);
  host.open().start();
  advance(host);
  const w = host.session!.world, seat = left.session!.me;
  const table = w.tables[0];
  table.bets.push({ p: seat, amt: 10, pick: 0 });
  left.room.close();
  advance(host, 5);
  const next = new Friend(net, 8);
  const opened = vi.spyOn(next, 'open');
  advance(host, 30);
  expect(next.room.who).toHaveLength(8);
  expect(next.session).toBeUndefined();
  expect(w.players).toHaveLength(8);
  table.bets.length = 0;
  advance(host, 90);
  expect(next.session?.me).toBe(seat);
  expect(opened).toHaveBeenCalledOnce();
  expect(others[0].match?.seatOf(7)).toBe(seat);
});
