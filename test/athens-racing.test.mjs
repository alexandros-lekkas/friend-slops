import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PAINTS, RaceRoom, isPose, readPose, writePose } from '../src/games/athens-racing/room';
import { ROOM_PAINTS } from '../src/games/athens-racing/race/Tools/z4-paints.js';

beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date', 'performance', 'setTimeout', 'setInterval'] }));
afterEach(() => void vi.useRealTimers());

/** Some browsers in one room, with the lines between them. The first hosts. */
function party(names, { late = [] } = {}) {
  const all = names.map((name, i) => ({ name, key: 'key-' + name, line: 'line-' + name, i, gone: false, over: [], heard: [], page: true }));
  let host = all[0];
  const here = () => [host, ...all.filter((p) => p !== host && !p.gone && !p.away)];
  const lobbyOf = (p) => ({
    code: 'ABCDE', get hosting() { return p === host; },
    get who() { return here().map((q) => ({ name: q.name, look: 0, peer: q === host && p === host ? '' : q.line, seat: -1 })); },
    get me() { return here().indexOf(p); },
    playerKey: (peer) => (peer ? here().find((q) => q.line === peer)?.key : p.key),
    tend() {},
    gate(peer, data) {
      const to = p === host ? here().find((q) => q !== host && q.line === peer) : host;
      if (!to || to.gone || p.gone) return;
      const from = p === host ? '' : p.line, message = JSON.parse(JSON.stringify(data));
      expect(Number.isSafeInteger(message.round)).toBe(true);
      to.heard.push(message.t);
      if (!to.deaf) to.room.receive(from, message);
    },
    cast(bytes) { for (const q of here()) if (q !== p) q.room.motion(p === host ? '' : p.line, bytes.slice()); },
  });
  const load = (p) => {
    p.log = [];
    p.poses = [];
    p.room.attach({
      look: { p: 'paint-' + p.name }, change() {}, start: () => p.log.push('start'), watch: () => p.log.push('watch'), lobby: () => p.log.push('lobby'),
      pose: (id, pose) => p.poses.push([id, pose]), react: (id, r) => p.log.push(`react ${id} ${r}`), hit: (from, x, y) => p.log.push(`hit ${from} ${x} ${y}`),
    });
  };
  for (const p of all) {
    const lobby = lobbyOf(p);
    p.room = new RaceRoom(() => (p.gone ? undefined : lobby), (winner) => p.over.push(winner));
    if (!late.includes(p.name)) load(p);
  }
  return {
    all, load,
    second(n = 1) { for (let i = 0; i < n; i++) { vi.advanceTimersByTime(1000); for (const p of all) if (!p.gone) for (let k = 0; k < 60; k++) p.room.tick(); } },
    warm(...who) { for (const p of who) p.room.countdown(); },
    leave(p) { p.gone = true; for (const q of here()) if (q !== p) q.room.members(); },
    host(p) { host = p; },
  };
}
const go = (g) => { g.all[0].room.start(); g.warm(...g.all); };

it('starts for everybody in the room at the same moment, and only when all are ready', () => {
  const g = party(['Ada', 'Bob', 'Cleo']), [a, b, c] = g.all;
  expect(b.room.canStart).toBe(false);
  a.room.start();
  expect(g.all.map((p) => p.log)).toEqual([['start'], ['start'], ['start']]);
  expect(new Set(a.room.players.map((p) => p.paint)).size).toBe(3);
  expect(a.room.players.map((p) => p.look?.p)).toEqual(['paint-Ada', 'paint-Bob', 'paint-Cleo']);
  g.warm(a, b);
  expect(a.room.startAt).toBeNull();
  expect(b.room.awaited).toEqual(['Cleo']);
  expect(a.room.countdown()).toBe(3);
  g.warm(c);
  expect(b.room.startAt).toBe(a.room.startAt);
  expect(a.room.startAt - Date.now()).toBe(3400);
  vi.advanceTimersByTime(2400);
  expect(c.room.countdown()).toBeCloseTo(1);
});

