import { expect, it, vi } from 'vitest';
import { Match } from '../src/games/party/match';
import { HostSession, GuestSession, type Session, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { walking, type Field } from '../src/games/party/walking';
import { Pace } from '../src/pace';
import { TICK } from '../src/sim/stride';
import { Steering } from '../src/steering';
import { hop } from './hop/rules';

it.each([true, false])('Hop the Line, with jump = %s', (jump) => {
  const keys = new Steering(), pace = new Pace(), snapshots: Snap[] = [];
  const host = new HostSession(hop, 0, (_, snap) => snapshots.push(structuredClone(snap)));
  keys.yaw = Math.PI;
  keys.down.add('KeyW');
  host.game.join('Kit', 1);
  host.add('B', host.game.join('Lou', 3));
  for (let frame = 0; frame < 20 && !host.finished; frame++) {
    if (frame === 9 && jump) keys.down.add('Space');
    pace.pass(2 * TICK, true);
    while (pace.step() && !host.finished) host.tick({ ...idleInput(), ...keys.direction() });
  }
  expect(host.finished).toBe(jump);
  expect(host.world.state.winner).toBe(jump ? 0 : -1);
  const guest = new GuestSession(hop, 1, snapshots.shift()!, () => {});
  guest.tick({ ...idleInput(), jump: true });
  guest.frame(1);
  expect(guest.poses[1].y).toBeGreaterThan(0);
  for (const packet of snapshots) guest.receive(packet);
  guest.frame(1);
  expect(guest.finished).toBe(jump);
  expect(guest.world.state).toEqual(host.world.state);
  if (jump) {
    expect(snapshots.at(-1)?.final).toBe(true);
    expect(guest.poses[0].y).toBeCloseTo(host.world.players[0].y, 3);
    expect(guest.poses[1].y).toBe(0);
  }
});

it('keeps secrets private, checks actions, and preserves seats on return', () => {
  const rules = walking<{ secrets: number[] }, { push: number }, number>({
    create: () => ({ secrets: [47, 51] }),
    visible: ({ state }, seat) => ({ secrets: [state.secrets[seat]] }),
    valid: (a) => a?.push === 1,
    act: (_, seat, _a, events) => events.push(seat),
    step: () => {}, over: () => false,
  });
  const sent = vi.fn(), host = new HostSession(rules, 0, sent);
  host.game.join('Kit', 0);
  host.add('B', host.game.join('Lou', 1));
  host.actFrom('B', { push: 42 });
  host.actFrom('B', { push: 1 });
  for (let i = 0; i < 3; i++) host.tick(idleInput());
  const snap = sent.mock.calls[0][1] as Snap;
  expect(JSON.parse(snap.w!).state).toEqual({ secrets: [51] });
  expect(snap.e).toEqual([1]);
  host.drop('B');
  expect(host.game.join('C', 2)).toBe(-1);
  expect(host.game.back(1)).toBe(true);
  expect(host.world.players[1]).toMatchObject({ name: 'Lou', look: 1, here: true });
});

it('bots fill the empty seats, stay inside and make room for a friend', () => {
  const rules = walking({ create: () => ({}), bots: 4, fence: (p) => { p.x = Math.min(3, p.x); }, step() {}, over: () => false });
  const game = rules.create();
  game.join('Kit', 7);
  rules.start!(game);
  const { players } = game.world;
  expect(players.map((p) => !!p.bot)).toEqual([false, true, true, true]);
  expect(new Set(players.map((p) => p.look)).size).toBe(4);
  let far = 0;
  for (let i = 0; i < 1200; i++) {
    game.step();
    for (const p of players.slice(1)) {
      expect(p.x).toBeLessThanOrEqual(3);
      far = Math.max(far, Math.hypot(p.x, p.z));
    }
  }
  expect(far).toBeGreaterThan(3);
  expect(far).toBeLessThan(7);
  expect(Math.hypot(players[0].x, players[0].z)).toBe(0);
  expect(game.join('Lou', 1, 2)).toBe(2);
  expect(players[2]).toMatchObject({ name: 'Lou', here: true });
  expect(players[2].bot).toBeUndefined();
  expect(game.join('Max', 2, 2)).toBe(-1);
});

it('Hop the Line can be lost to a bot', () => {
  const game = hop.create();
  game.join('Kit', 0);
  hop.start!(game);
  while (!hop.over(game.world)) game.step();
  expect(game.world.state.winner).toBe(1);
});

it('goes on with the next host without a line of its own, bots and all', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const wire = { a: [] as object[], b: [] as object[] };
  const room = { hosting: true, who, me: 0, gate: (_: string, m: object) => wire.b.push(m), playerKey: (p: string) => p || 'a' };
  const theirs = { hosting: false, who, me: 1, gate: (_: string, m: object) => wire.a.push(m), playerKey: (p: string) => p || 'b' };
  type Run = Session<Field<{ winner: number }>, never, never>;
  let a!: Run, b!: Run;
  const starts: (boolean | undefined)[] = [];
  const host = new Match(room as never, hop, (s) => (a = s), () => undefined, 'hop');
  const guest = new Match(theirs as never, hop, (s, goesOn) => { b = s; starts.push(goesOn); }, () => undefined, 'hop');
  host.start();
  guest.join(wire.b.shift() as never);
  host.receive('b', wire.a.shift());
  for (let i = 0; i < 90; i++) { host.ready(); a.tick(idleInput()); for (const m of wire.b.splice(0)) guest.receive('', m); }
  const kept = JSON.parse(JSON.stringify(host.save(true)));
  const spots = a.world.players.map(({ name, x, z, bot }) => ({ name, x, z, bot }));
  theirs.hosting = true;
  theirs.who = [who[1]];
  guest.takeOver(kept);
  expect(b.me).toBe(1);
  expect(b.world.players.map(({ name, x, z, bot }) => ({ name, x, z, bot }))).toEqual(spots);
  expect(b.world.players.map((p) => p.here)).toEqual([false, true, true, true]);
  const { clock } = b.world;
  for (let i = 0; i < 60; i++) if (guest.ready()) b.tick(idleInput());
  expect(b.world.clock).toBeCloseTo(clock + 1, 1);
  expect(starts).toEqual([false, true]);
});
