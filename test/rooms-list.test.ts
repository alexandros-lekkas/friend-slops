/** The rest of a friends' room: Start twice, one gate, names, a full room, the host leaving, bad places, a phone that sleeps. */
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { GATES, gatePoint, packPlace, readPlace, throughGate, type Walker } from '../src/plaza/layout';
import { Lobby, type LobbyEvents, type Member } from '../src/net/lobby';
import { GuestSession, HostSession, type Session } from '../src/net/session';
import { physicsReady } from '../src/sim/physics';
import { FakeNet, tickAlone } from './fakenet';
import { idleInput } from '../src/sim/game';
import { sameLuck } from './play';

beforeAll(() => physicsReady);
beforeEach(() => void (sameLuck(), vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] })));
afterEach(() => {
  for (const p of open.splice(0)) p.lobby.close();
  vi.useRealTimers();
});

const CODE = 'LISTA';
const open: Page[] = [];
let n = 0;
const somebody = (x = 0, z = 12.5): Walker => ({ x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, speed: 0, grounded: true });

class Page {
  session?: Session;
  lobby: Lobby;
  members: Member[] = [];
  places: Uint8Array[] = [];
  reason = '';
  starts = 0;
  readonly id: string;
  constructor(readonly net: FakeNet, readonly name: string, readonly hosting = false, look = 1, key = `key-${name}`) {
    this.id = `${name}${++n}`;
    const on: LobbyEvents = {
      members: (list) => { this.members = list; },
      start: (s) => { this.session = s; this.starts++; },
      closed: (why) => { this.reason = why; this.session = undefined; },
      place: (_peer, bytes) => { this.places.push(bytes.slice()); },
    };
    this.lobby = new Lobby(CODE, hosting, { name, look }, on, net.join(this.id), key);
    open.push(this);
  }
  get host() { return this.session as HostSession; }
  get guest() { return this.session as GuestSession; }
}

function wait(seconds: number): void {
  for (let t = 0; t < seconds; t += 0.05) vi.advanceTimersByTime(50);
}

function room(names: string[], weather = {}) {
  const net = new FakeNet(weather);
  const all = names.map((name, i) => new Page(net, name, i === 0));
  wait(1.2);
  return { net, host: all[0], all, guests: all.slice(1) };
}

it('Start pressed twice keeps one match', () => {
  const { host, guests: [g] } = room(['Host', 'Guest']);
  host.lobby.start(5);
  wait(0.4);
  const first = host.host.match;
  for (let i = 0; i < 10; i++) {
    tickAlone(host.host, idleInput());
    wait(0.05);
    g.session?.frame(1);
  }
  expect(host.host.match).toBe(first);
  expect(g.starts).toBe(1);
  expect(g.session?.world.map).toBe(host.session?.world.map);
});

it.each(GATES)('two friends can stand together at $game', (g) => {
  const door = GATES.indexOf(g) + 1;
  const a = somebody(...gatePoint(g, 18.2, 0.4)), b = somebody(...gatePoint(g, 18.2, -0.4));
  expect(throughGate(a.x, a.z)).toBe(g);
  expect(throughGate(b.x, b.z)).toBe(g);
  expect(readPlace(packPlace(a, door))!.room).toBe(door);
  expect(readPlace(packPlace(b, door))!.room).toBe(door);
  const { host, guests: [one, two] } = room(['Host', 'Ann', 'Bob']);
  one.lobby.place(packPlace(a, door));
  two.lobby.place(packPlace(b, door));
  wait(0.3);
  const rooms = host.places.map((p) => readPlace(p)?.room);
  expect(rooms.filter((r) => r === door).length).toBeGreaterThanOrEqual(2);
});

it('names with odd letters stay readable', () => {
  const net = new FakeNet();
  const host = new Page(net, 'Host', true);
  wait(0.2);
  const greek = new Page(net, 'Νίκος');
  const marks = new Page(net, 'Zoë');
  const hidden = new Page(net, 'An\u200Bn');
  wait(1.2);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Νίκος', 'Zoë', 'Ann']);
  greek.lobby.close();
  marks.lobby.close();
  hidden.lobby.close();
});

it('the ninth friend hears that the room is full', () => {
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const { net, host } = room(names);
  expect(host.members).toHaveLength(8);
  const ninth = new Page(net, 'I');
  wait(1.2);
  expect(ninth.reason).toMatch(/full/);
  expect(host.members).toHaveLength(8);
});

it('when the host leaves the plaza, a friend goes on hosting', async () => {
  const { host, guests } = room(['Host', 'Ann', 'Bob']);
  const taken = host.lobby.handOver();
  wait(1);
  expect(await taken).toBe(true);
  wait(1);
  expect(guests.every((g) => !g.reason)).toBe(true);
  expect(guests.some((g) => g.lobby.hosting)).toBe(true);
  for (const g of guests) expect(g.members.map((m) => m.name).sort()).toEqual(['Ann', 'Bob']);
});

it('nonsense, huge and too many place messages do not move anybody', () => {
  const { net, host, guests: [g] } = room(['Host', 'Guest']);
  const stranger = net.join('troll')(CODE, false, { joined() {}, host() {}, left() {}, told() {}, tossed() {}, failed() {} });
  wait(0.2);
  const huge = new Uint8Array(4000);
  huge[0] = 0xb7;
  stranger.toss(host.id, huge);
  stranger.toss(host.id, new Uint8Array([1, 2, 3]));
  stranger.toss(host.id, packPlace(somebody(40, 0)));
  for (let i = 0; i < 400; i++) stranger.toss(host.id, packPlace(somebody(1, 8)));
  wait(0.3);
  expect(host.places.every((p) => p.length === 12)).toBe(true);
  expect(host.places.length).toBeLessThan(200);
  g.lobby.place(packPlace(somebody(3, 7)));
  wait(0.2);
  expect(host.places.some((p) => readPlace(p)?.x === 3)).toBe(true);
  stranger.close();
});

it('a phone that sleeps and comes back is still in the room', () => {
  const { net, host, guests: [g] } = room(['Host', 'Guest']);
  net.flap(CODE, g.id, host.id, 800);
  wait(0.3);
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  wait(1);
  g.lobby.wake();
  wait(2);
  expect(g.reason).toBe('');
  expect(host.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
  expect(g.members.map((m) => m.name)).toEqual(['Host', 'Guest']);
});

it('a friend returns to the plaza after a lossy connection goes away', () => {
  const { net, host, guests: [g, other] } = room(['Host', 'Guest', 'Other'], { delay: 150, jitter: 120, loss: 0.1 });
  wait(5);
  net.cut.add(g.id);
  wait(10);
  net.cut.delete(g.id);
  g.lobby.online();
  wait(30);
  for (const page of [host, g, other]) {
    expect(page.members.map((m) => m.name).sort()).toEqual(['Guest', 'Host', 'Other']);
    expect(page.reason).toBe('');
  }
  for (let i = 0; i < 10; i++) {
    g.lobby.place(packPlace(somebody(3, 7)));
    wait(0.2);
  }
  wait(1);
  expect(host.places.some((p) => readPlace(p)?.x === 3)).toBe(true);
});
