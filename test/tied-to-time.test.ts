import { expect, it, vi } from 'vitest';
import { rope, tighten, LENGTH, platform, botInput, type Tower, type Act } from '../src/games/tied-to-time/rules';
import { Match } from '../src/games/party/match';
import { HostSession, GuestSession, type Session, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';

it('holds an anchor still and preserves a hanging friend’s sideways swing', () => {
  const game = rope.create(); game.join('A', 0); game.join('B', 1);
  const [a, b] = game.world.players;
  Object.assign(a, { x: 8, y: 0, z: 0, held: true });
  Object.assign(b, { x: 8, y: -5, z: 0, vx: 3, vy: -2 });
  tighten(a, b, 0, 1);
  expect(a).toMatchObject({ x: 8, y: 0, z: 0 });
  expect(b.y).toBe(-LENGTH); expect(b.vx).toBe(3); expect(b.vy).toBe(0);
  for (let i = 0; i < 180; i++) { game.drive(0, idleInput()); game.drive(1, idleInput()); game.step(); }
  expect(a).toMatchObject({ x: 8, y: 0, z: 0 });
  expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThanOrEqual(LENGTH + 0.001);
  expect(game.world.state.falls).toBe(0);
});

it('climbs with bots, keeps a finite chain and finishes a four-minute round', () => {
  const game = rope.create(); game.join('A', 0); rope.start!(game);
  game.world.players[0].bot = true;
  for (let i = 0; i < 14401; i++) {
    game.step();
    for (const p of game.world.players) expect(Number.isFinite(p.x + p.y + p.z + p.vy)).toBe(true);
  }
  expect(game.world.state.height).toBeGreaterThan(80);
  expect(rope.over(game.world)).toBe(true);
  const copy = structuredClone(game.world); game.step(); expect(game.world).toEqual(copy);
});

it('lands on moving platforms, resets the whole chain, and retains the team checkpoint', () => {
  const game = rope.create(); game.join('A', 0); game.join('B', 1);
  const q = platform(11), [a, b] = game.world.players;
  for (const p of [a, b]) Object.assign(p, q, { vy: 0 });
  game.step(); expect(game.world.state.checkpoint).toBe(12);
  for (const p of [a, b]) Object.assign(p, { x: 20, y: -12, z: 0 });
  game.step();
  expect(game.world.state.falls).toBe(1);
  expect(a.y).toBe(q.y); expect(b.y).toBe(q.y);
  expect(game.world.state.height).toBeCloseTo(13.8);
});

it('predicts jumps immediately and accepts the host’s rope correction at 20Hz', () => {
  let now = 0;
  const time = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const snapshots: Snap[] = [];
  const host = new HostSession(rope, 0, (_, s) => snapshots.push(structuredClone(s)));
  host.game.join('A', 0); host.add('B', host.game.join('B', 1));
  for (let i = 0; i < 3; i++) { now += 1000 / 60; host.tick(idleInput()); }
  const guest = new GuestSession(rope, 1, snapshots.shift()!, m => {
    if (m.t === 'keys') host.receive('B', m.keys);
  });
  const beforeJump = guest.world.players[1].y;
  guest.tick({ ...idleInput(), jump: true }); guest.frame(1);
  expect(guest.poses[1].y).toBeGreaterThan(beforeJump);
  for (let i = 0; i < 180; i++) {
    now += 1000 / 60;
    guest.tick(botInput(guest.world.players[1], guest.world)); host.tick(idleInput());
    for (const s of snapshots.splice(0)) guest.receive(s);
    guest.frame(1);
    const p = guest.poses[1], q = host.world.players[1];
    expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(1.5);
  }
  time.mockRestore();
});

it('continues a taut chain with bots, anchor and score when the host leaves', () => {
  const who = [{ peer: '', name: 'A', look: 0 }, { peer: 'b', name: 'B', look: 1 }];
  const wire = { a: [] as object[], b: [] as object[] };
  const room = { hosting: true, who, me: 0, gate: (_: string, m: object) => wire.b.push(m), playerKey: (p: string) => p || 'a' };
  const theirs = { hosting: false, who, me: 1, gate: (_: string, m: object) => wire.a.push(m), playerKey: (p: string) => p || 'b' };
  let a!: Session<Tower, Act, never>, b!: Session<Tower, Act, never>;
  const host = new Match(room as never, rope, s => a = s, () => {}, 'tied-to-time');
  const guest = new Match(theirs as never, rope, s => b = s, () => {}, 'tied-to-time');
  host.start(); guest.join(wire.b.shift() as never); host.receive('b', wire.a.shift());
  for (let i = 0; i < 90; i++) { host.ready(); a.tick(idleInput()); for (const m of wire.b.splice(0)) guest.receive('', m); }
  a.act({ k: 'hold' });
  const kept = JSON.parse(JSON.stringify(host.save(true))), before = structuredClone(a.world);
  theirs.hosting = true; theirs.who = [who[1]]; guest.takeOver(kept);
  expect(b.me).toBe(1); expect(b.world.state).toEqual(before.state);
  expect(b.world.players.slice(1)).toEqual(before.players.slice(1));
  expect(b.world.players[0].here).toBe(false);
  const clock = b.world.clock;
  for (let i = 0; i < 60; i++) if (guest.ready()) b.tick(idleInput());
  expect(b.world.clock).toBeCloseTo(clock + 1, 1);
});
