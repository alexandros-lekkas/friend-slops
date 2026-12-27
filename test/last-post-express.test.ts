import { expect, it } from 'vitest';
import { parcel, clear } from '../src/games/last-post-express/rules';
import { idleInput } from '../src/games/party/types';
import { HostSession, GuestSession, type Snap } from '../src/games/party/session';
import { Match } from '../src/games/party/match';
import type { Session } from '../src/games/party/session';
import type { Train, ParcelEvent } from '../src/games/last-post-express/rules';

function aboard(n = 4) {
  const game = parcel.create();
  for (let i = 0; i < n; i++) game.join(`Passenger ${i}`, i);
  // Who begins is drawn by lot. Here it is the first.
  game.world.state.turn = 0;
  game.world.clock = 3; game.step();
  return game;
}
it('passes on contact without restarting the fuse, and prevents an immediate pass back', () => {
  const game = aboard(), w = game.world;
  Object.assign(w.players[0], { x: 0, z: 0 }); Object.assign(w.players[1], { x: .5, z: 0 });
  const deadline = w.state.deadline;
  w.clock = w.state.safeUntil; game.step();
  expect(w.state.holder).toBe(1); expect(w.state.deadline).toBe(deadline);
  for (let i = 0; i < 50; i++) game.step();
  expect(w.state.holder).toBe(1); expect(w.state.passes).toBe(1);
  for (let i = 0; i < 15; i++) game.step();
  expect(w.state.holder).toBe(0);
});
it('does not pass through the carriage partition or to a soot-covered passenger', () => {
  const game = aboard(), w = game.world;
  Object.assign(w.players[0], { x: 2, z: 4.6 }); Object.assign(w.players[1], { x: 2, z: 5.4 });
  w.clock = w.state.safeUntil; game.step(); expect(w.state.holder).toBe(0);
  w.state.out.push(1); Object.assign(w.players[1], { x: 2, z: 4.65 }); game.step();
  expect(w.state.holder).toBe(0);
});
it('expiry eliminates the holder even if they touch somebody on that tick', () => {
  const game = aboard(2), w = game.world;
  Object.assign(w.players[0], { x: 0, z: 0 }); Object.assign(w.players[1], { x: .2, z: 0 });
  w.clock = w.state.deadline; game.step();
  expect(w.state.out).toEqual([0]); expect(w.state.winner).toBe(1);
  // The last bang is worth watching.
  expect(parcel.over(w)).toBe(false);
  for (let i = 0; i < 60 * 3 && !parcel.over(w); i++) game.step();
  expect(parcel.over(w)).toBe(true); expect(w.state.out).toEqual([0]);
});
it('keeps guests and hosts on the same faster movement and solid furniture', () => {
  const game = aboard(), w = game.world, p = w.players[0];
  Object.assign(p, { x: 0, z: 0 });
  const predicted = { ...p }, keys = { ...idleInput(), mx: 1 };
  for (let i = 0; i < 25; i++) { game.drive(0, keys); parcel.predict(predicted, p, keys, w.clock, w); }
  expect(predicted.x).toBe(p.x); expect(predicted.z).toBe(p.z);
  const plain = { ...p, id: 1, x: 0, vx: 0 }, fast = { ...plain, id: 0 };
  for (let i = 0; i < 20; i++) { parcel.predict(plain, plain, keys, w.clock, w); parcel.predict(fast, fast, keys, w.clock, w); }
  expect(fast.x).toBeGreaterThan(plain.x * 1.15);
  Object.assign(p, { x: 0, z: 2, vx: 0 });
  for (let i = 0; i < 100; i++) game.drive(0, keys);
  expect(clear(p.x, p.z, .299)).toBe(true); expect(p.x).toBeCloseTo(1.6);
});
it('a departed holder hands over the same ticking parcel and resumed worlds stay identical', () => {
  const original = aboard(), w = original.world;
  original.leave(w.state.holder); original.step();
  expect(w.state.holder).toBe(1);
  const resumed = parcel.load!(structuredClone(w), undefined);
  for (let i = 0; i < 100; i++) { original.step(); resumed.step(); }
  expect(resumed.world).toEqual(w);
});
it.each([2, 4, 8])('finishes a deterministic %i-passenger bot match in one to two minutes', (n) => {
  const game = aboard(n), w = game.world;
  for (const p of w.players) p.bot = true;
  while (!parcel.over(w) && w.clock < 125) game.step();
  expect(parcel.over(w)).toBe(true);
  expect(w.clock).toBeGreaterThanOrEqual(60); expect(w.clock).toBeLessThan(100);
  expect(w.state.out).toHaveLength(n - 1); expect(w.state.passes).toBeGreaterThan(n);
  expect(w.state.out).not.toContain(w.state.winner);
  expect(w.players.every((p) => clear(p.x, p.z, .299))).toBe(true);
});
it('fills practice with bots and sends the public parcel and soot state to a guest', () => {
  const snapshots: Snap[] = [], host = new HostSession(parcel, 0, (_, s) => snapshots.push(structuredClone(s)));
  host.game.join('One', 0); host.add('B', host.game.join('Two', 1)); parcel.start!(host.game);
  expect(host.world.players).toHaveLength(4);
  for (let i = 0; i < 240; i++) host.tick(idleInput());
  const guest = new GuestSession(parcel, 1, snapshots.shift()!, () => {});
  for (const snapshot of snapshots) guest.receive(snapshot);
  expect(guest.world.state).toEqual(host.world.state);
});