it('waits a minute for a slow computer, which then drives on its own clock', () => {
  const g = party(['Ada', 'Bob'], { late: ['Bob'] }), [a, b] = g.all;
  a.room.start();
  g.warm(a);
  g.second(58);
  expect(a.room.startAt).toBeNull();
  g.second(4);
  expect(a.room.startAt).not.toBeNull();
  g.second(20);
  g.load(b);
  expect(b.log).toEqual(['start']);
  expect(a.room.players[1].look.p).toBe('paint-Bob');
  expect(b.room.countdown()).toBeLessThan(0);
  // Much later there is nothing left to win: look on.
  b.room.detach();
  g.second(60);
  g.load(b);
  expect(b.log).toEqual(['watch']);
  expect(a.room.me.retired).toBeUndefined();
  expect(a.room.players[1].retired).toBe(true);
});

it('ends with the results of all, races again, and tells the plaza who won', () => {
  const g = party(['Ada', 'Bob']), [a, b] = g.all;
  go(g);
  g.second(5);
  a.room.finish(301.5);
  expect(b.room.done).toBe(false);
  b.room.finish(299.25);
  expect(a.room.done && b.room.done).toBe(true);
  expect(b.room.players.map((p) => p.time)).toEqual([301.5, 299.25]);
  const first = a.room.round;
  a.room.start();
  expect(b.room.round).toBe(a.room.round);
  expect(b.room.round).not.toBe(first);
  expect(b.room.players.some((p) => p.time)).toBe(false);
  expect(b.log).toEqual(['start', 'start']);
  g.warm(a, b);
  a.room.finish(300);
  b.room.finish(290);
  a.room.end();
  expect(a.over).toEqual([1]);
  expect(b.over).toEqual([1]);
  expect(b.room.meeting).toBe(0);
});

it('lets one walk back to the plaza while the others race, and asks them again for the next one', () => {
  const g = party(['Ada', 'Bob', 'Cleo']), [a, b, c] = g.all;
  go(g);
  b.room.end();
  expect(b.over).toEqual([undefined]);
  expect(a.over).toEqual([]);
  expect(c.room.players.find((p) => p.name === 'Bob').away).toBe(true);
  g.second(3);
  expect(b.room.meeting).toBe(0);
  a.room.finish(300);
  c.room.finish(301);
  g.second(31);
  expect(a.room.done).toBe(true);
  a.room.start();
  expect(b.room.meeting).toBe(a.room.meeting);
  expect(a.room.here.map((p) => p.name).sort()).toEqual(['Ada', 'Bob', 'Cleo']);
});

it('goes on when the host leaves in the middle, with places, results and the next race', () => {
  const g = party(['Ada', 'Bob', 'Cleo']), [a, b, c] = g.all;
  go(g);
  g.second(5);
  const at = b.room.startAt, round = b.room.round;
  // Bob crosses the line as the host disappears: nobody has written it down.
  a.deaf = true;
  b.room.finish(280);
  const kept = JSON.parse(JSON.stringify(a.room.save()));
  g.leave(a);
  g.host(b);
  b.room.goOn(kept);
  expect(b.room.leader).toBe(true);
  expect(b.room.startAt).toBe(at);
  expect(b.room.round).toBe(round);
  expect(b.room.me).toMatchObject({ name: 'Bob', time: 280, peer: '' });
  g.second(2);
  expect(c.room.players.map((p) => [p.name, !!p.away])).toEqual([['Ada', true], ['Bob', false], ['Cleo', false]]);
  expect(c.log).toEqual(['start']);
  c.room.finish(290);
  g.second(31);
  expect(b.room.done).toBe(true);
  b.room.start();
  expect(c.log).toEqual(['start', 'start']);
  expect(c.room.here.map((p) => p.name)).toEqual(['Bob', 'Cleo']);
});

