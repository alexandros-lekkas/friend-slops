import { expect, it } from 'vitest';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { walking } from '../src/games/party/walking';

function setup(privateBodies = true) {
  let reveal = false;
  const rules = walking({ create: () => ({ secret: 731 }), step() {}, over: () => false });
  if (privateBodies) rules.visible = (w, key, seat) => {
    if (key === 'state') return { secret: reveal || seat === 0 ? 731 : 0 };
    if (key === 'players') return w.players.map((p) => p.id !== 0 || reveal || seat === 0 ? p :
      { ...p, here: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 });
  };
  const sent: Record<string, Snap[]> = { b: [], c: [] };
  const host = new HostSession(rules, 0, (peer, snap) => sent[peer].push(structuredClone(snap)));
  host.game.join('A', 0);
  host.add('b', host.game.join('B', 1));
  host.add('c', 0);
  Object.assign(host.world.players[0], { x: 12.345, z: -4.321 });
  const tick = () => { for (let n = 0; n < 3; n++) host.tick(idleInput()); };
  return { rules, sent, host, tick, reveal: (v: boolean) => { reveal = v; } };
}

it('redacts movement and slow fields per recipient on full, delta, refresh and final snapshots', () => {
  const { rules, sent, host, tick, reveal } = setup();
  tick();
  const guest = new GuestSession(rules, 1, sent.b[0], () => {});
  expect(sent.b[0].f[0]).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect(sent.c[0].f[0][1]).toBe(12.345);
  expect(guest.world.players[0].here).toBe(false);
  expect(JSON.stringify(sent.b)).not.toContain('731');
  // No authoritative state changed. The recipient's visibility did.
  reveal(true); tick();
  guest.receive(sent.b.at(-1)!);
  expect(guest.world.state.secret).toBe(731);
  expect(guest.world.players[0]).toMatchObject({ here: true, x: 12.345, z: -4.321 });
  reveal(false); tick();
  guest.receive(sent.b.at(-1)!);
  expect(guest.world.players[0]).toMatchObject({ here: false, x: 0, z: 0 });
  expect(guest.world.state.secret).toBe(0);
  host.refresh('b'); tick();
  expect(sent.b.at(-1)!.w).toBeDefined();
  host.finish();
  expect(sent.b.at(-1)!.final).toBe(true);
  expect(sent.b.at(-1)!.f[0]).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

it('public games retain their packet shape and pack coordinates only once for the room', () => {
  const { rules, host, sent, tick } = setup(false);
  expect(rules.visible).toBeUndefined();
  let reads = 0;
  const p = host.world.players[0];
  let x = p.x;
  Object.defineProperty(p, 'x', { enumerable: true, get: () => { reads++; return x; }, set: (v: number) => { x = v; } });
  // Finish broadcasts without running movement: one read in slow(), one in fast().
  host.finish();
  expect(reads).toBe(2);
  expect(sent.b[0]).toEqual(sent.c[0]);
  expect(Object.keys(sent.b[0])).toEqual(['t', 'c', 'f', 'a', 'final', 'w']);
  expect(sent.b[0].f[0]).toEqual([0, 12.345, 0, -4.321, 0, 0, 0, Math.round(Math.PI * 1000) / 1000, 0]);
  expect(JSON.parse(sent.b[0].w!).state).toEqual({ secret: 731 });
  const other = setup(false);
  other.tick(); other.tick();
  expect(other.sent.b[1]).toEqual({ t: 'snap', c: 0.1, f: other.sent.b[0].f, a: 0 });
  tick();
});

it('ignores incomplete snapshots and keeps the last accepted world until the next update', () => {
  const { rules, sent, tick, reveal } = setup();
  tick();
  const first = sent.b[0];
  const guest = new GuestSession(rules, 1, { ...first, w: 'null' }, () => {});
  expect(guest.world).toBeUndefined();
  expect(guest.receive(first)).toBe(true);
  const world = guest.world;
  const before = structuredClone(world);
  reveal(true);
  tick();
  const update = sent.b.at(-1)!;
  const poses = structuredClone(update.f);
  poses[0][1] = NaN;
  for (const packet of [
    { ...update, f: poses, final: true },
    { ...update, f: update.f.slice(1) },
    { ...update, d: JSON.stringify({ players: null }) },
  ]) {
    expect(guest.receive(packet)).toBe(false);
    expect(guest.finished).toBe(false);
    expect(guest.world).toBe(world);
    expect(guest.world).toEqual(before);
  }
  expect(guest.receive(update)).toBe(true);
  expect(guest.world.state.secret).toBe(731);
});