it('continues the fuse, soot and bot seats when a guest becomes host', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const wire = { a: [] as object[], b: [] as object[] };
  const room = { hosting: true, who, me: 0, gate: (_: string, m: object) => wire.b.push(m), playerKey: (p: string) => p || 'a' };
  const theirs = { hosting: false, who, me: 1, gate: (_: string, m: object) => wire.a.push(m), playerKey: (p: string) => p || 'b' };
  let a!: Session<Train, never, ParcelEvent>, b!: Session<Train, never, ParcelEvent>;
  const host = new Match(room as never, parcel, (s) => { a = s; }, () => undefined, 'last-post-express');
  const guest = new Match(theirs as never, parcel, (s) => { b = s; }, () => undefined, 'last-post-express');
  host.start(); guest.join(wire.b.shift() as never); host.receive('b', wire.a.shift());
  for (let i = 0; i < 240; i++) { host.ready(); a.tick(idleInput()); for (const m of wire.b.splice(0)) guest.receive('', m); }
  const state = structuredClone(a.world.state), kept = JSON.parse(JSON.stringify(host.save(true)));
  theirs.hosting = true; theirs.who = [who[1]]; guest.takeOver(kept);
  expect(b.me).toBe(1); expect(b.world.state).toEqual(state);
  expect(b.world.players.map((p) => p.here)).toEqual([false, true, true, true]);
  for (let i = 0; i < 60; i++) if (guest.ready()) b.tick(idleInput());
  expect(b.world.state.deadline).toBe(state.deadline);
  expect(b.world.state.holder).not.toBe(0);
});

it('keeps people from walking through each other, and lets a pass knock them apart', () => {
  const game = aboard(), w = game.world, [a, b] = w.players;
  Object.assign(a, { x: 0, z: 1.5 }); Object.assign(b, { x: 0, z: 0 });
  w.state.safeUntil = 99;
  for (let i = 0; i < 60; i++) { game.drive(0, { ...idleInput(), mz: -1 }); game.drive(1, idleInput()); }
  expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(.55);
  w.state.safeUntil = 0; game.step();
  expect(w.state.holder).toBe(1); expect(a.vz * b.vz).toBeLessThan(0);
});
it('leans everybody the same way in a bend, on the host and on a guest', () => {
  const game = aboard(), w = game.world, p = w.players[2];
  Object.assign(p, { x: 0, z: 0 }); Object.assign(w.players[0], { x: -2, z: 7 });
  for (const q of [w.players[1], w.players[3]]) Object.assign(q, { x: 0, z: -4 });
  w.clock = 9.5; const drawn = { ...p };
  for (let i = 0; i < 30; i++) { game.drive(2, idleInput()); parcel.predict(drawn, p, idleInput(), w.clock, w); }
  expect(p.x).toBeLessThan(-.2); expect(drawn.x).toBe(p.x);
});