it('goes on alone from what a guest knows, when nothing was kept', () => {
  const g = party(['Ada', 'Bob']), [a, b] = g.all;
  go(g);
  g.leave(a);
  g.host(b);
  b.room.goOn({}, true);
  expect(b.room.me.name).toBe('Bob');
  expect(() => new RaceRoom(() => undefined, () => {}).goOn({})).toThrow();
});

it('sends a car straight to every friend, in thirty bytes, and only from who drives it', () => {
  const g = party(['Ada', 'Bob', 'Cleo']), [a, b, c] = g.all;
  go(g);
  const own = { x: 812.34, y: -1450.5, z: 12.25, yaw: 2.5, pitch: 0.03, groundRoll: -0.02, s: 4321.4, speed: 40, lateral: 1, yawRate: 0.2 };
  b.room.frame(1000, own);
  for (const p of [a, b, c]) expect([0, 1, 2].map((row) => p.room.seatOf(row)).sort()).toEqual([0, 1, 2]);
  a.room.frame(1000, own);
  expect(b.poses[0][0]).toBe(a.room.id);
  c.poses.pop();
  for (const p of [a, c]) {
    expect(p.poses).toHaveLength(1);
    const [id, [, x, y, z, yaw, , , s]] = p.poses[0];
    expect(id).toBe(b.room.id);
    for (const [is, want] of [[x, 812.34], [y, -1450.5], [z, 12.25], [yaw, 2.5]]) expect(is).toBeCloseTo(want, 2);
    expect(s).toBeCloseTo(4321.4, 1);
  }
  // Somebody else's paint, an old race, twice the same: none of these moves a car.
  const good = writePose(parseInt(a.room.round.slice(0, 8), 16), 1, [9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect(isPose(good) && good.length).toBe(30);
  a.room.motion('line-Cleo', good);
  a.room.motion('line-Bob', writePose(1, 1, readPose(good).pose));
  expect(a.poses).toHaveLength(1);
  a.room.motion('line-Bob', good);
  a.room.motion('line-Bob', good);
  expect(a.poses).toHaveLength(2);
  // Twenty times a second at most, and once a second when it stands.
  b.room.frame(1010, own);
  b.room.frame(1100, own);
  expect(c.poses).toHaveLength(1);
});

it('passes on hits and gestures, and takes nothing from strangers', () => {
  const g = party(['Ada', 'Bob', 'Cleo']), [a, b, c] = g.all;
  a.room.setContact(true);
  go(g);
  expect(new Set(c.room.players.map((p) => p.grid)).size).toBe(3);
  vi.advanceTimersByTime(1000);
  b.room.sendHit(c.room.id, 2, -1);
  expect(c.log.at(-1)).toBe(`hit ${b.room.id} 2 -1`);
  vi.advanceTimersByTime(100);
  b.room.sendHit(c.room.id, 200, 0);
  expect(c.log.filter((x) => x.startsWith('hit'))).toHaveLength(1);
  vi.advanceTimersByTime(1000);
  c.room.react(2);
  expect(b.log.at(-1)).toBe(`react ${c.room.id} 2`);
  const { meeting } = a.room, before = JSON.stringify(a.room.players);
  for (const t of ['here', 'warm', 'finish', 'retire', 'hit', 'react', 'look']) a.room.receive('line-Nobody', { t, round: meeting, heat: a.room.round, time: 1, r: 1 });
  for (const time of [-1, 0, NaN, 1e9, 'x']) a.room.receive('line-Bob', { t: 'finish', round: meeting, heat: a.room.round, time });
  expect(JSON.stringify(a.room.players)).toBe(before);
});

it('says something at least every few seconds, or guests would take the host for gone', () => {
  const g = party(['Ada', 'Bob']), [, b] = g.all;
  go(g);
  b.heard.length = 0;
  g.second(4);
  expect(b.heard.length).toBeGreaterThanOrEqual(4);
});

it('has a paint for each of eight friends', () => {
  expect(ROOM_PAINTS).toHaveLength(PAINTS);
  const g = party(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  go(g);
  expect(new Set(g.all[7].room.players.map((p) => p.paint)).size).toBe(8);
});
